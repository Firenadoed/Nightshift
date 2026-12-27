//! Explicitly advertised, short-lived connector actions. No local command execution.
use super::*;

pub struct Pending {
    post: u64,
    thread: String,
    order: String,
    session: String,
    request: String,
    expires: u64,
    allowed: Vec<String>,
    selection: Option<Value>,
    delivered: bool,
    result: Option<String>,
}

impl Pending {
    pub fn register(state: &mut AppState, data: &Value, post: &BoardPost) {
        let Some(order) = post.order_id.as_ref() else {
            return;
        };
        let Some(request) = data["request_id"].as_str().filter(|s| orders::valid_key(s)) else {
            return;
        };
        if post.kind != "step" || post.status != "blocked" || post.session.is_empty() {
            return;
        }
        let allowed: Vec<_> = data["actions"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(Value::as_str)
            .filter(|a| matches!(*a, "approve" | "decline" | "retry" | "reply" | "cancel"))
            .map(str::to_owned)
            .collect();
        if allowed.is_empty() {
            return;
        }
        state.pending_actions.retain(|p| p.expires > now());
        if state
            .pending_actions
            .iter()
            .any(|p| p.request == request && p.session == post.session)
        {
            return;
        }
        state.pending_actions.push(Self {
            post: post.id,
            thread: post.thread.clone(),
            order: order.clone(),
            session: post.session.clone(),
            request: request.into(),
            expires: now() + 600_000,
            allowed,
            selection: None,
            delivered: false,
            result: None,
        });
    }

    fn live(&self, board: &[BoardPost]) -> bool {
        self.expires > now()
            && board.iter().any(|p| {
                p.id == self.post
                    && p.status == "blocked"
                    && p.order_id.as_ref() == Some(&self.order)
                    && p.thread == self.thread
            })
            && board.iter().any(|p| {
                p.kind == "order"
                    && p.status == "blocked"
                    && p.order_id.as_ref() == Some(&self.order)
                    && p.thread == self.thread
            })
    }

    pub fn public(&self, board: &[BoardPost]) -> Option<Value> {
        self.live(board).then(||json!({"post":self.post,"order":self.order,"thread":self.thread,
            "session":self.session,"request_id":self.request,"actions":self.allowed,
            "state":self.result.as_deref().unwrap_or(if self.delivered {"delivered"} else if self.selection.is_some() {"pending"} else {"waiting"})}))
    }
}

pub fn exchange(state: &mut AppState, data: &Value) -> Result<Value, &'static str> {
    let pending = state
        .pending_actions
        .iter_mut()
        .find(|p| {
            data["order_id"] == p.order
                && data["session"] == p.session
                && data["thread"] == p.thread
                && data["request_id"] == p.request
                && data["post"] == p.post
        })
        .ok_or("Unknown request")?;
    if !pending.live(&state.board) || pending.result.is_some() {
        return Err("Request expired or resolved");
    }
    match data["op"].as_str() {
        Some("select")
            if pending.selection.is_none()
                && pending.allowed.iter().any(|a| data["action"] == *a) =>
        {
            let text = data["text"].as_str().unwrap_or("").trim();
            if data["action"] == "reply" && text.is_empty() {
                return Err("Reply cannot be empty");
            }
            pending.selection = Some(json!({"action":data["action"],"text":text}));
            Ok(json!({"state":"pending"}))
        }
        Some("poll") if !pending.delivered => {
            pending.delivered = pending.selection.is_some();
            Ok(json!({"selection":pending.selection}))
        }
        Some("ack") if pending.delivered && data["ok"].is_boolean() => {
            pending.result = Some(
                if data["ok"] == true {
                    "confirmed"
                } else {
                    "failed"
                }
                .into(),
            );
            Ok(json!({"state":pending.result}))
        }
        _ => Err("Unsupported action or duplicate submission"),
    }
}
