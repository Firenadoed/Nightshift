"""Run the real studio on an isolated profile, including two simultaneous projects."""
import json
import os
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
        LOCALAPPDATA=tmp,XDG_CONFIG_HOME=tmp,NIGHTSHIFT_PORT='15478',NIGHTSHIFT_BRAIN=tmp))
    browser = pw.chromium.launch(channel='msedge')
    try:
        page = browser.new_page(viewport={'width':1366,'height':768})
        page.set_default_timeout(6000)
        errors=[]
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(url)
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
        for p in (a,b):
            post('projects/add',path=str(p))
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
        screenshot('studio')
        page.click('#room-qa')
        page.get_by_text('Chart labels',exact=True).wait_for()
        screenshot('qa')
        old=get('room/overview')['events']
        button('Try the room')
        button('Next')
        button('Play')
        button('Pause')
        screenshot('practice')
        button('Exit')
        assert get('room/overview')['events']==old
        for name in ['sessions','files','usage','memory','recap']:
            page.click('#room-'+name)
            page.locator('#station-body .station-row').first.wait_for()
            page.click('#station-close')
        page.click('#room-memory')
        page.locator('#station textarea').fill('My pinned note')
        button('Save')
        page.get_by_text('Saved memory.md').wait_for()
        page.click('#station-close')
        post('board',kind='order',body='Another request')
        assert get('room/overview')['memory'].startswith('My pinned note')
        order=post('board',kind='order',session='runner',body='Check the new export')['post']
        scope=dict(thread=order['thread'],order_id=order['order_id'],session='runner',request_id='check-1')
        step=post('board',kind='step',agent='verify',status='blocked',body='Review the labels',actions=['reply'],**scope)['post']
        scope['post']=step['id']
        page.click('#hud-board')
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
        page.set_viewport_size({'width':390,'height':844})
        screenshot('mobile')
        page.click('#room-menu')
        page.locator('#station-body button').filter(has_text='QA bench').click()
        page.get_by_text('Chart labels',exact=True).wait_for()
        assert not errors,errors
        print('PASS: parallel projects, session routing, memory, QA, practice isolation, stations, task queue, mobile')
    finally:
        browser.close()
        server.terminate()
        server.wait()
