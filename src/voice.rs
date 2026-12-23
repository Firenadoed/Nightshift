use serde_json::Value;
use std::{
    path::PathBuf,
    process::{Command, Stdio},
    sync::Mutex,
    thread,
    time::{Duration, Instant},
};

// A short-lived worker releases the model between updates. No second server.
static WORKER: Mutex<()> = Mutex::new(());

fn folder() -> Option<PathBuf> {
    let dir = std::env::current_exe().ok()?.parent()?.join("voice");
    (dir.join("llama-cli.exe").is_file() && dir.join("smol.gguf").is_file()).then_some(dir)
}

pub fn installed() -> bool {
    folder().is_some()
}

// The model chooses wording, but every possible sentence preserves the facts.
const VOICES: [(&str, [&str; 3]); 6] = [
    ("quiet, sleepy Komaro", ["Um... ", "... ", "Just a minute... "]),
    ("precise secretary Ume", ["For the record, ", "Quick note: ", "For the minutes: "]),
    ("playful publicity whiz Tan", ["Breaking news! ", "Guess what? ", "Psst, "]),
    ("energetic president Hisako", ["Team update! ", "Leave it to me! ", "Okay, everyone, "]),
    ("polite treasurer Arisu", ["A small update: ", "If I may, ", "Just so you know, "]),
    ("laid-back Ms. Hiratsuka", ["Coffee in hand, ", "All right, class, ", "Between sips, "]),
];

pub fn generate(input: &Value) -> Option<String> {
    let _guard = WORKER.try_lock().ok()?;
    let dir = folder()?;
    let (persona, starts) = VOICES.get(input["seat"].as_u64()? as usize)?;
    let goal = input["goal"].as_str()?.trim();
    let action = input["method"].as_str()?.trim();
    // This Windows CLI build is unreliable with multibyte grammar literals.
    // Keep non-ASCII titles intact in the browser's Unicode template instead.
    if !goal.is_ascii() || !action.is_ascii() || goal.len() > 60 || action.len() > 48
        || goal.chars().chain(action.chars()).any(char::is_control)
    {
        return None;
    }
    let facts = match (goal.is_empty(), action.is_empty()) {
        (true, true) => return None,
        (true, false) => [format!("I'm {action}"), format!("I am {action}")],
        (false, true) => [format!("I'm working on '{goal}'"), format!("My focus is '{goal}'")],
        (false, false) => [
            format!("I'm working on '{goal}' by {action}"),
            format!("I'm {action} for '{goal}'"),
        ],
    };
    let alternatives = |items: &[&str]| {
        items.iter().map(|s| serde_json::json!(s).to_string()).collect::<Vec<_>>().join(" | ")
    };
    let prior = input["previous"].as_str().unwrap_or_default();
    let openings: Vec<_> = starts.iter().copied().filter(|s| !prior.starts_with(s)).collect();
    let endings = match input["seat"].as_u64()? {
        0 | 5 => [".", "..."],
        2 | 3 => ["!", "."],
        _ => [".", " right now."],
    };
    let grammar = format!("root ::= ({}) ({}) ({})", alternatives(&openings),
        alternatives(&[&facts[0], &facts[1]]), alternatives(&endings));
    let prompt = format!("<|im_start|>system\nYou're {persona}. Give a short first-person club update in character.<|im_end|>\n<|im_start|>user\nTask: {goal}\nActivity: {action}<|im_end|>\n<|im_start|>assistant\n");
    let mut cmd = Command::new(dir.join("llama-cli.exe"));
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let mut child = cmd.current_dir(dir)
        .args(["-m", "smol.gguf", "-c", "512", "-t", "2", "-n", "80",
            "--no-warmup", "--no-conversation", "--no-display-prompt", "--simple-io",
            "--no-escape", "--temp", "0.85", "--grammar", &grammar, "-p", &prompt])
        .stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn().ok()?;
    let start = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(status)) if status.success() => break,
            Ok(None) if start.elapsed() < Duration::from_secs(8) => thread::sleep(Duration::from_millis(40)),
            _ => {
                let _ = child.kill();
                let _ = child.wait();
                return None;
            }
        }
    }
    let output = String::from_utf8(child.wait_with_output().ok()?.stdout).ok()?;
    let line = output.trim().trim_end_matches("[end of text]").trim();
    for opening in openings {
        for fact in &facts {
            for end in endings {
                if line == format!("{opening}{fact}{end}") {
                    return Some(line.to_owned());
                }
            }
        }
    }
    None
}

