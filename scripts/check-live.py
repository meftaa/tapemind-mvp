"""Check production with bilingual prompts. CHECK_21=true also tests the former daily cutoff."""
import os
from urllib.parse import parse_qs, urlsplit
import time
import re
from playwright.sync_api import sync_playwright, expect

site = 'https://tapemind.xyz/' if os.environ.get('CHECK_XYZ')=='true' else 'https://tapemind-demo.netlify.app/'
health = 'https://tapemind-generate-production.up.railway.app/health'
failures = []


def check(name, fn):
    try:
        fn()
        print(f'{name} passed', flush=True)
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
    print('::notice::Railway answer protocol available' if result.json().get('protocol')=='studio-answers-v2' else '::warning::Railway answer protocol unconfirmed')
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


def accounts():
    session = page.request.get(site+'api/auth/session')
    assert session.ok and session.json()['user'] is None
    state = session.json()
    print('::notice::Google OAuth configured '+str(state['googleConfigured'])+
          ', WalletConnect project configured '+str(bool(state['walletConnectProjectId'])), flush=True)
    for part in ('profile','workspace'):
        assert page.request.get(site+'api/account/'+part).status == 401
    page.locator('.tm-account').tap()
    expect(page.locator('.ac-option')).to_have_count(2)
    page.locator('.ac-option').last.tap()
    expect(page.locator('.ac-qr')).to_be_visible()
    if state['walletConnectProjectId']:
        page.locator('.ac-qr').tap()
        page.wait_for_function("document.querySelector('.ac-code')?.width===280",timeout=25000)
        print('::notice::WalletConnect QR rendered on live site',flush=True)
    page.locator('.ac-back').tap()
    page.locator('.ac-guest').tap()
    expect(page.locator('.tm-account-dialog')).to_be_hidden()
    print('::notice::Guest mode, sign-in dialog and anonymous data protections verified',flush=True)
    assert state['walletConnectProjectId'], 'Missing WalletConnect project ID'


def google_login():
    # Use a fresh guest context. Do not log OAuth URLs or enter any credentials.
    origin='https://tapemind.xyz'
    guest=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,locale='en-US')
    try:
        assert guest.request.get(origin+'/assets/revision.txt').text().strip()==expected
        guest.goto(origin+'/?lang=en',wait_until='domcontentloaded')
        guest.locator('.tm-account').tap(timeout=12000)
        with guest.expect_response(origin+'/api/auth/google',timeout=15000) as pending:
            guest.locator('.ac-option').first.tap()
        start=pending.value
        target=urlsplit(start.headers.get('location',''))
        params=parse_qs(target.query)
        assert start.status==303 and target.scheme=='https' and target.hostname=='accounts.google.com'
        assert params.get('redirect_uri')==[origin+'/api/auth/callback']
        assert params.get('code_challenge_method')==['S256'] and params.get('state')
        print('::notice::Live Google button, OAuth redirect, HTTPS callback address and PKCE verified',flush=True)
        guest.wait_for_url('https://accounts.google.com/**',wait_until='domcontentloaded',timeout=18000)
        guest.wait_for_function('''document.querySelector('input[type=email],#identifierId,[data-identifier]') ||
            /redirect_uri_mismatch|invalid_client|access blocked|invalid_request|deleted_client/i.test(document.body.innerText)''',timeout=18000)
        if not guest.locator('input[type=email],#identifierId,[data-identifier]').first.is_visible():
            for code in ('redirect_uri_mismatch','invalid_client','invalid_request','deleted_client','access blocked'):
                if code in guest.locator('body').inner_text().lower():
                    print('::error::Google OAuth error '+code,flush=True)
            raise AssertionError('Google sign-in form unavailable')
        assert urlsplit(guest.url).hostname=='accounts.google.com'
        print('::notice::Google displayed the sign-in form or account chooser for tapemind.xyz',flush=True)
    finally:
        guest.close()


