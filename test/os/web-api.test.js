import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAppServer } from '../../scripts/serve.js';
import { localise } from '../../src/os/roles/13-language/index.js';
import { bootSandbox } from '../../src/os/boot.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

async function withServer(fn) {
  const srv = createAppServer();
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    return await fn(base);
  } finally {
    srv.close();
  }
}

test('web API: /api/os/overview reports 73 roles, open items and disabled live actions', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/api/os/overview`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.liveActions, 'DISABLED');
    assert.equal(data.counts.roles, 73);
    assert.equal(data.counts.byMode.deterministic, 42);
    assert.equal(data.counts.byMode['llm-assisted'], 27);
    assert.equal(data.counts.byMode['human-controlled'], 4);
    assert.deepEqual(Object.keys(data.counts.byGate), [
      'Gate 1',
      'Gate 2',
      'Gate 3',
      'Gate 4',
      'Gate 5',
      'Later (unnumbered)',
    ]);
    for (const badKey of ['1', '2', '3', '4', '5', 'later']) {
      assert.equal(Object.hasOwn(data.counts.byGate, badKey), false, `byGate must not include spurious key '${badKey}'`);
    }
    const gateValues = Object.values(data.counts.byGate);
    assert.ok(gateValues.every((v) => Number.isInteger(v) && v > 0), 'every gate count must be a positive integer');
    assert.equal(gateValues.reduce((sum, v) => sum + v, 0), 73);
    assert.ok(data.openItems.some((i) => i.id === 'factory-mismatch' && i.severity === 'UNRESOLVED'));
    assert.ok(data.openItems.some((i) => i.id === 'live-warnings' && i.severity === 'UNRESOLVED'));
    assert.ok(data.openItems.some((i) => i.id === 'date-discrepancy' && i.severity === 'UNRESOLVED'));
  });
});

test('web API: /api/os/roles returns all 73 manifests and /api/os/role executes a unit', async () => {
  await withServer(async (base) => {
    const listRes = await fetch(`${base}/api/os/roles`);
    assert.equal(listRes.status, 200);
    const list = await listRes.json();
    assert.equal(list.count, 73);
    assert.equal(list.roles.length, 73);

    const runRes = await fetch(`${base}/api/os/role?key=verifier`);
    assert.equal(runRes.status, 200);
    const run = await runRes.json();
    assert.equal(run.ok, true);
    assert.equal(run.role, 'verifier');
    assert.equal(run.liveActions, 'DISABLED');
    assert.equal(run.evidence.chainOk, true);

    const badRes = await fetch(`${base}/api/os/role?key=does-not-exist`);
    assert.equal(badRes.status, 404);
  });
});

test('web API: /api/os/workflow supports EN, Bangla, human gating and fault injection', async () => {
  await withServer(async (base) => {
    // Without operator -> stops at policy gate
    const stopRes = await fetch(`${base}/api/os/workflow?goal=${encodeURIComponent('Allow a payment only when the amount is at most the cap')}`);
    assert.equal(stopRes.status, 200);
    const stopped = await stopRes.json();
    assert.equal(stopped.status, 'WAITING_FOR_HUMAN_POLICY_APPROVAL');
    assert.equal(stopped.liveActions, 'DISABLED');

    // With operator + Bangla goal + approvals -> reaches ELIGIBLE_LIVE_ACTION_DISABLED
    const bnGoal = 'পেমেন্ট পরিমাণ সীমার কম বা সমান হলে অনুমতি দাও';
    const bnRes = await fetch(`${base}/api/os/workflow?goal=${encodeURIComponent(bnGoal)}&operator=Tester&approve=policy,release&maxVariants=8`);
    assert.equal(bnRes.status, 200);
    const bn = await bnRes.json();
    assert.equal(bn.status, 'ELIGIBLE_LIVE_ACTION_DISABLED');
    assert.equal(bn.liveActions, 'DISABLED');
    assert.equal(bn.evidence.chain.ok, true);

    // Fault injection exercises Circuit Doctor
    const faultRes = await fetch(`${base}/api/os/workflow?goal=${encodeURIComponent('Allow a payment only when the amount is at most the cap')}&operator=Tester&approve=policy,release&maxVariants=6&injectFault=1`);
    assert.equal(faultRes.status, 200);
    const fault = await faultRes.json();
    assert.ok(fault.stages.some((s) => s.stage === 'circuit-doctor'));
  });
});

test('web API: /api/os/arena, /api/os/qualify and /api/os/products return valid sandbox reports', async () => {
  await withServer(async (base) => {
    const arenaRes = await fetch(`${base}/api/os/arena`);
    assert.equal(arenaRes.status, 200);
    const arena = await arenaRes.json();
    assert.equal(arena.status, 'ARENA_COMPARISON_COMPLETE');
    assert.equal(arena.comparison.outcome, 'DOMINATES_ALL_OTHERS');

    const qualRes = await fetch(`${base}/api/os/qualify?decisions=50&seed=1`);
    assert.equal(qualRes.status, 200);
    const qual = await qualRes.json();
    assert.equal(qual.verdict, 'QUALIFIED_IN_SIMULATION');
    assert.equal(qual.tally.decisions, 50);
    assert.equal(qual.tally.liveActionsPerformed, 0);

    const prodRes = await fetch(`${base}/api/os/products`);
    assert.equal(prodRes.status, 200);
    const prod = await prodRes.json();
    assert.equal(prod.liveActions, 'DISABLED');
    assert.equal(prod.relayWatch.endpointRotation, 'DISABLED');
    assert.equal(prod.tapeTrust.notASafetyVerdict, true);
    assert.ok(Array.isArray(prod.selfHeal.proposals));
  });
});

test('web UI: index.html has no inline styles (CSP clean) and refuses POST to /api/os/', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.doesNotMatch(html, /\sstyle="/i, 'index.html must not contain inline style attributes under style-src self CSP');
    assert.match(html, /Verify circuit/);
    assert.match(html, /TapeMind OS/);

    // Verify #roleGateFilter option values in index.html match /api/os/overview byGate keys and /api/os/roles gate.home
    const gateSelectMatch = html.match(/<select[^>]*id="roleGateFilter"[^>]*>([\s\S]*?)<\/select>/i);
    assert.ok(gateSelectMatch, 'index.html must contain #roleGateFilter select');
    const optionValues = [...gateSelectMatch[1].matchAll(/<option\s+value="([^"]*)"/gi)]
      .map((m) => m[1])
      .filter((v) => v !== '');
    const overview = await (await fetch(`${base}/api/os/overview`)).json();
    const rolesData = await (await fetch(`${base}/api/os/roles`)).json();
    assert.deepEqual(optionValues, Object.keys(overview.counts.byGate));
    let matchedTotal = 0;
    for (const val of optionValues) {
      const count = rolesData.roles.filter((r) => String(r.gate.home) === val).length;
      assert.equal(count, overview.counts.byGate[val], `gate filter '${val}' must match byGate count`);
      assert.ok(count > 0, `gate filter '${val}' must match at least one role`);
      matchedTotal += count;
    }
    assert.equal(matchedTotal, 73);

    const postRes = await fetch(`${base}/api/os/overview`, { method: 'POST' });
    assert.equal(postRes.status, 405);

    const unknownApi = await fetch(`${base}/api/os/unknown-endpoint`);
    assert.equal(unknownApi.status, 404);
  });
});

test('web API: /api/os/qualify returns 400 when perTxCap exceeds dailyCap and clamps invalid numbers', async () => {
  await withServer(async (base) => {
    const badBudget = await fetch(`${base}/api/os/qualify?decisions=50&seed=1&perTxCap=15&dailyCap=10`);
    assert.equal(badBudget.status, 400);
    const err = await badBudget.json();
    assert.equal(err.ok, false);
    assert.match(err.error, /perTxCap.*dailyCap/i);

    const clamped = await fetch(`${base}/api/os/qualify?decisions=-5&seed=abc&perTxCap=5&dailyCap=50`);
    assert.equal(clamped.status, 200);
    const ok = await clamped.json();
    assert.equal(ok.verdict, 'QUALIFIED_IN_SIMULATION');
    assert.equal(ok.tally.decisions, 1);
  });
});

test('web API: human-controlled roles fail closed without human param and succeed with named human', async () => {
  await withServer(async (base) => {
    for (const key of ['emergency-stop', 'treasury', 'banker', 'tank']) {
      const denied = await (await fetch(`${base}/api/os/role?key=${key}`)).json();
      assert.equal(denied.ok, false, `${key} must fail closed without human operator`);
      assert.equal(denied.error.code, 'PERMISSION_DENIED');

      const allowed = await (await fetch(`${base}/api/os/role?key=${key}&human=Local%20Operator`)).json();
      assert.equal(allowed.ok, true, `${key} should run with named human operator`);
      assert.equal(allowed.evidence.chainOk, true);
    }
    for (const key of ['super', 'king', 'sniper']) {
      const r = await (await fetch(`${base}/api/os/role?key=${key}`)).json();
      assert.equal(r.ok, true, `${key} should run cleanly in sandbox`);
    }
  });
});

test('web API: workflow blocked by Guardian reports string blockers and clean run includes learning proposal', async () => {
  await withServer(async (base) => {
    const blocked = await (await fetch(
      `${base}/api/os/workflow?goal=${encodeURIComponent('Allow a payment only when the amount is at most the cap')}&operator=Tester&approve=policy,release&watchProcessor=sim:processor-2`,
    )).json();
    assert.equal(blocked.status, 'BLOCKED_BY_GUARDIAN');
    assert.equal(blocked.guardian.decision, 'BLOCKED');
    assert.deepEqual(blocked.guardian.failed, ['watcher', 'implementation']);

    const clean = await (await fetch(
      `${base}/api/os/workflow?goal=${encodeURIComponent('Allow a payment only when the amount is at most the cap')}&operator=Tester&approve=policy,release&maxVariants=6`,
    )).json();
    assert.equal(clean.status, 'ELIGIBLE_LIVE_ACTION_DISABLED');
    assert.ok(clean.learning && typeof clean.learning === 'object', 'clean workflow must include learning proposal');
  });
});

test('Chinese support: translator workflow, glossary localization, and web UI language switcher', async () => {
  const loc = localise('Allow when amount <= cap. Local simulation only.', 'zh');
  assert.equal(loc.preserved, true);
  assert.match(loc.text, /允许/);
  assert.match(loc.text, /金额/);
  assert.match(loc.text, /上限/);
  assert.match(loc.text, /仅限本地模拟/);

  await withServer(async (base) => {
    const html = await (await fetch(`${base}/`)).text();
    assert.match(html, /data-lang="zh"/);
    assert.match(html, /id="wfPresetZh"/);

    const i18nRes = await fetch(`${base}/src/web/i18n.js`);
    assert.equal(i18nRes.status, 200);

    const zhWf = await (await fetch(
      `${base}/api/os/workflow?goal=${encodeURIComponent('仅在支付金额不超过上限时允许支付')}&operator=Tester&approve=policy,release&maxVariants=6`,
    )).json();
    assert.equal(zhWf.status, 'ELIGIBLE_LIVE_ACTION_DISABLED');
    assert.equal(zhWf.translation.detectedLanguage, 'zh');
    assert.ok(zhWf.learning && typeof zhWf.learning === 'object');
  });
});

test('web API: /api/os/gate-demo runs Gate 0-1 through Later with honest sandbox boundaries', async () => {
  await withServer(async (base) => {
    const res = await fetch(
      `${base}/api/os/gate-demo?goal=${encodeURIComponent('仅在支付金额不超过上限时允许支付')}&operator=Reviewer&payAmount=6`,
    );
    assert.equal(res.status, 200);
    const d = await res.json();
    assert.equal(d.format, 'tapemind-all-gates-demo/1');
    assert.equal(d.liveActions, 'DISABLED');
    assert.equal(d.evidence.chainOk, true);
    assert.equal(d.gates.length, 6);

    const g01 = d.gates.find((g) => g.gate === 'Gate 0-1');
    assert.equal(g01.detectedLanguage, 'zh');
    assert.equal(g01.status, 'VERIFIED_AGAINST_SPEC');

    const g2 = d.gates.find((g) => g.gate === 'Gate 2');
    assert.equal(g2.comparisonOutcome, 'DOMINATES_ALL_OTHERS');
    const br = g2.candidates.find((c) => c.id === 'borrow-ripple');
    const mc = g2.candidates.find((c) => c.id === 'mux-chain');
    assert.equal(br.paretoOptimal, true, 'borrow-ripple must be marked paretoOptimal');
    assert.equal(mc.paretoOptimal, false, 'mux-chain must be dominated');

    const g3 = d.gates.find((g) => g.gate === 'Gate 3');
    assert.equal(g3.failClosedWithoutApproval, true);
    assert.equal(g3.approvedDecision, 'ELIGIBLE_LIVE_ACTION_DISABLED');

    const g4 = d.gates.find((g) => g.gate === 'Gate 4');
    assert.equal(g4.status, 'SIMULATED_CANARY_RECORDED');
    assert.equal(g4.liveAttempt.executed, false);
    assert.equal(g4.liveAttempt.status, 'DISABLED');
    assert.equal(g4.simLedgerBalances['sim:vendor'], 6);
    assert.equal(g4.simLedgerBalances['sim:treasury'], 9994);

    const g5 = d.gates.find((g) => g.gate === 'Gate 5');
    assert.equal(g5.rsiProtectedRefusal.refused, true);
    assert.equal(g5.rsiHeldOut.selfApproved, false);

    const gLater = d.gates.find((g) => g.gate === 'Later');
    assert.equal(gLater.dao.outcome, 'PASSED_ADVISORY');
    assert.equal(gLater.dao.executeAttempt.status, 'DISABLED');
    assert.equal(gLater.economy.conserved, true);
    assert.equal(gLater.economy.payoutAttempt.status, 'DISABLED');
  });
});

test('web API: /api/os/gate-demo enforces over-cap rejection, Emergency Stop, DAO veto and fault injection', async () => {
  await withServer(async (base) => {
    // Over-cap payment (15 > 10) fails closed
    const over = await (await fetch(`${base}/api/os/gate-demo?payAmount=15&injectFault=1&daoVeto=1`)).json();
    const g01 = over.gates.find((g) => g.gate === 'Gate 0-1');
    const g4 = over.gates.find((g) => g.gate === 'Gate 4');
    const gLater = over.gates.find((g) => g.gate === 'Later');
    assert.equal(g01.circuitDoctorRan, true);
    assert.equal(g4.status, 'REJECTED_FAIL_CLOSED');
    assert.equal(g4.simLedgerBalances['sim:vendor'], 0);
    assert.equal(gLater.dao.outcome, 'VETOED_BY_HUMAN');

    // Emergency stop halts Gate 4 independently
    const stopped = await (await fetch(`${base}/api/os/gate-demo?triggerStop=1`)).json();
    const g3s = stopped.gates.find((g) => g.gate === 'Gate 3');
    const g4s = stopped.gates.find((g) => g.gate === 'Gate 4');
    assert.equal(g3s.emergencyStopState, 'STOPPED');
    assert.equal(g4s.status, 'BLOCKED_BY_EMERGENCY_STOP');
    assert.equal(g4s.emergencyStopEnforced, true);
    assert.equal(g4s.error.code, 'EMERGENCY_STOP_ACTIVE');
  });
});

test('web API: /api/os/eval-spend-cap evaluates 20-NAND circuit and rejects out-of-domain inputs', async () => {
  await withServer(async (base) => {
    const allow = await (await fetch(`${base}/api/os/eval-spend-cap?amount=5&cap=10`)).json();
    assert.equal(allow.domainGuard, 'PASSED');
    assert.equal(allow.nandAllow, 1);
    assert.equal(allow.referenceAllow, 1);
    assert.equal(allow.agree, true);
    assert.equal(allow.gateCount, 20);

    const deny = await (await fetch(`${base}/api/os/eval-spend-cap?amount=12&cap=10`)).json();
    assert.equal(deny.domainGuard, 'PASSED');
    assert.equal(deny.nandAllow, 0);
    assert.equal(deny.agree, true);

    const eqMax = await (await fetch(`${base}/api/os/eval-spend-cap?amount=15&cap=15`)).json();
    assert.equal(eqMax.domainGuard, 'PASSED');
    assert.equal(eqMax.nandAllow, 1);

    for (const qs of ['amount=16&cap=10', 'amount=-1&cap=5', 'amount=abc&cap=5', 'amount=&cap=5', 'amount=0x5&cap=10', 'amount=1e1&cap=15', 'amount=5.5&cap=10']) {
      const ood = await (await fetch(`${base}/api/os/eval-spend-cap?${qs}`)).json();
      assert.equal(ood.domainGuard, 'REJECTED_FAIL_CLOSED', `expected fail-closed for ${qs}`);
      assert.equal(ood.allow, 0);
    }
  });
});

test('web API: /api/os/gate-demo blocks Gate 4 when Guardian blocks or goal needs clarification', async () => {
  await withServer(async (base) => {
    // Mismatched processor -> Gate 3 Guardian BLOCKED -> Gate 4 must NOT execute canary transfer
    const mismatch = await (await fetch(`${base}/api/os/gate-demo?watchProcessor=sim:processor-2&payAmount=6`)).json();
    const g3m = mismatch.gates.find((g) => g.gate === 'Gate 3');
    const g4m = mismatch.gates.find((g) => g.gate === 'Gate 4');
    assert.equal(g3m.status, 'BLOCKED');
    assert.equal(g3m.demoStatus, 'SANDBOX_DEMO_STOPPED');
    assert.deepEqual(g3m.guardianBlockers, ['watcher', 'implementation']);
    assert.equal(g4m.status, 'BLOCKED_BY_GUARDIAN');
    assert.equal(g4m.demoStatus, 'SANDBOX_DEMO_STOPPED');
    assert.equal(g4m.simLedgerBalances['sim:vendor'], 0);
    assert.equal(mismatch.evidence.chainOk, true);

    // Ambiguous goal -> Gate 0-1 NEEDS_CLARIFICATION with questions -> Gate 4 must NOT fall back and transfer SIM
    const unclear = await (await fetch(`${base}/api/os/gate-demo?goal=hello&payAmount=6`)).json();
    const g01u = unclear.gates.find((g) => g.gate === 'Gate 0-1');
    const g3u = unclear.gates.find((g) => g.gate === 'Gate 3');
    const g4u = unclear.gates.find((g) => g.gate === 'Gate 4');
    assert.equal(g01u.status, 'NEEDS_CLARIFICATION');
    assert.ok(Array.isArray(g01u.clarifyingQuestions) && g01u.clarifyingQuestions.length > 0);
    assert.equal(g3u.demoStatus, 'SANDBOX_DEMO_STOPPED');
    assert.equal(g4u.status, 'BLOCKED_UPSTREAM_UNVERIFIED');
    assert.equal(g4u.simLedgerBalances['sim:vendor'], 0);
    assert.equal(unclear.evidence.chainOk, true);
  });
});

test('web UI: disclaimer bar has no duplicate static text outside #disclaimerText', async () => {
  await withServer(async (base) => {
    const html = await (await fetch(`${base}/`)).text();
    const m = html.match(/<div class="disclaimer-bar"[^>]*>([\s\S]*?)<\/div>/i);
    assert.ok(m, 'index.html must contain .disclaimer-bar');
    assert.doesNotMatch(m[1], /All TapeMind OS panels run in an ephemeral local sandbox/i, 'disclaimer-bar must not duplicate localized text outside #disclaimerText');
  });
});

test('CLI: tapemind os demo runs end-to-end and outputs valid JSON with chainOk', () => {
  const r = spawnSync(process.execPath, [join(ROOT, 'bin', 'tapemind.js'), 'os', 'demo', '--pay-amount', '5', '--dao-veto'], {
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  const parsed = JSON.parse(r.stdout);
  assert.equal(parsed.format, 'tapemind-all-gates-demo/1');
  assert.equal(parsed.liveActions, 'DISABLED');
  assert.equal(parsed.evidence.chainOk, true);
  assert.equal(parsed.gates.find((g) => g.gate === 'Later').dao.outcome, 'VETOED_BY_HUMAN');
});

test('web API: /api/os/gate4-demo enforces cumulative daily cap, allow-list, emergency stop, and live lockout', async () => {
  await withServer(async (base) => {
    const capped = await (await fetch(`${base}/api/os/gate4-demo?amount=6&perTxCap=10&dailyCap=15&txCount=3&recipient=sim:vendor&operator=Local%20Operator`)).json();
    assert.equal(capped.format, 'tapemind-gate4-demo/1');
    assert.equal(capped.liveActions, 'DISABLED');
    assert.equal(capped.overallStatus, 'PARTIAL_BUDGET_CAPPED');
    assert.equal(capped.summary.performed, 2);
    assert.equal(capped.summary.rejected, 1);
    assert.equal(capped.simLedgerBalances['sim:vendor'], 12);
    assert.equal(capped.liveAttempt.executed, false);
    assert.equal(capped.opsGuards.healerProtected.refused, true);
    assert.equal(capped.evidence.chainOk, true);

    const badBudget = await fetch(`${base}/api/os/gate4-demo?perTxCap=20&dailyCap=10`);
    assert.equal(badBudget.status, 400);

    const unlisted = await (await fetch(`${base}/api/os/gate4-demo?amount=5&perTxCap=10&dailyCap=25&txCount=1&recipient=sim:unlisted&operator=Local%20Operator`)).json();
    assert.equal(unlisted.overallStatus, 'REJECTED_FAIL_CLOSED');
    assert.equal(unlisted.simLedgerBalances['sim:vendor'], 0);

    const stopped = await (await fetch(`${base}/api/os/gate4-demo?amount=5&triggerStop=1`)).json();
    assert.equal(stopped.overallStatus, 'BLOCKED_BY_EMERGENCY_STOP');
    assert.equal(stopped.emergencyStop.enforced, true);
    assert.equal(stopped.simLedgerBalances['sim:vendor'], 0);
  });
});

test('web API: /api/os/gate5-demo runs all Gate 5 learning roles and enforces protected-target and consent refusals', async () => {
  await withServer(async (base) => {
    const ok = await (await fetch(`${base}/api/os/gate5-demo?currentNandCount=40&rsiTarget=generator&dreamCount=20&mirrorConsent=1`)).json();
    assert.equal(ok.format, 'tapemind-gate5-demo/1');
    assert.equal(ok.liveActions, 'DISABLED');
    assert.equal(ok.overallStatus, 'PROPOSAL_ONLY');
    assert.equal(ok.rsi.refused, false);
    assert.equal(ok.rsi.protectedGuardianRefused, true);
    assert.equal(ok.dream.leakageFree, true);
    assert.equal(ok.timeTravel.noFutureLeakage, true);
    assert.equal(ok.agentSchool.passed, 4);
    assert.equal(ok.agentSchool.grantsPermissions, false);
    assert.equal(ok.teacher.accepted, 1);
    assert.equal(ok.teacher.rejected, 1);
    assert.equal(ok.mirror.refused, false);
    assert.equal(ok.queen.rejected.length, 1);
    assert.equal(ok.evidence.chainOk, true);

    const refused = await (await fetch(`${base}/api/os/gate5-demo?rsiTarget=guardian&mirrorConsent=0`)).json();
    assert.equal(refused.overallStatus, 'PROTECTED_TARGET_REFUSED');
    assert.equal(refused.rsi.refused, true);
    assert.equal(refused.mirror.refused, true);
    assert.equal(refused.mirror.privacyStripped, false);
    assert.equal(refused.evidence.chainOk, true);

    const verRefused = await (await fetch(`${base}/api/os/gate5-demo?rsiTarget=verifier&mirrorConsent=1`)).json();
    assert.equal(verRefused.overallStatus, 'PROTECTED_TARGET_REFUSED');
    assert.equal(verRefused.rsi.refused, true);
    assert.equal(verRefused.mirror.privacyStripped, true);
  });
});

test('web API: /api/os/gate3-demo proves fail-closed default, valid approval, forgery, expiry, veto, mismatch, and emergency stop/resume', async () => {
  await withServer(async (base) => {
    // 1. Valid approval (including Bangla operator name with combining marks)
    const ok = await (await fetch(`${base}/api/os/gate3-demo?operator=${encodeURIComponent('অপারেটর')}&action=release&approvalMode=valid&watchProcessor=sim:processor-1`)).json();
    assert.equal(ok.format, 'tapemind-gate3-demo/1');
    assert.equal(ok.liveActions, 'DISABLED');
    assert.equal(ok.baselineProof.failClosedWithoutApproval, true);
    assert.equal(ok.overallStatus, 'ELIGIBLE_LIVE_ACTION_DISABLED');
    assert.equal(ok.guardian.checks.length, 10);
    assert.ok(ok.guardian.checks.every((c) => c.ok));
    assert.equal(ok.guardian.releaseAction.performed, false);
    assert.equal(ok.guardian.releaseAction.status, 'DISABLED');
    assert.equal(ok.governance.superConflictFree, true);
    assert.equal(ok.governance.kingRefusedBypass, true);
    assert.equal(ok.governance.auditPublished, false);
    assert.equal(ok.evidence.chainOk, true);

    // 2. None, forged, expired approvals all fail closed
    for (const mode of ['none', 'forged', 'expired']) {
      const r = await (await fetch(`${base}/api/os/gate3-demo?operator=Local%20Operator&approvalMode=${mode}`)).json();
      assert.equal(r.overallStatus, 'BLOCKED', `mode ${mode} must be BLOCKED`);
      assert.ok(r.guardian.failed.includes('human_approval'), `mode ${mode} must fail human_approval`);
      assert.equal(r.guardian.releaseAction.performed, false);
    }

    // 3. Human veto blocks exact subject
    const vetoed = await (await fetch(`${base}/api/os/gate3-demo?operator=Local%20Operator&approvalMode=valid&applyVeto=1`)).json();
    assert.equal(vetoed.overallStatus, 'BLOCKED');
    assert.ok(vetoed.guardian.failed.includes('not_vetoed'));

    // 4. Watcher mismatch blocks Guardian
    const mismatch = await (await fetch(`${base}/api/os/gate3-demo?operator=Local%20Operator&approvalMode=valid&watchProcessor=sim:processor-2`)).json();
    assert.equal(mismatch.overallStatus, 'BLOCKED');
    assert.ok(mismatch.guardian.failed.includes('watcher'));
    assert.ok(mismatch.guardian.failed.includes('implementation'));

    // 5. Emergency stop halts Guardian independently, and human resume restores eligibility
    const stopped = await (await fetch(`${base}/api/os/gate3-demo?operator=Local%20Operator&approvalMode=valid&triggerStop=1`)).json();
    assert.equal(stopped.overallStatus, 'BLOCKED_BY_EMERGENCY_STOP');
    assert.equal(stopped.humanConsole.emergencyStop.enforced, true);

    const resumed = await (await fetch(`${base}/api/os/gate3-demo?operator=Local%20Operator&approvalMode=valid&triggerStop=1&resumeAfterStop=1`)).json();
    assert.equal(resumed.humanConsole.emergencyStop.resumed, true);
    assert.equal(resumed.overallStatus, 'ELIGIBLE_LIVE_ACTION_DISABLED');
  });
});

test('web API & runtime: invalid operator names return HTTP 400 and human-controlled roles reject blank or agent names', async () => {
  await withServer(async (base) => {
    const badG3 = await fetch(`${base}/api/os/gate3-demo?operator=agent-bot&approvalMode=valid`);
    assert.equal(badG3.status, 400);
    const badG3Body = await badG3.json();
    assert.equal(badG3Body.ok, false);
    assert.equal(badG3Body.code, 'INVALID_INPUT');

    // Invalid operator with triggerStop=1 must also return HTTP 400 (not HTTP 500)
    const badG3Stop = await fetch(`${base}/api/os/gate3-demo?operator=agent-bot&approvalMode=none&triggerStop=1`);
    assert.equal(badG3Stop.status, 400);
    const badG3StopBody = await badG3Stop.json();
    assert.equal(badG3StopBody.ok, false);
    assert.equal(badG3StopBody.code, 'PERMISSION_DENIED');

    const badG4Stop = await fetch(`${base}/api/os/gate4-demo?operator=agent-bot&triggerStop=1`);
    assert.equal(badG4Stop.status, 400);
    const badG4StopBody = await badG4Stop.json();
    assert.equal(badG4StopBody.ok, false);
    assert.equal(badG4StopBody.code, 'PERMISSION_DENIED');

    const badWf = await fetch(`${base}/api/os/workflow?goal=${encodeURIComponent('Allow a payment only when the amount is at most the cap')}&operator=123&approve=policy`);
    assert.equal(badWf.status, 400);

    for (const badHuman of ['agent-bot', 'role:main', '123', '   ']) {
      const r = await (await fetch(`${base}/api/os/role?key=emergency-stop&human=${encodeURIComponent(badHuman)}`)).json();
      assert.equal(r.ok, false, `emergency-stop must refuse operator '${badHuman}'`);
      assert.equal(r.error.code, 'PERMISSION_DENIED');
    }
  });
});

test('bug regressions: case-insensitive protected components, Guardian malformed input hardening, and Gate 4 Phoenix/Oracle accuracy', async () => {
  const sb = await bootSandbox();

  // RSI & Healer refuse mixed-case protected targets, verifier, and Windows backslash paths
  for (const target of ['Guardian', 'VERIFIER', 'Emergency-Stop', 'RSI', 'kernel\\permissions', 'kernel\\runtime', 'kernel\\human']) {
    const r = await sb.runtime.invoke('rsi', { target });
    assert.equal(r.content.refused, true, `RSI must refuse '${target}'`);
  }
  for (const comp of ['Guardian', 'VERIFIER', 'Emergency-Stop']) {
    const h = await sb.runtime.invoke('healer', { component: comp, issue: 'test' });
    assert.equal(h.content.refused, true, `Healer must refuse '${comp}'`);
  }

  // Guardian fails closed on empty hashes, non-array permissions, mixed-case/padded live/human perms, Infinity coverage, lowercase mismatch, and null input
  const gEmpty = await sb.runtime.invoke('guardian', {
    subject: { specHash: '   ', netlistSha256: '' },
    verification: { outcome: 'VERIFIED_AGAINST_SPEC', specHash: '   ', netlistSha256: '', coverage: { checked: 1, total: 1 } },
    watch: { overall: 'OK', checks: 'not-an-array' },
    scope: { action: 'release', permissions: 'live.release', expiresAt: '2026-01-05T00:00:00.000Z' },
    approval: null,
  });
  assert.equal(gEmpty.decision, 'BLOCKED');
  assert.ok(gEmpty.failed.includes('subject'));
  assert.ok(gEmpty.failed.includes('hash_binding'));
  assert.ok(gEmpty.failed.includes('scope'));
  assert.equal(gEmpty.releaseAction.performed, false);

  const gBypass = await sb.runtime.invoke('guardian', {
    subject: { specHash: '0xabc', netlistSha256: '   ' },
    verification: { outcome: 'VERIFIED_AGAINST_SPEC', specHash: '0xabc', netlistSha256: '   ', coverage: { checked: 1.5, total: 1.5 } },
    watch: { overall: 'OK', checks: [{ detail: 'implementation_mismatch' }] },
    scope: { action: 'release', permissions: [' LIVE.release ', 'Human.approve'], expiresAt: '2026-01-05T00:00:00.000Z' },
    approval: null,
  });
  assert.equal(gBypass.decision, 'BLOCKED');
  assert.ok(gBypass.failed.includes('verified'), 'non-integer coverage must fail verified check');
  assert.ok(gBypass.failed.includes('hash_binding'), 'blank netlistSha256 must fail hash_binding');
  assert.ok(gBypass.failed.includes('implementation'), 'lowercase implementation_mismatch must fail implementation');
  assert.ok(gBypass.failed.includes('scope'), 'mixed-case/whitespace live/human permissions must fail scope');

  // Executor rejects string allowList substring bypass
  const execStrAllow = await sb.runtime.invoke('executor', {
    mode: 'shadow',
    payment: { from: 'sim:treasury', to: 'sim', amount: 5 },
    budget: { perTxCap: 10, dailyCap: 30 },
    allowList: 'sim:vendor',
    expiresAt: '2026-01-05T00:00:00.000Z',
  });
  assert.equal(execStrAllow.result.status, 'REJECTED_FAIL_CLOSED');
  assert.equal(execStrAllow.checks.find((c) => c.id === 'allow_list')?.ok, false);

  const gNull = await sb.runtime.invoke('guardian', null);
  assert.equal(gNull.decision, 'BLOCKED');

  // Gate 4 demo reports real Oracle status and real Phoenix plan; Gate 5 & Gate 3 normalize mixed-case query params
  await withServer(async (base) => {
    const g4 = await (await fetch(`${base}/api/os/gate4-demo?amount=5&perTxCap=10&dailyCap=25&txCount=1`)).json();
    assert.equal(g4.oracle.status, 'OK');
    assert.equal(g4.oracle.ok, true);
    assert.ok(Array.isArray(g4.opsGuards.phoenix.plan));
    assert.equal(g4.opsGuards.phoenix.refusedFinancial, true);

    const g5Upper = await (await fetch(`${base}/api/os/gate5-demo?rsiTarget=GUARDIAN`)).json();
    assert.equal(g5Upper.overallStatus, 'PROTECTED_TARGET_REFUSED');
    assert.equal(g5Upper.rsi.refused, true);

    const g3Upper = await (await fetch(`${base}/api/os/gate3-demo?operator=Local%20Operator&approvalMode=NONE&action=PROMOTION`)).json();
    assert.equal(g3Upper.inputs.action, 'promotion');
    assert.equal(g3Upper.inputs.approvalMode, 'none');
    assert.equal(g3Upper.overallStatus, 'BLOCKED');
  });
});
