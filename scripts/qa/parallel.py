"""Run from repo root after the static build. Guest data and API failures are isolated."""
from pathlib import Path
import json
import shutil
import subprocess
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright, expect


def exercise(browser, base, lang, width):
    errors, calls = [], []
    page = browser.new_page(viewport=dict(width=width, height=900), is_mobile=width < 600,
                            has_touch=width < 600, reduced_motion='reduce')
    page.set_default_timeout(5500)
    page.on('pageerror', lambda error: errors.append(str(error)))

    def intercept(route):
        url = route.request.url
        if url == base + '/api/generate':
            calls.append(route.request.post_data_json)
            return route.fulfill(status=503, json={'error': 'offline'})
        return route.continue_() if url.startswith(base + '/') else route.abort()

    page.route('**/*', intercept)
    loc = page.locator
    page.goto(base + '/?lang=' + lang + '#parallel')
    page.wait_for_selector('#welcome', state='detached')
    expect(loc('#pr-rate')).to_have_text('50%')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    expect(loc('.pr-agent')).to_have_count(4)
    expect(loc('.pr-art img')).to_be_visible()
    expect(loc('.pr-art canvas')).not_to_be_visible()
    for index in (0, 2, 3, 1):
        agent = loc('.pr-agent').nth(index)
        agent.click()
        expect(agent).to_have_attribute('aria-pressed', 'true')
        expect(loc('#pr-insight b')).to_have_text(agent.locator('span').inner_text())
    page.click('#pr-edit')
    expect(loc('.pr-intro + #pr-setup')).to_be_visible()
    pins = loc('#pr-bank>div')
    pins.nth(1).locator('[data-bit="1"]').click()
    pins.nth(7).locator('[data-bit="1"]').click()
    expect(loc('#pr-width')).to_have_value('8')
    expect(loc('#pr-rate')).to_have_text('50%')
    expect(loc('#pr-diagrams .pv-node.pv-forced')).to_have_count(3)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    with page.expect_download() as multi:
        page.click('#pr-export')
    result = json.loads(Path(multi.value.path()).read_text())
    assert result['scenario']['values'] == [0, 1, None, None, None, None, None, 1]
    assert result['metrics']['distinctTestInputs'] == 32
    assert result['metrics']['releaseChanges'] == [128, 128, None, None, None, None, None, 128]
    page.click('[data-fill="1"]')
    expect(loc('#pr-bank [data-bit="1"][aria-pressed=true]')).to_have_count(8)
    page.click('[data-fill="free"]')
    expect(loc('#pr-rate')).to_have_text('0%')
    page.click('#pr-reset-width')
    expect(loc('#pr-width')).to_have_value('2')
    expect(loc('#pr-rate')).to_have_text('50%')
    page.select_option('#pr-mode', 'flip')
    expect(loc('#pr-count')).to_have_text('৪' if lang == 'bn' else '4')
    page.select_option('#pr-mode', 'pin')
    page.click('#pr-entry')
    loc('#pr-pins button').first.click()
    page.fill('#pr-repeat', '3')
    page.click('#pr-add-row')
    page.click('[data-entry=generate]')
    page.fill('#pr-amount', '5')
    page.select_option('#pr-pattern', 'extremes')
    page.click('#pr-add-batch')
    page.click('[data-entry=import]')
    page.set_input_files('#pr-file', dict(name='test.tsv', mimeType='text/tab-separated-values',
                                          buffer=b'A\tB\tCount\n1\t0\t2'))
    expect(loc('#pr-row-count')).to_contain_text('10 /')
    page.click('#pr-use')
    expect(loc('#pr-rate')).to_have_text('70%')
    page.select_option('#pr-data', 'all')
    expect(loc('#pr-rate')).to_have_text('50%')
    page.select_option('#pr-data', 'sample')
    expect(loc('#pr-rate')).to_have_text('70%')
    expect(loc('#pr-part option')).to_have_count(8)
    page.select_option('#pr-part', 'extend-8')
    expect(loc('#pr-part')).to_have_value('7')
    expect(loc('#pr-width')).to_have_value('8')
    expect(loc('#pr-data option').first).to_contain_text('256')
    expect(loc('#pr-sensitivity button')).to_have_count(8)
    expect(loc('#pr-checks')).to_contain_text('256/256')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('#pr-entry')
    expect(loc('#pr-pins button')).to_have_count(8)
    loc('#pr-pins button').last.click()
    page.click('#pr-add-row')
    page.click('#pr-use')
    expect(loc('#pr-rate')).to_have_text('100%')
    page.select_option('#pr-width', '3')
    expect(loc('#pr-part')).to_have_value('2')
    expect(loc('#pr-data option').first).to_contain_text('8')
    page.select_option('#pr-part','extend-8')
    expect(loc('#pr-rate')).to_have_text('100%')
    page.click('#pr-reset-width')
    expect(loc('#pr-extension')).to_be_hidden()
    expect(loc('#pr-rate')).to_have_text('70%')
    expect(loc('#pr-sensitivity button')).to_have_count(2)
    page.click('#pr-entry')
    page.fill('#pr-repeat', '10000')
    page.click('#pr-add-row')
    expect(loc('#pr-file-error')).not_to_be_empty()
    page.click('#pr-clear')
    page.click('#pr-undo')
    expect(loc('#pr-row-count')).to_contain_text('10 /')
    page.click('#pr-close')
    page.select_option('#pr-data', 'all')
    page.click('#pr-edit')
    expect(loc('#pr-edit')).to_have_attribute('aria-expanded', 'false')
    loc('#pr-quick button').first.click()
    expect(loc('.pr-a')).to_contain_text('G4')
    assert not calls
    page.check('#pr-online')
    with page.expect_response(lambda r: r.url == base + '/api/generate'):
        loc('#pr-quick button').nth(2).click()
    expect(loc('.pr-a').last).to_contain_text('4/4')
    assert len(calls) == 1 and 'signalsA' not in str(calls)
    page.select_option('#pr-mode', 'flip')
    expect(loc('#pr-rate')).to_have_text('100%')
    expect(loc('#pr-online')).not_to_be_checked()
    expect(loc('#pr-force')).to_be_hidden()
    page.select_option('#pr-mode', 'gate')
    page.select_option('#pr-part', '3')
    page.select_option('#pr-value', '1')
    expect(loc('#pr-rate')).to_have_text('50%')
    page.select_option('#pr-mode', 'pin')
    page.select_option('#pr-data', 'import')
    page.fill('#pr-paste', 'A,B\n0,2')
    page.click('#pr-use')
    expect(loc('#pr-file-error')).not_to_be_empty()
    page.fill('#pr-paste', 'A,B\n1,0\n1,0\n0,1')
    page.click('#pr-use')
    expect(loc('#pr-rate')).to_have_text('66.67%')
    page.check('#pr-filter')
    expect(loc('#pr-rows button')).to_have_count(2)
    page.select_option('#pr-speed', '4×')
    page.click('#pr-play')
    expect(loc('#pr-index')).not_to_have_text('1 / 3')
    page.click('#pr-next')
    with page.expect_download() as report:
        page.click('#pr-export')
    results = json.loads(Path(report.value.path()).read_text())
    assert [row['k'] for row in results['cases']] == [1, 1, 2]
    assert results['metrics']['changed'] == 2
    with page.expect_download() as csv:
        page.click('#pr-csv')
    assert len(Path(csv.value.path()).read_text().splitlines()) == 4
    page.select_option('#pr-data', 'all')
    with page.expect_file_chooser() as upload:
        page.select_option('#pr-mode', 'compare')
    upload.value.set_files(dict(name='nand.json', mimeType='application/json',
                                buffer=b'{"inputs":2,"gates":[[2,3]]}'))
    expect(loc('#pr-rate')).to_have_text('25%')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.evaluate("location.hash='projects'")
    page.fill('.tm-project-fields input', 'XOR v1')
    page.click('.tm-project-fields button.primary')
    page.evaluate("location.hash='builder'")
    page.select_option('#b-template', '3')
    page.click('#b-full')
    page.click('#b-review')
    expect(loc('#pr-data option').first).to_contain_text('256')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.evaluate("location.hash='projects'")
    loc('.tm-project-list button').nth(1).click()
    expect(loc('#pr-source option:checked')).to_contain_text('XOR v1')
    expect(loc('#pr-rate')).to_have_text('50%')
    page.reload()
    expect(loc('#pr-data option').first).to_contain_text('256')
    assert not errors, errors
    page.close()
    print(lang, width, 'passed', flush=True)


