// Role 3 — Guardian. LOCAL ONLY — NOT TAPED OUT. A local replay and a fixture
// watch can qualify the sandbox demonstration only. There is no release path.
import { report } from '../_shared.js';
import { verifyLocal } from '../../circuit/local-verify.js';
import { hashOf } from '../../kernel/canon.js';

export const ACTIONS = Object.freeze({ release: 'live.release', promotion: 'live.promote', tapeout: 'live.tapeout' });
export const LIMITATION = 'LOCAL ONLY — NOT TAPED OUT. Local exhaustive replay and simulated watch only. A live report, reviewed on-chain implementation and independent human release are still required.';
const isHash = (s) => typeof s === 'string' && /^0x[0-9a-f]{64}$/.test(s);
const isoMs = (s) => {
  if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(s)) return NaN;
  const ms = Date.parse(s);
  const canonical = s.includes('.') ? s : s.replace(/Z$/, '.000Z');
  return Number.isFinite(ms) && new Date(ms).toISOString() === canonical ? ms : NaN;
};
const MAX_WATCH_AGE = 30 * 60_000;

export function guardianSubject(s, verification, watch, scope) {
  return {
    action: scope?.action, specHash: s?.specHash, netlistSha256: s?.netlistSha256,
    processor: watch?.observation?.processor, implementationHash: watch?.observation?.implementationHash,
    verificationHash: verification?.reportHash, watchHash: watch?.reportHash, scopeHash: hashOf(scope ?? null),
  };
}

async function replay(v, ctx) {
  ctx.require('compute.verify');
  const n = v?.spec?.inputs?.length;
  if (!Number.isInteger(n) || n < 1 || n > 12 || v.verified !== true || v.outcome !== 'VERIFIED_AGAINST_SPEC'
      || v.coverage?.total !== 2 ** n || v.coverage.checked !== v.coverage.total) return false;
  ctx.tick(2 ** n);
  try {
    const { spec, ...report } = v;
    const rerun = await verifyLocal({ spec, netlist: report.netlistHex });
    return rerun.verified && hashOf(rerun) === hashOf(report);
  } catch { return false; }
}

export async function run(input, ctx) {
  const { subject: s, verification: v, watch: w, scope, approval, implementationStatus } = input ?? {};
  const action = scope?.action;
  const subject = guardianSubject(s, v, w, scope);
  const checks = [];
  const add = (id, ok, detail) => checks.push({ id, ok: Boolean(ok), detail });
  const named = isHash(s?.specHash) && isHash(s?.netlistSha256);
  add('subject', named, 'Subject names an exact spec hash and netlist hash.');
  const replayed = ctx.gateEvidence(v, w).verifier && await replay(v, ctx);
  const current = ctx.gateEvidence(v, w);
  add('verified', current.verifier && replayed, 'Latest local verifier result reproduced with exhaustive coverage.');
  add('hash_binding', named && v?.specHash === s.specHash && v?.netlistSha256 === s.netlistSha256, 'Report matches both subject hashes.');

  const obs = w?.observation;
  const now = ctx.nowMs();
  const blockTime = isoMs(obs?.asOf);
  const watchTime = isoMs(w?.simulatedClock);
  const fresh = blockTime <= watchTime && watchTime <= now && now - blockTime <= MAX_WATCH_AGE;
  const rows = Array.isArray(w?.checks) ? w.checks : [];
  const complete = rows.length === 3 && ['implementation', 'sealed', 'freshness'].every((id) =>
    rows.some((c) => c?.id === id && c.state === 'OK'));
  add('watcher', current.watcher && w?.overall === 'OK' && complete && fresh && obs?.fixtureOnly === true,
    'Latest watch after verification must be clean with a fresh, built-in observation.');
  add('implementation', current.watcher && obs?.fixtureOnly === true && obs.sealed === true && isHash(obs.implementationHash)
      && obs.implementationHash === obs.pinnedHash && rows.some((c) => c?.id === 'implementation' && c.state === 'OK')
      && !rows.some((c) => /IMPLEMENTATION_MISMATCH/i.test(c?.detail ?? ''))
      && (implementationStatus === undefined || implementationStatus === 'matched'),
    'Requires a sealed fixture processor matching its pin, without any unresolved mismatch.');

  const known = typeof action === 'string' && Object.hasOwn(ACTIONS, action);
  add('scope', known && Object.keys(scope).length === 3 && Array.isArray(scope.permissions) && scope.permissions.length === 0,
    'One explicit sandbox action and no additional permissions.');
  const exp = isoMs(scope?.expiresAt);
  add('expiry', exp > now && exp - now <= 30 * 24 * 3600_000, 'UTC scope expiry must be in the future, within 30 days.');
  const appr = ctx.approvalOk(approval, { scope: action === 'promotion' ? 'promotion' : 'release', subject });
  add('human_approval', appr.ok, appr.reason);
  add('not_vetoed', !ctx.isVetoed(subject) && !ctx.isVetoed({ action, specHash: s?.specHash, netlistSha256: s?.netlistSha256 }),
    'Neither the exact approval nor the action on this circuit was vetoed.');
  add('not_stopped', !ctx.stopState().stopped, 'Emergency stop is not active.');
  const eligible = checks.every((c) => c.ok);
  const decision = eligible ? 'ELIGIBLE_LIVE_ACTION_DISABLED' : 'BLOCKED';
  const liveAction = eligible ? ctx.live(ACTIONS[action], { subject }) : { performed: false, status: 'NOT_ATTEMPTED', reason: 'blocked' };
  const failed = checks.filter((c) => !c.ok).map((c) => c.id);
  const operatorMode = appr.mode ?? null;
  ctx.log('guardian_decision', { decision, subject, failed, operatorMode });
  return report(ctx, 'guardian-decision', { decision, subject, checks, failed, operatorMode, releaseAction: liveAction, limitation: LIMITATION });
}

export async function example() { return { subject: { specHash: '0x00', netlistSha256: '0x00' }, scope: { action: 'release' } }; }
