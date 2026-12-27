//! Route incoming signals independently of the room currently on screen.
use super::*;
use std::{
    cell::RefCell,
    sync::{LazyLock, RwLock},
};

pub static SWITCH: RwLock<()> = RwLock::new(());
static ROOMS: LazyLock<Mutex<HashMap<String, State>>> = LazyLock::new(Default::default);
static OWNERS: LazyLock<Mutex<HashMap<String, String>>> = LazyLock::new(Default::default);
thread_local! {
    static ROOT: RefCell<Option<String>> = const { RefCell::new(None) };
}

pub struct Scope(Option<String>);
impl Drop for Scope {
    fn drop(&mut self) {
        ROOT.set(self.0.take());
    }
}

pub fn enter(project: String) -> Scope {
    Scope(ROOT.replace(Some(project)))
}

pub fn scoped() -> Option<String> {
    ROOT.with_borrow(Clone::clone)
}

pub fn current() -> String {
    active_project_path()
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_else(|| "global".into())
}

fn load() -> AppState {
    let mode = load_club_mode();
    let roster = parse_club_md(&load_or_create_club_md(&mode), &mode);
    AppState::new(mode, roster, load_progress_board())
}

pub fn switch(state: &State, next: Option<PathBuf>) {
    let old = current();
    *ACTIVE_PROJECT.lock().unwrap() = next;
    let new = current();
    if old == new {
        return;
    }
    let mut rooms = ROOMS.lock().unwrap();
    let mut live = state.lock().unwrap();
    let mut incoming = rooms
        .remove(&new)
        .and_then(|s| Arc::try_unwrap(s).ok())
        .map(|s| s.into_inner().unwrap())
        .unwrap_or_else(load);
    incoming.generation = live.generation.wrapping_add(1);
    incoming.board_rev = live.board_rev.wrapping_add(1);
    incoming.hook_opted_in = incoming.connected_sessions.clone();
    let outgoing = std::mem::replace(&mut *live, incoming);
    rooms.insert(old, Arc::new(Mutex::new(outgoing)));
}

pub fn route(state: &State, input: &Value, harness: &str) -> Option<(Scope, State)> {
    let list = load_projects();
    let session = input["session"]
        .as_str()
        .or(input["conversationId"].as_str())
        .or(input["sessionId"].as_str())
        .unwrap_or("");
    let key = format!("{harness}:{session}");
    let mut paths = input["workspacePaths"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(Value::as_str)
        .chain(input["cwd"].as_str())
        .filter(|p| !p.is_empty());
    let path = paths.next().unwrap_or("");
    let known = |name: &str| name == "global" || list.projects.iter().any(|p| p["path"] == name);
    let active = current();
    let mut owners = OWNERS.lock().unwrap();
    let project = if let Some(target) = input["project"].as_str() {
        if !known(target) {
            return None;
        }
        target.to_owned()
    } else if !path.is_empty() {
        list.projects
            .iter()
            .filter_map(|p| p["path"].as_str())
            .filter(|root| path_in_project(&PathBuf::from(root), path))
            .max_by_key(|p| p.len())
            .map(str::to_owned)
            .or_else(|| (active == "global").then_some(active.clone()))?
    } else {
        owners
            .get(&key)
            .filter(|p| known(p))
            .cloned()
            .unwrap_or_else(|| active.clone())
    };
    if !session.is_empty() {
        owners.insert(key, project.clone());
    }
    drop(owners);
    let scope = enter(project.clone());
    let routed = if project == active {
        state.clone()
    } else {
        ROOMS
            .lock()
            .unwrap()
            .entry(project)
            .or_insert_with(|| Arc::new(Mutex::new(load())))
            .clone()
    };
    Some((scope, routed))
}

pub fn forget(path: &str) {
    ROOMS.lock().unwrap().remove(path);
    OWNERS.lock().unwrap().retain(|_, p| p != path);
}

pub fn directory(project: &str) -> PathBuf {
    if project == "global" {
        nightshift_dir()
    } else {
        PathBuf::from(project).join(".nightshift")
    }
}
