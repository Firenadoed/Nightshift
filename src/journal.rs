//! Project-local briefing, check evidence and bounded activity journal.
use super::*;
use std::io::Write;
use std::path::Path;

static IO: Mutex<()> = Mutex::new(());
static STARTED: std::sync::OnceLock<u64> = std::sync::OnceLock::new();
pub fn start() {
    STARTED.get_or_init(now);
}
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
    storage::replace(&root.join(name), text.as_bytes())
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

// Decode only complete records. Never rewrite a damaged file until its exact
// bytes have been saved separately, including invalid UTF-8 and partial rows.
fn recover_snapshot(raw: &[u8]) -> Vec<Value> {
    let mut rest = raw;
    let mut rows = Vec::new();
    while let Some(start) = rest.iter().position(|&c| c == b'{') {
        rest = &rest[start..];
        let mut stream = serde_json::Deserializer::from_slice(rest).into_iter::<Value>();
        if let Some(Ok(item)) = stream.next() {
            if item["type"].is_string() {
                rows.push(item);
            }
            rest = &rest[stream.byte_offset()..];
        } else {
            rest = &rest[1..];
        }
    }
    rows
}

fn journal_file(root: &Path, name: &str) -> std::io::Result<Vec<Value>> {
    let path = root.join(name);
    if root.is_symlink() || path.is_symlink() {
        return Err(std::io::ErrorKind::PermissionDenied.into());
    }
    let raw = match fs::read(&path) {
        Ok(bytes) => bytes,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(e) => return Err(e),
    };
    let snapshot = name == "usage.json";
    let rows = if snapshot {
        if let Ok(rows) = serde_json::from_slice::<Vec<Value>>(&raw)
            && rows.iter().all(Value::is_object)
        {
            return Ok(rows);
        }
        recover_snapshot(&raw)
    } else {
        let mut rows = Vec::new();
        let mut damaged = false;
        for line in raw
            .split(|&c| c == b'\n')
            .filter(|l| !l.iter().all(u8::is_ascii_whitespace))
        {
            match serde_json::from_slice::<Value>(line) {
                Ok(item) if item.is_object() => rows.push(item),
                _ => damaged = true,
            }
        }
        if !damaged {
            return Ok(rows);
        }
        rows
    };
    let backup = root.join(format!("{name}.corrupt-{}-{}", now(), std::process::id()));
    let mut file = fs::File::create_new(backup)?;
    file.write_all(&raw)?;
    file.sync_all()?;
    let repaired = if snapshot {
        serde_json::to_string(&rows)?
    } else {
        rows.iter()
            .map(Value::to_string)
            .collect::<Vec<_>>()
            .join("\n")
    };
    write(root, name, &repaired)?;
    Ok(rows)
}

fn load_events(root: &Path) -> std::io::Result<Vec<Value>> {
    let mut rows = journal_file(root, "usage.json")?;
    let mut seen: std::collections::HashSet<_> =
        rows.iter().filter_map(|r| r["journal_seq"].as_u64()).collect();
    for event in journal_file(root, "usage.jsonl")? {
        if event["journal_seq"].as_u64().is_none_or(|n| seen.insert(n)) {
            rows.push(event);
        }
    }
    rows.sort_by_key(|r| r["journal_seq"].as_u64().unwrap_or_default());
    rows.drain(..rows.len().saturating_sub(LIMIT));
    Ok(rows)
}

// The snapshot remains backwards readable. A durable tail avoids rewriting
// thousands of rows per signal. A crash between snapshot and tail rotation
// is harmless: readers skip sequence numbers already in the snapshot.
#[derive(Default)]
struct Tail {
    seq: u64,
    pending: usize,
    last: HashMap<String, (Value, Value)>,
}
static TAILS: std::sync::LazyLock<Mutex<HashMap<PathBuf, Tail>>> =
    std::sync::LazyLock::new(Default::default);

