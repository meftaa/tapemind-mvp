// Role 3 — Guardian / Release Gate (P0, deterministic, fail closed). Checks one exact subject (spec hash +
// netlist hash) against a matching verifier report, a watcher report, the implementation status, the
// requested scope, an expiry and a GENUINE named human approval from the human console. The best
// possible outcome is ELIGIBLE_LIVE_ACTION_DISABLED: the release itself is never performed here.
// The Guardian does not prove that the spec, the data, a wallet or the whole system is safe.
import { report } from '../_shared.js';

export const ACTIONS = Object.freeze({ release: 'live.release', promotion: 'live.promote', tapeout: 'live.tapeout' });
const SCOPE_OF = { release: 'release', promotion: 'promotion', tapeout: 'release' };
export const LIMITATION = 'Guardian checks the circuit against the declared property and policy for one exact subject. It never claims the spec is right, the data is true, the wallet is safe or the whole system is safe.';

export async function run(input, ctx) {
  const inp = input && typeof input === 'object' ? input : {};
  const s = inp.subject && typeof inp.subject === 'object' ? inp.subject : {};
  const action = inp.scope?.action ?? 'release';
  const checks = [];
  const add = (id, ok, detail) => checks.push({ id, ok: Boolean(ok), detail });
  const v = inp.verification?.verification ?? inp.verification;
  const hasSpecHash = typeof s.specHash === 'string' && s.specHash.trim().length > 0;
  const hasNetlistHash = typeof s.netlistSha256 === 'string' && s.netlistSha256.trim().length > 0;
  add('subject', hasSpecHash && hasNetlistHash, 'Subject names an exact spec hash and netlist hash.');
  add('verified', v?.outcome === 'VERIFIED_AGAINST_SPEC' && Number.isSafeInteger(v?.coverage?.total) && v.coverage.total > 0 && v?.coverage?.checked === v.coverage.total, 'Verifier report is VERIFIED with full coverage.');
  add('hash_binding', hasSpecHash && hasNetlistHash && v?.specHash === s.specHash && v?.netlistSha256 === s.netlistSha256, 'Verifier report is for exactly this spec and netlist.');
  const w = inp.watch;
  const watchChecks = Array.isArray(w?.checks) ? w.checks : [];
  add('watcher', w?.overall === 'OK', `Watcher overall must be OK (got ${w?.overall ?? 'none'}).`);
  const mism = inp.implementationStatus === 'mismatch-unresolved' || watchChecks.some((c) => /IMPLEMENTATION_MISMATCH/i.test(c?.detail ?? ''));
  add('implementation', !mism, mism ? 'Implementation mismatch is unresolved: blocked until a human resolves it.' : 'No unresolved implementation mismatch reported.');
  const perms = inp.scope?.permissions === undefined ? [] : inp.scope.permissions;
  add('scope', Object.hasOwn(ACTIONS, action) && Array.isArray(perms) && perms.every((p) => { const low = String(p).trim().toLowerCase(); return !low.startsWith('live.') && !low.startsWith('human.'); }), 'Scope names a known action and no live or human permission.');
  const exp = Date.parse(inp.scope?.expiresAt ?? '');
  add('expiry', Number.isFinite(exp) && exp > ctx.nowMs() && exp - ctx.nowMs() <= 30 * 24 * 3600_000, 'Scope has an expiry in the future, at most 30 days away.');
  const subject = { action, specHash: s.specHash, netlistSha256: s.netlistSha256 };
  const appr = ctx.approvalOk(inp.approval, { scope: SCOPE_OF[action] ?? 'release', subject });
  add('human_approval', appr.ok, `Named human approval: ${appr.reason}`);
  add('not_vetoed', !ctx.isVetoed(subject), 'Subject has not been vetoed by a human.');
  add('not_stopped', !ctx.stopState().stopped, 'Emergency stop is not active.');
  const eligible = checks.every((c) => c.ok);
  const decision = eligible ? 'ELIGIBLE_LIVE_ACTION_DISABLED' : 'BLOCKED';
  const liveAction = eligible ? ctx.live(ACTIONS[action], { subject }) : { performed: false, status: 'NOT_ATTEMPTED', reason: 'blocked' };
  ctx.log('guardian_decision', { decision, subject, failed: checks.filter((c) => !c.ok).map((c) => c.id) });
  return report(ctx, 'guardian-decision', { decision, subject, checks, failed: checks.filter((c) => !c.ok).map((c) => c.id), releaseAction: liveAction, limitation: LIMITATION });
}

export async function example() { return { subject: { specHash: '0x00', netlistSha256: '0x00' }, scope: { action: 'release' } }; }
