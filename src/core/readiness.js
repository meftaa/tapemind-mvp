// Advisory release-readiness checklist. It is advice for a human, not a gate that runs anything.
// Items are "met", "not met", "not checked" or "advice". Nothing here can approve a release.

import { NETWORKS } from './networks.js';
import { STATUS } from './verify.js';

export const GUARDIAN_NOTE = [
  'A release gate should be a blocking policy: an agent or automated process must not be able to bypass it, switch it off, or promote around it.',
  'That is different from an emergency pause or permission revocation. Humans who own the system must always be able to stop an agent, revoke its wallet permissions, or pause a policy, even when the gate itself is wrong or unavailable.',
  'So "the guardian can never be overridden" is the wrong design goal. The goal is: automation cannot override the gate; accountable humans can always stop the system.',
];

/** Format string of local candidate artifacts (src/candidate/artifact.js). Kept here as a plain string so this module does not import the generator. */
export const LOCAL_CANDIDATE_FORMAT = 'tapemind-local-candidate/1';

export const FORMAL_LIMITS = 'A match between a circuit and a spec shows the circuit computes what the spec says, for the inputs checked, at the block checked. It does not show the spec is the right policy, that the data fed into the circuit is true, or that the wallet or application using the result is secure.';

/**
 * @param {object|null} report  a report from buildReport() (or null if nothing was verified)
 * @param {object|null} watch   the latest watcher result (or null)
 */
