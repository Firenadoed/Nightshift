"""Exercise the actual binary against isolated fixture logs and Edge."""
import os,subprocess,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    log=Path(tmp)/'session/.system_generated/logs/transcript.jsonl'
    log.parent.mkdir(parents=True)
    log.write_text('{"type":"USER_INPUT","content":"unread"}\n')
    club=Path(tmp)/'club.md'
    server=subprocess.Popen(['Nightshift.exe','--no-open'],env=dict(os.environ,NIGHTSHIFT_BRAIN=tmp,NIGHTSHIFT_CLUB=str(club),NIGHTSHIFT_PORT='5176'))
    try:
        browser=pw.chromium.launch(channel='msedge')
        t=browser.new_page(viewport={'width':1366,'height':768})
        errors=[]
        t.on('pageerror',lambda e:errors.append(str(e)))
        t.goto('http://127.0.0.1:5176/',wait_until='domcontentloaded')
        t.wait_for_function("data.connections?.folders===1")
        assert t.evaluate('data.office.lead.events.length')==0
        # Normal activity without /nightshift must NOT auto-connect
        with log.open('a') as f:
            f.write('{"type":"PLANNER_RESPONSE","tool_calls":[{"name":"write_file","args":"ignored_file"}]}\n')
        t.wait_for_timeout(1800)
        assert t.evaluate('data.office.lead.events.length')==0
        # Demo mode + recess check
        t.locator('#demo').click()
        t.wait_for_selector('.walker.play',timeout=15000)
        t.screenshot(path='Preview.png')
        t.locator('#live').click()
        t.locator('#breaks').click()
        assert t.locator('.walker').count()==0
        t.locator('#breaks').click()
        # Opt in via /nightshift
        with log.open('a') as f:
            f.write('{"type":"USER_INPUT","content":"/nightshift check related literature"}\n')
            f.write('{"type":"PLANNER_RESPONSE","tool_calls":[{"name":"write_file","args":"private_file"}]}\n')
        t.wait_for_function("document.getElementById('task').innerText==='Editing a file'")
        assert 'private_file' not in t.evaluate('JSON.stringify(data)')
        # Direct API status for a club role desk (rrl)
        r=t.request.post('http://127.0.0.1:5176/api/status',data=dict(agent='rrl',status='working',message='Searching RRL papers'))
        assert r.status==204
        t.locator('#next').click()
        t.wait_for_function("document.getElementById('task').innerText==='Searching RRL papers'")
        # Club roster dialog loads club.md
        t.locator('#club-btn').click()
        t.wait_for_function("document.getElementById('club-md').value.includes('RRL Searcher')")
        t.locator('#club-close').click()
        # Floor navigation + zoom + mobile layout
        t.locator('#up').click();t.locator('#plus').click()
        assert t.locator('#floorName').inner_text()=='Lab annex'
        assert t.locator('#reset').inner_text()=='125%'
        t.set_viewport_size({'width':390,'height':844})
        t.locator('#reset').click()
        assert t.evaluate('document.documentElement.scrollWidth<=390')
        assert not errors,errors
        browser.close()
        print('PASS: opt-in /nightshift, club.md roster, redaction, movement, controls, mobile')
    finally:
        server.terminate();server.wait()
