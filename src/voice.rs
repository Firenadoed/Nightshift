use serde_json::{Value, json};
use std::{
    fs,
    io::Read,
    path::{Path, PathBuf},
    process::{Command, Stdio},
    sync::Mutex,
    thread,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

// A short-lived worker releases the model between updates. No second server.
static WORKER: Mutex<()> = Mutex::new(());
static INSTALL_STATE: Mutex<(&'static str, String)> = Mutex::new(("idle", String::new()));

const MODEL_URL: &str = "https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/main/SmolLM2-135M-Instruct-Q4_K_M.gguf";
const MODEL_SHA: &str = "2e8040ceae7815abe0dcb3540b9995eaa1fa0d2ca9e797d0a635ae4433c68c2d";
const LLAMA_URL: &str = "https://github.com/ggml-org/llama.cpp/releases/download/b6500/llama-b6500-bin-win-cpu-x64.zip";
const LLAMA_SHA: &str = "73e00267e852e666a6fce2c3fb7a2603dd1934a37259f3f45c2c1b6983fa605a";
const LLAMA_LICENSE_URL: &str = "https://raw.githubusercontent.com/ggml-org/llama.cpp/b6500/LICENSE";
const MODEL_LICENSE_URL: &str = "https://www.apache.org/licenses/LICENSE-2.0.txt";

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
    let wait_start = Instant::now();
    let _guard = loop {
        if let Ok(g) = WORKER.try_lock() {
            break g;
        }
        if wait_start.elapsed() > Duration::from_secs(3) {
            return None;
        }
        thread::sleep(Duration::from_millis(50));
    };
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

pub fn transient(raw: &str) -> bool {
    matches!(raw.trim(), "Turn failed" | "A tool reported an error" | "Turn interrupted")
        || raw.starts_with("Command exited with code ")
}

pub fn turn_summary(details: &[String]) -> String {
    let mut files = Vec::new();
    for d in details {
        if let Some(file) = d.strip_prefix("FILE: ") {
            let file = file.strip_prefix("Edited ").or_else(|| file.strip_prefix("Generated ")).unwrap_or(file);
            let name = file.rsplit(['/', '\\']).next().unwrap_or(file);
            if !files.contains(&name) { files.push(name); }
        }
    }
    match files.as_slice() {
        [] if details.iter().any(|d| d.starts_with("CMD: ")) => "Finished running the requested commands.".into(),
        [] => "Finished the request.".into(),
        [a] => format!("Updated {a}."),
        [a,b] => format!("Updated {a} and {b}."),
        [a,b,..] => format!("Updated {a}, {b}, and other project files."),
    }
}

fn board_candidates(raw_text: &str, _status: &str) -> Vec<String> {
    let t = raw_text.trim();
    if transient(t) {
        return vec![if t.starts_with("Turn ") {
            "Ran into a hiccup and had to pause this step."
        } else {
            "A command hit an error — checking what went wrong."
        }.into()];
    }
    if t.contains("file(s)") || t.contains("command(s)") || t.contains("step(s)") {
        return vec![if t.contains("file(s)") { "Updated the project files." } else { "Finished running the commands." }.into()];
    }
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
    vec![if t.ends_with(['.', '!', '?']) { t.into() } else { format!("{t}.") }]
}

pub fn fallback_board_note(raw_text: &str, status: &str) -> String {
    board_candidates(raw_text, status)
        .into_iter()
        .next()
        .unwrap_or_else(|| raw_text.trim().to_string())
}

pub fn phrase_board_post(seat: usize, role: &str, raw_text: &str, status: &str, details: &[String], fallback: &str) -> Option<String> {
    let _guard = WORKER.try_lock().ok()?;
    let dir = folder()?;
    let (persona, _) = VOICES.get(seat % VOICES.len())?;
    let rewrite = raw_text.starts_with("Goal: ");
    let candidates = if rewrite {
        vec![fallback.to_owned()]
    } else {
        board_candidates(raw_text, status)
    };
    let context: String = format!("{raw_text}\n{}", details.join(", ")).chars().take(700).collect();
    if !rewrite && candidates.len() < 2 {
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
    let grammar = if rewrite {
        // Allow the model to describe the goal, but only accept a short sentence.
        r#"root ::= [A-Z] [a-zA-Z0-9 ,.'/_-]{8,155} ".""#.to_string()
    } else {
        format!("root ::= ({grammar_opts})")
    };
    let prompt = format!(
        "<|im_start|>system\nYou are {persona}, acting as {role} in the clubroom. Rewrite the goal and tool metadata as one plain-English outcome. Keep the file names. Never claim checks passed without evidence.<|im_end|>\n<|im_start|>user\nStatus: {status}\nWork: {context}\nDraft: {fallback}<|im_end|>\n<|im_start|>assistant\n"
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
    if rewrite {
        let lower = line.to_ascii_lowercase();
        let named_files = fallback.split_whitespace().map(|s| s.trim_end_matches([',','.']))
            .filter(|word| word.contains('.'));
        if line.len() > 160 || !line.ends_with('.') || line.contains('\n')
            || ["goal:", "file:", "cmd:", "passed", "verified", "successfully", "error code"]
                .iter().any(|word| lower.contains(word))
            || !named_files.into_iter().all(|file| line.contains(file))
            || !context.split_whitespace().any(|w| w.len() > 4 && lower.contains(&w.to_ascii_lowercase()))
        {
            return None;
        }
        return Some(line.to_owned());
    }
    candidates.into_iter().find(|c| c == line)
}

// Pure-Rust FIPS 180-4 SHA-256 (zero external crates).
fn sha256_file(path: &Path) -> Result<String, String> {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    let mut h: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
        0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ];
    let compress = |h: &mut [u32; 8], block: &[u8; 64]| {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                block[4 * i],
                block[4 * i + 1],
                block[4 * i + 2],
                block[4 * i + 3],
            ]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }
        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh] = *h;
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let t1 = hh.wrapping_add(s1).wrapping_add(ch).wrapping_add(K[i]).wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let t2 = s0.wrapping_add(maj);
            hh = g;
            g = f;
            f = e;
            e = d.wrapping_add(t1);
            d = c;
            c = b;
            b = a;
            a = t1.wrapping_add(t2);
        }
        for (slot, delta) in h.iter_mut().zip([a, b, c, d, e, f, g, hh]) {
            *slot = slot.wrapping_add(delta);
        }
    };
    let mut file = fs::File::open(path).map_err(|e| format!("Cannot read {}: {e}", path.display()))?;
    let mut buf = [0u8; 65536];
    let mut rem = [0u8; 64];
    let mut rem_len = 0usize;
    let mut total_bytes = 0u64;
    loop {
        let n = file.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        total_bytes += n as u64;
        let mut idx = 0;
        if rem_len > 0 {
            let take = (64 - rem_len).min(n);
            rem[rem_len..rem_len + take].copy_from_slice(&buf[..take]);
            rem_len += take;
            idx += take;
            if rem_len == 64 {
                compress(&mut h, &rem);
                rem_len = 0;
            }
        }
        while idx + 64 <= n {
            let block: &[u8; 64] = buf[idx..idx + 64].try_into().unwrap();
            compress(&mut h, block);
            idx += 64;
        }
        if idx < n {
            let left = n - idx;
            rem[..left].copy_from_slice(&buf[idx..n]);
            rem_len = left;
        }
    }
    rem[rem_len] = 0x80;
    rem_len += 1;
    if rem_len > 56 {
        rem[rem_len..64].fill(0);
        compress(&mut h, &rem);
        rem.fill(0);
    } else {
        rem[rem_len..56].fill(0);
    }
    rem[56..64].copy_from_slice(&(total_bytes * 8).to_be_bytes());
    compress(&mut h, &rem);
    Ok(h.iter().map(|v| format!("{v:08x}")).collect())
}

