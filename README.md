# Nightshift

A small clubroom that shows what your local coding agents are doing — OpenCode, Antigravity, and anything that posts to its local API — as little people at desks.

![Nightshift clubroom](Preview.png)

## Install (Windows 10/11, 64-bit)

Download from [Releases](../../releases):

- **`Nightshift-Setup-<version>.exe`** — recommended. Per-user install (no admin rights), Start Menu and desktop shortcuts, and a normal uninstaller.
- **`Nightshift-<version>-windows-x64-portable.zip`** — no install. Unzip anywhere and run `Nightshift.exe`.

Then just launch Nightshift. It opens in its own app window (no console, no browser tabs); close the window to quit. Launching it while it is already running opens another window on the running copy.

> **SmartScreen note:** releases are currently unsigned, so Windows may show “Windows protected your PC.” Choose **More info → Run anyway**. You can verify downloads against `SHA256SUMS.txt` from the same release.

No Python, Node, or Rust is needed at runtime. Edge or Chrome provides the app window, with your default browser as a fallback.

## Connect your agents

Harnesses never auto-connect. Edit your team in **Club Roster** (`club.md`, synced to `/nightshift`), then invoke `/nightshift` in a session when you want it in the club:

- **Antigravity** — click **Club Roster → Save & Sync `/nightshift`** (writes `%USERPROFILE%\.gemini\config\skills\nightshift\SKILL.md`). Normal chats stay hidden; invoking `/nightshift` connects that session to Desk 01 (`lead`) and automatically seats spawned subagents at matching desks from `club.md`.
- **OpenCode** — click **Club Roster → Save & Sync `/nightshift`** (writes `%USERPROFILE%\.config\opencode\commands\nightshift.md`) and **Connections → Connect OpenCode** (writes `%USERPROFILE%\.config\opencode\plugins\nightshift\index.ts`), then run `/reload` in OpenCode. Events only stream after you run `/nightshift` in a session.
- **Other tools** — send JSON to `POST http://127.0.0.1:5174/api/status` using any desk ID from your `club.md` roster, for example in PowerShell:

  ```powershell
  Invoke-RestMethod -Method Post -Uri http://127.0.0.1:5174/api/status -ContentType application/json -Body '{"agent":"rrl","status":"working","message":"Searching RRL papers"}'
  ```

Default Research Club desk IDs: `lead rrl exp verify critic viz` (Floor 1) and `method data stats writer ops archive` (Floor 2) — all customizable in `club.md`. States: `working idle blocked done`. Local API clients can also use `{"rrl":"working","workflow":"Searching papers"}`. The dashboard keeps the last 40 signals per source in memory and returns a working desk to idle after 90 seconds without another signal. This is an observation timeout, not a completion event.

Select a seat or use the arrow keys to inspect activity. Switch floors to see the other six desks. Zoom, then drag the background to pan. **Recess** makes idle members wander, jump, sneak snacks and visit the cat — switch it off for still desks. The **Demo** tab uses sample data only.

## Optional offline dialogue (Windows x64)

**Windows setup includes offline dialogue.** No extra download is needed during setup or first launch. The lightweight portable ZIP and source checkout can add it with `powershell -NoProfile -ExecutionPolicy Bypass -File .\install-voice.ps1` beside Nightshift.exe. Keep the `voice` folder beside the executable. It contains the [SmolLM2 135M Instruct Q4_K_M model](https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF) and [llama.cpp b6500](https://github.com/ggml-org/llama.cpp/releases/tag/b6500) CPU worker (~122 MB together). Setup's uninstaller removes the bundled files.

Open **Connections** (bottom-left) → **Try sample dialogue** to test the selected character without posting activity. In Live mode, new signals trigger speech. SmolLM2 chooses from constrained phrasings and avoids the last opening per desk. It runs at most once per desk every 30 seconds for live events. Disabled, busy, timed-out, or unsupported inputs (including non-ASCII titles) use local templates.

Antigravity focus/step titles provide the goal; tool labels provide the method. OpenCode currently supplies only tool labels. Custom clients can send `{"agent":"rrl","status":"working","goal":"Literature review","message":"Searching RRL papers"}`. Only the short title, normalized action, and character instructions go into the model prompt. Speech is never added to work history.

## Privacy

Nightshift listens only on `127.0.0.1` (loopback). The OpenCode connector sends generic tool and turn labels. For Antigravity, Nightshift extracts action labels, focus and step titles, role names, and terminal summaries locally.

## Uninstall

- **Installer:** Settings → Apps → Nightshift → Uninstall (your window profile settings are kept).
- **Portable:** delete the folder.
- **OpenCode connector:** use **Disconnect** in the app, or delete the connector file above and run `/reload` in OpenCode.

## Server-only mode

`Nightshift.exe --server` runs without a window (console stays open; Ctrl+C stops it). `--no-open` is kept as an alias. `NIGHTSHIFT_PORT` changes the port (default 5174).

## Development

On this machine, `dev.cmd build --release` uses the project-local Rust install (run `dev.cmd setup` once on a fresh clone that has no toolchain). The release build embeds the assets in `public/`. Close the running copy before replacing `Nightshift.exe` with `target\release\nightshift.exe`. `python smoke.py` uses a separate temporary Antigravity fixture, Edge, and Playwright.

To cut a release locally (portable zip + installer + checksums into `dist\`):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File packaging\release.ps1
```

NSIS is required for the installer; without it, only the portable ZIP is built. On a clean checkout the installer build downloads the pinned model and runtime and checks their SHA-256 hashes before packaging. The generated `voice/` directory stays out of Git. Pushing a `v*` tag to GitHub runs the same script in CI and publishes a GitHub Release.

Artwork: `Sprites\Clubroom.aseprite` has six members and six laptops in 8 frames; `Sprites\Recess.aseprite` has six layers with eight pose frames each. `club.py` generates the room, character sheets, and animated previews with Pillow. The native project packer in `sprites.py` skips interactive image imports. See `AGENTS.md` for the unattended LibreSprite process.
