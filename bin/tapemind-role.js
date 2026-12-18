#!/usr/bin/env node
// Worker boundary for ONE role unit: runs a single role in its own Node.js process, sandbox only.
//   node bin/tapemind-role.js <role> [--example] [--input file.json] [--human "Operator Name"] [--clock ISO]
// Reads a JSON input from --input, or from stdin when neither --input nor --example is given.
// Writes one JSON result to stdout: { role, unitId, ok, output | error, evidence, liveActions }.
// Only the role itself and the roles on its invoke allow-list (transitively) are loaded into the process.
// No network, wallet, signing, transaction, tape-out, deployment or publication is possible here.
import { readFileSync } from 'node:fs';
import { bootSandbox } from '../src/os/boot.js';
import { findRole } from '../src/os/registry.js';
import { ROLES, manifestOf } from '../src/os/catalog.js';

export function closureOf(key) {
  const seen = new Set();
  const walk = (k) => {
    if (seen.has(k)) return;
    seen.add(k);
    const r = ROLES.find((x) => x.key === k);
    for (const t of manifestOf(r).invokes ?? []) walk(t);
  };
  walk(key);
  return [...seen];
}

function arg(argv, name) { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; }

async function readStdin() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  const s = Buffer.concat(chunks).toString('utf8').trim();
  return s ? JSON.parse(s) : {};
}

async function main(argv) {
  const ref = argv[0];
  const role = ref && !ref.startsWith('--') ? findRole(ref) : null;
  if (!role) {
    process.stdout.write(JSON.stringify({ ok: false, error: { code: 'UNKNOWN_ROLE', message: `usage: tapemind-role <role> [--example] [--input file] [--human NAME]; unknown role '${ref ?? ''}'` } }) + '\n');
    return 2;
  }
  const m = manifestOf(role);
  const sb = await bootSandbox({ only: closureOf(role.key), clockStart: arg(argv, '--clock') });
  const entry = sb.registry.get(role.key);
  let input;
  if (argv.includes('--example')) input = await entry.module.example();
  else if (arg(argv, '--input')) input = JSON.parse(readFileSync(arg(argv, '--input'), 'utf8'));
  else input = await readStdin();
  const human = arg(argv, '--human');
  const result = { role: role.key, unitId: m.unitId, process: { pid: process.pid, node: process.version }, environment: 'sandbox', liveActions: 'DISABLED' };
  let code = 0;
  try {
    result.output = await sb.runtime.invoke(role.key, input, human ? { human: { by: human } } : {});
    result.ok = true;
  } catch (e) {
    result.ok = false;
    result.error = { code: e.code ?? 'ERROR', message: String(e.message) };
    code = 1;
  }
  const chain = sb.evidence.verify();
  result.evidence = { entries: sb.evidence.length, head: sb.evidence.head(), chainOk: chain.ok, events: sb.evidence.entries().map((e) => e.event) };
  result.counters = sb.runtime.status().counters;
  process.stdout.write(JSON.stringify(result) + '\n');
  return code;
}

main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => {
  process.stdout.write(JSON.stringify({ ok: false, error: { code: e.code ?? 'ERROR', message: String(e.message) } }) + '\n');
  process.exitCode = 2;
});
