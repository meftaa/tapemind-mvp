// Role 54 — Peace (P3, LLM-assisted -> deterministic proposer, human control). Suggests ways to resolve
// a disagreement between roles. A disagreement about safety is never resolved by a role: it always
// escalates to a human.
import { propose } from '../_shared.js';

export async function run(input, ctx) {
  const c = input.conflict ?? {};
  const safety = c.safetyRelated === true || /(safety|guardian|stop|funds|release|permission)/i.test(String(c.issue ?? ''));
  const options = safety ? [] : ['Re-run both roles on the same pinned inputs and compare.', 'Ask the deterministic check that covers the disputed point.', 'Ask a human to choose.'];
  return propose(ctx, 'resolution-options', { parties: c.parties ?? [], issue: String(c.issue ?? '').slice(0, 300), escalateToHuman: safety, options }, { requires: ['human-decision'] });
}

export async function example() { return { conflict: { parties: ['arena', 'energy'], issue: 'which candidate to prefer' } }; }
