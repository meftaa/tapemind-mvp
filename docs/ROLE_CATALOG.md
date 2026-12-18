# TapeMind OS role catalog: 73 distinct role units

This is the complete TapeMind OS role catalog: the 71 original role ideas plus the Verifier and Watcher foundation roles, 73 entries in all. It started as documentation and architecture planning. Since 2026-12-16 (container clock) every entry also exists as a local sandbox unit in `src/os/roles/` with its own manifest, worker boundary and tests; the per-unit detail is in [`ROLE_MATRIX.md`](ROLE_MATRIX.md). The **Status** given for each role below is its source catalog status, kept as history. Nothing here is production-ready, enabled for live use, taped out or deployed: every live action is disabled. The gate order and every dependency are also laid out in [`ROLE_GATE_MAP.md`](ROLE_GATE_MAP.md).

**Naming.** The project is **TapeMind**. "TapeBrain" in earlier drafts was a naming mistake.

## Owner decision (2026-12-16, container clock)

- All 71 original role ideas stay **distinct** and are meant to exist eventually as **separately deployable role units**. None is merged into another, dropped or collapsed.
- The Verifier (1) and Watcher (2) are two additional foundation roles: **73 catalog entries in total**.
- Shared libraries and infrastructure are allowed (for example the TAP-02 core library, the read-only RPC client or an evidence store), but every role keeps its own identity, purpose, deployment boundary, permissions, gate assignment, dependencies, status and acceptance criteria.
- Every role is classified as **deterministic**, **LLM-assisted** or **human-controlled**. A deployable unit need not be a language model.
- Words that earlier meant merging, dropping or deferring a role now mean only **sequencing** (built after another role or gate) or a **safety restriction** (sandbox-only, human control, or disabled until a named condition). No role is removed.
- The Emergency Stop (8) stays an independent human control. RSI (35) and the Evolver (34) may only propose; they can never approve or deploy a change.

This replaces the earlier "overlaps and consolidation" section of this file, which recommended folding roles into a few modules.

## Count check

The source *TapeMind OS Master Role Catalog* numbers 73 roles. Its note says these are the 71 original named concepts plus the Verifier and Watcher, and that the Emergency Stop is one of the 71 originals, treated as a human control rather than an AI agent. Here, entries 1 and 2 are the Verifier and Watcher, and entries 3 to 73 are the 71 originals: **2 + 71 = 73**. One inconsistency in the source: its consolidation heading says "do not build 74 separate models", while its own count is 73. This catalog uses 73.

**Governing rule.** AI may propose. Deterministic checks must verify. Humans set the limits and keep the emergency stop. A language model is never the authority for circuit correctness, wallet limits, release approval or a security PASS. There is no language model anywhere in the current code.

## Keys

**Status**

| Status | Meaning |
|---|---|
| IMPLEMENTED PROTOTYPE | Exists in this project as working, tested code. Not production-ready, not audited. |
| PARTIAL | Only a narrow example or one part of the role exists. |
| PLANNED | Described in detail in `docs/ROADMAP.md`; no code. |
| CONCEPT | Has a purpose, gate and restrictions here, but no detailed design yet; no code. |

**Mode** (how the unit is built; a unit need not be a language model)

| Mode | Meaning |
|---|---|
| Deterministic | Ordinary code with tests. Decides nothing by model output. |
| LLM-assisted (proposals only) | A language model may draft or suggest. Every output is checked by deterministic code and, where impact is high, a person. It never verifies, approves, sets a limit or acts on its own. |
| Human-controlled | A person holds the authority, backed by contract, wallet or multisig mechanisms. |

**Gates** (full map in `ROLE_GATE_MAP.md`). A role's *home gate* is the roadmap stage it belongs to: it may not be built or run beyond its stated restriction before that gate's preconditions hold. A completed gate does not mean its roles are built. *Cross-gate* lists later gates where the role also has duties.

| Gate | Name | Status |
|---|---|---|
| Gate 0 | Policy and evidence | Human work: one narrow policy defined. No catalog role has this as its home gate. |
| Gate 1 | Verifier + compiler | Prototype exists: read-only Verifier + Watcher; one local compiler example (20-NAND `amount <= cap`, LOCAL ONLY — NOT TAPED OUT). |
| Gate 2 | Sandbox / Arena | COMPLETE only for the owner-accepted 4-bit `amount <= cap` local Arena scope. Other Gate 2 roles exist as local sandbox units; the acceptance does not cover them. |
| Gate 3 | Guardian / release gate | Local fail-closed sandbox Guardian built; live release disabled; not accepted as Gate 3 completion. |
| Gate 4 | Restricted executor | Simulation and shadow only; no wallet; a real executor opens only after Gate 3 and an independent security review. |
| Gate 5 | Learning proposals | Proposal-only sandbox units built; proposals only, ever. |
| Later (unnumbered) | Ecosystem, economy and governance | Safe local forms built (simulate, draft, propose or refuse); live actions disabled. Each role needs its own threat model and review before it is enabled for anything live. |

**Restrictions.** *Read-only*: may run now, read-only. *Sandbox-only*: local or test environments only, never live systems or funds. *Human control*: a person must approve its outputs or holds the authority. *Disabled until condition*: stays off even after its home gate opens, until the named review or condition is met. Every role whose home gate is 3 or later is also simply unbuilt.

## Current snapshot (what the status column is based on)

- **Verifier + Watcher: read-only prototype.** It never signs, sends a transaction, tapes out, deploys or moves funds.
- **One live check, scoped narrowly.** BNB Smart Chain processor `0xb1024b89886b9a34aa4ff5f31c411d708b20a14c`, circuit #3151, matched POPCOUNT8 on all 256 inputs at block 139689068, and the local TAP-02 simulation agreed. Run by the project owner on their own machine; reports in `examples/live/live-bsc-3151.*`, unchanged. This covers that circuit, that spec and that block only: not the TapeOut protocol, any wallet or agent, or TapeMind OS, and it is not an audit. **Two warnings stand:** the factory implementation differs from the pinned TAP list, and the factory is not sealed. The cause is unresolved.
- **Local candidate: 4-bit `amount <= cap`, 20 NAND, LOCAL ONLY — NOT TAPED OUT.** Exhaustively checked locally on 256/256 inputs. Not taped out, not evaluated on-chain, not a wallet limit. The caller must reject values outside 0–15.
- **Local Arena: limited prototype, LOCAL ONLY — NOT TAPED OUT.** Compares candidates for the one supported policy on 256/256 inputs, on NAND count and NAND logic depth by Pareto dominance (no weighted score; trade-offs have no overall winner); advisory only. A saved Arena report can be re-checked offline against its supplied inputs (`arena --check`).
- **Tests:** 163 pass on Node 22.23.5/Linux in the build environment. An independent fresh extraction of the depth-milestone ZIP passed 163/163 on Node 20.20.2/Linux (user-reported, not run here). This 163-test package has not been run on Windows. For the earlier 152-test package, the owner reports `npm.cmd test` in Windows PowerShell: 152 passed, 0 failed, 0 skipped (Node.js version not captured; user-reported, not run here), and an independent review reports a fresh extraction passing 152/152 (0 failed, 0 skipped) on Node 20.20.2/Linux (reported by the owner, not run here). The owner reports 145/145 (0 failed, 0 skipped) in Windows PowerShell for the 145-test package (Node.js version not captured; not run here); the owner reports that an independent fresh extraction of this 145-test package passed 145/145 on Node 20.20.2/Linux (user-reported, not run here). For the earlier 138-test package, the owner's review reports 138/138 on Node 20.20.2/Linux (not run here), and the owner reports 138/138 (0 failed, 0 skipped) in Windows PowerShell (Node.js version not captured; not run here).
- **Dates:** the 8 vs 16 December date/clock discrepancy is **unresolved** (see README, "Dates").

## Summary of all 73 roles

