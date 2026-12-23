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
