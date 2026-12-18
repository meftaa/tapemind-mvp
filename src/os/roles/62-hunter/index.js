// Role 62 — Hunter (P2, LLM-assisted -> deterministic, human control). Finds grants and bounties in a
// fixture, checks terms, eligibility and scam signs. It never signs or applies on anyone's behalf.
import { propose } from '../_shared.js';
import { WALLET_SECRET_WORDS } from '../../kernel/secret-words.js';

const SCAM = [[WALLET_SECRET_WORDS, 'asks for wallet recovery words or a key'], [/airdrop|free money|guaranteed/i, 'too-good-to-be-true wording']];

export async function run(input, ctx) {
  const items = ctx.fixture('bounties').bounties.map((b) => {
    const signs = SCAM.filter(([re]) => re.test(`${b.title} ${b.terms}`)).map(([, s]) => s);
    if (b.requiresSignature) signs.push('requires a wallet signature to claim');
    const eligible = b.eligibility.includes('anyone') || (input.eligibility ?? []).some((e) => b.eligibility.includes(e));
    return { id: b.id, title: b.title, reward: b.reward, terms: b.terms, eligible, scamSigns: signs, verdict: signs.length ? 'AVOID' : eligible ? 'WORTH_A_LOOK' : 'NOT_ELIGIBLE' };
  });
  return propose(ctx, 'opportunities', { items, signed: false, applied: false }, { requires: ['human-review'] });
}

export async function example() { return {}; }
