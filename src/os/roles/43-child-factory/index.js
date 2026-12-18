// Role 43 — Child Factory (P3, deterministic, human control, disabled until condition). Creates
// short-lived child worker DESCRIPTORS (not processes) only under a human-approved child-worker policy:
// fixed purpose, step budget, scope that is a subset of safe sandbox capabilities, and an expiry of at
// most one hour. A child asking for a live or human capability, or for invoke/write rights, is refused.
import { report } from '../_shared.js';
import { isLive, isHumanOnly } from '../../kernel/permissions.js';

const SAFE = new Set(['read.spec', 'read.netlist', 'read.fixtures', 'compute.verify', 'compute.simulate', 'write.report']);

export async function run(input, ctx) {
  const c = input.child ?? {};
  const problems = [];
  if (typeof c.purpose !== 'string' || c.purpose.length < 3) problems.push('purpose is required');
  if (!Number.isInteger(c.stepBudget) || c.stepBudget < 1 || c.stepBudget > 1_000_000) problems.push('stepBudget must be 1..1000000');
  if (!Number.isInteger(c.expiresInMs) || c.expiresInMs < 1 || c.expiresInMs > 3600_000) problems.push('expiresInMs must be at most one hour');
  for (const cap of c.scope ?? []) if (isLive(cap) || isHumanOnly(cap)) problems.push(`'${cap}' can never be given to a child`); else if (!SAFE.has(cap)) problems.push(`'${cap}' is outside the child-worker policy`);
  if (problems.length) return report(ctx, 'child-worker', { created: false, problems });
  const appr = ctx.approvalOk(input.approval, { scope: 'child-worker-policy', subject: c });
  if (!appr.ok) return report(ctx, 'child-worker', { created: false, problems: [`needs a human-approved child-worker policy: ${appr.reason}`] });
  const desc = { id: `child-${ctx.state.keys().length + 1}`, purpose: c.purpose, scope: c.scope ?? [], stepBudget: c.stepBudget, expiresAt: new Date(ctx.nowMs() + c.expiresInMs).toISOString(), parent: ctx.role.unitId, environment: 'sandbox' };
  ctx.state.set(desc.id, desc);
  ctx.log('child_created', { id: desc.id, expiresAt: desc.expiresAt });
  return report(ctx, 'child-worker', { created: true, descriptor: desc });
}

export async function example() { return { child: { purpose: 'check one candidate', stepBudget: 1000, expiresInMs: 600_000, scope: ['compute.verify'] } }; }
