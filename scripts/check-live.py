"""Run against production with one Studio question and no deployment credentials."""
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
    print(f'::notice::Railway health HTTP {result.status}', flush=True)
    assert result.ok and result.json()['alive']
    revision('Railway', result.json().get('revision'))


def language():
    popup = page.locator('.tm-languages')
    expect(popup).to_be_visible()
    expect(page.locator('html')).to_have_attribute('data-locale', 'zh')
    print('::notice::Chinese default and first-visit popup passed', flush=True)
    popup.locator('[lang=en]').tap()
    expect(page.locator('html')).to_have_attribute('data-locale', 'en')
    page.goto(site, wait_until='domcontentloaded')
    expect(page.locator('.tm-picker select')).to_have_value('en')
    expect(popup).to_be_hidden()


def question(prompt, local=False):
    page.locator('.tm-compose textarea').fill(prompt)
    page.locator('#studio-local-ai' if local else '.tm-create').tap()
    reply = page.locator('#compose-tip.tm-reply')
    reply.wait_for(timeout=280000)
    text = reply.inner_text()
    print('::notice::Studio result ' + re.sub(r'[^\w 一-鿿.,，。Ω]', ' ', text[:180]), flush=True)
    return text


def wiring():
    page.goto(site+'?lang=zh', wait_until='domcontentloaded')
    answer = question('如何用与非门实现非门？请用中文说明两个输入端的接法。')
    assert '输入' in answer and 'NAND(A, A)' in answer
    assert '12 mA' in question('What current flows through 1 kΩ at 12 V?')


def multilingual():
    answer = question('为什么电阻可以限制电流？用一句话回答。', True)
    assert '本地 AI' in answer and '电阻' in answer and '电流' in answer
    answer = question('What does a capacitor store? Answer in one English sentence.')
    assert '本地 AI' in answer and re.search('energy|charge',answer,re.I)
    assert not cloud_calls


cloud_calls = []
def report(response):
    if response.url == site+'api/generate':
        cloud_calls.append(response.status)
    if '/api/language-worker.js' in response.url or response.status >= 400:
        print(f'::notice::Resource {response.url.split("?")[0].split("/")[-1][:60]} HTTP {response.status}', flush=True)


with sync_playwright() as driver:
    browser = driver.chromium.launch(channel='chrome')
    page = browser.new_page(viewport={'width': 390, 'height': 844}, locale='en-US',
                            is_mobile=True, has_touch=True)
    page.set_default_timeout(12000)
    page.on('response', report)
    page.on('pageerror', lambda err: print('::warning::Browser error '+str(err)[:100]))
    page.on('requestfailed', lambda req: print('::warning::Resource error '+req.url.split('?')[0].split('/')[-1][:50]))
    check('Railway', railway)
    home = page.goto(site, wait_until='domcontentloaded')
    print(f'::notice::Netlify homepage HTTP {home.status}', flush=True)
    revision('Netlify', page.request.get(site+'assets/revision.txt').text().strip())
    check('Language selection and persistence', language)
    check('Bilingual local solver', wiring)
    check('On-device Chinese and English model', multilingual)
    browser.close()
    assert not failures, failures