pub fn history_access<T>(op: impl FnOnce() -> T) -> T {
    let _guard = IO.lock().unwrap();
    TAILS.lock().unwrap().remove(&active_data_dir());
    op()
}
fn key(row: &Value) -> String {
    format!(
        "{}|{}|{}|{}",
        row["session"], row["thread"], row["harness"], row["type"]
    )
}
impl Tail {
    fn load(root: &Path) -> std::io::Result<Self> {
        let mut tail = Self::default();
        for row in load_events(root)? {
            tail.seq = tail.seq.max(row["journal_seq"].as_u64().unwrap_or(0));
            tail.last
                .insert(key(&row), (row["status"].clone(), row["order"].clone()));
        }
        tail.pending = read(root, "usage.jsonl").lines().count();
        Ok(tail)
    }
    fn append(&mut self, root: &Path, row: &mut Value) -> std::io::Result<()> {
        fs::create_dir_all(root)?;
        let path = root.join("usage.jsonl");
        if root.is_symlink() || path.is_symlink() || root.join("usage.json").is_symlink() {
            return Err(std::io::ErrorKind::PermissionDenied.into());
        }
        if self.pending >= 256 || (self.pending > 0 && !root.join("usage.json").exists()) {
            let rows = load_events(root)?;
            write(root, "usage.json", &serde_json::to_string(&rows)?)?;
            write(root, "usage.jsonl", "")?;
            self.pending = 0;
        }
        let next = self
            .seq
            .checked_add(1)
            .ok_or(std::io::ErrorKind::InvalidData)?;
        row["journal_seq"] = json!(next);
        if !root.join("usage.json").exists() {
            write(root, "usage.json", &serde_json::to_string(&[&row])?)?;
        } else {
            let mut file = fs::OpenOptions::new()
                .create(true)
                .append(true)
                .open(path)?;
            file.write_all(format!("\n{row}").as_bytes())?;
            file.sync_data()?;
            self.pending += 1;
        }
        self.seq = next;
        if self.last.len() >= LIMIT {
            self.last.clear();
        }
        self.last
            .insert(key(row), (row["status"].clone(), row["order"].clone()));
        Ok(())
    }
}

fn notifications_muted() -> bool {
    read(&nightshift_dir(), "notifications-muted.txt").trim() == "true"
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
    silent
        || prefs["alerts"] == false
        || time < prefs["snooze"].as_u64().unwrap_or(0)
        || notifications_muted()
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

pub fn redact(s: &str) -> String {
    s.lines()
        .map(|line| {
            for prefix in ["Running: ", "CMD: ", "Terminal: "] {
                if let Some(cmd) = line.trim().strip_prefix(prefix) {
                    return format!("{prefix}{}", activity::command(cmd));
                }
            }
            if safe_line(line) == "[Private detail omitted]" {
                return "[Private detail omitted]".to_owned();
            }
            line.to_string()
        })
        .collect::<Vec<_>>()
        .join("\n")
}
pub fn safe_line(s: &str) -> String {
    let line = s.lines().next().unwrap_or("").trim();
    let lower = line.to_ascii_lowercase();
    if [
        "token=",
        "--token",
        "authorization:",
        "api-key",
        "apikey",
        "--secret",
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
        ("failed", "Failed"),
        ("interrupted", "Interrupted"),
        ("limited", "Usage limit"),
        ("disconnected", "Awaiting reconnection"),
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
    let mut tails = TAILS.lock().unwrap();
    let tail = match tails.entry(root.clone()) {
        std::collections::hash_map::Entry::Occupied(entry) => entry.into_mut(),
        std::collections::hash_map::Entry::Vacant(entry) => match Tail::load(&root) {
            Ok(tail) => entry.insert(tail),
            Err(e) => {
                storage::failed("journal recovery", e);
                return;
            }
        },
    };
    let time = now();
    row["time"] = json!(time);
    let prefs = settings(&root);
    let transition = matches!(row["status"].as_str(), Some("blocked" | "done"))
        && row["notify"] == true
        && tail
            .last
            .get(&key(&row))
            .is_none_or(|(status, order)| *status != row["status"] || *order != row["order"]);
    if transition {
        row["alert"] = json!(true);
    }
    if let Err(e) = tail.append(&root, &mut row) {
        storage::failed("usage.jsonl", e);
        return;
    }
    drop(tails);
    if transition && !quiet(&prefs, time) {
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
        "thread":post.thread,"order":post.order_id,"agent":post.agent,"role":post.role,"cwd":post.cwd,
        "title":root.map(|p|safe_line(&p.body)),"message":safe_line(&post.body),
        "files":files,"images":post.images,"status":post.status,
        "notify":post.kind=="complete" || post.status=="blocked"}),
    );
    if post.kind == "complete" || post.status == "blocked" || post.kind == "order" {
        let _guard = IO.lock().unwrap();
        let dir = active_data_dir();
        if settings(&dir)["memory"] != false
            && let Err(e) = write(&dir, "memory.md", &brief(board, &read(&dir, "memory.md")))
        {
            storage::failed("memory.md", e);
        }
    }
}

