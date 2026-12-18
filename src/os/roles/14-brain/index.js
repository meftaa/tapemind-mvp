// Role 14 — Brain (P1, LLM-assisted -> deterministic planner). Breaks a goal into bounded tasks with
// dependencies, owning roles and the human approvals each needs. The plan is a proposal: Main runs only
// what is allowed, and every high-impact step still waits for a named human.
import { propose } from '../_shared.js';

export const STANDARD_PLAN = Object.freeze([
  { id: 'translate', role: 'translator', deps: [], approval: null, output: 'draft policy + questions' },
  { id: 'policy-approval', role: 'HUMAN', deps: ['translate'], approval: 'policy', output: 'named human approval of the exact policy hash' },
  { id: 'candidates', role: 'architect', deps: ['policy-approval'], approval: null, output: 'up to 100 untrusted candidates' },
  { id: 'optimize', role: 'nand', deps: ['candidates'], approval: null, output: 'NAND-only optimised candidates' },
  { id: 'compare', role: 'arena', deps: ['optimize'], approval: null, output: 'sandbox comparison (advisory)' },
  { id: 'verify', role: 'verifier', deps: ['compare'], approval: null, output: 'exhaustive local verification of the pick' },
  { id: 'gate', role: 'guardian', deps: ['verify'], approval: 'release', output: 'BLOCKED or ELIGIBLE_LIVE_ACTION_DISABLED' },
  { id: 'record', role: 'audit-trail', deps: ['gate'], approval: null, output: 'evidence + local export' },
  { id: 'learn', role: 'evolver', deps: ['record'], approval: null, output: 'learning proposal only' },
]);

export async function run(input, ctx) {
  const goal = String(input.goal ?? '').slice(0, 2000);
  const unknowns = [];
  if (!goal) unknowns.push('No goal was given.');
  if (!/(pay|amount|spend|cap|limit|allow|পরিমাণ|সীমা|অনুমতি)/i.test(goal)) unknowns.push('The goal does not look like a supported spending/limit policy; the translator will ask clarifying questions.');
  const tasks = STANDARD_PLAN.map((t) => ({ ...t, bounded: true, maxVariants: t.id === 'candidates' ? Math.min(input.maxVariants ?? 100, 100) : undefined }));
  return propose(ctx, 'plan', { goal, limits: input.limits ?? {}, tasks, unknowns, liveSteps: 'none: release, tape-out, deployment and funds movement are disabled in this build' }, { basis: ['standard TapeMind lifecycle template'], requires: ['main-orchestrator', 'named-human-approvals'] });
}

export async function example() { return { goal: 'Allow a payment only when the amount is at most the cap' }; }
