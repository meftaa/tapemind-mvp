# Roadmap

TapeMind OS is a long-term vision: a human-governed lifecycle in which AI may propose circuits, deterministic tools verify exact behaviour, permissions bound execution, watchers record outcomes, and learning systems may propose (never self-approve) updates. This project is the first, read-only part of it, plus a local sandbox runtime (`src/os/`, added 2026-12-16 by the container clock) in which all 73 catalog roles exist as separately deployable units. Every live action in that runtime is disabled. Nothing below is built for live use unless a gate says so. All 73 TapeMind OS catalog roles (the 71 original role ideas plus the Verifier and the Watcher) are listed with their status, mode, permissions, restrictions and acceptance criteria in `docs/ROLE_CATALOG.md`, and placed on these gates, with cross-gate roles and dependencies, in `docs/ROLE_GATE_MAP.md`.

**Core principle: AI may propose. Deterministic checks must verify. Humans set the limits and keep the emergency stop.**

Every gate keeps these rules:

1. Only a deterministic verifier decides PASS/FAIL. Language models may propose specs, circuits or explanations; they never produce a verdict, approve a release or set a limit.
2. Nothing is promoted, deployed or funded without a recorded live VERIFIED report for the exact netlist hash and spec hash, and an accountable human approval.
3. Humans can always pause an agent and revoke its permissions, independently of every automated component, the Guardian included.
4. **RSI, the Evolver or any learning component never approves, promotes or deploys its own changes.** It may only propose a new, untrusted candidate, which goes back through every gate below. It never edits the Verifier, the Guardian, its own permissions or a live policy.
5. A gate opens only when the one before it is done, tested on the supported platforms, and its limits are written down. Each later gate needs its own human decision to start.
6. **Every catalog role stays a distinct, eventually separately deployable role unit** (owner decision, 2026-12-16 by the container clock). No original role is merged into another, dropped or collapsed. Roles may share libraries and infrastructure, but each keeps its own identity, purpose, deployment boundary, permissions, gate, dependencies, status and acceptance criteria. A role unit is deterministic, LLM-assisted or human-controlled; it need not be a language model. Where a role is placed at a later gate, that is **sequencing or a safety restriction**, not removal.
7. **The Emergency Stop (God Mode, role 8) is an independent human control,** outside every AI role and outside the Guardian.

## Where things stand

| Gate | Status |
|---|---|
| 0. Policy and evidence | One narrow policy defined (`examples/specs/spend-cap.json`); one live spec (POPCOUNT8). |
| 1. Verifier + compiler | **Read-only Verifier + Watcher prototype exists. One local compiler example exists (20-NAND `amount <= cap`, LOCAL ONLY — NOT TAPED OUT).** |
| 2. Sandbox / Arena | **Complete for the owner-accepted current scope:** limited local Arena prototype for one policy, 4-bit `amount <= cap`, 256/256 exhaustive, correctness first, advisory only, with owner-approved metrics and CLI re-check. LOCAL ONLY — NOT TAPED OUT. This acceptance does not cover broader policies/circuits or Gate 3. See "Gate 2 acceptance" below. |
| 3. Guardian / release gate | **Local, deterministic, fail-closed Guardian built in the sandbox runtime** (role 3, `src/os/roles/03-guardian/`): binds to the exact spec and netlist hashes, needs a full-coverage VERIFIED report, a clean watch, no unresolved implementation mismatch, an expiring scope and a named human approval. Its best outcome is `ELIGIBLE_LIVE_ACTION_DISABLED`: release, tape-out and promotion stay disabled. Not an on-chain gate; not accepted by the owner as Gate 3 completion. The baseline advisory readiness checklist is unchanged. |
| 4. Restricted executor | **Simulation and shadow only** (roles 27, 44 to 47): simulated ledger with SIM units, simulated caps, allow-list and expiry; canary needs a named human approval; live payment, signing and tape-out are disabled. No wallet, no smart account, no security review. |
| 5. Learning proposals (Evolver / RSI) | **Proposal-only units built** (roles 33 to 40): they analyse local outcomes and propose new untrusted candidates. They cannot approve, promote, deploy or touch protected components. |
| Later (unnumbered): ecosystem, economy and governance | **Built only in safe local form:** 23 catalog roles have this as their home phase; each is a distinct sandbox unit that simulates, proposes or refuses. Agent DAO (advisory votes, human veto, execution disabled), Agent Economy (SIM credits) and reputation (proposes restrictions; only a named human changes a permission) are simulators. Every value-moving action is disabled. |

