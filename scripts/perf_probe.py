"""Measure Nightshift's loopback, no-open build vs local office.{js,css}.

Requires Windows, Python Playwright, and an already-installed Edge. Does not
build or install anything. CPU results are milliseconds per wall second
(1,000 = one saturated core); request counts are for /api/status only.
"""

import argparse
import ctypes
from ctypes import wintypes
import os
from pathlib import Path
import re
import shutil
import socket
import statistics
import subprocess
import tempfile
import time
from urllib.request import urlopen

from playwright.sync_api import TimeoutError as PlaywrightTimeout, sync_playwright


def process_cpu(handle):
    get_times = ctypes.WinDLL("kernel32", use_last_error=True).GetProcessTimes
    get_times.argtypes = [wintypes.HANDLE] + [ctypes.POINTER(wintypes.FILETIME)] * 4
    times = [wintypes.FILETIME() for _ in range(4)]
    if not get_times(handle, *(ctypes.byref(t) for t in times)):
        raise ctypes.WinError(ctypes.get_last_error())
    return sum((t.dwHighDateTime << 32) + t.dwLowDateTime for t in times[2:]) / 1e7


def benchmark(pw, server, url, public, version, seconds, check=False):
    browser = pw.chromium.launch(
        channel="msedge", headless=False, args=["--no-proxy-server"],
        ignore_default_args=["--disable-background-timer-throttling", "--disable-renderer-backgrounding",
                             "--disable-backgrounding-occluded-windows"],
    )
    try:
        cdp = browser.new_browser_cdp_session()
        context = browser.new_context(viewport={"width": 1366, "height": 768}, service_workers="block")

        def route(r):
            if not r.request.url.startswith(f"{url}/"):
                r.abort()
                return
            asset = r.request.url.removeprefix(f"{url}/")
            if version == "local" and asset in ("office.js", "office.css"):
                r.fulfill(path=public / asset, content_type={
                    "office.js": "text/javascript", "office.css": "text/css",
                }[asset])
            else:
                r.continue_()

        page = context.new_page()
        page.route(re.compile(rf"^(?!{re.escape(url)}/)https?://"), lambda r: r.abort())
        page.route(re.compile(rf"^{re.escape(url)}/office\.(js|css)$"), route)
        errors = []
        requests = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: requests.append(r.url) if r.url == f"{url}/api/status" else None)
        page.goto(f"{url}/", wait_until="commit")
        page.wait_for_function("typeof online !== 'undefined' && online && "
                               "document.querySelectorAll('.walker.quiet').length === 6", polling=100)
        page_cdp = context.new_cdp_session(page)
        # Playwright emulates focus by default; reset that override for a
        # real visibilitychange when a second tab comes to the front.
        page_cdp.send("Emulation.setFocusEmulationEnabled", {"enabled": True})
        page_cdp.send("Emulation.setFocusEmulationEnabled", {"enabled": False})
        with page.expect_popup() as popup:
            page.evaluate("window.open('about:blank','_blank')")
        cover = popup.value
        page.bring_to_front()
        simulated = False

        def window_state(state):
            nonlocal simulated
            hidden = state == "hidden"
            if not simulated:
                (cover if hidden else page).bring_to_front()
                try:
                    page.wait_for_function(f"document.hidden === {str(hidden).lower()}",
                                           polling=100, timeout=2000)
                    return
                except PlaywrightTimeout:
                    if not hidden:
                        raise
                    simulated = True
            # Some hosted Windows sessions expose no real tab visibility
            # transition under DevTools. Exercise the app's hidden branch but
            # label it separately: this does not emulate compositor throttling.
            page.bring_to_front()
            page.evaluate("""hidden=>{
                Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
                document.dispatchEvent(new Event('visibilitychange'));
            }""", hidden)

        def sample():
            processes = cdp.send("SystemInfo.getProcessInfo")["processInfo"]
            return {p["id"]: p["cpuTime"] for p in processes}, process_cpu(int(server._handle))

        def measure():
            page.wait_for_timeout(1500)
            n = len(requests)
            b0, s0 = sample()
            start = time.perf_counter()
            page.wait_for_timeout(seconds * 1000)
            b1, s1 = sample()
            elapsed = time.perf_counter() - start
            return (
                1000 * sum(max(0, t - b0.get(pid, 0)) for pid, t in b1.items()) / elapsed,
                1000 * (s1 - s0) / elapsed,
                len(requests) - n,
            )

        results = {"idle": measure()}
        page.evaluate("document.getElementById('settings').showModal()")
        results["dialog"] = measure()
        page.evaluate("document.getElementById('settings').close()")
        window_state("hidden")
        results["hidden-sim" if simulated else "hidden"] = measure()
        window_state("visible")

        if check and version == "local":
            # Validate real foreground wakeup, dialog pause, and visible scene pixels.
            window_state("hidden")
            page.wait_for_timeout(500)
            with page.expect_request(f"{url}/api/status", timeout=1000):
                window_state("visible")
            page.evaluate("document.getElementById('settings').showModal()")
            page.wait_for_function("""() => {
                const loops=document.querySelector('#world').getAnimations({subtree:true})
                    .filter(a=>a.effect.getTiming().iterations===Infinity);
                return loops.length && loops.every(a=>a.playState==='paused');
            }""")
            page.evaluate("document.getElementById('settings').close()")
            page.wait_for_function("sheets.get('recess.png')?.naturalWidth")
            page.evaluate("choose(0,true); document.getElementById('scene').click()")
            page.wait_for_function("""[...document.querySelectorAll('.walker.play canvas')].some(c=>
                c.getContext('2d').getImageData(0,0,96,96).data.some((v,i)=>i%4===3&&v))""", timeout=10000)
            elapsed = page.evaluate("""() => {
                document.getElementById('settings').showModal();
                return performance.now()-trips[0].at;
            }""")
            page.wait_for_timeout(300)
            resumed = page.evaluate("""async () => {
                document.getElementById('settings').close();
                await Promise.resolve();
                return performance.now()-trips[0].at;
            }""")
            assert abs(resumed - elapsed) < 100, "Scene clock jumped after a modal closed"
            assert page.evaluate("""() => {
                const states = ['limited','disconnected','failed','interrupted','blocked'];
                const labels = ['Usage limit','Disconnected','Failed','Interrupted','Blocked'];
                return states.every((state,i) => {
                    const d=desk(i);
                    data.office[d.id]={status:state,events:[{status:state,text:'Needs approval',time:Date.now()}]};
                    choose(i,true);
                    const seat=seatNodes[i].node;
                    return seat.getAttribute('aria-label').endsWith(labels[i]) &&
                        document.querySelector('#details .badge').textContent===labels[i] &&
                        (state!=='blocked'||seat.dataset.marker==='approval');
                });
            }"""), "Desk status labels or blocked approval marker regressed"
            assert page.evaluate("""() => {
                const states=['limited','disconnected','failed','interrupted'];
                selectedThread='General';
                boardPosts=states.map((status,i)=>({
                    id:`sample-${i}`,kind:'order',thread:'General',agent:desk(i).id,
                    role:desk(i).name,status,desk_index:i,time:Date.now(),body:`Order ${i}`
                }));
                boardPosts.push({...boardPosts[0], id:'unlinked', kind:'note'});
                return states.every(status=>{
                    boardState=status;
                    renderBoard();
                    return document.querySelector(`#board-state option[value="${status}"]`)?.selected &&
                        document.querySelectorAll('#board-feed .order-card').length===1 &&
                        document.querySelector(`#board-feed .order-card .badge.${status}`) &&
                        document.querySelectorAll('#board-feed .post').length===Number(status==='limited');
                });
            }"""), "Board filter or order status label regressed"
        assert not errors, errors
        return results
    finally:
        browser.close()