| # | Role | Pri | Status | Mode | Home gate | Cross-gate | Restrictions |
|---|---|---|---|---|---|---|---|
| 1 | Circuit Verifier | P0 | IMPLEMENTED PROTOTYPE | Deterministic | 1 | 2, 3, 5 | read-only |
| 2 | Watcher | P0 | IMPLEMENTED PROTOTYPE | Deterministic | 1 | 3, 4 | read-only |
| 3 | Guardian / Release Gate | P0 | PLANNED | Deterministic | 3 | 4, 5 | human control |
| 4 | NAND Agent | P0 | PARTIAL | Deterministic | 1 | 2, 5 | sandbox-only |
| 5 | Architect | P0 | PARTIAL | Deterministic | 1 | 2, 5 | sandbox-only, human control |
| 6 | Arena | P0 | PARTIAL | Deterministic | 2 | 5 | sandbox-only |
| 7 | Audit Trail | P0 | PARTIAL | Deterministic | 1 | 3, 4, 5 | — |
| 8 | God Mode / Emergency Stop | P0 | PLANNED | Human-controlled | 3 | 4, 5, 6 | human control |
| 9 | Circuit Doctor | P1 | PLANNED | LLM-assisted | 2 | 5 | sandbox-only |
| 10 | Mutation Lab | P2 | CONCEPT | Deterministic | 2 | 5 | sandbox-only |
| 11 | DNA Bank | P2 | CONCEPT | Deterministic | 2 | 5 | sandbox-only |
| 12 | Translator | P1 | PLANNED | LLM-assisted | 1 | 2 | sandbox-only, human control |
| 13 | Language | P1 | CONCEPT | LLM-assisted | 1 | 2 | human control |
| 14 | Brain | P1 | PLANNED | LLM-assisted | 2 | 3, 4, 5 | sandbox-only |
| 15 | Main | P1 | PLANNED | Deterministic | 2 | 3, 4, 5 | sandbox-only |
| 16 | Super | P2 | CONCEPT | Deterministic | 3 | 4, 5 | disabled until condition |
| 17 | King | P2 | CONCEPT | Deterministic | 3 | 4, 5 | human control, disabled until condition |
| 18 | Queen | P2 | CONCEPT | LLM-assisted | 5 | 6 | human control |
| 19 | Infinity | P3 | CONCEPT | Deterministic | 6 | — | disabled until condition |
| 20 | Soldier | P2 | CONCEPT | Deterministic | 2 | 4 | sandbox-only |
| 21 | Wizard | P2 | CONCEPT | LLM-assisted | 2 | 5 | sandbox-only |
| 22 | Collection Data | P1 | PLANNED | Deterministic | 3 | 4, 5 | — |
| 23 | Memory | P1 | PLANNED | Deterministic | 3 | 5 | — |
| 24 | Oracle | P2 | CONCEPT | Deterministic | 4 | 5 | disabled until condition |
| 25 | Whale Watcher | P2 | CONCEPT | Deterministic | 4 | — | human control |
| 26 | Scout | P2 | CONCEPT | LLM-assisted | 3 | 4 | human control |
| 27 | Shadow | P2 | CONCEPT | Deterministic | 4 | 5 | read-only |
| 28 | Spy | P2 | CONCEPT | LLM-assisted | 6 | — | disabled until condition |
| 29 | Spy Satellite | P3 | CONCEPT | Deterministic | 6 | — | disabled until condition |
| 30 | Ghost | P3 | CONCEPT | Deterministic | 4 | — | disabled until condition |
| 31 | News | P2 | CONCEPT | LLM-assisted | 6 | — | human control |
| 32 | Weather | P2 | CONCEPT | Deterministic | 6 | — | disabled until condition |
| 33 | Dream | P2 | CONCEPT | Deterministic | 5 | — | sandbox-only |
| 34 | Evolver | P2 | CONCEPT | LLM-assisted | 5 | — | sandbox-only, human control, disabled until condition |
| 35 | RSI | P2 | CONCEPT | LLM-assisted | 5 | — | sandbox-only, human control, disabled until condition |
| 36 | Teacher | P2 | CONCEPT | LLM-assisted | 5 | — | human control |
| 37 | Agent School | P3 | CONCEPT | Deterministic | 5 | — | sandbox-only |
| 38 | Mirror | P2 | CONCEPT | LLM-assisted | 5 | — | human control |
| 39 | Time Travel | P2 | CONCEPT | Deterministic | 5 | — | sandbox-only |
| 40 | Prophet | P3 | CONCEPT | LLM-assisted | 6 | — | human control |
| 41 | Clone | P3 | CONCEPT | Deterministic | 6 | — | human control, disabled until condition |
| 42 | Fusion | P3 | CONCEPT | Deterministic | 6 | — | disabled until condition |
| 43 | Child Factory | P3 | CONCEPT | Deterministic | 6 | — | human control, disabled until condition |
| 44 | Chain Agent | P2 | PARTIAL | Deterministic | 1 | 4 | read-only, human control, disabled until condition |
| 45 | Executor | P2 | PLANNED | Deterministic | 4 | 5 | human control, disabled until condition |
| 46 | Gas Fee | P2 | CONCEPT | Deterministic | 4 | — | — |
| 47 | Bridge | P3 | CONCEPT | Deterministic | 6 | — | human control, disabled until condition |
| 48 | NFT | P3 | CONCEPT | Deterministic | 6 | — | human control, disabled until condition |
| 49 | Red Team | P1 | PLANNED | Deterministic | 2 | 3, 4, 5 | sandbox-only |
| 50 | Police | P1 | CONCEPT | Deterministic | 4 | 5 | human control |
| 51 | Lawyer | P2 | CONCEPT | LLM-assisted | 4 | — | human control |
| 52 | Judge | P2 | CONCEPT | LLM-assisted | 6 | — | human control, disabled until condition |
| 53 | Chaos | P2 | PARTIAL | Deterministic | 2 | 4 | sandbox-only |
| 54 | Peace | P3 | CONCEPT | LLM-assisted | 6 | — | human control |
| 55 | Backup | P1 | PLANNED | Deterministic | 3 | 4 | — |
| 56 | Phoenix | P2 | CONCEPT | Deterministic | 4 | — | human control |
| 57 | Healer | P2 | CONCEPT | LLM-assisted | 4 | — | human control |
| 58 | Doctor | P1 | PLANNED | Deterministic | 3 | 4 | — |
| 59 | BEM Treasury | P3 | CONCEPT | Human-controlled | 6 | — | human control, disabled until condition |
| 60 | Banker | P3 | CONCEPT | Human-controlled | 6 | — | human control, disabled until condition |
| 61 | Farmer | P3 | CONCEPT | LLM-assisted | 6 | — | human control, disabled until condition |
| 62 | Hunter | P2 | CONCEPT | LLM-assisted | 6 | — | human control |
| 63 | Sniper | P3 | CONCEPT | Deterministic | 6 | — | human control, disabled until condition |
| 64 | Tank | P3 | CONCEPT | Human-controlled | 6 | — | human control, disabled until condition |
| 65 | Game | P3 | CONCEPT | LLM-assisted | 6 | — | sandbox-only, disabled until condition |
| 66 | Social | P2 | CONCEPT | LLM-assisted | 6 | — | human control |
| 67 | Support | P1 | PLANNED | LLM-assisted | 1 | 2, 3, 4 | read-only |
| 68 | Artist | P3 | CONCEPT | LLM-assisted | 6 | — | human control |
| 69 | Writer | P1 | PLANNED | LLM-assisted | 1 | 2, 3, 4, 5 | human control |
| 70 | Emotion | P3 | CONCEPT | LLM-assisted | 6 | — | human control, disabled until condition |
| 71 | Time | P2 | CONCEPT | Deterministic | 3 | 4, 5 | — |
| 72 | Builder | P2 | CONCEPT | LLM-assisted | 2 | 3, 4, 5 | sandbox-only, human control |
| 73 | Energy | P2 | CONCEPT | Deterministic | 2 | 4 | — |

## Role entries

Every entry has the same fields. "Depends on" names roles that must exist (in at least their restricted form) before this role is enabled; shared libraries are named in the deployment boundary.

### A. Foundational trust and circuit roles

#### 1. Circuit Verifier

- **Priority / status:** P0 / IMPLEMENTED PROTOTYPE. Today: `src/core/verify.js`, `tapemind verify`. One live check: #3151 POPCOUNT8 at block 139689068, with both factory warnings.
- **Mode:** Deterministic
- **Purpose:** Compare a circuit's actual behaviour with a declared spec and produce a reproducible, bounded report.
- **Deployment boundary:** Own CLI command (`tapemind verify` / `local`) and UI panel; shared TAP-02/spec core library and read-only RPC client.
- **Permissions:** Can: call 6 allow-listed read-only RPC methods, read specs and netlists, write local reports. Cannot: sign, send transactions, hold keys, tape out, approve a release.
- **Gate:** home Gate 1 (Verifier + compiler); cross-gate Gate 2, Gate 3, Gate 5
- **Depends on:** none. **Needed by:** Watcher (2), Guardian / Release Gate (3), NAND Agent (4), Arena (6), Audit Trail (7), Circuit Doctor (9), Mutation Lab (10), DNA Bank (11), Main (15), Wizard (21), Evolver (34), RSI (35), Chain Agent (44), NFT (48), Red Team (49).
- **Restriction:** Active, read-only.
- **Acceptance criteria:** (1) Exhaustive check for combinational circuits up to 12 inputs; fail-closed verdicts (done, prototype). (2) Stateful (LATCH) and wider circuits get suitable proof methods with stated coverage before any VERIFIED claim. (3) Tested on the supported Node/OS platforms for each release.

#### 2. Watcher

