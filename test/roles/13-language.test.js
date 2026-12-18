// Contract and behaviour tests for role 13 (language). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('language', [
  ["keeps numbers and operators and flags words it cannot translate", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.content.preserved, true); assert.equal(r.content.needsHumanTranslator, true); const en = await run({ text: 'অনুমতি যখন পরিমাণ <= ১৫', target: 'en' }); assert.equal(en.content.preserved, true); assert.ok(en.content.untranslated.length > 0); assert.match(en.content.text, /<=/); }]
]);
