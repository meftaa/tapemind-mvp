// `tapemind os ...` — command-line entry points for the local TapeMind OS sandbox.
// Exit codes: 0 = done (for `run`: ELIGIBLE_LIVE_ACTION_DISABLED; for `qualify`: QUALIFIED_IN_SIMULATION);
// 1 = NOT_QUALIFIED / role refused or failed; 2 = bad input or any other fail-closed result;
// 4 = the workflow is waiting for a named human decision. No exit code ever means a live action ran.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROLES, manifestOf } from './catalog.js';
import { enrollOperator } from './kernel/human.js';
import { bootSandbox } from './boot.js';
import { runWorkflow, NOTHING_LIVE, DEFAULT_CLOCK } from './workflow/pipeline.js';
import { runAllGatesDemo } from './workflow/gate-demo.js';
import { qualifyInSimulation } from './workflow/qualification.js';
import { assessRelays } from './products/relaywatch.js';
import { verifyExport } from './products/audit-export.js';
import { fixture } from './fixtures/data.js';
import { exampleCandidate, SPEND_CAP_POLICY } from './roles/_shared.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const OS_HELP = `TapeMind OS (local sandbox only)

Usage:
  tapemind os enroll --by "Name" --state DIR  Bind a named operator to this OS account outside the project.
  tapemind os roles [--json]                 List the 73 role units (id, key, priority, mode, gate).
  tapemind os role <role> [--example | --input file.json] [--human "Name"]
                                            Run ONE role unit in its own Node.js process.
  tapemind os run --goal "<English, Bangla or Chinese goal>" [--operator "Name" --approve policy,release,promotion]
                  [--max-variants 1-100] [--watch-processor sim:processor-1] [--inject-fault]
                  [--out workflow.json] [--evidence-out evidence.json] [--state DIR]
                                            End-to-end workflow. Without --operator it stops at the
                                            first human gate. The best outcome is ELIGIBLE_LIVE_ACTION_DISABLED.
  tapemind os qualify [--decisions 1000] [--seed 1] [--policy policy.json --netlist 0x..] [--out file]
                                            Sandbox First qualification (simulation only).
  tapemind os stop --by "Name" --reason "..." [--state DIR]   Human emergency stop (role 8).
  tapemind os resume --by "Name" [--reason "..."] [--state DIR]
  tapemind os revoke --by "Name" --role <role> [--reason "..."] [--state DIR]
  tapemind os status [--state DIR]
  tapemind os relays                         RelayWatch on the offline relay fixture.
  tapemind os audit-verify <evidence-export.json>   Re-check an exported evidence bundle offline.
  tapemind os demo [--goal "<EN/BN/ZH>"] [--operator "Name"] [--pay-amount 1-20]
                   [--trigger-stop] [--dao-veto] [--inject-fault] [--out demo.json]
                                             Full-lifecycle sandbox demo across Gate 0-1 through Later.