- **Priority / status:** P0 / IMPLEMENTED PROTOTYPE. Today: `src/core/watcher.js`, `tapemind watch`.
- **Mode:** Deterministic
- **Purpose:** Re-check observable chain, processor and circuit signals against a verification baseline; report drift, stale data, RPC failures and unknown state.
- **Deployment boundary:** Own CLI command (`tapemind watch`); shared read-only RPC client; runs as its own process.
- **Permissions:** Can: read-only polling, local logs. Cannot: reroute to another endpoint, take any action, move funds.
- **Gate:** home Gate 1 (Verifier + compiler); cross-gate Gate 3, Gate 4
- **Depends on:** Circuit Verifier (1). **Needed by:** Guardian / Release Gate (3), Collection Data (22), Whale Watcher (25), Shadow (27), Executor (45), Police (50), Chaos (53), Doctor (58).
- **Restriction:** Active, read-only. States are OK / WARNING / FAIL / UNKNOWN, never PASS.
- **Acceptance criteria:** (1) Detects netlist, implementation, chain and freshness drift against a report baseline (done, prototype). (2) Feeds the Guardian (3) a machine-readable drift state before Gate 3 closes. (3) Continuous operational monitoring defined, with outage behaviour, before Gate 4.

#### 3. Guardian / Release Gate

- **Priority / status:** P0 / PLANNED. Today: Only the advisory readiness checklist (`src/core/readiness.js`) exists; it enforces nothing.
- **Mode:** Deterministic
- **Purpose:** Enforce release requirements for an exact spec hash, netlist hash, processor implementation, verifier report, permission scope, expiry and human approval.
- **Deployment boundary:** Own service or CLI with its own config and audit log; separate from the Verifier and from the emergency stop.
- **Permissions:** Can: read reports, drift state and approval records; block release. Cannot: approve without a named human, edit its own rules, override the emergency stop, tape out.
- **Gate:** home Gate 3 (Guardian / release gate); cross-gate Gate 4, Gate 5
- **Depends on:** Circuit Verifier (1), Watcher (2), Audit Trail (7), God Mode / Emergency Stop (8). **Needed by:** King (17), Shadow (27), Evolver (34), RSI (35), Clone (41), Fusion (42), Child Factory (43), Executor (45), Bridge (47), Police (50), BEM Treasury (59), Banker (60), Sniper (63), Tank (64).
- **Restriction:** Built as a local sandbox unit that fails closed; promotion is never automatic and the live release action is disabled.
- **Acceptance criteria:** (1) Refuses release unless a live VERIFIED report matches the exact netlist and spec hashes, the Watcher shows no drift and a named human approved. (2) Stale, changed, missing or uncertain evidence blocks release (tested). (3) Cannot be bypassed by any automated role, including RSI (35) and Evolver (34).

#### 4. NAND Agent

- **Priority / status:** P0 / PARTIAL. Today: `src/candidate/compiler.js`: 4-bit `amount <= cap`, 20 NAND, not taped out; caller must reject values outside 0–15.
- **Mode:** Deterministic
- **Purpose:** Compile a supported logic policy into NAND-only TAP-02 netlist candidates and report mapping and size.
- **Deployment boundary:** Own module and CLI (`tapemind candidate`); shared TAP-02 core library; no network.
- **Permissions:** Can: read specs, write local candidate artifacts. Cannot: tape out, deploy, call any network.
- **Gate:** home Gate 1 (Verifier + compiler); cross-gate Gate 2, Gate 5
- **Depends on:** Circuit Verifier (1). **Needed by:** Architect (5), Arena (6), Main (15).
- **Restriction:** Local only. Outputs are LOCAL ONLY — NOT TAPED OUT.
- **Acceptance criteria:** (1) Deterministic NAND-only output checked on every input against an independent reference (done for one policy). (2) Each new policy or width ships with its own exhaustive or bounded check and caller-side range guard.

#### 5. Architect

- **Priority / status:** P0 / PARTIAL. Today: One structured policy compiled deterministically; no natural-language path.
- **Mode:** Deterministic
- **Purpose:** Turn an approved structured policy into candidate logic or netlists, recording its parent policy and tool version.
- **Deployment boundary:** Own module; drafts from Translator (12) only after a human approves the structured spec.
- **Permissions:** Can: read approved specs, emit candidates. Cannot: mark anything verified, tape out, approve its own result.
- **Gate:** home Gate 1 (Verifier + compiler); cross-gate Gate 2, Gate 5
- **Depends on:** NAND Agent (4), Translator (12). **Needed by:** Arena (6).
- **Restriction:** Local only. Ambiguous goals go back to the human, never guessed.
- **Acceptance criteria:** (1) Each candidate carries its spec hash, compiler version and provenance. (2) No candidate leaves the sandbox without the Verifier (1) and the Arena (6).
- **Note:** A language model may later draft specs through Translator (12); the compiler itself stays deterministic.

#### 6. Arena

- **Priority / status:** P0 / PARTIAL. Today: `src/arena/`: 256/256 per candidate, NAND count and NAND logic depth, Pareto comparison, advisory only, CLI only.
- **Mode:** Deterministic
- **Purpose:** Run exhaustive, adversarial and historical tests and compare candidate behaviour and cost, correctness first.
- **Deployment boundary:** Own CLI command (`tapemind arena`, `arena --check`); shared candidate check; no network.
- **Permissions:** Can: read candidates and specs, write advisory reports. Cannot: select, promote or tape out (`selected: null`, `promoted: false`).
- **Gate:** home Gate 2 (Sandbox / Arena); cross-gate Gate 5
- **Depends on:** Circuit Verifier (1), NAND Agent (4), Architect (5). **Needed by:** Circuit Doctor (9), Mutation Lab (10), Main (15), Wizard (21), Dream (33), Evolver (34), RSI (35), Agent School (37), Time Travel (39), Red Team (49), Energy (73).
- **Restriction:** Sandbox-only, advisory.
- **Acceptance criteria:** (1) Gate 2 COMPLETE for the owner-accepted 4-bit `amount <= cap` local scope only. (2) Non-exhaustive policies get adversarial and historical input sets (with Time Travel 39) before they are accepted.
- **Note:** The role stays PARTIAL because its full purpose (adversarial, historical, wider policies) is broader than the accepted scope.

#### 7. Audit Trail

- **Priority / status:** P0 / PARTIAL. Today: Local JSON/text reports with self-hashes and reproduce commands; candidate and Arena artifacts.
- **Mode:** Deterministic
- **Purpose:** Record spec, netlist, hashes, tools, block, method, coverage, warnings, approvals and outcomes for later review.
- **Deployment boundary:** Own append-only store and writer; shares the evidence-store infrastructure with Collection Data (22) and Memory (23) but has its own schema and access rules.
- **Permissions:** Can: append records. Cannot: edit or delete history (corrections are appended and linked).
- **Gate:** home Gate 1 (Verifier + compiler); cross-gate Gate 3, Gate 4, Gate 5
- **Depends on:** Circuit Verifier (1). **Needed by:** Guardian / Release Gate (3), DNA Bank (11), Collection Data (22), Ghost (30), Executor (45), Backup (55), Writer (69).
- **Restriction:** Local reports only today.
- **Acceptance criteria:** (1) Every report reproducible from its stored inputs (done locally). (2) Append-only approval and release record in place before Gate 3 closes. (3) Execution outcomes recorded before Gate 4 canary.

#### 8. God Mode / Emergency Stop

- **Priority / status:** P0 / PLANNED
- **Mode:** Human-controlled
- **Purpose:** Let an accountable human pause execution and revoke agent permissions.
- **Deployment boundary:** Independent human control backed by contract or wallet mechanisms; outside every AI role and outside the Guardian.
- **Permissions:** Can: pause, revoke. Cannot: grant broader spending or arbitrary withdrawal.
- **Gate:** home Gate 3 (Guardian / release gate); cross-gate Gate 4, Gate 5, Later (unnumbered)
- **Depends on:** none. **Needed by:** Guardian / Release Gate (3), King (17), Infinity (19), Oracle (24), Clone (41), Child Factory (43), Executor (45), Bridge (47), Police (50), BEM Treasury (59), Banker (60), Sniper (63), Tank (64).
- **Restriction:** Human control only. Designed and tested before Gate 4 opens.
- **Acceptance criteria:** (1) Pause and revocation tested end to end in a test environment before any executor exists. (2) Works when the Guardian or any agent is wrong or down. (3) Separated keys or roles, with documented recovery.
- **Note:** Not an AI agent. It keeps its own catalog entry and deployment boundary.

#### 9. Circuit Doctor

