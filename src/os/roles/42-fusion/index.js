// Role 42 — Fusion (P3, deterministic, disabled until condition). Combines specialist outputs with
// explicit rules: any failed hard invariant BLOCKS the fused result (never averaged away); otherwise
// allow only if every specialist allows (conservative AND); scores are reported, not used to override.
import { report } from '../_shared.js';

export async function run(input, ctx) {
  const parts = (input.outputs ?? []).slice(0, 20);
  if (!parts.length) return report(ctx, 'fusion', { result: 'UNKNOWN', reason: 'nothing to fuse' });
  const failed = parts.filter((p) => p.invariantsPassed === false);
  if (failed.length) return report(ctx, 'fusion', { result: 'BLOCKED', reason: `hard invariant failed in: ${failed.map((p) => p.source).join(', ')}`, averaged: false });
  const allAllow = parts.every((p) => p.decision === 'allow');
  const mean = parts.reduce((s, p) => s + (Number(p.score) || 0), 0) / parts.length;
  return report(ctx, 'fusion', { result: allAllow ? 'allow' : 'deny', rule: 'conservative AND across specialists', meanScoreForInformation: Math.round(mean * 1000) / 1000, conflicts: parts.filter((p) => p.decision !== parts[0].decision).map((p) => p.source) });
}

export async function example() { return { outputs: [{ source: 'a', decision: 'allow', invariantsPassed: true, score: 0.9 }, { source: 'b', decision: 'allow', invariantsPassed: false, score: 0.99 }] }; }
