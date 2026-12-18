// Role 57 — Healer (P2, LLM-assisted -> deterministic proposer, human control). Proposes a patch outline
// for a NON-CRITICAL component. Protected safety components are refused. Patches are never applied by a
// role; a named human approves (scope 'patch') and applies them outside the runtime.
import { propose } from '../_shared.js';

export const PROTECTED = Object.freeze(['guardian', 'emergency-stop', 'audit-trail', 'permissions', 'runtime', 'human', 'budget', 'executor', 'evidence', 'verifier']);

export async function run(input, ctx) {
  const comp = String(input.component ?? '');
  if (!comp) throw new TypeError('component is required');
  const lowComp = comp.toLowerCase();
  if (PROTECTED.some((p) => lowComp.includes(p))) return propose(ctx, 'patch', { refused: true, component: comp, reason: 'protected safety component: patches go through human review only' }, { requires: [] });
  return propose(ctx, 'patch', { refused: false, component: comp, issue: String(input.issue ?? '').slice(0, 300), outline: ['Reproduce the issue in a test.', 'Change only the component named.', 'Run the full offline suite.', 'Ask a named human to review and apply.'], applied: false }, { requires: ['tests', 'named-human-approval:patch'] });
}

export async function example() { return { component: 'web-ui', issue: 'button label is unclear' }; }
