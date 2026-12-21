// Offline consistency checks for saved, public BSC Testnet observations.
// There is no network access, wallet, or transaction construction in these tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { keccak256, selectorOf } from '../../src/core/keccak.js';
import { BEM_TESTNET_CONFIG as config } from '../../src/wallet/testnet-config.js';

const read = (path) => readFileSync(new URL('../../' + path, import.meta.url));
const snapshot = JSON.parse(read('docs/evidence/tmtest-chain97.json'));
const build = JSON.parse(read('docs/evidence/tmtest-build.json'));
const source = read('contracts/TapeMindTestToken.sol');
const recipient = '0x1452cb27fae929923fd8a2ed3496d15ab57b6b7e';
const sender = '0x9fd2044f102a433492b7a020de60d52bedbbe8b4';
const mint = '0x' + '0'.repeat(40);
const contract = config.token.contract;
const quantity = 100000000000000n;

function checkEvent(receipt, from, to, units) {
  assert.equal(receipt.status, '0x1');
  assert.equal(receipt.from, sender);
  assert.equal(receipt.logs.length, 1);
  const [event] = receipt.logs;
  assert.equal(event.address, contract);
  const indexed = (address) => '0x' + address.slice(2).padStart(64, '0');
  assert.deepEqual(event.topics, [keccak256('Transfer(address,address,uint256)'), indexed(from), indexed(to)]);
  assert.equal(BigInt(event.data), units);
}

test('TMTEST evidence: deployed runtime digest matches recorded Remix-unit compile and current Solidity source hash', () => {
  assert.equal(createHash('sha256').update(source).digest('hex'), build.sourceSha256);
  assert.equal(snapshot.runtimeSha256, '4bfcb384734c3d4273403d874c8de3110d2ec8954537a6d8098c5a5975ffb793');
  const match = build.results.find((b) => b.sourceUnit === 'contract-e76a99cefe.sol');
  assert.equal(match.runtimeSha256, snapshot.runtimeSha256);
  assert.equal(match.bytes, snapshot.runtimeBytes);
  assert.equal(match.bytes, 1402);
  assert.equal(build.results[0].prefixSha256, match.prefixSha256);
  assert.equal(build.settings.evmVersion, 'paris');
  assert.deepEqual(build.settings.optimizer, { enabled: true, runs: 200 });
});

test('TMTEST evidence: all four token reads pinned to chain 97 block 149814484', () => {
  assert.equal(Number(snapshot.chainId), 97);
  assert.equal(Number(snapshot.block.number), 149814484);
  assert.equal(snapshot.contract, contract);
  const result = (method) => {
    const entry = snapshot.reads.find((q) => q.params[0].data === selectorOf(method));
    assert.equal(entry.method, 'eth_call');
    assert.deepEqual(entry.params, [{ to: contract, data: selectorOf(method) }, snapshot.block.number]);
    return entry.result;
  };
  const string = (hex) => {
    const bytes = Buffer.from(hex.slice(2), 'hex');
    assert.equal(bytes.readBigUInt64BE(24), 32n);
    return bytes.subarray(64, 64 + Number(bytes.readBigUInt64BE(56))).toString('utf8');
  };
  assert.equal(string(result('name()')), 'TapeMind Test Token - NOT BEM');
  assert.equal(string(result('symbol()')), config.token.symbol);
  assert.equal(Number(result('decimals()')), config.token.decimals);
  assert.equal(BigInt(result('totalSupply()')), quantity);
});

test('TMTEST evidence: deployment mint and the pre-W14 one-unit receipt reconcile with the recorded transaction', () => {
  const { deploymentReceipt: d, testTransferReceipt: r, testTransfer: tx } = snapshot;
  assert.equal(d.transactionHash, '0xceeb906437838e98609bb38be93391ea9c4b2462d10217854a179e040b4eae1e');
  assert.equal(Number(d.blockNumber), 149549283);
  assert.equal(d.contractAddress, contract);
  checkEvent(d, mint, sender, quantity);
  assert.equal(r.transactionHash, '0x0beca8814909c63b5c832666221442158527fc44a53a69ef86514ec7f79cdf3f');
  assert.equal(Number(r.blockNumber), 149563128);
  assert.equal(tx.hash, r.transactionHash);
  assert.equal(tx.blockHash, r.blockHash);
  assert.equal(tx.blockNumber, r.blockNumber);
  assert.equal(tx.chainId, snapshot.chainId);
  assert.equal(tx.from, sender);
  assert.equal(tx.to, contract);
  assert.equal(r.to, contract);
  assert.equal(BigInt(tx.value), 0n);
  assert.equal(Number(tx.gas), 51725);
  assert.equal(Number(r.gasUsed), 51332);
  assert.equal(BigInt(r.effectiveGasPrice), 1000000000n);
  assert.equal(BigInt(r.gasUsed) * BigInt(r.effectiveGasPrice), 51332000000000n);
  checkEvent(r, sender, recipient, 1n);
});
