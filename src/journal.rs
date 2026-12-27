//! Project-local briefing, check evidence and bounded activity journal.
use super::*;
use std::path::Path;

static IO: Mutex<()> = Mutex::new(());
const LIMIT: usize = 5000;
const START: &str = "<!-- nightshift:brief -->";
const END: &str = "<!-- nightshift:end -->";

fn read(root: &Path, name: &str) -> String {
    let path = root.join(name);
    if path.is_symlink() {
        return String::new();
    }
    fs::read_to_string(path).unwrap_or_default()
}

fn write(root: &Path, name: &str, text: &str) -> std::io::Result<()> {
    fs::create_dir_all(root)?;
    let path = root.join(name);
    if root.is_symlink() || path.is_symlink() {
        return Err(std::io::ErrorKind::PermissionDenied.into());
    }
    let tmp = root.join(format!(".{name}.tmp"));
    if tmp.is_symlink() {
        return Err(std::io::ErrorKind::PermissionDenied.into());
    }
    fs::write(&tmp, text)?;
    fs::rename(tmp, path)
}

fn settings(root: &Path) -> Value {
    let mut prefs: Value = serde_json::from_str(&read(root, "room.json")).unwrap_or(json!({}));
    if !prefs.is_object() {
        prefs = json!({})
    }
    // A project checkout must never be able to opt its user into phone delivery.
    let phones: Value =
        serde_json::from_str(&read(&nightshift_dir(), "phones.json")).unwrap_or(json!({}));
    prefs["phone"] = phones[root.to_string_lossy().as_ref()].clone();
    prefs
}

fn events(root: &Path) -> Vec<Value> {
    serde_json::from_str(&read(root, "usage.json")).unwrap_or_default()
}

fn quiet(prefs: &Value, time: u64) -> bool {
    let offset = prefs["offset"].as_i64().unwrap_or(0).clamp(-840, 840);
    let hour = (time as i64 / 60_000 - offset).rem_euclid(1440) / 60;
    let start = prefs["quietStart"].as_i64().unwrap_or(0);
    let end = prefs["quietEnd"].as_i64().unwrap_or(0);
    let silent = if start <= end {
        hour >= start && hour < end
    } else {
        hour >= start || hour < end
    };
    silent || prefs["alerts"] == false || time < prefs["snooze"].as_u64().unwrap_or(0)
}

pub fn morning() {
    let _guard = IO.lock().unwrap();
    let dir = active_data_dir();
    let mut p = settings(&dir);
    let time = now();
    let Some(at) = p["morning"].as_str().filter(|s| s.len() == 5) else {
        return;
    };
    let local = format_utc(
        time.saturating_add_signed(-60000 * p["offset"].as_i64().unwrap_or(0).clamp(-840, 840)),
    );
    if at != &local[11..16] || p["reminded"] == local[..10] || quiet(&p, time) {
        return;
    }
    p["reminded"] = json!(&local[..10]);
    p.as_object_mut().unwrap().remove("phone");
    if write(&dir, "room.json", &p.to_string()).is_ok() {
        tray::notify(
            "Nightshift · Mail tray",
            "Your morning recap is ready.",
            json!({"recap":true}),
        );
    }
}

fn safe_line(s: &str) -> String {
    let line = s.lines().next().unwrap_or("").trim();
    let lower = line.to_ascii_lowercase();
    if [
        "token=",
        "bearer ",
        "api_key",
        "password",
        "secret=",
        "sk-",
        "-----begin ",
    ]
    .iter()
    .any(|key| lower.contains(key))
    {
        return "[Private detail omitted]".into();
    }
    line.replace("<!--", "").chars().take(180).collect()
}