fn observations(mut row: Value, data: &Value) -> Value {
    let rt = &data["runtime"];
    if let (Some(agent), Some(model)) = (rt["agent"].as_str(), rt["model"].as_str())
        && orders::valid_key(agent) && model.contains('/') && model.len() <= 200
        && !model.contains(['\n','\r','@','?']) && evidence(&rt["model"]) == model
    {
        let mut observed = json!({"agent":agent,"model":model});
        if let Some(variant) = rt["variant"].as_str().filter(|v| orders::valid_key(v)) {
            observed["variant"] = json!(variant);
        }
        if let Some(run) = rt["run"].as_str().filter(|s| orders::valid_key(s)) {
            observed["run"] = json!(run);
            for field in ["input", "output"] {
                if let Some(count) = rt[field].as_u64() {
                    observed[field] = json!(count);
                }
            }
        }
        row["runtime"] = observed;
    }
    if data["delivery"].is_object() {
        for key in ["pending","rejected","retried","dropped"] {
            if let Some(n) = data["delivery"][key].as_u64() {
                row["delivery"][key] = json!(n);
            }
        }
    }
    if let Some(agent) = data["agent"].as_str().or(data["role"].as_str()).filter(|v| orders::valid_key(v)) {
        row["agent"] = json!(agent);
    }
    if let Some(actor) = data["actorSession"].as_str().filter(|v|orders::valid_key(v)) {
        row["actor_session"] = json!(actor);
    }
    if let Some(files) = data["patchFiles"].as_array() {
        row["files"] = json!(files.iter().take(20).filter_map(Value::as_str).map(safe_line).collect::<Vec<_>>());
    }
    if let Some(files) = data["editPaths"].as_array() {
        row["edits"] = json!(files.iter().take(20).filter_map(Value::as_str).map(safe_line).collect::<Vec<_>>());
    }
    if data["toolFailure"] == true || data["toolRecovered"] == true {
        row["error"] = json!(data["toolFailure"] == true);
        row["recovered"] = json!(data["toolRecovered"] == true);
        row["attempt"] = json!(data["attempt"].as_str().filter(|v| orders::valid_key(v)));
        row["tool"] = json!(evidence(&data["tool"]));
    }
    if let Some(count)=data["toolRepeat"].as_u64() {
        row["repeat"]=json!(count);
    }
    row["cwd"] = json!(workspace::folder());
    row
}

pub fn telemetry(session: &str, data: &Value) {
    let row = observations(json!({"type":"telemetry","session":session}), data);
    if row["delivery"].is_object() || row["runtime"].is_object() || row["error"]==true
        || row["recovered"]==true || row["edits"].is_array() {
        record(row);
    }
}