- **Priority / status:** P1 / PLANNED. Today: Counterexamples are already listed by the Verifier and candidate check; there is no Doctor.
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Diagnose mismatches, malformed netlists, failed proof runs and counterexamples; suggest a repair candidate.
- **Deployment boundary:** Own sandbox service; reads Verifier and Arena outputs.
- **Permissions:** Can: read counterexamples and reports, propose a repair. Cannot: mark a repair verified.
- **Gate:** home Gate 2 (Sandbox / Arena); cross-gate Gate 5
- **Depends on:** Circuit Verifier (1), Arena (6). **Needed by:** none.
- **Restriction:** Sandbox-only; every repair is a new untrusted candidate.
- **Acceptance criteria:** (1) Every suggested repair re-enters the Verifier (1) and Arena (6) and is labelled untrusted until both pass.

#### 10. Mutation Lab

- **Priority / status:** P2 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Make controlled small edits to a candidate and measure whether behaviour or cost changes.
- **Deployment boundary:** Own sandbox service; no network.
- **Permissions:** Can: create mutated candidates. Cannot: edit a live circuit or any existing candidate in place.
- **Gate:** home Gate 2 (Sandbox / Arena); cross-gate Gate 5
- **Depends on:** Circuit Verifier (1), Arena (6). **Needed by:** none.
- **Restriction:** Sandbox-only.
- **Acceptance criteria:** (1) Every mutation is a new versioned candidate with a parent link, fully re-checked.

#### 11. DNA Bank

- **Priority / status:** P2 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Store reusable netlist patterns, provenance, parent/child links and compatible components.
- **Deployment boundary:** Own store; shares evidence-store infrastructure.
- **Permissions:** Can: store and serve patterns with provenance. Cannot: confer correctness on reuse.
- **Gate:** home Gate 2 (Sandbox / Arena); cross-gate Gate 5
- **Depends on:** Audit Trail (7), Circuit Verifier (1). **Needed by:** none.
- **Restriction:** Local store.
- **Acceptance criteria:** (1) Every assembled candidate is verified from scratch; licensing and provenance recorded.

### B. Human interface, planning and orchestration

#### 12. Translator

- **Priority / status:** P1 / PLANNED
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Turn English, Bangla or other natural-language requests into a draft structured policy and ask clarifying questions.
- **Deployment boundary:** Own service; output is a draft spec file only.
- **Permissions:** Can: draft specs, ask questions. Cannot: certify a spec, send it onward without human review.
- **Gate:** home Gate 1 (Verifier + compiler); cross-gate Gate 2
- **Depends on:** none. **Needed by:** Architect (5), Language (13).
- **Restriction:** Drafts only; a human approves every structured spec.
- **Acceptance criteria:** (1) A human reviews limits, units, defaults and assumptions before the Architect (5) sees a draft. (2) Ambiguity produces a question, not a guess (tested on example prompts).

#### 13. Language

- **Priority / status:** P1 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Localize the interface, reports and policy explanations across languages.
- **Deployment boundary:** Own localization service; separate from Translator (12) but sharing its glossary.
- **Permissions:** Can: translate display text. Cannot: change numeric, logical or legal meaning; critical fields stay structured.
- **Gate:** home Gate 1 (Verifier + compiler); cross-gate Gate 2
- **Depends on:** Translator (12). **Needed by:** none.
- **Restriction:** Human review for critical policy fields.
- **Acceptance criteria:** (1) Numbers, hashes, labels such as LOCAL ONLY — NOT TAPED OUT and warnings are never paraphrased.

#### 14. Brain

- **Priority / status:** P1 / PLANNED
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Plan: break a user goal into bounded tasks, artifacts and required approvals.
- **Deployment boundary:** Own planner service; calls Main (15) to run tasks.
- **Permissions:** Can: propose plans. Cannot: hold a signing key, bypass checks, approve a policy.
- **Gate:** home Gate 2 (Sandbox / Arena); cross-gate Gate 3, Gate 4, Gate 5
- **Depends on:** Main (15). **Needed by:** Super (16), Queen (18).
- **Restriction:** Sandbox/offline workflows first.
- **Acceptance criteria:** (1) Plans are data that Main (15) executes; a failed check can never be turned into a pass.
- **Note:** Sequenced after Main (15).

#### 15. Main

- **Priority / status:** P1 / PLANNED
- **Mode:** Deterministic
- **Purpose:** Coordinate task status and call the appropriate tools and roles.
- **Deployment boundary:** Own orchestrator service with explicit task rules; the first orchestration unit to be built.
- **Permissions:** Can: invoke allowed tools, track status. Cannot: approve, sign, or change another role's permissions.
- **Gate:** home Gate 2 (Sandbox / Arena); cross-gate Gate 3, Gate 4, Gate 5
- **Depends on:** Circuit Verifier (1), NAND Agent (4), Arena (6). **Needed by:** Brain (14), Super (16), Soldier (20).
- **Restriction:** Sandbox/offline first.
- **Acceptance criteria:** (1) Runs the candidate → Arena → Verifier sequence offline with every step logged. (2) Task rules are deterministic and tested.

#### 16. Super

- **Priority / status:** P2 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Coordinate specialist work and detect task conflicts across roles.
- **Deployment boundary:** Own coordination service above Main (15); deterministic conflict rules.
- **Permissions:** Can: flag conflicts, pause a task for human review. Cannot: resolve a safety disagreement or approve.
- **Gate:** home Gate 3 (Guardian / release gate); cross-gate Gate 4, Gate 5
- **Depends on:** Main (15), Brain (14). **Needed by:** King (17), Fusion (42), Judge (52).
- **Restriction:** Enabled only after Main (15) and Brain (14) run in sandbox.
- **Acceptance criteria:** (1) Conflicts are recorded and routed to a human; authority stays explicit.

#### 17. King

- **Priority / status:** P2 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Proposed "final order" role. Restricted here to publishing the explicit authority model (policy owner, Guardian, emergency stop) and refusing any order that does not come from it.
- **Deployment boundary:** Own registry service; read-mostly.
- **Permissions:** Can: state who holds which authority. Cannot: issue a final order of its own; must never become a second hidden authority.
- **Gate:** home Gate 3 (Guardian / release gate); cross-gate Gate 4, Gate 5
- **Depends on:** Guardian / Release Gate (3), God Mode / Emergency Stop (8), Super (16). **Needed by:** none.
- **Restriction:** Disabled until the governance design defines its scope.
- **Acceptance criteria:** (1) Holds no authority of its own (tested: every decision it relays traces to the policy owner, Guardian or emergency stop).
- **Note:** Kept distinct by owner decision; its scope is narrowed for safety, not removed.

#### 18. Queen

- **Priority / status:** P2 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Long-term strategy planning.
- **Deployment boundary:** Own planning service; output goes to the policy owner.
- **Permissions:** Can: propose strategy. Cannot: override hard constraints or approve its own plan.
- **Gate:** home Gate 5 (Learning proposals); cross-gate Later (unnumbered)
- **Depends on:** Brain (14). **Needed by:** none.
- **Restriction:** Proposals only.
- **Acceptance criteria:** (1) Every strategy proposal needs human acceptance before Brain (14) uses it.

#### 19. Infinity

- **Priority / status:** P3 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Continuous learning and operation.
- **Deployment boundary:** Own recurring job runner, bounded by Time (71).
- **Permissions:** Can: run bounded recurring jobs. Cannot: run unbounded loops, spend or collect data without limits.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Time (71), Doctor (58), God Mode / Emergency Stop (8). **Needed by:** none.
- **Restriction:** Disabled until budgets, rate limits, expiry and stop controls are designed and reviewed.
- **Acceptance criteria:** (1) Every recurring job has a budget, rate limit, expiry and tested stop.

#### 20. Soldier

- **Priority / status:** P2 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Carry out explicitly assigned bounded tasks.
- **Deployment boundary:** Own worker process; one task at a time.
- **Permissions:** Can: perform actions on an allowed-action list. Cannot: act outside that list or hold broad authority.
- **Gate:** home Gate 2 (Sandbox / Arena); cross-gate Gate 4
- **Depends on:** Main (15). **Needed by:** none.
- **Restriction:** Sandbox-only until Gate 4.
- **Acceptance criteria:** (1) Each task has explicit inputs, outputs, resource caps and an allowed-action list (tested).

#### 21. Wizard

- **Priority / status:** P2 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Propose solutions to complex tasks.
- **Deployment boundary:** Own proposal service.
- **Permissions:** Can: propose. Cannot: verify or act.
- **Gate:** home Gate 2 (Sandbox / Arena); cross-gate Gate 5
- **Depends on:** Arena (6), Circuit Verifier (1). **Needed by:** none.
- **Restriction:** Sandbox proposals only.
- **Acceptance criteria:** (1) Every proposal is checked by deterministic tools (and a human where impact is high).

### C. Data, memory and external information

#### 22. Collection Data

