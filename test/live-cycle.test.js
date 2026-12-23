import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cycle, replayTable } from '../src/core/live-cycle.js';
import { EXAMPLE_SPECS } from '../src/core/examples.js';
test('local reference replay checks every vector and rejects corrupt bytes', async () => {
  const report = JSON.parse(
    readFileSync(
      new URL('../examples/live/live-bsc-3151.json', import.meta.url),
    ),
  );
  const table = await replayTable(report);
  assert.equal(table.rows.length, 256);
  assert.equal(table.rows[255], 8);
  assert.deepEqual(table.mismatches, []);
  report.netlist.hex = '0x00';
  await assert.rejects(replayTable(report), /digest/);
});
test('stopped cycle makes no reads', async (t) => {
  const fetchSpy = t.mock.method(globalThis, 'fetch', () => {
    throw Error('unexpected request');
  });
  await assert.rejects(cycle(null, { signal: AbortSignal.abort() }), {
    name: 'AbortError',
  });
  assert.equal(fetchSpy.mock.callCount(), 0);
});
test('no RPC access still gives a blocked diagnostic, never a reference', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(null, { status: 403 }),
  );
  const run = await cycle(EXAMPLE_SPECS['spend-cap']);
  assert.equal(run.record.referenceEligible, false);
  assert.equal(run.record.guardian.outcome, 'BLOCKED');
  run.record.referenceEligible = true;
  run.record.blockers.length = 0;
  await assert.rejects(run.reference(), /blocked/);
});
