import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--no-sandbox'])
 p=b.new_page()
 p.set_default_timeout(6000)
 p.on('pageerror',lambda e:print('ERROR',e))
 base='http://127.0.0.1:5173/src/web/'
 p.goto(base+'studio.html#studio')
 p.wait_for_selector('#b-template',state='attached')
 for n in [0,1]:
  p.click('#designs button >> nth='+str(n))
  p.click('#edit-design')
  p.wait_for_selector('#b-score')
  print(p.inner_text('#b-score'))
  assert '256/256' in p.inner_text('#b-score')
  assert p.locator('[data-k="168"]').get_attribute('aria-pressed')=='true'
  p.click('.tm-rail a[data-dest=studio]')
 p.click('.tm-bar button:last-child')
 p.click('.tm-rail a[data-dest=home]')
 p.screenshot(path='/tmp/dark.png')
 p.keyboard.press('Control+k')
 p.fill('.tm-dialog input','verifier')
 p.click('.tm-hits a[data-dest=tab-roles]')
 p.wait_for_selector('#roleInspector h3')
 print(p.inner_text('#roleInspector h3'))
 p.fill('#roleSearch','')
 assert p.locator('.role-row').count()==73
 p.select_option('#roleSort','name')
 p.click('#roleInspector button.primary')
 p.wait_for_selector('#roleRunOut pre')
 p.select_option('#roleStatus','ok')
 print(p.locator('.role-row').count())
 assert p.locator('.role-row').count()==1
 p.screenshot(path='/tmp/roles.png')
 p.set_viewport_size({'width':360,'height':800})
 p.click('.tm-dock button')
 p.click('.tm-hits [data-dest=studio]')
 p.wait_for_selector('#map button')
 assert p.locator('html').get_attribute('data-theme')=='dark'
 print('PASS')
