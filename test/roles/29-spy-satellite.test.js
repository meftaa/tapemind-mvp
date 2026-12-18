// Contract and behaviour tests for role 29 (spy-satellite). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('spy-satellite', [
  ["reports public ecosystem events within a rate limit; personal tracking refused", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.ok(r.events.every((e) => e.public)); assert.ok(r.events.length <= 5); const p = await run({ person: 'someone' }); assert.ok(JSON.stringify(p).match(/refus/i)); }]
]);
