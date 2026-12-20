import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEM_TRANSFER_CONFIG, evaluateConfig, configDigest, checkVerificationConfig } from '../../src/wallet/config.js';
import { registryConfig, allowlistConfig, testKey, withReview, MOCK_CHAIN } from './mocks.js';

test('shipped BEM config: no canonical value is invented and transfers are disabled', () => {
  const c = BEM_TRANSFER_CONFIG;
  assert.equal(c.token.chainId, null);
  assert.equal(c.token.contract, null);
  assert.equal(c.token.decimals, null);
  assert.equal(c.token.source, null);
  assert.equal(c.verification, null);
  assert.equal(c.transfers.enabled, false);
  assert.equal(c.ownerReview, null);
  assert.ok(Object.isFrozen(c) && Object.isFrozen(c.token) && Object.isFrozen(c.transfers));
  assert.throws(() => { 'use strict'; c.transfers.enabled = true; });
  const e = evaluateConfig();
  assert.equal(e.status, 'PRODUCTION_DISABLED_IN_CODE');
  assert.equal(e.mode, 'production');
  assert.equal(e.transfersEnabled, false);
  assert.equal(e.verificationReady, false);
  assert.deepEqual([...e.missing], ['token.chainId', 'token.contract (lowercase 0x address)', 'token.decimals (0..36)', 'token.source (primary source for the token values)', 'verification']);
});

test('config: enabled only when every value is present, the flag is on and the owner review matches these exact values', () => {
  const ok = registryConfig();
  assert.equal(evaluateConfig(ok).status, 'ENABLED_FOR_USER_CONFIRMED_TESTNET_TRANSFERS');
  assert.equal(evaluateConfig(allowlistConfig(testKey())).transfersEnabled, true);
  // an edit after review
  const edited = { ...ok, token: { ...ok.token, decimals: 6 } };
  assert.equal(evaluateConfig(edited).status, 'NOT_REVIEWED');
  // flag off
  assert.equal(evaluateConfig(withReview({ ...ok, transfers: { enabled: false } })).status, 'DISABLED_BY_CONFIG');
  // flag must be exactly true
  assert.equal(evaluateConfig(withReview({ ...ok, transfers: { enabled: 'yes' } })).transfersEnabled, false);
  // review without matching digest
  assert.equal(evaluateConfig({ ...ok, ownerReview: { ...ok.ownerReview, configDigest: '0x' + '0'.repeat(64) } }).status, 'NOT_REVIEWED');
  // flag on, values missing
  assert.equal(evaluateConfig(withReview({ ...BEM_TRANSFER_CONFIG, mode: 'testnet', transfers: { enabled: true } })).status, 'MISSING_OWNER_VALUES');
  assert.notEqual(configDigest(ok), configDigest(edited));
  assert.equal(evaluateConfig({ ...ok, format: 'other' }).status, 'INVALID');
});

test('config: verification source problems are reported, not guessed around', () => {
  const ok = registryConfig().verification;
  const bad = (patch) => checkVerificationConfig({ ...ok, ...patch });
  assert.equal(bad({}).ok, true);
  assert.match(bad({ selector: '0x12345678' }).problems.join(), /does not match functionSignature/);
  assert.match(bad({ functionSignature: 'isOk(address,uint256)' }).problems.join(), /exactly one address/);
  assert.match(bad({ returns: 'uint256' }).problems.join(), /bool/);
  assert.match(bad({ rpcUrls: ['http://rpc.example'] }).problems.join(), /https/);
  assert.match(bad({ minAgreeingReaders: 2 }).problems.join(), /needs 2 agreeing/);
  assert.ok(bad({ registryCodeHash: null }).missing.some((m) => /registryCodeHash/.test(m)));
  assert.ok(bad({ source: '' }).missing.some((m) => /verification.source/.test(m)));
  assert.match(checkVerificationConfig({ kind: 'trust-me' }).problems.join(), /kind must be/);
  const mixed = registryConfig({ verification: { chainId: MOCK_CHAIN + 1 } });
  assert.match(evaluateConfig(mixed).problems.join(), /differs from token.chainId/);
  assert.equal(evaluateConfig(mixed).transfersEnabled, false);
  const al = allowlistConfig(testKey(), { verification: { tokenContract: '0x5555555555555555555555555555555555555555' } });
  assert.match(evaluateConfig(al).problems.join(), /tokenContract differs/);
});
