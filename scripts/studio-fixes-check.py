"""After node scripts/publish.mjs, run with Python Playwright and Chromium. No live requests."""
import os
import shutil
import subprocess
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

site = 'https://tapemind.xyz/'
errors, private, questions = [], [], []

def intercept(route):
    url = urlsplit(route.request.url)
    if url.hostname == '127.0.0.1':
        return route.continue_()
    if url.hostname != 'tapemind.xyz':
        return route.abort()
    path = url.path
    if path.startswith('/api/os/'):
        private.append(path)
    if path == '/api/community':
        if route.request.method != 'GET':
            errors.append('Unexpected write')
            return route.abort()
        return route.fulfill(json={'items': []})
    if path == '/api/generate':
        questions.append(route.request.post_data_json['prompt'])
        if len(questions) == 1:
            return route.fulfill(json={'provider':'qwen','answer':'Teach electronics in English.'})
        return route.fulfill(status=503,json={'error':'capacity'})
    file = Path('public') / path.lstrip('/')
    if file.is_dir():
        file = file / 'index.html'
    if file.is_file():
        return route.fulfill(path=file)
    return route.fulfill(status=404)

def workbench(page, base, public):
    page.goto(base+'?lang=en#tab-demo')
    for tab, key, endpoint in [
        ('demo','demo','gate-demo'),('gate3','g3','gate3-demo'),('gate4','g4','gate4-demo'),
        ('gate5','g5','gate5-demo'),('workflow','wf','workflow'),('qualify','qual','qualify'),
        ('qualify','prod','products')]:
        page.evaluate('id => location.hash=id', 'tab-'+tab)
        expect(page.locator('#panel-'+tab)).to_be_visible()
        for summary in page.locator("#panel-"+tab+" details:not([open]) > summary:visible").all():
            summary.click()
        button = page.locator('#'+key+'RunBtn')
        if public:
            expect(button).to_have_count(0)
            label = page.locator('#panel-'+tab+' .workbench-setup-link').nth(int(key=='prod'))
            expect(label).to_be_visible()
            expect(label).to_contain_text('Local workbench only')
            path = label.locator('a').get_attribute('href')
            assert path == '/workbench/local-workbench-setup.txt'
            assert 'npm start' in Path('public'+path).read_text()
        else:
            with page.expect_response(lambda r: '/api/os/'+endpoint in r.url) as response:
                button.click()
            assert response.value.ok, (endpoint,response.value.status)
            result = page.locator('#'+key+'Result')
            expect(result).to_be_visible()
            print(key,result.inner_text()[:65])
            assert len(result.inner_text())>50
    page.evaluate("location.hash='tab-arena'")
    page.click('#arenaRunBtn')
    expect(page.locator('#arenaDlJson')).to_be_visible()
    expect(page.locator('#arenaResult tbody .tag-ok')).to_have_count(2)
    page.evaluate("location.hash='tab-candidate'")
    for preset, value in [('Allow','1 (ALLOW)'),('Deny','0 (DENY)'),('Ood','REJECTED')]:
        page.click('#pgPreset'+preset)
        expect(page.locator('#pgResult')).to_contain_text(value)
    if public:
        page.evaluate("location.hash='tab-roles'")
        page.locator('.role-row').first.click()
        expect(page.locator('#roleInspector .workbench-setup-link')).to_be_visible()
        expect(page.locator('#roleInspector button')).to_have_count(0)
    assert not private and not errors, (private,errors)
    print('Workbench passed',base)

def studio(page):
    page.set_viewport_size({'width':375,'height':830})
    def go(key):
        page.evaluate('key=>location.hash=key',key)
        expect(page.locator('#'+key)).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth')<=375,key
    for lang, heads in [
        ('zh',['电路市场','电路助手','电路雷达']),
        ('en',['Circuit marketplace','Circuit copilot','Circuit radar']),
        ('bn',['সার্কিটের বাজার','সার্কিট সহকারী','সার্কিট রাডার'])]:
        page.goto(site+'?lang='+lang+'#community')
        for key, heading in zip(['community','copilot','radar'],heads):
            go(key)
            expect(page.locator('#'+key+' h1')).to_have_text(heading)
            if key=='community':
                for tab in [0,1]:
                    page.locator('.exchange-actions button').nth(tab).click()
                    expect(page.locator('.exchange-cards a')).to_have_attribute('href','#builder')
            if lang=='bn' and key=='copilot':
                page.locator('#examples button').nth(1).click()
                expect(page.locator('#answer')).to_contain_text('সব সারি মিলেছে')
                expect(page.locator('#copilot ol')).to_contain_text('নির্মাণ')
            if lang=='bn' and key=='radar':
                page.locator('#radar form input').first.fill('0')
                page.locator('#radar form button').first.click()
                expect(page.locator('#radar')).to_contain_text('ধনাত্মক')
    go('community')
    page.click('.exchange-cards a')
    page.wait_for_url('**#builder')
    for key in ['builder','apps','passport','developers','home']:
        go(key)
    page.goto(site+'?lang=en#studio')
    commands=['Allow spending up to 10','Allow spending up to ten','Allow spending up to 10.','Limit 10','上限 10','সীমা ১০']
    for q in commands:
        page.fill('#prompt','Limit 3')
        page.click('#rule button')
        expect(page.locator('#cap')).to_have_value('3')
        page.fill('#prompt',q)
        page.click('#rule button')
        expect(page.locator('#cap')).to_have_value('10')
    for q, text in [('Allow spending up to 20','0 to 15'),('Allow spending up to 10 per day','history')]:
        page.fill('#prompt',q)
        page.click('#rule button')
        expect(page.locator('#hint')).to_contain_text(text)
        expect(page.locator('#cap')).to_have_value('10')
    def submit(q):
        go('home')
        page.fill('.tm-compose textarea',q)
        page.click('.tm-create')
        expect(page.locator('.tm-create')).to_be_enabled()
    for q in commands:
        submit(q)
        page.wait_for_url('**#apps?example=limit&sample=168')
    tip = page.locator('#compose-tip')
    for q, text in [('Allow spending up to 20','0 to 15'),('Allow spending up to 10 per day','stored spending history'),
                    ('Is it safe to allow spending up to 10?','cannot judge'),
                    ('Allow a refund when the order is delivered and not older than 7 days','within 7 days')]:
        submit(q)
        expect(tip).to_contain_text(text)
        assert page.url.endswith('#home')
    expect(tip).to_contain_text('delivered')
    expect(tip).to_contain_text('supply the time check')
    expect(tip.locator('a')).to_contain_text('two-input AND')
    tip.locator('a').click()
    page.wait_for_url('**#apps?example=custom*')
    assert not questions,questions
    submit('Why does my special circuit make a faint noise?')
    expect(tip).to_contain_text('Local guide')
    expect(tip).not_to_contain_text('Teach electronics')
    submit('Why does my special circuit make a strange noise?')
    expect(tip).to_contain_text('busy')
    assert len(questions)==2 and not private and not errors,(questions,private,errors)
    print('Studio passed, three languages and eight mobile layouts')

with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page()
    page.set_default_timeout(6000)
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('**/*',intercept)
    studio(page)
    page.set_viewport_size({'width':1280,'height':850})
    workbench(page,site+'workbench/',True)
    with subprocess.Popen(['node','scripts/serve.js'],env={**os.environ,'PORT':'0'},
                          stdout=subprocess.PIPE,text=True) as server:
        try:
            workbench(page,server.stdout.readline().split()[3]+'/',False)
        finally:
            server.terminate()
