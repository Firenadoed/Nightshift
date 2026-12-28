//! Local data controls. The client never chooses a filesystem path.
use super::*;

const FILES: [&str; 7] = [
    "usage.json",
    "usage.jsonl",
    "progress.md",
    "memory.md",
    "decisions.md",
    "instructions.md",
    "research.md",
];
const LIMIT: usize = 64 * 1024 * 1024;

fn snapshot(activity_only: bool) -> Result<Value, String> {
    let root = active_data_dir();
    if root.is_symlink() || progress_path() != root.join("progress.md") {
        return Err("History controls require a standard, non-linked project directory.".into());
    }
    let mut files = json!({});
    let mut remaining = LIMIT;
    for name in FILES {
        if activity_only && !name.starts_with("usage.") {
            files[name] = json!("");
            continue;
        }
        let path = root.join(name);
        if path.is_symlink() {
            return Err(format!("Cannot include linked file {name}"));
        }
        let text = match fs::File::open(path) {
            Ok(file) => {
                let mut text = String::new();
                file.take(remaining as u64 + 1)
                    .read_to_string(&mut text)
                    .map_err(|e| format!("Cannot read {name}: {e}"))?;
                remaining = remaining
                    .checked_sub(text.len())
                    .ok_or("History exceeds 64 MiB")?;
                text
            }
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => String::new(),
            Err(e) => return Err(format!("Cannot open {name}: {e}")),
        };
        files[name] = if name == "usage.json" && text.trim().is_empty() {
            json!("[]")
        } else {
            json!(text)
        };
    }
    let backup = json!({"version":1, "cwd":workspace::current(), "files":files,
        "scope":if activity_only {"activity"} else {"history"}});
    validate(&backup)?;
    if backup.to_string().len() > LIMIT - 8192 {
        return Err("Encoded history exceeds restore limit.".into());
    }
    Ok(backup)
}

fn validate(backup: &Value) -> Result<(), String> {
    let files = &backup["files"];
    if backup["version"] != 1
        || backup["cwd"] != workspace::current()
        || files.as_object().map(Map::len) != Some(FILES.len())
        || FILES.iter().any(|key| !files[*key].is_string())
    {
        return Err("Expected a complete v1 backup for the selected project.".into());
    }
    let snapshot = files["usage.json"].as_str().unwrap();
    let valid = |v: &Value| v.is_object() && v["type"].is_string() && v["time"].is_u64();
    if (!snapshot.trim().is_empty()
        && !serde_json::from_str::<Vec<Value>>(snapshot).is_ok_and(|rows| rows.iter().all(valid)))
        || files["usage.jsonl"]
            .as_str()
            .unwrap()
            .lines()
            .filter(|l| !l.trim().is_empty())
            .any(|l| !serde_json::from_str::<Value>(l).is_ok_and(|v| valid(&v)))
    {
        return Err("Invalid activity journal. Nothing was restored.".into());
    }
    let board = files["progress.md"].as_str().unwrap();
    if !board.trim().is_empty() && !board.starts_with("# Nightshift Club Progress Log") {
        return Err("Unrecognized progress log.".into());
    }
    Ok(())
}

