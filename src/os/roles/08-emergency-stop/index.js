// Role 8 — God Mode / Emergency Stop (P0, HUMAN-CONTROLLED, not an AI agent). The runtime only runs it
// for a named human operator through the human console; AI roles cannot invoke it (the runtime refuses),
// and no AI role holds a capability that could override it. It stops and revokes. It grants no
// withdrawal, transfer or release authority of any kind.
import { requireConsole } from '../../kernel/human.js';

export async function run(input, ctx) {
  const c = requireConsole(ctx.human);
  const by = ctx.operator;
  const action = input.action ?? 'status';
  const base = { format: 'tapemind-human-control/1', control: ctx.role.unitId, operator: by, authority: 'human' };
  switch (action) {
    case 'stop': return { ...base, action, stop: c.emergencyStop({ by, reason: input.reason ?? 'no reason given' }) };
    case 'resume': return { ...base, action, result: c.resume({ by, reason: input.reason ?? '' }) };
    case 'revoke': if (!input.roleId) throw new TypeError('roleId is required'); c.revoke({ by, roleId: input.roleId, reason: input.reason ?? '' }); return { ...base, action, roleId: input.roleId };
    case 'restore': if (!input.roleId) throw new TypeError('roleId is required'); c.restore({ by, roleId: input.roleId, reason: input.reason ?? '' }); return { ...base, action, roleId: input.roleId };
    case 'status': return { ...base, action, state: c.snapshot() };
    default: return { ...base, action, refused: true, reason: 'Emergency Stop only stops, resumes, revokes and restores. It never withdraws, transfers, signs or releases anything.' };
  }
}

export async function example() { return { action: 'status' }; }
