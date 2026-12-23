// Offline comparisons describe stored records. No imported artifact can grant authority.
import { readFile, stat } from 'node:fs/promises';
import { canonicalJson, sha256Hex } from '../src/core/hex.js';
import { reportHash } from '../src/core/report.js';
import { replayTable } from '../src/core/live-cycle.js';
import assert from 'node:assert/strict';

async function inspect(file) {
  assert.ok((await stat(file)).size <= 2 ** 20, 'Inspection exceeds 1 MiB');
  const { digest, ...r } = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(r.format, 'tapemind-inspection/1');
  assert.equal(
    await sha256Hex(canonicalJson(r)),
    digest,
    'Inspection was edited',
  );
  assert.equal(r.review.status, 'MATCH');
  const { reports, block, watch } = r.review;
  assert.equal(reports.length, 2);
  assert.equal(new Set(reports.map((a) => a.chain.rpc)).size, 2);
  for (const a of reports) {
    assert.equal(await reportHash(a), a.reportSha256);
    assert.equal(a.chain.reportedChainId, 56);
    assert.equal(a.chain.block.hash, block.hash);
    assert.equal(a.chain.block.number, block.number);
    assert.equal(a.subject.circuitId, 3151);
    assert.equal(a.result.status, 'VERIFIED_AGAINST_SPEC');
    assert.equal(a.method.coverage.checked, 256);
    assert.equal(a.netlist.sha256, reports[0].netlist.sha256);
    assert.deepEqual((await replayTable(a)).mismatches, []);
  }
  const a = reports[0];
  return {
    digest,
    block: block.number,
    watch: watch.overall,
    subject: a.subject,
    fields: {
      netlist: a.netlist.sha256,
      spec: a.spec.sha256,
      implementation: a.implementation,
      runtime: r.review.runtime,
    },
    decision: r.guardian.outcome,
    proposal: r.guardian.proposal,
  };
}
assert.equal(
  process.argv.length,
  4,
  'Supply earlier and later inspection files',
);
const first = await inspect(process.argv[2]),
  last = await inspect(process.argv[3]);
assert.ok(first.block < last.block, 'Expected a later observation');
assert.deepEqual(first.subject, last.subject);
const changes = Object.keys(first.fields).filter(
  (k) => canonicalJson(first.fields[k]) !== canonicalJson(last.fields[k]),
);
console.log(
  JSON.stringify(
    {
      scope:
        'Offline comparison only. Self-hashes do not prove origin or continuous monitoring.',
      blocks: [first.block, last.block],
      changes,
      observations: [first, last].map(({ fields, ...rest }) => rest),
    },
    null,
    2,
  ),
);
