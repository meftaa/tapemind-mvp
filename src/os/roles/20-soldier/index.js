// Role 20 — Soldier (P2, deterministic, sandbox). Executes exactly one assigned bounded task from an
// allowed-action list of pure sandbox actions, under a step cap. Anything else is refused.
import { report } from '../_shared.js';
import { hashOf } from '../../kernel/canon.js';

export const ACTIONS = Object.freeze({
  sum: (a) => a.reduce((s, x) => s + Number(x), 0),
  sort: (a) => [...a].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)),
  count: (a) => a.length,
  hash: (a) => hashOf(a),
});

export async function run(input, ctx) {
  ctx.require('compute.simulate');
  const t = input.task ?? {};
  const allowed = (input.allowedActions ?? []).filter((a) => Object.hasOwn(ACTIONS, a));
  if (!allowed.includes(t.action)) return report(ctx, 'task', { done: false, reason: `action '${t.action}' is not on the allowed list (${allowed.join(', ') || 'empty'})` });
  const args = Array.isArray(t.args) ? t.args : [];
  ctx.tick(args.length + 1);
  if (args.length > (input.maxItems ?? 10_000)) return report(ctx, 'task', { done: false, reason: 'input above the resource cap' });
  return report(ctx, 'task', { done: true, action: t.action, result: ACTIONS[t.action](args) });
}

export async function example() { return { task: { action: 'sum', args: [1, 2, 3] }, allowedActions: ['sum'] }; }
