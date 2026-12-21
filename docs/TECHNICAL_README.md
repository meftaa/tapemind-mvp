# TapeMind Verifier (MVP)

> **Version note, 22 December 2026.** Older test counts and dates describe their original milestones. Statements that BEM was mock-tested only with transfers disabled refer to the historical BEM flow. Production remains disabled. The separate owner-reviewed TMTEST flow operates only on BSC Testnet 97. See [current testnet operations](TESTNET_OPS.md) and [mainnet blockers](../MAINNET_READINESS.md).

A read-only tool that checks a TapeOut circuit against a spec you declare, exports a reproducible report, and watches the circuit for drift afterwards.

> **This tool checks stated properties under stated assumptions. It does not guarantee that a policy is correct, external data is true, or an application/wallet is secure.**

It never signs anything, never sends a transaction, never asks for a key or seed phrase, never moves funds, never deploys, tapes out or promotes anything. It uses six read-only JSON-RPC methods and nothing else (`eth_chainId`, `eth_blockNumber`, `eth_getBlockByNumber`, `eth_call`, `eth_getStorageAt`, `eth_getCode`). TapeMind is a community tool and is not affiliated with TapeOut. No audit is claimed.

## Current status (read this first)

- **Live result, scoped narrowly.** One live read-only verification has succeeded, run by the person who commissioned this build on their own machine: BNB Smart Chain (chain ID 56), processor `0xb1024b89886b9a34aa4ff5f31c411d708b20a14c`, circuit #3151, at block 139689068 (block time 2026-12-16T13:26:30Z, from the chain). All 256 of 256 inputs matched the POPCOUNT8 spec (`examples/specs/popcount8.json`), and the local TAP-02 simulation of the fetched netlist agreed on all 256. The reports are `examples/live/live-bsc-3151.json` and `.txt`, copied unchanged. The project holds those two report files as its live evidence; the updated TapeMind OS vision document mentions a BscScan screenshot, but this project never received one.
- **What that result does not cover.** It is a statement about that one circuit, that spec and that block only. It does not verify any other circuit or block, the TapeOut protocol as a whole, any wallet, payment or trading agent, or TapeMind OS, and it is not a security audit of anything.
- **Warning: the factory implementation differs from the pinned TAP list.** At block 139689068 the factory's ERC-1967 implementation slot read `0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4`; the pinned list from the TAPs has `0xa68ccf4931d98ad0a4be15ee40542edc0dec6422`. Either the factory was upgraded or the list is out of date. This was not resolved. Research on 2026-12-16 (`docs/FACTORY_IMPLEMENTATION_MISMATCH_REVIEW.md`, documentary only, no chain read) found that the official TapeKit reference implementation has pinned a different BNB Smart Chain factory implementation, `0x77080dd83c16bdf6d71055c3a191fc890b5a8fe2`, since commit `37c617e7e332787c8a32a81e4d7d05a28a06c156` (2026-10-22), so this project's pinned value is out of date against it (the merged TAPs on `main` still list `0xa68ccf49…`). The value the report read, `0x51535d8e…`, matches neither and appears in no official source found, so **the cause remains unresolved** and this warning stands. Later evidence provided by the user (memo, section 7): a user-run follow-up read at block 139712477 (not a re-read of block 139689068) returned the same implementation, and a user-provided BscScan screenshot shows that contract created at block 132387602; the factory's events page could not show its older events, so no `Upgraded` event was confirmed or ruled out. The cause is still unresolved.
- **Warning: the factory is not sealed.** `isSealed()` returned false, so the factory owner can still upgrade circuit code. The user-run follow-up read at block 139712477 also returned `isSealed()` false, and the circuit beacon's owner as the zero address (a value TapeMind itself does not read; see the memo). The result above holds for block 139689068 only; re-verify, and keep the watcher running, before relying on it later.
- **What was checked here, offline, about those reports.** With the project's own code and no network: the JSON's `reportSha256` recomputes to the stored value; `examples/specs/popcount8.json` hashes to the report's spec hash; the netlist hex in the report hashes to the report's netlist hash, is byte-identical to the official TAP-02 vector for #3151, and evaluates locally to popcount for all 256 inputs; the text report is exactly what the project renders from the JSON. The on-chain values themselves (block, eval outputs, implementation slots, `isSealed`) come from the commissioning user's run and were **not** re-read from the build environment, which still cannot reach any RPC endpoint.
- **Tests (this package, with the TapeMind OS sandbox runtime).** See `TEST_OUTPUT.txt` for the exact count and the Node, npm and OS versions. Run by the agent on Linux only, from a fresh extraction; **this package has not been run on Windows or on Node 20.**
- **Tests (baseline 163-test package).** `npm test` passed 163 of 163 (0 failed, 0 skipped) on Node v22.23.5, npm 10.9.9, Ubuntu 24.04.5 LTS (Linux x86_64), in the build environment, run from a fresh extraction of the ZIP. That is the earlier 152 tests (several Arena and re-check tests updated for the new comparison) plus 11 new tests: 10 for NAND logic depth and the Pareto comparison, 1 for refusing older Arena reports. **Node 20 (163-test package):** an independent fresh extraction of the depth-milestone ZIP (SHA-256 `00acc6a53b1ca43778e3050bc44e69c716947b5bad3b9c0e5e7fefcb5753e190`) passed 163/163 on Node v20.20.2/Linux (user-reported, not run here). **Windows (163-test package):** the owner reports a Windows PowerShell 5.1 run on Node v26.13.0: 163 of 163 passed and `npm run arena:check` passed (npm version not captured; user-reported, not run here). The owner then signed off Gate 2 for the 4-bit `amount <= cap` scope. The Windows results below, and the Node 20 results after this one, apply to earlier packages. **Windows (152-test package):** the owner reports `npm.cmd test` in Windows PowerShell on the 152-test package: 152 passed, 0 failed, 0 skipped (Node.js version not captured; user-reported, not run here). **Node 20 (152-test package):** an independent review reports a fresh extraction of the 152-test package passing 152/152 (0 failed, 0 skipped) on Node 20.20.2/Linux (reported by the owner, not run here). **Windows (145-test package):** The owner reported `npm.cmd test` in Windows PowerShell on the 145-test package: 145 passed, 0 failed, 0 skipped (Node.js version not captured; the screenshot does not show it; not run here). **Node 20 (145-test package):** The owner reports that an independent fresh extraction of the 145-test package passed 145/145 on Node 20.20.2/Linux (user-reported, not run here). The results below apply to the earlier 138-test package only. **Node 20:** the owner's review reports 138 of 138 passing on Node 20.20.2 (Linux) from a clean extraction of the 138-test package; that run was not made in this build environment, which has Node 22 only. **Windows:** The owner reported `npm.cmd test` in Windows PowerShell on the earlier 138-test package: 138 passed, 0 failed, 0 skipped (Node.js version not captured; the screenshot does not show it); that run was not made in this build environment. Earlier, the commissioning user reported `npm.cmd test` passing 120 of 120 in Windows PowerShell on the previous version, before the candidate generator (Node version not stated); their run before that, on Node v26.13.0, was 116 passed and 3 failed, and those path failures were fixed.
- **Local candidate generator: LOCAL ONLY — NOT TAPED OUT.** `tapemind candidate` compiles one fixed policy, `allow = amount <= cap` on 4-bit values, into a 20-NAND TAP-02 netlist and checks it exhaustively on all 256 inputs on your own computer. Its best result is `VERIFIED LOCALLY AGAINST SPEC — NOT ON-CHAIN`. Nothing is read from or written to any chain. **The caller must reject values outside 0–15**; it is not a wallet limit or daily budget. See "Local candidate generator" below.
- **Local Arena: limited prototype, LOCAL ONLY — NOT TAPED OUT.** `tapemind arena` checks two or more candidate netlists against one explicitly supplied spec (only the 4-bit `amount <= cap` policy), each on all 256 input pairs with the existing deterministic candidate check, and only when every candidate passes compares them on two local structural metrics, NAND count and NAND logic depth (gate levels), by Pareto dominance: one candidate dominating all others, a tie, or a trade-off with no overall winner. There is no weighted score, and depth is not latency, timing, gas or tape-out cost. It is advisory evidence only: nothing is selected, promoted, rewritten or taped out, and it does not prove the spec is appropriate, protect a wallet or establish on-chain behaviour. `tapemind arena --check` re-checks a saved Arena report offline by rerunning the Arena from the supplied spec and candidate files; it is a consistency check, not authentication. Gate 2 is **COMPLETE for the owner-accepted current 4-bit `amount <= cap` local Arena scope only**. This is not production readiness, tape-out or deployment. See "Local Arena" below.
- **TapeMind OS local sandbox runtime (new).** All 73 catalog roles now exist as separately deployable sandbox units (`src/os/roles/`), with an end-to-end local workflow (goal → Translator → Brain → Main → Architect → NAND → Arena → Verifier → Guardian → evidence → learning proposal), the products TapeAudit, RelayWatch, TapeTrust, Audit Trail and Self-healing, and a 1,000-decision simulation qualification. Everything is offline and deterministic. **Every live action is disabled:** nothing in it deploys, tapes out, promotes, signs, transacts, connects to a wallet or publishes. Its best possible outcome is `ELIGIBLE_LIVE_ACTION_DISABLED`. See [`docs/OS_RUNTIME.md`](OS_RUNTIME.md), [`docs/ROLE_MATRIX.md`](ROLE_MATRIX.md) and [`docs/TRACEABILITY.md`](TRACEABILITY.md).
- **Existing-wallet connection and BEM recipient preflight (new, separate feature): MOCK-TESTED ONLY, transfers DISABLED.** `src/wallet/` and the separate page `src/web/wallet.html` let a user connect an existing MetaMask or Bitget wallet (EIP-1193, EIP-6963 discovery, `eth_requestAccounts` only) and check a BEM recipient against an owner-configured verification source (on-chain registry or owner-signed allowlist) that fails closed. The project holds no BEM token contract, chain ID, decimals, registry or allowlist, so every canonical value is `null`: recipient checks return `NOT_CONFIGURED` and no transfer can be prepared. A transfer, once the owner supplies and reviews the configuration, would need a fresh verification, a confirmation screen, a real user click and the user's own approval and signature in the wallet; nothing is sent automatically, by an agent or in the background. Tested offline with mocks only; never run in a browser or with a real wallet. **Mainnet (production) transfers are disabled in the code**; a separate TESTNET-only configuration (`src/wallet/testnet-config.js`, page `src/web/wallet-testnet.html`) refuses mainnet chain IDs, shares nothing with production, and stays off until the owner supplies and approves exact testnet values. See [`docs/WALLET.md`](WALLET.md) and the testnet checklist and browser QA procedure in [`docs/WALLET_TESTNET.md`](WALLET_TESTNET.md). No real funds or BEM were used. **Owner decision (2026-12-19):** BEM means TapeOut's BEM and the intended chain for this wallet flow is BNB Smart Chain; this is the owner's intent, not an independent confirmation of TapeOut's canonical deployment. **TapeOut's reply (2026-12-20, the team's word, not proof):** BNB Chain is canonical, X Layer BEM is a LayerZero lock-and-mint copy, and there is no official BEM testnet and no recipient registry or allowlist; the bridge's control and the BSC token's owner and upgradeability were not confirmed (details in `docs/WALLET.md`). Testnet mode therefore accepts only an **owner-deployed test token that is not BEM** (reviewed source `contracts/TapeMindTestToken.sol`, symbol `TMTEST`, **not deployed**), the owner chose BSC Testnet (chain 97) on 2026-12-20 and testnet mode now accepts only that chain, **TMTEST is deployed on BSC Testnet at `0x6A39ebbd7f8fcA3e8f47617437260a5A3CCDAeEF` (owner-approved in MetaMask, 2026-12-20; source verified on BscScan Testnet, Exact Match)**; testnet transfers stay off until the allowlist and QA are done, the test token has a fixed supply of 1,000,000 TMTEST with no constructor input, and the prepared recipient source is an owner-signed allowlist, which proves only that the owner listed an exact address for an exact chain and token, not identity, KYC or trustworthiness. No configuration value was filled. **Update 2026-12-20 (after this note was written):** the owner-signed allowlist was created, hosted and checked VALID; browser QA Phase 1 and Phase 2 passed in MetaMask, including one 1-base-unit TMTEST transfer on BSC Testnet (tx `0x0beca8814909c63b5c832666221442158527fc44a53a69ef86514ec7f79cdf3f`); testnet transfers are now enabled and owner-reviewed. Mainnet stays disabled in code. See [`WALLET_TESTNET.md`](WALLET_TESTNET.md).
- **Dates.** The date/clock discrepancy below remains unresolved.
- **Not production-ready.** Nothing here is audited, production-ready or meant for real money.