${NOTHING_LIVE}
Approval, resume and restore require an enrolled OS account and matching name. Web demos simulate identity.`;

const out = (o) => console.log(JSON.stringify(o, null, 2));
const stateDir = (a) => (typeof a.state === 'string' ? a.state : '.tapemind-os-state');

export async function cmdOs(a) {
  const sub = a._[1] ?? 'help';
  if (sub === 'enroll') {
    if (typeof a.state !== 'string' || !a.state) throw new Error('--state DIR outside the checkout is required');
    enrollOperator({ by: a.by, stateDir: a.state });
    out({ status: 'LOCAL_OPERATOR_ENROLLED', liveActions: 'DISABLED' });
    return 0;
  }
  if (sub === 'roles') {
    const rows = ROLES.map((r) => { const m = manifestOf(r); return { id: m.id, key: m.key, unitId: m.unitId, priority: m.priority, mode: m.mode, gate: m.gate.home, sourceStatus: m.sourceStatus }; });
    if (a.json) out(rows); else for (const r of rows) console.log(`${String(r.id).padStart(2)}  ${r.priority}  ${r.mode.padEnd(16)} gate ${String(r.gate).padEnd(18)} ${r.key}`);
    return 0;
  }
  if (sub === 'role') {
    const ref = a._[2];
    const args = [join(ROOT, 'bin', 'tapemind-role.js'), String(ref ?? '')];
    if (a.example) args.push('--example');
    if (typeof a.input === 'string') args.push('--input', a.input);
    if (typeof a.human === 'string') args.push('--human', a.human);
    const r = spawnSync(process.execPath, args, { encoding: 'utf8', input: '{}' });
    process.stdout.write(r.stdout);
    if (r.stderr) process.stderr.write(r.stderr);
    return r.status ?? 2;
  }
  if (sub === 'run') {
    if (typeof a.goal !== 'string') throw new Error('--goal is required');
    const approve = typeof a.approve === 'string' ? a.approve.split(',').map((s) => s.trim()) : [];
    const sb = await bootSandbox({ clockStart: DEFAULT_CLOCK, stateDir: stateDir(a) });
    const r = await runWorkflow({ sandbox: sb, goal: a.goal, operator: typeof a.operator === 'string' ? a.operator : null, decisions: { policy: approve.includes('policy'), release: approve.includes('release'), promotion: approve.includes('promotion') }, limits: { maxVariants: a['max-variants'] ? Number(a['max-variants']) : 24 }, watchProcessor: typeof a['watch-processor'] === 'string' ? a['watch-processor'] : undefined, injectFault: Boolean(a['inject-fault']) });
    if (typeof a.out === 'string') writeFileSync(a.out, JSON.stringify(r, null, 2) + '\n');
    if (typeof a['evidence-out'] === 'string') writeFileSync(a['evidence-out'], JSON.stringify(sb.evidence.export({ by: r.humanGates.find((g) => g.by)?.by ?? null, note: 'tapemind os run' }), null, 2) + '\n');
    out({ status: r.status, operatorMode: r.operatorMode, policyHash: r.policyHash ?? null, humanGates: r.humanGates, questions: r.questions, arena: r.arena && { passed: r.arena.passed, failed: r.arena.failed, advisoryPick: r.arena.advisoryPick }, verification: r.verification?.outcome, watch: r.watch?.overall, guardian: r.guardian?.decision, guardianFailed: r.guardian?.failed, promotion: r.promotion, auditExport: r.auditExport, liveActions: r.liveActions, statement: r.statement });
    return r.status === 'ELIGIBLE_LIVE_ACTION_DISABLED' ? 0 : /^WAITING_FOR_HUMAN|NEEDS_CLARIFICATION/.test(r.status) ? 4 : 2;
  }
  if (sub === 'qualify') {
    const policy = typeof a.policy === 'string' ? JSON.parse(readFileSync(a.policy, 'utf8')) : SPEND_CAP_POLICY;
    const netlistHex = typeof a.netlist === 'string' ? a.netlist : exampleCandidate(policy).netlistHex;
    const r = await qualifyInSimulation({ policy, netlistHex, decisions: a.decisions ? Number(a.decisions) : undefined, seed: a.seed ? Number(a.seed) : 1 });
    if (typeof a.out === 'string') writeFileSync(a.out, JSON.stringify(r, null, 2) + '\n');
    out({ verdict: r.verdict, tally: r.tally, criteria: r.criteria, resultHash: r.resultHash, disclaimer: r.disclaimer });
    return r.verdict === 'QUALIFIED_IN_SIMULATION' ? 0 : 1;
  }
  if (['stop', 'resume', 'revoke', 'restore', 'status'].includes(sub)) {
    const sb = await bootSandbox({ only: ['emergency-stop'], stateDir: stateDir(a) });
    if (sub === 'status') { out({ environment: 'sandbox', liveActions: 'DISABLED', console: sb.human.snapshot() }); return 0; }
    if (typeof a.by !== 'string') throw new Error('--by "Your Name" is required: only a named human can use the emergency controls');
    const r = await sb.runtime.invoke('emergency-stop', { action: sub, reason: typeof a.reason === 'string' ? a.reason : '', roleId: typeof a.role === 'string' ? a.role : undefined }, { human: { by: a.by } });
    out(r); return 0;
  }
  if (sub === 'relays') { out(assessRelays(fixture('relays'))); return 0; }
  if (sub === 'audit-verify') { const r = verifyExport(a._[2]); out(r); return r.ok ? 0 : 2; }
  if (sub === 'demo') {
    const r = await runAllGatesDemo({
      goal: typeof a.goal === 'string' ? a.goal : undefined,
      operator: typeof a.operator === 'string' ? a.operator : undefined,
      payAmount: a['pay-amount'] !== undefined ? Number(a['pay-amount']) : undefined,
      triggerStop: Boolean(a['trigger-stop']),
      daoVeto: Boolean(a['dao-veto']),
      injectFault: Boolean(a['inject-fault']),
      watchProcessor: typeof a['watch-processor'] === 'string' ? a['watch-processor'] : undefined,
    });
    if (typeof a.out === 'string') writeFileSync(a.out, JSON.stringify(r, null, 2) + '\n');
    out(r);
    return r.evidence.chainOk ? 0 : 2;
  }
  console.log(OS_HELP);
  return sub === 'help' ? 0 : 2;
}