export function readinessChecklist(report, watch = null) {
  const items = [];
  const add = (id, label, state, detail) => items.push({ id, label, state, detail });
  // A local candidate artifact (src/candidate) is never a verification of a deployed circuit.
  // It is read as "nothing live verified yet" and can never meet a readiness item.
  const localCandidate = report?.format === LOCAL_CANDIDATE_FORMAT;
  if (localCandidate) report = null;
  const res = report?.result;
  const live = report?.mode === 'live';
  const status = res?.status;

  if (localCandidate) add('spec_match', 'Circuit verified against the declared spec', 'not met', 'Only a LOCAL CANDIDATE (not taped out, never evaluated on-chain) was supplied. A release needs the circuit taped out by its owner and a live verification of the deployed circuit. A local candidate is never promoted automatically.');
  else if (!report) add('spec_match', 'Circuit verified against the declared spec', 'not met', 'No verification has been run.');
  else if (report.mode === 'mock') add('spec_match', 'Circuit verified against the declared spec', 'not met', `Only mock data was checked (mock outcome: ${res.mockOutcomeLabel}). A release needs a live verification.`);
  else if (report.mode === 'local') add('spec_match', 'Circuit verified against the declared spec', 'not met', 'Only a pasted netlist was simulated locally. A release needs a live verification of the deployed circuit.');
  else if (live && status === STATUS.VERIFIED) add('spec_match', 'Circuit verified against the declared spec', 'met', `Verified at block ${report.chain?.block?.number} on ${report.chain?.network}.`);
  else add('spec_match', 'Circuit verified against the declared spec', 'not met', `Latest result is ${res.statusLabel}: ${res.reason}`);

  const cov = report?.method?.coverage;
  if (live && cov) {
    const exhaustive = cov.method === 'exhaustive-onchain-eval' && Number.isSafeInteger(cov.total) && cov.total > 0 && cov.checked === cov.total;
    add('coverage', 'Coverage is exhaustive for the input space', exhaustive ? 'met' : 'not met', cov.description);
  } else add('coverage', 'Coverage is exhaustive for the input space', 'not met', 'No live coverage yet.');

  const diff = report?.method?.differential;
  add('netlist_binding', 'Fetched netlist reproduces the on-chain behaviour', live && diff?.status === 'agree' ? 'met' : 'not met', diff ? `Local TAP-02 cross-check: ${diff.status}.` : 'Not run.');

  const assumptions = report?.spec?.document?.assumptions ?? [];
  add('assumptions', 'Spec assumptions reviewed by a person', 'advice', assumptions.length ? `Review each assumption: ${assumptions.join(' | ')}` : 'The spec lists no assumptions. Write down what the inputs mean and who supplies them.');

  const impl = report?.implementation;
  const pins = NETWORKS[report?.chain?.key];
  if (live && impl) {
    const same = pins?.live && report.chain.reportedChainId === pins.chainId &&
      impl.factory === pins.factory && impl.circuitBeacon === pins.circuitBeacon &&
      ['factoryImplementation','circuitImplementation','processorCodeHash'].every(k =>
        Boolean(pins[k]) && impl[k] === pins[k] && impl[k+'Listed'] === pins[k]);
    add('implementation', 'Implementation matches the pinned TapeOut deployment list', same ? 'met' : 'not met', same ? 'Factory, circuit implementation and processor proxy code match the TAP list.' : 'Factory, implementation, network or proxy evidence is missing or differs from the pinned TAP list. Review the change before relying on this result.');
    if (pins?.key === 'bsc') add('beacon_owner','Beacon owner matches the BSC factory',impl.beaconOwner === pins.factory ? 'met' : 'not met',impl.beaconOwner ?? 'No ownership evidence.');
    add('upgradeability', 'Factory reports sealed at verification block', pins?.live && impl.factorySealed === true ? 'met' : 'not met', pins?.live && impl.factorySealed === true ? 'The factory reports it is sealed.' : 'Factory sealing was not established. Review authority separately and keep the watcher running.');
  } else {
    add('implementation', 'Implementation matches the pinned TapeOut deployment list', 'not checked', 'No live implementation state was read.');
    add('upgradeability', 'Factory reports sealed at verification block', 'not checked', 'No live implementation state was read.');
  }

  if (watch) {
    const obs = watch.observed;
    const bound = live && watch.mode === 'live' && watch.network === report.chain?.key &&
      report.subject?.processor && watch.target?.processor === report.subject.processor &&
      watch.target.circuitId === report.subject.circuitId &&
      obs?.blockNumber >= report.chain?.block?.number && report.netlist?.sha256 &&
      obs?.netlistSha256 === report.netlist.sha256 &&
      ['factoryImplementation','circuitImplementation','processorCodeHash'].every(k=>impl?.[k] && obs[k]===impl[k]);
    const st = bound ? watch.overall : 'UNKNOWN (no matching live baseline)';
    add('watcher', 'Watcher shows no drift since verification', st === 'OK' ? 'met' : 'not met', `Latest watch at ${watch.at}: ${st}.`);
  } else add('watcher', 'Watcher shows no drift since verification', 'not checked', 'Start the watcher with this report as the baseline.');

  add('data_sources', 'Inputs to the circuit come from trustworthy, fresh sources', 'not checked', 'TapeMind cannot see what feeds the circuit (agents, oracles, relays). Document each source and what happens when it is stale or wrong.');
  add('wallet_permissions', 'Wallet permissions and token approvals are minimal', 'not checked', 'Not checked by TapeMind. Review approvals and signer permissions separately.');
  add('spending_limits', 'Spending limits are enforced where funds move', 'not checked', 'Not checked by TapeMind. A circuit that computes a cap does not enforce it unless the wallet or contract actually consults it.');
  add('shadow', 'Run in shadow mode first', 'advice', 'Let the agent compute decisions with this circuit while a human or the old system still acts, and compare results before switching.');
  add('canary', 'Start with a small canary', 'advice', 'Release to a small budget or a small share of traffic, with a low spending cap, before widening.');
  add('human_approval', 'A named person approves the release', 'advice', 'Promotion should need an accountable human sign-off. TapeMind never promotes, deploys or signs anything.');
  add('kill_switch', 'Humans can pause or revoke at any time', 'advice', GUARDIAN_NOTE.join(' '));
  add('formal_limits', 'Understand what verification does not prove', 'advice', FORMAL_LIMITS);

  const blocking = items.filter((i) => ['spec_match', 'coverage', 'netlist_binding', 'implementation', 'upgradeability', 'watcher'].includes(i.id) && i.state !== 'met');
  return {
    advisoryOnly: true,
    blockers: blocking.map(i=>i.id),
    summary: blocking.length === 0
      ? 'The checks TapeMind can run are met. Items marked "not checked" and "advice" still need a person. This is not an approval.'
      : `${blocking.length} check(s) TapeMind can run are not met. This is not an approval. Do not treat this circuit as release-ready.`,
    items,
  };
}
