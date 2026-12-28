use super::*;
use std::{cell::RefCell, io::Write, path::Path};

// One worker serves one HTTP request at a time. Never acknowledge a failed
// nested write (including a write performed by a hook or an order helper).
thread_local! {
    static ERROR: RefCell<Option<String>> = const { RefCell::new(None) };
}

pub fn reset() {
    ERROR.set(None);
}
pub fn error() -> Option<String> {
    ERROR.with_borrow(Clone::clone)
}
pub fn failed(name: &str, err: std::io::Error) {
    let reason = format!("Cannot save {name}: {err}");
    eprintln!("{reason}");
    ERROR.set(Some(reason));
}

pub fn replace(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let parent = path.parent().unwrap_or(Path::new("."));
    fs::create_dir_all(parent)?;
    if parent.is_symlink() || path.is_symlink() {
        return Err(std::io::ErrorKind::PermissionDenied.into());
    }
    static NEXT: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let id = NEXT.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let tmp = parent.join(format!(".ns-{}-{}-{id}.tmp", std::process::id(), now()));
    let mut file = fs::File::create_new(&tmp)?;
    let result = (|| {
        file.write_all(bytes)?;
        file.sync_all()?;
        drop(file);
        fs::rename(&tmp, path)
    })();
    if result.is_err() {
        let _ = fs::remove_file(tmp);
    }
    result
}

impl AppState {
    pub fn persist(&mut self) -> bool {
        let path = progress_path();
        let mut out = String::from(
            "# Nightshift Club Progress Log\n\nLive record of work and comments posted by club members.\n",
        );
        for p in self.board.iter().rev() {
            out.push_str(&render_post_md(p));
        }
        if let Err(e) = replace(&path, out.as_bytes()) {
            self.board.clone_from(&self.saved_board);
            self.threads.clone_from(&self.saved_threads);
            self.active_thread.clone_from(&self.saved_thread);
            self.storage_error = Some(e.to_string());
            failed("progress.md", e);
            return false;
        }
        self.saved_board.clone_from(&self.board);
        self.saved_threads.clone_from(&self.threads);
        self.saved_thread.clone_from(&self.active_thread);
        self.storage_error = None;
        true
    }
}