def question(prompt):
    page.locator('.tm-compose textarea').fill(prompt)
    expect(page.locator('#studio-local-ai')).to_have_count(0)
    start=time.monotonic()
    page.locator('.tm-create').tap()
    reply=page.locator('#compose-tip.tm-reply')
    try:
        reply.wait_for(timeout=40000)
    except Exception:
        tip=page.locator('#compose-tip')
        print('::error::Reply state '+str(tip.get_attribute('class'))+' '+tip.inner_text()[:90]+' busy '+str(page.locator('.tm-create').is_disabled())+' hash '+page.evaluate('location.hash'),flush=True)
        raise
    visible=reply.inner_text()
    timings.append(round((time.monotonic()-start)*1000))
    return visible


def wiring():
    page.goto(site+'?lang=zh', wait_until='domcontentloaded')
    answer=question('如何用与非门实现非门？请用中文说明两个输入端的接法。')
    assert '输入' in answer and 'NAND(A, A)' in answer
    assert '12 mA' in question('What current flows through 1 kΩ at 12 V?')


api_calls=[]
def fast_questions():
    page.goto(site+'?lang=zh', wait_until='domcontentloaded')
    answer=question('为什么电阻可以限制电流？用一句话回答。')
    assert 'I=V/R' in answer and '电压一定' in answer
    page.goto(site+'?lang=en', wait_until='domcontentloaded')
    answer=question('What does a capacitor store? Answer in one sentence.')
    assert 'electric field' in answer and 'CV²/2' in answer
    assert '200 Ω' in question('How do I calculate the equivalent resistance of 300 Ω and 600 Ω in parallel?')
    assert '4 V' in question('分压器输入12伏，R1=2千欧，R2=1千欧，输出电压是多少？')
    assert not api_calls
    print('::notice::Bilingual concepts and calculations passed locally',flush=True)


replies=0
def server_question(lang,prompt,pattern=None):
    global replies
    if replies and os.environ.get('CHECK_21')=='true':
        time.sleep(6)  # Stay below the per-IP burst limit.
    page.goto(site+'?lang='+lang, wait_until='domcontentloaded')
    with page.expect_response(lambda r:r.url==site+'api/generate',timeout=40000) as pending:
        visible=question(prompt)
    response=pending.value
    if not response.ok: print(f'::error::Generate request {replies+1} HTTP {response.status}',flush=True)
    data=response.json()
    if not response.ok:
        error=data.get('error','unknown')
        if re.fullmatch('[a-z]+',error): print(f'::warning::Server stage {error}',flush=True)
    assert response.ok and data.get('provider')=='qwen'
    answer=data['answer']
    assert answer.strip() and answer in visible and not downloads
    assert 'withheld' not in answer and '已隐藏' not in answer
    if pattern:
        print('::notice::Reply '+re.sub(r'[^\w 一-鿿.,，。Ω]', ' ', answer[:180]),flush=True)
        assert re.search(pattern,answer,re.I)
    expect(page.locator('#compose-tip .tm-model-answer')).to_contain_text(answer)
    replies+=1
    return visible


def english_and_repeat():
    prompt='In a substation, what does a step-down transformer do to AC voltage? Answer in one sentence.'
    visible=server_question('en',prompt,r'lower|decreas|reduc|steps? down')
    assert not re.search(r'step[- ]up transformer',visible,re.I)
    before=len(api_calls)
    assert question(prompt)==visible and len(api_calls)==before


def studio_basics(lang):
    before=len(api_calls)
    page.goto(site+'?lang='+lang, wait_until='domcontentloaded')
    if lang=='en':
        rule=question('what is logic rule')
        assert re.search(r'\bAND\b',rule) and '1' in rule
        product=question('what is TapeMind')
        assert 'TapeMind' in product and re.search(r'circuit|NAND',product,re.I)
    else:
        assert '与门' in question('什么是逻辑规则？')
        product=question('什么是 TapeMind？')
        assert 'TapeMind' in product and '电路' in product
    assert len(api_calls)==before


