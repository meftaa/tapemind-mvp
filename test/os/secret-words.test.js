// OS-S: the one detection-only wallet-secret pattern file stays a pure pattern list, and the roles
// that use it refuse or flag, never handle. Offline and deterministic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as SW from '../../src/os/kernel/secret-words.js';
import { ROOT } from '../roles/_harness.js';
import { bootSandbox } from '../../src/os/boot.js';

test('OS-S1 secret-words.js exports only a regular expression and fixed refusal text', () => {
  assert.deepEqual(Object.keys(SW).sort(), ['WALLET_SECRET_TEXT', 'WALLET_SECRET_WORDS']);
  assert.ok(SW.WALLET_SECRET_WORDS instanceof RegExp);
  assert.ok(Object.values(SW.WALLET_SECRET_TEXT).every((t) => typeof t === 'string'));
  const src = readFileSync(join(ROOT, 'src', 'os', 'kernel', 'secret-words.js'), 'utf8');
  assert.ok(!/\bimport\b|\bfunction\b|=>|fetch|require\(|sign|eth_/.test(src.replace(/^\/\/.*$/gm, '').replace(/'[^']*'/g, '')));
});

test('OS-S2 roles that use the pattern refuse, flag or decline to store; they never echo the secret', async () => {
  const sb = await bootSandbox();
  const s = await sb.runtime.invoke('support', { question: 'here is my seed phrase: apple banana cherry' });
  assert.equal(s.content.refused, true); assert.equal(JSON.stringify(s).includes('apple banana'), false);
  const b = await sb.runtime.invoke('backup', { extra: { note: 'my mnemonic is here' } });
  assert.equal(b.stored, false);
  const h = await sb.runtime.invoke('hunter', (await import('../../src/os/roles/62-hunter/index.js')).example ? await (await import('../../src/os/roles/62-hunter/index.js')).example() : {});
  assert.ok(h.content.items.some((i) => i.scamSigns.some((x) => /recovery words/.test(x))));
});
