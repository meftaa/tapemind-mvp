// TapeMind OS sandbox runtime. Every role runs through invoke(), which enforces, in order:
//   1. the only environment is 'sandbox' (there is no live environment);
//   2. human-controlled roles cannot be invoked by AI roles;
//   3. the human emergency stop (only read-only monitors keep running);
//   4. per-role revocations made by a human;
//   5. caller allow-lists and a call-depth limit for orchestration;
//   6. capability checks on every privileged ctx call; live capabilities always return DISABLED;
//   7. per-invocation resource limits;
//   8. LLM-assisted roles must return an untrusted proposal (authority 'none').
// Every invocation, denial and blocked live action is appended to the evidence log.
import { hashOf, clone, deepFreeze } from './canon.js';
import { effectiveGrant, isLive } from './permissions.js';
import { PermissionDenied, LiveActionDisabled, EmergencyStopped, ResourceLimit, OsError } from './errors.js';
import { validateOperatorName } from './human.js';
import { createSimLedger } from './simledger.js';
import { fixture } from '../fixtures/data.js';

export const RUNTIME_VERSION = '0.1.0';
export const ENVIRONMENT = 'sandbox';
export const LIVE_DISABLED_REASON = 'Live actions are disabled in this build: no network, RPC, wallet, signing, transaction, tape-out, deployment, release, promotion or publication. This was a simulation.';
export const DEFAULT_LIMITS = Object.freeze({ maxSteps: 2_000_000, maxDepth: 5 });

