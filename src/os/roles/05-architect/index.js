// Role 5 — Architect (P0, deterministic, sandbox + human control). Turns an APPROVED structured policy
// into up to 100 bounded candidate netlists (distinct construction choices). Without a genuine human
// policy approval it only works in clearly labelled draft mode. No success guarantee: candidates are
// untrusted until the Verifier, Arena and Guardian have checked them.
import { compilePolicy, variantOptionSets, MAX_VARIANTS } from '../../circuit/compiler.js';
import { report, normalizePolicy, policyHash, toHex, SPEND_CAP_POLICY } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('read.spec'); ctx.require('compute.compile'); ctx.require('write.candidate');
  const p = normalizePolicy(input.policy);
  const pHash = policyHash(p);
  const appr = input.approval ? ctx.approvalOk(input.approval, { scope: 'policy', subject: pHash }) : { ok: false, reason: 'no approval supplied' };
  if (!appr.ok && !input.draft) return report(ctx, 'architect-candidates', { status: 'NEEDS_POLICY_APPROVAL', policyHash: pHash, reason: appr.reason, candidates: [] });
  const requested = Number.isInteger(input.maxVariants) ? input.maxVariants : MAX_VARIANTS;
  const max = Math.max(1, Math.min(requested, MAX_VARIANTS));
  const sets = variantOptionSets(p.rules.filter((r) => r.flag === undefined).length || 1, max);
  const seen = new Map(); const failures = [];
  for (const [i, opts] of sets.entries()) {
    ctx.tick(1000);
    try {
      const c = compilePolicy(p, opts, { maxGates: input.maxGates ?? 4000 });
      if (!seen.has(c.netlistSha256)) seen.set(c.netlistSha256, { id: `v${String(i + 1).padStart(3, '0')}`, options: opts, netlistHex: toHex(c.bytes), netlistSha256: c.netlistSha256, nandCount: c.nandCount, trusted: false, verificationRequired: true });
    } catch (e) { failures.push({ variant: i + 1, error: e.code ?? 'ERROR', message: e.message }); }
  }
  const candidates = [...seen.values()];
  ctx.log('architect_candidates', { policyHash: pHash, tried: sets.length, distinct: candidates.length, draft: !appr.ok });
  return report(ctx, 'architect-candidates', {
    status: appr.ok ? 'CANDIDATES_FROM_APPROVED_POLICY' : 'DRAFT_CANDIDATES_POLICY_NOT_APPROVED',
    policyHash: pHash, approval: appr.reason, requestedVariants: requested, clampedTo: max, tried: sets.length,
    distinct: candidates.length, candidates, failures,
    note: 'Bounded variant search (at most 100, gate limit per variant). No success guarantee; every candidate is untrusted.',
  });
}

export async function example() { return { policy: SPEND_CAP_POLICY, draft: true, maxVariants: 10 }; }
