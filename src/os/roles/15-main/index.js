// Role 15 — Main orchestrator (P1, deterministic). Runs a task graph in dependency order through the
// runtime, only for roles on its allow-list, with error handling: a failed task marks its dependents
// SKIPPED and independent tasks continue. HUMAN steps are never performed; they are reported as
// WAITING_FOR_HUMAN. Inputs may reference earlier outputs with {"$from": "taskId", "path": "a.b"}.
import { report } from '../_shared.js';

export function topoOrder(tasks) {
  const ids = new Set(tasks.map((t) => t.id));
  if (ids.size !== tasks.length) throw new TypeError('task ids must be unique');
  for (const t of tasks) for (const d of t.deps ?? []) if (!ids.has(d)) throw new TypeError(`task '${t.id}' depends on unknown '${d}'`);
  const order = []; const state = new Map();
  const visit = (t, path) => {
    if (state.get(t.id) === 2) return;
    if (state.get(t.id) === 1) throw new TypeError(`dependency cycle: ${[...path, t.id].join(' -> ')}`);
    state.set(t.id, 1);
    for (const d of t.deps ?? []) visit(tasks.find((x) => x.id === d), [...path, t.id]);
    state.set(t.id, 2); order.push(t);
  };
  for (const t of tasks) visit(t, []);
  return order;
}

const pick = (o, path) => String(path ?? '').split('.').filter(Boolean).reduce((v, k) => (v == null ? v : v[k]), o);
function resolveRefs(v, outputs) {
  if (Array.isArray(v)) return v.map((x) => resolveRefs(x, outputs));
  if (v && typeof v === 'object') {
    if (typeof v.$from === 'string') return pick(outputs[v.$from], v.path);
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolveRefs(x, outputs)]));
  }
  return v;
}

export async function run(input, ctx) {
  ctx.require('read.status');
  const tasks = input.tasks ?? [];
  if (tasks.length > 64) throw new RangeError('at most 64 tasks per plan');
  const order = topoOrder(tasks);
  const status = {}; const outputs = { ...(input.given ?? {}) };
  for (const t of order) {
    const blocked = (t.deps ?? []).filter((d) => status[d]?.state !== 'DONE' && !(d in (input.given ?? {})));
    if (t.role === 'HUMAN') { status[t.id] = { state: outputs[t.id] !== undefined ? 'DONE' : 'WAITING_FOR_HUMAN', role: 'HUMAN', detail: 'Human steps are never performed by roles.' }; continue; }
    if (blocked.length) { status[t.id] = { state: 'SKIPPED', role: t.role, detail: `waiting on: ${blocked.join(', ')}` }; continue; }
    try {
      outputs[t.id] = await ctx.invoke(t.role, resolveRefs(t.input ?? {}, outputs));
      status[t.id] = { state: 'DONE', role: t.role, outputHash: outputs[t.id]?.reportHash ?? outputs[t.id]?.proposalHash ?? null };
    } catch (e) {
      status[t.id] = { state: 'FAILED', role: t.role, error: e.code ?? 'ERROR', detail: String(e.message).slice(0, 300) };
    }
  }
  const view = order.map((t) => ({ id: t.id, ...status[t.id] }));
  if (ctx.can('write.state')) ctx.state.set('lastRun', view);
  ctx.log('orchestration', { tasks: view.length, done: view.filter((v) => v.state === 'DONE').length, failed: view.filter((v) => v.state === 'FAILED').length });
  return report(ctx, 'orchestration', { statusView: view, outputs: input.returnOutputs === false ? undefined : outputs, proposalsAreNotDecisions: true });
}

export async function example() { return { tasks: [{ id: 'plan', role: 'brain', input: { goal: 'Allow a payment only when amount is at most the cap' } }, { id: 'draft', role: 'translator', deps: ['plan'], input: { goal: 'Allow a payment only when amount is at most the cap' } }] }; }
