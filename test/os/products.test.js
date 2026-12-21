// OS-P: the named products as distinct local components. TapeAudit, RelayWatch, TapeTrust, Audit Trail
// export, Self-healing. These are local re-implementations, not integrations with the owner's own
// projects of the same names (not supplied). Offline and deterministic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeManifest, auditFiles } from '../../src/os/products/tapeaudit.js';
import { assessRelays, rotateEndpoint } from '../../src/os/products/relaywatch.js';
import { createTapeTrust, DEFAULT_WEIGHTS } from '../../src/os/products/tapetrust.js';
import { exportAuditTrail, verifyExport, publishAuditTrail } from '../../src/os/products/audit-export.js';
import { detectAndPropose, applyProposal } from '../../src/os/products/selfheal.js';
import { createVersionStore } from '../../src/os/circuit/versions.js';
import { fixture } from '../../src/os/fixtures/data.js';
import { bootEnrolledSandbox as bootSandbox } from './enrolled.js';
import { exampleCandidate, SPEND_CAP_POLICY } from '../../src/os/roles/_shared.js';

const OP = 'Test Operator';
const NOW = '2026-01-01T00:15:00.000Z';

test('OS-P1 TapeAudit checks hash, source, retention and availability separately, plus evidence presence', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tm-audit-'));
  try {
    writeFileSync(join(root, 'a.bin'), 'alpha'); writeFileSync(join(root, 'b.bin'), 'beta');
    const m = makeManifest(root, ['a.bin', 'b.bin', 'gone.bin'], { retainUntil: '2027-01-01T00:00:00Z' });
    m.files.push({ path: '../escape.txt', sha256: null, source: 'x' });
    m.files[1].retainUntil = '2025-01-01T00:00:00Z';
    writeFileSync(join(root, 'a.bin'), 'changed');
    const sb = await bootSandbox({ clockStart: NOW });
    await sb.runtime.invoke('verifier', { policy: SPEND_CAP_POLICY, netlistHex: exampleCandidate().netlistHex });
    const r = auditFiles({ root, manifest: m, nowIso: NOW, evidenceEntries: sb.evidence.entries() });
    const by = Object.fromEntries(r.files.map((f) => [f.path, f]));
    assert.equal(by['a.bin'].hash, 'MISMATCH'); assert.equal(by['a.bin'].availability, 'PRESENT'); assert.equal(by['a.bin'].retention, 'WITHIN_RETENTION');
    assert.equal(by['b.bin'].hash, 'MATCH'); assert.equal(by['b.bin'].retention, 'RETENTION_EXPIRED');
    assert.equal(by['gone.bin'].availability, 'MISSING');
    assert.equal(by['../escape.txt'].availability, 'REJECTED_PATH');
    assert.deepEqual(r.evidencePresence.map((e) => e.present), [true, false, false]);
    assert.equal(r.overall, 'ATTENTION');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('OS-P2 RelayWatch reads fixtures, proposes a reroute only to an allow-listed healthy relay, never rotates', () => {
  const r = assessRelays(fixture('relays'));
  const h = Object.fromEntries(r.relays.map((x) => [x.relay, x.health]));
  assert.equal(h['sim-relay-a'], 'HEALTHY'); assert.equal(h['sim-relay-b'], 'STALE');
  const f = r.failover.find((x) => x.from === 'sim-relay-b');
  assert.equal(f.action, 'PROPOSE_REROUTE'); assert.equal(f.proposal.to, 'sim-relay-a'); assert.equal(f.proposal.automatic, false);
  const blocked = assessRelays({ relays: [{ relay: 'x', allowListed: true, samples: [{ t: NOW, headBlock: 1, relayBlock: 1, errorRate: 0, latencyMs: 10, blocked: true }] }, ...fixture('relays').relays] });
  assert.equal(blocked.failover.find((x) => x.from === 'x').action, 'ESCALATE_TO_HUMAN');
  const none = assessRelays({ relays: [fixture('relays').relays[1]] });
  assert.equal(none.failover[0].action, 'FAIL_CLOSED_ESCALATE');
  const single = assessRelays({ relays: [{ relay: 's', allowListed: true, samples: [{ t: NOW, headBlock: 5, relayBlock: 5, errorRate: 0.5, latencyMs: 10 }] }] });
  assert.equal(single.relays[0].health, 'SUSPECT_SINGLE_SAMPLE'); assert.equal(single.relays[0].alert, false);
  assert.equal(assessRelays({ relays: [{ relay: 'e', samples: [] }] }).relays[0].health, 'UNKNOWN');
  assert.equal(rotateEndpoint().status, 'DISABLED');
});

test('OS-P3 TapeTrust scores local evidence with provenance; weights change only with a human approval', async () => {
  const sb = await bootSandbox({ clockStart: NOW });
  const tt = createTapeTrust({ human: sb.human });
  const c = exampleCandidate();
  const v = (await sb.runtime.invoke('verifier', { policy: SPEND_CAP_POLICY, netlistHex: c.netlistHex })).verification;
  const s = tt.summarize({ subject: { netlistSha256: v.netlistSha256 }, verification: v, relays: assessRelays(fixture('relays')) });
  assert.equal(s.parts.find((p) => p.id === 'verification').earned, DEFAULT_WEIGHTS.verification);
  assert.ok(s.parts.find((p) => p.id === 'verification').provenance.hash);
  assert.equal(s.parts.find((p) => p.id === 'guardian').provenance.kind, 'missing');
  assert.equal(s.attestation.signed, false); assert.equal(s.attestation.published, false); assert.equal(s.notASafetyVerdict, true);
  const w = { verification: 50, watcher: 20, guardian: 20, audit: 5, relays: 5 };
  assert.equal(tt.updateWeights(w, null).ok, false);
  const forgedScope = sb.human.approve({ by: OP, scope: 'policy', subject: w });
  assert.equal(tt.updateWeights(w, forgedScope).ok, false);
  const ok = sb.human.approve({ by: OP, scope: 'trust-update', subject: w });
  assert.equal(tt.updateWeights(w, ok).ok, true);
  const bad = { verification: 90, watcher: 20, guardian: 0, audit: 0, relays: 0 };
  assert.equal(tt.updateWeights(bad, sb.human.approve({ by: OP, scope: 'trust-update', subject: bad })).ok, false);
});

test('OS-P4 Audit Trail exports a verifiable local file; tampering is detected; publication is DISABLED', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tm-exp-'));
  try {
    const sb = await bootSandbox({ clockStart: NOW });
    await sb.runtime.invoke('brain', { goal: 'allow payment when amount is at most cap' });
    const file = join(dir, 'audit.json');
    const b = exportAuditTrail(sb.evidence, { file, by: OP });
    assert.equal(verifyExport(file).ok, true); assert.equal(verifyExport(b).ok, true);
    const t = JSON.parse(readFileSync(file, 'utf8')); t.entries[0].event = 'forged'; writeFileSync(file, JSON.stringify(t));
    assert.equal(verifyExport(file).ok, false);
    const p = publishAuditTrail(); assert.equal(p.performed, false); assert.equal(p.status, 'DISABLED');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('OS-P5 Self-healing detects simulated failures and proposes; nothing applies without a human approval', async () => {
  const sb = await bootSandbox({ clockStart: NOW });
  await sb.runtime.invoke('main', { tasks: [{ id: 'x', role: 'architect', input: { policy: { bad: true } } }] });
  const sh = detectAndPropose({ relayReport: assessRelays(fixture('relays')), evidenceEntries: sb.evidence.entries() });
  assert.ok(sh.findings.some((f) => f.kind === 'relay')); assert.ok(sh.findings.some((f) => f.kind === 'role_failed'));
  assert.ok(sh.proposals.every((p) => p.automatic === false && p.proposalHash));
  const reroute = sh.proposals.find((p) => p.type === 'reroute');
  const routing = { active: 'sim-relay-b' };
  assert.equal(applyProposal({ proposal: reroute, approval: null, human: sb.human, routing }).status, 'NEEDS_HUMAN_APPROVAL');
  assert.equal(routing.active, 'sim-relay-b');
  const a = sb.human.approve({ by: OP, scope: 'reroute', subject: reroute.proposalHash });
  assert.equal(applyProposal({ proposal: { ...reroute, to: 'sim-relay-c' }, approval: a, human: sb.human, routing }).status, 'REJECTED');
  assert.equal(applyProposal({ proposal: reroute, approval: a, human: sb.human, routing, live: true }).status, 'DISABLED');
  assert.equal(applyProposal({ proposal: reroute, approval: a, human: sb.human, routing }).status, 'SANDBOX_ROUTING_UPDATED');
  assert.equal(routing.active, 'sim-relay-a');
});

test('OS-P6 Self-healing rollback is a sandbox pointer move that needs approval and forces re-verification', async () => {
  const sb = await bootSandbox({ clockStart: NOW });
  const vs = createVersionStore();
  vs.add({ netlistSha256: 'n1', specHash: 's' }); vs.markVerified(1, 'r1');
  vs.add({ netlistSha256: 'n2', specHash: 's' }); vs.markVerified(2, 'r2');
  const elig = (n) => ({ decision: 'ELIGIBLE_LIVE_ACTION_DISABLED', subject: { netlistSha256: n } });
  vs.promote(1, { guardianDecision: elig('n1'), approvalCheck: { ok: true } });
  vs.promote(2, { guardianDecision: elig('n2'), approvalCheck: { ok: true } });
  const sh = detectAndPropose({ watch: { overall: 'WARNING', checks: [{ id: 'impl', state: 'WARNING', detail: 'mismatch' }] }, versions: vs });
  const rb = sh.proposals.find((p) => p.type === 'rollback');
  assert.ok(rb, JSON.stringify(sh.proposals));
  assert.equal(applyProposal({ proposal: rb, approval: null, human: sb.human, versions: vs }).status, 'NEEDS_HUMAN_APPROVAL');
  const a = sb.human.approve({ by: OP, scope: 'rollback', subject: rb.proposalHash });
  const r = applyProposal({ proposal: rb, approval: a, human: sb.human, versions: vs });
  assert.equal(r.status, 'SANDBOX_ROLLBACK_DONE_REVERIFY_REQUIRED');
  assert.equal(vs.active(), 1); assert.equal(vs.get(1).reverifyRequired, true);
});
