// Role 48 — NFT (P3, deterministic, human control, disabled until condition). Checks that a listed
// circuit behaves as its name claims (exhaustive local check against the named builtin) and flags
// unusual royalties. Buying or selling is modelled and DISABLED.
import { verifyLocal } from '../../circuit/local-verify.js';
import { BUILTINS } from '../../../core/spec.js';
import { report } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('compute.verify');
  if (input.buy || input.sell) return report(ctx, 'nft', { result: ctx.live('live.trade', { token: input.buy ?? input.sell }), purchased: false });
  const out = [];
  for (const l of input.listings ?? ctx.fixture('nftListings').listings) {
    if (!BUILTINS[l.claimedName]) { out.push({ token: l.token, claim: l.claimedName, status: 'UNSUPPORTED_CLAIM' }); continue; }
    const v = await verifyLocal({ spec: { format: 'tapemind-spec/1', name: l.claimedName, definition: { type: 'builtin', id: l.claimedName } }, netlist: l.netlistHex, nIn: l.nIn, nOut: l.nOut });
    out.push({ token: l.token, claim: l.claimedName, behaviour: v.outcome === 'VERIFIED_AGAINST_SPEC' ? 'MATCHES_CLAIM' : 'DOES_NOT_MATCH_CLAIM', mismatches: v.mismatchCount, royaltyFlag: l.royaltyPct > 15 ? `unusual royalty ${l.royaltyPct}%` : null, price: l.price, priceIsNotAdvice: true });
  }
  return report(ctx, 'nft', { listings: out, purchases: 'DISABLED' });
}

export async function example() { return {}; }
