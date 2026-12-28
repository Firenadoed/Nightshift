use super::*;

#[derive(Default)]
pub struct Activity {
    pub allowed: HashSet<String>,
    pub detached: HashSet<String>,
    claims: HashMap<(String, String), (String, u64, String)>,
    receipts: VecDeque<(String, u64)>,
    pub ignored: usize,
    pub received: u64,
    pub finished: HashSet<(String, String)>,
    pub models: Vec<String>,
    pub connector_protocol: Option<u64>,
}

impl Activity {
    pub fn global_consent() -> HashSet<String> {
        fs::read(nightshift_dir().join("consent.json")).ok()
            .and_then(|bytes| serde_json::from_slice::<Value>(&bytes).ok())
            .filter(|data| now().saturating_sub(data["time"].as_u64().unwrap_or(0)) < 86_400_000)
            .and_then(|data| serde_json::from_value(data["sessions"].clone()).ok())
            .unwrap_or_default()
    }

    pub fn load() -> Self {
        let mut result = Self::default();
        // Project files must not grant permission to monitor global sessions.
        if active_project_path().is_none() {
            result.allowed = Self::global_consent();
        }
        if let Ok(bytes) = fs::read(active_data_dir().join("receipts.json")) {
            result.receipts = serde_json::from_slice(&bytes).unwrap_or_default();
        }
        result
    }
    pub fn consent(&self) {
        if active_project_path().is_none()
            && let Err(e) = storage::replace(
                &nightshift_dir().join("consent.json"),
                json!({"time":now(),"sessions":self.allowed})
                    .to_string()
                    .as_bytes(),
            )
        {
            storage::failed("consent.json", e);
        }
    }
    fn identity(source: &str, data: &Value) -> Option<(String, u64)> {
        let session = data["session"]
            .as_str()
            .or(data["conversationId"].as_str())
            .unwrap_or("");
        let stream = data["stream"].as_str().filter(|v| orders::valid_key(v));
        if let (Some(stream), Some(seq)) = (stream, data["sequence"].as_u64()) {
            return Some((format!("{source}|{session}|seq:{stream}"), seq));
        }
        let id = data["event_id"].as_str().filter(|v| orders::valid_key(v))?;
        Some((format!("{source}|{session}|id:{id}"), 1))
    }
    pub fn duplicate(&self, source: &str, data: &Value) -> bool {
        Self::identity(source, data)
            .is_some_and(|(key, seq)| self.receipts.iter().any(|(k, n)| k == &key && *n >= seq))
    }
    pub fn acknowledge(&mut self, source: &str, data: &Value) {
        if storage::error().is_some() {
            return;
        }
        self.received = now();
        if let Some((key, seq)) = Self::identity(source, data) {
            let mut next = self.receipts.clone();
            next.retain(|(k, _)| k != &key);
            next.push_front((key, seq));
            next.truncate(512);
            if let Err(e) = storage::replace(
                &active_data_dir().join("receipts.json"),
                &serde_json::to_vec(&next).unwrap(),
            ) {
                storage::failed("receipts.json", e);
            } else {
                self.receipts = next;
            }
        }
    }
}

impl AppState {
    pub fn claim(&mut self, owner: &str, desk: &str, status: &str, msg: &str) {
        let key = (owner.to_owned(), desk.to_owned());
        if orders::live_status(status) {
            if status == "working" {
                self.release_blocked(owner, "Work resumed");
            }
            self.activity
                .claims
                .insert(key, (status.into(), now(), journal::redact(msg).chars().take(240).collect()));
        } else {
            self.activity.claims.remove(&key);
        }
        self.refresh_desk(desk, status, msg);
    }