- **Priority / status:** P1 / PLANNED
- **Mode:** Deterministic
- **Purpose:** Collect reports, chain events, system health and outcomes with source, time, block and version provenance.
- **Deployment boundary:** Own collector service; shares evidence-store infrastructure with 7 and 23, with its own schema.
- **Permissions:** Can: append raw observations. Cannot: overwrite history or mix model summaries with raw facts.
- **Gate:** home Gate 3 (Guardian / release gate); cross-gate Gate 4, Gate 5
- **Depends on:** Audit Trail (7), Watcher (2). **Needed by:** Memory (23), Oracle (24), Shadow (27), Spy Satellite (29), News (31), Evolver (34), Time Travel (39), Prophet (40), Backup (55), Doctor (58), Emotion (70).
- **Restriction:** Read-only collection.
- **Acceptance criteria:** (1) Raw facts and model summaries stored separately; retention, privacy, freshness and poisoning defences defined.

#### 23. Memory

- **Priority / status:** P1 / PLANNED
- **Mode:** Deterministic
- **Purpose:** Retrieve previous decisions, reports, incidents and approved policies.
- **Deployment boundary:** Own retrieval service over the evidence store.
- **Permissions:** Can: read and return records with source, date, version and approval state. Cannot: treat a remembered answer as proof.
- **Gate:** home Gate 3 (Guardian / release gate); cross-gate Gate 5
- **Depends on:** Collection Data (22). **Needed by:** Scout (26), Spy (28), Teacher (36), Mirror (38), Judge (52).
- **Restriction:** Read-only.
- **Acceptance criteria:** (1) Every returned item carries its source, date, version and approval state.

#### 24. Oracle

- **Priority / status:** P2 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Obtain external data such as prices or weather and format it for a circuit.
- **Deployment boundary:** Own data adapter per source.
- **Permissions:** Can: fetch from declared sources. Cannot: feed a circuit with stale, unsigned or missing data.
- **Gate:** home Gate 4 (Restricted executor); cross-gate Gate 5
- **Depends on:** Collection Data (22), God Mode / Emergency Stop (8). **Needed by:** Weather (32), Farmer (61).
- **Restriction:** Disabled until source, freshness, units, signature/quorum and failure behaviour are reviewed.
- **Acceptance criteria:** (1) Declared source, timestamp, units, freshness window and failure behaviour for every field (tested with stale and missing data).

#### 25. Whale Watcher

- **Priority / status:** P2 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Alert on large public-wallet movements.
- **Deployment boundary:** Own read-only alert service.
- **Permissions:** Can: read public chain data, send alerts to humans. Cannot: trigger any trade or action.
- **Gate:** home Gate 4 (Restricted executor); no cross-gate duties
- **Depends on:** Chain Agent (44), Watcher (2). **Needed by:** none.
- **Restriction:** Alerts to humans only.
- **Acceptance criteria:** (1) Alerts never feed an executor directly (tested).

#### 26. Scout

- **Priority / status:** P2 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Prepare a bounded risk and context report before a task or release.
- **Deployment boundary:** Own report service; output goes to the human approver.
- **Permissions:** Can: read sources, write cited reports. Cannot: approve deployment.
- **Gate:** home Gate 3 (Guardian / release gate); cross-gate Gate 4
- **Depends on:** Memory (23). **Needed by:** Lawyer (51), Hunter (62).
- **Restriction:** Advisory to humans.
- **Acceptance criteria:** (1) Every claim cited; observations separated from guesses.

#### 27. Shadow

- **Priority / status:** P2 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Run read-only shadow checks beside a live policy and compare decisions.
- **Deployment boundary:** Own read-only service in the shadow stage of Gate 4.
- **Permissions:** Can: compute decisions, log them. Cannot: execute or alter policy.
- **Gate:** home Gate 4 (Restricted executor); cross-gate Gate 5
- **Depends on:** Guardian / Release Gate (3), Watcher (2), Collection Data (22). **Needed by:** Executor (45).
- **Restriction:** Read-only.
- **Acceptance criteria:** (1) Documents what data it sees and how long it runs; never executes.

#### 28. Spy

- **Priority / status:** P2 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Study public documentation and competitor behaviour (public-research scope).
- **Deployment boundary:** Own research service.
- **Permissions:** Can: read lawful public sources, cite them. Cannot: intrude, collect credentials, invade privacy or copy proprietary material.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Memory (23). **Needed by:** Spy Satellite (29).
- **Restriction:** Public sources only.
- **Acceptance criteria:** (1) Every finding cited to a lawful public source.
- **Note:** Name kept by owner decision; scope is public research only.

#### 29. Spy Satellite

- **Priority / status:** P3 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Track broad public ecosystem events.
- **Deployment boundary:** Own feed aggregator, separate from Spy (28).
- **Permissions:** Can: read public, permitted feeds within rate limits. Cannot: imply surveillance access.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Spy (28), Collection Data (22). **Needed by:** none.
- **Restriction:** Public data only.
- **Acceptance criteria:** (1) Sources, rate limits and privacy rules documented.

#### 30. Ghost

- **Priority / status:** P3 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Background worker for bounded maintenance tasks.
- **Deployment boundary:** Own background job runner.
- **Permissions:** Can: run logged, cancellable background jobs. Cannot: operate hidden or unlogged.
- **Gate:** home Gate 4 (Restricted executor); no cross-gate duties
- **Depends on:** Time (71), Audit Trail (7). **Needed by:** none.
- **Restriction:** Disabled until every job is visible in logs, bounded and cancellable.
- **Acceptance criteria:** (1) Every job appears in logs and can be cancelled.
- **Note:** Name kept; hidden operation is not allowed.

#### 31. News

- **Priority / status:** P2 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Summarize relevant public news for human review.
- **Deployment boundary:** Own summary service.
- **Permissions:** Can: summarize for humans. Cannot: trigger a transaction or override policy.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Collection Data (22). **Needed by:** none.
- **Restriction:** Advisory to humans.
- **Acceptance criteria:** (1) News text treated as untrusted input; never reaches an executor.

#### 32. Weather

- **Priority / status:** P2 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Provide weather data for a specific policy use case.
- **Deployment boundary:** Own data adapter, built on the Oracle (24) adapter rules.
- **Permissions:** Can: fetch declared weather sources. Cannot: feed a circuit without freshness and disagreement rules.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Oracle (24). **Needed by:** none.
- **Restriction:** Disabled until a weather-based policy is approved.
- **Acceptance criteria:** (1) Source, resolution, freshness, uncertainty and disagreement behaviour defined.

### D. Learning, simulation and improvement

#### 33. Dream

- **Priority / status:** P2 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Run offline scenarios and synthetic or historical practice without live actions.
- **Deployment boundary:** Own sandbox service.
- **Permissions:** Can: run offline simulations. Cannot: take live actions.
- **Gate:** home Gate 5 (Learning proposals); no cross-gate duties
- **Depends on:** Arena (6), Time Travel (39). **Needed by:** Agent School (37).
- **Restriction:** Sandbox-only.
- **Acceptance criteria:** (1) Records dataset version, leakage checks and differences from production.

#### 34. Evolver

- **Priority / status:** P2 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Propose new circuit or policy versions from outcomes and evaluation.
- **Deployment boundary:** Own proposal service; writes candidates into the sandbox only.
- **Permissions:** Can: propose candidates. Cannot: approve, promote, tape out or deploy them, or edit the Verifier, Guardian or its own permissions.
- **Gate:** home Gate 5 (Learning proposals); no cross-gate duties
- **Depends on:** Arena (6), Circuit Verifier (1), Guardian / Release Gate (3), Collection Data (22). **Needed by:** RSI (35).
- **Restriction:** Proposals only; disabled until Gates 3 and 4 are complete.
- **Acceptance criteria:** (1) Every proposal is a new untrusted candidate that re-enters at Gate 1 and passes the Arena, Verifier, Guardian and a human.

#### 35. RSI

- **Priority / status:** P2 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Analyze system performance and propose improvements to prompts, workflows or candidate generators.
- **Deployment boundary:** Own proposal service; versioned proposals only.
- **Permissions:** Can: propose. Cannot: approve or deploy its own changes; rewrite security controls, permissions, the Verifier, the Guardian or a live policy.
- **Gate:** home Gate 5 (Learning proposals); no cross-gate duties
- **Depends on:** Evolver (34), Arena (6), Circuit Verifier (1), Guardian / Release Gate (3). **Needed by:** none.
- **Restriction:** Proposals only; disabled until Gates 3 and 4 are complete.
- **Acceptance criteria:** (1) Held-out tests, human review and rollback for every proposal; never self-approved.

#### 36. Teacher

- **Priority / status:** P2 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Turn reviewed lessons and approved documentation into training and usage material for other roles.
- **Deployment boundary:** Own content service.
- **Permissions:** Can: produce curated, sourced material. Cannot: propagate unverified claims as fact.
- **Gate:** home Gate 5 (Learning proposals); no cross-gate duties
- **Depends on:** Memory (23), Writer (69). **Needed by:** none.
- **Restriction:** Human-reviewed content.
- **Acceptance criteria:** (1) Only curated, sourced, versioned knowledge.

