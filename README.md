# Nightshift v1.2.2

**A local pixel-art clubroom for tracking AI-agent work.** Nightshift turns Antigravity and OpenCode activity into desk signals, project threads, and test results. It runs on Windows and keeps project data in plain files.

See who’s working, which tests failed, and what needs your approval across two floors and 12 customizable desks. Switch rooms without losing updates from connected sessions.

[Install](#install-windows-10--11) · [Connect your assistant](#connecting-your-ai-assistant) · [QA Bench](#qa-bench) · [Build from source](#build-from-source)

![Nightshift clubroom](docs/preview.png)

---

## Install (Windows 10 / 11)

1. Download an installer from [GitHub Releases](https://github.com/Firenadoed/Nightshift/releases). For **v1.2.2**, [build from source](#build-from-source) until a download is published.
2. Double-click the installer (no admin rights needed).
   > Verify the download's SHA-256 against the release manifest. Quit Nightshift from its tray menu before updating.
3. Open **Nightshift** from your Start Menu or Desktop.

The installer includes offline dialogue. You do **not** need Python, Ollama, Node, or paid API keys.

For portable use, extract `Nightshift-<version>-windows-x64-portable.zip`. Optional voices are in **Connections → Download offline voices**. The desktop UI uses Edge or Chrome; Git review needs Git. Default local port: `5174`. Updates are manual.

### Build from source

Requires Rust and a Windows toolchain. From the repository root:

```powershell
cargo build --release --locked
cargo test --locked
.\target\release\nightshift.exe
```

Source builds use built-in dialogue templates until you download offline voices.

**Upgrading to 1.2:** Open **Connect a tool → Reinstall plugin**, then use **Save & Sync** in each roster you use. Run `/reload` in OpenCode and `/nightshift` in the desired conversation. Old global room-wide opt-ins are deliberately not restored. The model selector keeps built-in choices and adds models reported by the connected plugin. Availability depends on your provider.

---

## Clicking Around the Room

Everything in Nightshift is built right into the clubroom — click objects in the room, click **`Labels`** in the bottom-right corner to reveal every clickable object at once, or click **`Guide`** for the built-in 3-step walkthrough:

![Interactive objects in the Nightshift clubroom](docs/hotspots.png)

| Room Object | What It Does |
| :--- | :--- |
| **Blackboard** (back wall) | Opens the **Club Message Board** — project threads, clickable file/command details, inline sprites/charts, and `progress.md` |
| **Bookcase** (right wall) | Opens the **Club Library (`.md`)** — search, read formatted Markdown (headings, GFM tables, code blocks, checklists), quick-edit, or open notes in Obsidian/VS Code |
| **Bulletin Board** (right wall) | Opens the **Club Roster** — rename desks and assign jobs visually |
| **Sliding doors or window** (left wall) | Switch between **Floor 1** (daylight) and **Floor 2** (evening) — 12 desks total |
| **Sleeping cat** (left aisle) | Turns **Recess** on or off. Idle members relax around the room and perform short scenes. |
| **Any Character** | Opens their details, current job, bio, and recent activity |
| **Bottom-left Bar** | Open **Connections**, switch **Project Club** folder, toggle **Research / Coding**, or open **Board** and **Chat** |
| **Bottom-right Bar** | Open **Guide**, toggle **Labels**, dock into **Mini Corner Mode (`↘`)**, mute/unmute room SFX, or zoom |

---

## Two Built-In Modes: Research & Coding

Switch between **Research** and **Coding** anytime from the bottom-left bar or inside the **Club Roster** (Bulletin Board):

![Visual Club Roster editor](docs/roster.png)

`/nightshift` selects Coding. `/nightshift research` selects Research. The mode is shared by chats in the same project. Add a thread after the mode, for example `/nightshift research #Thesis`.

| Member | Coding | Research |
|---|---|---|
| Komaro | Tech Lead | Club Lead |
| Ume | Code Reader | RRL Searcher |
| Tan | Developer | Experimenter |
| Hisako | QA Tester | Verifier |
| Arisu | Code Reviewer | Statistician |
| Ms. Hiratsuka | Architect | Methodologist |
| Bocchi | Perf Engineer | Peer Reviewer |
| Ryo | Security | Data Curator |
| Kita | Docs Writer | Paper Writer |
| Nijika | Git Push | Lab Ops |
| Aoba | UI Designer | Visuals |
| Mei | Release Manager | Archivist |

Want to customize what each desk does? Just type a new **Role name** and **Job** in the cards and click **Save & Sync `/nightshift`** — no code or formatting required.

---

## Project Clubs, Threads & Club Library (`.md`)

Click the **Blackboard** (or **Board** in the bottom-left) for your **Club Message Board**, and click the **Bookcase** on the right wall for your **Club Library (`.md`)**:

![Threaded Club Message Board with agent avatars](docs/board.png)

- **One folder = one Project Club:** Pick any project folder from the **Project Club** switcher in the bottom-left bar (using **Browse…**). Nightshift keeps that project's `progress.md`, threads, and custom roster inside its own `.nightshift/` folder.
- **One clean card per turn:** Live tool calls animate the desks and speech bubbles without spamming the Board. When a turn finishes, Nightshift posts a single summary card with edited files, commands, and any **newly generated sprites or thesis plots** automatically attached (click any image to zoom).
- **Organized by thread:** Create threads like **`# Thesis`** or **`# Chapter2`**, search across all posts/files/commands, **Pin (`★`)** key findings to the top, tuck side-topics under **`# General`**, or click **Recap** for a paste-ready Daily Recap.
- **Bookcase Markdown Library (`.md`):** Click the **Bookcase** to browse and search `.md` files in your active project folder with formatted **Preview** (headings, GFM tables, code blocks, checklists, clickable links), one-click **Edit**, or **Open in app**.

---

## Clubroom tools

In **Club Roster**, choose **Apply preset…** on a member or **Fill both floors** for the 11 specialists in the selected club. Each preset supplies responsibilities, keywords, assignment scope, an OpenCode model and an Antigravity tier. **Codebase Scout** and **DevOps** are available as additional presets. The Git Push role only pushes when explicitly asked. Use **Undo preset** to reverse your last selection before saving.

Change the OpenCode `provider/model` or `provider/model#variant` as needed. Use **Save & Sync**, then `/nightshift`. The lead keeps its session model. A blank model inherits it.

**Job only** and **Read only** reserve the desk for exact assignments. Set **Antigravity tier** independently to **Flash** (Code Reader preset), **Pro**, or **Inherit**. Antigravity chooses the exact model within the tier. Read-only members can read files and reply to the lead. Save & Sync writes new subagent profiles to `.agents/agents` for Antigravity and `.opencode/agents` for OpenCode, or their global equivalents for the global club. Select a member in **Task queue** to include both settings when copying the assignment.

Click **All tools** in the top left or turn on **Labels**. To preview the controls without posting to the live board, open **QA bench → Try the room**. Use **Exit** or Escape to return.

Click the door or window to visit **Midnight Studio** on Floor 2. Bocchi, Ryo, Kita, Nijika, Aoba and Mei have their own desk and recess animations. Click an idle member and choose **Play scene** for a rehearsal or another of their three antics. The black cat toggles recess.

![Midnight Studio](docs/midnight.png)

The layered LibreSprite sources are `Sprites/MidnightCast.aseprite` and `Sprites/RehearsalRoom.aseprite`. Run `python scripts/sprites.py --midnight Sprites/MidnightCast.aseprite` to verify and export the cast. Run `python scripts/midnight_room.py Sprites/RehearsalRoom.aseprite` to export the room.

- **Session screen** shows signals across registered projects. A quiet session is marked “No recent signal” after five minutes, not failed. Open an order to return to its project.
- **Project notebook** prepares editable handoffs. Automatic briefings update only the marked section of `.nightshift/memory.md`; keep personal notes outside it. Decisions, instructions and research notes are separate Markdown files. Sync `/nightshift` again to add the new read-back instructions to installed commands.
- **Mail tray** summarizes orders since acknowledgement.

### QA Bench

Open **All tools → QA Bench** or click the red or green signal above Hisako’s desk. Filter by status or search by name. Expand a test to compare previous runs, inspect reported assertions and see expected versus actual values. A **Regression** marks a failure following a pass. Download the filtered report as Markdown or JSON.

![QA Bench showing test results and failure details](docs/qa.png)

The connector recognizes individual Cargo, verbose pytest, Go and TAP result lines when available. An exit code describes the command, not the number of assertions. Compound commands and missing call identity are inconclusive. For history comparisons, use stable suite and case names and a unique `run` ID per invocation.

### Project tools and recovery

- **Session recovery:** Unfinished orders show **Disconnected** after a restart. Fresh activity resumes the same order. Usage limits, failures and requests for approval have separate indicators.
- **Gallery** shows board attachments, side-by-side comparisons, local preview links and Git changes. A checkpoint saves a patch for tracked changes against HEAD, excluding untracked files. The **Task queue** is manual; copy an assignment to the appropriate chat when ready.
- **Wall clock** reports observed activity, not billable hours. The journal reads the latest 5,000 records across `usage.json` and `usage.jsonl` (tail compacted every 256 writes). Overlapping activity counts once toward project time. Clearing the board does not erase the journal, notebook or media.
- On journal damage, Nightshift saves the original bytes alongside the file as `usage.json.corrupt-*` or `usage.jsonl.corrupt-*` before restoring readable records. Keep these backups private. If backup or replacement fails, check disk space and write permissions.
- **Signals** configures tray alerts, snooze, quiet hours and optional phone delivery. Updates to the OpenCode connector require **Connections → Reinstall plugin**, then `/reload` in OpenCode.

### Data, evidence and local settings

- Use **All tools → Data** to export and restore a same-project JSON backup (up to 64 MiB). **Activity** covers the two journals. **History** also includes the board, memory, decisions, instructions and research notebook. Media, saved connector queues and browser preferences are separate. Pause active work first and keep downloaded backups private.
- **Briefing** summarizes outcomes since the last acknowledgement (initially 24 hours). **Insights** shows a seven-day activity chart and stacked token bars by project, desk and model, with a timeline, milestones and optional rates per million tokens. **Data** shows the local sizes of the activity journals, board and notebook. **Low-resource mode** includes a text dashboard and FPS controls.
- **Board → Orders by folder** groups recorded work by project root or working directory. Older global records without a path remain in Global club. Click a character for the last observed OpenCode model and timestamp. A check requires an exact match; missing evidence is never filled from the roster.
- Board and QA evidence is shown only when a connected tool supplied it. Review or critique suggestions are heuristic prompts, not verified findings—check claims against the underlying evidence.
- Prices and milestone settings are stored in your local browser profile. They are local preferences, not evidence of project progress or financial results.
- Connections compares the installed OpenCode connector with the bundled copy. If it says **Update available**, click **Update plugin** and run `/reload` in OpenCode. A reload prompt can remain until the next connector receipt.

### Reporting results and responding to requests

**Delivery and privacy.** Include an absolute `cwd` and stable `session` on connect, detach, board and status requests. Example project root: `C:\\work\\paper`; example session: `paper-run-2026-01`. Use `event_id` for retries or `stream` plus an increasing numeric `sequence` for ordered signals. The server retains the last 512 receipt keys per room. The plugin saves pending events in `connector-spool-v1` under the local Nightshift data directory and checks consent again before replay. It allows 64 pending per session, up to five retries and a 24-hour expiry. All tools shows the latest session delivery report. HTTP 403 means no consent, 409 a routing/assignment conflict, and 507 a persistence failure. Inspect the board before retrying a partial write. For a new direct API task after completion use `start:true`. A missing path without an established owner can be rejected. Prior-run work appears disconnected until fresh signals arrive.

Data is plain text under `%LOCALAPPDATA%\Nightshift` or the project's `.nightshift` directory. Keep these folders out of source control. Command arguments are minimized; redaction is best effort and does not change previous history. Titles, messages, paths and recent images can still contain private data. Exit Nightshift before backing up or deleting local records. To clear activity, remove both journal files together. Optional phone signals send generic status text to `ntfy.sh` using the configured topic.

Custom connectors can POST a `kind: "step"` to `/api/board` with `cwd`, `thread`, `session`, `agent`, `order_id`, `body` and `check: {"name":"Chart labels","run":"run-42","state":"passed","duration":350,"evidence":"Nine assertions passed."}`. Durations are milliseconds.

For an interactive request, post a blocked step with `status: "blocked"`, a unique `request_id`, and an `actions` array containing only supported actions (`approve`, `decline`, `retry`, `cancel`, `reply`). Include the specific operation and scope in `body`. The agent must poll `POST /api/room/action` with `op: "poll"`, the same `cwd`, `thread`, `session`, `order_id`, `request_id` and `post` (returned numeric post ID). A null `selection` means no answer yet. Consume a non-null selection once, then send `op: "ack"` and `ok: true` or `false` with the same identifiers. Post a normal status update when work resumes. Requests expire after ten minutes or on restart. Read-only tools offer **Copy reply** instead.

## Connecting Your AI Assistant

1. **One-click setup:** Open **Guide** (bottom-right) or **Connections** (bottom-left) and click **Sync `/nightshift` & Hooks**. This registers `/nightshift` plus native **Antigravity lifecycle hooks** (`~/.gemini/config/hooks.json`) for instant start/tool/stop updates.
2. **Project Club auto-connect (Antigravity & OpenCode):** Hooks with a workspace path inside a registered folder route to that project even when another room is visible. The most specific registered folder wins.
3. **Global club:** For chats outside registered projects, select Global and type **`/nightshift`** (or **`/nightshift #Thesis`**) to connect.
4. **OpenCode setup:** Click **Connections → Connect OpenCode** (installs the zero-import v2 plugin to `~/.config/opencode/plugins/nightshift.js`) and run `/reload` in OpenCode once.

---

## Everyday Comfort & Privacy

- **Mini Corner Mode (`↘`) & System Tray:** Click **`↘`** in the bottom-right bar to float a tiny always-on-top clubroom above the Windows taskbar while you write or code (click **`↗ Expand`** to pop back). Minimizing (`_`) minimizes normally to the taskbar; closing (`×`) keeps Nightshift logging quietly in the system tray (right-click tray → **Quit Nightshift** to exit).
- **Done & Blocked Alerts + Cozy SFX:** Get a desktop notification and soft chime when an agent finishes a long task (`Done`) or needs your approval (`Blocked`), plus gentle room sound effects (1-click mute in the bottom-right).
- **Read-only Live Chat Drawer:** Click **Chat** in the bottom-left bar to peek at the active conversation from inside the clubroom (kept in memory only; toggleable in **Connections**).
- **Local by default:** Nightshift listens on `127.0.0.1`. Optional phone alerts send generic status messages to a user-selected ntfy.sh topic. The topic stays in the local application profile, not in the project folder.
- **Built-in offline dialogue (0 cloud tokens):** The Windows installer bundles a tiny CPU-only local model (**SmolLM2 135M** via `llama.cpp`, ~122 MB) so characters speak in character and phrase board updates naturally — completely offline. Open **Connections → Try sample dialogue** to test it, or uncheck it anytime to use built-in text templates instead.
- **Easy uninstall:** Windows **Settings → Apps → Nightshift → Uninstall** removes the app and all bundled offline AI files while keeping your saved club roster and progress logs intact.

---

## How It Works (Architecture)

```text
Antigravity / OpenCode ──▶ 127.0.0.1:5174 (Nightshift.exe · Rust)
                               ├── Embedded Clubroom UI (HTML/CSS/JS + pixel sprites)
                               ├── Per-project .nightshift/ (club.md, progress.md, notes)
                               ├── Pure Win32 System Tray & Mini Corner docking
                               └── Offline voice/ (SmolLM2 135M + llama.cpp, SHA-256 verified)
```

- **Single lightweight Rust binary:** Built on just two runtime crates (`tiny_http` + `serde_json`), embedding the entire frontend and pixel-art atlases inside `Nightshift.exe` with pure Win32 FFI for the system tray and corner-docked mini mode.
- **Local-only event hub:** Listens exclusively on `127.0.0.1:5174`, receiving instant native Antigravity lifecycle hooks (`--hook` → `/api/hook`), OpenCode v2 plugin events (`/api/harness/opencode`), transcript backups, and direct `/api/status` / `/api/board` posts.
- **Plain-file project state:** Each Project Club stores human-readable `club.md` rosters, threaded `progress.md` logs, and media inside `.nightshift/` right alongside your project.
- **Self-contained offline AI:** The installer bundles CPU-only **SmolLM2 135M** + `llama.cpp` (~122 MB, verified via pure-Rust SHA-256) and automatically falls back to built-in templates if disabled or unavailable.

---

<details>
<summary><strong>For Developers & Advanced Users (Local API, Building from Source, Releases)</strong></summary>

### Posting from Custom Tools or Scripts
From a registered project folder, use the same session and absolute working directory for each update. This example uses the `lead` desk available in both default rosters.

- **Update a desk (`POST http://127.0.0.1:5174/api/status`):**
  ```powershell
   $task = @{ agent = 'lead'; cwd = $PWD.Path; session = [guid]::NewGuid().ToString(); thread = 'Thesis' }
   $body = $task + @{ status = 'working'; start = $true; message = 'Searching papers' }
   Invoke-RestMethod -Method Post -Uri http://127.0.0.1:5174/api/status -ContentType application/json -Body ($body | ConvertTo-Json)
  ```
  Accepted states: `working`, `idle`, `blocked`, `done`, `failed`, `interrupted`, `limited`, and `disconnected`. A working desk without a signal for five minutes can show **No recent signal**.

- **Post to the Club Message Board (`POST http://127.0.0.1:5174/api/board`):**
  ```powershell
   $body = $task + @{ status = 'done'; message = 'Summarized six papers.' }
   Invoke-RestMethod -Method Post -Uri http://127.0.0.1:5174/api/status -ContentType application/json -Body ($body | ConvertTo-Json)
   $note = $task + @{ kind = 'note'; body = 'See the literature review in notes.md.' }
   Invoke-RestMethod -Method Post -Uri http://127.0.0.1:5174/api/board -ContentType application/json -Body ($note | ConvertTo-Json)
  ```

### Server-Only Mode & Environment Variables
- `Nightshift.exe --server` (alias `--no-open`) runs without opening an app window (Ctrl+C stops it).
- `NIGHTSHIFT_PORT` — change the local port (default `5174`).
- `NIGHTSHIFT_BRAIN` — override the Antigravity transcript root folder.
- `NIGHTSHIFT_CLUB` / `NIGHTSHIFT_PROGRESS` — override the paths for `club.md` and `progress.md`.

### Building & Packaging Locally
- `cargo build --release` builds the source binary; `cargo test` runs Rust tests. The release binary embeds the frontend from `public/`.
- Run `node scripts/connector_test.mjs` and `python scripts/reliability.py` for connector and recovery checks. The latter needs a release build and Node.js.
- With Python Playwright and Edge installed, run `python scripts/smoke.py` and `python scripts/studio_smoke.py` for browser checks. `python scripts/voice_smoke.py` requires the offline voice bundle.
- Cut a local release (portable ZIP + NSIS installer + `SHA256SUMS.txt` in `dist\`):
  ```powershell
  powershell -NoProfile -ExecutionPolicy Bypass -File packaging\release.ps1
  ```
  On a clean checkout, `packaging\release.ps1` fetches the pinned SmolLM2 and llama.cpp voice bundle for the installer. Tagged builds stage a draft after testing the extracted portable package. Before publication verify third-party and artwork permissions, sign the executable and installer, regenerate checksums and test upgrades in a disposable Windows VM. The MIT license covers contributor-owned code; it does not grant rights in third-party character designs.
- Artwork source files live in `Sprites/`. With Pillow installed, `python scripts/room_stations.py Sprites/StudyHall.aseprite` exports the first floor. After regenerating the base sprites with `scripts/club.py`, run `python -m antics` to rebuild quiet loops, scene sheets and dialogue. Rebuild the binary after editing `public/`.

</details>