fn brief(board: &[BoardPost], old: &str) -> String {
    let mut text = format!(
        "{START}\n## Project briefing\nUpdated {}\n\n### Done\n",
        format_utc(now())
    );
    for p in board.iter().filter(|p| p.kind == "complete").take(6) {
        let title = board
            .iter()
            .find(|r| r.kind == "order" && r.thread == p.thread && r.order_id == p.order_id)
            .map(|p| safe_line(&p.body))
            .unwrap_or_default();
        text.push_str(&format!(
            "- {title}: {} (#{})\n",
            safe_line(&p.body),
            p.thread
        ));
    }
    for (status, heading) in [
        ("working", "Next / in progress"),
        ("blocked", "Needs input"),
    ] {
        text.push_str(&format!("\n### {heading}\n"));
        for p in board
            .iter()
            .filter(|p| p.kind == "order" && p.status == status)
            .take(4)
        {
            text.push_str(&format!("- {} (#{})\n", safe_line(&p.body), p.thread));
            if status == "blocked"
                && let Some(reason) = board.iter().find(|s| {
                    s.kind == "step"
                        && s.status == "blocked"
                        && s.thread == p.thread
                        && s.order_id == p.order_id
                })
            {
                text.push_str(&format!("  - {}\n", safe_line(&reason.body)));
            }
        }
    }
    text.push_str(&format!(
        "\nSee decisions.md for confirmed decisions.\n{END}"
    ));
    if let Some((prefix, rest)) = old.split_once(START) {
        if let Some((_, suffix)) = rest.split_once(END) {
            return format!("{prefix}{text}{suffix}");
        }
        return old.to_string();
    }
    format!("{}\n\n{text}\n", old.trim_end())
}

fn record(mut row: Value) {
    let root = active_data_dir();
    let _guard = IO.lock().unwrap();
    let mut rows = events(&root);
    let time = now();
    row["time"] = json!(time);
    let prefs = settings(&root);
    let transition = matches!(row["status"].as_str(), Some("blocked" | "done"))
        && row["notify"] == true
        && rows
            .iter()
            .rev()
            .find(|r| {
                r["session"] == row["session"]
                    && r["thread"] == row["thread"]
                    && r["harness"] == row["harness"]
                    && r["type"] == row["type"]
            })
            .is_none_or(|r| r["status"] != row["status"] || r["order"] != row["order"]);
    if transition {
        row["alert"] = json!(true);
        if !quiet(&prefs, time) {
            let body = if row["status"] == "blocked" {
                "Your input is needed"
            } else {
                "An order finished"
            };
            let project = workspace::current();
            let name = Path::new(&project)
                .file_name()
                .unwrap_or_default()
                .to_string_lossy();
            tray::notify(
                &format!("Nightshift · {name}"),
                body,
                json!({"project":project,"thread":row["thread"],"order":row["order"]}),
            );
            if let Some(topic) = prefs["phone"].as_str().filter(|s| {
                s.len() >= 16
                    && s.len() <= 64
                    && s.bytes()
                        .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
            }) {
                let url = format!("https://ntfy.sh/{topic}");
                thread::spawn(move || {
                    let mut cmd = Command::new("curl.exe");
                    #[cfg(windows)]
                    {
                        use std::os::windows::process::CommandExt;
                        cmd.creation_flags(0x08000000);
                    }
                    let _ = cmd
                        .args(["-q", "--max-time", "8", "-d", body, &url])
                        .output();
                });
            }
        }
    }
    rows.push(row);
    if rows.len() > LIMIT {
        rows.drain(..rows.len() - LIMIT);
    }
    let _ = write(&root, "usage.json", &serde_json::to_string(&rows).unwrap());
}

pub fn posted(board: &[BoardPost], post: &BoardPost) {
    let root = board
        .iter()
        .find(|p| p.kind == "order" && p.thread == post.thread && p.order_id == post.order_id);
    if post.kind == "note" && post.status != "blocked" {
        return;
    }
    let files: Vec<_> = post
        .details
        .iter()
        .filter_map(|d| d.strip_prefix("FILE: "))
        .map(|f| f.strip_prefix("Edited ").unwrap_or(f))
        .collect();
    record(
        json!({"type":"post","kind":post.kind,"session":root.map(|p| &p.session),
        "thread":post.thread,"order":post.order_id,"agent":post.agent,"role":post.role,
        "title":root.map(|p|safe_line(&p.body)),"message":safe_line(&post.body),
        "files":files,"images":post.images,"status":post.status,
        "notify":post.kind=="complete" || post.status=="blocked"}),
    );
    if post.kind == "complete" || post.status == "blocked" || post.kind == "order" {
        let _guard = IO.lock().unwrap();
        let dir = active_data_dir();
        if settings(&dir)["memory"] != false {
            let _ = write(&dir, "memory.md", &brief(board, &read(&dir, "memory.md")));
        }
    }
}

