// QA 2026-12-20: the TESTNET page must label the token as TMTEST (NOT BEM), and shared texts must not call it BEM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describeConnection } from '../../src/wallet/view.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('testnet page labels: TMTEST test token, never "Amount (BEM)" or "BEM recipient"', () => {
  const html = readFileSync(join(ROOT, 'src/web/wallet-testnet.html'), 'utf8');
  assert.match(html, /Amount \(TMTEST, test token - NOT BEM\)/);
  assert.doesNotMatch(html, /Amount \(BEM\)/);
  assert.doesNotMatch(html, /check a BEM recipient/);
  assert.doesNotMatch(html, /<title>[^<]*BEM recipient check<\/title>/);
});

test('network match text is token-neutral; a user disconnect shows its reason', () => {
  const s = describeConnection({ status: 'CONNECTED', walletLabel: 'W', recognised: true, account: '0x' + '11'.repeat(20), chainId: 97, network: { status: 'MATCH' }, reason: null });
  assert.ok(s.lines.some(([k, v]) => k === 'Network check' && v === 'Wallet network matches the configured token network.'));
  const d = describeConnection({ status: 'DISCONNECTED', walletLabel: 'W', recognised: true, reason: 'DISCONNECTED_BY_USER' });
  assert.equal(d.state + ' (' + d.reason + ')', 'Not connected (DISCONNECTED_BY_USER)');
  const ui = readFileSync(join(ROOT, 'src/wallet/ui.js'), 'utf8');
  assert.match(ui, /c\.disconnect\(\);\n  clearDownstream\(\);\n  renderConnection\(c\.snapshot\(\)\);/);
});

test('wallet pages: zh / en / bn switcher translates the fixed labels and keeps TMTEST, NOT BEM and the mode', async () => {
  const { WALLET_I18N } = await import('../../src/web/wallet-i18n.js');
  const { COMMON, BY_MODE, STORAGE_KEY, SUPPORTED } = WALLET_I18N;
  assert.equal(STORAGE_KEY, 'tapemind_lang'); // shared with the main site
  assert.deepEqual([...SUPPORTED], ['zh', 'en', 'bn']);
  for (const lang of ['zh', 'en', 'bn']) {
    for (const [k, v] of Object.entries(COMMON)) if (k !== 'langNote' && !(k === 'noticeBody' && lang === 'en')) assert.ok(v[lang], `${k}.${lang}`);
    for (const mode of ['testnet', 'mainnet']) {
      const M = BY_MODE[mode];
      for (const k of ['footSecond', 'title', 'sub', 'badge', 'noticeLead', 'noticeLeadBody', 'amount', 'foot']) assert.ok(M[k][lang], `${mode}.${k}.${lang}`);
      assert.equal(M.stats.length, 3);
    }
    assert.match(BY_MODE.testnet.amount[lang], /TMTEST/);
    assert.match(BY_MODE.testnet.amount[lang], /BEM/, 'the testnet amount label always says it is not BEM');
    assert.match(BY_MODE.testnet.badge[lang], /97/);
  }
  for (const f of ['src/web/wallet-testnet.html', 'src/web/wallet.html']) {
    const html = readFileSync(join(ROOT, f), 'utf8');
    assert.match(html, /<script type="module" src="\/src\/web\/wallet-i18n\.js"><\/script>/);
    for (const id of ['walletHint', 'nav-wallet-docs', 'langNote', 'pageTitle']) assert.match(html, new RegExp(`id="${id}"`), `${f} ${id}`);
    assert.match(html, /data-lang="zh"[\s\S]*data-lang="en"[\s\S]*data-lang="bn"/);
  }
  const src = readFileSync(join(ROOT, 'src/web/wallet-i18n.js'), 'utf8');
  assert.doesNotMatch(src, /import\s/, 'display-only module: imports nothing from the wallet');
  assert.doesNotMatch(src, /eth_|request\(|ethereum/, 'never touches a wallet provider');
});
