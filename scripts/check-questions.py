"""Exercise the deployed Generate UI with and without its inference endpoint."""
import html
import json
import os
import re
import time
from collections import Counter
from pathlib import Path
from playwright.sync_api import sync_playwright

site = 'https://tapemind.xyz/' if os.environ.get('CHECK_XYZ')=='true' else 'https://tapemind-demo.netlify.app/'
endpoint = site+'api/generate'
groups = ['digital','analog','product','applied']
cases = [(group,*case) for group in groups for case in
         json.loads(Path(f'scripts/questions-{group}.json').read_text())]
assert len(cases)==len({q.casefold().strip() for _,_,q,_ in cases})==100
assert Counter(lang for _,lang,_,_ in cases)=={'zh':50,'en':50}
for _,lang,q,patterns in cases:
    assert patterns and all(pattern and re.compile(pattern,re.I) for pattern in patterns)

results=[]
downloads=[]
revision=os.environ['GITHUB_SHA']


def run(browser,lang,outage):
    # A fresh page prevents the in-memory reply cache from masking an outage.
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    page.set_default_timeout(10000)
    calls=[]
    errors=[]
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    def observe(req):
        if req.url==endpoint:
            calls.append(req)
        if re.search(r'\.gguf|\.onnx|language-worker\.js|huggingface\.co|/ml/',req.url):
            downloads.append(req.url)
    page.on('request',observe)
    if outage:
        page.route(endpoint,lambda route:route.fulfill(status=503,json={'error':'unavailable'}))
    def open_studio():
        page.goto(site+'?lang='+lang,wait_until='domcontentloaded')
        page.locator('.tm-compose textarea').wait_for()
        assert page.locator('html').get_attribute('data-locale')==lang
    open_studio()
    for group,language,q,patterns in cases:
        if language!=lang:
            continue
        before=len(calls)
        reply=''
        issues=[]
        source="local"
        start=time.monotonic()
        try:
            field=page.locator('.tm-compose textarea')
            field.fill(q)
            page.locator('#compose-tip.tm-reply').wait_for(state='detached')
            page.locator('.tm-create').tap()
            tip=page.locator('#compose-tip.tm-reply')
            tip.wait_for(timeout=6000 if outage else 40000)
            reply=tip.inner_text()
            model=tip.locator('.tm-model-answer')
            # A correct reference paragraph cannot excuse a wrong model answer.
            answer=model.inner_text().partition('\n')[2] if model.count() else reply
            issues=[p for p in patterns if not re.search(p,answer,re.I)]
            if not re.search('[一-鿿]' if lang=='zh' else '[a-zA-Z]{2}',answer):
                issues.append('language')
            if re.search('withheld|已隐藏|unavailable|当前无法使用|Thinking…|思考中…',reply,re.I):
                issues.append('no usable answer')
            if model.count():
                source="model"
            elif len(calls)>before:
                source="guide"
            if outage and model.count():
                issues.append('unexpected model')
        except Exception as exc:
            issues.append(type(exc).__name__)
            open_studio()
        issues.extend(errors)
        errors.clear()
        results.append(dict(group=group,lang=lang,question=q,reply=reply,issues=issues,
                            outage=outage,source=source,requests=len(calls)-before,ms=round((time.monotonic()-start)*1000)))
    page.close()


with sync_playwright() as driver:
    browser=driver.chromium.launch(channel='chrome')
    client=driver.request.new_context()
    def current():
        return client.get(site+'assets/revision.txt',headers={'Cache-Control':'no-cache'}).text().strip()
    for attempt in range(30):
        if current()==revision:
            break
        time.sleep(5)
    assert current()==revision, 'Netlify deployment pending'
    if client.get(site).url.startswith('https://tapemind.xyz/'):
        site='https://tapemind.xyz/'
        endpoint=site+'api/generate'
        assert current()==revision
    for outage in (True,False):
        for lang in ('en','zh'):
            run(browser,lang,outage)
    browser.close()
    assert current()==revision, 'Release changed during tests'

with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as report:
    print('## TapeMind mobile Generate ·',revision[:8],file=report)
    for outage in (True,False):
        rows=[r for r in results if r['outage']==outage]
        fails=[i+1 for i,r in enumerate(rows) if r['issues']]
        assert len(rows)==100
        mode='Simulated HTTP 503' if outage else 'Normal'
        line=f"{mode} · {100-len(fails)}/100 passed · {sum(r['requests'] for r in rows)} API calls · {sum(r['source']=='model' for r in rows)} model replies · failed IDs {fails}"
        print('::notice::'+line)
        print('### '+line,file=report)
        print('| ID | Question | Visible reply | Source | Result |\n|---|---|---|---|---|',file=report)
        def clean(text):
            return html.escape(text).replace('|','&#124;').replace('\n','<br>')
        for i,row in enumerate(rows,1):
            print(f"|{i}|{clean(row['question'])}|{clean(row['reply'])}|{row['source']}|{clean(str(row['issues'])) if row['issues'] else 'Pass'}|",file=report)
            if row['issues']:
                print(f"::error::Case {i} {row['question']} {row['issues']} {row['reply'][:240]}".replace('\n',' '))
assert not downloads
assert all(not row['issues'] for row in results)
for lang in ('en','zh'):
    assert any(r['lang']==lang and r['requests'] and r['outage'] and r['source']=='guide' for r in results)