## TapeMind OS: the vision and this MVP

The project name is **TapeMind**. "TapeBrain" in earlier drafts was a naming mistake.

TapeMind OS is a long-term vision: a human-governed lifecycle in which AI may propose circuits, deterministic tools verify exact behaviour, permissions bound execution, watchers record outcomes, and learning systems may propose (never self-approve) updates. Its rule is: **AI may propose. Deterministic checks must verify. Humans set the limits and keep the emergency stop.** It is not a built product. This MVP is only its first, read-only part: the Verifier and Watcher, plus one local compiler example and a limited local Arena prototype.

The TapeMind OS role catalog has 73 entries: the 71 original role ideas plus the Verifier and the Watcher. By owner decision, every one stays a distinct role that is meant to exist eventually as its own separately deployable unit; none is merged into another, dropped or collapsed. Roles may share libraries and infrastructure, but each keeps its own purpose, deployment boundary, permissions, gate, dependencies, status and acceptance criteria. Each role is deterministic (42), LLM-assisted (27) or human-controlled (4); a deployable unit need not be a language model, and a language model is never the authority for correctness, limits, release or a security PASS. There is no language model in this code. The Emergency Stop is an independent human control, and RSI and the Evolver may only propose. Source catalog status (kept as history): **2 implemented prototypes** (Verifier, Watcher), **6 partial**, **14 planned**, **51 concept**. Build status today: all 73 exist as local sandbox units in `src/os/roles/` with live actions disabled; none is enabled for live use. The per-unit matrix is [`docs/ROLE_MATRIX.md`](ROLE_MATRIX.md). The full catalog is in [`docs/ROLE_CATALOG.md`](ROLE_CATALOG.md), and the gate, cross-gate and dependency map in [`docs/ROLE_GATE_MAP.md`](ROLE_GATE_MAP.md).

