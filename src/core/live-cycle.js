// One bounded inspection. No imported records or user-supplied endpoints can authorize the action.
import { reviewBsc } from './bsc-review.js';
import { evaluateGates } from './review-gates.js';
import { readinessChecklist } from './readiness.js';
import { normalizeSpec, specHash } from './spec.js';
import { builtinArenaCandidates, runArena } from '../arena/arena.js';
import { canonicalJson, hexToBytes, sha256Hex } from './hex.js';
import { load, evalComb } from './tap02.js';

export async function replayTable(report) {
  if (
    !report?.netlist?.hex ||
    report.circuit?.nIn !== 8 ||
    report.circuit.nOut !== 4 ||
    report.circuit.nState !== 0 ||
    report.subject?.circuitId !== 3151
  )
    throw Error('No supported circuit to replay');
  const bytes = hexToBytes(report.netlist.hex, { maxBytes: 4096 });
  if ((await sha256Hex(bytes)) !== report.netlist.sha256)
    throw Error('Netlist digest mismatch');
  const circuit = load(bytes, 8, 4);
  const rows = Array.from({ length: 256 }, (_, i) =>
    Number(evalComb(circuit, i)),
  );
  const mismatches = rows.flatMap((v, i) =>
    v === i.toString(2).split('1').length - 1 ? [] : [i],
  );
  return { source: report.netlist.sha256, rows, mismatches };
}

export async function cycle(specDocument, { signal, onStep = () => {} } = {}) {
  signal?.throwIfAborted();
  onStep('Arena');
  const spec = normalizeSpec(specDocument).spec;
  const arena = await runArena(
    spec,
    await builtinArenaCandidates(await specHash(spec)),
  );
  signal?.throwIfAborted();
  onStep('BSC · 2 RPC × 256');
  const review = await reviewBsc({ signal });
  signal?.throwIfAborted();
  onStep('Guardian');
  const { reports, watch } = review;
  const readiness = readinessChecklist(reports[0] ?? null, watch);
  const args = {
    reports,
    arena,
    watch,
    stopped: false,
    reviewStatus: review.status,
  };
  const guardian = await evaluateGates(args);
  const replay =
    review.status === 'MATCH' ? await replayTable(reports[0]) : null;
  const blockers = [...new Set([...guardian.reasons, ...readiness.blockers])];
  if (review.status !== 'MATCH' || !replay || replay.mismatches.length)
    blockers.push('Incomplete or divergent replay');
  if (guardian.outcome !== 'LOCAL_EVIDENCE_ONLY')
    blockers.push('Guardian denied the local reference table');
  const record = JSON.parse(
    JSON.stringify({
      format: 'tapemind-inspection/1',
      createdAt: new Date().toISOString(),
      review,
      arena,
      readiness,
      guardian,
      blockers,
      replay: replay && {
        checked: replay.rows.length,
        mismatches: replay.mismatches,
      },
      referenceEligible: !blockers.length,
      liveActions: 'DISABLED',
    }),
  );
  record.digest = await sha256Hex(canonicalJson(record));
  signal?.throwIfAborted();
  // Gate 4 controls only generation of a new local reference. Evidence exports remain accessible.
  let consumed = false;
  return {
    record,
    async reference() {
      signal?.throwIfAborted();
      if (consumed || blockers.length) throw Error('Reference blocked');
      consumed = true;
      const decision = await evaluateGates(args);
      signal?.throwIfAborted();
      const age = Date.now() / 1000 - review.block.timestamp;
      if (
        !(age >= 0 && age <= 120) ||
        decision.outcome !== 'LOCAL_EVIDENCE_ONLY' ||
        decision.reasons.length
      )
        throw Error('Reference blocked or expired');
      return {
        stage: 'LOCAL ONLY — NOT TAPED OUT',
        type: 'POPCOUNT8 reference',
        block: review.block,
        source: replay.source,
        rows: replay.rows,
      };
    },
  };
}