fn run_hidden(program: &str, args: &[&str]) -> Result<(), String> {
    let mut cmd = Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let out = cmd
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .output()
        .map_err(|e| format!("Failed to launch {program}: {e}"))?;
    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(if err.is_empty() {
            format!("{program} exited with {}", out.status)
        } else {
            format!("{program} failed: {err}")
        });
    }
    Ok(())
}

fn fetch_verified(url: &str, dest: &Path, expected_sha: &str) -> Result<(), String> {
    if dest.is_file() && sha256_file(dest).is_ok_and(|h| h.eq_ignore_ascii_case(expected_sha)) {
        return Ok(());
    }
    let part = dest.with_extension("part");
    let part_s = part.to_string_lossy().to_string();
    run_hidden("curl.exe", &["-fLsS", "--retry", "2", "-o", &part_s, url])?;
    let actual = sha256_file(&part)?;
    if !actual.eq_ignore_ascii_case(expected_sha) {
        let _ = fs::remove_file(&part);
        return Err(format!("Checksum mismatch for {} (got {actual})", dest.display()));
    }
    if dest.exists() {
        let _ = fs::remove_file(dest);
    }
    fs::rename(&part, dest).map_err(|e| format!("Failed to move {}: {e}", dest.display()))
}

fn dir_bytes(dir: &Path) -> u64 {
    fs::read_dir(dir)
        .ok()
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|e| e.metadata().ok())
        .filter(|m| m.is_file())
        .map(|m| m.len())
        .sum()
}