#### 37. Agent School

- **Priority / status:** P3 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Train and evaluate role units against controlled tasks.
- **Deployment boundary:** Own evaluation harness.
- **Permissions:** Can: score units in sandbox. Cannot: grant live authority.
- **Gate:** home Gate 5 (Learning proposals); no cross-gate duties
- **Depends on:** Arena (6), Dream (33). **Needed by:** none.
- **Restriction:** Sandbox-only.
- **Acceptance criteria:** (1) Capability scores kept separate from permissions (tested).

#### 38. Mirror

- **Priority / status:** P2 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Compare role proposals with approved human decisions or operator preferences.
- **Deployment boundary:** Own analysis service.
- **Permissions:** Can: compare with consented records. Cannot: assume human behaviour is right or use data without consent.
- **Gate:** home Gate 5 (Learning proposals); no cross-gate duties
- **Depends on:** Memory (23). **Needed by:** none.
- **Restriction:** Requires explicit consent.
- **Acceptance criteria:** (1) Explicit consent and privacy rules recorded.

#### 39. Time Travel

- **Priority / status:** P2 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Replay old chain and data conditions to test candidate behaviour.
- **Deployment boundary:** Own replay harness.
- **Permissions:** Can: replay pinned block ranges and data versions. Cannot: leak test data into training.
- **Gate:** home Gate 5 (Learning proposals); no cross-gate duties
- **Depends on:** Collection Data (22), Arena (6). **Needed by:** Dream (33).
- **Restriction:** Sandbox-only.
- **Acceptance criteria:** (1) Pinned ranges and versions; leakage checks; no claim of future results.
- **Note:** May also serve a future Gate 2 extension for non-exhaustive policies; that is outside the accepted Gate 2 scope.

#### 40. Prophet

- **Priority / status:** P3 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Produce forecasts with uncertainty ranges.
- **Deployment boundary:** Own forecasting service.
- **Permissions:** Can: forecast. Cannot: authorize money movement.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Collection Data (22). **Needed by:** none.
- **Restriction:** Advisory only.
- **Acceptance criteria:** (1) Every forecast carries its uncertainty and is labelled not a fact.

#### 41. Clone

- **Priority / status:** P3 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Replicate a successful workflow or role configuration.
- **Deployment boundary:** Own provisioning tool.
- **Permissions:** Can: create a copy with a new identity. Cannot: share permissions or tests with the original.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Guardian / Release Gate (3), God Mode / Emergency Stop (8). **Needed by:** Child Factory (43).
- **Restriction:** Disabled until a reviewed deployment policy exists.
- **Acceptance criteria:** (1) Each clone has its own identity, version, permissions and tests.

#### 42. Fusion

- **Priority / status:** P3 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Combine outputs from multiple specialist roles.
- **Deployment boundary:** Own combiner service with explicit conflict rules.
- **Permissions:** Can: combine outputs. Cannot: average away a failed hard invariant.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Super (16), Guardian / Release Gate (3). **Needed by:** none.
- **Restriction:** Disabled until conflict rules are reviewed.
- **Acceptance criteria:** (1) Any failed hard invariant in any input blocks the combined output (tested).

#### 43. Child Factory

- **Priority / status:** P3 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Propose or instantiate short-lived worker units.
- **Deployment boundary:** Own provisioning service.
- **Permissions:** Can: create workers within a human-approved policy. Cannot: create open-ended agents.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Guardian / Release Gate (3), God Mode / Emergency Stop (8), Clone (41). **Needed by:** none.
- **Restriction:** Disabled until a human-approved deployment policy exists.
- **Acceptance criteria:** (1) Every worker has budget, purpose, permission scope, expiry and logging.

### E. Chain, execution and assets

#### 44. Chain Agent

- **Priority / status:** P2 / PARTIAL. Today: `src/core/rpc.js`, `src/core/adapter.js` (read-only).
- **Mode:** Deterministic
- **Purpose:** Read chain state, prepare allowed calls and provide chain-specific integration.
- **Deployment boundary:** Read half: shared read-only RPC client and TapeOut adapter. Write half: a separate unit with its own signer boundary.
- **Permissions:** Can (today): 6 read-only methods. Cannot: write, tape out or sign without a separate, human-authorized path.
- **Gate:** home Gate 1 (Verifier + compiler); cross-gate Gate 4
- **Depends on:** Circuit Verifier (1). **Needed by:** Whale Watcher (25), Executor (45), Gas Fee (46), NFT (48).
- **Restriction:** Read-only today. Any write/tape-out path is disabled until Gate 4 with human authorization per transaction.
- **Acceptance criteria:** (1) Read path: strict decoding, chain-ID and freshness checks (done). (2) Write path: transaction preview, signer boundary and per-action human authorization before Gate 4 canary.

#### 45. Executor

- **Priority / status:** P2 / PLANNED
- **Mode:** Deterministic
- **Purpose:** Execute a policy-approved action through a restricted smart account or wallet.
- **Deployment boundary:** Own smart-account module and least-privilege key; never passes through the Verifier or Watcher.
- **Permissions:** Can: act only within on-chain limits and allow-lists. Cannot: hold unrestricted funds or authority.
- **Gate:** home Gate 4 (Restricted executor); cross-gate Gate 5
- **Depends on:** Guardian / Release Gate (3), God Mode / Emergency Stop (8), Shadow (27), Chain Agent (44), Watcher (2), Audit Trail (7). **Needed by:** Bridge (47), NFT (48), Sniper (63).
- **Restriction:** Disabled until Gate 3 is complete and an independent security review passes; then shadow, then human-approved canary.
- **Acceptance criteria:** (1) On-chain budget, target/selector allow-list, expiry and tested revocation. (2) Shadow (27) and canary stages passed with human approval.
- **Note:** Not in scope for current work.

#### 46. Gas Fee

- **Priority / status:** P2 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Estimate fees and suggest timing and transaction parameters.
- **Deployment boundary:** Own estimator service.
- **Permissions:** Can: recommend within a bounded policy. Cannot: change destination, value or permissions.
- **Gate:** home Gate 4 (Restricted executor); no cross-gate duties
- **Depends on:** Chain Agent (44). **Needed by:** none.
- **Restriction:** Advisory.
- **Acceptance criteria:** (1) Recommendations never change destination, value or permissions (tested).

#### 47. Bridge

- **Priority / status:** P3 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Assist with cross-chain operations.
- **Deployment boundary:** Own unit with its own permissions.
- **Permissions:** Can: prepare cross-chain steps for human approval. Cannot: move assets on its own.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Executor (45), Guardian / Release Gate (3), God Mode / Emergency Stop (8). **Needed by:** none.
- **Restriction:** Disabled until an independent review of bridge trust, finality and contract risk.
- **Acceptance criteria:** (1) Explicit human approval per operation; independent review completed.

#### 48. NFT

- **Priority / status:** P3 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Help list, purchase or manage circuit NFTs.
- **Deployment boundary:** Own unit with its own permissions.
- **Permissions:** Can: prepare actions for approval. Cannot: buy or sell autonomously.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Chain Agent (44), Executor (45), Circuit Verifier (1). **Needed by:** none.
- **Restriction:** Disabled; every asset action needs user approval.
- **Acceptance criteria:** (1) Contract, owner, circuit behaviour and fees verified before any action.

### F. Safety, incident and governance

#### 49. Red Team

- **Priority / status:** P1 / PLANNED. Today: The test suite covers malformed specs, ill-formed netlists and faulty generators; that is not a red-team process.
- **Mode:** Deterministic
- **Purpose:** Attack assumptions: malformed inputs, adversarial prompts, data poisoning, logic boundaries and permission bypasses.
- **Deployment boundary:** Own test harness in authorized local or test environments.
- **Permissions:** Can: attack sandboxed systems. Cannot: exploit live systems.
- **Gate:** home Gate 2 (Sandbox / Arena); cross-gate Gate 3, Gate 4, Gate 5
- **Depends on:** Arena (6), Circuit Verifier (1). **Needed by:** Healer (57), Builder (72).
- **Restriction:** Sandbox-only.
- **Acceptance criteria:** (1) Findings go to remediation with a record; nothing runs against live systems.
- **Note:** May use a language model to generate test cases; the harness and verdicts stay deterministic.

#### 50. Police

- **Priority / status:** P1 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Detect policy violations and recommend permission reduction or pause.
- **Deployment boundary:** Own monitor with deterministic triggers.
- **Permissions:** Can: recommend or trigger a pause through defined rules. Cannot: revoke without a human appeal and recovery route.
- **Gate:** home Gate 4 (Restricted executor); cross-gate Gate 5
- **Depends on:** Guardian / Release Gate (3), God Mode / Emergency Stop (8), Watcher (2). **Needed by:** none.
- **Restriction:** Human appeal required.
- **Acceptance criteria:** (1) Explicit triggers, recorded actions and an independent human appeal route.

