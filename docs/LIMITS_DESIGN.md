# Transaction and daily limits · design for review

**Status — design only. Gate 4 and production remain blocked.** This document proposes a narrow accounting model for review. None of the controls below has been deployed or tested as a live enforcement mechanism. `PRODUCTION_TRANSFERS_PERMITTED_IN_CODE = false` remains in effect. No funding, signing, release or Gate 3 acceptance follows from this design.

**LOCAL ONLY — NOT TAPED OUT**

At [the review baseline](https://github.com/meftaa/tapemind-mvp/tree/0bd5102f9abe16009f51bf91c3b36e45202c7cd3), the accepted Gate 2 circuit compares two four-bit values. Role 45 creates a fresh SIM budget during each invocation. The separate chain 97 TMTEST flow asks the owner's browser wallet to confirm a transaction. None of those components controls subsequent spending across devices. See [Roadmap](ROADMAP.md), [Gate 3](GATE3_REVIEW.md) and the [decision record](../MAINNET_READINESS.md).

## 1. What the limit covers

Proposed first scope for owner review — one controlled account on one approved chain, one reviewed fixed-unit token, one direct transfer per request, one allowlisted recipient, zero native transfer value. Aggregate every covered channel and operator for that account and asset. Moving between tabs, sessions, devices, recipients or policy versions never creates a fresh allowance. A broader account group needs a shared authority that can update the group and account ledgers atomically. Cross-chain aggregation remains out of scope.

The proposed limit measures **gross outgoing token units**. A return payment or inbound deposit creates no allowance. Native network fees consume a separate allowance in native base units. Do not add token units to gas fees or convert them using a price feed. Contracts with transfer taxes, rebasing balances, unreviewed upgrades or unclear debit semantics stay excluded. Reject batches, approvals, delegated spending, arbitrary calls and bridging in this scope.

### Choose the enforcement point

| Candidate | What must be demonstrated | Where to stop |
|---|---|---|
| Dedicated account with an on-chain spending policy, preferred for review | All covered paths must pass through the same state transition. Check and debit the execution-day counter in the same atomic operation as the token call. Bind the target, method, exact recipient, amount, deadline, current authority and one-use request ID. | Any alternate spending path, existing allowance, administration or recovery route outside the declared controls prevents an account-wide claim. The account contract alone cannot establish an external fee payer's spending cap. |
| Wallet with mandatory policy enforcement | A shared durable budget authority serializes reservations before an irreversible handoff. Every covered device consults it. The final execution path enforces the approved window, exact scope and revocation. | If a signed request can execute later without those checks, the wallet can at most bound issuance. It cannot promise an execution-day limit. |
| Browser, ordinary extension prompt, SIM ledger, standalone server or four-bit comparator | Show proposed decisions in shadow mode only. | A user, provider or another client can act independently. No claim of wallet enforcement is supported. |

Prefer a dedicated account to bound the assets exposed. Before implementation, inventory all withdrawal, upgrade, recovery, approval and fee-paying authorities. State which balances and paths each limit covers. If an owner override remains outside the control, either narrow the claim to an explicitly approved delegation or keep the design blocked. Nothing in this design changes the current wallet or introduces custody.

## 2. Owner worksheet

These fields are deliberately outside the executable configuration. An unset, contradictory, unsupported or unreviewed required value blocks use. No testnet addresses, simulated caps, chain defaults or wall-clock assumptions carry over.

```json
{
  "transfersEnabled": false,
  "chainId": null,
  "tokenContract": null,
  "decimals": null,
  "canonicalSource": null,
  "accountScope": null,
  "approvedActions": null,
  "recipientAuthority": null,
  "verificationPolicy": null,
  "limitEnforcement": null,
  "perTransactionLimitBaseUnits": null,
  "dailyLimitBaseUnits": null,
  "feePayerScope": null,
  "feeTreatment": null,
  "perTransactionFeeLimitNativeBaseUnits": null,
  "dailyFeeLimitNativeBaseUnits": null,
  "dayBoundary": null,
  "timeSource": null,
  "pendingCrossoverPolicy": null,
  "expiryPolicy": null,
  "finalityEvidence": null,
  "freshnessAndDisagreementPolicy": null,
  "sequenceFloorAndRevocationPolicy": null,
  "stopAndRecoveryAuthorities": null,
  "migrationAndReconciliationPolicy": null,
  "ownerReview": null
}
```

## 3. Data model and admission rule

Use exact unsigned integers with checked arithmetic. Persist amounts as canonical decimal strings. Reject negative values, fractional base units, exponent notation, excessive precision, overflow, zero transfer amounts and unknown decimals. Zero available headroom means refuse. Never round an over-limit request down to fit.

- **Scope** binds the approved account or group, chain and asset. A separate fee scope binds the actual payer, chain and native asset across all covered requests. Maintain a monotonic state revision, stop status, policy digest, authority epoch, last accepted sequence and payload digest per issuer, and an append-only change record.
- **Day** is a half-open interval `[start, nextStart)` under the approved clock and boundary rule. Use the execution block's timestamp for execution-day accounting if the owner approves that clock. The exact boundary belongs to the next day. A calendar rule must specify zone and clock-change handling. A stale, inconsistent or regressing clock blocks admission pending reconciliation.
- **Intent** has a stable one-use ID bound to the scope, exact call and fee envelope, applicable day, expiry, revision at reservation, policy and allowlist evidence, named approval and Guardian evidence. Preserve prior IDs across restarts. A repeat of the same ID and same content returns its existing status. Reuse with different content is refused. A new transport hash alone never identifies a new payment.
- **Attempt** records the intent ID, account nonce or execution identifier, all candidate transaction hashes, block references, observed results, finality evidence and resource holds. Unknown outcomes retain the full hold. Store public evidence and review references only.

For each scope let `P` be its per-transaction maximum, `D` its daily maximum, `S[d]` finalized gross debit on day `d`, and `H` the sum of **all** unresolved reservations across days. The conservative reservation ledger admits a proposed worst-case debit `x` only when all conditions hold:

```text
0 < x <= P
0 <= S[d] <= D
0 <= H <= D - S[d]
x <= D - S[d] - H
```

Check the asset and every applicable fee scope in a single serializable transaction. Lock scopes in a stable order or use a single atomic version check across them. Re-read authoritative balances, pending commitments, time, revocation state, list validity, approval, implementation identity and the stop before committing. Require sufficient funds after other holds. Either insert the unique intent, reserve all resources and record the transition together, or change none. A stale revision requires a new evaluation. Never automatically resubmit a payment.

For a legacy fee envelope, reserve `gasLimit × gasPrice`. For [type 2](https://eips.ethereum.org/EIPS/eip-1559), reserve `gasLimit × maxFeePerGas`. Reject a tip cap above the fee cap. Include any additional chain charges only under a reviewed, enforceable upper bound. Refuse an unbounded fee, unsupported fee type or unknown payer. The fee payer must also account for failed calls, cancellations and any paid policy-management operations in scope.

## 4. Lifecycle and settlement

The reservation ledger bounds pending exposure. The mandatory execution check independently enforces the canonical execution-day counter. Keep these two views separate. Never add provisional on-chain usage to a ledger that already holds that same request.

| Transition | Required event | Accounting and control |
|---|---|---|
| New → reserved | Atomic admission succeeds | Add full asset and fee holds. No payment has been authorized by the reservation alone. |
| Reserved → released | Cancellation or expiry with durable evidence no executable request could have left | Remove holds atomically. Retain the terminal ID. |
| Reserved → outstanding | Required human review and exact policy recheck succeed | Persist the outstanding status and attempt record **before** any possible handoff. Keep holds through timeouts, crashes and missing responses. |
| Outstanding → included | Canonical block, transaction, receipt and exact effect observed | Track the candidate execution day. Keep holds until the reviewed finality condition is met. A reverted call can still incur fees. |
| Included → outstanding | Inclusion lost before finality | Remove the provisional observation from active accounting. Preserve history, restore tracking and retain the full holds. |
| Included → settled | Finality and all effects verified | In one ledger update, replace the token hold with the actual gross debit on its execution day. Replace each fee hold with the actual charge on its inclusion day. Release only demonstrably unused headroom. |
| Outstanding → released or settled | Final evidence proves the original can never execute, including outstanding replacements | Release unspent token holds and settle any actual fees. A missing receipt, elapsed preview deadline or local cancellation alone is insufficient. |
| Any state → frozen scope | Unknown effect, inconsistency, missing history, lost authority, emergency stop or previously finalized effect displaced | Block new authorization and execution where the controller can enforce a stop. Keep holds and preserve observations. Continue read-only reconciliation. |

At execution require a valid day-bound authorization, current permission epoch, recognized list and recipient, approved implementation, unused intent and unexpired deadline. Check the on-chain counter again against the **current** execution day and bound the amount. Consume the ID and update the counter atomically with the exact transfer. Require reviewed [token return semantics](https://eips.ethereum.org/EIPS/eip-20) and the expected effect. Revert the whole token operation on failure. An outer revert can leave a request executable again. Retain its exposure until invalidation or final consumption is established.

### Boundary and exceptional cases

- **Day change.** Never reset the old ledger or erase holds. Reserve against the current day and bind authorization to it. At the boundary the previous authorization can no longer move tokens under the proposed mandatory time check. Keep its hold against new admissions until earlier inclusion or definitive non-execution is reconciled. Charge any later failure fee on its actual day. A request for the new day requires a new approval. Freeze admission if cumulative exposure cannot be determined.
- **Replacements.** No automatic replacement or fee increase. Before any separately authorized change establish mutual exclusion at execution, bind the same economic intent and reserve any larger worst case atomically. Keep all hashes. If more than one attempt could incur charges, reserve each possible fee. Refuse changes whose effects cannot be bounded. A cancellation transaction also consumes fee budget.
- **Revocation.** Persist the highest accepted active sequence and its digest across devices. Stage future lists without advancing the active floor early. Refuse lower sequences, equal sequences with changed bytes, stale evidence, conflicting mirrors and unverifiable state. Require the execution authority to enforce the active policy and revocation epoch at execution. A new list, pause or policy change invalidates pending approvals. Record exactly when the change became authoritative. A pause cannot undo an earlier inclusion.
- **Recovery.** Freeze on storage failure, disputed finality, contradictory receipts or a chain reorganization beyond the accepted finality point. Restore the last independently validated checkpoint, reconcile canonical events, candidate nonces, balance deltas, paid fees and every unresolved hold, then rebuild affected day totals. Restore stops and sequence floors at least as strict as the authoritative record. Never initialize missing usage to zero. Resume only after independent reconciliation and named recovery approval.
- **Migration.** Preserve usage, consumed IDs, pending commitments and revocations through policy changes. Freeze admission if a lower cap is already exhausted. A boundary, account or enforcement change needs a reviewed mapping of overlapping old and new windows and a single handover point. Never run two independent spend authorities during cutover.

## 5. Acceptance vectors for an independent reviewer

These are proposed tests, **not results**. Use local fixtures with symbolic integers. Assume unrelated checks pass unless the row says otherwise. Run each case for both the asset and fee ledger when applicable. Test invariants after every transition and after recovery from each durable write boundary.

| Case | Inputs or events | Required result |
|---|---|---|
| Exact boundary | Remaining capacity equals `P` | Admit `P` once. Refuse `P + 1` even with spare daily headroom. |
| Daily headroom | `R = D - S[d] - H` with `0 < R < P` | Admit `R`. Refuse `R + 1` from the same starting state. |
| Concurrent devices | Two distinct intents each request `R` while exactly `R` remains | Exactly one reservation can commit. The other changes neither scope. |
| Partial capacity | Token fits, fee ceiling exceeds remaining fee budget | Refuse both holds. No partially admitted intent. |
| Duplicate events | Same ID, repeated receipt and duplicate finality notification | One debit and one applicable fee. Different content under the same ID is refused. |
| Day boundary | Outstanding intent just before rollover, execution at the exact boundary | Refuse old token authority. Retain unresolved exposure. Charge any mined fee on the new day. |
| Late evidence | Inclusion before boundary, finality after boundary | Charge the original execution day once. Remove the hold only on reconciliation. |
| Failure or replacement | Revert, cancellation or changed fee envelope | Keep potential token exposure until non-execution is final. Account for incurred fees even when no token moved. |
| Restart or reorganization | Crash after handoff, missing response, displaced inclusion or restored older checkpoint | Preserve holds. No duplicate handoff. Disputed finality freezes the scope. |
| Evidence changes | Revoked recipient, expired authority, changed target, uncertain clock, stale balance, conflicting lists or stop | Refuse new action. Preserve all unsettled records and enforce the independent stop. |
| Control change | Cap reduced below spent plus held, policy refresh, new browser or controller migration | No reset or increased allowance. Freeze when reconciliation is incomplete. |
| Coverage | Exercise every approved entry path and every excluded operation on isolated fixtures | Same counter across covered paths. No excluded operation can authorize spending. |

Return the reviewed revision, deployment identity, owner decisions, state diagrams or traces, test fixtures, before-and-after balances and counters, failure outcomes, excluded paths, residual risks and remediation retests. Demonstrate independent stop and recovery controls while the Guardian is unavailable. Require separate Gate 3 acceptance, an independent assessment and explicit owner approval before any live implementation decision. A passing simulation cannot establish those conditions.