What exists, precisely:

- **Read-only Verifier + Watcher prototype.** CLI and web UI, local reports, exhaustive checks for small combinational circuits, mock scenarios, watcher checks. It never signs, sends a transaction, tapes out, deploys or moves funds.
- **One live check, narrowly scoped.** BNB Smart Chain circuit #3151 matched POPCOUNT8 on all 256 inputs at block 139689068, with the local TAP-02 simulation agreeing. **Warnings: the factory implementation differs from the pinned TAP list, and the factory is not sealed; the cause is unresolved.** This verifies only that circuit, that spec and that block, not the protocol, a wallet or TapeMind OS.
- **Local candidate.** 4-bit `amount <= cap`, 20 NAND, exhaustively checked locally on 256/256 inputs, `VERIFIED LOCALLY AGAINST SPEC — NOT ON-CHAIN`, **LOCAL ONLY — NOT TAPED OUT**. The caller must reject values outside 0–15. It is not a daily budget, wallet permission or payment executor.
- **Limited local Arena prototype.** `tapemind arena` (`src/arena/arena.js`) checks two or more candidates against one explicitly supplied spec (4-bit `amount <= cap` only), each on all 256 input pairs with the existing candidate check, and compares them only when every candidate passed, on two local structural metrics, NAND count and NAND logic depth (gate levels), by Pareto dominance: one candidate dominating all others, a tie, or a trade-off with no overall winner. No weighted score; depth is not latency, timing, gas or tape-out cost. Nothing is selected, promoted or taped out. **LOCAL ONLY — NOT TAPED OUT.**
- **Arena report re-check.** `tapemind arena --check` (`src/arena/recheck.js`) reruns the Arena from a supplied spec file and candidate files and requires a saved Arena report to match exactly (canonical JSON), self-hash included. A consistency and reproducibility check against the supplied files, not authentication or proof of where they came from. It accepts only the current report format (`tapemind-arena-report/2`) and refuses older reports. CLI only.
- **Tests (baseline 163-test package).** 163 pass on Node v22.23.5 / npm 10.9.9 / Ubuntu 24.04.5 LTS from a fresh extraction, run by the author in the build environment (the earlier 152, some updated for the new comparison, plus 10 for NAND logic depth and the Pareto comparison and 1 for refusing older Arena reports). For the depth-milestone ZIP (SHA-256 `00acc6a53b1ca43778e3050bc44e69c716947b5bad3b9c0e5e7fefcb5753e190`), an independent fresh extraction passed 163/163 on Node v20.20.2/Linux (user-reported, not run here). **Windows (163-test package):** the owner reports a Windows PowerShell 5.1 run on Node v26.13.0: 163/163 passed, and `npm run arena:check` passed (npm version not captured; user-reported, not run here). The owner then signed off Gate 2 for the 4-bit `amount <= cap` scope. For the earlier 152-test package, the owner reports `npm.cmd test` in Windows PowerShell: 152 passed, 0 failed, 0 skipped (Node.js version not captured; user-reported, not run here), and an independent review reports a fresh extraction passing 152/152 (0 failed, 0 skipped) on Node 20.20.2/Linux (reported by the owner, not run here). The owner reports 145/145 on Windows PowerShell for the 145-test package (Node.js version not captured); the owner reports that an independent fresh extraction of this 145-test package passed 145/145 on Node 20.20.2/Linux (user-reported, not run here). For the earlier 138-test package, the owner's review reports 138/138 on Node 20.20.2/Linux and the owner reports 138/138 on Windows PowerShell (Node.js version not captured).
- **Tests (this package, with the TapeMind OS runtime).** See `TEST_OUTPUT.txt` for the exact count and versions; run by the agent on Node v22.23.5 / npm 10.9.9 / Ubuntu 24.04.5 LTS only. **This package has not been run on Windows or on Node 20.**
- **TapeMind OS local sandbox runtime.** 73 separately deployable role units, an end-to-end local workflow, the named products TapeAudit, RelayWatch, TapeTrust, Audit Trail and Self-healing, and a 1,000-decision simulation qualification. All offline and deterministic; every live action disabled. See `docs/OS_RUNTIME.md`, `docs/ROLE_MATRIX.md` and `docs/TRACEABILITY.md`.
- **Dates.** The 8 vs 16 December date/clock discrepancy is unresolved.

## Next actions, before any new feature