fn clean_clause(raw: &str) -> String {
    raw.trim()
        .trim_end_matches('.')
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

fn board_candidates(raw_text: &str, status: &str) -> Vec<String> {
    let t = raw_text.trim();
    if t == "Connected via /nightshift" {
        return vec![
            "Joined the club session and ready to get started.".to_string(),
            "Checked in via /nightshift and ready to coordinate.".to_string(),
            "Just hopped into the clubroom — ready to roll.".to_string(),
        ];
    }
    if let Some(rest) = t.strip_prefix("Connected (").and_then(|s| s.strip_suffix(") via /nightshift")) {
        let h = clean_clause(rest);
        return vec![
            format!("Connected from {h} and ready to work with the club."),
            format!("Checked in from {h} via /nightshift."),
        ];
    }
    if let Some(who) = t.strip_prefix("Delegating to ") {
        let w = clean_clause(who);
        return vec![
            format!("Passed the next task over to {w}."),
            format!("Asked {w} to handle the next part."),
            format!("Handed off a piece of work to {w}."),
        ];
    }
    if let Some(who) = t.strip_prefix("Assigned: ") {
        let w = clean_clause(who);
        return vec![
            format!("Taking over as {w} and getting started."),
            format!("Picked up the {w} assignment and diving in."),
            format!("Jumping in as {w} right now."),
        ];
    }
    if let Some(step) = t.strip_prefix("Step: ") {
        let s = clean_clause(step);
        return vec![
            format!("Moving on to \"{s}\"."),
            format!("Starting the next step: {s}."),
            format!("Working through \"{s}\" now."),
        ];
    }
    if let Some(term) = t.strip_prefix("Terminal: ") {
        let s = clean_clause(term);
        return vec![
            format!("Running a command for: {s}."),
            format!("In the terminal handling \"{s}\"."),
            format!("Working in the terminal on {s}."),
        ];
    }
    if t == "Task completed" {
        return vec![
            "Wrapped up my part and reported back to the lead.".to_string(),
            "Finished my assignment and handed the results back.".to_string(),
            "All done with my task for now.".to_string(),
        ];
    }
    if t == "Waiting for input" {
        return vec![
            "Paused for a quick answer before moving forward.".to_string(),
            "Waiting on a quick decision to keep going.".to_string(),
            "Need a little input before continuing.".to_string(),
        ];
    }
    if t == "Session disconnected" {
        return vec![
            "Signed out of the clubroom for now.".to_string(),
            "Stepped away from the desk and disconnected.".to_string(),
        ];
    }
    let clean = clean_clause(t);
    if clean.is_empty() {
        return vec![];
    }
    // If it already looks like a full multi-word sentence from an agent, wrap with natural lead-ins
    if clean.len() > 42 || clean.contains('.') || clean.contains('!') || clean.contains('?') {
        let ended = if t.ends_with(['.', '!', '?']) {
            t.to_string()
        } else {
            format!("{clean}.")
        };
        return match status {
            "done" => vec![
                format!("Quick update — {ended}"),
                format!("All set on my end: {ended}"),
                ended,
            ],
            "blocked" => vec![
                format!("Heads up, I'm stuck: {ended}"),
                format!("Need a hand here — {ended}"),
                ended,
            ],
            _ => vec![
                format!("Update from my desk: {ended}"),
                format!("Just checking in — {ended}"),
                ended,
            ],
        };
    }
    match status {
        "done" => vec![
            format!("Finished \"{clean}\"."),
            format!("Wrapped up {clean}."),
            format!("Done with {clean}."),
        ],
        "blocked" => vec![
            format!("Hit a snag on \"{clean}\"."),
            format!("Paused — blocked on {clean}."),
        ],
        _ => vec![
            format!("Working on \"{clean}\" right now."),
            format!("Focused on {clean}."),
            format!("Currently handling \"{clean}\"."),
        ],
    }
}

pub fn fallback_board_note(raw_text: &str, status: &str) -> String {
    board_candidates(raw_text, status)
        .into_iter()
        .next()
        .unwrap_or_else(|| raw_text.trim().to_string())
}

pub fn phrase_board_post(seat: usize, role: &str, raw_text: &str, status: &str) -> Option<String> {
    let _guard = WORKER.try_lock().ok()?;
    let dir = folder()?;
    let (persona, _) = VOICES.get(seat % VOICES.len())?;
    let candidates = board_candidates(raw_text, status);
    if candidates.len() < 2 {
        return candidates.into_iter().next();
    }
    // Keep non-ASCII text intact via fallback (Windows llama-cli grammar is ASCII-only)
    if candidates
        .iter()
        .any(|c| !c.is_ascii() || c.len() > 260 || c.chars().any(char::is_control))
    {
        return None;
    }
    let grammar_opts = candidates
        .iter()
        .map(|s| serde_json::json!(s).to_string())
        .collect::<Vec<_>>()
        .join(" | ");
    let grammar = format!("root ::= ({grammar_opts})");
    let prompt = format!(
        "<|im_start|>system\nYou are {persona}, acting as {role} in the clubroom. Write a natural, conversational status update for the club message board.<|im_end|>\n<|im_start|>user\nStatus: {status}\nUpdate: {raw_text}<|im_end|>\n<|im_start|>assistant\n"
    );
    let mut cmd = Command::new(dir.join("llama-cli.exe"));
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let mut child = cmd
        .current_dir(dir)
        .args([
            "-m", "smol.gguf", "-c", "512", "-t", "2", "-n", "120",
            "--no-warmup", "--no-conversation", "--no-display-prompt", "--simple-io",
            "--no-escape", "--temp", "0.8", "--grammar", &grammar, "-p", &prompt,
        ])
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .ok()?;
    let start = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(st)) if st.success() => break,
            Ok(None) if start.elapsed() < Duration::from_secs(8) => {
                thread::sleep(Duration::from_millis(40));
            }
            _ => {
                let _ = child.kill();
                let _ = child.wait();
                return None;
            }
        }
    }
    let output = String::from_utf8(child.wait_with_output().ok()?.stdout).ok()?;
    let line = output.trim().trim_end_matches("[end of text]").trim();
    candidates.into_iter().find(|c| c == line)
}
