// Role 41 — Clone (P3, deterministic, human control, disabled until condition). Copies a role's
// workflow configuration under a NEW identity with minimal, independent permissions (read/report only;
// no invoke, no state of the source, never live or human capabilities). The clone stays disabled unless
// a named human approves enabling that exact clone — and even then it exists only in the sandbox.
import { report } from '../_shared.js';
import { findRole } from '../../registry.js';
import { manifestOf } from '../../catalog.js';

const MINIMAL = new Set(['read.spec', 'read.netlist', 'read.fixtures', 'read.status', 'write.report', 'write.proposal', 'compute.verify', 'compute.simulate']);

export async function run(input, ctx) {
  const src = findRole(input.source);
  if (!src) throw new TypeError(`unknown source role '${input.source}'`);
  if (src.mode === 'human-controlled') return report(ctx, 'clone', { created: false, reason: 'human controls cannot be cloned' });
  const m = manifestOf(src);
  const newId = `tapemind.clone.${String(input.name ?? 'c1').replace(/[^a-z0-9-]/g, '').slice(0, 20)}.of.${m.key}`;
  const clone = { unitId: newId, cloneOf: m.unitId, permissions: m.permissions.can.filter((c) => MINIMAL.has(c)), droppedPermissions: m.permissions.can.filter((c) => !MINIMAL.has(c)), sharesStateWithSource: false, environment: 'sandbox' };
  const appr = input.approval ? ctx.approvalOk(input.approval, { scope: 'clone-enable', subject: clone }) : { ok: false, reason: 'no approval supplied' };
  clone.status = appr.ok ? 'ENABLED_IN_SANDBOX_ONLY' : 'DRAFT_DISABLED';
  ctx.state.set(`clone:${newId}`, clone);
  ctx.log('clone', { unitId: newId, status: clone.status });
  return report(ctx, 'clone', { created: true, clone, approval: appr.reason });
}

export async function example() { return { source: 'verifier', name: 'c1' }; }