1. Run this package (with the TapeMind OS runtime) on the intended Windows machine and record the Node.js and npm versions and the exact output. The owner's Windows runs of the 138- and 145-test packages have no Node.js version captured; the 163-test run was on Node v26.13.0 with no npm version captured.
2. Keep `LOCAL ONLY — NOT TAPED OUT` prominent on the candidate artifact and report.
3. Find out why the BNB Smart Chain factory implementation differs from the pinned TAP list before relying on the pinned list for anything further.
4. Only then choose the next bounded policy or feature. Do not move to daily budgets until there is a sound stateful and wallet-state design, and never use an AI score as the enforcement mechanism.

## Gate 0: define policy and evidence

One target user and one narrow policy at a time. Inputs, units, boundary cases, data sources, hard limits and default behaviour written down. Research, build and chain timestamps kept transparent; no unsupported claims.

## Gate 1: Verifier + compiler (prototype exists)

**Verifier and Watcher (built, read-only).** Keep deterministic spec and circuit checks and reproducible reports. Add live results only with block-pinned evidence and explicit warnings. Next steps for the Verifier, none built:

- Sequential circuits: a spec format for state machines and verification through `step()` (state in, state out), bounded by a state-space cap, with reachable-state exploration instead of the full input sweep.
- Wider circuits: symbolic equivalence (BDD or SAT over the decoded netlist) so specs above 12 inputs can be proven from the netlist, with the on-chain `eval` sweep kept as a sampled cross-check. The verdict would state clearly that the proof is over the netlist and the binding to chain behaviour is sampled.
- Block pinning against an archive node so a past report can be re-run at its exact block.
- More networks once TAP-02 (or a later TAP) confirms the semantics there, and an X Layer review of the upgraded factory implementation.

**Architect / NAND compiler (one policy built, local only).** `tapemind candidate` (`src/candidate/`) compiles one structured spec, the 4-bit `amount <= cap` policy, into a deterministic NAND-only TAP-02 netlist and checks it locally on all 256 inputs against an independent reference and the TAP-02 simulator. Its best status is `VERIFIED LOCALLY AGAINST SPEC — NOT ON-CHAIN`, and its artifact is `LOCAL CANDIDATE — NOT TAPED OUT`. No language model is involved, nothing is taped out, and it handles no other policy. It is a deterministic compiler example, not a general AI architect. Possible next steps, none built: an intermediate policy format; more comparator widths with a caller-side domain guard; a general compiler for `compare`/`expr` specs. A future Architect may let a language model *draft* a structured spec from plain language for a person to review; it can never mark anything verified.

## Gate 2: Sandbox / Arena

Runs candidate circuits against exhaustive (where feasible), adversarial, boundary and historical inputs in simulation, and compares candidates on correctness first, then cost and other approved metrics. Correctness and hard invariants stay separate from optimization scores. Results are advisory evidence: a candidate that loses is not promoted; a candidate that wins still needs the Verifier, the Guardian and a human. Larger circuits only with suitable proof methods and stated coverage.