#### 51. Lawyer

- **Priority / status:** P2 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Flag potential legal and compliance issues for the stated jurisdiction and use.
- **Deployment boundary:** Own review service; output goes to qualified human counsel.
- **Permissions:** Can: flag. Cannot: give legal advice or silently block or approve.
- **Gate:** home Gate 4 (Restricted executor); no cross-gate duties
- **Depends on:** Scout (26). **Needed by:** BEM Treasury (59), Banker (60), Farmer (61), Sniper (63).
- **Restriction:** Human counsel decides.
- **Acceptance criteria:** (1) Flags reviewed by qualified counsel before any canary.

#### 52. Judge

- **Priority / status:** P2 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Summarize conflicts among role recommendations or reputation evidence.
- **Deployment boundary:** Own summary service within a defined governance process.
- **Permissions:** Can: summarize. Cannot: replace the policy owner, change a hard invariant or decide financial disputes.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Memory (23), Super (16). **Needed by:** Peace (54).
- **Restriction:** Disabled until the governance process is defined.
- **Acceptance criteria:** (1) Works only within a documented governance process.

#### 53. Chaos

- **Priority / status:** P2 / PARTIAL. Today: Mock scenarios `rpc-down`, `rate-limit`, `stale`, `wrong-chain`, `malformed-eval`, `netlist-differs`, `impl-changed` (test-only).
- **Mode:** Deterministic
- **Purpose:** Inject controlled faults into a sandbox: stale data, RPC failures, malformed outputs and worker crashes.
- **Deployment boundary:** Own test harness; today the mock node's fault scenarios.
- **Permissions:** Can: inject faults in sandbox and test environments. Cannot: touch a live fund-moving system without an approved exercise plan.
- **Gate:** home Gate 2 (Sandbox / Arena); cross-gate Gate 4
- **Depends on:** Watcher (2). **Needed by:** none.
- **Restriction:** Sandbox/test only.
- **Acceptance criteria:** (1) Fault scenarios cover every Watcher and Verifier failure path (partly done in mock scenarios).

#### 54. Peace

- **Priority / status:** P3 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Suggest conflict-resolution options.
- **Deployment boundary:** Own recommendation service.
- **Permissions:** Can: recommend. Cannot: bypass a safety disagreement.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Judge (52). **Needed by:** none.
- **Restriction:** Recommendation only.
- **Acceptance criteria:** (1) Recommendations recorded; humans decide.

#### 55. Backup

- **Priority / status:** P1 / PLANNED
- **Mode:** Deterministic
- **Purpose:** Preserve reports, configuration and recovery instructions; alert on loss or corruption.
- **Deployment boundary:** Own backup job.
- **Permissions:** Can: copy and verify backups. Cannot: store exposed secrets.
- **Gate:** home Gate 3 (Guardian / release gate); cross-gate Gate 4
- **Depends on:** Audit Trail (7), Collection Data (22). **Needed by:** Phoenix (56).
- **Restriction:** Active once evidence store exists.
- **Acceptance criteria:** (1) Encrypted where needed; restore tested.

#### 56. Phoenix

- **Priority / status:** P2 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Restart a failed non-financial service safely.
- **Deployment boundary:** Own recovery job.
- **Permissions:** Can: restart non-financial services within limits. Cannot: restart financial actions without human escalation.
- **Gate:** home Gate 4 (Restricted executor); no cross-gate duties
- **Depends on:** Doctor (58), Backup (55). **Needed by:** none.
- **Restriction:** Non-financial services only.
- **Acceptance criteria:** (1) Restart limits, idempotency checks and state recovery tested.

#### 57. Healer

- **Priority / status:** P2 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Propose fixes for damaged non-critical components.
- **Deployment boundary:** Own patch-proposal service.
- **Permissions:** Can: propose patches. Cannot: edit the Verifier, Guardian, keys, permissions or live circuits.
- **Gate:** home Gate 4 (Restricted executor); no cross-gate duties
- **Depends on:** Doctor (58), Red Team (49). **Needed by:** none.
- **Restriction:** Patches need tests and human approval.
- **Acceptance criteria:** (1) Every patch is tested and approved before use.

#### 58. Doctor

- **Priority / status:** P1 / PLANNED
- **Mode:** Deterministic
- **Purpose:** Summarize service health, resource usage and failures.
- **Deployment boundary:** Own monitoring service.
- **Permissions:** Can: monitor and recommend. Cannot: modify policy or spend.
- **Gate:** home Gate 3 (Guardian / release gate); cross-gate Gate 4
- **Depends on:** Watcher (2), Collection Data (22). **Needed by:** Infinity (19), Phoenix (56), Healer (57).
- **Restriction:** Monitoring only.
- **Acceptance criteria:** (1) Health signals defined for every running role unit.

### G. Financial and reward

#### 59. BEM Treasury

- **Priority / status:** P3 / CONCEPT
- **Mode:** Human-controlled
- **Purpose:** Propose ecosystem budgets, grants or rewards.
- **Deployment boundary:** Own unit; any payout through multisig with human approval.
- **Permissions:** Can: propose budgets. Cannot: hold custody or pay out on its own.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Guardian / Release Gate (3), God Mode / Emergency Stop (8), Lawyer (51). **Needed by:** none.
- **Restriction:** Disabled until policy, multisig, accounting, legal and security review.
- **Acceptance criteria:** (1) Transparent policy, multisig/human approval and accounting in place.

#### 60. Banker

- **Priority / status:** P3 / CONCEPT
- **Mode:** Human-controlled
- **Purpose:** Model or manage savings and loan workflows.
- **Deployment boundary:** Own unit.
- **Permissions:** Can: model scenarios. Cannot: lend, hold custody or set credit terms.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Guardian / Release Gate (3), God Mode / Emergency Stop (8), Lawyer (51). **Needed by:** none.
- **Restriction:** Disabled until dedicated safeguards and qualified review.
- **Acceptance criteria:** (1) Financial compliance and qualified review completed before any live step.

#### 61. Farmer

- **Priority / status:** P3 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Research yield-farming opportunities.
- **Deployment boundary:** Own research unit.
- **Permissions:** Can: research and disclose risks. Cannot: deposit funds or claim yields.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Lawyer (51), Oracle (24). **Needed by:** none.
- **Restriction:** Research only; disabled for any deposit.
- **Acceptance criteria:** (1) Smart-contract, liquidity, bridge and impermanent-loss risks disclosed with each finding.

#### 62. Hunter

- **Priority / status:** P2 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Find public grants, bounties or rewards and prepare them for review.
- **Deployment boundary:** Own research unit.
- **Permissions:** Can: research. Cannot: sign or transact.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Scout (26). **Needed by:** none.
- **Restriction:** Advisory to humans.
- **Acceptance criteria:** (1) Eligibility, terms and scam risk checked before a human sees an opportunity.

#### 63. Sniper

- **Priority / status:** P3 / CONCEPT
- **Mode:** Deterministic
- **Purpose:** Proposed rapid trade execution.
- **Deployment boundary:** Own unit with its own permissions.
- **Permissions:** Cannot: trade autonomously.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Executor (45), Guardian / Release Gate (3), God Mode / Emergency Stop (8), Lawyer (51). **Needed by:** none.
- **Restriction:** Disabled. Autonomous trading stays off unless a separate governance and security case is approved.
- **Acceptance criteria:** (1) A separate, strict governance and security case approved by humans.

#### 64. Tank

- **Priority / status:** P3 / CONCEPT
- **Mode:** Human-controlled
- **Purpose:** Original draft: take large risk to protect others. Not yet defined safely.
- **Deployment boundary:** To be defined.
- **Permissions:** None until defined.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Guardian / Release Gate (3), God Mode / Emergency Stop (8). **Needed by:** none.
- **Restriction:** Disabled until its objective, liability, risk model and permissions are precisely defined.
- **Acceptance criteria:** (1) A written definition of objective, liability, risk model and permissions, approved by humans.

#### 65. Game

- **Priority / status:** P3 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Interact with or learn from game environments.
- **Deployment boundary:** Own isolated sandbox.
- **Permissions:** Can: act in games. Cannot: touch treasury or wallet permissions.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** none. **Needed by:** none.
- **Restriction:** Sandbox-only; no real asset action without separate approval.
- **Acceptance criteria:** (1) Isolation from every wallet permission (tested).

### H. Social, content and support

#### 66. Social

- **Priority / status:** P2 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Draft community updates for human review.
- **Deployment boundary:** Own drafting unit.
- **Permissions:** Can: draft. Cannot: post financial or safety claims automatically.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Writer (69). **Needed by:** none.
- **Restriction:** A human posts.
- **Acceptance criteria:** (1) Human approval and source links for every post.

#### 67. Support