The roadmap is gated, in this order, and each gate needs the one before it: verifier/compiler (prototype exists) → sandbox/Arena → Guardian/release gate → restricted executor (only after security review) → learning proposals. RSI or any learning component never approves or deploys its own changes. See [`docs/ROADMAP.md`](ROADMAP.md).

TapeAudit, RelayWatch and TapeTrust are described by the idea owner as related trust work. Their capabilities are owner-described and unverified; this project has no code from them and no integration with them.

## What it does

- **Verify.** Reads a deployed circuit at one pinned block, evaluates it with `eval(id, inputs)` for **every** input combination (up to 10 inputs by default, 12 at most), compares each output bit with your spec, and lists counterexamples. It also downloads the circuit's netlist, decodes it with the TAP-02 rules, simulates it locally and checks that the simulation reproduces every on-chain output, so the netlist hash in the report is bound to the behaviour that was checked.
- **Report.** Produces a JSON report (and a text version) with chain, block, timestamp, processor, circuit ID, dimensions, netlist hash, spec and spec hash, method and coverage, verdict, counterexamples, warnings, RPC details and failures, tool version and a report hash. Nothing is published.
- **Watch.** Polls a few read-only values (RPC health, block freshness, factory registration and seal, implementation addresses, proxy code hash, circuit dimensions, netlist hash) and compares them with the last verification. States are OK / WARNING / FAIL / UNKNOWN, never "PASS". Things it cannot see are listed as NOT OBSERVABLE.
- **Release readiness.** An advisory checklist built from the report and the watcher. It cannot approve anything.

## What it does not do

- It does not verify stateful circuits (circuits with LATCH state). They are reported **UNSUPPORTED**.
- It does not check circuits with more than 12 inputs exhaustively. With sampling turned on it gives **PARTIAL / SAMPLED**, which can find a counterexample but never returns VERIFIED.
- It does not judge whether your spec is the right policy, whether the data fed into the circuit is true, or whether any wallet, agent or app actually uses the circuit or enforces its answer.
- It does not read transaction history or wallet permissions.
- It has no backend, no account and no storage. The web UI runs entirely in your browser.

## Local candidate generator (local only, not taped out)

`tapemind candidate` is a separate command (`src/candidate/`) that turns one structured policy spec into a candidate TAP-02 netlist and checks that candidate locally. It is a prototype step toward the later Architect/Guardian stages, not part of the live Verifier, and the live `verify` and `watch` commands never load it.

**The policy** (`examples/specs/spend-cap.json`, reused unchanged: it already matched this definition exactly):

| Pins | Meaning |
|---|---|
| input 0, 1, 2, 3 | `amount`, unsigned 4-bit, least significant bit first: pin 0 is worth 1, pin 1 is 2, pin 2 is 4, pin 3 is 8 |
| input 4, 5, 6, 7 | `cap`, unsigned 4-bit, least significant bit first: pin 4 is worth 1, pin 5 is 2, pin 6 is 4, pin 7 is 8 |
| output 0 | `allow`: 1 exactly when `amount <= cap`, otherwise 0 |

Packed TAP-02 style (LSB first), the single input byte is `amount + 16 * cap`; the single output byte has `allow` in bit 0 and bits 1 to 7 zero.

> **Values above 15 must be rejected by the caller before the circuit.** Amount and cap are abstract values in the same units, from 0 to 15. Four input bits cannot hold 16 or more: if a caller truncated 20 to its low 4 bits (4), the circuit would answer for 4, not 20, and could allow something it should refuse. The circuit cannot detect this. Negative, fractional and non-numeric values must be rejected too. `src/candidate/policy.js` has `assertInDomain()` for that guard.

**What it does**

- Compiles the policy into combinational logic built only from NAND records (no LATCH, no REF), deterministically: no network, no clock, no randomness. Two constructions are built (`borrow-ripple`: amount <= cap exactly when cap minus amount does not borrow; `mux-chain`: the highest differing bit decides). Both are checked on all 256 inputs first; only if both pass is the smaller one selected.
- Checks the candidate on every one of the 256 (amount, cap) pairs. On each pair the independent reference (`referenceAllow`, a plain integer comparison in `src/candidate/policy.js` that does not use the compiler, the spec evaluator or the netlist) is compared with: the project's TAP-02 simulator (`src/core/tap02.js`) running the emitted bytes, the compiler's own gate model, and the declared spec's evaluator (`src/core/spec.js`). A pass needs all 256 pairs checked, every witness equal to the reference, a well-formed NAND-only netlist, strict output padding, and every declared hash recomputing exactly. The compiler's own model can never certify on its own.
- Writes an artifact (`tapemind-local-candidate/1`) with the exact spec and its hash, the netlist bytes and hash, the pin mapping, the gate count, the compiler version, every candidate considered, the coverage (256/256) and the status `LOCAL CANDIDATE — NOT TAPED OUT`. The artifact has no timestamp, so the same spec and compiler version give a byte-identical file.
- `tapemind candidate --check file.json` re-checks a saved artifact from scratch and trusts nothing in it.

**Current candidate (compiler 0.1.0, `examples/specs/spend-cap.json`)**

| | |
|---|---|
| Spec SHA-256 | `0x35e886567d97245ec4e07b6c02c9b4de1b0c1c2523534b1243bf1bab9f9affde` |
| Netlist SHA-256 | `0x20c7a1919175dcc2d08c559fb09a549a272e0213b52a5955f85d36ccb40f4723` (140 bytes) |
| Gates | 20 NAND, 0 LATCH, 0 REF; nIn 8, nOut 1, nState 0 (`borrow-ripple`; `mux-chain` was 30) |
| Coverage | 256/256 |
| Result | `VERIFIED LOCALLY AGAINST SPEC — NOT ON-CHAIN` |
| Stage | `LOCAL CANDIDATE — NOT TAPED OUT` |

