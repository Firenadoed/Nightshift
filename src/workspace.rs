//! Route incoming signals independently of the room currently on screen.
use super::*;
use std::{
    cell::RefCell,
    sync::{LazyLock, RwLock},
};

pub static SWITCH: RwLock<()> = RwLock::new(());
static ROOMS: LazyLock<Mutex<HashMap<String, State>>> = LazyLock::new(Default::default);
static OWNERS: LazyLock<Mutex<HashMap<String, String>>> = LazyLock::new(|| {
    let data = fs::read(nightshift_dir().join("owners.json")).unwrap_or_default();
    Mutex::new(serde_json::from_slice(&data).unwrap_or_default())
});

fn save(owners: &HashMap<String, String>) -> bool {
    if let Err(e) = storage::replace(
        &nightshift_dir().join("owners.json"),
        &serde_json::to_vec(owners).unwrap(),
    ) {
        storage::failed("session routing", e);
        return false;
    }
    true
}
thread_local! {
    static ROOT: RefCell<Option<String>> = const { RefCell::new(None) };
    static FOLDER: RefCell<Option<String>> = const { RefCell::new(None) };
}

pub struct Scope(Option<String>, Option<String>);
impl Drop for Scope {
    fn drop(&mut self) {
        ROOT.set(self.0.take());
        FOLDER.set(self.1.take());
    }
}

pub fn enter(project: String) -> Scope {
    Scope(ROOT.replace(Some(project)), FOLDER.replace(None))
}

// A global room still has distinct working directories. Keep their identity
// separate from storage routing, which must only use registered roots.
pub fn folder() -> String {
    FOLDER.with_borrow(Clone::clone).unwrap_or_else(current)
}

pub fn scoped() -> Option<String> {
    ROOT.with_borrow(Clone::clone)
}

pub fn current() -> String {
    active_project_path()
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_else(|| "global".into())
}

pub fn watches_session(session: &str, project: &str) -> bool {
    OWNERS.lock().unwrap().get(&format!("antigravity:{session}"))
        .is_none_or(|owner| owner == project)
}

fn load() -> AppState {
    let mode = load_club_mode();
    let roster = parse_club_md(&load_or_create_club_md(&mode), &mode);
    let mut state = AppState::new(mode, roster, load_progress_board());
    state.reconcile_orders();
    state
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
    route_input(state, input, harness, false)
}

pub fn route_connect(state: &State, input: &Value, harness: &str) -> Option<(Scope, State)> {
    route_input(state, input, harness, true)
}

fn route_input(state: &State, input: &Value, harness: &str, connect: bool) -> Option<(Scope, State)> {
    let list = load_projects();
    let session = input["session"]
        .as_str()
        .or(input["conversationId"].as_str())
        .or(input["sessionId"].as_str())
        .unwrap_or("");
    let key = format!("{}:{session}", harness.to_ascii_lowercase());
    let path = input["cwd"]
        .as_str()
        .filter(|s| !s.is_empty())
        .or_else(|| {
            input["workspacePaths"]
                .as_array()?
                .iter()
                .filter_map(Value::as_str)
                .find(|s| !s.is_empty())
        })
        .unwrap_or("");
    let known = |name: &str| name == "global" || list.projects.iter().any(|p| p["path"] == name);
    let active = current();
    let mut owners = OWNERS.lock().unwrap();
    let opencode = harness.eq_ignore_ascii_case("OpenCode");
    let global_owner = owners.get(&key).is_some_and(|owner| owner == "global");
    let project = if let Some(target) = input["project"].as_str() {
        if !known(target)
            || (!path.is_empty()
                && target != "global"
                && !path_in_project(&PathBuf::from(target), path))
        {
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
            .or_else(|| {
                (active == "global" || (harness == "Antigravity" && global_owner)
                    || (opencode && (global_owner || connect
                    || activity::Activity::global_consent().contains(session))))
                    .then(|| "global".to_owned())
            })?
    } else if let Some(owner) = owners.get(&key) {
        if !known(owner) {
            return None;
        }
        owner.clone()
    } else if list.projects.is_empty() || (harness == "Board" && input["source"] == "user") {
        active.clone()
    } else {
        return None;
    };
    if !session.is_empty()
        && orders::valid_key(session)
        && owners
            .get(&key)
            .is_none_or(|old| !old.is_empty() && old != &project)
        && (project != "global" || !opencode || connect)
    {
        // Never guess when two workspaces claim the same session.
        let value = if owners.contains_key(&key) {
            String::new()
        } else {
            project.clone()
        };
        let mut next = owners.clone();
        next.insert(key, value);
        if !save(&next) {
            return None;
        }
        *owners = next;
    }
    drop(owners);
    let scope = enter(project.clone());
    if project == "global" && std::path::Path::new(path).is_absolute()
        && !path.chars().any(char::is_control) && path.len() <= 4096
    {
        FOLDER.set(Some(path.to_owned()));
    }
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
    let mut owners = OWNERS.lock().unwrap();
    owners.retain(|_, p| p != path);
    save(&owners);
}

pub fn directory(project: &str) -> PathBuf {
    if project == "global" {
        nightshift_dir()
    } else {
        PathBuf::from(project).join(".nightshift")
    }
}
