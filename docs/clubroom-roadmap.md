# Nightshift — A clubroom that remembers your work

**Status:** The first studio implementation is available. See [Clubroom tools](../README.md#clubroom-tools) for controls and connector setup. This document also describes longer-term targets.

**Implemented:** 576 × 360 day and evening rooms, layered LibreSprite station art and desk markers, QA bench and isolated practice scenes, project notebooks and handoffs, cross-project session screen, tray and optional ntfy alerts, scheduled recap reminders, manual task queue, image gallery and comparison, Git changes and patch checkpoints, observed time reports, research templates and connector-advertised board actions.

**Boundaries:** The built-in IDE hooks report activity; they do not run arbitrary commands, approve prompts or execute a queued assignment. Interactive replies require a connector that implements the acknowledgement protocol. The preview opens a supplied local URL. Checkpoints save tracked changes for manual review. Research checks match citation keys rather than verifying publications. More character poses, automatic runner integrations, a full artifact index and automatic project-server discovery remain future work.

**Goal:** Open the room and answer three questions in seconds: What changed? Who needs me? Where should I pick up? Keep the animated room as the home screen, with useful information attached to objects people already recognize.

Current visual references: [Clubroom](preview.png) · [Clickable objects](hotspots.png) · [Board](board.png) · [Roster](roster.png).

## 1. The experience

**Morning.** A folded report sits in the mail tray. Open it to see completed orders, outstanding decisions, changed files and new art since the last recap. Selecting a thumbnail opens the existing lightbox. Selecting a decision opens the exact order and step.

**While working.** A developer edits the inventory screen, a researcher checks sources in another project, and QA needs permission to run a test. The QA desk raises a small envelope. The wall monitor shows one pending decision across all projects. A single notification can take you straight there, even while the room is in the tray.

**Switching tools.** Open the project notebook, review the handoff, then start `/nightshift` in the next supported tool. It reads the approved project summary and identifies the next task. It does not assume that an old suggestion is permission to execute it.

**Leaving for the day.** Mark a checkpoint, review what's next, and dock the miniature room. The rest of the club can keep working through connected tools. Nightshift records observed activity; it is not itself an agent runner.

## 2. Make the room the interface

### A slightly larger room

The current `#world` uses a **520 × 326** reference canvas. Both floors share the layout, with six visible desks each. Prototype **576 × 360** first, about 11% wider and 10% taller. Treat this as a layout study, not a requirement to stretch the art.

- Add actual floor and wall space, especially along the back and right walls. Preserve the existing isometric angles, tile spacing, character scale, desk spacing, shadows and daylight/evening palettes.
- Start by placing the old canvas at **(+28, +17)** in the larger frame. Extend the wall and floor edges by hand. Adjust this origin to the pixel grid before final export. Keep character feet, chair seats and desk surfaces aligned.
- Let the room fill more of the window by reducing unused margins. Compare effective character size at 1366 × 768 and 1920 × 1080; a larger source canvas can otherwise make the occupants look smaller. Retain fit, zoom, pan and reset.
- Keep the front aisle, cat, door, window and character walking paths clear. If the room looks busy, combine functions into one object before adding another piece of furniture.
- Use the **same object positions on both floors**. Give the evening floor warmer lamps and cooler ambient shadows. Keep both floors available in Research and Coding modes.

Conceptual placement, not a replacement for the isometric scene:

```text
 BACK WALL       Window       Blackboard       Clock    Session screen
                                             Roster     Bookcase
 LEFT AISLE        Desk 1       Desk 2       Desk 3       Notebook
 Door                                                     Art rail
 Cat               Desk 4       Desk 5       Desk 6       QA bench
                    Open aisle for handoffs and recess
 FRONT EDGE      Connections   Mail tray     Project     Room controls
```

### Object map

| Object | What you see at rest | What opens |
|---|---|---|
| Existing blackboard | Chalk order count; small mark for unanswered requests | Threaded board, pinned actions, task queue and checkpoint history |
| Back-wall session screen | A few steady activity lights and a pending count | All projects and sessions, with status, current action and last signal |
| Existing bookcase + tabbed notebook | Bookmark on the active project | Memory, instructions, decisions, handoff, research library and existing Markdown editor |
| Existing roster board | Pinned member portraits | Roster, responsibilities, project assignments |
| Desk character or monitor | Current work pose and one status marker | Assignment, actual activity, files, checks, time, history and linked session |
| Front mail tray | Folded report or raised envelope | Morning recap, standup, unresolved requests and notification history |
| Wall clock | Clock hands; no constantly changing numbers | Observed work time, waiting time, turns and CSV reports |
| Art rail / contact sheet | One recent preview or blank paper | Artifact gallery, comparisons, screenshots, builds and local previews |
| QA bench | Small CRT and a clipboard | Real test results and a separate practice mode |
| Existing sleeping cat, doors and window | Familiar recess and floor-switch cues | Keep their current actions |

### Shared UI language

- Sample outlines, wood, paper, chalk, navy shadows and accent colors from the existing art. Use a matching light direction and contact shadows so objects look placed, not pasted on.
- Use small pixel icons and short labels for controls. Keep ordinary readable type for messages, code, diffs and long notes. Use the pixel font only for short headings if legible.
- Restyle **existing surfaces**, too: Connections as a radio panel, agent details as a desk card, Board as a chalkboard with paper orders, Library as a notebook, Guide as a field manual, and Chat as a message slip. Keep familiar labels and keyboard behavior.
- Keep normal HUD controls compact along the lower edge. Group infrequent controls behind one **Room** menu on narrow windows. Do not add a permanent toolbar for every new feature.
- Open short interactions in a panel attached to the selected object. Use a larger reading view for diffs, research tables and multi-session lists. Keep the room visible where space permits; restore focus and camera position on close.
- Show object labels only on hover, keyboard focus or **Labels**. Include all actions in a keyboard-accessible room menu. Give tiny props larger invisible hit areas without covering neighboring controls.
- Use a shape **and** a name for every state. Support reduced motion, silent mode, high contrast and keyboard navigation. Keep important text out of sprites.

| State | Room cue | Behavior |
|---|---|---|
| Working | Pencil or steady green lamp | Short typing or reading loop |
| Waiting for approval | Amber envelope | Raise once, then stay still until resolved |
| Blocked | Red stop marker | Concerned pose and visible reason |
| Possibly stuck | Small hourglass | Suggest an inspection; no automatic failure claim |
| Completed | Check slip | Brief celebration once per order |
| Idle / disconnected | Resting pose / unplugged icon | Distinguish a quiet desk from a lost connection |

## 3. Fix the testing UI so it belongs in the room

There are two different jobs: **inspect real QA activity** and **try Nightshift's presentation**. Use the same visual language but clearly distinguish the data. The current UI has sample dialogue in Connections and a disabled sample-data path in `public/office.js` (`sample=false`). Verify those paths before reusing them.

### Real checks — QA bench

Place a small angled CRT, clipboard, pencil cup and two indicator lights on the right-side workbench. Match the desk wood and monitor frames. Make the same panel accessible from QA Tester / Verifier details and the relevant order.

```text
 ┌─ QA bench · Live ──────────────────────┐
 │ Nightshift / Board search              │
 │ ✓ 8 passed   × 1 failed   – 2 skipped  │
 │                                        │
 │ × Search after changing projects       │
 │   Expected 2 results; received 0.      │
 │   [View evidence] [Open order]         │
 │                                        │
 │ Last run 10:24 AM · 12 s    [Details]  │
 └────────────────────────────────────────┘
```

- Show project, order, suite, elapsed time, last result and evidence. Keep raw output in expandable details. Long commands wrap or scroll inside the panel.
- Support **not run, queued, running, passed, failed, skipped, cancelled, unknown**. Animate only while running. If only a command start was observed, say “Result unavailable.” Never infer passing tests from an order finishing.
- Group retries under the original check. Keep the latest result prominent and earlier attempts available. Failed checks are not automatically requests for user intervention.
- Only show **Run again** when the connected tool can actually run that check and report the result. Otherwise offer **Copy command** or **Open session**.

### Practice mode — test the room itself

- Place **Try the room** behind a small switch on the QA bench and in Guide. Use a clipboard-sized panel inside the room rather than a floating developer toolbar.
- Keep a visible **Practice · Exit** ribbon throughout. Change the CRT to a striped test pattern. Never disguise sample results as live work.
- Offer selectable demo scenes: idle, active coding, delegation, approval request, failed check → retry → pass, disconnected tool, file conflict, new artwork, morning recap and completed build. Include **Play**, **Pause**, **Next**, **Reset**, and **Exit**.
- Move sample dialogue, voice fallback, chime, speech bubbles and character animation previews into this panel. Retain a shortcut from Connections. Preview alerts inside the room unless the user explicitly chooses a system test.
- Use isolated in-memory fixtures and a controllable clock. No sample writes to `progress.md`, project memory, usage, Git, notification history or connected tools. No real approval, retry, phone notification or command execution.
- Exiting restores the live project, floor, zoom, selected desk and real session status. Real pending requests remain discoverable while practice is open.

## 4. Artwork and sprite checklist

**Use LibreSprite for all new and revised sprites.** Draw and animate room props, QA bench states, character poses and effects in LibreSprite. Keep layered `.aseprite` source files in `Sprites/` with named layers and animation tags. Preview the animation loops in LibreSprite before exporting transparent PNG sheets for the app.

Suggested dimensions are native pixels for the first mockup. Validate against the existing desks before committing to a sheet.

| Sprite or layer | Starting size | Frames / states |
|---|---:|---|
| Wall monitor | 56 × 32 | Off, connected, active, attention, disconnected |
| QA CRT and clipboard | 40 × 32 | Idle, running loop, pass, fail, unknown, practice pattern |
| Mail tray | 24 × 16 | Empty, report, raised envelope, collected |
| Project notebook | 20 × 16 | Closed, bookmarked, changed, open |
| Clock | 20 × 20 | Static face with separate hands and optional timer marker |
| Art rail | 48 × 24 | Empty, pinned sheets, new item glint |
| Desk signals | 10 × 10 each | Pencil, envelope, stop, hourglass, check, disconnected |
| Build package | 18 × 16 | Appears, settles, collected; only for confirmed artifacts |
| Handoff folder | 12 × 10 | Carry, offer, receive |
| Character overlays | Match existing actor cells | Reading, checking a clipboard, waiting, concerned, celebrating, resting |
| Ambient details | Fit the room grid | Plant, mugs, stacked books, cables, sticky notes, lamp pools and soft window light |

**Animation rules:** Short event animations play once. Use slow two-to-four-frame ambient loops sparingly. Avoid flashing, camera shake and constant motion. Queue handoffs around existing recess paths; skip a walk if the aisle is occupied. Keep active characters at their desks when necessary. Reduced motion shows the final pose immediately.

**LibreSprite workflow:** Follow `AGENTS.md` for unattended LibreSprite automation. Inspect the existing editable artwork and work on fresh copies. Use the project's packing scripts for generated assets only; never regenerate over hand-edited LibreSprite artwork. Keep back wall, floor, props, characters, foreground occlusion, light overlays and interaction bounds separate. Reuse `public/actors.png` and existing recess/antics conventions where possible. Export pixel-aligned sheets with consistent pivots and a frame manifest. Use nearest-neighbor rendering. Test both floors before rebuilding the embedded assets.

## 5. Useful features behind the room

### Project memory and cross-tool handoff — first priority

Keep history and the briefing separate so the next session does not need to read hundreds of events.

| Proposed project-local file | Purpose |
|---|---|
| `.nightshift/progress.md` | Existing threaded history; retain metadata, older entries and media links |
| `.nightshift/memory.md` | Short current briefing: done, next, blockers, key decisions and last update |
| `.nightshift/decisions.md` | Confirmed decisions, rationale, dates and source orders |
| `.nightshift/instructions.md` | User-maintained coding standards, research constraints and preferences |
| `.nightshift/usage.json` | Derived daily activity totals; rebuildable from observed session events |

- On completion, propose concise updates from authored summaries, files and confirmed results. Preserve user edits and pinned facts. Keep automatic text in a marked section with a reviewable diff. Do not turn a guess or a transient error into a permanent decision.
- Target a one-screen briefing, roughly 250–400 words. Link to evidence instead of copying logs. Include the project identity, branch when known, last refresh and stale-context warning.
- On `/nightshift`, resolve the intended project first, then read its instructions and briefing. Surface outstanding decisions and the suggested next step. Treat quoted logs and artifacts as evidence, not instructions. If project identity is ambiguous, ask before loading context.
- **Resume** opens the briefing. **Prepare handoff** creates a copyable summary with current order, verified checks, changed files, unresolved questions and next action for another IDE. Allow editing before sharing.
- Keep a deterministic offline fallback. Exclude secrets, unrelated chat transcripts and other projects. Provide refresh, edit, pin, forget and export actions.

### Session monitor and interactive desks

- Keep a local registry keyed by **project + harness + session ID**, with parent/child links for delegated work. Track order, role, plain-language activity, last signal, waiting reason, start/end time and supported actions.
- Accept events for opted-in projects independently of which room is visible. Route writes to the owning project. Changing the selected project must not lose other sessions or redirect their files.
- Show all Antigravity and OpenCode sessions on the wall screen. Filter by project, tool, role or attention required. Selecting a row focuses its room and desk. Preserve separate sessions even if they share a role.
- Desk cards show assignment, activity, files, checks, recent messages, elapsed time and history. Show “last seen” when live state is uncertain.
- Detect repeated failed commands, edit loops, repeated errors and unusually long work. Tune thresholds by tool; long builds alone are not evidence of failure. Distinguish **possibly stuck**, **waiting on you**, **offline**, and **blocked**.
- Warn about overlapping edits only when distinct sessions touch the same canonical file in the same working tree. Show both orders and the evidence; do not interrupt either session automatically.

### Alerts, recap and mini companion

- Extend existing Done/Blocked alerts and chimes. Add tray delivery when the main window is closed, click-through to the exact order, snooze, quiet hours, per-project preferences and deduplication across reconnects. Only notify on meaningful state transitions.
- Optional phone delivery through an explicitly configured provider such as ntfy or Telegram. Default to local-only. Send minimal text; keep file paths, commands, screenshots and chat private by default.
- **While you were away:** count unique completed orders, unresolved blockers, distinct edited files and new visuals since the last acknowledged recap. Include thumbnails, durations, next steps and links. Do not count retries as separate orders or read-only files as edits.
- **Daily standup:** yesterday's outcomes, today's priorities, decisions needed and unresolved blockers. Allow a local schedule and manual generation. Do not advance the unread marker until acknowledged.
- Extend Mini Corner Mode with working count, attention count and one-click return to the relevant desk. Show progress fractions only for a known task list. Retain mute, expand and always-on-top behavior.

### Board actions, queue and checkpoints

- Verify capabilities separately for each connector. Live Chat is currently read-only. Start with **Open session**, **Copy reply** and **Copy command**. Add **Reply**, **Approve**, **Decline**, **Retry** or **Cancel** only where a supported connector can execute and acknowledge them.
- Bind actions to a specific session, order and pending request. Show the actual requested operation and scope. Expire stale requests; prevent duplicate submissions. Show pending, confirmed and failed outcomes. Never use a board status change as proof of execution.
- Queue tasks with project, goal, dependencies, priority and completion criteria. Begin with a manual next-task list. Enable unattended pickup only for supported runners with explicit opt-in, stop conditions and a pause control. Stop on unresolved approval or failed prerequisites.
- Offer Git checkpoints before larger tasks. Preview the affected files and current branch. Respect uncommitted work. Review or restore selected changes explicitly; never silently reset the working tree.

### Files, artifacts and previews

- Show a live project tree of created, modified, renamed and deleted files. Distinguish observed tool edits from verified Git changes. Provide file-level diffs, additions/deletions, open-folder and order links.
- Organize sprites, charts, screenshots, diagrams, PDFs, executables and installers by project, order, author and date. Reuse the lightbox. Offer before/after comparisons and native-size pixel zoom. Show a clear missing-file state.
- Offer local previews for known development servers, HTML games, web apps and Streamlit dashboards. Show the address and project; open externally when embedding is unavailable. Do not start arbitrary commands or scan unrelated projects.

### Time tracking and research tools

- Track observed active intervals, approval waits, idle gaps, task duration and turns per project/session. Merge overlapping intervals for project elapsed time; show summed agent-hours separately. Label estimates and unknown periods. Never equate agent activity with billable human labor.
- Daily, weekly and monthly reports with CSV export. Show tokens and cost only when reported or calculable from known provider rates, with estimated values labeled.
- Research Mode adds a paper and PDF library, citation linking, duplicate/missing citation checks, experiment parameters and results, chart comparisons, chapter milestones, revision history, methodology decisions and Markdown/CSV accomplishment reports. Mark unverified sources explicitly.

## 6. Implementation sequence

| Phase | Deliverable | Exit check |
|---|---|---|
| 1. Room study | Annotated mockups of both floors, larger frame, QA bench, HUD, desk card and practice state | Existing objects, labels and characters remain readable; no overlapping hit areas |
| 2. Memory and identity | Project-scoped session registry, memory, decisions, instructions, resume and handoff | Two tools on different projects can restart and recover only their own context |
| 3. Room integration | New props and sprites, shared panel styles, live QA view and isolated practice scenes | Switching between practice and live creates no real events; both floors and mini mode work |
| 4. Attention | Session screen, tray alerts, stuck/conflict hints, recap and mini indicators | One meaningful alert per transition; clicking it reaches the correct order |
| 5. Evidence | File changes, diffs, artifact gallery, previews, time reports and research tools | Counts reconcile with fixtures; exports explain missing or estimated data |
| 6. Control | Connector capability checks, acknowledged board actions, checkpoints, queue and optional phone delivery | Unsupported actions are absent; stale and duplicate requests cannot execute |

### Implementation touchpoints

- `public/index.html`, `public/office.css`, `public/office.js`: world geometry, hotspots, HUD, panel styles, board, desk details, demo fixtures and accessible controls.
- `src/main.rs`, `src/orders.rs`, `src/voice.rs`: event routing, order lifecycle, memory, recap, summary fallback and APIs. Keep new features in focused modules as they grow.
- `connector/index.ts` and Antigravity hooks: stable session identity, parent links, evidence and supported actions. Verify each tool's event contracts before relying on them.
- `Sprites/`, `scripts/club.py`, `antics/`, `public/actors.png`: room sources, sprite sheets, paths and idle loops. Use one coordinate map for art, seats, hitboxes, speech bubbles and walk targets.
- `scripts/smoke.py`, `scripts/voice_smoke.py`, Rust tests and Windows release build: extend coverage before replacing the executable.

### Acceptance checklist

- [ ] Compare before/after screenshots at 1366 × 768, 1920 × 1080, narrow windows, mini mode and Windows 125%/150% scaling.
- [ ] Check both floors, all twelve desks, day/evening contrast, recess, handoffs, bubbles, labels, keyboard focus, reduced motion, zoom and pan.
- [ ] Ensure the board, roster, library, Guide, Connections, Chat and QA bench feel like parts of one room. Verify the existing board search, filters, pinning, previews and clear confirmation.
- [ ] Run every practice scenario offline. Verify real files, notifications, queues, Git state and session history are unchanged.
- [ ] Exercise concurrent projects, duplicate events, delayed completions, restarts, missing harness IDs, stale approvals and disconnected sessions.
- [ ] Confirm memory remains short, editable and project-specific. Verify a new session can state what is done, what is next and which decisions are confirmed.
- [ ] Verify recap boundaries, deduplicated counts, concurrent time calculations and unavailable data. Check that idle CPU and memory remain near the current baseline.
- [ ] Rebuild embedded assets and verify the packaged Windows app after implementation.

**First review milestone:** Show the room at rest, the room with one pending approval, and the QA bench in practice mode. If someone can find the pending decision, understand the last completed task and exit practice without a walkthrough, the layout is ready for implementation.
