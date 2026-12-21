// Role 2 — Watcher (P0, deterministic, read-only). Re-checks observable fixture signals against a
// baseline: implementation drift, sealing, stale data, RPC failure and clock discrepancy. It never
// reports PASS, never reroutes, never rotates an endpoint and never infers a cause.
import { report, worst } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('read.status');
  const base = input.baseline ?? {};
  const obs = input.observation ?? ctx.fixture('chainState');
  const checks = [];
  const add = (id, state, detail) => checks.push({ id, state, detail });
  if (input.live) { const l = ctx.live('live.rpc', { purpose: 'watch read' }); add('live_read', 'UNKNOWN', `Live read not performed: ${l.status}. Fixture data only.`); }
  if (obs.rpcError) add('rpc', 'UNKNOWN', `RPC/read failure reported by the observation: ${String(obs.rpcError).slice(0, 200)}. No verdict.`);
  const proc = (obs.processors ?? []).find((p) => p.address === (base.processor ?? 'sim:processor-1'));
  if (!proc) add('processor', 'UNKNOWN', 'Processor not present in the observation.');
  else {
    const pinned = base.implementationHash ?? proc.pinnedImplementationHash;
    if (!/^0x[0-9a-f]{64}$/.test(pinned) || proc.implementationHash !== pinned) add('implementation', 'WARNING', 'IMPLEMENTATION_MISMATCH_UNRESOLVED: observed implementation differs from the pinned one. Cause not inferred; recorded for human review.');
    else add('implementation', 'OK', 'Observed implementation equals the pinned one (in this observation only).');
    add('sealed', proc.sealed ? 'OK' : 'WARNING', proc.sealed ? 'Sealed in this observation.' : 'Not sealed: the code path can still change.');
  }
  const last = (obs.blocks ?? []).at(-1);
  if (!last) add('freshness', 'UNKNOWN', 'No block in the observation.');
  else {
    const age = ctx.nowMs() - Date.parse(last.timestamp);
    const maxAge = base.maxAgeMs ?? 30 * 60_000;
    if (!Number.isFinite(age) || !Number.isSafeInteger(maxAge) || maxAge < 0) add('freshness', 'UNKNOWN', 'Missing or invalid observation time or age limit.');
    else if (age < 0) add('clock', 'WARNING', `CLOCK_DISCREPANCY: observed block time is ${-age} ms after the simulated clock. Discrepancy recorded, not resolved.`);
    else if (age > maxAge) add('freshness', 'UNKNOWN', `STALE: latest observed block is ${age} ms old (limit ${maxAge}).`);
    else add('freshness', 'OK', `Latest block ${last.number} is ${age} ms old.`);
  }
  const overall = worst(checks.map((c) => c.state));
  ctx.log('watch', { overall, ids: checks.filter((c) => c.state !== 'OK').map((c) => c.id) });
  // A caller observation can be examined but cannot stand in for the pinned local fixture.
  const observation = {
    fixtureOnly: input.observation === undefined && !input.live && base.implementationHash === undefined && base.maxAgeMs === undefined,
    processor: proc?.address ?? null, implementationHash: proc?.implementationHash ?? null,
    pinnedHash: proc?.pinnedImplementationHash ?? null, sealed: proc?.sealed === true,
    asOf: last?.timestamp ?? null, block: last?.number ?? null,
  };
  return report(ctx, 'watch', { observation, overall, neverPass: true, checks, actions: { reroute: 'NOT_PERFORMED', endpointRotation: 'DISABLED', pause: 'HUMAN_ONLY' }, source: obs.provenance ?? { kind: 'caller-supplied observation' } });
}

export async function example() { return { baseline: { processor: 'sim:processor-1' } }; }
