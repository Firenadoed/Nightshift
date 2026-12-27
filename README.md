# Nightshift

**Turn your AI assistants into a cozy pixel-art clubroom.**

Nightshift shows what your AI helpers are working on — searching research papers, running experiments, checking results, or writing code — as little characters at desks. It runs completely on your own computer, stays quiet until you invite a chat in with `/nightshift`, and keeps a clean progress board for every project.

![Nightshift clubroom](docs/preview.png)

---

## Quick Start (Windows 10 / 11)

1. Go to [**Releases**](../../releases) and download **`Nightshift-Setup-<version>.exe`**.
2. Double-click the installer (no admin rights needed).
   > **Windows SmartScreen note:** Because Nightshift is an indie app without a paid signing certificate, Windows may say *"Windows protected your PC."* Click **More info → Run anyway**.
3. Open **Nightshift** from your Start Menu or Desktop.

That’s it! Everything — including the offline AI that gives characters their own speaking style — is already included. You do **not** need Python, Ollama, Node, or any paid API keys.

*(Prefer a tiny no-install download? Grab `Nightshift-<version>-windows-x64-portable.zip` instead — it’s under 1 MB, and you can add offline character voices anytime with one click in **Connections → Download offline voices**.)*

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
| **Sleeping cat** (left aisle) | Turns **Recess** on or off. Idle members relax around the room. Every 45–90 seconds, one randomly chosen idle member performs an antic. Each has 15 scenes, shuffled without repeats. |
| **Any Character** | Opens their details, current job, bio, and recent activity |
| **Bottom-left Bar** | Open **Connections**, switch **Project Club** folder, toggle **Research / Coding**, or open **Board** and **Chat** |
| **Bottom-right Bar** | Open **Guide**, toggle **Labels**, dock into **Mini Corner Mode (`↘`)**, mute/unmute room SFX, or zoom |

---

## Two Built-In Modes: Research & Coding

Switch between **Research** and **Coding** anytime from the bottom-left bar or inside the **Club Roster** (Bulletin Board):

![Visual Club Roster editor](docs/roster.png)

- **Research Mode** *(great for a thesis, papers, or experiments)* — `Club Lead`, `RRL Searcher`, `Experimenter`, `Verifier`, `Peer Reviewer`, `Visuals`, plus 6 more lab roles on Floor 2.
- **Coding Mode** *(great for software projects)* — `Tech Lead`, `Developer`, `QA Tester`, `Codebase Scout`, `UI Designer`, `Code Reviewer`, plus 6 more engineering roles on Floor 2.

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

Click **Clubroom** in the top left or turn on **Labels**. Both floors have a session screen, green project notebook, QA terminal, mail tray, art rail and clock. To preview the new controls without posting to the live board, open **QA bench → Try the room**. Use **Exit** or Escape to return.

- **Session screen** shows signals across registered projects. A quiet session is marked “No recent signal” after five minutes, not failed. Open an order to return to its project.
- **Project notebook** prepares editable handoffs. Automatic briefings update only the marked section of `.nightshift/memory.md`; keep personal notes outside it. Decisions, instructions and research notes are separate Markdown files. Sync `/nightshift` again to add the new read-back instructions to installed commands.
- **QA bench** groups reported results and retries. A command without a result does not count as a pass. The **Mail tray** summarizes orders since the last acknowledgement and offers an optional daily reminder while the selected room runs.
- **Art rail** shows board attachments, side-by-side comparisons, local preview links and Git changes. A checkpoint saves a patch for tracked changes against HEAD, excluding untracked files. The **Task queue** is manual; copy an assignment to the appropriate chat when ready.
- **Wall clock** reports observed activity, not billable hours. The project journal keeps the latest 5,000 records in `usage.json`. Overlapping activity counts once toward project time. Board clearing does not erase this journal or your notebook.
- **Signals** configures tray alerts, snooze, quiet hours and optional phone delivery. Updates to the OpenCode connector require **Connections → Reinstall plugin**, then `/reload` in OpenCode.

### Reporting results and responding to requests

Custom connectors can POST a `kind: "step"` to `/api/board` with `cwd`, `thread`, `session`, `agent`, `order_id`, `body` and `check: {"name":"Chart labels","state":"passed","duration":350,"evidence":"Nine assertions passed."}`. Durations are milliseconds.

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
Any local tool can update a desk or post a comment to the Message Board:

- **Update a desk (`POST http://127.0.0.1:5174/api/status`):**
  ```powershell
  Invoke-RestMethod -Method Post -Uri http://127.0.0.1:5174/api/status -ContentType application/json -Body '{"agent":"rrl","status":"working","goal":"Literature review","message":"Searching RRL papers"}'
  ```
  States: `working`, `idle`, `blocked`, `done`. Desks return to `idle` after 90 seconds without a new signal.

- **Post to the Club Message Board (`POST http://127.0.0.1:5174/api/board`):**
  ```powershell
  Invoke-RestMethod -Method Post -Uri http://127.0.0.1:5174/api/board -ContentType application/json -Body '{"agent":"rrl","thread":"Thesis","status":"done","body":"Summarized 6 recent RAG faithfulness papers."}'
  ```

### Server-Only Mode & Environment Variables
- `Nightshift.exe --server` (alias `--no-open`) runs without opening an app window (Ctrl+C stops it).
- `NIGHTSHIFT_PORT` — change the local port (default `5174`).
- `NIGHTSHIFT_BRAIN` — override the Antigravity transcript root folder.
- `NIGHTSHIFT_CLUB` / `NIGHTSHIFT_PROGRESS` — override the paths for `club.md` and `progress.md`.

### Building & Packaging Locally
- `dev.cmd build --release` builds with the project-local Rust install (run `dev.cmd setup` once on a fresh machine). The release binary embeds everything in `public/`.
- `python scripts/smoke.py` runs end-to-end UI + opt-in + thread + mobile tests; `python scripts/voice_smoke.py` verifies all 6 characters with SmolLM2.
- Cut a local release (portable ZIP + NSIS installer + `SHA256SUMS.txt` in `dist\`):
  ```powershell
  powershell -NoProfile -ExecutionPolicy Bypass -File packaging\release.ps1
  ```
  On a clean checkout, `packaging\release.ps1` automatically runs `nightshift.exe --install-voice --voice-dir .` to fetch the pinned SmolLM2 model and `llama.cpp b6500` CPU runtime, verifies SHA-256 checksums in Rust, and bundles them into the NSIS installer (`voice/` stays excluded from Git). Pushing a `v*` tag runs the same pipeline in GitHub Actions and publishes a GitHub Release.
- Artwork source files live in `Sprites/` (`Clubroom.aseprite`, `Recess.aseprite`, `Antics.aseprite`). After regenerating the base sprites with `scripts/club.py`, run `python -m antics` to rebuild quiet loops, scene sheets and dialogue. Use `prepare.ps1 -Antics` for the native project (see `AGENTS.md`).

</details>
