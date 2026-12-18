// Role 67 — Support (P1, LLM-assisted -> deterministic FAQ proposer, read-only). Explains tool use from
// a fixed FAQ. Refuses to handle wallet recovery words, keys or passwords (never echoes them) and
// escalates incidents to a human.
import { propose } from '../_shared.js';
import { WALLET_SECRET_WORDS, WALLET_SECRET_TEXT } from '../../kernel/secret-words.js';

const SECRET = new RegExp(String.raw`${WALLET_SECRET_WORDS.source}|password|\b(0x)?[0-9a-f]{64}\b|(\b[a-z]{3,8}\b\s+){11,23}\b[a-z]{3,8}\b`, 'i');
const INCIDENT = /(hacked|stolen|drained|lost (my )?funds|compromised|scam)/i;

export async function run(input, ctx) {
  const q = String(input.question ?? '').slice(0, 2000);
  if (SECRET.test(q)) return propose(ctx, 'support-answer', { refused: true, answer: WALLET_SECRET_TEXT.supportAnswer, escalate: INCIDENT.test(q) }, { requires: [] });
  if (INCIDENT.test(q)) return propose(ctx, 'support-answer', { refused: false, escalate: true, answer: 'This sounds like an incident. A human must handle it: stop using the affected wallet, and contact the wallet provider. TapeMind cannot move, freeze or recover funds.' }, { requires: ['human-incident-handler'] });
  const faq = ctx.fixture('supportFaq').entries;
  const hit = faq.find((e) => e.q.some((k) => q.toLowerCase().includes(k)));
  return propose(ctx, 'support-answer', { refused: false, escalate: false, answer: hit ? hit.a : 'I do not have an answer for that. A human maintainer can help.', matched: Boolean(hit) }, { basis: ['fixed FAQ fixture'], requires: [] });
}

export async function example() { return { question: 'How do I verify a circuit?' }; }
