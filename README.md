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

Everything in Nightshift is built right into the clubroom — click objects in the room (or click the **`?`** button in the bottom-right corner to reveal every label at once):

![Interactive objects in the Nightshift clubroom](docs/hotspots.png)

| Room Object | What It Does |
| :--- | :--- |
| **Blackboard** (back wall) | Opens the **Club Message Board** — see project threads and what every member has done |
| **Bulletin Board** (right wall) | Opens the **Club Roster** — rename desks and assign jobs visually |
| **Sliding doors or window** (left wall) | Switch between **Floor 1** (daylight) and **Floor 2** (evening) — 12 desks total |
| **Sleeping cat** (left aisle) | Turns **Recess** on or off. Idle members relax around the room. Every 45–90 seconds, one randomly chosen idle member performs an antic. Each has 15 scenes, shuffled without repeats. |
| **Any Character** | Opens their details, current job, bio, and recent activity |
| **Bottom-left Bar** | Open **Connections**, switch **Research / Coding** mode, or jump straight to the **Board** |

---

## Two Built-In Modes: Research & Coding

Switch between **Research** and **Coding** anytime from the bottom-left bar or inside the **Club Roster** (Bulletin Board):

![Visual Club Roster editor](docs/roster.png)

- **Research Mode** *(great for a thesis, papers, or experiments)* — `Club Lead`, `RRL Searcher`, `Experimenter`, `Verifier`, `Peer Reviewer`, `Visuals`, plus 6 more lab roles on Floor 2.
- **Coding Mode** *(great for software projects)* — `Tech Lead`, `Developer`, `QA Tester`, `Codebase Scout`, `UI Designer`, `Code Reviewer`, plus 6 more engineering roles on Floor 2.

Want to customize what each desk does? Just type a new **Role name** and **Job** in the cards and click **Save & Sync `/nightshift`** — no code or formatting required.

---

## Keep Every Project Organized in Threads

Click the **Blackboard** (or **Board** in the bottom-left) to open the **Club Message Board**:

![Threaded Club Message Board with agent avatars](docs/board.png)

- **One place per project:** Create a thread like **`# Thesis`** and click **Set active for agents** — or type `/nightshift #Thesis` in any chat. All updates from every chat and club member on your thesis collect in that single thread.
- **Clear at a glance:** Every comment shows the member’s **face**, **role**, **status**, and **time** right above what they did.
- **Filter or export anytime:** Click any member’s face to filter their updates, click **Copy thread** to paste your progress straight into your notes, or view the saved `progress.md` file directly.

---

## Connecting Your AI Assistant

Nightshift **never** auto-connects to your everyday chats. It only tracks a conversation when you type **`/nightshift`**.

1. **In Nightshift:** Click the **Bulletin Board → Save & Sync `/nightshift`** (this sets up the `/nightshift` command for both Antigravity and OpenCode automatically).
2. **In Antigravity:** Type `/nightshift` (or `/nightshift #Thesis`) in any chat. Your main chat takes Desk 01, and any helper agents it spawns automatically sit at their matching desks.
3. **In OpenCode:** Open **Connections** (bottom-left) → click **Connect OpenCode**, run `/reload` in OpenCode, then type `/nightshift` whenever you want a session to join the club.

---

## Offline Voices & Privacy

- **100% local & private:** Nightshift only listens on your own computer (`127.0.0.1`). Nothing is uploaded, and your private prompts and code never leave your PC.
- **Built-in offline dialogue (0 cloud tokens):** The Windows installer bundles a tiny CPU-only local model (**SmolLM2 135M** via `llama.cpp`, ~122 MB) so characters speak in character while working — completely offline. Open **Connections → Try sample dialogue** to test it, or uncheck it anytime to use built-in text templates instead.
- **Easy uninstall:** Windows **Settings → Apps → Nightshift → Uninstall** removes the app and all bundled offline AI files while keeping your saved club roster and progress logs intact.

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
