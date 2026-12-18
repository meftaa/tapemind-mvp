// Contract and behaviour tests for role 63 (sniper). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('sniper', [
  ["models order execution; autonomous or live trading is DISABLED", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.filled, 8); assert.equal(r.simulated, true); await run({ autonomous: true }); assert.equal(liveBlocked(sb, 'live.trade'), 1); }]
]);