def saved_test(browser, base, signed_in):
    page = browser.new_page(reduced_motion='reduce', viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    page.set_default_timeout(8000)
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base + '/') else r.abort())
    page.on('dialog', lambda d: d.accept())
    if signed_in:
        result = page.request.get(base + '/api/auth/google', max_redirects=0)
        state = parse_qs(urlsplit(result.headers['location']).query)['state'][0]
        page.request.get(base + '/api/auth/callback?code=local-fixture&state=' + state, max_redirects=0)
    page.goto(base + '/?lang=en#parallel')
    loc = page.locator
    page.wait_for_selector('#welcome', state='detached')
    if signed_in:
        expect(loc('.tm-account')).to_have_attribute('data-state', 'empty')
        if loc('.ac-close').is_visible():
            page.click('.ac-close')
    page.click('#pr-edit')
    loc('#pr-bank>div').nth(7).locator('[data-bit="1"]').click()
    page.select_option('#pr-data', 'import')
    page.fill('#pr-paste', '00000000\n01010101\n01010101\n11111111')
    page.click('#pr-use')
    page.click('#pr-library')
    expect(loc('#pr-library-scope')).to_contain_text('account' if signed_in else 'browser')
    page.fill('#pr-library-name', 'XOR H=1')
    page.click('#pr-library-save')
    first = loc('#pr-library-list>div').first
    expect(first).to_contain_text('XOR H=1')
    page.reload()
    page.wait_for_selector('#welcome', state='detached')
    if signed_in:
        expect(loc('.tm-account')).to_have_attribute('data-state', 'empty')
    page.click('#pr-library')
    first.locator('button').first.click()
    expect(loc('#pr-width')).to_have_value('8')
    expect(loc('#pr-index')).to_have_text('1 / 4')
    expect(loc('#pr-bank>div').nth(7).locator('[data-bit="1"]')).to_have_attribute('aria-pressed', 'true')
    page.click('#pr-library')
    first.locator('button').last.click()
    expect(first).to_have_count(0)
    if signed_in:
        assert page.evaluate("localStorage.getItem('tm.parallel.guest.v1')") is None
    page.close()
    print('Saved tests passed', 'account' if signed_in else 'guest', flush=True)


with subprocess.Popen(['node', 'scripts/qa/account-fixture.mjs'], stdout=subprocess.PIPE, text=True) as fixture:
    try:
        origin = fixture.stdout.readline().strip()
        assert origin.startswith('http://127.0.0.1:')
        with sync_playwright() as pw:
            chromium = pw.chromium.launch(executable_path=shutil.which('chromium'))
            for signed_in in (False, True):
                saved_test(chromium, origin, signed_in)
            for locale, size in [('en', 1440), ('bn', 390), ('zh', 320)]:
                exercise(chromium, origin, locale, size)
    finally:
        fixture.terminate()
