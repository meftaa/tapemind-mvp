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
