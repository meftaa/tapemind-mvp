// Agent DAO (unnumbered "Later" phase, sandbox only): role units vote on ADVISORY proposals. A named
// human can veto any proposal. Execution of a passed proposal is never performed: governance execution,
// permission changes and publishing are disabled. Members and weights come from a human-set register.
import { hashOf, clone } from '../kernel/canon.js';
import { InvalidInput } from '../kernel/errors.js';

export const DAO_FORMAT = 'tapemind-agent-dao/1';
export const DAO_NOTE = 'Advisory sandbox vote. Passing a proposal executes nothing: governance execution, permission changes and publishing are disabled.';

export function createDao({ human, evidence, members, quorum = 0.5, threshold = 0.5, setBy }) {
  if (!human) throw new InvalidInput('the DAO needs the human console (for the register and vetoes)');
  if (typeof setBy !== 'string' || !setBy.trim()) throw new InvalidInput('the member register must be set by a named human');
  const reg = new Map();
  for (const m of members ?? []) {
    if (typeof m.id !== 'string' || !Number.isInteger(m.weight) || m.weight < 1 || m.weight > 10) throw new InvalidInput('members need an id and a whole weight from 1 to 10');
    reg.set(m.id, m.weight);
  }
  const total = [...reg.values()].reduce((a, b) => a + b, 0);
  const proposals = new Map();
  const log = (actor, event, data) => evidence?.append(actor, event, data);
  log({ type: 'human', id: setBy.trim() }, 'dao_register_set', { members: [...reg.keys()], totalWeight: total });
  const status = (p) => {
    if (human.isVetoed({ dao: p.hash })) return 'VETOED_BY_HUMAN';
    if (!p.closed) return 'OPEN';
    const cast = Object.values(p.votes).reduce((a, v) => a + v.weight, 0);
    const yes = Object.values(p.votes).filter((v) => v.choice === 'yes').reduce((a, v) => a + v.weight, 0);
    if (cast < quorum * total) return 'NO_QUORUM';
    return yes > threshold * cast ? 'PASSED_ADVISORY' : 'REJECTED';
  };
  return {
    format: DAO_FORMAT,
    propose({ by, title, action }) {
      if (!reg.has(by)) throw new InvalidInput(`'${by}' is not a registered member`);
      const body = { title: String(title).slice(0, 200), action: clone(action ?? null), by, n: proposals.size + 1 };
      const p = { id: `dao-${body.n}`, ...body, hash: hashOf(body), votes: {}, closed: false };
      proposals.set(p.id, p);
      log({ type: 'role', id: by }, 'dao_proposal', { id: p.id, hash: p.hash });
      return { id: p.id, hash: p.hash };
    },
    vote(id, member, choice) {
      const p = proposals.get(id);
      if (!p) throw new InvalidInput(`no proposal ${id}`);
      if (!reg.has(member)) return { ok: false, reason: 'not a registered member' };
      if (p.closed) return { ok: false, reason: 'voting is closed' };
      if (p.votes[member]) return { ok: false, reason: 'already voted (one vote per member)' };
      if (!['yes', 'no', 'abstain'].includes(choice)) return { ok: false, reason: 'choice must be yes, no or abstain' };
      p.votes[member] = { choice, weight: reg.get(member) };
      log({ type: 'role', id: member }, 'dao_vote', { id, choice });
      return { ok: true };
    },
    close(id) { const p = proposals.get(id); if (!p) throw new InvalidInput(`no proposal ${id}`); p.closed = true; const s = status(p); log({ type: 'system', id: 'dao' }, 'dao_closed', { id, status: s }); return s; },
    veto(id, { by, reason }) { const p = proposals.get(id); if (!p) throw new InvalidInput(`no proposal ${id}`); return human.veto({ by, subject: { dao: p.hash }, reason }); },
    status(id) { const p = proposals.get(id); return p ? status(p) : null; },
    execute(id) {
      const p = proposals.get(id);
      log({ type: 'system', id: 'dao' }, 'live_action_blocked', { capability: 'live.governance_execute', proposal: id });
      return Object.freeze({ performed: false, status: 'DISABLED', proposalStatus: p ? status(p) : null, reason: DAO_NOTE });
    },
    list: () => [...proposals.values()].map((p) => ({ id: p.id, title: p.title, hash: p.hash, status: status(p), votes: Object.keys(p.votes).length })),
    note: DAO_NOTE,
  };
}
