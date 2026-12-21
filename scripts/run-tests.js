#!/usr/bin/env node
// Runs every test/*.test.js file with Node's built-in test runner.
// Lists the files itself, so it does not rely on shell glob expansion
// or on `node --test` expanding globs (Node 21+ only).
// Agent-run on Node 22.23.5 (Linux). Optional argument: one folder to run, e.g. test/roles.
// helpers.js is not a test file and is left out.
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// test/*.test.js (the original suite), then test/os/*.test.js and test/roles/*.test.js (TapeMind OS),
// then test/wallet/*.test.js (the separate wallet connection and recipient preflight feature).
const list = (dir) => readdirSync(join(root, dir), { withFileTypes: true })
  .filter((d) => d.isFile() && d.name.endsWith('.test.js'))
  .map((d) => join(dir, d.name))
  .sort();
const only = process.argv[2];
const dirs = only ? [only] : ['test', join('test', 'os'), join('test', 'roles'), join('test', 'wallet')];
const files = dirs.flatMap((d) => { try { return list(d); } catch { return []; } });

// Include the read-only receipt CLI in the full CI run. A missing test file is an error.
if (!only) files.push(join('tools', 'receipt', 'receipt.test.mjs'));

if (files.length === 0) {
  console.error('No test files found in test/.');
  process.exit(1);
}

// The full suite also checks Netlify's module layout in an isolated directory.
if (!only) await import('./netlify-check.mjs');

const res = spawnSync(process.execPath, ['--test', ...files], { cwd: root, stdio: 'inherit' });
if (res.error) {
  console.error(res.error.message);
  process.exit(1);
}
process.exit(res.status ?? 1);
