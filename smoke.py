"""Exercise the actual binary against isolated fixture logs and Edge."""
import os,subprocess,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    log=Path(tmp)/'session/.system_generated/logs/transcript.jsonl'
    log.parent.mkdir(parents=True)
    log.write_text('{"type":"USER_INPUT","content":"unread"}\n')
    server=subprocess.Popen(['Nightshift.exe','--no-open'],env=dict(os.environ,NIGHTSHIFT_BRAIN=tmp,NIGHTSHIFT_PORT='5176'))
    try:
        browser=pw.chromium.launch(channel='msedge')
        t=browser.new_page(viewport={'width':1366,'height':768})
        errors=[]
        t.on('pageerror',lambda e:errors.append(str(e)))
        t.goto('http://127.0.0.1:5176/',wait_until='domcontentloaded')
        t.wait_for_function("data.connections?.folders===1")
        assert t.evaluate('data.office.antigravity.events.length')==0
        t.locator('#demo').click()
        t.wait_for_selector('.walker.play',timeout=15000)
        t.screenshot(path='Preview.png')
        t.locator('#live').click()
        t.locator('#breaks').click()
        assert t.locator('.walker').count()==0
        t.locator('#breaks').click()
        t.locator('#roster button').nth(1).click()
        with log.open('a') as f:
            f.write('{"type":"PLANNER_RESPONSE","tool_calls":[{"name":"write_file","args":"private_file"}]}\n')
        t.wait_for_function("document.getElementById('task').innerText==='Editing a file'")
        assert 'private_file' not in t.evaluate('JSON.stringify(data)')
        r=t.request.post('http://127.0.0.1:5176/api/status',data=dict(agent='opencode',status='working',message='Reading a file'))
        assert r.status==204
        t.locator('#prev').click()
        t.wait_for_function("document.getElementById('task').innerText==='Reading a file'")
        t.locator('#up').click();t.locator('#plus').click()
        assert t.locator('#floorName').inner_text()=='Art club'
        assert t.locator('#reset').inner_text()=='125%'
        t.set_viewport_size({'width':390,'height':844})
        t.locator('#reset').click()
        assert t.evaluate('document.documentElement.scrollWidth<=390')
        assert not errors,errors
        browser.close()
        print('PASS: live updates, no replay, redaction, movement, controls, mobile')
    finally:
        server.terminate();server.wait()