The artifact is in `examples/candidates/spend-cap-candidate.json` and `.txt`; a test checks it equals a fresh build.

**What it does not do**

- It has not been taped out, deployed, registered or evaluated on any chain. Nothing was signed or sent. It is not audited, not production-ready and not safe for real money.
- A local check is a proof about this netlist's bytes under the TAP-02 rules as implemented here. A live on-chain verification (`tapemind verify`) is a different thing: it calls the deployed contract's `eval` at a pinned block. Only that can say what a deployed circuit does, and only for that block.
- It is a per-transaction comparator. It is not a daily budget, balance tracker, payment executor or wallet policy, and it does not enforce wallet permissions or spending limits by itself. Something that moves funds would have to consult it and act on its answer.
- It supports only this one policy. Any other spec (other names, order, operator, fields, outputs) is refused as unsupported.

**Four separate states.** The artifact lists them; this phase can reach only the first two.

1. Generated local candidate.
2. Local exhaustive check passed (256/256): `LOCAL CHECK PASSED — NOT ON-CHAIN`.
3. Live on-chain verification: not reached.
4. Taped out / deployed: not reached.

**Commands**

```bash
node bin/tapemind.js candidate --spec examples/specs/spend-cap.json --out candidate.json --text candidate.txt
npm run candidate                                   # same, printed to the terminal
node bin/tapemind.js candidate --check candidate.json
node --test test/candidate.test.js                  # only the candidate tests
npm test                                            # everything
```

Exit codes for `candidate`: 0 only when the local check passed (local only, never on-chain); 1 when a mismatch was found (counterexamples with amount, cap, expected and actual `allow` are printed); 2 for anything else (unsupported or malformed spec, incomplete sweep, hash mismatch, unreadable file). The web UI has a "Local candidate" tab that runs the same code in the browser and never uses the green live style.

**How a later Guardian/release gate would use it.** The artifact's `guardian` section says promotion is never automatic. A gate may read the artifact as one input, but it must re-run the check itself (`--check`), and it must not move the candidate to tape-out or deployment on the strength of the file. Before any release, a person reviews the policy and its 0-15 domain; the owner tapes the circuit out through TapeOut (not TapeMind); a live `tapemind verify` of the deployed circuit must pass with a netlist hash equal to the candidate's; and funds must be limited where they actually move. The readiness checklist treats a candidate artifact as "nothing live verified", and `watch --baseline` refuses it.

## Local Arena (limited prototype; LOCAL ONLY — NOT TAPED OUT)

`tapemind arena` (`src/arena/arena.js`) is a first, deliberately small piece of the Gate 2 Sandbox/Arena. It compares two or more candidate circuits for **one explicitly supplied spec** and writes a deterministic comparison report. It is not part of the live Verifier: `verify` and `watch` never load it, and it imports no RPC, network, session or mock-node code.

**Before this milestone** the only comparison was inside `tapemind candidate`: the compiler builds two constructions, checks both and emits the smaller one. That is unchanged. The Arena is separate: it takes candidate files from anywhere (including that compiler), trusts nothing in them, and never picks or promotes anything.

**What it does, for every candidate**