def outage_answer(lang):
    endpoint=site+'api/generate'
    prompt='Why is my MOSFET overheating?' if lang=='en' else '我的 MOSFET 为什么会过热？'
    attempts=[]

    def unavailable(route):
        req=route.request
        attempts.append(req.method=='POST' and req.post_data_json.get('prompt')==prompt)
        route.fulfill(status=503,json={'error':'unavailable'})

    page.goto(site+'?lang='+lang, wait_until='domcontentloaded')
    page.route(endpoint,unavailable)
    try:
        answer=question(prompt)
        assert attempts and all(attempts)
        assert 'MOSFET' in answer and not re.search(r'unavailable|当前无法使用|暂不可用',answer,re.I)
        cause=r'current|loss|gate|voltage|cooling|resistance|heat[ -]?sink' if lang=='en' else r'电流|损耗|栅极|电压|散热|电阻'
        assert re.search(cause,answer,re.I)
    finally:
        page.unroute(endpoint,unavailable)


def extended_check():
    assert replies==1
    for unit in ('voltage','current','electrical resistance','capacitance','inductance',
                 'electric charge','power','energy','frequency','conductance'):
        server_question('en',f'What is the SI unit of {unit}? Give only the unit name.')
    for term in ('电压','电流','电阻','电容','电感','电荷','功率','能量','频率'):
        server_question('zh',f'{term}的国际单位是什么？只回答单位名称。')
    assert replies==20
    print('::notice::20 server replies displayed. Checking the next question.',flush=True)


timings=[]
downloads=[]
def expect_no_downloads():
    assert not downloads


def record(req):
    if req.url==site+'api/generate':
        api_calls.append(req.url)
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
    for attempt in range(36):
        deployed = page.request.get(site+'assets/revision.txt',headers={'Cache-Control':'no-cache'}).text().strip()
        if not expected or deployed == expected:
            break
        time.sleep(5)
    revision('Netlify',deployed)
    if expected and deployed==expected:
        print('::notice::Netlify deployment matches main',flush=True)
        for host in ['tapemind.xyz','www.tapemind.xyz']:
            try:
                response=page.request.get('https://'+host+'/assets/revision.txt',timeout=12000)
                assert response.ok and response.text().strip()==expected
                print('::notice::'+host+' HTTPS and deployment verified',flush=True)
                site='https://tapemind.xyz/'
            except Exception:
                print('::warning::'+host+' HTTPS or deployment unconfirmed',flush=True)
    assert not expected or deployed == expected, 'Waiting for matching Netlify deployment'
    home = page.goto(site, wait_until='domcontentloaded')
    assert home.ok
    if site=='https://tapemind-demo.netlify.app/' and page.url.startswith('https://tapemind.xyz/'):
        site='https://tapemind.xyz/'
    assert page.url.startswith(site)
    print('::notice::Testing '+site,flush=True)
    check('Language selection and persistence', language)
    check('Google sign-in handoff', google_login)
    check('Guest and WalletConnect readiness', accounts)
    check('Bilingual local solver', wiring)
    check('Fast bilingual answers', fast_questions)
    check('Chinese server answer', lambda: server_question('zh','电容器两块极板之间的能量存储在哪种场里？请用一句话回答。','电场'))
    extended=os.environ.get('CHECK_21')=='true'
    if extended:
        extended_check()
    check('English server answer', english_and_repeat)
    for lang in ('en','zh'):
        check(lang+' logic rule and TapeMind', lambda: studio_basics(lang))
        check(lang+' MOSFET fallback during HTTP 503', lambda: outage_answer(lang))
    if not failures:
        print('::notice::Logic rule and TapeMind answered without API calls in both languages. Both simulated 503 checks passed.',flush=True)
    check('No model download', lambda: expect_no_downloads())
    if extended:
        assert replies==21
        assert page.request.get(site+'assets/revision.txt',headers={'Cache-Control':'no-cache'}).text().strip()==deployed
        print('::notice::21 real Qwen responses displayed on the same Netlify release',flush=True)
    print('::notice::Generate tap to visible answer (ms) '+str(timings),flush=True)
    browser.close()
    assert not failures, failures
