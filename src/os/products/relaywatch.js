// RelayWatch (named product, local re-implementation): relay/node health from FIXTURE samples only.
// Monitors head lag (stale data), error rate and latency, with false-alert suppression (an alert needs
// K consecutive bad samples). Failover is a PROPOSAL for a human: never automatic, only to another
// allow-listed healthy relay, and never to get around a failed or BLOCKED endpoint (endpoint rotation
// is disabled). No network request is made. The owner's own RelayWatch project was not supplied.
import { hashOf } from '../kernel/canon.js';

export const RELAYWATCH_FORMAT = 'tapemind-relaywatch/1';
export const DEFAULT_THRESHOLDS = Object.freeze({ maxLagBlocks: 2, maxErrorRate: 0.1, maxLatencyMs: 800, consecutive: 2 });
export const RELAYWATCH_LIMITS = 'Fixture data only: no live relay was contacted. Health is about the samples given, not about the relay now. Failover is a proposal for a human; endpoint rotation is disabled.';

function sampleBad(s, t) {
  const why = [];
  if (s.blocked) why.push('BLOCKED');
  if (s.error) why.push('ERROR');
  if (Number.isFinite(s.headBlock) && Number.isFinite(s.relayBlock) && s.headBlock - s.relayBlock > t.maxLagBlocks) why.push('STALE');
  if (Number.isFinite(s.errorRate) && s.errorRate > t.maxErrorRate) why.push('ERROR_RATE');
  if (Number.isFinite(s.latencyMs) && s.latencyMs > t.maxLatencyMs) why.push('LATENCY');
  return why;
}

export function assessRelays(fixture, thresholds = {}) {
  const t = { ...DEFAULT_THRESHOLDS, ...thresholds };
  const relays = (fixture?.relays ?? []).map((r) => {
    const samples = r.samples ?? [];
    if (!samples.length) return { relay: r.relay, allowListed: Boolean(r.allowListed), health: 'UNKNOWN', reasons: ['NO_SAMPLES'], alert: false };
    let run = 0; let maxRun = 0; let last = [];
    for (const s of samples) { const b = sampleBad(s, t); last = b; run = b.length ? run + 1 : 0; maxRun = Math.max(maxRun, run); }
    const tail = sampleBad(samples.at(-1), t);
    const blocked = samples.some((s) => s.blocked);
    const alert = run >= t.consecutive;
    const health = blocked ? 'BLOCKED' : alert ? (tail.includes('STALE') ? 'STALE' : 'DEGRADED') : tail.length ? 'SUSPECT_SINGLE_SAMPLE' : 'HEALTHY';
    return { relay: r.relay, allowListed: Boolean(r.allowListed), health, reasons: [...new Set(last)], alert, consecutiveBad: run, maxConsecutiveBad: maxRun, samples: samples.length };
  });
  const failover = relays.filter((r) => r.alert || r.health === 'BLOCKED').map((r) => {
    if (r.health === 'BLOCKED') return { from: r.relay, action: 'ESCALATE_TO_HUMAN', proposal: null, reason: 'Endpoint is blocked. Rotating to another endpoint to get around a block is disabled.' };
    const alt = relays.find((x) => x.relay !== r.relay && x.allowListed && x.health === 'HEALTHY');
    return alt
      ? { from: r.relay, action: 'PROPOSE_REROUTE', proposal: { to: alt.relay, requires: 'named human approval (scope reroute)', automatic: false }, reason: `${r.health}: ${r.reasons.join(', ')}` }
      : { from: r.relay, action: 'FAIL_CLOSED_ESCALATE', proposal: null, reason: 'No allow-listed healthy relay: fail closed and escalate.' };
  });
  const out = { format: RELAYWATCH_FORMAT, thresholds: t, relays, failover, endpointRotation: 'DISABLED', automaticSwitching: 'DISABLED', source: fixture?.provenance ?? { kind: 'caller-supplied samples' }, limits: RELAYWATCH_LIMITS };
  out.reportHash = hashOf(out);
  return out;
}

/** A request to rotate endpoints or switch live is modelled and always refused. */
export function rotateEndpoint() { return Object.freeze({ performed: false, status: 'DISABLED', reason: 'Endpoint rotation is disabled: TapeMind never rotates endpoints to bypass a failed or blocked endpoint.' }); }