pub fn signal(harness: &str, session: &str, thread: &str, status: &str, msg: &str, data: &Value) {
    let status = if voice::transient(msg) {
        "working"
    } else {
        status
    };
    let tool = &data["toolCall"];
    let file = data["file"].as_str().or_else(|| {
        let name = tool["name"].as_str().unwrap_or("");
        if !["edit", "write", "patch", "replace"]
            .iter()
            .any(|t| name.contains(t))
        {
            return None;
        }
        tool["args"]["Path"]
            .as_str()
            .or(tool["args"]["TargetFile"].as_str())
    });
    record(
        json!({"type":"signal","harness":harness,"session":session,"thread":thread,"status":status,
        "message":safe_line(msg),"parent":data["parent"],"file":file.map(safe_line),
        "turn":msg=="New turn started" || data["hookEventName"]=="PreInvocation",
        "retry":voice::transient(msg) || data["isError"]==true,"notify":harness=="API" && status=="done"}),
    );
}

pub fn check(data: &Value, thread: &str, order: Option<&str>) {
    let c = &data["check"];
    let Some(status) = c["state"].as_str().filter(|s| {
        matches!(
            *s,
            "passed"
                | "failed"
                | "running"
                | "unknown"
                | "queued"
                | "skipped"
                | "cancelled"
                | "not run"
        )
    }) else {
        return;
    };
    let field = |key: &str| safe_line(c[key].as_str().unwrap_or(""));
    record(
        json!({"type":"check","thread":thread,"order":order,"status":status,"name":field("name"),
        "command":field("command"),"evidence":field("evidence"),"duration":c["duration"].as_u64()}),
    );
}

fn git(args: &[&str]) -> Result<String, String> {
    let root = active_project_path().ok_or("Choose a project folder first.")?;
    let mut cmd = Command::new("git");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let result = cmd
        .current_dir(root)
        .args(["--no-pager", "-c", "core.fsmonitor=false"])
        .args(args)
        .output()
        .map_err(|e| e.to_string())?;
    if !result.status.success() {
        return Err("No Git history available for this project.".into());
    }
    if result.stdout.len() > 2_000_000 {
        return Err("Diff exceeds 2 MB. Review it in your editor.".into());
    }
    Ok(String::from_utf8_lossy(&result.stdout).into_owned())
}

fn overview() -> Value {
    let _guard = IO.lock().unwrap();
    let list = load_projects();
    let active = workspace::current();
    let mut sessions = HashMap::new();
    let mut recent = Vec::new();
    for project in list
        .projects
        .iter()
        .filter_map(|p| p["path"].as_str())
        .chain(["global"])
    {
        let rows = events(&workspace::directory(project));
        let mut orders = HashMap::new();
        for row in &rows {
            let is_post = row["type"] == "post";
            let id = row["session"].as_str().unwrap_or("");
            if is_post && row["kind"] == "order" {
                orders.insert(
                    (id, row["thread"].as_str().unwrap_or("")),
                    row["order"].clone(),
                );
            }
            if row["type"] != "signal" && !(is_post && id.is_empty() && !row["order"].is_null()) {
                continue;
            }
            if is_post && row["kind"] == "step" && row["status"] == "done" {
                continue;
            }
            let key = if is_post {
                format!("{project}|Board|{}|{}", row["thread"], row["order"])
            } else {
                format!("{project}|{}|{}", row["harness"], row["session"])
            };
            let mut item = row.clone();
            if is_post {
                item["harness"] = json!("Board");
                item["session"] = row["order"].clone();
            }
            item["project"] = json!(project);
            if let Some(prev) = sessions.get(&key) {
                let prev: &Value = prev;
                if prev["status"] == "working" && item["status"] == "working" {
                    if item["file"].is_null() {
                        item["file"] = prev["file"].clone()
                    }
                    item["retries"] = json!(
                        prev["retries"].as_u64().unwrap_or(0) + u64::from(item["retry"] == true)
                    );
                    item["started"] = prev["started"].clone();
                }
            }
            if item["started"].is_null() {
                item["started"] = item["time"].clone()
            }
            sessions.insert(key, item);
        }
        for s in sessions
            .values_mut()
            .filter(|s| s["project"] == project && s["harness"] != "Board")
        {
            if let Some(order) = orders.get(&(
                s["session"].as_str().unwrap_or(""),
                s["thread"].as_str().unwrap_or(""),
            )) {
                s["order"] = order.clone();
            }
        }
        if project == active {
            recent = rows
        }
    }
    let dir = active_data_dir();
    json!({"project":active,"sessions":sessions.into_values().collect::<Vec<_>>(),"events":recent,
        "prefs":settings(&dir),"memory":read(&dir,"memory.md"),"decisions":read(&dir,"decisions.md"),
        "instructions":read(&dir,"instructions.md"),"research":read(&dir,"research.md")})
}