How this description applies today (clarified 2026-12-16 at the owner's request; no requirement was added or removed): where the input space can be enumerated, checking every input covers every boundary case, so adversarial and historical input sets matter for cases that cannot be checked exhaustively, such as wider or stateful policies. The comparison metrics the Arena uses today, NAND count and NAND logic depth (gate levels), are local structural metrics only. Gate 2 does not require showing that they predict TapeOut cost, speed, timing or gas, and nothing here claims such a relationship.

**What exists: a limited local Arena prototype (LOCAL ONLY — NOT TAPED OUT).** `tapemind arena` (`src/arena/arena.js`):

- takes an explicitly supplied spec (only the 4-bit `amount <= cap` policy is supported) and two to sixteen candidate files (`tapemind-arena-candidate/1`, or a saved `tapemind-local-candidate/1` artifact);
- recomputes every declared hash, requires each candidate to be declared for the Arena's exact spec hash, and runs the existing deterministic candidate check on all 256 input pairs; it accepts a candidate only with exactly 256/256 coverage and the reference, TAP-02 simulator and spec witnesses all agreeing;
- reports local structural metrics only for passing candidates: NAND count and NAND logic depth (gate levels), which the Arena computes itself from the validated netlist (`src/arena/depth.js`), ignoring any depth a candidate declares. Netlist byte length (always 7 × NAND count) is shown for reference only and is never compared;
- compares only when every candidate passed (otherwise it fails closed with no comparison outcome), by Pareto dominance on the two metrics: `DOMINATES_ALL_OTHERS`, `TIE` or `TRADE_OFF_NO_OVERALL_WINNER`. There is no weighted score, and no single winner is named when the metrics trade off; the report always has `selected: null` and `promoted: false`;
- writes a deterministic, versioned report (`tapemind-arena-report/2`, Arena 0.2.0, comparison semantics `tapemind-arena-comparison/2`; no timestamps, no paths, sorted by id) and uses no network, wallet, key, signing, transaction or tape-out code (tested);
- can re-check a saved report offline (`tapemind arena --check <report> --spec <spec file> <candidates...>`): it verifies the report's own hash, reruns the Arena from the supplied files and requires an exact canonical-JSON match, so an edited field is caught even if the report's hash was recomputed. This is a consistency check against the supplied files, not authentication: if the report and its inputs are both replaced by a consistent set, it cannot tell which was the original. An older `tapemind-arena-report/1` report is refused (exit 2) and must be regenerated; it is never treated as current.

The compiler's own pick of the smaller of its two constructions inside `tapemind candidate` is unchanged and is a separate thing.

**Gate 2 status: COMPLETE for the current owner-accepted scope.** The owner has explicitly signed off on the 4-bit `amount <= cap` local Arena criteria below. This is a scope-limited acceptance, not production readiness, Gate 3 completion, tape-out or deployment.

**Gate 2 criteria and where each stands** (taken from the Gate 2 description above; current policy: 4-bit `amount <= cap`):

| Criterion | Status |
|---|---|
| Exhaustive checking where feasible | Met for the current policy: every candidate is checked on all 256 input pairs. |
| Boundary inputs | Met for the current policy: every boundary case is among the 256 pairs. |
| Adversarial and historical inputs | Not a separate requirement for the current policy, whose whole input space is already checked. Future scope for cases that cannot be checked exhaustively (see below). |
| Correctness first, kept separate from optimization metrics | Met: metrics are compared only when every candidate passed; otherwise the Arena fails closed with no comparison. |
| Comparison on approved metrics | Met for the current Arena by the owner's decision of 2026-12-16: NAND count and NAND logic depth (gate levels) are the approved local structural comparison metrics, compared side by side by Pareto dominance. Netlist byte size is reference only. |
| Advisory only: a losing candidate is not promoted, and a winning one still needs the Verifier, the Guardian and a human | Met: every report has `selected: null` and `promoted: false`, and there is no promotion path. |
| Larger circuits only with suitable proof methods and stated coverage | Not triggered: the Arena accepts only the 4-bit policy. A condition on future work, not an open item today. |

**Owner decisions on Gate 2.** The owner approved the local structural metrics, Pareto comparison and CLI-only scope described below; the owner has now also given final acceptance for the current Gate 2 scope.

1. **Metrics.** NAND count and NAND logic depth (gate levels) are approved as the current Arena's local structural comparison metrics.
2. **Netlist byte size** is reference only, not an independent metric: in this format it is always 7 × NAND count and adds no information.
3. **Comparison.** NAND count and logic depth are compared side by side, with the existing Pareto outcomes (`DOMINATES_ALL_OTHERS`, `TIE`, `TRADE_OFF_NO_OVERALL_WINNER`). There is no weighted score, and no single overall winner is claimed when the metrics trade off.
4. **No cost claims.** Nothing here claims that these metrics predict TapeOut cost, speed, timing, gas or savings.
5. **Web UI.** An Arena web UI is **not** a Gate 2 requirement. It is a later product/UI follow-up. For the current scope, Gate 2 correctness evidence comes from the 256/256 check and the CLI report re-check; a UI adds no correctness evidence.
6. **Acceptance.** The owner explicitly signed off: “I sign off on the Gate 2 criteria for the current 4-bit `amount <= cap` local Arena. Mark Gate 2 complete.” Gate 2 is therefore **COMPLETE for this defined scope only**.

These decisions change no behaviour: the 4-bit `amount <= cap` scope, fail-closed behaviour, advisory-only status (`selected: null`, `promoted: false`) and every safety restriction are unchanged, and nothing is selected, promoted, deployed or taped out.

**Gate 2 acceptance:** Complete for the current 4-bit `amount <= cap` local Arena scope, based on explicit owner sign-off. No further acceptance item remains for this scope. Future scope (other policies, larger/stateful circuits and optional UI) remains outside this acceptance. This does not complete Gate 3 or authorize release, tape-out, deployment or real-money use.

**Not Gate 2 work.** An Arena web UI panel is a later product/UI follow-up (owner decision, 2026-12-16), not a Gate 2 requirement; the Arena and its report re-check are CLI only today. The Guardian is Gate 3 (below), not a Gate 2 blocker. `tapemind arena --check` is not the Guardian: it is a consistency and reproducibility check of a saved report against supplied files, not a release gate, not authentication and not proof of where the files came from. A future Guardian could use it as one input.

**Future scope (not Gate 2 blockers for the current policy unless the owner approves them as Gate 2 requirements):**

- adversarial and historical input sets, for wider, stateful or otherwise non-exhaustive cases;
- policies other than 4-bit `amount <= cap`, and larger circuits with suitable proof methods and stated coverage;
- an optional, separate study of whether local structural metrics relate to TapeOut cost, speed, timing or gas. It is not part of Gate 2 correctness, and nothing here shows such a relationship. Netlist byte length (7 × NAND count) adds nothing beyond NAND count;
- an Arena web UI panel, as a product/UI follow-up (adds no correctness evidence).

## Gate 3: Guardian / release gate

A deterministic release gate, bound to the exact spec hash, netlist hash, processor implementation and verifier report, that refuses promotion unless: a live VERIFIED report exists for that exact netlist hash and spec hash; the watcher shows no drift since; the implementation matches a reviewed list; and a named human approved. Stale, changed, missing or uncertain evidence blocks release. No automatic tape-out or promotion. Automation cannot bypass it. It is not "un-overridable": the people who own the system keep an emergency pause and permission revocation that work even if the Guardian is wrong or down, and that stop never grants broader withdrawal authority.

A local candidate artifact is only an input to the Guardian, never a pass: the Guardian must re-run the candidate check itself, and promotion stays manual (`guardian.promotion: "never automatic"` in the artifact). The baseline advisory readiness checklist still treats a candidate artifact as "nothing live verified". **Built locally (sandbox only):** role 3 implements the checks above against local evidence and fails closed; its best outcome is `ELIGIBLE_LIVE_ACTION_DISABLED`, and release, tape-out and promotion stay disabled. The Emergency Stop (role 8) is separate and human-controlled. This is not an on-chain gate, has had no security review and has not been accepted by the owner as completing Gate 3. The Arena report re-check (`tapemind arena --check`) is not the Guardian.

## Gate 4: restricted executor (only after security review)

Executes only what the Guardian allowed, within spending limits enforced on-chain or by the wallet, not only computed by a circuit or set in a config file. Starts in shadow mode (computes, does not act) in a test environment, then a small human-approved canary. Narrow smart-account permissions: on-chain budget, target and selector allow-lists, short-lived, revocable, with a tested emergency stop. Uses its own least-privilege key that never passes through TapeMind's verifier or watcher. Monitoring and an evidence record (inputs, circuit version, block, decision, outcome, provenance) must be in place before it runs. **Built locally (simulation only):** shadow comparison (role 27), a simulated executor (role 45) with simulated per-transaction and daily caps, recipient allow-list, expiry and a canary that needs a named human approval, a simulated chain adapter (44), fee fields (46) and a simulated bridge (47). Live payment, signing, tape-out and bridging are disabled. None of the wallet-enforced conditions above exists; they remain required before any real executor.

## Gate 5: learning proposals (Evolver / RSI)

May analyze recorded outcomes and propose new candidate circuits or policies, using chronological and held-out evaluation, human baselines, leakage checks and regression checks. **It only proposes. It never approves, promotes, tapes out or deploys its own changes, and never edits the Verifier, the Guardian, its own permissions or a live policy.** Every proposal is a new untrusted candidate that re-enters at Gate 1 and passes the Arena, Verifier, Guardian and human approval like any other. Failure reports are kept as well as successes. **Built locally (proposals only):** roles 33 to 40; the workflow passes failed-closed candidates and counterexamples to the Evolver as lessons.

## Later (unnumbered): ecosystem, economy and governance

Circuit market, reputation, DAO, treasury, trading, cross-chain, cloning and advanced roles. They are sequenced after Gates 3 to 5 and stay disabled until verification, permission, dispute, sybil-resistance, licensing, legal and security models are concrete and a named human review has accepted each one. Each remains a distinct, separately deployable role unit in the catalog; placing it here is sequencing and safety restriction, not removal or consolidation. Any role that would move or commit value is human-controlled and enters only through the Guardian (Gate 3) and the restricted executor (Gate 4). **Built only in safe local form:** every role here is a sandbox unit that simulates, drafts, proposes or refuses; DAO, economy and reputation are simulators with human veto and human permission decisions; every value-moving, publishing or governance-executing action is disabled. This phase is unnumbered (owner decision); it was briefly called "Gate 6" and that name is withdrawn.

## Roles across the gates

`docs/ROLE_GATE_MAP.md` lists, for every gate, the catalog roles whose home gate it is, the roles that also work at later gates (cross-gate roles), each role's dependencies, and the order of work inside each gate. Building a role whose home gate is Gate 2 does not extend the accepted Gate 2 scope, and its absence does not reopen it. Roles whose home gate is Gate 3, 4, 5 or Later now exist as local sandbox units (see `docs/ROLE_MATRIX.md`); their source status in the catalog (planned, concept and so on) is kept as history. Nothing in the catalog is production-ready, enabled for live use, taped out or deployed.

## Not planned

- Automatic tape-out, deployment or promotion from TapeMind.
- Any feature that would let a language model, an agent or a learning component mark a circuit as verified or approve its own change.
- Rotating RPC endpoints to get around rate limits.

## Wallet feature (BSC Testnet only; merged 2026-12-20)

See [`WALLET.md`](WALLET.md) and [`WALLET_TESTNET.md`](WALLET_TESTNET.md). Status on 2026-12-20: TMTEST (test token, NOT BEM) deployed and verified on BSC Testnet; owner-signed allowlist hosted and VALID; QA Phase 1 and Phase 2 passed in MetaMask (one 1-base-unit transfer, tx `0x0beca881…cdf3f`); testnet transfers enabled and owner-reviewed; mainnet transfers disabled in code.

- **Tests (this package, with the TapeMind OS runtime and the wallet feature).** See `TEST_OUTPUT.txt` for the exact count and versions; run by the agent on Node v22.24.0 / npm 10.9.9 / Ubuntu 24.04.5 LTS only (the previous 887-test package was run on Node v22.23.5). **This package has not been run on Windows or on Node 20.**
- **Existing-wallet connection and BEM recipient preflight (separate feature, `src/wallet/`).** MOCK-TESTED ONLY; transfers DISABLED until the owner supplies and reviews the BEM token, chain and verification-source values (none exists in the project). Connects an existing MetaMask or Bitget wallet with `eth_requestAccounts` only, never switches chains, never signs by itself, never asks for keys or token approvals; recipient verification is fail-closed and bound to the exact chain and address; a transfer, once enabled, needs a fresh check, a confirmation screen, a real user click and the user's signature in the wallet. Mainnet (production) transfers are disabled in code; only a separate, owner-approved testnet configuration could allow a user-confirmed test transfer (`docs/WALLET_TESTNET.md`). Owner decision (2026-12-19): BEM is TapeOut's BEM and the intended chain is BNB Smart Chain, recorded as intent only. TapeOut's reply (2026-12-20, the team's word, not proof): BNB Chain is canonical and X Layer BEM is a LayerZero lock-and-mint copy; no official BEM testnet; no recipient registry or allowlist; bridge control and the BSC token's owner and upgradeability not confirmed. Testnet validation is therefore prepared with an owner-deployed test token that is not BEM (`contracts/TapeMindTestToken.sol`, not deployed) and an owner-signed allowlist (owner's key, owner's signing). No gate status changes because of it. See `docs/WALLET.md`.
**Separate human path (not the executor): existing-wallet connection and BEM recipient preflight** (`src/wallet/`, `docs/WALLET.md`). A person connects their own wallet, the recipient is checked against an owner-configured source, and the person confirms and signs one transfer in their own wallet. No role, agent, Guardian, Evolver, RSI or background job can reach it. In this package it is MOCK-TESTED ONLY and transfers are DISABLED, because no canonical BEM token, chain or verification source has been supplied. It does not change Gate 4: live execution by the executor stays disabled, and this path does not satisfy or replace any Gate 4 condition above. Mainnet (production) transfers are disabled in code (`PRODUCTION_TRANSFERS_PERMITTED_IN_CODE = false`). Next is testnet-only validation (`docs/WALLET_TESTNET.md`, "Final owner checklist"): the owner chose BSC Testnet (chain 97) on 2026-12-20 and testnet mode accepts only that chain; the owner then deploys the test token that is not BEM, creates and signs the allowlist on their own machine, supplies and approves exact testnet values, then runs the browser QA procedure with MetaMask and Bitget Wallet. Any mainnet use needs those results, a security review and the owner's separate written approval, then a reviewed code change.
