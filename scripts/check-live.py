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


def question():
    page.goto(site+'?lang=zh', wait_until='domcontentloaded')
    page.locator('.tm-compose textarea').fill('如何用与非门实现非门？请用中文说明两个输入端的接法。')
    with page.expect_response(lambda r: r.url == site+'api/generate' and r.ok, timeout=35000) as reply:
        page.locator('.tm-create').tap()
    data = reply.value.json()
    assert 'answer' in data
    answer = data['answer']
    expect(page.locator('#compose-tip.tm-reply')).to_contain_text(answer)
    assert '输入' in answer and any(s in answer for s in ['连接','相同','同一','一起','相连','并联','短接'])


def report(response):
    if response.url == site+'api/generate':
        provider = response.request.post_data_json.get('provider')
        if provider in ('groq','openrouter'):
            print(f'::notice::Netlify AI {provider} HTTP {response.status}', flush=True)
        if not response.ok:
            reason = response.json().get('error','')
            if re.fullmatch('[a-z]{1,24}', reason):
                print(f'::warning::AI service returned {reason}', flush=True)


with sync_playwright() as driver:
    browser = driver.chromium.launch(channel='chrome')
    page = browser.new_page(viewport={'width': 390, 'height': 844}, locale='en-US',
                            is_mobile=True, has_touch=True)
    page.set_default_timeout(12000)
    page.on('response', report)
    check('Railway', railway)
    home = page.goto(site, wait_until='domcontentloaded')
    print(f'::notice::Netlify homepage HTTP {home.status}', flush=True)
    revision('Netlify', page.request.get(site+'assets/revision.txt').text().strip())
    check('Language selection and persistence', language)
    check('Chinese AI explanation in Studio', question)
    browser.close()
    assert not failures, failures