pub fn respond(mut r: Request, state: &State) {
    let path = r.url().split('?').next().unwrap_or("").to_owned();
    if r.method() == &Method::Get {
        let value = match path.as_str() {
            "/api/room/overview" => overview(),
            "/api/room/alert" => tray::take_alert(),
            "/api/room/git" => {
                json!({"branch":git(&["branch","--show-current"]).unwrap_or_default(),
                "status":git(&["status","--short","--","."]).unwrap_or_default(),
                "diff":git(&["diff","--no-ext-diff","--no-textconv","HEAD","--","."]).unwrap_or_else(|e|e)})
            }
            _ => {
                let _ = r.respond(Response::empty(404));
                return;
            }
        };
        respond_json(r, 200, value);
        return;
    }
    if r.method() != &Method::Post {
        let _ = r.respond(Response::empty(405));
        return;
    }
    let Ok(data) = read_json_body(&mut r, 200_000) else {
        let _ = r.respond(Response::empty(400));
        return;
    };
    if data["project"] != workspace::current() {
        let _ = r.respond(Response::empty(409));
        return;
    }
    let dir = active_data_dir();
    let board = state.lock().unwrap().board.clone();
    let _guard = IO.lock().unwrap();
    let result: Result<Value, String> = (|| {
        match path.as_str() {
            "/api/room/save" => {
                let key = data["key"].as_str().unwrap_or("");
                if !matches!(key, "memory" | "instructions" | "decisions" | "research") {
                    return Err("Invalid page".into());
                }
                let name = format!("{key}.md");
                if read(&dir, &name) != data["before"] {
                    return Err("Page changed. Reopen the notebook before saving.".into());
                }
                write(&dir, &name, data["text"].as_str().ok_or("Missing text")?)
                    .map_err(|e| e.to_string())?;
            }
            "/api/room/draft" => return Ok(json!({"text":brief(&board,&read(&dir,"memory.md"))})),
            "/api/room/preferences" => {
                let mut prefs = settings(&dir);
                for (k, v) in data["values"].as_object().ok_or("Invalid preferences")? {
                    if k == "phone" {
                        let mut phones: Value =
                            serde_json::from_str(&read(&nightshift_dir(), "phones.json"))
                                .unwrap_or(json!({}));
                        if !phones.is_object() {
                            phones = json!({})
                        }
                        phones[dir.to_string_lossy().as_ref()] = v.clone();
                        write(&nightshift_dir(), "phones.json", &phones.to_string())
                            .map_err(|e| e.to_string())?;
                        continue;
                    }
                    prefs[k] = v.clone();
                }
                prefs.as_object_mut().unwrap().remove("phone");
                write(&dir, "room.json", &prefs.to_string()).map_err(|e| e.to_string())?;
            }
            "/api/room/checkpoint" => {
                let head = git(&["rev-parse", "HEAD"])?;
                let patch = git(&[
                    "diff",
                    "--binary",
                    "--no-ext-diff",
                    "--no-textconv",
                    "HEAD",
                    "--",
                    ".",
                ])?;
                let name = format!("checkpoint-{}.patch", now());
                write(&dir, &name, &patch).map_err(|e| e.to_string())?;
                return Ok(json!({"path":name,"head":head.trim()}));
            }
            _ => return Err("Unknown action".into()),
        }
        Ok(json!({"ok":true}))
    })();
    match result {
        Ok(v) => respond_json(r, 200, v),
        Err(e) => respond_json(r, 400, json!({"error":e})),
    }
}
