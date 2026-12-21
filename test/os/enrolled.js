// Each fixture uses the current OS login in a dedicated temporary state directory.
import { after } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { enrollOperator } from '../../src/os/kernel/human.js';
import { bootSandbox } from '../../src/os/boot.js';

const dirs = [];
after(() => { for (const dir of dirs) rmSync(dir, { recursive: true, force: true }); });

export function enrolledState() {
  const stateDir = mkdtempSync(join(tmpdir(), 'tm-enrolled-'));
  dirs.push(stateDir);
  enrollOperator({ stateDir, by: 'Test Operator' });
  return stateDir;
}

export function bootEnrolledSandbox(options = {}) {
  return bootSandbox({ stateDir: enrolledState(), ...options });
}
