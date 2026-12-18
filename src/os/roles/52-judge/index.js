// Role 52 — Judge (P2, LLM-assisted -> deterministic summariser, human control, disabled until
// condition). Summarises conflicts between recommendations and the evidence each cites. It decides
// nothing; a human decides.
import { propose } from '../_shared.js';

export async function run(input, ctx) {
  const recs = (input.recommendations ?? []).slice(0, 20);
  const bySubject = {};
  for (const r of recs) (bySubject[r.subject ?? 'unspecified'] ??= []).push(r);
  const conflicts = Object.entries(bySubject).filter(([, rs]) => new Set(rs.map((r) => r.recommendation)).size > 1).map(([subject, rs]) => ({ subject, positions: rs.map((r) => ({ from: r.from, recommendation: r.recommendation, evidence: r.evidence ?? 'none cited' })), uncited: rs.filter((r) => !r.evidence).map((r) => r.from) }));
  return propose(ctx, 'adjudication-summary', { conflicts, decides: false, note: 'Positions without cited evidence carry less weight. A named human decides.' }, { requires: ['named-human-decision'] });
}

export async function example() { return { recommendations: [{ subject: 'role:x', from: 'police', recommendation: 'restrict', evidence: 'evidence #12' }, { subject: 'role:x', from: 'reputation', recommendation: 'keep' }] }; }
