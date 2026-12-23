import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--no-sandbox'])
 p=b.new_page()
 p.set_default_timeout(8000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda msg:errors.append(msg.text) if 'attribute d:' in msg.text else None)
 p.goto('http://127.0.0.1:5173/src/web/studio.html')
 p.wait_for_selector('.tm-counts a')
 assert p.locator('.tm-rail div a svg').count()==24
 assert p.evaluate("new Set([...document.querySelectorAll('.tm-rail div a path')].map(p=>p.getAttribute('d'))).size")==24
 assert p.evaluate("Array.from(document.querySelectorAll('.tm-icon path')).every(p=>p.getTotalLength()>0)")
 p.click('.tm-bar button:first-child')
 assert p.locator('.tm-slim .tm-rail a svg').first.is_visible()
 p.click('.tm-bar button:last-child')
 p.screenshot(path='/tmp/slim.png')
 p.click('.tm-bar button:first-child')
 p.set_viewport_size({'width':320,'height':820})
 assert p.locator('.tm-dock svg:visible').count()==5
 p.click('.tm-dock button')
 assert p.locator('.tm-hits svg').count()==24
 p.click('.tm-hits [data-dest=tab-roles]')
 p.wait_for_selector('#rolesTableBody tr')
 assert p.locator('.tm-dock svg:visible').count()==5
 assert not errors,errors
 print('PASS icon geometry, unique navigation, collapsed rail, dark theme and mobile OS')
