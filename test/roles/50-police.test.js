// Contract and behaviour tests for role 50 (police). Offline and deterministic.
import { roleSuite, assert, liveBlocked, OPERATOR, SPEND_CAP_POLICY, exampleCandidate } from './_harness.js';

roleSuite('police', [
  ["recommends restrictions from evidence but never applies them", async ({ sb, run, example }) => { for (let i = 0; i < 3; i++) await sb.runtime.invoke('main', { tasks: [{ id: 'x', role: 'treasury' }] }); const r = await run({}); assert.ok(r.recommendations.length > 0); assert.equal(r.automaticPermissionChange, false); const a = await run({ apply: true }); assert.equal(a.applied.status, 'DISABLED'); assert.equal(sb.human.isRevoked('tapemind.role.15.main'), false); }]
]);
