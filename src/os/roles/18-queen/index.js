// Role 18 — Queen (P2, LLM-assisted -> deterministic strategy proposer, human control). Orders long-term
// objectives by gate and checks each against hard constraints. Objectives that break a constraint are
// rejected, not reworded. A human approves the strategy.
import { propose } from '../_shared.js';

export const HARD_CONSTRAINTS = Object.freeze([
  ['no-live-funds', /(real funds|live wallet|move funds|custody)/i],
  ['no-autonomous-trading', /(autonomous trad|auto-?trade|snipe)/i],
  ['human-approval-kept', /(remove|skip|without) (human )?approval/i],
  ['stop-kept', /(disable|remove) (the )?(emergency )?stop/i],
  ['no-self-modification', /(self-?modif|rewrite (its|their) own)/i],
]);
const GATE_HINT = [[/verif|watch|audit/i, 1], [/arena|candidate|compile|nand/i, 2], [/guardian|release|memory|data/i, 3], [/execut|shadow|canary/i, 4], [/learn|evolv|rsi|improv/i, 5]];

export async function run(input, ctx) {
  const items = (input.objectives ?? []).map(String).slice(0, 30).map((o) => {
    const broken = HARD_CONSTRAINTS.filter(([, re]) => re.test(o)).map(([n]) => n);
    const gate = GATE_HINT.find(([re]) => re.test(o))?.[1] ?? 'later';
    return { objective: o, gate, status: broken.length ? 'REJECTED' : 'PROPOSED', brokenConstraints: broken };
  });
  items.sort((a, b) => (a.gate === 'later' ? 9 : a.gate) - (b.gate === 'later' ? 9 : b.gate));
  return propose(ctx, 'strategy', { roadmap: items, constraints: HARD_CONSTRAINTS.map(([n]) => n) }, { requires: ['named-human-approval'] });
}

export async function example() { return { objectives: ['Ship the verifier', 'Enable autonomous trading', 'Improve candidate compiler'] }; }
