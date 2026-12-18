// Contract and behaviour tests for role 12 (translator). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('translator', [
  ["English and Bangla goals give the same draft rule, never certified", async ({ sb, run, example }) => { const en = await run({ goal: 'Allow a payment only when the amount is at most the cap' }); const bn = await run({ goal: 'পেমেন্টের পরিমাণ সীমা এর বেশি না হলে অনুমতি দাও' }); assert.equal(en.content.detectedLanguage, 'en'); assert.equal(bn.content.detectedLanguage, 'bn'); assert.deepEqual(en.content.draftPolicy.rules, bn.content.draftPolicy.rules); assert.equal(en.content.certified, false); }],
  ["ambiguous or out-of-range goals produce questions and no policy", async ({ sb, run, example }) => { const a = await run({ goal: 'make it nice' }); assert.equal(a.content.draftPolicy, null); assert.ok(a.content.clarifyingQuestions.length >= 2); const b = await run({ goal: 'allow payment if amount is at most ৫০০' }); assert.equal(b.content.draftPolicy, null); assert.ok(b.content.clarifyingQuestions.some((q) => /500/.test(q))); }]
]);
