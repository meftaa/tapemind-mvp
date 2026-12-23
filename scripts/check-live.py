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


def question(prompt, local=False):
    page.locator('.tm-compose textarea').fill(prompt)
    page.locator('#studio-local-ai' if local else '.tm-create').tap()
    reply = page.locator('#compose-tip.tm-reply')
    reply.wait_for(timeout=280000)
    model = reply.locator('.tm-model-answer')
    text = model.inner_text() if model.count() else reply.inner_text()
    if local or '本地 AI' in text: print(('::warning::Withheld ' if '已隐藏' in text or 'withheld' in text else '::notice::Studio result ') + re.sub(r'[^\w 一-鿿.,，。Ω]', ' ', text[:180]), flush=True)
    return text


def wiring():
    page.goto(site+'?lang=zh', wait_until='domcontentloaded')
    answer = question('如何用与非门实现非门？请用中文说明两个输入端的接法。')
    assert '输入' in answer and 'NAND(A, A)' in answer
    assert '12 mA' in question('What current flows through 1 kΩ at 12 V?')


def multilingual():
    answer = question('为什么电阻可以限制电流？用一句话回答。', True)
    expect(page.locator('#compose-tip')).to_contain_text('I=V/R')
    assert '电流与电阻的乘积' not in answer
    assert '本地 AI' in answer and '电阻' in answer and '电流' in answer
    assert '关闭本地 AI' in page.locator('#studio-local-ai').inner_text()
    answer = question('What does a capacitor store? Answer in one English sentence.')
    assert '本地 AI' in answer and re.search('energy|charge',answer,re.I)
    assert not cloud_calls
    answer = question('什么是直流电？')
    expect(page.locator('#compose-tip')).to_contain_text('方向不随时间改变')
    assert not re.search('没有电压|无方向性|改变大小和方向', answer)
    assert '已隐藏' in answer or ('直流' in answer and '电流' in answer)
    answer = question('请用中文简述移位寄存器的用途。')
    assert '移位' in answer and re.search('数据|时钟|转换|传输|延时|存储|触发器', answer)
    assert '通常是模拟信号源' not in answer
    expect(page.locator('#compose-tip')).to_contain_text('串并转换')
    answer = question('Why can propagation delays cause glitches in logic circuits?')
    expect(page.locator('#compose-tip')).to_contain_text('Unequal propagation delays')
    assert 'withheld' in answer or re.search('delay|timing|arrival',answer,re.I)
    answer = question('What is an electrical transformer used for?')
    assert re.search('voltage|power|energy|current',answer,re.I) and not cloud_calls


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
    check('On-device Chinese and English model', multilingual)
    browser.close()
    assert not failures, failures
