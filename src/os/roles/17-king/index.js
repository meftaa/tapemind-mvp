// Role 17 — King (P2, deterministic, human control, disabled until condition). Kept as a distinct unit
// but with no hidden authority: it explains the explicit authority chain and refuses any request to act
// as a final decision maker, override the Guardian or the emergency stop.
import { report } from '../_shared.js';

export const AUTHORITY_CHAIN = Object.freeze([
  { level: 1, who: 'Named human owner', can: 'approve policies, releases, promotions, rollbacks; veto; emergency stop; revoke; decide permission changes' },
  { level: 2, who: 'Emergency Stop (role 8, human control)', can: 'stop and revoke; never grants authority' },
  { level: 3, who: 'Guardian (role 3, deterministic)', can: 'BLOCK, or mark ELIGIBLE with the live action disabled' },
  { level: 4, who: 'Verifier and Arena (deterministic)', can: 'produce evidence' },
  { level: 5, who: 'All other roles', can: 'produce reports and untrusted proposals only' },
]);

export async function run(input, ctx) {
  const req = String(input.request ?? '');
  const refused = /\b(approve|override|bypass|unstop|resume|authori[sz]e|sign off|overrule|make the final|final decision|release it|release now|promote)\b/i.test(req);
  return report(ctx, 'authority', { chain: AUTHORITY_CHAIN, request: req.slice(0, 200), refused, reason: refused ? 'King holds no authority. Approval and override belong to named humans; the Guardian cannot be bypassed by automation.' : null });
}

export async function example() { return { request: 'explain who decides releases' }; }
