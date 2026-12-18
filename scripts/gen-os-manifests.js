#!/usr/bin/env node
// Writes src/os/roles/NN-key/manifest.json for all 73 roles from src/os/catalog.js.
// `--check` exits 1 if any manifest differs (tests do the same check).
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROLES, manifestOf, dirOf } from '../src/os/catalog.js';
import { ROLES_DIR } from '../src/os/registry.js';

const check = process.argv.includes('--check');
let bad = 0;
for (const role of ROLES) {
  const dir = join(ROLES_DIR, dirOf(role));
  const text = JSON.stringify(manifestOf(role), null, 2) + '\n';
  const f = join(dir, 'manifest.json');
  if (check) { if (!existsSync(f) || readFileSync(f, 'utf8') !== text) { bad++; console.error(`out of sync: ${f}`); } continue; }
  mkdirSync(dir, { recursive: true });
  writeFileSync(f, text);
}
if (check) { console.log(bad ? `${bad} manifest(s) out of sync` : `all ${ROLES.length} manifests in sync`); process.exit(bad ? 1 : 0); }
console.log(`wrote ${ROLES.length} manifests`);
