"""Opt-in post-release check with an empty throwaway identity. Never use an operator wallet."""
import os
import subprocess
from playwright.sync_api import sync_playwright, expect

origin='https://tapemind.xyz'

def exercise(page, signer):
    address=signer.stdout.readline().strip()
    assert len(address)==42
    calls=[]
    def wallet(request):
        method=request['method']
        calls.append(method)
        if method=='eth_requestAccounts':
            return [address]
        if method=='eth_chainId':
            return '0x1'
        assert method=='personal_sign' and len(calls)==3
        message,who=request['params']
        assert who==address and len(message)<2048
        lines=bytes.fromhex(message[2:]).decode().splitlines()
        assert len(lines)==11 and lines[3]=='Sign in to TapeMind. No transactions or payments.'
        signer.stdin.write(message+'\n')
        signer.stdin.flush()
        return signer.stdout.readline().strip()

    page.expose_function('qaProvider',wallet)
    page.add_init_script("""if(location.origin==='https://tapemind.xyz'){
      window.ethereum={request:window.qaProvider};
    }""")
    page.goto(origin+'/?lang=en',wait_until='domcontentloaded')
    assert page.url.startswith(origin+'/')
    page.click('.tm-account')
    page.locator('.ac-option').last.click()
    assert not calls
    with page.expect_response(origin+'/api/auth/verify') as response:
        page.click('.ac-list button')
    assert response.value.ok
    assert calls==['eth_requestAccounts','eth_chainId','personal_sign']
    name=page.locator('.ac-content input')
    expect(name).to_be_enabled(timeout=12000)
    expect(page.locator('.tm-account')).to_have_attribute('data-state','empty')
    expect(page.locator('.ac-sub')).to_contain_text(address[:8])
    print('::notice::Live SIWE login, authenticated profile and clean workspace verified',flush=True)
    # Exercise only the disposable account, then restore the empty values.
    def save_name(value):
        name.fill(value)
        with page.expect_response(origin+'/api/account/profile') as saved:
            page.click('.ac-guest')
        assert saved.value.ok
        assert page.request.get(origin+'/api/account/profile').json()['profile']['name']==value
    save_name('Login check')
    save_name('')
    page.click('.ac-close')
    page.evaluate("location.hash='builder'")
    page.click('#b-add')
    expect(page.locator('.tm-account')).to_have_attribute('data-state','saved',timeout=12000)
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('#b-name')).to_contain_text('5 NAND',timeout=12000)
    session=page.request.get(origin+'/api/auth/session').json()['user']
    assert session['address']==address
    workspace=page.request.get(origin+'/api/account/workspace').json()
    assert len(workspace['workspace']['draft']['design']['gates'])==5
    cleared=page.request.put(origin+'/api/account/workspace',headers={'Origin':origin,'X-TapeMind-User':session['id']},
        data={'revision':workspace['revision'],'workspace':{'draft':None,'projects':[]}})
    assert cleared.ok
    print('::notice::Live profile save, Builder autosave, restore and clearing verified',flush=True)
    page.evaluate("location.hash='home'")
    page.click('.tm-account')
    page.click('.ac-logout')
    expect(page.locator('.tm-account')).to_have_attribute('data-state','guest')
    assert page.request.get(origin+'/api/account/workspace').status==401
    print('::notice::Live logout and workspace protection verified',flush=True)

with sync_playwright() as driver:
    browser=driver.chromium.launch(channel='chrome')
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    page.set_default_timeout(15000)
    assert page.request.get(origin+'/assets/revision.txt').text().strip()==os.environ['GITHUB_SHA']
    with subprocess.Popen(['node','scripts/qa/test-signer.mjs',origin],stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True) as signer:
        try:
            exercise(page,signer)
        finally:
            signer.terminate()
            browser.close()
