// Contract and behaviour tests for role 41 (clone). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('clone', [
  ["clones only with minimal permissions, disabled until a human approves; never a human control", async ({ sb, run, example }) => { const ex = await example(); const r = await run(ex); assert.equal(r.clone.status, 'DRAFT_DISABLED'); assert.equal(r.clone.sharesStateWithSource, false); const h = await run({ source: 'emergency-stop' }); assert.equal(h.created, false); const a = sb.human.approve({ by: OPERATOR, scope: 'clone-enable', subject: r.clone.status === 'DRAFT_DISABLED' ? (({ status, ...c }) => c)(r.clone) : r.clone }); const e = await run({ ...ex, approval: a }); assert.equal(e.clone.status, 'ENABLED_IN_SANDBOX_ONLY'); }]
]);
