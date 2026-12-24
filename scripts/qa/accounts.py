"""Run from repo root after the static build. QA_PUBLIC_ASSETS=true loads deployed static files. All accounts are fixtures."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
import traceback, os, shutil, subprocess, sys

out=Path(sys.argv[1] if len(sys.argv)>1 else '.build-output')
out.mkdir(parents=True,exist_ok=True)
errors=[]
def intercept(route,code="fixture"):
    url=urlsplit(route.request.url)
    if url.hostname=='127.0.0.1':
        return route.continue_()
    if url.hostname=='accounts.google.com':
        params=parse_qs(url.query)
        assert params['scope']==['openid email profile']
        redirect=params['redirect_uri'][0]+'?code='+code+'&state='+params['state'][0]
        assert redirect.startswith(base+'/api/auth/callback?')
        return route.fulfill(status=302,headers={'location':redirect})
    if url.hostname=='example.invalid': errors.append('Unexpected photo request')
    route.abort()

def picture(p,key):
    p.mouse.move(0,0)
    p.wait_for_timeout(250)
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert p.evaluate('document.querySelector("dialog[open]").scrollWidth <= innerWidth')
    p.screenshot(path=out/(key+'.png'))

def exercise(browser,device,width,height,language='en',fresh=False):
    page=browser.new_page(reduced_motion='reduce',viewport={'width':width,'height':height},is_mobile=width<600,has_touch=width<600)
    page.set_default_timeout(15000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    if os.environ.get('QA_PUBLIC_ASSETS')=='true':
        page.context.add_cookies([dict(name='qaLocale',value=language,url=base)])
    page.route('**/*',lambda route:intercept(route))
    page.goto(base+'/?lang='+language,wait_until='domcontentloaded')
    page.wait_for_selector('#welcome',state='detached')
    expect(page.locator('html')).to_have_attribute('data-locale',language)
    trigger=page.locator('.tm-account')
    expect(trigger).to_be_visible()
    page.screenshot(path=out/(device+'-home.png'))
    trigger.click()
    picture(page,device+'-signin')
    page.click('.ac-guest')
    expect(page.locator('.tm-account-dialog')).not_to_be_visible()
    trigger.click()
    expect(page.locator('.ac-option')).to_have_count(1)
    expect(page.locator('#wallet,[data-dest="wallet"]')).to_have_count(0)
    page.locator('.ac-option').first.click()
    username='alex_12'+(language if os.environ.get('QA_PUBLIC_ASSETS')=='true' else '')
    name=page.locator('.ac-content input')
    expect(name).to_be_enabled(timeout=10000)
    page.wait_for_selector('#welcome',state='detached')
    if device=='desktop' or fresh:
        expect(name).to_have_value('')
        picture(page,device+'-optional')
        page.click('.ac-close')
        trigger.click()
        expect(name).to_be_enabled()
        name.fill('a-')
        page.click('.ac-save')
        expect(page.locator('.ac-hint')).to_contain_text('৩–২০' if language=='bn' else '3–20')
        name.fill('ADMIN')
        page.click('.ac-save')
        expect(page.locator('.ac-hint.ac-error')).to_contain_text({'en':'reserved','zh':'保留','bn':'সংরক্ষিত'}[language])
        name.fill(username.upper())
        page.click('.ac-save')
        expect(name).to_have_value(username)
        page.click('.ac-close')
        page.evaluate("location.hash='builder'")
        page.click('#b-add')
        expect(trigger).to_have_attribute('data-state','saved')
        print('Draft',page.inner_text('#b-name'))
        page.evaluate("location.hash='home'")
        trigger.click()
    else:
        expect(trigger).to_have_attribute('data-state','saved')
    expect(name).to_have_value(username)
    expect(page.locator('.ac-avatar')).to_have_text('AC')
    expect(page.locator('#account-title')).to_have_text('Alex Chen')
    expect(page.locator('.ac-sub')).to_have_text('alex@example.com')
    expect(page.locator('.ac-profile input')).to_have_count(1)
    expect(page.locator('.ac-profile textarea,.ac-wallet,.ac-profile img')).to_have_count(0)
    expect(name).to_have_js_property('readOnly',True)
    expect(page.locator('.ac-sync')).to_have_text({'en':'Projects saved','zh':'项目已保存','bn':'প্রকল্প সংরক্ষিত'}[language])
    picture(page,device+'-profile')
    page.click('.ac-close')
    page.evaluate("location.hash='builder'")
    expect(page.locator('#b-name')).to_contain_text('5 NAND')
    page.evaluate("location.hash='home'")
    trigger.click()
    page.click('.ac-logout')
    expect(trigger).to_have_attribute('data-state','guest')
    page.wait_for_selector('#welcome',state='detached')
    assert not errors,errors
    page.close()
    print(device,'passed')

def wallet_login(browser,mode):
    existing=mode=='conflict'
    reverse=mode=='wallet-first'
    page=browser.new_page(reduced_motion='reduce',viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    page.set_default_timeout(10000)
    # Use local source modules for the loopback-only wallet exercise.
    page.context.add_cookies([dict(name='qaSource',value='1',url=base)])
    def source(route):
        path=urlsplit(route.request.url).path
        if path=='/':
            return route.fulfill(path='src/web/studio.html')
        if path.startswith('/src/'):
            file=Path(path[1:]).resolve()
            assert file.is_relative_to(Path('src').resolve())
            return route.fulfill(path=file)
        return intercept(route,'second' if reverse else 'fixture')
    page.route('**/*',source)
    page.on('pageerror',lambda e:errors.append(str(e)))
    trigger=page.locator('.tm-account')
    name=page.locator('.ac-content input')

    def session():
        return page.request.get(base+'/api/auth/session').json()['user']

    def logout():
        page.click('.ac-logout')
        expect(trigger).to_have_attribute('data-state','guest')
        page.wait_for_selector('#welcome',state='detached')
        assert session() is None

    def via_google():
        trigger.click()
        page.locator('.ac-option').first.click()
        expect(name).to_have_value('alex_12')
        expect(trigger).to_have_attribute('data-state','saved')
        assert session()['email']=='alex@example.com'

    with subprocess.Popen(['node','scripts/qa/test-signer.mjs',base],stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True) as signer:
        address=signer.stdout.readline().strip()
        methods=[]
        statements=[]
        def wallet_request(request):
            method=request['method']
            methods.append(method)
            if method=='eth_requestAccounts':
                return [address]
            if method=='eth_chainId':
                return '0x38'
            assert method=='personal_sign'
            message,who=request['params']
            assert who.lower()==address.lower()
            statements.append(bytes.fromhex(message[2:]).decode().splitlines()[3])
            signer.stdin.write(message+'\n')
            signer.stdin.flush()
            return signer.stdout.readline().strip()

        def choose_wallet(link=False,conflict=False):
            methods.clear()
            statements.clear()
            if link:
                page.click('.ac-link-wallet')
            else:
                trigger.click()
                page.locator('.ac-option').last.click()
            wallet=page.locator('.ac-list button')
            expect(wallet).to_be_visible()
            assert not methods
            if existing and not link:
                picture(page,'mobile-wallet-choice')
            with page.expect_response(base+'/api/auth/verify') as response:
                wallet.click()
            assert response.value.status==(409 if conflict else 200)
            assert methods==['eth_requestAccounts','eth_chainId','personal_sign']
            assert statements==[('Link this wallet to my TapeMind account.' if link else
                                 'Sign in to TapeMind.')+' No transactions or payments.']
            if conflict:
                expect(page.locator('.ac-message')).to_contain_text('already')
            else:
                expect(name).to_be_enabled()
                page.wait_for_selector('#welcome',state='detached')
                assert session()['address']==address

        try:
            page.expose_function('testWalletRequest',wallet_request)
            page.add_init_script("""window.addEventListener('eip6963:requestProvider',()=>{
              window.dispatchEvent(new CustomEvent('eip6963:announceProvider',{detail:{
                info:{uuid:'e91c1bf1-504e-4da5-bfdb-11af87bae175',name:'Test wallet'},
                provider:{request:window.testWalletRequest}}}))
            })""")
            page.goto(base+'/?lang=en')
            page.wait_for_selector('#welcome',state='detached')
            if existing or reverse:
                choose_wallet()
                expect(name).to_have_value('')
                expect(page.locator('.ac-sub')).to_contain_text(address[:8])
                expect(trigger).to_have_attribute('data-state','empty')
                independent=session()
                page.click('.ac-link-google')
                if reverse:
                    expect(page.locator('.ac-sub')).to_contain_text('second@example.com')
                    expect(page.locator('.ac-address')).to_contain_text(address[:8])
                    assert session()['id']==independent['id']
                    logout()
                    trigger.click()
                    page.locator('.ac-option').first.click()
                    expect(page.locator('.ac-address')).to_contain_text(address[:8])
                    linked=session()
                    assert linked['id']==independent['id'] and linked['provider']=='google'
                    assert linked['address']==address and linked['email']=='second@example.com'
                    print('Wallet-to-Google linking and return via Google passed')
                    return
                # Independent accounts must never be silently merged in either direction.
                expect(page.locator('.ac-message')).to_contain_text('already')
                assert session()==independent
                logout()
            via_google()
            owner=session()
            choose_wallet(link=True,conflict=existing)
            if existing:
                assert session()==owner and owner['id']!=independent['id']
                print('Separate accounts and conflicting links passed')
            else:
                # Sign out and sign in through the newly linked wallet. Confirm the
                # original cloud profile and draft are restored under the same ID.
                assert session()['id']==owner['id']
                logout()
                choose_wallet()
                linked=session()
                assert linked['id']==owner['id'] and linked['email']==owner['email']
                assert linked['provider']=='wallet'
                expect(name).to_have_value('alex_12')
                expect(trigger).to_have_attribute('data-state','saved')
                expect(page.locator('.ac-sub')).to_contain_text(owner['email'])
                expect(page.locator('.ac-address')).to_contain_text(address[:8])
                picture(page,'mobile-profile-linked')
                page.click('.ac-close')
                page.evaluate("location.hash='builder'")
                expect(page.locator('#b-name')).to_contain_text('5 NAND')
                print('Google-to-wallet linking and cloud restore passed')
            assert not errors,errors
        finally:
            signer.terminate()
            page.close()

with subprocess.Popen(['node','scripts/qa/account-fixture.mjs'],stdout=subprocess.PIPE,text=True) as fixture:
    try:
        base=fixture.stdout.readline().strip()
        with sync_playwright() as driver:
            if os.environ.get('QA_PUBLIC_ASSETS')=='true':
                browser=driver.chromium.launch(channel='chrome')
                for lang in ('en','zh','bn'):
                    # Separate simulated Google subjects, sharing the same isolated store.
                    for phase in ('write','restore'):
                        try:
                            exercise(browser,lang+'-'+phase,390,844,lang,phase=='write')
                        except Exception as error:
                            lines=[str(frame.lineno) for frame in traceback.extract_tb(error.__traceback__) if frame.filename==__file__]
                            print(f"::error::Isolated {lang} {phase} {type(error).__name__} at accounts.py lines {','.join(lines)} with {len(errors)} browser errors",flush=True)
                            raise
                    print(f'::notice::{lang} deployed UI with isolated auth and storage passed username claim, draft save and fresh browser restore',flush=True)
                sys.exit(0)
            browser=driver.chromium.launch(executable_path=shutil.which('chromium'))
            exercise(browser,'desktop',1440,960)
            exercise(browser,'mobile',390,844)
            exercise(browser,'chinese',375,812,'zh')
            exercise(browser,'bangla',360,800,'bn')
            wallet_login(browser,'conflict')
            wallet_login(browser,'google-first')
            wallet_login(browser,'wallet-first')
            assert not errors,errors
    finally:
        fixture.terminate()
