"""Run the real studio on an isolated profile, including two simultaneous projects."""
import json
import os
import re
from pathlib import Path
import subprocess
import tempfile
from playwright.sync_api import sync_playwright

base = Path(__file__).resolve().parents[1]
binary = os.getenv('NIGHTSHIFT_BIN', str(base/'target/release/nightshift.exe'))
url = 'http://127.0.0.1:15478'
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    root = Path(tmp)
    a,b = [root/name for name in ('Thesis','Artwork')]
    for p in [a,b]: p.mkdir()
    server = subprocess.Popen([binary,'--server'],env=dict(os.environ,USERPROFILE=tmp,
        HOME=tmp,APPDATA=tmp,LOCALAPPDATA=tmp,XDG_CONFIG_HOME=tmp,NIGHTSHIFT_PORT='15478',NIGHTSHIFT_BRAIN=tmp))
    browser = pw.chromium.launch(channel='msedge')
    try:
        page = browser.new_page(viewport={'width':1366,'height':768})
        page.set_default_timeout(15000)
        errors=[]
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(url,wait_until='commit',timeout=30000)
        page.wait_for_function("typeof data !== 'undefined' && data.roster?.length && typeof roomQuiet==='function'")
        def post(route, **data):
            r=page.request.post(url+'/api/'+route,data=data)
            assert r.ok, (route,r.status,r.text())
            if r.status!=204:return r.json()
        def get(route):
            return page.request.get(url+'/api/'+route).json()
        def button(label):
            page.get_by_role('button',name=label,exact=True).first.click()
        def screenshot(name):
            if 'STUDIO_PREVIEW' in os.environ:
                page.screenshot(path=str(Path(os.environ['STUDIO_PREVIEW'])/(name+'.png')))
        bell=page.locator('#notifications-btn')
        bell.click()
        page.wait_for_selector('#notifications-btn[aria-pressed=true]:enabled')
        assert get('room/overview')['muted'] and page.evaluate('roomQuiet()')
        for p in (a,b):
            post('projects/add',path=str(p))
        page.reload(wait_until='commit')
        page.wait_for_selector('#notifications-btn[aria-pressed=true]:enabled')
        assert page.locator('#mute-btn').get_attribute('aria-pressed')=='false'
        bell.click()
        page.wait_for_selector('#notifications-btn[aria-pressed=false]:enabled')
        assert not get('room/overview')['muted']
        post('hook',cwd=str(a),conversationId='research',hookEventName='PreInvocation',lastUserInput='Review sources')
        post('harness/opencode',cwd=str(b),session='coding',message='New turn started',status='working',goal='Design a chart')
        post('harness/opencode',cwd=str(b),session='coding',message='Editing chart.js',file='chart.js',tool='edit',status='working')
        post('board',cwd=str(b),role='QA Tester',kind='step',body='Checked labels',status='done',
             check={'name':'Chart labels','state':'passed','duration':350},images=[str(base/'public/avatar0.png')])
        post('hook',conversationId='research',hookEventName='Stop')
        post('harness/opencode',cwd=str(b),session='coding',message='Turn finished',status='done')
        for project,expected,other in [(a,'Review sources','Design a chart'),(b,'Design a chart','Review sources')]:
            memory=(project/'.nightshift/memory.md').read_text(encoding='utf8')
            assert expected in memory and other not in memory,memory
        assert len(get('room/overview')['sessions'])==2
        page.wait_for_function("data.project?.endsWith('Artwork')")
        post('harness/opencode',cwd=str(b),session='coding',status='idle',telemetry=True,
             runtime={'agent':'nightshift-dev','model':'openai/gpt-6.2-sol','variant':'default','input':20,'output':10,'run':'m1'},
             delivery={'pending':0,'rejected':1,'retried':2,'dropped':0})
        page.click('#room-menu')
        page.locator('#station-body [data-ns-section=briefing]').click()
        tools=page.locator('.ns-dialog')
        tools.get_by_text('While you were away').wait_for()
        assert 'Design a chart' in tools.inner_text()
        assert 'Review sources' not in tools.inner_text()
        tools.get_by_label('Reminder time').fill('07:30')
        tools.get_by_role('button',name='Save reminder').click()
        tools.get_by_text('Daily reminder saved.').wait_for()
        assert get('room/overview')['prefs']['morning']=='07:30'
        tools.get_by_role('button',name='Turn off reminder').click()
        tools.get_by_text('Daily reminder turned off.').wait_for()
        tools.get_by_role('button',name='Insights').click()
        tools.get_by_text('30 tokens',exact=False).wait_for()
        assert tools.locator('.ns-columns li').count()==7
        assert tools.locator('.ns-token-chart .ns-meter span').count()==2
        page.wait_for_function("nsRuntime('dev')?.model==='openai/gpt-6.2-sol' && nsHealth()?.retried===2")
        assert page.evaluate("""()=>{
          const fixture = data.roster[1], before={...fixture}
          try {
            fixture.id='dev'; fixture.model='openai/gpt-6.2-sol#default'
            choose(1,true)
            const yes=!!document.querySelector('#details .model-match')
            fixture.model='openai/gpt-6-luna';renderDetails()
            return yes&&!document.querySelector('#details .model-match')
          } finally {
            Object.assign(fixture,before);document.getElementById('agent-dialog').close()
          }
        }""")
        tools.get_by_placeholder('New milestone').fill('Review palette')
        tools.get_by_role('button',name='Add',exact=True).click()
        tools.get_by_label('Review palette').check()
        tools.get_by_text('1 / 1 completed').wait_for()
        tools.get_by_role('button',name='Data',exact=True).click()
        tools.get_by_text('Local data footprint').wait_for()
        tools.get_by_text('Activity journals',exact=True).wait_for()
        assert tools.locator('.ns-meter').count()==3
        with page.expect_download() as exported:
            tools.get_by_role('button',name='Download backup').click()
        backup=json.loads(exported.value.path().read_text(encoding='utf8'))
        assert backup['cwd']==str(b) and 'Design a chart' in backup['files']['progress.md']
        tools.get_by_role('button',name='Close').click()
        page.click('#room-menu')
        page.locator('.station-grid button').filter(has_text='Low-resource mode').click()
        page.get_by_label('Animation FPS').first.fill('15')
        page.get_by_label('Animation FPS').first.press('Enter')
        page.get_by_label('Text-only monitoring dashboard').check()
        page.keyboard.press('Escape')
        page.locator('#ns-monitor').wait_for()
        page.wait_for_function('nsPrefs.text && nsPrefs.fps===15')
        page.get_by_role('button',name='Low-resource settings').click()
        page.get_by_label('Text-only monitoring dashboard').uncheck()
        page.keyboard.press('Escape')
        screenshot('studio')
        page.click('#room-qa')
        page.get_by_text('Chart labels',exact=True).wait_for()
        cases=[dict(name='Export format case',status='passed',expected='CSV',actual='CSV',
                    error='',assertions=[dict(name='Header assertion',status='passed')]),
               dict(name='Export privacy case',status='passed',expected='masked',actual='masked',
                    error='',assertions=[dict(name='Privacy assertion',status='passed')])]
        post('board',cwd=str(b),kind='step',session='suite-pass',body='Export suite passed',
             check=dict(name='Export regression suite',run='export-run-pass',state='passed',cases=cases))
        page.get_by_text('Export format case',exact=True).wait_for()
        page.get_by_text('Export privacy case',exact=True).wait_for()
        page.wait_for_selector('#qa-indicator[data-state=passed]',state='attached')
        for toggle in page.locator('.qa-check summary').filter(has_text='1 assertion').all():
            toggle.click()
        page.get_by_text('Header assertion',exact=True).wait_for()
        page.get_by_text('Privacy assertion',exact=True).wait_for()
        failed_cases=[dict(name='Export format case',status='failed',expected='CSV',
                           actual='token=PRIVATE_MARKER',error='token=PRIVATE_MARKER',
                           assertions=[dict(name='Header assertion',status='failed')]),
                      cases[1]]
        post('board',cwd=str(b),kind='step',session='suite-fail',body='Export suite failed',
             check=dict(name='Export regression suite',run='export-run-fail',state='failed',
                        cases=failed_cases))
        page.locator('.qa-regression').first.wait_for()
        page.wait_for_selector('#qa-indicator[data-state=failed]',state='attached')
        page.get_by_text('Export format case',exact=True).first.wait_for()
        assert 'PRIVATE_MARKER' not in page.locator('#station-body').inner_text()
        assert 'PRIVATE_MARKER' not in json.dumps(get('room/overview'))
        assert 'PRIVATE_MARKER' not in json.dumps(get('board'))
        for label in ('JSON','Markdown'):
            with page.expect_download() as download:
                button('Download '+label)
            text=download.value.path().read_text(encoding='utf8')
            assert 'Export format case' in text and 'Header assertion' in text and 'PRIVATE_MARKER' not in text
            if label=='JSON':
                report=json.loads(text)
                result=next(c for c in report['checks'] if c['name']=='Export regression suite')
                assert result['cases'][0]['regression'] and result['history'][0]['status']=='passed'
        status=page.get_by_role('combobox',name='Check status')
        status.select_option('running')
        assert not page.locator('.qa-check').count()
        post('board',cwd=str(b),kind='step',session='live-check',body='Running UI test',
             check={'name':'Live check','run':'fixture','state':'running'})
        page.locator('#station-body .crt').filter(has_text='1 running').wait_for(timeout=12000)
        post('board',cwd=str(b),kind='step',session='live-check',body='Failed UI test',
             check={'name':'Live check','run':'fixture','state':'failed'})
        page.locator('#station-body .crt').filter(has_text='2 failed').wait_for(timeout=12000)
        assert status.input_value()=='running'
        status.select_option('all')
        assert 'running' not in page.locator('#station-body .crt').inner_text()
        post('board',cwd=str(b),kind='complete',session='live-check',body='Recorded failed check')
        screenshot('qa')
        old=get('room/overview')['events']
        button('Try the room')
        button('Next')
        button('Play')
        button('Pause')
        screenshot('practice')
        button('Exit')
        assert get('room/overview')['events']==old
        page.click('#quick-files')
        page.locator('.image-grid img').first.wait_for()
        assert not page.locator('.edit-list').count()
        page.click('[data-tab=edits]')
        page.locator('.edit-list').get_by_text('chart.js',exact=True).wait_for()
        page.click('[data-tab=preview]')
        page.get_by_placeholder('http://localhost:3000').wait_for()
        page.click('#station-close')
        for name in ['sessions','files','usage','memory']:
            page.click('#room-'+name)
            page.locator('#station-body .station-row').first.wait_for()
            page.click('#station-close')
        page.click('#room-recap')
        tools.get_by_text('While you were away').wait_for()
        tools.get_by_role('button',name='Close').click()
        page.click('#room-memory')
        page.locator('#station textarea').fill('My pinned note')
        button('Save')
        page.get_by_text('Saved memory.md').wait_for()
        page.click('#station-close')
        post('board',cwd=str(b),kind='order',body='Another request')
        assert get('room/overview')['memory'].startswith('My pinned note')
        order=post('board',cwd=str(b),kind='order',session='runner',body='Check the new export')['post']
        scope=dict(thread=order['thread'],order_id=order['order_id'],session='runner',request_id='check-1')
        step=post('board',kind='step',agent='verify',status='blocked',body='Review the labels',actions=['reply'],**scope)['post']
        scope['post']=step['id']
        page.click('#hud-board')
        folder=page.locator('.board-folder').filter(has_text='Artwork').first
        folder.wait_for()
        assert folder.locator('.folder-order').count()>=3
        folder.locator('summary').click()
        assert not folder.locator('.folder-order').first.is_visible()
        folder.locator('summary').click()
        folder.locator('.folder-order').filter(has_text='Check the new export').click()
        assert page.locator('.order-head').count()==1
        assert 'Review the labels' in page.locator('#board-feed').inner_text()
        page.get_by_role('button',name=re.compile('All threads')).first.click()
        page.select_option('#board-state','blocked')
        assert page.locator('.order-head').count()==1
        assert 'Check the new export' in page.locator('.order-title').inner_text()
        page.locator('.reply-action').first.click()
        page.locator('#station textarea').fill('Use short labels.')
        button('Reply')
        page.get_by_text('Refresh for the latest connector status.',exact=False).wait_for()
        assert post('room/action',op='poll',**scope)['selection']['text']=='Use short labels.'
        assert post('room/action',op='ack',ok=True,**scope)['state']=='confirmed'
        assert page.request.post(url+'/api/room/action',data=dict(op='select',action='reply',text='Again',**scope)).status==409
        page.click('#station-close')
        page.click('#board-close')
        page.click('#room-menu')
        page.locator('#station-body button').filter(has_text='Task queue').click()
        page.get_by_placeholder('Next task').fill('Review export')
        button('Add')
        page.get_by_text('Review export',exact=True).wait_for()
        page.click('#station-close')
        page.click('#obj-floor')
        screenshot('evening')
        page.wait_for_function("sheets.get('midnight-antics.png')?.naturalWidth && sheets.get('midnight-walk.png')?.naturalWidth")
        for j,member in enumerate(['Bocchi','Ryo','Kita','Nijika','Aoba','Mei']):
            actor=page.locator(f'.quiet[data-member="{j}"]')
            role=page.evaluate('i => desk(i).name',j+6)
            assert actor.get_attribute('title').startswith(role+' · ')
            actor.click()
            assert page.locator('#details h3').inner_text()==role
            assert member in page.locator('#details .bio').inner_text()
            assert page.locator('#details .portrait').get_attribute('src')==f'avatar{j+6}.png'
            page.click('#scene')
            page.wait_for_selector('.walker.play')
            assert role in page.locator('.walker.play .joke').inner_text()
            assert page.locator('.walker.play canvas').evaluate("""c=>{
                const pixels=c.getContext('2d').getImageData(0,0,96,96).data
                return pixels.filter((v,i)=>i%4===3&&v).length>500
            }""")
            screenshot('midnight-'+member)
            page.click('#obj-floor')
            assert page.locator('.walker.play').count()==0
            page.click('#obj-floor')
        page.mouse.move(5,5)
        page.set_viewport_size({'width':390,'height':844})
        screenshot('mobile')
        page.click('#quick-qa')
        page.get_by_text('Chart labels',exact=True).wait_for()
        page.click('#station-close')
        page.click('#room-menu')
        page.locator('#station-body button').filter(has_text='QA bench').click()
        page.get_by_text('Chart labels',exact=True).wait_for()
        assert not errors,errors
        print('PASS: parallel projects, session routing, memory, QA, practice isolation, stations, task queue, mobile')
    finally:
        browser.close()
        server.terminate()
        server.wait()
