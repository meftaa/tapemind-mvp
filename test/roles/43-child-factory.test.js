// Contract and behaviour tests for role 43 (child-factory). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('child-factory', [
  ["creates short-lived scoped children only under a human-approved policy", async ({ sb, run, example }) => { const child = { purpose: 'count gates', scope: ['compute.simulate'], stepBudget: 1000, expiresInMs: 600000 }; const no = await run({ child }); assert.equal(no.created, false); const bad = await run({ child: { ...child, scope: ['live.tx'] } }); assert.ok(bad.problems.some((p) => /never/.test(p))); const a = sb.human.approve({ by: OPERATOR, scope: 'child-worker-policy', subject: child }); const ok = await run({ child, approval: a }); assert.equal(ok.created, true); assert.equal(ok.descriptor.environment, 'sandbox'); }]
]);
