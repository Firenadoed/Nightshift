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
    server=subprocess.Popen([bin_path,'--no-open'],env=dict(os.environ,USERPROFILE=tmp,HOME=tmp,APPDATA=tmp,LOCALAPPDATA=tmp,XDG_CONFIG_HOME=tmp,NIGHTSHIFT_BRAIN=tmp,NIGHTSHIFT_CLUB=str(club),NIGHTSHIFT_PROGRESS=str(prog),NIGHTSHIFT_PORT='5176'))
    try:
        browser=pw.chromium.launch(channel='msedge')
        t=browser.new_page(viewport={'width':1366,'height':768})
        errors=[]
        t.on('pageerror',lambda e:errors.append(str(e)))
        t.goto('http://127.0.0.1:5176/',wait_until='commit')
        t.wait_for_function("typeof data !== 'undefined' && data.connections?.folders===1 && typeof roomQuiet==='function'")
        assert t.evaluate('data.club_mode')=='coding'
        assert t.evaluate('data.office.lead.events.length')==0
        # Normal activity without /nightshift must NOT auto-connect
        with log.open('a') as f:
            f.write('{"type":"PLANNER_RESPONSE","tool_calls":[{"name":"write_file","args":"ignored_file"}]}\n')
        t.wait_for_timeout(1800)
        assert t.evaluate('data.office.lead.events.length')==0
        # A speech bubble alone used to pass the scene check when Ume's PNG failed.
        offline=browser.new_page()
        offline.route('**/antics1.png',lambda route:route.abort())
        offline.goto('http://127.0.0.1:5176/',wait_until='commit')
        offline.wait_for_function('typeof online !== "undefined" && online && sheets.get("recess.png")?.naturalWidth')
        offline.context.set_offline(True)
        offline.locator('.quiet[data-member="1"]').click()
        offline.click('#scene')
        offline.wait_for_selector('.walker.play .joke',timeout=6000)
        assert offline.locator('.walker.play canvas').evaluate("""canvas=>{
            const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height)
            return pixels.data.filter((v,i)=>i%4===3&&v).length>500
        }"""),'Speech bubble without a visible character'
        offline.close()
        # Capture the room in this disposable profile for the attachment test.
        t.locator('#world .walker.quiet').nth(3).click()
        t.locator('#scene').click()
        t.wait_for_selector('.walker.play',timeout=15000)
        preview=Path(tmp)/'preview.png'
        t.screenshot(path=str(preview))
        # Cat toggles Recess off & on
        t.locator('#obj-recess').click()
        assert t.locator('.walker').count()==0
        t.locator('#obj-recess').click()
        # Opt in via /nightshift #Thesis (reuses case-insensitively and skips noisy low-level tool ticks)
        with log.open('a') as f:
            f.write('{"type":"USER_INPUT","content":"/nightshift research #Thesis check related literature"}\n')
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
        # Completion briefly shows the check, then allows recess until work resumes.
        status_url='http://127.0.0.1:5176/api/status'
        assert t.request.post(status_url,data=dict(agent='rrl',status='done',message='Search complete')).ok
        t.wait_for_function("seatNodes[1].node.matches('.done:not(.wandering)')")
        t.wait_for_function("resting[1].isConnected && agent(1).status==='done'",timeout=10000)
        t.locator('.quiet[data-member="1"]').click()
        t.click('#scene')
        t.wait_for_function("trips[0]?.id===1")
        assert t.request.post(status_url,data=dict(agent='rrl',status='working',start=True,message='Searching RRL papers')).ok
        t.wait_for_function("seatNodes[1].node.matches('.working:not(.wandering)') && !resting[1].isConnected && !trips.length")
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
        rb=t.request.post('http://127.0.0.1:5176/api/board',data=dict(agent='rrl',thread='#thesis',status='done',body='Found 5 key RRL papers on RAG faithfulness.',files=['notes/rrl.md'],commands=['python fetch_papers.py --token=PRIVATE_TEST'],images=[str(preview)]))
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
        assert 'python' in first_post.locator('.post-details').inner_text()
        assert 'PRIVATE_TEST' not in prog.read_text(encoding='utf-8')
        first_post.locator('.post-media img').click()
        assert t.locator('#img-lightbox').evaluate('el=>el.open')
        t.locator('#lightbox-close').click()
        prog_text=prog.read_text(encoding='utf-8')
        assert 'Thesis' in prog_text and 'notes/rrl.md' in prog_text and '/api/media/' in prog_text and 'Editing a file' not in prog_text
        t.locator('#board-close').click()
        # Switch to Coding mode and back to Research mode
        t.locator('#mode-coding').click()
        t.wait_for_function("document.getElementById('count').innerText.includes('Code club')")
        assert t.evaluate("data.roster[1].name")=='Code Reader'
        t.click('#obj-club')
        scout=t.locator('.member-card').nth(3)
        t.wait_for_function("document.querySelectorAll('.in-name')[3]?.value==='QA Tester'")
        presets=t.evaluate('rolePresets')
        assert len(presets['coding'])==13 and len(presets['research'])==11
        def check_profiles(roles):
            for role in roles:
                filename='nightshift-'+role['id']+'.md'
                oc=(Path(tmp)/'opencode/agents'/filename).read_text(encoding='utf-8')
                ag=(Path(tmp)/'.gemini/config/agents'/filename).read_text(encoding='utf-8')
                assert role['model'].startswith('openai/') and role['model'] in oc
                assert role['ag_model'] in ['flash','pro'] and 'model: '+role['ag_model'] in ag
                assert role['job'] in oc and role['job'] in ag
        def save_team():
            t.click('#club-save')
            t.wait_for_function("document.querySelector('#club-status').innerText.startsWith('Saved and synced')")
        t.click('#club-team')
        save_team()
        check_profiles(presets['coding'][:11])
        scout.locator('.role-preset').select_option('coding:res')
        t.locator('.member-card').nth(4).locator('.role-preset').select_option('coding:ops')
        reader_card=t.locator('.member-card').nth(1)
        t.click('#tab-raw')
        assert 'openai/gpt-6-luna | Read only' in t.locator('#club-md').input_value()
        t.click('#tab-visual')
        assert reader_card.locator('.in-scope').input_value()=='read only'
        assert reader_card.locator('.in-ag').input_value()=='flash'
        save_team()
        check_profiles([dict(presets['coding'][-2],id='qa'),dict(presets['coding'][-1],id='review')])
        profile=Path(tmp)/'opencode/agents/nightshift-reader.md'
        text=profile.read_text(encoding='utf-8')
        assert 'model: "openai/gpt-6-luna"' in text and 'action: edit' in text and 'action: shell' in text
        command=(Path(tmp)/'opencode/commands/nightshift.md').read_text(encoding='utf-8')
        assert 'nightshift-reader' in command and '$ARGUMENTS' in command
        ag=Path(tmp)/'.gemini/config/agents'
        reader=(ag/'nightshift-reader.md').read_text(encoding='utf-8')
        assert 'model: flash' in reader and 'openai/' not in reader
        assert 'excludeDefaultComponents: true' in reader and 'read_file' in reader and 'run_command' not in reader
        assert 'model: pro' in (ag/'nightshift-dev.md').read_text(encoding='utf-8')
        assert 'nightshift-reader' in (ag.parent/'skills/nightshift/SKILL.md').read_text(encoding='utf-8')
        t.click('#club-close')
        response=t.request.post('http://127.0.0.1:5176/api/session/connect',data=dict(harness='opencode',session='smoke',mode='research')).json()
        assert response['ok']
        assert response['mode']=='research' and response['roster'][4]['id']=='stats'
        t.wait_for_function("document.getElementById('count').innerText.includes('Research club')")
        assert t.evaluate("data.roster[1].name")=='RRL Searcher'
        assert not profile.exists()
        assert not (ag/'nightshift-reader.md').exists()
        t.click('#obj-club')
        t.wait_for_function("document.querySelectorAll('.in-name')[1]?.value==='RRL Searcher'")
        t.locator('#ag-1').select_option('inherit')
        t.click('#club-team')
        assert t.locator('#ag-1').input_value()=='flash'
        t.click('#club-undo')
        assert t.locator('#ag-1').input_value()=='inherit'
        t.click('#club-team')
        t.click('#cf-1')
        assert t.locator('#model-10').input_value()=='openai/gpt-6.2-sol'
        picker=t.locator('#model-10')
        assert picker.locator('optgroup option').count()==17
        picker.select_option('openai/gpt-6.3-astra')
        picker.select_option('opencode/big-pickle')
        t.click('#tab-raw')
        assert 'opencode/big-pickle' in t.locator('#club-md').input_value()
        t.click('#tab-visual')
        assert picker.input_value()=='opencode/big-pickle'
        picker.select_option('custom')
        t.locator('.custom-model:visible').fill('example/model#high')
        t.click('#cf-0')
        t.click('#cf-1')
        assert t.locator('.custom-model:visible').input_value()=='example/model#high'
        picker.select_option('openai/gpt-6.2-sol')
        assert not t.locator('.custom-model:visible').count()
        save_team()
        check_profiles(presets['research'])
        t.click('#club-close')
        # Window switches Floor 1 -> Floor 2; zoom works
        t.locator('#obj-floor').click()
        assert 'Midnight Studio' in t.locator('#count').inner_text()
        t.locator('#plus').click()
        assert t.locator('#reset').inner_text()=='125%'
        t.set_viewport_size({'width':390,'height':844})
        t.locator('#reset').click()
        assert t.evaluate('document.documentElement.scrollWidth<=390')
        t.click('#obj-club')
        t.wait_for_selector('.in-name')
        assert t.evaluate("""() => [...document.querySelectorAll(
          '.member-card input,.member-card select,.member-card textarea'
        )].every(el=>el.labels.length || el.getAttribute('aria-label'))""")
        assert t.evaluate("document.querySelector('#club-dialog').scrollWidth<=document.querySelector('#club-dialog').clientWidth")
        t.click('#club-close')
        t.set_viewport_size({'width':430,'height':260})
        assert t.is_visible('#mini-expand') and t.is_visible('#quick-sessions')
        assert not t.is_visible('#quick-files')
        assert t.evaluate("""() => document.querySelector('#quick-sessions').getBoundingClientRect().right
           < document.querySelector('#mini-expand').getBoundingClientRect().left""")
        assert not errors,errors
        browser.close()
        print('PASS: full-room hotspots, opt-in /nightshift, club.md roster, redaction, movement, mobile')
    finally:
        server.terminate();server.wait()