    fn refresh_desk(&mut self, desk: &str, status: &str, msg: &str) {
        let time = now();
        let current = self
            .activity
            .claims
            .iter()
            .filter(|((_, id), (st, seen, _))| {
                id == desk && (st == "blocked" || time.saturating_sub(*seen) < 300_000)
            })
            .map(|(_, v)| v)
            .max_by_key(|(st, seen, _)| (st == "blocked", *seen))
            .cloned();
        if let Some((effective, seen, text)) = current {
            self.update_desk_only(desk, &effective, &text);
            if let Some(a) = self.office.get_mut(desk) {
                a["events"][0]["time"] = json!(seen);
            }
        } else {
            self.update_desk_only(desk, status, &journal::redact(msg));
        }
    }

    pub fn expire_claims(&mut self) {
        let time = now();
        let mut desks = HashSet::new();
        self.activity.claims.retain(|(_, desk), (status, seen, _)| {
            if status == "working" && time.saturating_sub(*seen) >= 300_000 {
                desks.insert(desk.clone());
                false
            } else {
                true
            }
        });
        for desk in desks {
            self.refresh_desk(&desk, "stale", "No recent signal");
        }
    }

    fn release_claims(&mut self, owner: &str, only_blocked: bool, status: &str, msg: &str) {
        let mut desks = Vec::new();
        self.activity.claims.retain(|(key, desk), (state, _, _)| {
            if key == owner && (!only_blocked || state == "blocked") {
                desks.push(desk.clone());
                false
            } else {
                true
            }
        });
        for desk in desks {
            self.refresh_desk(&desk, status, msg);
        }
    }

    pub fn release(&mut self, owner: &str, status: &str, msg: &str) {
        self.release_claims(owner, false, status, msg);
    }

    pub fn release_blocked(&mut self, owner: &str, msg: &str) {
        self.release_claims(owner, true, "idle", msg);
    }

    pub fn terminate_order(&mut self, thread: &str, session: &str, status: &str, msg: &str) {
        let Some(order) = self.current_order_id(thread, session) else {
            return;
        };
        let mut changed = false;
        let mut desks = HashSet::new();
        let reason: String = journal::redact(msg).lines().next().unwrap_or("").chars().take(160).collect();
        for post in &mut self.board {
            if post.thread == thread
                && post.order_id.as_ref() == Some(&order)
                && (orders::live_status(&post.status)
                    || (post.kind == "order" && post.status == "disconnected"))
            {
                if post.status != status {
                    desks.insert(post.agent.clone());
                    post.status = status.into();
                    changed = true;
                }
                if post.kind == "order" && !reason.is_empty() && reason != status
                    && post.details.len() < 40 && !post.details.contains(&reason) {
                    post.details.push(reason.clone());
                    changed = true;
                }
            }
        }
        if !changed { return; }
        self.board_rev += 1;
        if self.persist() {
            self.release(&format!("board:{thread}:{order}"), status, msg);
            for desk in desks {
                self.refresh_desk(&desk, status, msg);
            }
            if let Some(root) = self.board.iter().find(|p| {
                p.kind == "order" && p.order_id.as_ref() == Some(&order) && p.thread == thread
            }) {
                journal::posted(&self.board, root);
            }
        }
    }
    pub fn disconnect(&mut self) {
        self.activity.allowed.clear();
        self.activity.claims.clear();
        self.activity.finished.clear();
        self.activity.consent();
    }
}

pub fn ack(r: Request) {
    if let Some(reason) = storage::error() {
        respond_json(r, 507, json!({"ok":false,"error":reason}));
    } else {
        let _ = r.respond(Response::empty(204));
    }
}

pub fn command(raw: &str) -> String {
    let mut words = raw.split_whitespace();
    let first = words
        .next()
        .unwrap_or("")
        .rsplit(['\\', '/'])
        .next()
        .unwrap_or("");
    if !first
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || ".-_".contains(c))
        || first.len() > 40
    {
        return "command".into();
    }
    match words.next() {
        Some("test") => format!("{first} test"),
        Some("run") if words.next() == Some("test") => format!("{first} run test"),
        _ => first.into(),
    }
}
