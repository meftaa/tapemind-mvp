// Human control console: the ONLY place where approvals, vetoes, the emergency stop, revocations and
// permission changes are made. It is handed to the person-facing CLI and to tests, never to a role.
// Roles can only ask the runtime whether an approval is genuine (read-only).
//
// Approval and resume require the enrolled OS session. The isolated demo console
// cannot read or persist local state. Approval tags and the register last for one
// console only, even if the operator restarts the same local state directory.
import { createHmac, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { canon, hashOf, clone, deepFreeze } from './canon.js';
import { enroll, privatePath, requireLocalIdentity } from './local-identity.js';
import { HumanControlRequired, InvalidInput } from './errors.js';

export const APPROVAL_FORMAT = 'tapemind-human-approval/2';
export const APPROVAL_SCOPES = Object.freeze(['policy', 'release', 'promotion', 'rollback', 'permission-change', 'canary', 'treasury', 'clone-enable', 'child-worker-policy', 'tank-objective', 'social-post-draft', 'patch', 'dao-veto', 'publication-review', 'loan-model', 'trust-update', 'reroute']);
const NAME_RE = /^[\p{L}][\p{L}\p{M}\p{N} .'-]{0,63}$/u;

export function validateOperatorName(by) {
  if (typeof by !== 'string' || !NAME_RE.test(by.trim())) throw new InvalidInput('a named human operator is required (letters, spaces, . \' -; up to 64 characters)');
  if (/^role[:\s]|agent|^\d+$/i.test(by.trim())) throw new InvalidInput('an approval must be made by a named person, not a role or agent');
  return by.trim();
}

const checkName = validateOperatorName;

export function enrollOperator({ stateDir, by }) {
  enroll(stateDir, checkName(by));
}

export function createHumanConsole(options = {}) { return makeConsole(options, false); }

export function createDemoConsole(options = {}) {
  if (options.stateDir) throw new InvalidInput('A simulated console cannot use persisted state.');
  return makeConsole(options, true);
}

function makeConsole({ clock, evidence, stateDir = null }, demo) {
  if (!clock || !evidence) throw new TypeError('console needs a clock and an evidence log');
  const key = randomBytes(32);
  const mode = demo ? 'SIMULATED_ONLY' : 'OS_ACCOUNT';
  const authenticate = (name) => demo ? null : requireLocalIdentity(stateDir, name);
  const state = { stopped: false, stopRecord: null, revoked: {}, vetoes: [], permissionOverrides: {} };
  const approvals = new Map();
  const withdrawn = new Set();
  const sf = stateDir && join(stateDir, 'console-state.json');
  // Re-read controls so a stop issued by a second CLI process takes effect
  // before the next role invocation, approval or Guardian decision.
  let persisted = false;
  if (stateDir) mkdirSync(stateDir, { recursive: true, mode: 0o700 });
  const refresh = () => {
    if (!sf) return;
    privatePath(stateDir, true);
    if (!persisted && !existsSync(sf)) return;
    privatePath(sf);
    const saved = JSON.parse(readFileSync(sf, 'utf8'));
    if (typeof saved?.stopped !== 'boolean' || !Array.isArray(saved.vetoes) || !saved.revoked) throw new InvalidInput('Invalid console state');
    for (const field of Object.keys(state)) if (Object.hasOwn(saved, field)) state[field] = saved[field];
    persisted = true;
  };
  refresh();
  const save = () => {
    if (!sf) return;
    privatePath(stateDir, true);
    if (existsSync(sf)) privatePath(sf);
    const temp = sf + '.' + randomBytes(12).toString('hex');
    writeFileSync(temp, JSON.stringify(state, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    try { renameSync(temp, sf); persisted = true; } finally { rmSync(temp, { force: true }); }
  };
  const tagOf = (body) => createHmac('sha256', key).update(canon(body)).digest('hex');
  const record = (by, event, data) => evidence.append({ type: 'human', id: by }, event, data);
  const nowMs = () => clock.peekMs();

  const consoleApi = {
    kind: 'human-console',
    mode,
    requireOperator(by) { authenticate(checkName(by)); },
    approve({ by, scope, subject, expiresInMs = 24 * 3600 * 1000, note = '' }) {
      const who = checkName(by);
      const identity = authenticate(who);
      refresh();
      if (state.stopped) throw new HumanControlRequired('Emergency stop is active.');
      if (!APPROVAL_SCOPES.includes(scope)) throw new InvalidInput(`unknown approval scope '${scope}'`);
      if (subject === undefined || subject === null) throw new InvalidInput('an approval must name what it approves');
      if (!Number.isFinite(expiresInMs) || expiresInMs <= 0 || expiresInMs > 30 * 24 * 3600 * 1000) throw new InvalidInput('approval expiry must be between 0 and 30 days');
      const issued = nowMs();
      const body = { format: APPROVAL_FORMAT, mode, identity, id: `appr-${approvals.size + 1}-${hashOf([who, scope, subject, issued]).slice(2, 10)}`, by: who, scope, subjectHash: hashOf(subject), issuedAt: new Date(issued).toISOString(), expiresAt: new Date(issued + expiresInMs).toISOString(), note: String(note).slice(0, 500) };
      const approval = deepFreeze({ ...body, tag: tagOf(body) });
      approvals.set(approval.id, approval);
      record(who, 'human_approval', { mode, id: approval.id, scope, subjectHash: approval.subjectHash, expiresAt: approval.expiresAt });
      return approval;
    },
    /** Read-only verification. Returns { ok, reason }. Safe to expose to roles through the runtime. */
    verify(approval, { scope, subject } = {}) {
      if (!approval || approval.format !== APPROVAL_FORMAT) return { ok: false, reason: 'no approval record' };
      const { tag, ...body } = approval;
      if (typeof tag !== 'string' || tag !== tagOf(body)) return { ok: false, reason: 'approval was not issued by this human console (forged or altered)' };
      if (approval.mode !== mode || approvals.get(approval.id)?.tag !== tag) return { ok: false, reason: 'approval is not in the console register' };
      try {
        if (authenticate(approval.by) !== approval.identity) throw new HumanControlRequired();
      } catch { return { ok: false, reason: 'operator authentication failed' }; }
      refresh();
      if (state.stopped) return { ok: false, reason: 'emergency stop is active' };
      if (scope && approval.scope !== scope) return { ok: false, reason: `approval scope is '${approval.scope}', '${scope}' is required` };
      if (subject !== undefined && approval.subjectHash !== hashOf(subject)) return { ok: false, reason: 'approval is for a different subject (hash mismatch)' };
      if (Date.parse(approval.expiresAt) <= nowMs()) return { ok: false, reason: 'approval has expired' };
      if (state.vetoes.some((v) => v.subjectHash === approval.subjectHash)) return { ok: false, reason: 'subject was vetoed by a human' };
      if (withdrawn.has(approval.id)) return { ok: false, reason: 'approval was withdrawn' };
      return { ok: true, mode, reason: `${mode} approved by ${approval.by} (${approval.scope}) until ${approval.expiresAt}` };
    },
    withdraw({ by, approvalId, reason }) {
      const who = checkName(by);
      withdrawn.add(approvalId);
      record(who, 'human_approval_withdrawn', { approvalId, reason: String(reason ?? '') });
    },
    veto({ by, subject, reason }) {
      const who = checkName(by);
      const v = { by: who, subjectHash: hashOf(subject), reason: String(reason ?? ''), at: new Date(nowMs()).toISOString() };
      refresh();
      state.vetoes.push(v);
      record(who, 'human_veto', v);
      save();
      return v;
    },
    isVetoed(subject) { refresh(); const h = hashOf(subject); return state.vetoes.some((v) => v.subjectHash === h); },
    emergencyStop({ by, reason }) {
      const who = checkName(by);
      refresh();
      state.stopped = true;
      state.stopRecord = { by: who, reason: String(reason ?? ''), at: new Date(nowMs()).toISOString() };
      record(who, 'emergency_stop', state.stopRecord);
      save();
      return clone(state.stopRecord);
    },
    resume({ by, reason }) {
      const who = checkName(by);
      authenticate(who);
      refresh();
      if (!state.stopped) return { resumed: false, reason: 'not stopped' };
      state.stopped = false;
      record(who, 'emergency_resume', { reason: String(reason ?? ''), previous: state.stopRecord });
      state.stopRecord = null;
      save();
      return { resumed: true };
    },
    isStopped() { refresh(); return state.stopped; },
    stopRecord() { refresh(); return clone(state.stopRecord); },
    revoke({ by, roleId, reason }) {
      const who = checkName(by);
      refresh();
      state.revoked[roleId] = { by: who, reason: String(reason ?? ''), at: new Date(nowMs()).toISOString() };
      record(who, 'permission_revoked', { roleId, ...state.revoked[roleId] });
      save();
    },
    restore({ by, roleId, reason }) {
      const who = checkName(by);
      authenticate(who);
      refresh();
      delete state.revoked[roleId];
      record(who, 'permission_restored', { roleId, reason: String(reason ?? '') });
      save();
    },
    isRevoked(roleId) { refresh(); return Boolean(state.revoked[roleId]); },
    /** A human decides a proposed permission restriction (e.g. from Police or Reputation). Never automatic. */
    decidePermissionChange({ by, proposal, accept, reason }) {
      const who = checkName(by);
      authenticate(who);
      if (!proposal || typeof proposal.roleId !== 'string' || !['restrict', 'revoke'].includes(proposal.change)) throw new InvalidInput('proposal must name roleId and change (restrict|revoke)');
      record(who, 'permission_change_decision', { proposalHash: hashOf(proposal), accept: Boolean(accept), reason: String(reason ?? '') });
      if (accept) consoleApi.revoke({ by: who, roleId: proposal.roleId, reason: `accepted proposal: ${proposal.reason ?? ''}` });
      return { accepted: Boolean(accept), by: who };
    },
    snapshot() { refresh(); return clone({ stopped: state.stopped, stopRecord: state.stopRecord, revoked: state.revoked, vetoes: state.vetoes, approvals: approvals.size }); },
  };
  return Object.freeze(consoleApi);
}

/** Guard used by human-controlled role units: a call without the console is refused. */
export function requireConsole(c) {
  if (!c || c.kind !== 'human-console') throw new HumanControlRequired('this action is a human control; it needs the human console, which roles never receive');
  return c;
}
