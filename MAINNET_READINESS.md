# Mainnet decision record

**BLOCKED · 22 December 2026, Dhaka · MEFTA**
Review base `meftaa/tapemind-mvp` at `0bd5102f9abe16009f51bf91c3b36e45202c7cd3`. The [Netlify runtime update](BUILD_NOTES.md) covers the sandbox and testnet only. Production transfers remain disabled in code. No payment authority, release permission or Gate 3 acceptance follows from the test count.

**First action.** Preserve recipient B's testnet verification. [Follow the owner runbook](docs/TESTNET_OPS.md) on **26 December at 15:00 Dhaka** if the exact files and configuration still match. Publication must occur from **26 December 14:55 until strictly before 27 December 15:07 Dhaka**. That is 26 December 08:55 to 27 December 09:07 UTC, end excluded. Sequence 2 expires 2 January 2027 at 14:00 Dhaka.

## How to read the evidence

PASS covers the specific check or deliverable listed. FAIL means a known condition is unmet. BLOCKED means more engineering, review or evidence is required. OWNER identifies a human action or decision. Keep the status of each prerequisite with its evidence, versions, timestamp and release hash. Optional work is labelled. The final decision is separate from the prerequisites.

| Requirement | Status | Evidence or next action |
|---|---|---|
| Testnet scope and chain guard | PASS | `wallet:config:testnet` exits 0 with matching review. Only BSC Testnet 97 and TMTEST are active. [Config checks](TEST_OUTPUT.txt) |
| Production stop in code | PASS | `PRODUCTION_TRANSFERS_PERMITTED_IN_CODE = false`. `wallet:config` exits 3. [Mainnet refusal tests](test/wallet/preconditions.test.js) cover chains 1, 56 and 196. |
| Test token and historical transfer | PASS | [TMTEST evidence](docs/TMTEST_EVIDENCE.md) records the contract, deployment and previous one-unit receipt. The receipt predates the fee correction. |
| Current signed file and staged successor | PASS | Hosted sequence 1 matched the fixture at observation. Sequence 2 was future-dated and verified at a simulated in-window time. [Boundary tests](test/wallet/renewal.test.js) |
| Publish sequence 2 and confirm the hosted bytes | OWNER | Use the [runbook](docs/TESTNET_OPS.md). Check the hosted SHA-256, sequence, digest and `VALID`. Record the commit. No publication has happened in this run. |
| Future rollover implementation | PASS | Opt-in overlapping signed pairs, strict mirror agreement and no recipient union. Existing config and URL still use single-file mode. |
| Future list content, signing, hosting and review | OWNER | Select endpoint and sequence floor. Only the owner signs on their PC and reviews the new digest before adoption. Plan sequence 3 before January 2. |
| Durable sequence policy | BLOCKED | The implementation does not remember the highest list across fresh sessions. Define revocation, freshness and rollback policy before relying on production authorization. [Control review](docs/SECURITY_REVIEW.md) |
| W14 corrected one-unit request | BLOCKED | [Offline replay](tools/receipt/README.md) confirms the type-2 public fields. Missing unedited wallet values and historical runtime. Wallet interaction was owner-reported, not run here. No repeat. |
| Demo wallet origin | BLOCKED | [Observed differences and review](docs/review/metamask/UPDATE.md). Hold connections and signing pending classification and host reconciliation. The source hold needs separate deployment verification. |
| Bitget Q1–Q14 | OWNER | Optional for the current TMTEST prototype. A claim of tested Bitget support requires an owner run. Document scope and any exclusions. All extension actions stay with the owner. |
| Fresh factory state and two upgrades | PASS | [Readbacks and receipts](docs/FACTORY_FOLLOWUP.md) identify implementation `0x51535d8e…` at 140686712 and upgrades at 129161678 and 132388725. |
| Reviewed pin, implementation history and code | BLOCKED | [Original creations](docs/review/factory/UPDATE.md) and sampled transitions confirmed. Obtain three source matches and complete event history using the [factory checks](docs/FACTORY_FOLLOWUP.md). Review before changing the pin. |
| POPCOUNT8 behavior | PASS | [BSC #3151](docs/evidence/factory/live-3151-140686717.json) matched all 256 inputs at block 140686717 only. |
| Clean implementation and sealed factory | FAIL | The observed implementation differs from the reviewed expectation and the factory reports unsealed. Both warnings remain. A zero beacon owner does not seal the factory. |
| Historical date provenance | BLOCKED | Research snapshot December 8 and historical block December 16 describe different events. The original build clock lacks an independent time record. [Date analysis](docs/FACTORY_FOLLOWUP.md) |
| BEM origin and governance evidence | PASS | [BEM table](docs/BEM_CANONICAL_CHAIN.md) covers two chains, owner lists, threshold, adapter, minting, indexed holders and sample liquidity. The [controller checks](docs/review/bem/summary.md) and [two deliveries](docs/review/bem/UPDATE.md) support BSC as a candidate origin. BEMT is excluded. |
| Bridge source and publisher confirmation | BLOCKED | Verify adapter and X Layer sources and authority. The claims of no official testnet and no recipient registry remain the TapeOut team's word, not proof. Return the records requested in the BEM table. |
| Choose canonical chain, contract, decimals and recipients | OWNER | Record the exact deployment and approved sources in writing after review. No production address was selected. |
| Gate 3 local checks, authentication and stop | PASS | [Gap table and drill](docs/GATE3_REVIEW.md). Complete replay, subsequent fixture watch, exact approval scope, OS enrollment, separate stop. LOCAL ONLY — NOT TAPED OUT. |
| Live Gate 3 prerequisites | BLOCKED | Live report binding, reviewed implementation, clean live watcher and independent operator controls are outstanding. Simulation cannot satisfy these requirements. |
| Gate 3 acceptance | OWNER | Decide the local scope separately. Withhold full acceptance until the live prerequisites have evidence. |
| Wallet controls, provider references and HTTP restrictions | PASS | [Internal review](docs/SECURITY_REVIEW.md). A final network and evidence check, config binding, loopback server, origin checks, CSP and dependency inventory have local evidence. |
| Wallet identity and actual host behavior | BLOCKED | Provider labels remain self-reported. The MetaMask main identifier has a primary source. Bitget rdns lacks confirmation. Verify actual release hosting and extension behavior before reliance. |
| Independent security assessment and severity closure | BLOCKED | The internal review is not an external audit. Obtain an independent written scope tied to the reviewed tree, findings with severity, remediation and retest results. Absence of Critical or High findings has not been established. |
| Enforced transaction and daily limits | BLOCKED | Review the [proposed model](docs/LIMITS_DESIGN.md), decide its unset inputs, implement authoritative enforcement and independently test it. The simulation ledger does not enforce limits on a wallet. |
| Linux regression suite and consistency | PASS | [Release test log](TEST_OUTPUT.txt). 1118/1118 on each of three Node versions. All 73 manifests, role matrix and Arena report reproduced. |
| Windows platform evidence | OWNER | Pre-mainnet tests passed on Windows (owner-reported, not run here). Record the Windows build, Node, npm, current adapter result and console permissions per the [Windows checks](HANDOVER.md). |
| Deployment and source identity | BLOCKED | Bind the exact reviewed release to a deployment and reconcile all served bytes, CI and host additions. Publication to GitHub does not resolve this. |

## Draft only

TODO(owner) applies to every null field. This is a decision worksheet, deliberately outside the executable configuration. It cannot be imported by the wallet. Limits require an independently reviewed stateful design. Do not copy testnet recipients, URLs, token data or review metadata into a production configuration.

```json
{
  "transfersEnabled": false,
  "chainId": null,
  "tokenContract": null,
  "decimals": null,
  "canonicalSource": null,
  "recipients": null,
  "perTransactionLimitBaseUnits": null,
  "dailyLimitBaseUnits": null,
  "dayBoundary": null,
  "allowlistUrl": null,
  "verificationPolicy": null,
  "limitEnforcement": null,
  "ownerReview": null
}
```

## Stop and rollback

1. If a network, address, signature check, expiry, permission, host or fee does not match, stop the run. Reject any pending wallet prompt yourself. Do not repeat it to get a different result. Record the UTC time, public block, status and package hash. Never share signing material.
2. For the sandbox use the exact enrolled state directory. In PowerShell, if the documented enrollment used the default example location, run the commands below. For another location substitute the path actually enrolled. Do not change directories to evade a stop.

```powershell
$state = Join-Path $HOME '.tapemind-console'
node bin/tapemind.js os stop --by meftaa --state "$state" --reason "review hold"
node bin/tapemind.js os status --state "$state"
```

3. The sandbox stop controls its own directory only. It cannot cancel a wallet request, reverse an on-chain transfer or withdraw a public deployment. The owner can disconnect the site in the wallet and take the testnet UI offline. For a containment build, the owner disables testnet transfers and removes the prior review record. Review and test that disabled state before any redeployment. Never change the production switch.
4. Preserve evidence. Recover with a reviewed forward change or revert on a review branch, never by force-pushing. Never republish an expired list or lower the sequence floor. If the current signed data cannot be trusted, keep the UI offline until a new owner-signed sequence and reviewed configuration are verified. A cached old site may still exist.
5. Rerun all checks. Reconcile the active settings, serving origin and signed file. Require fresh human review before resuming the same sandbox. Document any remediation and residual risk.

**Final decision remains with MEFTA.** Only once every applicable prerequisite is PASS, including owner decisions and independent security review, may MEFTA separately give written mainnet approval for an exact revision and scope. A separate reviewed implementation would still be necessary. No such approval is recorded here.
