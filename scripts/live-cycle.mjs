import { readFile } from 'node:fs/promises';
import { cycle } from '../src/core/live-cycle.js';
const spec = JSON.parse(
  await readFile(
    new URL('../examples/specs/spend-cap.json', import.meta.url),
    'utf8',
  ),
);
const run = await cycle(spec, {
  signal: AbortSignal.timeout(180000),
  onStep: console.error,
});
console.log(JSON.stringify(run.record, null, 2));
if (!run.record.referenceEligible) {
  // Ensure denial is enforced even when called directly.
  const assert = await import('node:assert/strict');
  await assert.rejects(run.reference(), /Reference blocked/);
  console.error('REFERENCE BLOCKED · denial tested');
  process.exitCode = run.record.review.status === 'MATCH' ? 3 : 2;
}
