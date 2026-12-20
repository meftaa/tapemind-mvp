#!/usr/bin/env node
// Offline helper commands for the owner's testnet checklist (docs/WALLET_TESTNET.md).
// No network, no wallet, no chain, no key. Never reads or accepts a private key.
//
//   node scripts/wallet-tools.js selector "<name(address)>"
//        4-byte selector for a registry view function (compare with the registry's verified source)
//   node scripts/wallet-tools.js codehash <file>
//        keccak256 of runtime bytecode saved as 0x-hex in <file> (obtained independently by the owner)
//   node scripts/wallet-tools.js allowlist-new <spec.json> <payload.json> <to-sign.bin>
//        builds the allowlist payload from the owner's spec (lowercase, sorted, unique recipients;
//        refuses mainnet chains and known BEM contracts) and writes the exact bytes to sign
//   node scripts/wallet-tools.js allowlist-assemble <payload.json> <signature.bin> <out.json> [--pubkey <public.pem>]
//        puts the owner's 64-byte Ed25519 signature into the allowlist document; with --pubkey it
//        also checks the signature against the owner's PUBLIC key (never a private key)
//   node scripts/wallet-tools.js allowlist-payload <payload.json> <out.bin>
//        writes the exact canonical bytes the owner signs with their own Ed25519 tool
//   node scripts/wallet-tools.js pubkey-hex <public-key.pem>
//        prints an Ed25519 PUBLIC key as 0x + 64 hex for verification.publicKeyHex (refuses private keys)
//   node scripts/wallet-tools.js sig-hex <signature.bin>
//        prints a 64-byte Ed25519 signature file as 0x + 128 hex for the document's signature.value
//   node scripts/wallet-tools.js check-allowlist <document.json> [--now <ISO time>]
//        checks a signed allowlist offline against the TESTNET config's signed-allowlist source
import { readFileSync, writeFileSync } from 'node:fs';
import { createPublicKey, verify } from 'node:crypto';
import { keccak256, selectorOf } from '../src/core/keccak.js';
import { canonicalJson, hexToBytes } from '../src/core/hex.js';
import { BEM_TESTNET_CONFIG } from '../src/wallet/testnet-config.js';
import { inspectAllowlistDocument } from '../src/wallet/verification.js';
import { buildAllowlistPayload, assembleAllowlistDocument } from '../src/wallet/allowlist-build.js';

const [cmd, a, b, ...rest] = process.argv.slice(2);
const fail = (msg) => { console.error(msg); process.exit(2); };
const readPublicKey = (file) => {
  const pem = readFileSync(file, 'utf8');
  if (/PRIVATE KEY/.test(pem)) fail('This file holds a private key. Give only the public key (for example: openssl pkey -in <key> -pubout -out public.pem). Keep the private key out of the project.');
  let key;
  try { key = createPublicKey(pem); } catch { fail('Not a readable public key PEM.'); }
  if (key.asymmetricKeyType !== 'ed25519') fail(`Key type is ${key.asymmetricKeyType}, not ed25519.`);
  return key;
};