pub fn install_to<F: Fn(&str)>(base_dir: &Path, ensure: bool, progress: F) -> Result<u64, String> {
    let voice_dir = base_dir.join("voice");
    if ensure && voice_dir.is_dir() {
        let model = voice_dir.join("smol.gguf");
        let cli = voice_dir.join("llama-cli.exe");
        if model.is_file() && cli.is_file() {
            let hash = sha256_file(&model)?;
            if !hash.eq_ignore_ascii_case(MODEL_SHA) {
                return Err("Unexpected SmolLM2 model checksum in voice/smol.gguf".to_string());
            }
            return Ok(dir_bytes(&voice_dir));
        }
        return Err("Incomplete voice/ directory. Remove it and re-run.".to_string());
    }
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
    let stage_root = base_dir.join(format!(".voice-stage-{ts}"));
    let stage = stage_root.join("voice");
    fs::create_dir_all(&stage).map_err(|e| format!("Cannot create staging dir: {e}"))?;

    let result = (|| -> Result<u64, String> {
        let llama_zip = stage_root.join("llama-b6500.zip");
        let model_tmp = stage_root.join("smol.gguf");

        progress("Downloading llama.cpp CPU runtime (~17 MB)...");
        fetch_verified(LLAMA_URL, &llama_zip, LLAMA_SHA)?;

        progress("Downloading SmolLM2 135M model (~105 MB)...");
        fetch_verified(MODEL_URL, &model_tmp, MODEL_SHA)?;

        progress("Extracting runtime and DLLs...");
        let zip_s = llama_zip.to_string_lossy().to_string();
        let stage_s = stage.to_string_lossy().to_string();
        run_hidden(
            "tar.exe",
            &[
                "-xf", &zip_s, "-C", &stage_s,
                "llama-cli.exe", "llama.dll", "ggml.dll", "ggml-base.dll",
                "ggml-cpu-*.dll", "libcurl-x64.dll", "libomp140.x86_64.dll", "LICENSE*",
            ],
        )?;

        progress("Downloading third-party licenses...");
        let llama_lic = stage.join("LICENSE-llama.cpp").to_string_lossy().to_string();
        run_hidden("curl.exe", &["-fLsS", "--retry", "2", "-o", &llama_lic, LLAMA_LICENSE_URL])?;
        let model_lic = stage.join("LICENSE-SmolLM2").to_string_lossy().to_string();
        run_hidden("curl.exe", &["-fLsS", "--retry", "2", "-o", &model_lic, MODEL_LICENSE_URL])?;

        fs::rename(&model_tmp, stage.join("smol.gguf"))
            .map_err(|e| format!("Failed to place smol.gguf: {e}"))?;
        let _ = fs::remove_file(&llama_zip);

        if voice_dir.exists() {
            let _ = fs::remove_dir_all(&voice_dir);
        }
        fs::rename(&stage, &voice_dir)
            .map_err(|e| format!("Failed to finalize voice/: {e}"))?;
        Ok(dir_bytes(&voice_dir))
    })();

    let _ = fs::remove_dir_all(&stage_root);
    result
}

pub fn install_status() -> Value {
    let s = INSTALL_STATE.lock().unwrap();
    json!({"state": s.0, "message": s.1})
}

pub fn start_install_async() -> Result<(), String> {
    if installed() {
        return Err("Offline voices are already installed.".to_string());
    }
    let exe_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(Path::to_path_buf))
        .ok_or_else(|| "Cannot locate Nightshift executable folder.".to_string())?;
    {
        let mut s = INSTALL_STATE.lock().unwrap();
        if s.0 == "installing" {
            return Err("Download is already in progress.".to_string());
        }
        *s = ("installing", "Starting download...".to_string());
    }
    thread::spawn(move || {
        let res = install_to(&exe_dir, false, |msg| {
            let mut s = INSTALL_STATE.lock().unwrap();
            *s = ("installing", msg.to_string());
        });
        let mut s = INSTALL_STATE.lock().unwrap();
        match res {
            Ok(bytes) => {
                *s = (
                    "done",
                    format!("Installed offline voices ({} MB). Ready to use!", bytes / 1_000_000),
                );
            }
            Err(e) => {
                *s = ("error", e);
            }
        }
    });
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::sha256_file;

    #[test]
    fn sha256_matches_fips_180_4_vectors() {
        let dir = std::env::temp_dir().join(format!("nightshift-sha-test-{}", std::process::id()));
        let _ = std::fs::create_dir_all(&dir);
        let empty = dir.join("empty.bin");
        let abc = dir.join("abc.bin");
        std::fs::write(&empty, b"").unwrap();
        std::fs::write(&abc, b"abc").unwrap();

        assert_eq!(
            sha256_file(&empty).unwrap(),
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
        assert_eq!(
            sha256_file(&abc).unwrap(),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );

        let _ = std::fs::remove_dir_all(&dir);
    }
}