pub fn signal(harness: &str, session: &str, thread: &str, status: &str, msg: &str, data: &Value) {
    let status = if voice::transient(msg)
        && !matches!(
            status,
            "failed" | "interrupted" | "limited" | "disconnected"
        ) {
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
    record(observations(
        json!({"type":"signal","harness":harness,"session":session,"thread":thread,"status":status,
        "message":safe_line(&redact(msg)),"parent":data["parent"],"file":file.map(safe_line),
        "tool":evidence(&data["tool"]),"error":data["isError"]==true || msg=="A tool reported an error",
        "turn":msg=="New turn started" || data["hookEventName"]=="PreInvocation",
        "retry":voice::transient(msg) || data["isError"]==true,"notify":harness=="API" && status=="done"}),
        data));
}

fn evidence(v: &Value) -> String {
    let raw = match v {
        Value::String(s) => s.as_str(),
        Value::Number(_) | Value::Bool(_) => return v.to_string(),
        _ => return String::new(),
    };
    let cleaned: String = raw
        .chars()
        .filter(|c| !c.is_control() || c.is_whitespace())
        .collect();
    let lower = cleaned.to_ascii_lowercase();
    if [
        "token",
        "password",
        "secret",
        "bearer ",
        "authorization",
        "api_key",
        "api-key",
        "apikey",
        "private key",
        "cookie:",
        "sk-",
        "ghp_",
    ]
    .iter()
    .any(|k| lower.contains(k))
        || (lower.contains("://") && lower.contains('@'))
    {
        return "[Private detail omitted]".into();
    }
    safe_line(&cleaned)
}

fn result_row(input: &Value, depth: u8, remaining: &mut usize) -> Value {
    let status = input["state"].as_str().or(input["status"].as_str())
        .filter(|s| matches!(*s, "passed" | "failed" | "running" | "queued" | "skipped" | "cancelled" | "not run"))
        .unwrap_or("unknown");
    let mut row = json!({"name":evidence(&input["name"]),"status":status});
    if input["truncated"] == true {
        row["truncated"] = json!(true);
    }
    for key in ["expected", "actual", "error", "evidence"] {
        if !input[key].is_null() {
            row[key] = json!(evidence(&input[key]));
        }
    }
    if let Some(ms) = input["duration"].as_u64() {
        row["duration"] = json!(ms);
    }
    let key = if depth == 0 { "cases" } else { "assertions" };
    if depth < 2
        && let Some(items) = input[key].as_array()
    {
        let mut children = Vec::new();
        for item in items {
            if *remaining == 0 {
                row["truncated"] = json!(true);
                break;
            }
            if !item.is_object() {
                continue;
            }
            *remaining -= 1;
            let child = result_row(item, depth + 1, remaining);
            if child["status"] == "failed" {
                row["status"] = json!("failed");
            }
            if child["truncated"] == true {
                row["truncated"] = json!(true);
            }
            children.push(child);
        }
        row[key] = Value::Array(children);
    }
    if row["truncated"] == true && row["status"] == "passed" {
        row["status"] = json!("unknown");
    }
    row
}

pub fn check(data: &Value, thread: &str, order: Option<&str>) {
    let c = &data["check"];
    if !c.is_object() {
        return;
    }
    let mut row = result_row(c, 0, &mut 1000);
    row["type"] = json!("check");
    row["thread"] = json!(thread);
    row["order"] = json!(order);
    row["session"] = json!(data["session"].as_str().filter(|s|orders::valid_key(s)));
    row["cwd"] = json!(workspace::folder());
    for key in ["suite", "run"] {
        row[key] = json!(evidence(&c[key]));
    }
    row["command"] = json!(activity::command(&evidence(&c["command"])));
    if let Some(target)=c["target"].as_str().filter(|v|orders::valid_key(v)) {
        row["target"]=json!(target);
    }
    record(row);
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
        let rows = match load_events(&workspace::directory(project)) {
            Ok(rows) => rows,
            Err(e) => {
                storage::failed("journal recovery", e);
                continue;
            }
        };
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
            if matches!(item["status"].as_str(), Some("working" | "blocked"))
                && item["time"].as_u64().unwrap_or_default()
                    < STARTED.get().copied().unwrap_or_default()
            {
                item["status"] = json!("disconnected");
            }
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
    json!({"project":active,"muted":notifications_muted(),"sessions":sessions.into_values().collect::<Vec<_>>(),"events":recent,
        "prefs":settings(&dir),"memory":read(&dir,"memory.md"),"decisions":read(&dir,"decisions.md"),
        "instructions":read(&dir,"instructions.md"),"research":read(&dir,"research.md")})
}

pub fn respond(mut r: Request, state: &State) {
    let path = r.url().split('?').next().unwrap_or("").to_owned();
    if r.method() == &Method::Get {
        let value = match path.as_str() {
            "/api/room/overview" => {
                let mut value = overview();
                value["orders"] = json!(state.lock().unwrap().board.iter()
                    .filter(|p| p.kind == "order").map(BoardPost::to_json).collect::<Vec<_>>());
                value
            },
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
    if path == "/api/room/mute" {
        let Some(muted) = data["muted"].as_bool() else {
            let _ = r.respond(Response::empty(400));
            return;
        };
        let result = {
            let _guard = IO.lock().unwrap();
            write(
                &nightshift_dir(),
                "notifications-muted.txt",
                &muted.to_string(),
            )
        };
        match result {
            Ok(()) => respond_json(r, 200, json!({"muted":muted})),
            Err(_) => respond_json(
                r,
                500,
                json!({"error":"Could not save notification settings."}),
            ),
        }
        return;
    }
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn damaged_snapshot_keeps_whole_events_before_and_after_damage() {
        let raw = br#"[{"type":"signal","message":"{ok}"},bad,{"type":"check","cases":[{"name":"A"}]}, {"type":"post""#;
        let rows = recover_snapshot(raw);
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0]["message"], "{ok}");
        assert_eq!(rows[1]["cases"][0]["name"], "A");
    }

    #[test]
    fn assertion_failure_overrides_pass_and_masks_sensitive_details() {
        let report = json!({"state":"passed","cases":[{"status":"passed","assertions":[
            {"status":"failed","expected":false,"actual":true,"error":"token=hidden"}
        ]}]});
        let row = result_row(&report, 0, &mut 1000);
        assert_eq!(row["status"], "failed");
        assert_eq!(row["cases"][0]["status"], "failed");
        assert_eq!(row["cases"][0]["assertions"][0]["expected"], "false");
        assert!(!row.to_string().contains("hidden"));
        assert_eq!(result_row(&report, 0, &mut 1)["status"], "unknown");
    }
}
