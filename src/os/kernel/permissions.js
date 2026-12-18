// Capability model. Every role manifest lists the capabilities it may use; the runtime checks each use.
// LIVE capabilities and HUMAN capabilities can never be granted to a role, whatever a manifest says.

export const LIVE_CAPABILITIES = Object.freeze([
  'live.network', 'live.rpc', 'live.sign', 'live.tx', 'live.tapeout', 'live.deploy', 'live.publish',
  'live.wallet', 'live.funds', 'live.bridge', 'live.trade', 'live.endpoint_rotate', 'live.onchain_record',
  'live.governance_execute', 'live.permission_change', 'live.payment', 'live.release', 'live.promote',
]);

export const HUMAN_CAPABILITIES = Object.freeze([
  'human.approve', 'human.veto', 'human.emergency_stop', 'human.resume', 'human.revoke', 'human.permission_change',
]);

export const GRANTABLE_CAPABILITIES = Object.freeze([
  'read.spec', 'read.netlist', 'read.evidence', 'read.fixtures', 'read.status', 'read.approvals',
  'write.evidence', 'write.state', 'write.proposal', 'write.report', 'write.candidate',
  'compute.compile', 'compute.verify', 'compute.simulate',
  'sim.ledger', 'sim.chain', 'sim.market',
  'invoke.role',
]);

const LIVE = new Set(LIVE_CAPABILITIES);
const HUMAN = new Set(HUMAN_CAPABILITIES);
const GRANTABLE = new Set(GRANTABLE_CAPABILITIES);

export const isLive = (c) => LIVE.has(c);
export const isHumanOnly = (c) => HUMAN.has(c);
export const isGrantable = (c) => GRANTABLE.has(c);

/** Validate a manifest's capability list. Returns a list of problems (empty when fine). */
export function capabilityProblems(caps) {
  const out = [];
  if (!Array.isArray(caps)) return ['permissions.can must be a list'];
  for (const c of caps) {
    if (isLive(c)) out.push(`live capability '${c}' can never be granted`);
    else if (isHumanOnly(c)) out.push(`human capability '${c}' can never be granted to a role`);
    else if (!isGrantable(c)) out.push(`unknown capability '${c}'`);
  }
  return out;
}

/** Effective grant: only grantable capabilities named in the manifest. */
export function effectiveGrant(manifest) {
  return new Set((manifest?.permissions?.can ?? []).filter(isGrantable));
}
