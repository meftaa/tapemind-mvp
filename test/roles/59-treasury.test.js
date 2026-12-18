// Contract and behaviour tests for role 59 (treasury). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('treasury', [
  ["M-of-N grant register with distinct human operators; payout is DISABLED", async ({ sb, run, example }) => { const p = await run({ action: 'propose-grant', grant: { to: 'sim:vendor', amount: 10 }, required: 2 }); assert.equal(p.grant.status, 'PENDING'); const same = await run({ action: 'approve', id: p.grant.id }); assert.equal(same.grant.status, 'PENDING'); const other = await sb.runtime.invoke('treasury', { action: 'approve', id: p.grant.id }, { human: { by: 'Second Operator' } }); assert.equal(other.grant.status, 'APPROVED_IN_REGISTER'); const pay = await run({ action: 'payout', id: p.grant.id }); assert.equal(pay.result.status, 'DISABLED'); assert.equal(liveBlocked(sb, 'live.payment'), 1); }]
]);
