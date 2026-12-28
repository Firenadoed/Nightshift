use super::*;

pub(super) fn valid_key(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 160
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_:.".contains(&b))
}

pub(super) fn live_status(status: &str) -> bool {
    matches!(status, "working" | "blocked")
}

pub(super) fn open_status(status: &str) -> bool {
    live_status(status) || status == "disconnected"
}

impl AppState {
    // The persisted roots are the active-order index. Clearing, renaming or
    // switching projects cannot leave a second, stale session map behind.
    pub(super) fn current_order_id(&self, thread: &str, session: &str) -> Option<String> {
        self.board
            .iter()
            .find(|p| {
                p.thread == thread
                    && p.kind == "order"
                    && open_status(&p.status)
                    && (session.is_empty() || p.session == session)
            })?
            .order_id
            .clone()
    }

    pub(super) fn order_status(&self, thread: &str, session: &str) -> Option<&str> {
        self.board.iter().find(|p| {
            p.thread == thread && p.kind == "order" && open_status(&p.status)
                && (session.is_empty() || p.session == session)
        }).map(|p| p.status.as_str())
    }

    pub(super) fn continuation_thread(&self, session: &str) -> Option<String> {
        self.board.iter().find(|p| {
            p.kind == "order" && p.session == session && open_status(&p.status)
        }).map(|p| p.thread.clone())
    }

    pub(super) fn reconcile_orders(&mut self) {
        let open: HashSet<_> = self.board.iter().filter(|p| p.kind == "order" && open_status(&p.status))
            .filter_map(|p| Some((p.thread.clone(), p.order_id.clone()?))).collect();
        let mut desks = HashSet::new();
        let mut changed = false;
        for p in &mut self.board {
            if !p.order_id.as_ref().is_some_and(|id| open.contains(&(p.thread.clone(), id.clone()))) {
                continue;
            }
            if live_status(&p.status) {
                p.status = "disconnected".into();
                changed = true;
            }
            if p.status == "disconnected" {
                desks.insert(p.agent.clone());
            }
        }
        if changed {
            self.board_rev += 1;
            // Keep the recovered view even if the disk is temporarily unwritable.
            self.saved_board.clone_from(&self.board);
            self.persist();
        }
        for desk in desks {
            self.update_desk_only(&desk, "disconnected", "Waiting for a new session signal");
        }
    }

    pub(super) fn begin_order(&mut self, thread: &str, session: &str, goal: &str) -> String {
        let goal = goal.trim().lines().next().unwrap_or("");
        if let Some(id) = self.current_order_id(thread, session) {
            self.resume_order(thread, &id);
            if !goal.is_empty()
                && !goal.starts_with("/nightshift")
                && let Some(root) = self.board.iter_mut().find(|p| {
                    p.kind == "order"
                        && p.thread == thread
                        && p.order_id.as_ref() == Some(&id)
                        && p.body == "Working on the latest request"
                })
            {
                root.body = goal.chars().take(180).collect();
                self.board_rev += 1;
                self.persist();
            }
            return id;
        }
        let title = if goal.is_empty() {
            "Working on the latest request"
        } else {
            goal
        };
        let lead = self.lead_id();
        self.post_order(
            &lead,
            None,
            "working",
            Some(thread),
            title,
            vec![],
            vec![],
            None,
            "order",
            session,
        )
        .order_id
        .unwrap()
    }

    pub(super) fn resume_order(&mut self, thread: &str, id: &str) {
        let mut changed = false;
        for p in &mut self.board {
            if p.thread != thread || p.order_id.as_deref() != Some(id) {
                continue;
            }
            if p.kind == "order" && matches!(p.status.as_str(), "disconnected" | "blocked") {
                p.status = "working".into();
                changed = true;
            } else if p.status == "blocked" {
                // Work resumed; the approval prompt is no longer active, but
                // resuming is not proof that any work was completed.
                p.status = "idle".into();
                changed = true;
            }
        }
        if changed {
            self.board_rev += 1;
            if self.persist() {
                self.release_blocked(&format!("board:{thread}:{id}"), "Work resumed");
            }
        }
    }

