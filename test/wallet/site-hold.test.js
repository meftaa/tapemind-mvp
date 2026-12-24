import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

for (const [hostname, mode] of [
  ['tapemind-demo.netlify.app', 'production'],
  ['tapemind-demo.netlify.app', 'testnet'],
  ['deploy-preview-42--tapemind-demo.netlify.app', 'testnet'],
  ['TAPEMIND-DEMO.NETLIFY.APP.', 'testnet'],
]) {
  test('no wallet discovery or actions while held on ' + hostname + ' (' + mode + ')', async () => {
    for (const host of [hostname, mode === 'production' ? 'tapemind.xyz' : 'www.tapemind.xyz']) {
      const page = mode === 'testnet' ? 'wallet-testnet.html' : 'wallet.html';
      const html = readFileSync(new URL('../../src/web/' + page, import.meta.url), 'utf8');
      const elements = new Map(Array.from(html.matchAll(/id="([^"]+)"/g), m => [m[1], {}]));
      const grid = {};
      const dataset = { walletMode: mode };
      const get = id => elements.get(id);
      assert.match(html, /class="grid-equal wallet-grid"/);
      const unexpected = () => assert.fail('wallet discovery or action binding during hold');
      for (const element of elements.values()) element.addEventListener = unexpected;
      globalThis.document = { body: {dataset}, getElementById: get,
        querySelector: selector => selector === '.wallet-grid' ? grid : null };
      globalThis.window = { location: {hostname:host, search:'?lang=en&walletHold=off'},
        get ethereum() { return unexpected(); }, addEventListener: unexpected, dispatchEvent: unexpected };
      try {
        await import('../../src/wallet/ui.js?' + mode + hostname + host);
        assert.equal(dataset.walletHold, 'review');
        assert.equal(grid.hidden, true);
        assert.equal(get('confirmCard').hidden, true);
        assert.match(get('cfgStatus').textContent, /Do not connect or sign/);
        for (const id of ['walletList','recipient','amount','btnConnect','btnDisconnect','btnCheck','btnPrepare','btnConfirm']) {
          assert.equal(get(id).disabled, true, id);
        }
      } finally {
        delete globalThis.document;
        delete globalThis.window;
      }
    }
  });
}
