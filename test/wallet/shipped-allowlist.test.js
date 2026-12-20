// The owner-signed BSC Testnet allowlist shipped in allowlist/ (also hosted at verification.documentUrls[0]):
// it verifies against the shipped testnet config, lists only wallet B, and never turns transfers on by itself.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateConfig } from '../../src/wallet/config.js';
import { BEM_TESTNET_CONFIG } from '../../src/wallet/testnet-config.js';
import { inspectAllowlistDocument, verifyRecipient } from '../../src/wallet/verification.js';
import { forbidNetwork } from './mocks.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DOC = readFileSync(join(ROOT, 'allowlist', 'bsc-testnet-allowlist.json'), 'utf8');
const B = '0x1452cb27fae929923fd8a2ed3496d15ab57b6b7e';
const C = '0x' + '11'.repeat(20);
const INSIDE = Date.parse('2026-12-21T00:00:00Z');
let restore;
before(() => { restore = forbidNetwork(); });
after(() => restore());

test('shipped allowlist: exact file, VALID for the shipped config inside its window, STALE after it', async () => {
  assert.equal(createHash('sha256').update(DOC).digest('hex'), 'f704de2fd503ad7ccb61e980e23afc99fb45d02764ea4a0e665538f94f7a5001');
  const ok = await inspectAllowlistDocument({ docText: DOC, config: BEM_TESTNET_CONFIG, nowMs: INSIDE });
  assert.equal(ok.status, 'VALID', JSON.stringify(ok.reasons));
  assert.equal(ok.summary.chainId, 97); assert.equal(ok.summary.recipients, 1);
  assert.equal(ok.summary.tokenContract, BEM_TESTNET_CONFIG.token.contract);
  const late = await inspectAllowlistDocument({ docText: DOC, config: BEM_TESTNET_CONFIG, nowMs: Date.parse('2026-12-27T10:00:00Z') });
  assert.notEqual(late.status, 'VALID');
  const tampered = DOC.replace(B, C);
  assert.equal((await inspectAllowlistDocument({ docText: tampered, config: BEM_TESTNET_CONFIG, nowMs: INSIDE })).status, 'UNTRUSTED');
});

test('shipped allowlist: wallet B is VERIFIED on chain 97 only; an unlisted address is not; enabled transfers still need a VERIFIED recipient', async () => {
  const deps = { now: () => INSIDE, fetchDocument: async () => DOC };
  const b = await verifyRecipient({ config: BEM_TESTNET_CONFIG, chainId: 97, recipient: B, deps });
  assert.equal(b.status, 'VERIFIED', JSON.stringify(b));
  const c = await verifyRecipient({ config: BEM_TESTNET_CONFIG, chainId: 97, recipient: C, deps });
  assert.notEqual(c.status, 'VERIFIED'); assert.equal(c.eligible, false);
  const wrongChain = await verifyRecipient({ config: BEM_TESTNET_CONFIG, chainId: 56, recipient: B, deps });
  assert.notEqual(wrongChain.status, 'VERIFIED'); assert.equal(wrongChain.eligible, false);
  const e = evaluateConfig(BEM_TESTNET_CONFIG);
  assert.equal(e.transfersEnabled, true); assert.equal(e.status, 'ENABLED_FOR_USER_CONFIRMED_TESTNET_TRANSFERS');
});
