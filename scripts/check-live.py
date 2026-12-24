"""Run against production with one Studio question and no deployment credentials."""
import os
import time
import re
from playwright.sync_api import sync_playwright, expect

site = 'https://tapemind-demo.netlify.app/'
health = 'https://tapemind-generate-production.up.railway.app/health'
failures = []


def check(name, fn):
    try:
        fn()
        print(f'::notice::{name} passed', flush=True)
    except Exception as exc:
        failures.append(name)
        print(f'::error::{name} failed ({type(exc).__name__})', flush=True)


def revision(host, value):
    if isinstance(value, str) and re.fullmatch('[a-f0-9]{40}', value):
        print(f'::notice::{host} revision {value}', flush=True)
    else:
        print(f'::warning::{host} did not report a Git revision', flush=True)


def railway():
    result = page.request.get(health, timeout=15000)
    print('::notice::Railway answer protocol available' if result.json().get('protocol')=='studio-answers-v1' else '::warning::Railway answer protocol unconfirmed')
    assert result.ok and result.json()['alive']
    revision('Railway', result.json().get('revision'))


def language():
    popup = page.locator('.tm-languages')
    expect(popup).to_be_visible()
    expect(page.locator('html')).to_have_attribute('data-locale', 'zh')

    popup.locator('[lang=en]').tap()
    expect(page.locator('html')).to_have_attribute('data-locale', 'en')
    page.goto(site, wait_until='domcontentloaded')
    expect(page.locator('.tm-picker select')).to_have_value('en')
    expect(popup).to_be_hidden()


def question(prompt):
    page.locator('.tm-compose textarea').fill(prompt)
    expect(page.locator('#studio-local-ai')).to_have_count(0)
    page.locator('.tm-create').tap()
    reply=page.locator('#compose-tip.tm-reply')
    reply.wait_for(timeout=40000)
    return reply.inner_text()


def wiring():
    page.goto(site+'?lang=zh', wait_until='domcontentloaded')
    answer=question('如何用与非门实现非门？请用中文说明两个输入端的接法。')
    assert '输入' in answer and 'NAND(A, A)' in answer
    assert '12 mA' in question('What current flows through 1 kΩ at 12 V?')


def server_question(lang,prompt,pattern):
    page.goto(site+'?lang='+lang, wait_until='domcontentloaded')
    with page.expect_response(lambda r:r.url==site+'api/generate',timeout=40000) as pending:
        visible=question(prompt)
    response=pending.value
    print(f'::notice::{lang} Generate HTTP {response.status}',flush=True)
    data=response.json()
    if not response.ok:
        error=data.get('error','unknown')
        if re.fullmatch('[a-z]+',error): print(f'::warning::Server stage {error}',flush=True)
    assert response.ok and data.get('provider')=='qwen'
    answer=data['answer']
    assert answer in visible and not downloads
    print('::notice::Reply '+re.sub(r'[^\w 一-鿿.,，。Ω]', ' ', answer[:180]),flush=True)
    assert re.search(pattern,answer,re.I)


downloads=[]
def expect_no_downloads():
    assert not downloads


def record(req):
    if any(part in req.url for part in ('huggingface.co','hf.co/','language-worker.js','.onnx','.gguf','/ml/')):
        downloads.append(req.url)


with sync_playwright() as driver:
    browser = driver.chromium.launch(channel='chrome')
    page = browser.new_page(viewport={'width': 390, 'height': 844}, locale='en-US',
                            is_mobile=True, has_touch=True)
    page.set_default_timeout(12000)
    page.on('request', record)
    page.on('console', lambda msg: print('::warning::Model '+re.sub('[^a-zA-Z0-9 ._-]',' ',msg.text[:170])) if msg.type=='error' else None)
    page.on('pageerror', lambda err: print('::warning::Browser error '+str(err)[:100]))
    page.on('requestfailed', lambda req: print('::warning::Resource error '+req.url.split('?')[0].split('/')[-1][:50]))
    check('Railway', railway)
    expected = os.environ.get('GITHUB_SHA')
    for attempt in range(18):
        deployed = page.request.get(site+'assets/revision.txt',headers={'Cache-Control':'no-cache'}).text().strip()
        if not expected or deployed == expected:
            break
        time.sleep(5)
    revision('Netlify',deployed)
    assert not expected or deployed == expected, 'Waiting for matching Netlify deployment'
    home = page.goto(site, wait_until='domcontentloaded')
    assert home.ok
    check('Language selection and persistence', language)
    check('Bilingual local solver', wiring)
    check('Chinese server answer', lambda: server_question('zh','为什么电阻可以限制电流？用一句话回答。','电阻.*电流|电流.*电阻'))
    check('English server answer', lambda: server_question('en','What does a capacitor store? Answer in one sentence.','energy|charge'))
    check('No model download', lambda: expect_no_downloads())
    browser.close()
    assert not failures, failures
