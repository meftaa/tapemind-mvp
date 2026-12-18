// Human control console: the ONLY place where approvals, vetoes, the emergency stop, revocations and
// permission changes are made. It is handed to the person-facing CLI and to tests, never to a role.
// Roles can only ask the runtime whether an approval is genuine (read-only).
//
// Trust model (local prototype): the operator name is whatever the person at the keyboard types. There
// is no authentication, multisig or key. A real deployment needs separated keys/multisig/timelock,
// which this build does not have and does not enable. Approval tags use a process-local (or state-dir)
// HMAC key so that a role cannot forge an approval object; that key is not a wallet key.
import { createHmac, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { canon, hashOf, clone, deepFreeze } from './canon.js';
import { HumanControlRequired, InvalidInput } from './errors.js';

export const APPROVAL_FORMAT = 'tapemind-human-approval/1';
export const APPROVAL_SCOPES = Object.freeze(['policy', 'release', 'promotion', 'rollback', 'permission-change', 'canary', 'treasury', 'clone-enable', 'child-worker-policy', 'tank-objective', 'social-post-draft', 'patch', 'dao-veto', 'publication-review', 'loan-model', 'trust-update', 'reroute']);
const NAME_RE = /^[\p{L}][\p{L}\p{M}\p{N} .'-]{0,63}$/u;

export function validateOperatorName(by) {
  if (typeof by !== 'string' || !NAME_RE.test(by.trim())) throw new InvalidInput('a named human operator is required (letters, spaces, . \' -; up to 64 characters)');
  if (/^role[:\s]|agent|^\d+$/i.test(by.trim())) throw new InvalidInput('an approval must be made by a named person, not a role or agent');
  return by.trim();
}

const checkName = validateOperatorName;

export function createHumanConsole({ clock, evidence, stateDir = null } = {}) {
  if (!clock || !evidence) throw new TypeError('console needs a clock and an evidence log');
  let key;
  const state = { stopped: false, stopRecord: null, revoked: {}, vetoes: [], approvals: {}, permissionOverrides: {} };
  if (stateDir) {
    mkdirSync(stateDir, { recursive: true });
    const kf = join(stateDir, 'console.key');
    if (existsSync(kf)) key = Buffer.from(readFileSync(kf, 'utf8').trim(), 'hex'); else { key = randomBytes(32); writeFileSync(kf, key.toString('hex'), { mode: 0o600 }); }
    const sf = join(stateDir, 'console-state.json');
    if (existsSync(sf)) Object.assign(state, JSON.parse(readFileSync(sf, 'utf8')));
  } else key = randomBytes(32);
  const save = () => { if (stateDir) writeFileSync(join(stateDir, 'console-state.json'), JSON.stringify(state, null, 2) + '\n'); };
  const tagOf = (body) => createHmac('sha256', key).update(canon(body)).digest('hex');
  const record = (by, event, data) => evidence.append({ type: 'human', id: by }, event, data);
  const nowMs = () => clock.peekMs();

  const consoleApi = {
    kind: 'human-console',
    approve({ by, scope, subject, expiresInMs = 24 * 3600 * 1000, note = '' }) {
      const who = checkName(by);
      if (!APPROVAL_SCOPES.includes(scope)) throw new InvalidInput(`unknown approval scope '${scope}'`);
      if (subject === undefined || subject === null) throw new InvalidInput('an approval must name what it approves');
      if (!Number.isFinite(expiresInMs) || expiresInMs <= 0 || expiresInMs > 30 * 24 * 3600 * 1000) throw new InvalidInput('approval expiry must be between 0 and 30 days');
      const issued = nowMs();
      const body = { format: APPROVAL_FORMAT, id: `appr-${Object.keys(state.approvals).length + 1}-${hashOf([who, scope, subject, issued]).slice(2, 10)}`, by: who, scope, subjectHash: hashOf(subject), issuedAt: new Date(issued).toISOString(), expiresAt: new Date(issued + expiresInMs).toISOString(), note: String(note).slice(0, 500) };
      const approval = deepFreeze({ ...body, tag: tagOf(body) });
      state.approvals[approval.id] = approval;
      record(who, 'human_approval', { id: approval.id, scope, subjectHash: approval.subjectHash, expiresAt: approval.expiresAt });
      save();
      return approval;
    },
    /** Read-only verification. Returns { ok, reason }. Safe to expose to roles through the runtime. */
    verify(approval, { scope, subject } = {}) {
      if (!approval || approval.format !== APPROVAL_FORMAT) return { ok: false, reason: 'no approval record' };
      const { tag, ...body } = approval;
      if (typeof tag !== 'string' || tag !== tagOf(body)) return { ok: false, reason: 'approval was not issued by this human console (forged or altered)' };
      if (!state.approvals[approval.id]) return { ok: false, reason: 'approval is not in the console register' };
      if (scope && approval.scope !== scope) return { ok: false, reason: `approval scope is '${approval.scope}', '${scope}' is required` };
      if (subject !== undefined && approval.subjectHash !== hashOf(subject)) return { ok: false, reason: 'approval is for a different subject (hash mismatch)' };
      if (Date.parse(approval.expiresAt) <= nowMs()) return { ok: false, reason: 'approval has expired' };
      if (state.vetoes.some((v) => v.subjectHash === approval.subjectHash)) return { ok: false, reason: 'subject was vetoed by a human' };
      if (state.revokedApprovals?.includes(approval.id)) return { ok: false, reason: 'approval was withdrawn' };
      return { ok: true, reason: `approved by ${approval.by} (${approval.scope}) until ${approval.expiresAt}` };
    },
    withdraw({ by, approvalId, reason }) {
      const who = checkName(by);
      state.revokedApprovals = [...(state.revokedApprovals ?? []), approvalId];
      record(who, 'human_approval_withdrawn', { approvalId, reason: String(reason ?? '') });
      save();
    },
    veto({ by, subject, reason }) {
      const who = checkName(by);
      const v = { by: who, subjectHash: hashOf(subject), reason: String(reason ?? ''), at: new Date(nowMs()).toISOString() };
      state.vetoes.push(v);
      record(who, 'human_veto', v);
      save();
      return v;
    },
    isVetoed(subject) { const h = hashOf(subject); return state.vetoes.some((v) => v.subjectHash === h); },
    emergencyStop({ by, reason }) {
      const who = checkName(by);
      state.stopped = true;
      state.stopRecord = { by: who, reason: String(reason ?? ''), at: new Date(nowMs()).toISOString() };
      record(who, 'emergency_stop', state.stopRecord);
      save();
      return clone(state.stopRecord);
    },
    resume({ by, reason }) {
      const who = checkName(by);
      if (!state.stopped) return { resumed: false, reason: 'not stopped' };
      state.stopped = false;
      record(who, 'emergency_resume', { reason: String(reason ?? ''), previous: state.stopRecord });
      state.stopRecord = null;
      save();
      return { resumed: true };
    },
    isStopped() { return state.stopped; },
    stopRecord() { return clone(state.stopRecord); },
    revoke({ by, roleId, reason }) {
      const who = checkName(by);
      state.revoked[roleId] = { by: who, reason: String(reason ?? ''), at: new Date(nowMs()).toISOString() };
      record(who, 'permission_revoked', { roleId, ...state.revoked[roleId] });
      save();
    },
    restore({ by, roleId, reason }) {
      const who = checkName(by);
      delete state.revoked[roleId];
      record(who, 'permission_restored', { roleId, reason: String(reason ?? '') });
      save();
    },
    isRevoked(roleId) { return Boolean(state.revoked[roleId]); },
    /** A human decides a proposed permission restriction (e.g. from Police or Reputation). Never automatic. */
    decidePermissionChange({ by, proposal, accept, reason }) {
      const who = checkName(by);
      if (!proposal || typeof proposal.roleId !== 'string' || !['restrict', 'revoke'].includes(proposal.change)) throw new InvalidInput('proposal must name roleId and change (restrict|revoke)');
      record(who, 'permission_change_decision', { proposalHash: hashOf(proposal), accept: Boolean(accept), reason: String(reason ?? '') });
      if (accept) consoleApi.revoke({ by: who, roleId: proposal.roleId, reason: `accepted proposal: ${proposal.reason ?? ''}` });
      return { accepted: Boolean(accept), by: who };
    },
    snapshot() { return clone({ stopped: state.stopped, stopRecord: state.stopRecord, revoked: state.revoked, vetoes: state.vetoes, approvals: Object.keys(state.approvals).length }); },
  };
  return consoleApi;
}

/** Guard used by human-controlled role units: a call without the console is refused. */
export function requireConsole(c) {
  if (!c || c.kind !== 'human-console') throw new HumanControlRequired('this action is a human control; it needs the human console, which roles never receive');
  return c;
}