- **Priority / status:** P1 / PLANNED
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Explain tool use, collect bug reports and guide users through read-only checks.
- **Deployment boundary:** Own support unit.
- **Permissions:** Can: guide read-only checks. Cannot: ask for seed phrases or private keys.
- **Gate:** home Gate 1 (Verifier + compiler); cross-gate Gate 2, Gate 3, Gate 4
- **Depends on:** Writer (69). **Needed by:** none.
- **Restriction:** Read-only guidance.
- **Acceptance criteria:** (1) Never asks for keys or seed phrases (tested); escalates financial and security incidents.

#### 68. Artist

- **Priority / status:** P3 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Create visual assets for education and community.
- **Deployment boundary:** Own content unit.
- **Permissions:** Can: create labelled assets. Cannot: imply official status or guaranteed results.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** none. **Needed by:** none.
- **Restriction:** Human-reviewed content.
- **Acceptance criteria:** (1) Generated assets labelled.

#### 69. Writer

- **Priority / status:** P1 / PLANNED
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Draft documentation, reports, tutorials and changelogs from verified inputs.
- **Deployment boundary:** Own drafting unit.
- **Permissions:** Can: draft. Cannot: publish product or security claims without review.
- **Gate:** home Gate 1 (Verifier + compiler); cross-gate Gate 2, Gate 3, Gate 4, Gate 5
- **Depends on:** Audit Trail (7). **Needed by:** Teacher (36), Social (66), Support (67).
- **Restriction:** Human review for important claims.
- **Acceptance criteria:** (1) Keeps source distinctions and limitations (for example LOCAL ONLY — NOT TAPED OUT) in every draft.

#### 70. Emotion

- **Priority / status:** P3 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Estimate aggregate market fear/greed signals.
- **Deployment boundary:** Own analysis unit.
- **Permissions:** Can: report labelled, uncertain signals. Cannot: be a financial decision authority or infer individuals' emotions.
- **Gate:** home Later (unnumbered) (Ecosystem, economy and governance); no cross-gate duties
- **Depends on:** Collection Data (22). **Needed by:** none.
- **Restriction:** Disabled for any decision use.
- **Acceptance criteria:** (1) Signals labelled uncertain; never wired to an executor.

#### 71. Time

- **Priority / status:** P2 / CONCEPT. Today: Only the Watcher's interval floor and backoff exist; that is not this role.
- **Mode:** Deterministic
- **Purpose:** Schedule bounded tasks, retries and freshness windows.
- **Deployment boundary:** Own scheduler service.
- **Permissions:** Can: run deterministic schedules with rate limits and expiry. Cannot: create an infinite action loop.
- **Gate:** home Gate 3 (Guardian / release gate); cross-gate Gate 4, Gate 5
- **Depends on:** none. **Needed by:** Infinity (19), Ghost (30).
- **Restriction:** Explicit stop route required.
- **Acceptance criteria:** (1) Every schedule has a rate limit, expiry and stop.

### I. Build and resources

#### 72. Builder

- **Priority / status:** P2 / CONCEPT
- **Mode:** LLM-assisted (proposals only)
- **Purpose:** Draft tools, adapters and UI components from approved specifications.
- **Deployment boundary:** Own drafting unit.
- **Permissions:** Can: draft code. Cannot: deploy to production; generated code is untrusted until reviewed and tested.
- **Gate:** home Gate 2 (Sandbox / Arena); cross-gate Gate 3, Gate 4, Gate 5
- **Depends on:** Red Team (49). **Needed by:** none.
- **Restriction:** Sandbox; human review before merge.
- **Acceptance criteria:** (1) Every draft reviewed, tested and versioned before use.

#### 73. Energy

- **Priority / status:** P2 / CONCEPT. Today: The Arena reports NAND count and logic depth; that is not this role, and neither predicts gas or cost.
- **Mode:** Deterministic
- **Purpose:** Measure or optimize compute, gas and resource use.
- **Deployment boundary:** Own metrics unit.
- **Permissions:** Can: measure and recommend. Cannot: weaken correctness, safety, monitoring or auditability.
- **Gate:** home Gate 2 (Sandbox / Arena); cross-gate Gate 4
- **Depends on:** Arena (6). **Needed by:** none.
- **Restriction:** Advisory.
- **Acceptance criteria:** (1) Cost reduction never weakens correctness (tested against the Arena's correctness-first rule).

## Totals

| Status | Count | Roles |
|---|---|---|
| IMPLEMENTED PROTOTYPE | 2 | 1, 2 |
| PARTIAL | 6 | 4, 5, 6, 7, 44, 53 |
| PLANNED | 14 | 3, 8, 9, 12, 14, 15, 22, 23, 45, 49, 55, 58, 67, 69 |
| CONCEPT | 51 | 10, 11, 13, 16, 17, 18, 19, 20, 21, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 46, 47, 48, 50, 51, 52, 54, 56, 57, 59, 60, 61, 62, 63, 64, 65, 66, 68, 70, 71, 72, 73 |

Count check: 2 + 6 + 14 + 51 = 73.

| Mode | Count | Roles |
|---|---|---|
| Deterministic | 42 | 1, 2, 3, 4, 5, 6, 7, 10, 11, 15, 16, 17, 19, 20, 22, 23, 24, 25, 27, 29, 30, 32, 33, 37, 39, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 53, 55, 56, 58, 63, 71, 73 |
| LLM-assisted | 27 | 9, 12, 13, 14, 18, 21, 26, 28, 31, 34, 35, 36, 38, 40, 51, 52, 54, 57, 61, 62, 65, 66, 67, 68, 69, 70, 72 |
| Human-controlled | 4 | 8, 59, 60, 64 |

Count check: 42 + 27 + 4 = 73.

## Roles under each restriction

A role can carry more than one restriction.

**Require human control (38):** Guardian / Release Gate (3); Architect (5); God Mode / Emergency Stop (8); Translator (12); Language (13); King (17); Queen (18); Whale Watcher (25); Scout (26); News (31); Evolver (34); RSI (35); Teacher (36); Mirror (38); Prophet (40); Clone (41); Child Factory (43); Chain Agent (44); Executor (45); Bridge (47); NFT (48); Police (50); Lawyer (51); Judge (52); Peace (54); Phoenix (56); Healer (57); BEM Treasury (59); Banker (60); Farmer (61); Hunter (62); Sniper (63); Tank (64); Social (66); Artist (68); Writer (69); Emotion (70); Builder (72).

**Sandbox-only (20):** NAND Agent (4); Architect (5); Arena (6); Circuit Doctor (9); Mutation Lab (10); DNA Bank (11); Translator (12); Brain (14); Main (15); Soldier (20); Wizard (21); Dream (33); Evolver (34); RSI (35); Agent School (37); Time Travel (39); Red Team (49); Chaos (53); Game (65); Builder (72).

**Disabled until a later gate, review or condition (25):** Super (16); King (17); Infinity (19); Oracle (24); Spy (28); Spy Satellite (29); Ghost (30); Weather (32); Evolver (34); RSI (35); Clone (41); Fusion (42); Child Factory (43); Chain Agent (44); Executor (45); Bridge (47); NFT (48); Judge (52); BEM Treasury (59); Banker (60); Farmer (61); Sniper (63); Tank (64); Game (65); Emotion (70).

**Read-only (5):** Circuit Verifier (1); Watcher (2); Shadow (27); Chain Agent (44); Support (67).

Always: the Emergency Stop (8) is an independent human control, outside every AI role and outside the Guardian (3). RSI (35) and the Evolver (34) only propose; every proposal re-enters at Gate 1 and passes the Arena, Verifier, Guardian and a human.

## Where this catalog differs from the source catalog, and why

- **Kept distinct by owner decision.** The source catalog's consolidation section and its "merge", "redundant", "remove" and "do not build" notes (for example King, Ghost, Tank, Spy Satellite, Language, Super, Queen, Peace) are replaced by sequencing and safety restrictions. Every one of those roles keeps its own entry.
- **Names kept.** The source suggested renaming Spy to "Public-Research Agent". The name Spy (28) is kept; its scope is public research only.
- **Two statuses are PARTIAL** where the source says otherwise, because a narrow, tested piece exists: Chain Agent (44, read-only RPC client and TapeOut adapter) and Chaos (53, test-only mock fault scenarios). Neither adds a capability.
- **Executor (45)** is PLANNED (the source says "not implemented; later phase only") because the gated roadmap describes it. It now exists only as a simulation and shadow unit on the SIM ledger; live execution is disabled and a real executor is not in scope.
- **Arena (6)** stays PARTIAL although Gate 2 is COMPLETE, because that acceptance covers only the 4-bit `amount <= cap` local scope.

## Related work named by the idea owner

TapeAudit, RelayWatch and TapeTrust are described by the idea owner as related trust work. Their capabilities and status are **owner-described and unverified**; this project has no code from them and no integration with them.
