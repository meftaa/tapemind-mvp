"""Run manually against production. Uses one Studio prompt and no credentials."""
from playwright.sync_api import sync_playwright, expect

site = 'https://tapemind-demo.netlify.app/'
with sync_playwright() as driver:
    browser = driver.chromium.launch(channel='chrome')
    page = browser.new_page(viewport={'width': 390, 'height': 844}, locale='en-US',
                            is_mobile=True, has_touch=True)
    page.set_default_timeout(12000)
    assert page.goto(site).ok
    popup = page.locator('.tm-languages')
    expect(popup).to_be_visible()
    expect(page.locator('html')).to_have_attribute('data-locale', 'zh')
    popup.locator('[lang=en]').tap()
    expect(page.locator('html')).to_have_attribute('data-locale', 'en')
    page.goto(site)
    expect(page.locator('.tm-picker select')).to_have_value('en')
    expect(popup).to_be_hidden()
    page.locator('.tm-picker select').select_option('zh')
    expect(page.locator('html')).to_have_attribute('data-locale', 'zh')
    print('Chinese default, popup and saved English selection passed', flush=True)
    page.locator('.tm-compose textarea').fill('如何用与非门实现非门？请用中文说明两个输入端的接法。')
    with page.expect_response(lambda r: r.url == site+'api/generate' and r.ok, timeout=35000) as reply:
        page.locator('.tm-create').tap()
    answer = reply.value.json()['answer']
    expect(page.locator('#compose-tip.tm-reply')).to_contain_text(answer)
    assert '输入' in answer and any(s in answer for s in ['连接','相同','同一','一起','相连','并联','短接'])
    print('Chinese AI response received and displayed', flush=True)
    browser.close()
