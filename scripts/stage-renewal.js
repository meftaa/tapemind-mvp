#!/usr/bin/env node
// One-time, local preparation for the owner. Run from the target checkout root.
// Only two working files can change. Does not touch the Git index or network.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const oldHash = 'f704de2fd503ad7ccb61e980e23afc99fb45d02764ea4a0e665538f94f7a5001';
const newHash = 'f7a0275ad5106e997836a88cbd9eaf1a71f897282334b307ae6f29d5d65e540c';
const testHash = '48c7e55556ba4bb6a68727378ab93edb84d9ebcdaffc285a21cfa86f76bbd82f';
const documentDigest = '0x7cc831983fa0eae8b9b5492c5141df03ac3c57b246caf855577efd455fd1268a';
const active = 'allowlist/bsc-testnet-allowlist.json';
const pending = 'allowlist/pending/bsc-testnet-allowlist-seq2.signed.json';
const testFile = 'test/wallet/shipped-allowlist.test.js';
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');

export function checkTime(ms) {
  if (!(Number.isSafeInteger(ms) && ms >= Date.parse('2026-12-26T08:55:00Z') && ms < Date.parse('2026-12-27T09:07:00Z'))) {
    throw Error('Outside the sequence 2 publication window. Stop.');
  }
}

export function updatedPins(original) {
  if (hash(original) !== testHash) throw Error('Unexpected shipped allowlist test. Review the diff first.');
  return original.replace(oldHash, newHash)
    .replace('2026-12-21T00:00:00Z', '2026-12-28T00:00:00Z')
    .replace('2026-12-27T10:00:00Z', '2027-01-02T09:00:00Z');
}

function pinned(path, expected) {
  const info = lstatSync(path);
  if (!info.isFile() || info.nlink !== 1) throw Error('Expected an ordinary checkout file at ' + path);
  const value = readFileSync(path);
  if (hash(value) !== expected) throw Error('Unexpected file hash at ' + path);
  return value;
}

function validate(path) {
  const checked = JSON.parse(execFileSync(process.execPath, ['scripts/wallet-tools.js', 'check-allowlist', path], { encoding: 'utf8' }));
  const s = checked.summary;
  if (checked.status !== 'VALID' || s.sequence !== 2 || s.chainId !== 97 || s.recipients !== 1 || s.documentDigest !== documentDigest) {
    throw Error('Signed sequence 2 check failed.');
  }
  console.log(path, checked.status, 'chain', s.chainId, 'sequence', s.sequence, s.documentDigest);
}

function run(args) {
  if (args.length !== 1 || !['--prepare', '--check'].includes(args[0])) {
    throw Error('Run node scripts/stage-renewal.js --prepare or --check in the target checkout. See docs/TESTNET_OPS.md.');
  }
  checkTime(Date.now());
  const signed = pinned(pending, newHash);
  validate(pending);
  if (args[0] === '--prepare') {
    const prior = pinned(active, oldHash);
    const oldTest = pinned(testFile, testHash).toString('utf8');
    const newTest = updatedPins(oldTest);
    checkTime(Date.now());
    try {
      writeFileSync(testFile, newTest);
      writeFileSync(active, signed);
      pinned(active, newHash);
      pinned(testFile, hash(newTest));
      validate(active);
      checkTime(Date.now());
    } catch (error) {
      writeFileSync(active, prior);
      writeFileSync(testFile, oldTest);
      throw error;
    }
    console.log('Prepared two local files. Run npm test and review git diff before any owner action.');
  } else {
    pinned(active, newHash);
    validate(active);
    checkTime(Date.now());
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { run(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