def main():
    root = Path(__file__).resolve().parents[1]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--binary", type=Path, default=root / "Nightshift.exe")
    parser.add_argument("--seconds", type=float, default=15)
    parser.add_argument("--repeats", type=int, default=3)
    parser.add_argument("--scratch", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(dir=args.scratch, prefix="nightshift-perf-") as tmp, sync_playwright() as pw:
        tmp = Path(tmp)
        bin_path = tmp / "Nightshift.exe"
        shutil.copy2(args.binary, bin_path)
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
        env = dict(os.environ, NIGHTSHIFT_PORT=str(port))
        for key in ("USERPROFILE", "HOME", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "APPDATA", "LOCALAPPDATA",
                    "OPENCODE_CONFIG_DIR", "NIGHTSHIFT_BRAIN"):
            env[key] = str(tmp / key.lower())
            Path(env[key]).mkdir()
        for key in ("NIGHTSHIFT_CLUB", "NIGHTSHIFT_PROGRESS"):
            env[key] = str(tmp / f"{key.lower()}.md")
        server = subprocess.Popen([bin_path, "--no-open"], cwd=tmp, env=env, stdout=subprocess.DEVNULL)
        try:
            url = f"http://127.0.0.1:{port}"
            for _ in range(50):
                if server.poll() is not None:
                    raise RuntimeError("Copied server exited")
                try:
                    with urlopen(f"{url}/api/status", timeout=0.2) as response:
                        response.read()
                    break
                except OSError:
                    time.sleep(0.1)
            else:
                raise RuntimeError("Copied server did not become ready")
            out = {}
            for run in range(args.repeats):
                for version in (("embedded", "local") if run % 2 == 0 else ("local", "embedded")):
                    results = benchmark(pw, server, url, root / "public", version, args.seconds, args.check)
                    for case, values in results.items():
                        out.setdefault((version, case), []).append(values)
                        print(f"{run + 1} {version:8} {case:6}: browser {values[0]:7.2f}, "
                              f"server {values[1]:6.2f}, status {values[2]}", flush=True)
            print("Medians:")
            for (version, case), rows in out.items():
                browser, server_cpu, n = (statistics.median(col) for col in zip(*rows))
                print(f"{version:8} {case:6}: browser {browser:7.2f}, server {server_cpu:6.2f}, status {n}")
        finally:
            server.terminate()
            server.wait(timeout=10)


if __name__ == "__main__":
    main()
