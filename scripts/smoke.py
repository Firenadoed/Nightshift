"""Exercise the actual binary against isolated fixture logs and Edge."""
import os,subprocess,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    log=Path(tmp)/'session/.system_generated/logs/transcript.jsonl'
    log.parent.mkdir(parents=True)
    log.write_text('{"type":"USER_INPUT","content":"unread"}\n')
    club=Path(tmp)/'club.md'
    prog=Path(tmp)/'progress.md'
    bin_path=os.environ.get('NIGHTSHIFT_BIN') or ('target/release/nightshift.exe' if Path('target/release/nightshift.exe').exists() else 'Nightshift.exe')
    server=subprocess.Popen([bin_path,'--no-open'],env=dict(os.environ,USERPROFILE=tmp,XDG_CONFIG_HOME=tmp,NIGHTSHIFT_BRAIN=tmp,NIGHTSHIFT_CLUB=str(club),NIGHTSHIFT_PROGRESS=str(prog),NIGHTSHIFT_PORT='5176'))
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
        # A speech bubble alone used to pass the scene check when Ume's PNG failed.
        offline=browser.new_page()
        offline.route('**/antics1.png',lambda route:route.abort())
        offline.goto('http://127.0.0.1:5176/')
        offline.wait_for_function('online && sheets.get("recess.png")?.naturalWidth')
        offline.context.set_offline(True)
        offline.locator('.quiet[data-member="1"]').click()
        offline.click('#scene')
        offline.wait_for_selector('.walker.play .joke',timeout=6000)
        assert offline.locator('.walker.play canvas').evaluate("""canvas=>{
            const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height)
            return pixels.data.filter((v,i)=>i%4===3&&v).length>500
        }"""),'Speech bubble without a visible character'
        offline.close()
        # Play a character scene and take docs/preview.png of full-room clubroom
        t.locator('#world .walker.quiet').nth(3).click()
        t.locator('#scene').click()
        t.wait_for_selector('.walker.play',timeout=15000)
        t.screenshot(path='docs/preview.png')
        # Cat toggles Recess off & on
        t.locator('#obj-recess').click()
        assert t.locator('.walker').count()==0
        t.locator('#obj-recess').click()
        # Opt in via /nightshift #Thesis (reuses case-insensitively and skips noisy low-level tool ticks)
        with log.open('a') as f:
            f.write('{"type":"USER_INPUT","content":"/nightshift #Thesis check related literature"}\n')
            f.write('{"type":"PLANNER_RESPONSE","tool_calls":[{"name":"write_file","args":"private_file"}]}\n')
        t.locator('#world .seat').nth(0).click()
        t.wait_for_function("document.getElementById('task').innerText==='Editing a file'")
        assert 'private_file' not in t.evaluate('JSON.stringify(data)')
        # Direct API status for a club role desk (rrl)
        r=t.request.post('http://127.0.0.1:5176/api/status',data=dict(agent='rrl',status='working',message='Searching RRL papers'))
        assert r.status==204
        t.locator('#next').click()
        t.wait_for_function("document.getElementById('task').innerText==='Searching RRL papers'")
        t.locator('#agent-close').click()
        # Bulletin board opens visual Club Roster GUI (and Raw club.md tab)
        t.locator('#obj-club').click()
        t.wait_for_function("document.querySelectorAll('#club-cards .member-card').length===6")
        assert t.locator('#club-cards .in-name').nth(1).input_value()=='RRL Searcher'
        t.locator('#tab-raw').click()
        t.wait_for_function("document.getElementById('club-md').value.includes('RRL Searcher')")
        t.locator('#club-close').click()
        # Chalkboard opens Connections
        t.locator('#obj-connect').click()
        assert t.locator('#settings').evaluate('el=>el.open')
        t.locator('#close').click()
        # Post a progress comment to #thesis with file/command insights AND an inline visual PNG
        rb=t.request.post('http://127.0.0.1:5176/api/board',data=dict(agent='rrl',thread='#thesis',status='done',body='Found 5 key RRL papers on RAG faithfulness.',files=['notes/rrl.md'],commands=['python fetch_papers.py'],images=[str(Path('docs/preview.png').resolve())]))
        assert rb.status==200
        t.locator('#obj-board').click()
        t.wait_for_function("document.querySelectorAll('#board-feed .post').length>=1")
        assert '# Thesis' in t.locator('#thread-title').inner_text()
        first_post=t.locator('#board-feed .post').first
        assert 'RRL Searcher' in first_post.inner_text()
        assert 'Found 5 key RRL papers' in first_post.inner_text()
        assert t.locator('#board-feed .day-sep').count()>=1
        assert first_post.locator('.post-media img').count()==1
        # Click post header to expand file & command insights, then test image lightbox
        first_post.locator('.post-head').click()
        assert first_post.locator('.step-chips span').first.get_attribute('title')=='notes/rrl.md'
        assert 'python fetch_papers.py' in first_post.locator('.post-details').inner_text()
        first_post.locator('.post-media img').click()
        assert t.locator('#img-lightbox').evaluate('el=>el.open')
        t.locator('#lightbox-close').click()
        prog_text=prog.read_text(encoding='utf-8')
        assert 'Thesis' in prog_text and 'notes/rrl.md' in prog_text and '/api/media/' in prog_text and 'Editing a file' not in prog_text
        t.locator('#board-close').click()
        # Switch to Coding mode and back to Research mode
        t.locator('#mode-coding').click()
        t.wait_for_function("document.getElementById('count').innerText.includes('Code club')")
        assert t.evaluate("data.roster[1].name")=='Developer'
        t.locator('#mode-research').click()
        t.wait_for_function("document.getElementById('count').innerText.includes('Research club')")
        assert t.evaluate("data.roster[1].name")=='RRL Searcher'
        # Window switches Floor 1 -> Floor 2; zoom works
        t.locator('#obj-floor').click()
        assert 'Lab annex' in t.locator('#count').inner_text()
        t.locator('#plus').click()
        assert t.locator('#reset').inner_text()=='125%'
        t.set_viewport_size({'width':390,'height':844})
        t.locator('#reset').click()
        assert t.evaluate('document.documentElement.scrollWidth<=390')
        assert not errors,errors
        browser.close()
        print('PASS: full-room hotspots, opt-in /nightshift, club.md roster, redaction, movement, mobile')
    finally:
        server.terminate();server.wait()
