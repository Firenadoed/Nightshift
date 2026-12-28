"""Exercise runtime and board persistence using only a disposable local server."""
import json
import os
import shutil
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path


BASE = Path(__file__).resolve().parents[1]
BINARY = Path(os.getenv("NIGHTSHIFT_BIN", BASE / "target/release/nightshift.exe"))
RUNTIME = {"agent": "nightshift-dev", "model": "openai/gpt-6.2-sol",
           "input": 20, "output": 10, "run": "r1"}
DELIVERY = {"pending": 0, "rejected": 1, "retried": 2, "dropped": 3}


def main():
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        root = Path(tmp)
        exe = shutil.copy2(BINARY, root / "Nightshift.exe")
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        env = {k: v for k, v in os.environ.items() if not k.startswith("NIGHTSHIFT_")}
        env.update(USERPROFILE=tmp, HOME=tmp, APPDATA=tmp, LOCALAPPDATA=tmp,
                   XDG_CONFIG_HOME=tmp, NIGHTSHIFT_PORT=str(port),
                   NIGHTSHIFT_BRAIN=str(root / "brain"))
        home = root / "Nightshift"
        home.mkdir()
        (home / "notifications-muted.txt").write_text("true", encoding="utf-8")
        cwd = str(root / "workspace with spaces;100%3B")
        Path(cwd).mkdir()
        server = None

        def api(route, payload=None):
            body = None if payload is None else json.dumps(payload).encode()
            request = urllib.request.Request(
                f"http://127.0.0.1:{port}/api/{route}", body,
                {"Content-Type": "application/json"})
            with urllib.request.urlopen(request, timeout=15) as response:
                assert response.status in (200, 204), (route, response.status)
                return json.loads(response.read() or b"null")

        def restart():
            nonlocal server
            if server:
                server.kill()
                server.wait()
            server = subprocess.Popen([str(exe), "--server"], cwd=tmp, env=env)
            for _ in range(100):
                if server.poll() is not None:
                    raise RuntimeError("Isolated server exited")
                try:
                    api("status")
                    return
                except urllib.error.URLError:
                    time.sleep(.1)
            raise RuntimeError("Isolated server did not start")

        def verify():
            events = api("room/overview")["events"]
            signals = [e for e in events if e.get("type") == "signal"
                       and e.get("session") == "runtime-regression"
                       and e.get("message") == "Runtime regression signal"]
            assert len(signals) == 1, signals
            assert signals[0].get("runtime") == RUNTIME, signals[0]
            assert signals[0].get("delivery") == DELIVERY, signals[0]
            posts = [p for p in api("board")["posts"]
                     if p.get("kind") == "order" and p.get("body") == "CWD regression order"]
            assert len(posts) == 1, posts
            assert posts[0].get("cwd") == cwd, posts[0]

        try:
            restart()
            def plugin():
                return api("status")["connections"]
            assert plugin()["plugin_status"] == "missing"
            path = root / "opencode/plugins/nightshift.js"
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("// Old plugin", encoding="utf-8")
            assert plugin()["plugin_status"] == "outdated"
            api("connect", {})
            assert plugin()["plugin_status"] == "current"
            assert plugin()["plugin_last_protocol"] is None
            api("session/connect", {"harness": "opencode", "session": "runtime-regression", "cwd": cwd})
            api("harness/opencode", {"session": "runtime-regression", "status": "working",
                "message": "Runtime regression signal", "runtime": RUNTIME, "delivery": DELIVERY, "cwd": cwd})
            assert plugin()["plugin_last_protocol"] == 0
            api("board", {"kind": "order", "session": "board-regression",
                          "body": "CWD regression order", "cwd": cwd})
            verify()
            restart()
            verify()
            print("PASS: runtime, delivery, and order cwd survive restart")
            api("harness/opencode", {"session": "runtime-regression", "status": "working",
                "telemetry": True, "cwd": cwd, "runtime": RUNTIME, "connectorVersion": 1})
            assert plugin()["plugin_last_protocol"] == plugin()["plugin_expected_protocol"] == 1
            overview = api("room/overview")
            assert overview["events"][-1]["type"] == "telemetry"
            assert len(overview["orders"]) == 2
            backup = api("history/export", {})
            assert backup["cwd"] == "global"
            summary = api("history/summary", {})
            assert summary["cwd"] == backup["cwd"]
            sizes = {item["label"]: item["bytes"] for item in summary["sections"]}
            assert sizes["Board"] == len(backup["files"]["progress.md"].encode("utf-8"))
            assert sizes["Activity journals"] == sum(len(backup["files"][name].encode("utf-8"))
                for name in ("usage.json", "usage.jsonl"))
            def rejected(route, data):
                try:
                    api(route, data)
                except urllib.error.HTTPError as e:
                    assert e.code == 409
                else:
                    raise AssertionError("invalid history command accepted")
            rejected("history/clear", {"scope": "history", "cwd": cwd})
            for bad in ({"usage.jsonl": "{broken"}, {"../danger": "invalid"}):
                rejected("history/restore", {"cwd": "global", "backup": {
                    **backup, "files": {**backup["files"], **bad}}})
            verify()
            small = api("history/export", {"scope": "activity"})
            assert small["scope"] == "activity" and not small["files"]["progress.md"]
            api("history/clear", {"scope": "activity", "cwd": "global"})
            assert not api("room/overview")["events"] and api("board")["posts"]
            api("history/restore", {"cwd": "global", "backup": small})
            verify()
            (home / "usage.jsonl").write_text('{"truncated":', encoding="utf-8")
            rejected("history/export", {})
            api("history/restore", {"cwd": "global", "backup": backup})
            verify()
            api("history/clear", {"scope": "history", "cwd": "global"})
            assert not api("board")["posts"]
            api("history/restore", {"cwd": "global", "backup": backup})
            verify()
            restart()
            verify()
            print("PASS: scoped export, invalid backup rejection, clear and restore across restart")
        finally:
            if server:
                server.kill()
                server.wait()


if __name__ == "__main__":
    main()
