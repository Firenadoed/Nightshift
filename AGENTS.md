# Nightshift artwork

For the walking / recess poses pass `-Recess` to `prepare.ps1`. This packs six layers rather than twelve. Verify with `python sprites.py --recess ...`.

Keep all LibreSprite work unattended. Never ask the user to click prompts. For a regenerated clubroom animation:

1. Run `powershell -NoProfile -ExecutionPolicy Bypass -File .\prepare.ps1` in the project. This packs a new, verified, native project with all twelve layers. It also starts a time-limited Windows UI Automation guard scoped to the single LibreSprite process. Use `-EditorId` if multiple editors are running and the correct PID is known. No persistent Windows changes.
2. Pass the generated `Sprites/import.js` contents as the script to LibreSprite MCP `run_script`. Use the actual new filenames; never reuse an old script or overwrite a project. Do not open numbered PNG sequences or launch Import, Export, Save As or other interactive commands. No global hotkeys or clicks. Never close unrelated documents or accept save, overwrite, or discard prompts.
3. Run the printed `python sprites.py ...` check on the MCP copy. If the editor is unavailable, the native pack is already usable. Report fallback honestly. Use `public/actors.png` as the browser animation atlas. Rebuild the Rust executable after changing public assets.

`prepare.ps1` regenerates **from `club.py`**; do not run on manually edited atlas files. For an edited atlas, pack with `python sprites.py` alone. Do not edit the user's external scripts or settings.
