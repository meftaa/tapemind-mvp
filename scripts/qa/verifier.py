"""Browser regression for the BSC preset. Uses fixtures and a stalled RPC route only."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'], args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':360, 'height':800})
    page.set_default_timeout(5000)
    errors, calls = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('https://**', lambda route: calls.append(route))
    page.goto('http://127.0.0.1:'+os.getenv('PORT','5173')+'/src/web/index.html?lang=en#tab-verify')
    page.wait_for_selector('#load3151')
    assert page.input_value('#processor') == '0xb1024b89886b9a34aa4ff5f31c411d708b20a14c'
    assert page.input_value('#circuitId') == '3151'
    assert 'POPCOUNT8' in page.input_value('#specText')
    for field,value in [('processor',''), ('processor','0x1234'), ('circuitId','0'), ('rpc','mock://fixture')]:
        page.fill('#'+field,value)
        page.click('#verifyBtn')
        assert page.locator('#'+field).get_attribute('aria-invalid') == 'true'
        assert page.is_visible('#targetIssue') and not page.is_visible('#result')
        page.click('#load3151')
    assert not calls
    page.select_option('#example','1')
    assert page.input_value('#circuitId') == '4707'
    page.select_option('#example','')
    assert page.input_value('#circuitId') == '4707'
    page.click('#load3151')
    page.click('#verifyBtn')
    page.wait_for_timeout(200)
    assert calls
    page.fill('#processor','0x')
    for request in calls:
        request.abort()
    page.wait_for_timeout(250)
    assert page.is_enabled('#verifyBtn') and not page.is_visible('#result')
    page.select_option('#network','mock')
    page.click('#verifyBtn')
    page.wait_for_selector('#useBaseline')
    page.click('#useBaseline')
    page.click('#wOnce')
    page.wait_for_selector('#watchResult')
    page.evaluate("location.hash='tab-ready'")
    page.wait_for_selector('#readiness table')
    assert 'Only mock' in page.inner_text('#readiness')
    page.click('#reviewTarget')
    page.click('#load3151')
    assert not page.is_visible('#result') and 'No baseline' in page.text_content('#baselineInfo')
    assert not errors,errors
    print('PASS preset, input validation, stale RPC cancellation, mock baseline isolation, readiness')
