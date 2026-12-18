// "LLM-assisted" roles in this build use a deterministic template proposer. NO language model is
// called anywhere in TapeMind. Every output of an LLM-assisted role is wrapped as an untrusted proposal
// with no authority: it is never truth, verification, approval or authorization.
import { LiveActionDisabled } from './errors.js';
import { hashOf } from './canon.js';

export const PROPOSER = Object.freeze({
  name: 'tapemind-template-proposer',
  version: '0.1.0',
  model: null,
  note: 'Deterministic templates and rules only. No language model is called. A model adapter would need network access, which is disabled in this build.',
});

export const PROPOSAL_DISCLAIMER = 'Proposal only: not verified, not approved, not authorized. Deterministic checks decide correctness; a named human decides high-impact changes.';

export function proposal(kind, content, { basis = [], confidence = 'low', requires = ['deterministic-check'] } = {}) {
  const p = { type: 'proposal', authority: 'none', trusted: false, kind, generatedBy: PROPOSER.name, model: null, confidence, requires, basis, disclaimer: PROPOSAL_DISCLAIMER, content };
  p.proposalHash = hashOf({ kind, content, basis });
  return p;
}

export const isProposal = (o) => Boolean(o && o.type === 'proposal' && o.authority === 'none' && o.trusted === false);

/** Configuring a hosted model would need the network: always refused. */
export function configureModelAdapter() {
  throw new LiveActionDisabled('Model adapters need network access, which is disabled in this build. LLM-assisted roles use the deterministic template proposer.');
}
