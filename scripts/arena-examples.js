#!/usr/bin/env node
// Regenerates the LOCAL ONLY Arena examples in examples/arena/: the two built-in candidate files
// (one per construction of the local compiler) and the Arena report comparing them.
// No network: everything is computed locally and deterministically (no timestamps).
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { builtinArenaCandidates } from '../src/arena/arena.js';
import { normalizeSpec, specHash } from '../src/core/spec.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const specFile = join('examples', 'specs', 'spend-cap.json');
const dir = join(root, 'examples', 'arena');
mkdirSync(join(dir, 'candidates'), { recursive: true });
const sha = await specHash(normalizeSpec(readFileSync(join(root, specFile), 'utf8')).spec);
const files = [];
for (const c of await builtinArenaCandidates(sha)) {
  const rel = join('examples', 'arena', 'candidates', `${c.id}.json`);
  writeFileSync(join(root, rel), JSON.stringify(c, null, 2) + '\n');
  files.push(rel);
}
const r = spawnSync(process.execPath, [join('bin', 'tapemind.js'), 'arena', '--spec', specFile, ...files,
  '--out', join('examples', 'arena', 'arena-spend-cap.json'), '--text', join('examples', 'arena', 'arena-spend-cap.txt')],
{ cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
if (r.status !== 0) { console.error(`arena example failed (exit ${r.status})`); process.exit(1); }
console.log(`Regenerated ${files.length} Arena candidate files and the Arena report in examples/arena/ (LOCAL ONLY — NOT TAPED OUT).`);