1. Reads the candidate file: either `tapemind-arena-candidate/1` (an id, the spec hash it was made for, the netlist hex and hashes) or a saved `tapemind-local-candidate/1` artifact. Anything else, including live or mock verification reports, is refused.
2. Recomputes every declared hash: the candidate file hash (or the artifact hash, plus the artifact's own full re-check), the netlist hash and the spec hash. A candidate declared for a different spec hash than the Arena's spec fails.
3. Runs the existing deterministic candidate check (`src/candidate/check.js`) against the Arena's spec on all 256 (amount, cap) pairs: the independent integer reference, the TAP-02 simulator and the declared spec's evaluator must agree on every pair.
4. Accepts the candidate only if that check passed with exactly **256/256** coverage and all three witnesses. The Arena re-asserts this itself (`arenaAccepts`), so even a checker that reported a partial or sampled sweep as a pass would be refused.
5. Records the spec hash, the candidate/artifact hash, the netlist hash, the outcome, the coverage and, **only for a passing candidate**, local structural metrics: NAND gate count and **NAND logic depth (gate levels)**. The Arena computes depth itself (`src/arena/depth.js`) from the validated netlist bytes, decoded again with the TAP-02 parser; any depth or metric a candidate file declares is ignored. Primary inputs (and the two constant signals) have depth 0, each NAND has depth 1 + the larger depth of its two inputs, and the circuit depth is the largest depth of any output; gates that reach no output count toward NAND count but not toward depth. These are local structural counts only. They are not latency, timing, gas, tape-out cost or financial savings, and nothing in this project shows that depth predicts execution time, gas or cost on TapeOut. Netlist byte length is always exactly 7 × NAND count for these NAND-only TAP-02 netlists, so it is shown for reference only: it is not an independent cost metric, is never compared and never breaks a tie.

**Comparison** (Arena 0.2.0, report format `tapemind-arena-report/2`, comparison semantics `tapemind-arena-comparison/2`). Correctness comes first. Candidates are compared only when **every** submitted candidate (at least two) passed; otherwise the Arena fails closed (`ARENA_FAILED_CLOSED`) and gives no comparison outcome. Passing candidates are compared on two dimensions, NAND count and NAND logic depth, by **Pareto dominance**: a candidate dominates another if it is no worse on both and better on at least one. The report lists, for every candidate, whether it is on the Pareto front and which candidates dominate it, plus the lowest NAND count and the lowest depth with the candidates that reach them. The outcome is one of:

- `DOMINATES_ALL_OTHERS`: one candidate dominates every other one (named in `dominantCandidate`, advisory only);
- `TIE`: two or more candidates share the same NAND count and depth and nothing beats them (`tiedCandidates`; no winner);
- `TRADE_OFF_NO_OVERALL_WINNER`: the Pareto front holds different (NAND count, depth) points, for example fewer NAND but more levels against more NAND but fewer levels. No winner is named; choosing is a human decision.

No weighted score is computed. The report always has `selected: null`, `promoted: false`, `tapedOut: false`, `onChain: false`, `networkAccess: "none"`. The same netlist submitted under two ids is flagged as identical.

**Fails closed on:** a missing or unsupported spec; fewer than 2 or more than 16 candidates; duplicate ids; a malformed or unreadable candidate; a candidate for another spec hash; any hash that does not recompute; a wrong function (counterexamples listed); incomplete coverage; a candidate claiming an on-chain or taped-out state.

**Reproducible.** No timestamps and no file paths in the report; candidates are sorted by id, so the same spec and candidate files in any order give a byte-identical report with the same `reportSha256`.

**Example** (`examples/arena/`, regenerated by `node scripts/arena-examples.js`, checked by a test to equal a fresh build):

| Candidate | Outcome | Coverage | NAND | NAND logic depth | Pareto | Netlist SHA-256 |
|---|---|---|---|---|---|---|
| `borrow-ripple` | passed full local check | 256/256 | 20 | 8 | on the front | `0x20c7a191…40f4723` |
| `mux-chain` | passed full local check | 256/256 | 30 | 11 | dominated by `borrow-ripple` | `0x6b735f8f…80e79b8a` |

Comparison: `DOMINATES_ALL_OTHERS`, `borrow-ripple`, advisory only, not selected or promoted. Spec hash `0x35e886567d97245ec4e07b6c02c9b4de1b0c1c2523534b1243bf1bab9f9affde`. Report `reportSha256` `0x4c04ebdec0f1e7c8c513e1496511e41a8033027c202433fa38cf9cddefce4079`.

The tests also build a third correct circuit, a 22-NAND carry-select comparator with depth 6. Against `borrow-ripple` (20 NAND, depth 8) it is a `TRADE_OFF_NO_OVERALL_WINNER`: fewer NAND on one side, fewer levels on the other. It is a test fixture only, not a shipped candidate.

```bash
node bin/tapemind.js arena --spec examples/specs/spend-cap.json examples/arena/candidates/borrow-ripple.json examples/arena/candidates/mux-chain.json --out arena.json --text arena.txt
node bin/tapemind.js arena --spec examples/specs/spend-cap.json --builtin      # the compiler's two constructions (same as npm run arena)
node bin/tapemind.js arena --spec examples/specs/spend-cap.json --builtin examples/candidates/spend-cap-candidate.json   # adds the saved artifact: a TIE
node --test test/arena.test.js                                                  # only the Arena tests
node bin/tapemind.js arena --check examples/arena/arena-spend-cap.json --spec examples/specs/spend-cap.json examples/arena/candidates/borrow-ripple.json examples/arena/candidates/mux-chain.json   # re-check the saved report (same as npm run arena:check)
node --test test/arena-recheck.test.js                                          # only the re-check tests
node --test test/arena-depth.test.js                                            # only the depth and Pareto tests
```

Exit codes for `arena`: 0 when the comparison is complete (advisory, local only); 1 when a candidate gave counterexamples; 2 for any other fail-closed result.

**Re-checking a saved Arena report (offline, CLI only).** `tapemind arena --check <arena-report.json> --spec <spec file> <candidate.json> [...]` (`src/arena/recheck.js`) treats the saved report as untrusted input. It parses it and checks its shape, recomputes its own `reportSha256`, reruns the Arena from scratch on the spec file and candidate files you supply (the report's own spec, candidates, statuses, metrics and outcome are never used as inputs), and requires the saved report to equal the new one. `--builtin` works as it does for `arena`, for a report made with it.

- **What counts as a match:** both reports are compared as canonical JSON (keys sorted, no insignificant whitespace), so indentation, line breaks, spaces between tokens and key order are ignored. Every value must be equal, `reportSha256` included, and whitespace inside a string value is part of the value. An edit to any field (candidate results, metrics, coverage, comparison, status, label, hashes, limitations, an added or removed field) is caught even if the report's own hash was recomputed, and the output names the first differing field in canonical order.
- **Report versions.** Only the current format, `tapemind-arena-report/2` with comparison semantics `tapemind-arena-comparison/2`, is accepted. A saved `tapemind-arena-report/1` report (Arena 0.1.0, which ranked by NAND count then byte length and had no depth) is refused with exit 2 and a message to regenerate it with the current Arena from the same inputs; it is never treated as current. Relabelling an old report as `/2` (even with its hash recomputed) fails as a content mismatch. A copy of the old example report is kept in `test/fixtures/arena-report-v1-spend-cap.json` for this test.
- **Fails closed on:** a report that is not JSON, not an object, not `tapemind-arena-report/2` (older Arena reports, and live, mock, candidate and re-check reports, are refused) or has no valid `reportSha256`; a self-hash that does not recompute; a different, missing or malformed spec file (a built-in example name is not accepted here); a missing, extra, changed, swapped or unreadable candidate file; any content difference.
- **Exit codes for `arena --check`:** 0 only when the saved report is reproduced exactly and records a complete comparison; 3 when it is reproduced exactly but records a failed-closed Arena (no comparison result to rely on); 2 for any re-check failure. A re-check never turns a failed result into a pass.
- **What it is not.** It is a consistency and reproducibility check against the supplied files. It is not authentication, a signature or tamper-proof storage, and it does not prove where the spec or candidate files came from. If the report and its supplied inputs are both replaced by a consistent set, the re-check passes and cannot establish which version was the original (a test shows this). A reproduced report is still advisory only.

**What an Arena result does not mean.** It does not prove that the specification is appropriate, does not protect a wallet or enforce a limit, does not establish on-chain behaviour, and does not make any candidate fit for real-world use. Release would still need a live read-only verification, the Guardian/release gate (only a local sandbox Guardian exists, in `src/os`, and its release action is disabled) and a named human approval.

**Gate 2 is COMPLETE for the owner-accepted current 4-bit `amount <= cap` local Arena scope only.** The owner approved NAND count and NAND logic depth (gate levels) as local structural comparison metrics, compared side by side using the existing Pareto outcomes, with no weighted score or single winner when metrics trade off. Netlist byte size (always 7 × NAND count) is reference only; there are no TapeOut cost, speed, timing, gas or savings claims. An Arena web UI is a later product/UI follow-up, not a Gate 2 requirement; current-scope correctness evidence comes from the 256/256 check and CLI report re-check. This sign-off does not imply production readiness, Gate 3 completion, tape-out or deployment. Not Gate 2 blockers for the current policy: adversarial and historical input sets (all 256 input pairs are already checked; those sets are future scope for wider, stateful or otherwise non-exhaustive cases); other policies and larger circuits (future scope); and any study of whether NAND count or NAND logic depth relates to TapeOut cost, speed, timing or gas (separate from Gate 2 correctness; nothing here shows such a relationship). The Guardian is Gate 3 work, and `arena --check` is not the Guardian.

## Verdicts

| Label | Meaning |
|---|---|
| VERIFIED AGAINST SPEC | Live network, right chain ID, fresh block, processor registered with the factory, implementation state readable, every input combination evaluated on-chain at the pinned block and equal to the spec, **and** the downloaded netlist reproduces every on-chain output. |
| MISMATCH | At least one input gives a different output from the spec (counterexamples listed), or the spec's input/output count differs from the circuit's. A mismatch found before an RPC failure is still a mismatch. |
| PARTIAL / SAMPLED | No counterexample among sampled inputs. Not a proof. |
| UNKNOWN | Not enough trustworthy data: stale node, unreadable implementation state, a revert during the sweep, netlist that does not reproduce on-chain behaviour, cancelled run. |
| UNSUPPORTED | Stateful circuit, too many inputs, processor not registered, circuit does not exist, invalid input. |
| RPC ERROR | Wrong chain, unreachable node, timeout, malformed RPC data, rate limit, call budget reached. |
| MOCK DATA | Anything run in mock mode. The would-be outcome is shown next to it, but a mock run can never display VERIFIED. |
| LOCAL SIMULATION ONLY | A pasted netlist simulated locally. No chain was read. |

The tool fails closed: missing data, stale data, mismatched hashes, unknown implementation state and incomplete checks never show as a successful verification.

## Setup and commands

Requires Node.js; `package.json` declares Node.js `>=20`. For this package's own test count and versions, see `TEST_OUTPUT.txt`. The rest of this paragraph is about the baseline 163-test package: `npm test` passed 163 of 163 on Node v22.23.5 (npm 10.9.9, Ubuntu 24.04.5 LTS, Linux) in the build environment. An independent fresh extraction of the depth-milestone ZIP (SHA-256 `00acc6a53b1ca43778e3050bc44e69c716947b5bad3b9c0e5e7fefcb5753e190`) passed 163/163 on Node v20.20.2/Linux (user-reported, not run here). The owner reports 163/163 and a passing `arena:check` on Windows PowerShell 5.1, Node v26.13.0 (npm version not captured; not run here). For the earlier 152-test package, the owner reports `npm.cmd test` in Windows PowerShell: 152 passed, 0 failed, 0 skipped (Node.js version not captured; user-reported, not run here), and an independent review reports a fresh extraction passing 152/152 (0 failed, 0 skipped) on Node 20.20.2/Linux (reported by the owner, not run here). For the earlier 145-test package, the owner reports 145 of 145 (0 failed, 0 skipped) with `npm.cmd test` in Windows PowerShell (Node.js version not captured; not run here), and 145 of 145 on Node 20.20.2 (Linux) from an independent fresh extraction (not run here). For the earlier 138-test package, the owner's review reports 138 of 138 on Node 20.20.2 (Linux), and the owner reports 138 of 138 (0 failed, 0 skipped) with `npm.cmd test` in Windows PowerShell (Node.js version not captured); neither was run here. There are no dependencies to install.

```bash
cd tapemind-mvp
npm test                      # whole suite, no network access needed (count and versions in TEST_OUTPUT.txt; baseline 163-test package: 163/163 on Node 22.23.5 Linux here, on Node 20.20.2 Linux from an independent fresh extraction, and on Windows PowerShell 5.1 Node v26.13.0, both user-reported; the earlier 152-test package was owner-reported 152/152 on Windows PowerShell, Node.js version not captured, and 152/152 on Node 20.20.2 Linux from an independent review; the earlier 145-test package was owner-reported 145/145 on Windows PowerShell and Node 20.20.2 Linux; the earlier 138-test package was owner-reported on Node 20.20.2 Linux and Windows PowerShell)
npm start                     # web UI on http://127.0.0.1:5173 (local only)
npm run sample-report         # regenerates examples/reports/sample-mock-*.{json,txt}
node bin/tapemind.js help
npm run os:roles              # TapeMind OS sandbox: list the 73 role units
npm run os:run                # end-to-end local workflow (stops at the first human gate without --operator)
npm run os:qualify            # 1,000-decision simulation qualification (not proof of safety)
npm run os:relays             # RelayWatch on the offline relay fixture
node bin/tapemind-role.js guardian --example   # run one role unit in its own process
```

### Verify a live circuit (run this on your own machine)

The build environment for this MVP cannot reach any blockchain RPC endpoint; its one attempt on BNB Smart Chain #3151 was refused by the network proxy (`examples/live/ATTEMPT.md`). The first command below was later run successfully by the commissioning user on their own machine: VERIFIED AGAINST SPEC for circuit #3151 at block 139689068, with the factory warnings described under "Current status" (`examples/live/live-bsc-3151.json` / `.txt`). The other two have not been run. Each makes about 270 read-only calls for 8 inputs and stays far below the documented public RPC limits.

```bash
# BNB Smart Chain circuit #3151: TAP-02 records its netlist bytes and says its outputs are the popcount of its 8 inputs.
node bin/tapemind.js verify --network bsc \
  --processor 0xb1024b89886b9a34aa4ff5f31c411d708b20a14c --circuit 3151 \
  --spec examples/specs/popcount8.json --out report-3151.json --text report-3151.txt

# BNB Smart Chain circuit #4707: TAP-02 lists it as 2 inputs, 1 output, 1 NAND gate. That it is NAND(a, b) is a guess to check.
node bin/tapemind.js verify --network bsc \
  --processor 0x50a994e71615474b55559ff4f500928fbc339dd9 --circuit 4707 --spec NAND2

# X Layer circuit #1: a community project reports it behaves as XOR2 (project-authored claim).
node bin/tapemind.js verify --network xlayer \
  --processor 0x839bdd6fa7a66416a609a735e11de5411b98574e --circuit 1 --spec XOR2
```

If you are behind an HTTPS proxy, note that Node's built-in `fetch` ignores `HTTPS_PROXY`; run with `NODE_USE_ENV_PROXY=1` (Node 22.21 or newer).

Options: `--rpc <https url>` to use another endpoint, `--batch-size 1` if an endpoint rejects JSON-RPC batches, `--max-inputs 12` to raise the exhaustive limit, `--sample 64 --seed 1` for a labelled sampled check. Every report includes a `reproduce` command of this same form (`node bin/tapemind.js verify ...`), to run from the project folder. There is no npm package to install; do not use `npx tapemind`, which would look for a package of that name on the npm registry. Exit codes for `verify` and `local`: 0 only for VERIFIED on a live network, 1 for MISMATCH, 2 for everything else, 3 for mock or local-only results. (`candidate` has its own codes, listed in its section.)

What could still go wrong on a live run, and what you would see:
- The endpoint refuses batches: RPC ERROR with "batch response has the wrong number of entries". Use `--batch-size 1`.
- The browser UI cannot reach the endpoint because of CORS: the result is RPC ERROR. Use the CLI, which makes the same calls.
- The deployed code differs from the addresses pinned in TAP-02/TAP-10 (expected on X Layer, where community projects report an upgraded factory): the verdict is kept but shown with a warning, and the readiness checklist marks the implementation item "not met".

### Web UI hosting

Start the local UI with `npm start`. It listens only on `127.0.0.1`. Set `PORT` to change the default 5173. The old `HOST` and `ALLOWED_HOSTS` overrides no longer apply. Static files and the read-only OS API use the same listener, which requires a loopback Host on the actual port and a matching HTTP Origin if supplied. Local access does not authenticate a user. See [the control review](SECURITY_REVIEW.md).

### Watch

```bash
node bin/tapemind.js watch --network bsc --baseline report-3151.json            # every 60 s, Ctrl+C to stop
node bin/tapemind.js watch --network bsc --baseline report-3151.json --once     # one pass
```

The baseline must be a verification report (`tapemind-report/1`); a local candidate artifact is refused. The interval is at least 30 s. After an RPC problem the delay doubles up to 15 minutes. On a rate limit the watcher stops and waits for you; it never switches to another endpoint.

### Mock mode

```bash
node bin/tapemind.js scenarios                         # list mock scenarios
node bin/tapemind.js verify --network mock --scenario xor-vs-and
```

Mock mode replaces `fetch` with an in-memory fake JSON-RPC node (`src/core/mocknode.js`) that serves fixture circuits under fake addresses and chain ID 31337. Everything else (RPC client, ABI decoding, TAP-02 decoder, verifier, report) runs the same code as live mode. Mock results are labelled MOCK DATA in the UI header, on the result, at the top of every report and in the exit code. The fixtures include the netlist bytes TAP-02 recorded from BNB Smart Chain circuit #3151, replayed from the file, which is not a live read.

Scenarios: `nand`, `xor-vs-and`, `popcount8`, `spend-cap`, `stateful`, `wide`, `rate-limit`, `rpc-down`, `wrong-chain`, `malformed-eval`, `netlist-differs`, `impl-changed`, `stale`.

## Spec format

Specs are JSON documents in the `tapemind-spec/1` format. Inputs and outputs are named and packed LSB-first, as in TAP-02 (input 0 is bit 0 of the first byte). A definition is one of:

- `builtin`: NAND2, AND2, OR2, NOR2, XOR2, XNOR2, NOT, BUF, AND3, OR3, XOR3, MAJ3, MUX2, HALF_ADDER, FULL_ADDER, POPCOUNT8, PARITY8, LE4.
- `expr`: one boolean expression per output, using `and or xor not` (or `& | ^ ! ~`), parentheses, 0 and 1.
- `table`: the full truth table as one integer per input combination.
- `compare`: an unsigned comparison between two bit fields, or a field and a constant (`<= < >= > == !=`), such as a spending cap.

Examples are in `examples/specs/`: `nand2`, `and2`, `xor2`, `popcount8`, `spend-cap` (allow when amount <= cap), `allow-deny` (an allow/deny policy), `parity12`, `not`. Each spec has a SHA-256 hash over its canonical JSON, recorded in the report.

## Supported circuits and limits

- TAP-02 netlists (NAND, LATCH, REF records). REF sub-circuits are fetched at the same block, checked for factory registration and simulated, up to 4 levels deep and 64 distinct targets.
- Combinational circuits only for verdicts. Exhaustive up to 10 inputs by default, 12 at most (4,096 `eval` calls). Up to 30 outputs.
- Tool limits: 2 MiB netlist, 200,000 elements and gates, 4,096 state bits.
- RPC: 150 ms minimum gap between requests, batches of 8, 10 s timeout, at most 2 retries on network errors and 5xx, a budget of 4,500 calls per run (enough for one 12-input sweep), and a full stop on HTTP 429 or a rate-limit error.
- A result describes the pinned block only.

## Verified facts, assumptions and limitations

**Verified from primary sources (official TapeOut repositories and chain documentation):**
- Netlist encoding, signal numbering, beat semantics, LSB-first bit packing, output padding, well-formedness rules and the read-only functions `circuitInfo`, `netlist`, `eval`, `step` with their selectors: [TAP-02](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md) (status: Draft). Its authors say these were confirmed read-only against BNB Smart Chain mainnet only.
- The TAP-02 test vectors (`fixtures/tap02-vectors.json`, SHA-256 `1a02f5cf…203b` as pinned in TAP-02). TapeMind's decoder and evaluator reproduce every valid vector and reject every ill-formed vector with the reference implementation's exact reason.
- Factory, beacon and implementation addresses, chain IDs (BNB Smart Chain 56, X Layer 196), and the statements that the factory is upgradeable, not sealed and has no published independent audit: [TAP-10](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-10.md) and TAP-02 Deployments.
- Factory functions `isCPU`, `isSealed` and the beacon's `implementation()`: [TapeKit SPEC](https://github.com/TapeOutProtocol/TapeKit/blob/main/SPEC.md).
- Default RPC endpoints and their limits: [BNB Chain JSON-RPC docs](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/) (`https://bsc-dataseed.bnbchain.org`, 10K requests per 5 minutes, `eth_getLogs` disabled) and [X Layer RPC docs](https://web3.okx.com/onchainos/dev-docs/xlayer/developer/rpc-endpoints/rpc-endpoints) (`https://rpc.xlayer.tech`, 100 requests per second per IP).
- Every function selector used is recomputed from its signature with keccak-256 in the tests, and the ERC-1967 implementation slot is recomputed too.

**Project claims (community, not official, not relied on for verdicts):**
- TruthTable and Bastion Warden report that X Layer processor `0x839bdd…574e` circuit #1 is XOR2 and #2 is NAND2, and that the X Layer factory implementation now differs from TAP-10. TapeMind treats these as hints and detects implementation differences itself.
- Gatewright, Fusebox, TapeGate Agent and ANNEAL were read as prior art for UX and failure handling. No code was copied.

**Reproduced behaviour:** in the build environment, only against the TAP-02 vectors and the mock node; no live chain read was possible there (`examples/live/ATTEMPT.md`). One live read-only run, by the commissioning user on their own machine, verified BNB Smart Chain circuit #3151 against POPCOUNT8 at block 139689068 (`examples/live/live-bsc-3151.*`); its on-chain values were not re-read from the build environment.

**Assumptions:**
- X Layer contracts behave as TAP-02 describes. TAP-02 says this was not compared. A changed implementation produces a warning.
- `eval` reflects the circuit's behaviour for the inputs given. The local netlist simulation cross-check exists so that a disagreement shows as UNKNOWN rather than VERIFIED.
- The public endpoints return honest data. TapeMind checks the chain ID and block freshness, but a dishonest node could still lie consistently. Use an endpoint you trust for anything important.

**Limitations and risks:**
- The TapeOut factory can be upgraded by its owner. A verification is a statement about one block. Keep the watcher running and re-verify after any change.
- A matching circuit says nothing about who feeds it inputs or whether anything enforces its output.
- The web UI talks to the RPC endpoint from your browser. Do not paste endpoint URLs that contain API keys; TapeMind strips credentials and query strings before they reach a report, but the full URL is still sent by your browser.
- The UI was checked for syntax, module wiring and serving, but not opened in a real browser: the build environment has no browser or preview.

## Dates

These are separate dates and should not be confused:

- **Build timestamp: 16 December 2026 (container clock, unverified).** Every timestamp in this project (report `createdAt`, watcher log times, `TEST_OUTPUT.txt`, file and ZIP modification times) comes from the build container's system clock in UTC, read through Node's `Date` or the `date` command. The chat app's server time showed the same day. This date was not checked against any outside time source.
- **Research snapshot date: 8 December 2026.** This is the date the TapeMind OS Deep Dive gives for its own research. Its statements about TapeOut and community projects describe that snapshot.
- **Clock difference (unresolved).** The person who commissioned this build reports that their own session shows 8 December 2026, while the build container's clock showed 16 December 2026. Which is right has not been verified. One piece of evidence since then: the live report's block 139689068 has a block time of 2026-12-16T13:26:30Z, taken from the chain itself, and the same report's `createdAt` (2026-12-16T13:26:40Z, from the clock of the machine that ran it) agrees with it and with the build container's clock. That does not explain the 8 December date the user sees, so the discrepancy stays unresolved. No timestamp was edited, backdated or forward-dated to reconcile anything.
- **TAP-02 document date: 4 October 2026.** "TAP-02 Draft (2026-10-04)" is the date printed on the TAP-02 document itself.

In mock reports the block time is the fake node's, which is the run time from the build container's clock. In a live report the block time comes from the chain.

## Project layout

```
bin/tapemind.js          CLI (verify, local, watch, readiness, candidate, arena, scenarios, examples, os)
bin/tapemind-role.js     TapeMind OS worker boundary: runs ONE role unit in its own process (sandbox only)
scripts/serve.js         local static server for the UI (127.0.0.1 by default, strict CSP, Host check)
scripts/run-tests.js     test runner behind `npm test` (lists test/*.test.js itself, no glob; run here on Node 22.23.5; owner-reported on Node 20.20.2 for the 138- and 145-test packages)
scripts/sample-reports.js regenerates the MOCK DATA samples (`npm run sample-report`)
scripts/arena-examples.js regenerates the LOCAL ONLY Arena examples in examples/arena/
scripts/gen-os-manifests.js  writes the 73 role manifests from src/os/catalog.js (--check to verify)
scripts/gen-role-matrix.js   writes docs/ROLE_MATRIX.md and docs/role-matrix.json (--check to verify)
src/core/                framework-free core, used by the CLI, the UI and the tests
  tap02.js  spec.js  rpc.js  abi.js  keccak.js  adapter.js  networks.js
  verify.js  report.js  watcher.js  readiness.js  session.js  mocknode.js  examples.js  hex.js
src/candidate/           LOCAL ONLY candidate generator (not used by verify/watch)
  policy.js     the amount <= cap policy, domain guard and independent reference
  compiler.js   deterministic NAND-only TAP-02 compiler (two constructions)
  check.js      exhaustive 256-input check; the only place a local pass is decided
  artifact.js   artifact build, hashes, text rendering, --check re-verification
src/arena/arena.js       LOCAL ONLY Arena (limited prototype): compares candidates for one spec, correctness first;
                         advisory only, never selects, promotes or tapes out (not used by verify/watch)
src/arena/depth.js       NAND logic depth (gate levels) of a validated NAND-only netlist; a local structural count,
                         not latency, timing, gas or tape-out cost
src/arena/recheck.js     offline re-check of a saved Arena report against the supplied spec and candidate files
                         (`arena --check`); a consistency check, not authentication; refuses older report formats
src/web/                 static UI (index.html, app.js, styles.css)
src/os/                  TapeMind OS local sandbox runtime (offline; every live action disabled)
  kernel/      permissions, evidence log, simulated clock, human console, budget, SIM ledger, proposer, runtime
  circuit/     bounded policy format, compiler, NAND optimiser, sandbox Arena, genetics, versions
  roles/       the 73 role units, NN-key/index.js + manifest.json each
  workflow/    end-to-end pipeline and the 1,000-decision qualification
  products/    TapeAudit, RelayWatch, TapeTrust, audit export, self-healing
  ecosystem/   Agent DAO, Agent Economy, reputation (simulators, human veto)
  fixtures/    offline fixtures
fixtures/                official TAP-02 vectors
examples/specs/          example specs
examples/reports/        sample MOCK DATA reports (match, mismatch) and a sample mock watch run
examples/candidates/     spend-cap-candidate.json/.txt: the local candidate artifact (LOCAL ONLY, NOT TAPED OUT)
examples/arena/          candidates/borrow-ripple.json, candidates/mux-chain.json and arena-spend-cap.json/.txt:
                         the Arena example (LOCAL ONLY, NOT TAPED OUT, advisory)
examples/live/           live-bsc-3151.json/.txt: the user's successful live run (#3151, block 139689068);
                         attempt-bsc-3151.* and ATTEMPT.md: the build environment's refused attempt (RPC ERROR)
test/                    node:test suites (*.test.js) and shared helpers (helpers.js, not a test file)
test/os/                 TapeMind OS kernel, catalog, circuit, workflow, qualification, products, ecosystem, CLI tests
test/roles/              one test file per role unit (73) and the shared harness (_harness.js)
test/fixtures/           arena-report-v1-spend-cap.json: the old (format /1) Arena example report, kept so a test
                         can show the re-check refuses it
docs/ARCHITECTURE.md     where this code sits in TapeMind OS, data flow and trust boundaries
docs/ROADMAP.md          gated roadmap: verifier/compiler, Arena, Guardian, restricted executor, learning proposals
docs/ROLE_CATALOG.md     the 73 TapeMind OS catalog roles: status, mode, boundary, permissions, gate, restrictions, acceptance criteria
docs/ROLE_GATE_MAP.md    the 73 roles placed on the gates, with cross-gate roles, dependencies and sequencing
docs/ROLE_MATRIX.md      generated: the 73 role units with IDs, gates, permissions, live actions modelled and tests
docs/TRACEABILITY.md     every source-brief item mapped to where it is implemented and tested
docs/OS_RUNTIME.md       how to run and test the TapeMind OS sandbox runtime
docs/DEFECT_LEDGER.md    defects found and fixed during the OS build, and open limitations
docs/FACTORY_IMPLEMENTATION_MISMATCH_REVIEW.md  research memo on the #3151 factory implementation warning (status: unresolved)
IMPLEMENTATION_SUMMARY.md
BUILD_NOTES.md
```
