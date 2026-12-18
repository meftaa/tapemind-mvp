// Role 61 — Farmer (P3, LLM-assisted -> deterministic, human control, disabled until condition). Yield
// research with risk disclosure from fixture pools. Very high yields are flagged as likely unsustainable
// or unsafe. No deposits (modelled and DISABLED), no yield promises.
import { propose } from '../_shared.js';

export async function run(input, ctx) {
  if (input.deposit) return propose(ctx, 'yield-research', { refused: true, result: ctx.live('live.funds', { kind: 'deposit' }) }, { requires: [] });
  const pools = ctx.fixture('pools').pools.map((p) => ({ pool: p.pool, aprPct: p.aprPct, risks: p.risks.length ? p.risks : ['unknown: no risk information published'], flags: [...(p.aprPct > 100 ? ['APR above 100%: likely unsustainable or a scam'] : []), ...(p.tvl < 10_000 ? ['very small pool'] : [])] }));
  return propose(ctx, 'yield-research', { pools, promisesReturns: false, disclaimer: 'Past or advertised yields are not a promise. Not financial advice.' }, { requires: ['human-review', 'risk-review'] });
}

export async function example() { return {}; }
