// Role 21 — Wizard (P2, LLM-assisted -> deterministic proposer, sandbox). Proposes approaches for a hard
// circuit task (which construction choices to try first and why). Every proposal must go through the
// Architect/NAND compiler, Arena and Verifier; the Wizard checks nothing itself.
import { propose, normalizePolicy, SPEND_CAP_POLICY } from '../_shared.js';
import { VARIANT_AXES } from '../../circuit/compiler.js';

export async function run(input, ctx) {
  const p = normalizePolicy(input.policy);
  const cmpRules = p.rules.filter((r) => r.flag === undefined).length;
  const ideas = [
    { approach: 'Try mux-chain comparators first', why: 'often fewer gates for small fixed-width compares', options: { cmpStyle: 'mux-chain' } },
    { approach: 'Use a tree combine for many rules', why: 'lower logic depth when 3+ rules are combined', options: { combineStyle: 'tree' } },
    { approach: 'Use xnor-and equality', why: 'shares XOR structure with comparators', options: { eqStyle: 'xnor-and' } },
  ].filter((i, k) => k !== 1 || p.rules.length >= 3);
  return propose(ctx, 'approach', { ruleCount: p.rules.length, comparatorRules: cmpRules, axes: VARIANT_AXES, ideas }, { basis: ['construction heuristics'], requires: ['architect', 'arena', 'verifier'] });
}

export async function example() { return { policy: SPEND_CAP_POLICY }; }