    pub(super) fn warn_step(&mut self, thread: &str, order: &str, raw: &str) -> Option<BoardPost> {
        let p = self.board.iter_mut().find(|p| {
            p.thread == thread
                && p.order_id.as_deref() == Some(order)
                && matches!(p.kind.as_str(), "step" | "order")
        })?;
        let warning = format!("WARN: {}", voice::fallback_board_note(raw, "blocked"));
        let changed = !p.details.contains(&warning);
        if changed {
            p.details.push(warning);
        }
        let post = p.clone();
        if changed {
            self.board_rev += 1;
            self.persist();
        }
        Some(post)
    }

    pub(super) fn record_tool(
        &mut self,
        thread: &str,
        order: &str,
        agent: &str,
        details: Vec<String>,
        role: Option<&str>,
    ) {
        if let Some(post) = self.board.iter_mut().find(|p| {
            p.thread == thread
                && p.order_id.as_deref() == Some(order)
                && p.agent == agent
                && p.kind == "step"
                && p.status == "working"
        }) {
            let before = post.details.len();
            for d in details {
                if post.details.len() < 40 && !post.details.contains(&d) {
                    post.details.push(d);
                }
            }
            if post.details.len() != before {
                self.board_rev += 1;
                self.persist();
            }
            return;
        }
        let body = if role.is_some() {
            "Picked up the assignment."
        } else if matches!(agent, "viz" | "design") {
            "Preparing the visuals."
        } else if details.iter().any(|d| d.starts_with("FILE:")) {
            "Updating the project files."
        } else {
            "Working through the request."
        };
        self.post_order(
            agent,
            role,
            "working",
            Some(thread),
            body,
            details,
            vec![],
            Some(order),
            "step",
            "",
        );
    }
}

pub(super) fn trim_board(board: &mut Vec<BoardPost>) {
    // Evict entire old groups rather than dropping the header of a timeline.
    while board.len() > 400 {
        if let Some(index) = board.iter().rposition(|p| {
            p.order_id.is_none()
                || (p.kind == "order" && !open_status(&p.status))
        }) {
            let old = board.remove(index);
            if old.order_id.is_some() {
                board.retain(|p| p.thread != old.thread || p.order_id != old.order_id);
            }
        } else {
            let index = board
                .iter()
                .rposition(|p| p.kind != "order")
                .unwrap_or(board.len() - 1);
            board.remove(index);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn legacy_notes_and_active_orders_survive_markdown_round_trip() {
        let md = "\
---\n<!-- ns:time=1;desk=0;agent=lead;status=done;thread=General;pinned=1 -->\n### Lead\n\nLegacy\n\
---\n<!-- ns:time=2;desk=0;agent=lead;status=working;thread=General;kind=order;order_id=a;session=one -->\n### Lead\n\nBuild\n\
---\n<!-- ns:time=3;desk=0;agent=lead;status=blocked;thread=General;kind=order;order_id=b;session=two -->\n### Lead\n\nReview\n\
---\n<!-- ns:time=4;desk=1;agent=dev;status=done;thread=General;kind=step;order_id=a -->\n### Developer\n\nEdited\n\n<!-- ns:details -->\n- FILE: main.rs\n";
        let saved: String = parse_progress_board(md)
            .iter()
            .rev()
            .map(render_post_md)
            .collect();
        let state = AppState::new("coding".into(), vec![], parse_progress_board(&saved));
        assert_eq!(
            state.current_order_id("General", "one").as_deref(),
            Some("a")
        );
        assert_eq!(
            state.current_order_id("General", "two").as_deref(),
            Some("b")
        );
        assert_eq!(state.current_order_id("Other", "one"), None);
        assert_eq!(state.board[0].details, ["FILE: main.rs"]);
        assert_eq!(state.board[3].kind, "note");
        assert!(state.board[3].pinned && state.board[3].order_id.is_none());
    }

    #[test]
    fn summary_names_edits_once_and_does_not_infer_test_results() {
        let details = [
            "FILE: Edited src/main.rs",
            "FILE: main.rs",
            "FILE: office.css",
            "CMD: cargo test",
        ];
        assert_eq!(
            voice::turn_summary(&details.map(String::from)),
            "Updated main.rs and office.css."
        );
    }
}
