#!/usr/bin/env node
// Regenerates the MOCK DATA sample reports in examples/reports/.
// Runs the CLI with Node directly instead of chaining shell commands.
// Tested on Node 22.23.5 (Linux) only; Node 20 and the current version on Windows are untested.
// Mock runs exit with code 3 by design; any other code is a failure.
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cli = join('bin', 'tapemind.js');
const runs = [
  ['verify', '--network', 'mock', '--scenario', 'xor-vs-and', '--spec', 'examples/specs/and2.json', '--quiet',
    '--out', 'examples/reports/sample-mock-mismatch.json', '--text', 'examples/reports/sample-mock-mismatch.txt'],
  ['verify', '--network', 'mock', '--scenario', 'popcount8', '--spec', 'examples/specs/popcount8.json', '--quiet',
    '--out', 'examples/reports/sample-mock-popcount8.json', '--text', 'examples/reports/sample-mock-popcount8.txt'],
];
for (const args of runs) {
  const r = spawnSync(process.execPath, [cli, ...args], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
  if (r.status !== 3) { console.error(`sample report failed (exit ${r.status}): ${args.join(' ')}`); process.exit(1); }
}
const w = spawnSync(process.execPath, [cli, 'watch', '--network', 'mock', '--circuit', '3',
  '--baseline', 'examples/reports/sample-mock-popcount8.json', '--once'], { cwd: root, encoding: 'utf8' });
if (!w.stdout) { console.error('sample watch run produced no output'); process.exit(1); }
writeFileSync(join(root, 'examples/reports/sample-mock-watch.txt'), w.stdout);
console.log('Regenerated 2 MOCK DATA sample reports and the sample mock watch run in examples/reports/.');
