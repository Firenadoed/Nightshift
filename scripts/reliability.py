"""Release gate: use a copied binary, isolated homes and ephemeral localhost only."""
import json
import os
import shutil
import socket
import statistics
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

base = Path(__file__).resolve().parents[1]
binary = Path(os.getenv('NIGHTSHIFT_BIN', base/'target/release/nightshift.exe'))

with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    root = Path(tmp)
    exe = shutil.copy2(binary, root/'Nightshift.exe')
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    env = {k:v for k,v in os.environ.items() if not k.startswith('NIGHTSHIFT_')}
    env.update(USERPROFILE=tmp, HOME=tmp, APPDATA=tmp, LOCALAPPDATA=tmp, XDG_CONFIG_HOME=tmp,
               NIGHTSHIFT_PORT=str(port), NIGHTSHIFT_BRAIN=str(root/'brain'))
    directory = root/'Nightshift'
    directory.mkdir()
    (directory/'notifications-muted.txt').write_text('true')
    (directory/'usage.json').write_text(json.dumps([dict(type='signal', status='done', session='seed',
        harness='API', thread='General', message='x'*120, time=1)]*5000))
    server = None

    def api(route, expected=None, **payload):
        body = json.dumps(payload).encode() if payload else None
        req = urllib.request.Request(f'http://127.0.0.1:{port}/api/{route}', body,
                                     {'Content-Type':'application/json'})
        try:
            response = urllib.request.urlopen(req, timeout=15)
        except urllib.error.HTTPError as exc:
            response = exc
        with response:
            text = response.read()
            assert response.status in (expected or (200,204)), (route,response.status,text[:200])
            return json.loads(text or 'null')

    def restart():
        global server
        if server:
            server.kill()
            server.wait()
        server = subprocess.Popen([exe,'--server'],cwd=tmp,env=env)
        for _ in range(60):
            try:
                api('status')
                assert server.poll() is None
                return
            except urllib.error.URLError:
                time.sleep(.1)
        raise RuntimeError('No isolated server')

    def posts():
        return api('board')['posts']

    def order_for(sid):
        events=api('room/overview')['events']
        oid=next(e['order'] for e in reversed(events) if e.get('kind')=='order' and e.get('session')==sid)
        return next(p for p in posts() if p['kind']=='order' and p['order_id']==oid)

    def oc(session, status, message, **extra):
        return api('harness/opencode', session=session, status=status, message=message, **extra)

    try:
        restart()
        progress=directory/'progress.md'
        progress.unlink(missing_ok=True)
        progress.mkdir()
        api('board',(507,),kind='order',body='do not acknowledge')
        assert not posts()
        progress.rmdir()
        api('session/connect',harness='opencode',session='only')
        oc('other','working','New turn started',expected=(403,),goal='not opted in')
        oc('only','working','New turn started',goal='first')
        oc('only','working','Running: npm test --token=AUDIT_DUMMY',tool='shell')
        assert 'AUDIT_DUMMY' not in progress.read_text(encoding='utf8')
        oc('only','idle','Turn interrupted')
        oc('only','working','New turn started',goal='second')
        oc('only','blocked','Turn failed')
        assert [(p['body'],p['status']) for p in posts() if p['kind']=='order']==[
            ('second','failed'),('first','interrupted')]
        for i in ('one','two'):
            api('board',kind='order',body=i,session=i)
        api('status',session='one',agent='qa',status='blocked',message='Asked one')
        orders={p['body']:p['status'] for p in posts() if p['kind']=='order'}
        assert orders['one']=='blocked' and orders['two']=='working'
        for _ in range(2):
            api('board',session='two',event_id='unique',kind='step',body='one copy')
        assert sum(p['body']=='one copy' for p in posts())==1
        for i in ('ag1','ag2'):
            api('hook',conversationId=i,hookEventName='PreInvocation',lastUserInput='/nightshift build')
        api('status',session='other',agent='dev',status='working',message='Compiling')
        api('hook',conversationId='ag1',hookEventName='Stop')
        assert all(api('status')['office'][k]['status']=='working' for k in ('dev','lead'))
        api('hook',conversationId='ag-error',hookEventName='PreInvocation',
            lastUserInput='/nightshift approval failure')
        api('hook',conversationId='ag-error',hookEventName='PostToolUse',
            waitingForInput=True,reason='Approval needed')
        assert order_for('ag-error')['status']=='blocked'
        api('hook',conversationId='ag-error',hookEventName='Stop',isError=True)
        assert order_for('ag-error')['status']=='failed'
        def burst(i):
            start=time.perf_counter()
            api('status',session='client'+str(i%12),agent=ids[i%12],status='working',
                message='Reading project context')
            return round((time.perf_counter()-start)*1000,2)
        ids=[d['id'] for d in api('status')['roster']]
        with ThreadPoolExecutor(12) as pool:
            samples=sorted(pool.map(burst,range(300)))
        events=api('room/overview')['events']
        assert len(events)==5000 and sum(str(e.get('session')).startswith('client') for e in events)==300
        print('300 updates with 5000-row journal: median/p95/max ms',statistics.median(samples),samples[284],samples[-1])
        api('status',session='late',agent='dev',status='done',stream='a',sequence=2)
        api('status',session='late',agent='dev',status='working',stream='a',sequence=1)
        assert next(s for s in api('room/overview')['sessions'] if s['session']=='late')['status']=='done'
        before=posts()
        restart()
        assert len(posts())==len(before)
        assert order_for('one')['status']=='disconnected'
        assert next(s for s in api('room/overview')['sessions'] if s['session']=='one')['status']=='disconnected'
        api('board',session='two',event_id='unique',kind='step',body='one copy')
        assert sum(p['body']=='one copy' for p in posts())==1
        assert len(api('room/overview')['events'])==5000
        assert next(s for s in api('room/overview')['sessions'] if s['session']=='client0')['status']=='disconnected'
        oc('only','working','New turn started',goal='recovered')
        active=order_for('only')['order_id']
        oc('only','blocked','Approval needed',tool='question')
        oc('only','working','Test run returned',check=dict(name='late',state='passed',run='late-1'))
        assert order_for('only')['status']=='blocked'
        restart()
        assert order_for('only')['status']=='disconnected'
        oc('only','done','Turn finished')
        assert order_for('only')['status']=='disconnected'
        oc('only','working','Delegating to QA',role='nightshift-qa',tool='subagent')
        assert (order_for('only')['order_id'],order_for('only')['status'])==(active,'working')
        assert api('status')['office']['qa']['status']=='working'
        oc('only','done','Turn finished')
        assert api('status')['office']['qa']['status']=='done'
        subprocess.run(['node',str(base/'scripts/connector_delivery.mjs')],cwd=root,env=env,check=True)
        a,b=root/'A',root/'B'
        for folder in (a,b):
            folder.mkdir()
            api('projects/add',path=str(folder))
        outside=root/'outside'
        outside.mkdir()
        oc('only','working','New turn started',cwd=str(outside),goal='global after B selected')
        oc('only','working','Editing global-only.txt',cwd=str(outside),tool='edit')
        oc('only','done','Turn finished',cwd=str(outside))
        assert 'global-only.txt' in progress.read_text(encoding='utf8')
        b_progress=b/'.nightshift/progress.md'
        assert not b_progress.exists() or 'global-only.txt' not in b_progress.read_text(encoding='utf8')
        oc('a1','working','New turn started',cwd=str(a),goal='owned')
        restart()
        oc('a1','working','Editing after.txt',tool='edit')
        oc('unknown','working','Editing stray.txt',expected=(409,))
        api('board',(409,),kind='order',session='unrouted',body='No owner')
        assert 'after.txt' in (a/'.nightshift/progress.md').read_text(encoding='utf8')
        assert not posts()
        corrupt=root/'Corrupt'
        journal=corrupt/'.nightshift'
        journal.mkdir(parents=True)
        seed=dict(type='signal',status='done',session='snapshot-seed',harness='API',
                  thread='General',message='snapshot valid',time=1,journal_seq=1)
        tail=[dict(seed,session='tail-'+str(i),message='tail valid',journal_seq=i+2)
              for i in range(256)]
        damaged='['+json.dumps(seed)+', junk,'+json.dumps(tail[1])+']'
        (journal/'usage.json').write_text(damaged,encoding='utf8')
        raw_tail=b'\n'.join(json.dumps(row).encode() for row in tail)+b'\n{"partial":\xff'
        (journal/'usage.jsonl').write_bytes(raw_tail)
        api('projects/add',path=str(corrupt))
        oc('corrupt-test','working','New turn started',cwd=str(corrupt),goal='recover journal')
        backups=list(journal.glob('usage.json.corrupt-*'))
        assert backups and any(p.read_text(encoding='utf8')==damaged for p in backups)
        assert any(p.read_bytes()==raw_tail for p in journal.glob('usage.jsonl.corrupt-*'))
        recovered=api('room/overview')['events']
        sessions={row.get('session') for row in recovered}
        assert {'snapshot-seed','corrupt-test'} | {row['session'] for row in tail} <= sessions
        assert [row['session'] for row in recovered[:3]]==['snapshot-seed','tail-0','tail-1']
        assert sum(row.get('session')=='tail-1' for row in recovered)==1
        print('PASS: storage failure, opt-in, redaction, ordering, concurrency, recovery, routing')
    finally:
        if server:
            server.kill()
            server.wait()