if (cmd === 'selector') {
  if (!a || !/^[A-Za-z_][A-Za-z0-9_]*\(address\)$/.test(a)) fail('Give a function signature taking exactly one address, e.g. "name(address)".');
  console.log(selectorOf(a));
} else if (cmd === 'codehash') {
  if (!a) fail('Give a file holding the runtime bytecode as 0x-hex.');
  const hex = readFileSync(a, 'utf8').trim();
  if (!/^0x([0-9a-fA-F]{2})+$/.test(hex)) fail('The file must hold one 0x-prefixed hex string with an even number of digits.');
  console.log(keccak256(hexToBytes(hex)));
} else if (cmd === 'allowlist-new') {
  const out = rest[0];
  if (!a || !b || !out) fail('Give <spec.json> <payload.json> <to-sign.bin>.');
  let spec; try { spec = JSON.parse(readFileSync(a, 'utf8')); } catch { fail('The spec file is not JSON.'); }
  const r = buildAllowlistPayload(spec);
  for (const n of r.notes) console.log(`Note: ${n}`);
  if (!r.ok) fail(`Not built:\n- ${r.problems.join('\n- ')}`);
  writeFileSync(b, JSON.stringify(r.payload, null, 2) + '\n');
  writeFileSync(out, r.bytes);
  console.log(`Wrote ${b} (${r.payload.recipients.length} recipient(s), chain ${r.payload.chainId}, sequence ${r.payload.sequence}) and ${Buffer.byteLength(r.bytes)} bytes to sign in ${out}.`);
  console.log('Sign exactly those bytes with your own Ed25519 tool on your own machine. Never give TapeMind the private key.');
  console.log('The list proves only that you listed these exact addresses for this chain and token. It is not identity, KYC or a trust check.');
} else if (cmd === 'allowlist-assemble') {
  const out = rest[0];
  if (!a || !b || !out) fail('Give <payload.json> <signature.bin> <out.json> [--pubkey <public.pem>].');
  let payload; try { payload = JSON.parse(readFileSync(a, 'utf8')); } catch { fail('The payload file is not JSON.'); }
  const sig = new Uint8Array(readFileSync(b));
  const r = assembleAllowlistDocument(payload, sig);
  if (!r.ok) fail(`Not assembled:\n- ${r.problems.join('\n- ')}`);
  const i = rest.indexOf('--pubkey');
  if (i >= 0) {
    if (!rest[i + 1]) fail('Give the public key file after --pubkey.');
    const key = readPublicKey(rest[i + 1]);
    if (!verify(null, Buffer.from(canonicalJson(r.document.payload)), key, Buffer.from(sig))) fail('The signature does not verify with this public key. Nothing was written.');
    console.log('Signature checks out against the given public key.');
  }
  writeFileSync(out, JSON.stringify(r.document, null, 2) + '\n');
  console.log(`Wrote ${out}. Publish it at the https URL(s) you put in verification.documentUrls, then run check-allowlist on it.`);
} else if (cmd === 'allowlist-payload') {
  if (!a || !b) fail('Give <payload.json> and <out.bin>.');
  const payload = JSON.parse(readFileSync(a, 'utf8'));
  const bytes = canonicalJson(payload);
  writeFileSync(b, bytes);
  console.log(`Wrote ${Buffer.byteLength(bytes)} bytes of canonical JSON to ${b}. Sign exactly these bytes with your own Ed25519 tool; never give TapeMind the private key.`);
} else if (cmd === 'pubkey-hex') {
  if (!a) fail('Give a PEM file holding an Ed25519 PUBLIC key.');
  const key = readPublicKey(a);
  console.log('0x' + Buffer.from(key.export({ format: 'jwk' }).x, 'base64url').toString('hex'));
} else if (cmd === 'sig-hex') {
  if (!a) fail('Give the signature file written by your signing tool.');
  const sig = readFileSync(a);
  if (sig.length !== 64) fail(`An Ed25519 signature is 64 bytes; this file has ${sig.length}.`);
  console.log('0x' + sig.toString('hex'));
} else if (cmd === 'check-allowlist') {
  if (!a) fail('Give a signed allowlist document (JSON file).');
  const all = [b, ...rest];
  const i = all.indexOf('--now');
  const nowMs = i >= 0 ? Date.parse(all[i + 1]) : Date.now();
  if (!Number.isFinite(nowMs)) fail('--now must be an ISO time.');
  const r = await inspectAllowlistDocument({ docText: readFileSync(a, 'utf8'), config: BEM_TESTNET_CONFIG, nowMs });
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.status === 'VALID' ? 0 : 3);
} else {
  fail('Commands: selector, codehash, allowlist-new, allowlist-assemble, allowlist-payload, pubkey-hex, sig-hex, check-allowlist. See the header of scripts/wallet-tools.js.');
}
