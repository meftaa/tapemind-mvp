import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--no-sandbox'])
 p=b.new_page()
 p.set_default_timeout(4000)
 p.on('pageerror',lambda e:print('ERROR',e))
 base='http://127.0.0.1:5173/src/web/'
 for w in [1440,320,390,768,1024,1920,360]:
  p.set_viewport_size({'width':w,'height':850})
  p.goto(base+'studio.html?lang='+('zh' if w==390 else 'bn' if w==768 else 'en'))
  p.wait_for_selector('.tm-counts a')
  p.screenshot(path='/tmp/home%d.png'%w)
  for page in ['studio','index']:
   if page=='index':p.goto(base+'index.html?lang=en#tab-roles');p.wait_for_selector('#rolesTableBody tr')
   keys=p.locator('.tm-rail div a').evaluate_all('(as)=>as.map(a=>a.dataset.dest)')
   for k in keys:
    if k.startswith('tab-')!=(page=='index'): continue
    p.evaluate('k=>{location.hash=k}',k)
    p.wait_for_timeout(75)
    sel='#'+k.replace('tab-','panel-')
    assert p.locator(sel).is_visible(),(w,k)
    overflow=p.evaluate('document.documentElement.scrollWidth-innerWidth')
    assert overflow<=0,(w,k,overflow)
   if page=='studio':
    p.evaluate("location.hash='studio'")
    p.click('#save')
    p.evaluate("location.hash='home'")
    p.click('.tm-case')
    p.wait_for_selector('#map button')
    p.keyboard.press('Control+k');p.fill('.tm-dialog input','verifier');p.wait_for_selector('.tm-hits a[data-dest="tab-roles"]')
   else:assert p.locator('#rolesTableBody tr').count()==73
  print('checked',w)
