"""Exercise the installed CPU model and live bubbles against a disposable log."""
import json, os, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

url = 'http://127.0.0.1:5187'
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    root = Path(tmp)
    log = root/'session/.system_generated/logs/transcript.jsonl'
    log.parent.mkdir(parents=True)
    log.touch()
    env = dict(os.environ, USERPROFILE=tmp,LOCALAPPDATA=tmp,XDG_CONFIG_HOME=tmp,NIGHTSHIFT_BRAIN=tmp, NIGHTSHIFT_CLUB=str(root/'club.md'),
               NIGHTSHIFT_PROGRESS=str(root/'progress.md'), NIGHTSHIFT_PORT='5187')
    bin_path = os.environ.get('NIGHTSHIFT_BIN') or 'Nightshift.exe'
    server = subprocess.Popen([bin_path, '--no-open'], env=env)
    try:
        browser = pw.chromium.launch(channel='msedge')
        page = browser.new_page()
        page.route('**/*',lambda route:route.continue_())
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(url, wait_until='domcontentloaded')
        page.wait_for_function('data.connections?.local_voice && data.connections.folders===1')
        page.click('#obj-connect')
        page.click('#voice-test')
        page.wait_for_function("!document.querySelector('#voice-test').disabled")
        sample = page.inner_text('#voice-result')
        print(ascii(sample))
        assert 'SmolLM2' in sample and 'Literature review' in sample
        page.click('#close')
        assert not page.evaluate('data.office.lead.events.length')
        with log.open('a') as file:
            for event in [
                dict(type='USER_INPUT', content='/nightshift check related literature'),
                dict(type='PLANNER_RESPONSE', tool_calls=[
                    dict(name='update_focus', args=dict(focus='Literature review')),
                    dict(name='web_search', args=dict(query='private_query'))])
            ]:
                file.write(json.dumps(event)+'\n')
        page.wait_for_selector('.work-speech', timeout=15000)
        line = page.inner_text('.work-speech')
        print(ascii(line))
        assert 'Literature review' in line and 'searching the web' in line
        assert page.evaluate('!!memory.get("lead")?.line')
        assert 'private_query' not in page.evaluate('JSON.stringify(data)')
        for j in range(1, 6):
            result = page.request.post(url+'/api/voice', data=dict(
                seat=j, goal='Login validation', method='running tests')).json()['line']
            print(j, result)
            assert result and 'running tests' in result and 'Login validation' in result
        assert not errors, errors
        browser.close()
    finally:
        server.terminate()
        server.wait()
