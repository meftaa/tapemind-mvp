// Role 56 — Phoenix (P2, deterministic, human control). Plans restarts of failed NON-FINANCIAL
// simulated services with a restart limit and idempotency keys. Financial services, or services over
// their limit, are escalated to a human instead.
import { report } from '../_shared.js';
import { hashOf } from '../../kernel/canon.js';

export async function run(input, ctx) {
  ctx.require('compute.simulate');
  const max = Math.min(input.maxRestarts ?? 3, 5);
  const plan = (input.services ?? []).slice(0, 50).map((s) => {
    if (s.state !== 'failed') return { name: s.name, action: 'NONE' };
    if (s.financial) return { name: s.name, action: 'ESCALATE_TO_HUMAN', reason: 'financial service: never restarted automatically' };
    if ((s.restarts ?? 0) >= max) return { name: s.name, action: 'ESCALATE_TO_HUMAN', reason: `restart limit ${max} reached` };
    return { name: s.name, action: 'RESTART_SIMULATED', idempotencyKey: hashOf({ name: s.name, attempt: (s.restarts ?? 0) + 1 }).slice(0, 18) };
  });
  ctx.state.set('lastPlan', plan);
  return report(ctx, 'restart-plan', { plan, simulated: true });
}

export async function example() { return { services: [{ name: 'watcher', state: 'failed', restarts: 0 }, { name: 'executor', state: 'failed', financial: true }] }; }