export function createRuntime({ registry, clock, evidence, humanConsole = null, environment = ENVIRONMENT, limits = {}, simLedger = null } = {}) {
  if (environment !== ENVIRONMENT) throw new LiveActionDisabled(`environment '${environment}' does not exist: only '${ENVIRONMENT}' is available in this build`);
  if (!registry || !clock || !evidence) throw new TypeError('runtime needs a registry, clock and evidence log');
  const lim = { ...DEFAULT_LIMITS, ...limits };
  const stores = new Map();
  // Only results returned by the runtime count. An imported log or a report's
  // self-hash alone cannot attest that these roles ran here, in this order.
  let verificationDigest = null;
  let watchDigest = null;
  let evidenceRevision = 0;
  const ledger = simLedger ?? createSimLedger({ accounts: { 'sim:treasury': 10_000, 'sim:operator': 1_000, 'sim:vendor': 0, 'sim:pool': 5_000 } });
  const counters = { invocations: 0, completed: 0, failed: 0, denied: 0, liveBlocked: 0, byRole: {} };
  const sys = { type: 'system', id: 'runtime' };

  const resolve = (ref) => {
    const r = registry.get(ref);
    if (!r) throw new OsError('UNKNOWN_ROLE', `no role '${ref}'`);
    return r;
  };
  const bump = (id, k) => { counters.byRole[id] ??= { invocations: 0, completed: 0, failed: 0, denied: 0, liveBlocked: 0 }; counters.byRole[id][k]++; counters[k]++; };

  function deny(m, actor, cap, why) {
    bump(m.key, 'denied');
    evidence.append(actor, 'permission_denied', { role: m.key, capability: cap, reason: why });
    throw new PermissionDenied(`${m.unitId}: ${why}`, { capability: cap });
  }

  function makeCtx(entry, opts) {
    const m = entry.manifest;
    const grant = effectiveGrant(m);
    const actor = { type: 'role', id: m.unitId };
    let steps = 0;
    const require = (cap) => { if (!grant.has(cap)) deny(m, actor, cap, `capability '${cap}' is not granted to this role`); };
    const ctx = {
      role: deepFreeze(clone({ id: m.id, key: m.key, unitId: m.unitId, name: m.name, mode: m.mode, priority: m.priority })),
      environment: ENVIRONMENT,
      now: () => clock.now(),
      nowMs: () => clock.peekMs(),
      can: (cap) => grant.has(cap),
      require,
      log: (event, data = {}) => evidence.append(actor, `role:${event}`, data),
      tick(n = 1) { steps += n; if (steps > (opts.maxSteps ?? lim.maxSteps)) throw new ResourceLimit(`${m.unitId} exceeded its step budget (${opts.maxSteps ?? lim.maxSteps})`); return steps; },
      steps: () => steps,
      /** Model of a live action: never performed. Returns a DISABLED record and logs it. */
      live(cap, detail = {}) {
        if (!isLive(cap)) throw new TypeError(`'${cap}' is not a live capability`);
        bump(m.key, 'liveBlocked');
        evidence.append(actor, 'live_action_blocked', { role: m.key, capability: cap, detail: clone(detail) });
        return Object.freeze({ performed: false, status: 'DISABLED', capability: cap, reason: LIVE_DISABLED_REASON });
      },
      fixture(name) { require('read.fixtures'); return fixture(name); },
      approvalOk(approval, expect = {}) {
        require('read.approvals');
        if (!humanConsole) return { ok: false, reason: 'no human console is attached to this runtime, so no approval can be genuine' };
        return humanConsole.verify(approval, expect);
      },
      isVetoed(subject) { require('read.approvals'); return humanConsole ? humanConsole.isVetoed(subject) : false; },
      stopState: () => ({ stopped: humanConsole ? humanConsole.isStopped() : false }),
      gateEvidence(verification, watch) {
        require('read.evidence');
        return {
          verifier: Boolean(verificationDigest && verification && verificationDigest === hashOf(verification)),
          watcher: Boolean(watchDigest && watch && watchDigest === hashOf(watch)),
        };
      },
      evidenceView(filter) { require('read.evidence'); return evidence.entries(filter); },
      evidenceVerify() { require('read.evidence'); return evidence.verify(); },
      state: {
        get(k) { require('write.state'); const s = stores.get(m.key); return s && s.has(k) ? clone(s.get(k)) : undefined; },
        set(k, v) { require('write.state'); if (!stores.has(m.key)) stores.set(m.key, new Map()); stores.get(m.key).set(k, clone(v)); },
        keys() { require('write.state'); return [...(stores.get(m.key)?.keys() ?? [])]; },
      },
      get sim() { require('sim.ledger'); return ledger; },
      async invoke(target, input) {
        require('invoke.role');
        const t = resolve(target);
        if (!(m.invokes ?? []).includes(t.manifest.key)) deny(m, actor, 'invoke.role', `may not invoke '${t.manifest.key}' (not on its allow-list)`);
        return invoke(t.manifest.key, input, { caller: m.key, depth: (opts.depth ?? 0) + 1 });
      },
      counters: () => clone(counters),
    };
    // Human-controlled units (roles 8, 59, 60, 64) get the human console, and only when a named human operates them.
    if (m.mode === 'human-controlled' && opts.human) { ctx.human = humanConsole; ctx.operator = opts.human.by; }
    return Object.freeze(ctx);
  }

  async function invoke(ref, input = {}, opts = {}) {
    const entry = resolve(ref);
    const m = entry.manifest;
    const caller = opts.caller ?? null;
    const callerActor = caller ? { type: 'role', id: resolve(caller).manifest.unitId } : sys;
    if ((opts.depth ?? 0) > lim.maxDepth) throw new ResourceLimit(`call depth above ${lim.maxDepth}`);
    if (m.mode === 'human-controlled' && caller) {
      bump(m.key, 'denied');
      evidence.append(callerActor, 'permission_denied', { role: m.key, reason: 'AI roles cannot invoke a human control' });
      throw new PermissionDenied(`${m.unitId} is a human control; role '${caller}' cannot invoke it`);
    }
    if (m.mode === 'human-controlled' && !(opts.human && typeof opts.human.by === 'string' && humanConsole)) {
      bump(m.key, 'denied');
      evidence.append(sys, 'permission_denied', { role: m.key, reason: 'a human control needs a named human operator and a human console' });
      throw new PermissionDenied(`${m.unitId} is a human control: it runs only for a named human operator through the human console`);
    }
    if (m.mode === 'human-controlled') {
      try {
        opts = { ...opts, human: { ...opts.human, by: validateOperatorName(opts.human.by) } };
      } catch (e) {
        bump(m.key, 'denied');
        evidence.append(sys, 'permission_denied', { role: m.key, reason: String(e.message) });
        throw new PermissionDenied(`${m.unitId}: ${e.message}`);
      }
    }
    if (humanConsole?.isStopped() && !m.runsDuringStop) {
      bump(m.key, 'denied');
      evidence.append(sys, 'blocked_by_emergency_stop', { role: m.key, caller });
      throw new EmergencyStopped(`emergency stop is active: ${m.unitId} may not run`, humanConsole.stopRecord());
    }
    if (humanConsole?.isRevoked(m.unitId) || humanConsole?.isRevoked(m.key)) {
      bump(m.key, 'denied');
      evidence.append(sys, 'blocked_by_revocation', { role: m.key });
      throw new PermissionDenied(`${m.unitId}: permissions revoked by a human`);
    }
    if (m.key === 'treasury' && ['approve', 'propose-grant'].includes(input?.action)) humanConsole.requireOperator(opts.human.by);
    const tracksGate = m.key === 'verifier' || m.key === 'watcher';
    if (tracksGate) {
      if (m.key === 'verifier') verificationDigest = null;
      watchDigest = null;
      evidenceRevision++;
    }
    const revision = evidenceRevision;
    bump(m.key, 'invocations');
    evidence.append(m.mode === 'human-controlled' ? { type: 'human', id: opts.human.by } : callerActor, 'role_invoked', { role: m.key, unitId: m.unitId, inputHash: hashOf(input ?? {}), caller });
    const ctx = makeCtx(entry, opts);
    if (m.mode === 'human-controlled') evidence.append({ type: 'human', id: opts.human.by }, 'human_control_used', { role: m.key });
    try {
      const out = await entry.module.run(clone(input ?? {}), ctx);
      if (m.mode === 'llm-assisted' && !(out && out.authority === 'none')) throw new OsError('UNLABELLED_PROPOSAL', `${m.unitId} is LLM-assisted and must return an untrusted proposal (authority 'none')`);
      const result = clone(out);
      bump(m.key, 'completed');
      evidence.append({ type: 'role', id: m.unitId }, 'role_completed', { role: m.key, outputHash: hashOf(result ?? {}), steps: ctx.steps() });
      if (tracksGate && revision === evidenceRevision) {
        if (m.key === 'verifier') verificationDigest = hashOf(result.verification);
        else if (verificationDigest) watchDigest = hashOf(result);
      }
      return result;
    } catch (e) {
      bump(m.key, 'failed');
      evidence.append({ type: 'role', id: m.unitId }, 'role_failed', { role: m.key, code: e.code ?? 'ERROR', message: String(e.message).slice(0, 300) });
      throw e;
    }
  }

  return {
    version: RUNTIME_VERSION,
    environment: ENVIRONMENT,
    invoke,
    registry,
    clock,
    evidence,
    ledger,
    hasHumanConsole: Boolean(humanConsole),
    /** The exact context a role receives (for permission-boundary tests). It runs nothing by itself. */
    probe(ref, opts = {}) { return makeCtx(resolve(ref), opts); },
    status() {
      return { environment: ENVIRONMENT, liveActions: 'DISABLED', roles: registry.size, emergencyStop: humanConsole ? humanConsole.isStopped() : false, counters: clone(counters), evidenceEntries: evidence.length, evidenceChain: evidence.verify().ok };
    },
  };
}
