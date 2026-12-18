// Contract and behaviour tests for role 60 (banker). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('banker', [
  ["models loan schedules only; lending is DISABLED", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.ok(r.payment > 0); assert.equal(r.schedule.at(-1).balance, 0); await assert.rejects(run({ principal: -1, ratePct: 5, months: 12 })); const l = await run({ lend: true }); assert.equal(l.lent, false); assert.equal(liveBlocked(sb, 'live.funds'), 1); }]
]);
