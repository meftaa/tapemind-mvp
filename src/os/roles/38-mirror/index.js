// Role 38 — Mirror (P2, LLM-assisted -> deterministic, human control). Compares role proposals with
// approved human decisions to show where the system disagrees with its owner. Needs explicit consent;
// personal fields are stripped before comparison.
import { propose } from '../_shared.js';

const PERSONAL = ['name', 'email', 'phone', 'address', 'by', 'operator'];
const strip = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => !PERSONAL.includes(String(k).toLowerCase())));

export async function run(input, ctx) {
  if (input.consent !== true) return propose(ctx, 'mirror', { compared: 0, refused: true, reason: 'Mirror needs explicit consent to use recorded human decisions.' }, { requires: ['human-consent'] });
  const human = (input.humanDecisions ?? []).map(strip);
  const props = (input.proposals ?? []).map(strip);
  const diffs = [];
  for (const h of human) { const p = props.find((x) => x.subject === h.subject); if (p && p.decision !== h.decision) diffs.push({ subject: h.subject, proposal: p.decision, human: h.decision }); }
  return propose(ctx, 'mirror', { compared: human.length, disagreements: diffs, personalFieldsStripped: PERSONAL }, { requires: ['human-review'] });
}

export async function example() { return { consent: true, humanDecisions: [{ subject: 's1', decision: 'deny', by: 'X' }], proposals: [{ subject: 's1', decision: 'allow' }] }; }