fn change(path: &str, input: &Value, state: &mut AppState) -> Result<Value, String> {
    if path == "/api/history/summary" {
        let dir = active_data_dir();
        if dir.is_symlink() {
            return Err("Data summary requires a non-linked project directory.".into());
        }
        let groups = [("Activity journals", &FILES[..2]), ("Board", &FILES[2..3]), ("Notebook", &FILES[3..])];
        let mut sections = Vec::new();
        for (label, names) in groups {
            let mut bytes = 0u64;
            for name in names {
                let file = if *name == "progress.md" {progress_path()} else {dir.join(name)};
                match fs::symlink_metadata(file) {
                    Ok(meta) if meta.is_file() => bytes = bytes.saturating_add(meta.len()),
                    Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
                    _ => return Err(format!("Cannot measure {name}.")),
                }
            }
            sections.push(json!({"label":label,"bytes":bytes}));
        }
        return Ok(json!({"ok":true,"cwd":workspace::current(),"sections":sections}));
    }
    if path == "/api/history/export" {
        return snapshot(input["scope"] == "activity");
    }
    if workspace::current() != input["cwd"] {
        return Err("Project changed. Reopen data controls.".into());
    }
    let count = match (path, input["scope"].as_str()) {
        ("/api/history/clear", Some("activity")) => 2,
        ("/api/history/clear", Some("history")) => FILES.len(),
        ("/api/history/restore", _) => {
            validate(&input["backup"])?;
            if input["backup"]["scope"] == "activity" {
                2
            } else {
                FILES.len()
            }
        }
        _ => return Err("Unknown history operation.".into()),
    };
    let mut new = json!({});
    for name in &FILES[..count] {
        new[*name] = if path == "/api/history/restore" {
            input["backup"]["files"][*name].clone()
        } else {
            json!(match *name {
                "usage.json" => "[]",
                "progress.md" => "# Nightshift Club Progress Log\n",
                _ => "",
            })
        };
    }
    let dir = active_data_dir();
    if dir.is_symlink() || (count > 2 && progress_path() != dir.join("progress.md")) {
        return Err("History controls require a standard, non-linked project directory.".into());
    }
    // Keep rollback copies on the same volume. An oversized or broken old
    // journal must not prevent restoring a known-good backup.
    let stage = dir.join(format!(".history-{}-{}", std::process::id(), now()));
    fs::create_dir(&stage).map_err(|e| e.to_string())?;
    for name in &FILES[..count] {
        let src = dir.join(name);
        if src.is_symlink()
            || match src.try_exists() {
                Ok(true) => !src.is_file() || fs::copy(&src, stage.join(name)).is_err(),
                Ok(false) => false,
                Err(_) => true,
            }
        {
            let _ = fs::remove_dir_all(&stage);
            return Err(format!("Cannot stage {name} for rollback."));
        }
    }
    for (i, name) in FILES[..count].iter().enumerate() {
        if let Err(e) = storage::replace(&dir.join(name), new[*name].as_str().unwrap().as_bytes()) {
            let mut errors = vec![format!("Cannot replace {name}: {e}")];
            for prior in FILES[..i].iter().rev() {
                let saved = stage.join(prior);
                let result = if saved.exists() {
                    fs::rename(saved, dir.join(prior))
                } else {
                    fs::remove_file(dir.join(prior))
                };
                if let Err(e) = result {
                    errors.push(format!(
                        "Rollback failed for {prior}: {e}. Check {}",
                        stage.display()
                    ));
                }
            }
            if errors.len() == 1 {
                let _ = fs::remove_dir_all(&stage);
            }
            return Err(errors.join(". "));
        }
    }
    if count == FILES.len() {
        let mut next = AppState::new(
            state.club_mode.clone(),
            state.roster.clone(),
            parse_progress_board(new["progress.md"].as_str().unwrap()),
        );
        next.connected_sessions = std::mem::take(&mut state.connected_sessions);
        next.detached_sessions = std::mem::take(&mut state.detached_sessions);
        next.hook_opted_in = std::mem::take(&mut state.hook_opted_in);
        for (id, thread) in &next.connected_sessions {
            if !next.hook_opted_in.iter().any(|(sid, _)| sid == id) {
                next.hook_opted_in.push((id.clone(), thread.clone()));
            }
        }
        next.activity.allowed = std::mem::take(&mut state.activity.allowed);
        next.activity.detached = std::mem::take(&mut state.activity.detached);
        next.activity.models = std::mem::take(&mut state.activity.models);
        next.activity.connector_protocol = state.activity.connector_protocol;
        next.opencode_active = state.opencode_active;
        next.board_rev = state.board_rev.wrapping_add(1);
        next.generation = state.generation.wrapping_add(1);
        next.reconcile_orders();
        *state = next;
    }
    fs::remove_dir_all(&stage).map_err(|e| {
        format!(
            "Changes saved; remove private rollback folder {}: {e}",
            stage.display()
        )
    })?;
    Ok(json!({"ok":true}))
}

pub fn respond(mut r: Request, state: &State) {
    if r.method() != &Method::Post {
        let _ = r.respond(Response::empty(405));
        return;
    }
    let input = match read_json_body(&mut r, LIMIT) {
        Ok(v) => v,
        Err(code) => {
            return respond_json(
                r,
                code,
                json!({"error":"Invalid or oversized backup request"}),
            );
        }
    };
    let result = {
        let mut state = state.lock().unwrap();
        journal::history_access(|| change(r.url(), &input, &mut state))
    };
    match result {
        Ok(value) => respond_json(r, 200, value),
        Err(error) => respond_json(r, 409, json!({"error":error})),
    }
}
