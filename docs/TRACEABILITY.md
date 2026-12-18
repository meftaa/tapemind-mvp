# Source-feature traceability matrix

This file maps every numbered section, role, feature, safety rule, roadmap phase, entry-point product and capability in the supplied source briefs to where it is implemented and tested in this package. The 73 role units have their own generated matrix, [`ROLE_MATRIX.md`](ROLE_MATRIX.md) (machine-readable: [`role-matrix.json`](role-matrix.json)). This file covers everything else and points to that matrix for per-role detail.

Built and tested by the agent on Node v22.23.5, npm 10.9.9, Ubuntu 24.04.5 LTS (Linux x86_64). Nothing here was run on Windows by the agent.

## 0. Sources and how to read this file

| Label | Source | Notes |
|---|---|---|
| S1 | "TAPEMIND OS Deep Dive" (research snapshot, 8 December 2026), upload `1ac3fbb1-1436-43ab-a103-e15fffe6bfeb` | Sections 0 to 14. |
| S2 | Updated full TapeMind OS concept, upload `6bd92989-9e84-4d73-88d4-4e10b262c45c` | Sections 1 to 11, including roles 5.1 to 5.13, safety model 6.1 to 6.9 and roadmap PHASE 0 to 8. |
| S3 | "TAPEMIND OS — MASTER ROLE CATALOG", upload `7da14651-bbcb-452f-9864-fee3706bfe33` | Catalog sections A to I (roles 1 to 71 plus Verifier and Watcher), J (consolidation), K (phased plan), L (entry point). |
| D | MASTER BUILD DIRECTIVE v2 (owner, 2026-12-16) | Items A to G. |

**The TapeBrain-named original briefs were not supplied.** The directive refers to two source briefs; the project was given S1, S2 and S3 instead, and this matrix traces those three. S3 itself says the "TapeBrain OS" title was a mistake and that the project is TapeMind. Nothing here is traced to a document that was not supplied.

**71 agents, 73 units, 74 models.** S2 PHASE 8 and S3's purpose line speak of 71 role ideas; S3 section J is headed "do not build 74 separate models". The owner's directive asks for exactly 73 units: the 71 originals plus the Verifier and the Watcher. This package builds 73. No 74th role was invented to match the "74" wording, and no role was dropped to match "71". Test OS-C1 checks the count and OS-C6 checks that this discrepancy is recorded rather than resolved by inventing a role.

**S3 section J (consolidation) is overridden by the directive.** S3 J suggests merging roles (for example Brain, Queen, Super and Main into one orchestrator). The directive requires every role to stay a distinct, separately deployable unit. Each role is therefore its own unit with its own manifest, entry, permissions, worker boundary and tests; the suggested groups share kernel libraries only (`src/os/kernel/`, `src/os/circuit/`). The J principle that a language model is never an authority is kept: there is no language model in this code, and roles marked `llm-assisted` use a deterministic template proposer whose output is an untrusted proposal (`trusted: false`, `authority: 'none'`).

**Columns.** *Where* gives the path or command. *Gate* is the home gate (Gate 0 to 5, or the unnumbered **Later** phase). *Pri* is the S3 priority where one exists. *State* uses these words:

- **BUILT**: implemented and runs locally, offline.
- **SIMULATED**: implemented against offline fixtures, the simulated clock or the simulated ledger (`sim:*` accounts, SIM units, no real value).
- **DISABLED**: the request is modelled, refused with `LIVE_ACTION_DISABLED`, and logged as `live_action_blocked` evidence. No code path performs it.
- **HUMAN**: a human-controlled workflow component (named operator, scoped and expiring approval); no AI role can act in its place.
- **BASELINE**: existing baseline code, unchanged by this build.
- **NOT BUILT**: not implemented, with the reason.
- **CONTEXT**: informational text with no implementation requirement.

*Tests* gives test IDs: `OS-*` in `test/os/`, `RNN-*` in `test/roles/NN-*.test.js` (contract tests M1, P1, L1, E1, S1, V1, H1, W1 exist for every role), and baseline files in `test/`.

## 1. Directive items (D)

| ID | Requirement | Where | State | Tests |
|---|---|---|---|---|
| D-A | Traceability for every source item, showing where behaviour is implemented and tested | this file; `docs/ROLE_MATRIX.md` | BUILT | OS-C7 (role matrix up to date) |
| D-B | Exactly 73 distinct, separately deployable units with own ID, manifest, worker boundary, permissions, tests, evidence and deploy config | `src/os/roles/NN-key/{index.js,manifest.json}`; `bin/tapemind-role.js`; `src/os/catalog.js` | BUILT | OS-C1, OS-C4, OS-C5, RNN-M1, RNN-W1 for all 73 |
| D-B | Preserve priority, purpose, mode, interfaces, permissions, dependencies, gate, restrictions, status and acceptance criteria | `src/os/catalog.js` (from the baseline catalog); manifests | BUILT | OS-C2, OS-C5 |
| D-B | Human-controlled roles are real human workflow components | roles 8, 59, 60, 64; `src/os/kernel/human.js` | HUMAN | RNN-H1, OS-K4, OS-K5, R08-B1, R59-B1, R64-B1 |
| D-B | "Later" roles built in safe local or simulated form | 23 roles with gate `later` | SIMULATED / DISABLED | role tests for each; OS-C3 |
| D-C | End-to-end workflow, runnable locally | `src/os/workflow/pipeline.js`; `npm run os:run` | BUILT | OS-W1 to OS-W9, OS-L2 |
| D-C | LLM outputs are proposals only | `src/os/kernel/proposer.js` | BUILT | OS-K11, RNN-E1 of llm-assisted roles |
| D-C | Circuit pipeline (Translator, up to 100 variants, NAND-only optimisation, sandbox Arena, repairs as new candidates, Guardian limitation wording, DNA Bank, mutation, crossover, version control with rollback, re-verify on change) | `src/os/circuit/*`; roles 4, 5, 6, 9, 10, 11, 12 | BUILT | OS-X1 to OS-X6, OS-W6, R05-B2, R09-B1, R10-B1, R11-B1, R12-B1 |
| D-C | Data, memory and learning roles with provenance, timestamps, stale handling, offline fixtures | roles 22 to 33; `src/os/fixtures/data.js` | SIMULATED | R22-B1, R23-B1, R24-B1, R32-B1, R71-B1 |
| D-C | Teacher, Agent School, Mirror, Clone, Fusion, Child Factory, Evolver, RSI propose only | roles 34 to 43 | BUILT (proposals) | R34-B1, R35-B1, R36-B1 to R43-B1 |
| D-C | Chain, execution and economic roles as offline simulators | roles 44 to 48, 59 to 65 | SIMULATED / DISABLED | R44-B1 to R48-B1, R59-B1 to R65-B1 |
| D-C | DAO voting with human veto; Agent Economy; reputation proposes, human approves | `src/os/ecosystem/{dao,economy,reputation}.js` | SIMULATED / HUMAN | OS-E1, OS-E2, OS-E3 |
| D-C | Lawyer, Judge, Police, Peace; Social, Support, Artist, Writer, Language, Emotion | roles 50 to 52, 54, 66 to 70, 13 | BUILT (drafts and recommendations only) | R50-B1, R51-B1, R52-B1, R54-B1, R66-B1 to R70-B1, R13-B1 |
| D-C | Named products TapeAudit, RelayWatch, TapeTrust, Audit Trail, Self-healing as distinct components | `src/os/products/*.js` | BUILT (local re-implementations) | OS-P1 to OS-P6 |
| D-D | Sandbox First: configurable 1,000-decision simulation qualification, not proof of safety | `src/os/workflow/qualification.js`; `npm run os:qualify` | SIMULATED | OS-Q1 to OS-Q4, OS-L4 |
| D-D | Deterministic budget caps | `src/os/kernel/budget.js` | SIMULATED | OS-K8, R45-B1 |
| D-D | Emergency Stop independent and human-controlled; AI roles cannot invoke it | role 8; `src/os/kernel/human.js`; `src/os/kernel/permissions.js` | HUMAN | R08-B1, R08-B2, OS-K1, OS-K5, OS-L3, OS-W8, RNN-S1 for all 73 |
| D-D | No tape-out, promotion or release without deterministic verification and a named human approval; the live action stays disabled | role 3; `src/os/circuit/versions.js` | BUILT; live action DISABLED | R03-B1, R03-B2, OS-X6, OS-W1, OS-W7 |
| D-D | "Public audit" means a verifiable local export; publication DISABLED | `src/os/products/audit-export.js`; role 7 | BUILT; publish DISABLED | OS-K3, OS-P4, R07-B2 |
| D-E | Gate 2 COMPLETE only for the owner-accepted 4-bit `amount <= cap` Arena scope | baseline `src/arena/`; role 6 re-runs it | BASELINE | `test/arena*.test.js`, R06-B1 |
| D-E | Gate 3 Guardian local, deterministic, fail closed | role 3 | BUILT | R03-B1, R03-B2, OS-W5, OS-W7 |
| D-E | Gate 4 executors simulation or shadow only | roles 27, 45, 46, 47 | SIMULATED / DISABLED | R27-B1, R45-B1, R45-B2 |
| D-E | Gate 5 RSI and Evolver proposal-only | roles 34, 35 | BUILT (proposals) | R34-B1, R35-B1 |
| D-E | Ecosystem, economy and governance in the unnumbered "Later" phase, never "Gate 6" | catalog gate `later`; docs | BUILT | OS-C3 |
| D-E | Preserve the factory implementation mismatch, both warnings and the date/clock discrepancy; no chain re-read, no endpoint rotation, no transaction | `README.md`; `docs/FACTORY_IMPLEMENTATION_MISMATCH_REVIEW.md`; role 2 and role 44 fixtures | BASELINE docs kept; fixtures keep the mismatch WARNING | R02-B1, R02-B2, R44-B1, OS-W5, OS-P2 |
| D-F | Checklist first; P0 to P3 order; defect ledger; tests after each batch; final suite from a clean extraction; offline and deterministic | `docs/DEFECT_LEDGER.md`; `docs/OS_RUNTIME.md`; `TEST_OUTPUT.txt` | BUILT | full `npm test`; OS-W9, OS-K10, OS-Q2 |
| D-G | Deliverables: project, ZIP with SHA-256, both matrices, changed files, commands, results with versions, disabled list, nothing-live statement | `IMPLEMENTATION_SUMMARY.md`; `BUILD_NOTES.md`; `TEST_OUTPUT.txt` | BUILT | not a test item |

## 2. S2: updated full concept

### S2 sections 1 to 3

| ID | Source item | Where | Gate | State | Tests |
|---|---|---|---|---|---|
| S2-1 | One-paragraph summary: AI proposes, deterministic checks verify, humans set limits and keep the stop | whole `src/os`; README rule | all | BUILT | OS-W1, OS-K1, OS-K11 |
| S2-2 | The problem (trust in AI-generated circuits and agents) | README; this file | - | CONTEXT | - |
| S2-3.0 | Promise: bind a declared policy to an exact circuit version, report what was checked, apply release controls, monitor the running version | pipeline; Verifier (1), Guardian (3), Watcher (2), Audit Trail (7) | 1 to 4 | BUILT (local); monitoring of a live version DISABLED | OS-W1, R01-B1, R03-B2, R02-B1, R07-B1 |
| S2-3.1 | Non-promise: a Guardian pass is not "the whole system is safe" | role 3 `LIMITATION` text in every decision | 3 | BUILT | R03-B2 |
| S2-3.2 | Non-promise: a proof does not show the human goal was right | Verifier and Guardian limitation text; Translator output is "draft, never certified" | 1, 3 | BUILT | R12-B1, R03-B2 |
| S2-3.3 | Non-promise: public on-chain input is not truthful because it is public | Oracle quorum and freshness (24); Weather UNKNOWN on disagreement (32) | 4 | SIMULATED | R24-B1, R32-B1 |
| S2-3.4 | Non-promise: 1,000 simulations do not guarantee safe production behaviour | qualification report `disclaimer` | 2 | SIMULATED | OS-Q1 |
| S2-3.5 | Non-promise: fewer NAND gates is not necessarily better | Arena compares only passing candidates, by Pareto; no weighted winner | 2 | BASELINE + BUILT | `test/arena.test.js`, OS-X4 |
| S2-3.6 | Non-promise: non-custodial is not risk-free | no custody exists; all value roles DISABLED | Later | DISABLED | R45-B2, R59-B1 |
| S2-3.7 | Non-promise: AI circuit not assumed more profitable or accurate than a human baseline | Prophet labelled estimate (40); RSI held-out comparison (35) | 5 | BUILT (proposals) | R40-B1, R35-B1 |
| S2-3.8 | Non-promise: an on-chain record does not prove a wallet uses the circuit | NFT role checks claimed behaviour only (48); README wording | Later | BUILT / DISABLED | R48-B1 |
| S2-3.9 | Non-promise: not all agent reasoning is publicly verifiable | evidence log records inputs, outputs and hashes, not reasoning; proposals marked untrusted | all | BUILT | OS-K2 |
| S2-3.10 | A verification result is bounded: circuit, spec, chain/block, method, coverage, assumptions, what is unverified | baseline Verifier report; role 1 report | 1 | BASELINE + BUILT | `test/verify.test.js`, `test/report.test.js`, R01-B1 |

### S2 section 4: end-to-end flow

| ID | Flow step | Where | Gate | State | Tests |
|---|---|---|---|---|---|
| S2-4.1 | Human goal + hard limits | `runWorkflow({ goal, limits })` in `src/os/workflow/pipeline.js` | 0 | BUILT | OS-W1 |
| S2-4.2 | Translator / Policy Intake; asks if ambiguous | role 12 (+ 13 Language) | 1 | BUILT | R12-B1, R12-B2, OS-W3, OS-W4 |
| S2-4.3 | Planner / Orchestrator | roles 14 Brain, 15 Main, 16 Super | 2 | BUILT | R14-B1, R15-B1, R15-B2, R16-B1 |
| S2-4.4 | Circuit Architect / Policy Compiler | role 5; `src/os/circuit/compiler.js` | 1 | BUILT | R05-B1, R05-B2, OS-X2 |
| S2-4.5 | NAND Compiler (TAP-02 netlists) | role 4; `src/os/circuit/optimize.js`; baseline `src/candidate` | 1 | BUILT | R04-B1, R04-B2, OS-X3, `test/candidate.test.js` |
| S2-4.6 | Sandbox / Arena (exhaustive, adversarial, replay, comparison) | role 6; `src/os/circuit/sandbox-arena.js`; baseline Arena; role 49 adversarial; role 39 replay | 2 | BUILT | R06-B1, R06-B2, OS-X4, R49-B1, R39-B1 |
| S2-4.7 | Independent Verifier | role 1; `src/os/circuit/local-verify.js` | 1 | BUILT | R01-B1, R01-B2 |
| S2-4.8 | Guardian / Release Gate, fail closed | role 3 | 3 | BUILT | R03-B1, R03-B2 |
| S2-4.9 | Accountable human approval | `src/os/kernel/human.js` (`tapemind os run --operator "Name" --approve ...`) | 3 | HUMAN | OS-K4, OS-W7 |
| S2-4.10 | TapeOut / Chain Adapter | role 44 | 4 | SIMULATED read; send, sign, tape-out DISABLED | R44-B1 |
| S2-4.11 | Restricted Executor + wallet-enforced limits | role 45; `src/os/kernel/budget.js` | 4 | SIMULATED (sandbox caps, not wallet-enforced); live DISABLED | R45-B1, R45-B2 |
| S2-4.12 | Watcher + Audit/Result Recorder | roles 2, 7 | 1 | BUILT (fixtures) | R02-B1, R07-B1 |
| S2-4.13 | Append-only evidence/data store | `src/os/kernel/evidence.js` | 1 | BUILT | OS-K2, OS-K3 |
| S2-4.14 | RSI / Evolver proposes; candidate re-enters Sandbox, Verifier, Guardian | roles 34, 35; pipeline learning stage | 5 | BUILT (proposals) | R34-B1, R35-B1, OS-W6 |
| S2-4.15 | The loop is not "AI rewrites live policy and deploys itself" | protected components list (57); no grantable live or human capability | 5 | BUILT | OS-K1, R35-B1, R57-B1 |

### S2 section 5: roles 5.1 to 5.13

| ID | Role | Units | Gate | State | Tests |
|---|---|---|---|---|---|
| S2-5.1 | Human owner / policy owner | human console; role 8; approval scopes | 0, 3 | HUMAN | OS-K4, OS-K5, OS-W2 |
| S2-5.2 | Translator / Policy Intake | 12, 13 | 1 | BUILT | R12-B1, R12-B2, R13-B1 |
| S2-5.3 | Brain / Planner / Orchestrator | 14, 15, 16 (also 17 King, 18 Queen explain and propose only) | 2 | BUILT | R14-B1, R15-B1, R16-B1, R17-B1, R18-B1 |
| S2-5.4 | Circuit Architect | 5 | 1 | BUILT | R05-B1, R05-B2 |
| S2-5.5 | NAND Compiler / Circuit Optimizer | 4 | 1 | BUILT | R04-B1, R04-B2, OS-X3 |
| S2-5.6 | Sandbox / Arena | 6 | 2 | BUILT | R06-B1, R06-B2 |
| S2-5.7 | Independent Verifier | 1 | 1 | BUILT | R01-B1, R01-B2 |
| S2-5.8 | Guardian / Release Gate | 3 | 3 | BUILT; release DISABLED | R03-B1, R03-B2 |
| S2-5.9 | Chain Adapter / TapeOut Agent | 44 | 4 | SIMULATED / DISABLED | R44-B1 |
| S2-5.10 | Executor | 45 | 4 | SIMULATED / DISABLED | R45-B1, R45-B2 |
| S2-5.11 | Watcher / Audit Recorder | 2, 7 | 1 | BUILT (fixtures) | R02-B1, R02-B2, R07-B1 |
| S2-5.12 | Collection Data / Memory | 22, 23 | 4 | SIMULATED | R22-B1, R23-B1 |
| S2-5.13 | RSI / Evolver / Dream | 35, 34, 33 | 5 | BUILT (proposals) | R35-B1, R34-B1, R33-B1 |

### S2 section 6: safety model

| ID | Rule | Where | State | Tests |
|---|---|---|---|---|
| S2-6.1 | Formal verification has a boundary | every Verifier and Guardian report states coverage and limitation; policies capped at 12 input bits | BUILT | OS-X1, R01-B1, R03-B2 |
| S2-6.2 | Hard invariants separate from performance scoring | Arena ranks only passing candidates; Fusion blocks rather than averages | BUILT | OS-X4, R06-B2, R42-B1 |
| S2-6.3 | Fail closed, report uncertainty | Guardian, Arena, Verifier UNSUPPORTED, Weather UNKNOWN, Chaos faults | BUILT | R03-B1, R01-B2, R32-B1, R53-B1 |
| S2-6.4 | Human emergency authority, independent of the Guardian | role 8; human console; stop persists across processes | HUMAN | R08-B1, R08-B2, OS-K5, OS-L3, OS-W8 |
| S2-6.5 | Sandbox, shadow, canary, promotion | qualification; Shadow (27); Executor canary needs a human approval; promotion needs Guardian eligibility and its own approval | SIMULATED / HUMAN | OS-Q1, R27-B1, R45-B2, OS-X6, OS-W7 |
| S2-6.6 | Budget and permissions | `budget.js`; `permissions.js` (live and human capabilities never grantable) | SIMULATED / BUILT | OS-K1, OS-K8, RNN-P1 |
| S2-6.7 | Data and oracle safety | Oracle quorum, freshness and outliers (24); Memory refuses sourceless records (23); News flags prompt injection (31) | SIMULATED | R24-B1, R23-B1, R31-B1 |
| S2-6.8 | Upgradeability and version identity | version store binds spec and netlist hashes; Watcher keeps the implementation mismatch; Guardian blocks on it | BUILT | OS-X6, R02-B1, OS-W5 |
| S2-6.9 | Learning and feedback risks (leakage, overfitting) | Dream keeps held-out data separate (33); Time Travel has no future leakage (39); RSI uses held-out metrics (35) | BUILT (proposals) | R33-B1, R39-B1, R35-B1 |

### S2 section 7: current status

| ID | Item | State in this package | Tests |
|---|---|---|---|
| S2-7.1 | Read-only Verifier + Watcher prototype | BASELINE, unchanged | `test/verify.test.js`, `test/watcher.test.js` |
| S2-7.2 | One user-run live BNB Smart Chain verification (POPCOUNT8, #3151, block 139689068) | BASELINE evidence files kept unchanged; not re-read | `test/report.test.js` |
| S2-7.3 | Local-only 4-bit spending-cap candidate generator | BASELINE, unchanged | `test/candidate.test.js` |
| S2-7.4 | Tests on Node and OS versions | see `TEST_OUTPUT.txt` and README | - |
| S2-7 not implemented | General NL-to-policy generation | NOT BUILT in general form: Translator handles a bounded rule grammar (English and Bangla) and asks when unsure | R12-B1, R12-B2 |
| S2-7 not implemented | Generic multi-candidate Architect and full Arena | BUILT for bounded combinational policies (≤12 input bits, ≤6 rules, ≤100 variants) | OS-X2, OS-X4 |
| S2-7 not implemented | Stateful/LATCH verification in the Verifier | NOT BUILT: all circuits here are combinational NAND-only; stateful policies are refused | OS-X1 |
| S2-7 not implemented | On-chain Guardian registry or enforced deployment gate | Local Guardian BUILT; on-chain registry DISABLED | R03-B2, R07-B2 |
| S2-7 not implemented | Wallet permission scanning or a budget-enforced smart account | NOT BUILT on any wallet; simulated caps only | OS-K8, R45-B1 |
| S2-7 not implemented | Autonomous tape-out, live payment or trading, RSI self-update, self-healing action | DISABLED (tape-out, payment, trading); RSI and self-healing propose only | R44-B1, R63-B1, R35-B1, OS-P5 |
| S2-7 not implemented | Reputation, DAO, market, Treasury, 71-role ecosystem | SIMULATED with human control (Later phase) | OS-E1 to OS-E3, R59-B1, ROLE_MATRIX |

### S2 section 8: differentiation and prior art

| ID | Item | State |
|---|---|---|
| S2-8 | Do not claim to be first; long-term distinction is a release lifecycle binding policy, hashes, compiler, verification, permissions, approval, monitoring, pause and rollback | CONTEXT. The lifecycle pieces are traced above (S2-4). No competitor claim is made. |

### S2 section 9: roadmap phases mapped to gates

S2 numbers its roadmap PHASE 0 to 8; this project uses Gate 0 to 5 and an unnumbered Later phase (owner decision). The mapping below changes no requirement.

| S2 phase | Gate here | Main units | State |
|---|---|---|---|
| PHASE 0: define policy and evidence | Gate 0 | `src/os/circuit/policy.js` (tapemind-policy/1); baseline specs | BUILT |
| PHASE 1: Verifier + Watcher foundation | Gate 1 | 1, 2, 7 | BASELINE + BUILT. "Investigate the BNB factory discrepancy" stays open: documentary review only, cause unresolved, no chain re-read in this task. |
| PHASE 2: bounded Architect/NAND compiler | Gate 1 | 4, 5, 12, 13 | BUILT |
| PHASE 3: Sandbox/Arena | Gate 2 | 6, 9, 10, 11 | BUILT; accepted Gate 2 scope unchanged |
| PHASE 4: Guardian/release gate | Gate 3 | 3, 8 | BUILT locally, fail closed; release DISABLED |
| PHASE 5: restricted execution | Gate 4 | 44 to 47, 27 | SIMULATED / DISABLED |
| PHASE 6: monitoring and result/data pipeline | Gate 4 (cross-gate 1) | 2, 7, 22, 23, 24, 58 | SIMULATED with fixtures |
| PHASE 7: RSI/Evolver proposal loop | Gate 5 | 33 to 40 | BUILT (proposals) |
| PHASE 8: economy/governance and advanced roles | Later (unnumbered) | 23 Later roles; DAO, economy, reputation | SIMULATED / DISABLED / HUMAN |

### S2 sections 10 and 11

| ID | Item | Where | State | Tests |
|---|---|---|---|---|
| S2-10.1 | `amount <= cap` spec explicit, changes versioned | baseline `examples/specs/`; OS policies carry a version | BASELINE + BUILT | `test/spec.test.js`, OS-X1 |
| S2-10.2 | Deterministic candidate generated reproducibly | baseline candidate; OS compiler | BUILT | `test/candidate.test.js`, OS-X2, OS-K10 |
| S2-10.3 | TAP-02 bytes valid, combinational, NAND-only | baseline codec; role 4 | BUILT | `test/tap02.test.js`, R04-B1 |
| S2-10.4 | All 256 pairs checked by an independent reference and the simulator | baseline candidate check; role 1 | BUILT | `test/candidate.test.js`, R01-B1 |
| S2-10.5 | Boundary values and out-of-range rejection | baseline; OS policy domain checks | BUILT | `test/candidate.test.js`, OS-X1, R72-B1 |
| S2-10.6 | Artifact has exact hashes and says NOT ON-CHAIN | baseline artifact; OS reports carry hashes and `liveEnabled: false` | BUILT | `test/candidate.test.js` |
| S2-10.7 | Existing Verifier/Watcher tests remain intact | baseline tests run unchanged except one documented separation-test exception | BUILT | `test/*.test.js`; see DEFECT_LEDGER |
| S2-10.8 | Newest build passes on the target OS/runtime | agent-run on Linux only; Windows not run by the agent | partly: see `TEST_OUTPUT.txt` | full suite |
| S2-11 | One-line summary | README | CONTEXT | - |

## 3. S1: deep dive

### S1 sections 0 to 3

| ID | Item | Where | Gate | State | Tests |
|---|---|---|---|---|---|
| S1-0, S1-1 | Executive summary; TapeOut context | README | - | CONTEXT | - |
| S1-2.1 | Initial problem: trust in AI-built circuits and agents | lifecycle as a whole | - | CONTEXT | - |
| S1-2.2 | What it will not solve in the first version | README limits; DISABLED list in `BUILD_NOTES.md` | - | CONTEXT | - |
| S1-2.3, 2.4 | Value to users; one-line problem | README | - | CONTEXT | - |
| S1-3.1 | Architect: many candidates; asks instead of guessing | roles 5, 12 | 1 | BUILT | R05-B2, R12-B2, OS-W4 |
| S1-3.2 | Arena: simulation, replay, adversarial, cost; fewer gates not automatically better | roles 6, 39, 49 | 2 | BUILT | R06-B1, R39-B1, R49-B1, OS-X4 |
| S1-3.3 | Guardian: spec, TAP-02, dimensions, coverage, wallet limits, target, processor status, version/hash, approval | role 3 (+ 1, 2) | 3 | BUILT for spec, coverage, hashes, processor status, scope, expiry, approval, veto, stop; wallet limit and target checks only in the simulated Executor | R03-B1, R03-B2, R45-B1 |
| S1-3.4 | Executor: narrow, revocable, budget-bounded; decision record | role 45; evidence log | 4 | SIMULATED / DISABLED | R45-B1, R45-B2, OS-K2 |
| S1-3.5 | Evolver: replay and shadow first, canary, rollback or pause | role 34; Shadow 27; version store rollback | 5 | BUILT (proposals); canary SIMULATED | R34-B1, R27-B1, OS-X6, OS-P6 |
| S1-3.6 | Circuit DNA (provenance, parent, compiler version, spec hash, diff) | role 11; `src/os/circuit/genetics.js` | 2 | BUILT | R11-B1, OS-X5 |
| S1-3.7 | Reputation: evidence dashboard, not sole basis for permission changes | `src/os/ecosystem/reputation.js`; TapeTrust | Later | BUILT; permission change HUMAN | OS-E3, OS-P3 |
| S1-3.8 | Sandbox | `src/os/circuit/sandbox-arena.js`; runtime sandbox | 2 | BUILT | OS-X4, OS-K11 |
| S1-3.9 | Kill switch: pause or revoke, not a bypass | role 8 | 3 | HUMAN | R08-B1, R08-B2 |
| S1-3.10 | Budget cap enforced by the wallet, not config | `budget.js` | 4 | SIMULATED only. NOT BUILT on a wallet; `BUDGET_NOTE` says so in every result | OS-K8 |
| S1-3.11 | Version control: immutable references, active mapping, approvals, promote and rollback events | `src/os/circuit/versions.js` | 3 | BUILT | OS-X6, OS-P6 |
| S1-3.12 | Self-heal: safe retries, rerouting only to trusted routes, or pause | `src/os/products/selfheal.js`; roles 56, 57, 58 | 4 | BUILT (proposals; human approval to apply) | OS-P5, OS-P6, R56-B1, R57-B1, R58-B1 |
| S1-3.13 | Agent economy only after trust, disputes, rights and audit are addressed | `src/os/ecosystem/economy.js` | Later | SIMULATED (SIM credits) | OS-E2 |

### S1 section 4: project landscape

| ID | Item | State |
|---|---|---|
| S1-4.1 to 4.9 | Gatewright, TruthTable, Bastion Warden, Fusebox, TapeGate Agent, ANNEAL, TapeBounty, Cerebr, other examples | CONTEXT. No code, data or integration from these projects. No claim to be first. |
| S1-4.10 | Conclusion from the market map | CONTEXT |

### S1 section 5: differentiation and the owner's products

| ID | Item | Where | State | Tests |
|---|---|---|---|---|
| S1-5.1 | Positioning as a release and runtime control plane | lifecycle (S2-4) | CONTEXT | - |
| S1-5.2 | Wedge: reproducible bundle (circuit, spec hash, compiler version, report) | Audit export; version store | BUILT | OS-P4, OS-X6 |
| S1-5.3 | Wedge: on-chain identity/provenance record | role 7 `live.onchain_record` | DISABLED | R07-B2 |
| S1-5.4 | Wedge: deployment checklist / policy gate | role 3 | BUILT | R03-B1 |
| S1-5.5 | Wedge: wallet budget, target/selector, data freshness checks | budget caps, allow-list and expiry in role 45; freshness in roles 24, 71 | SIMULATED | R45-B1, R24-B1, R71-B1 |
| S1-5.6 | Wedge: active-version registry and monitoring | version store; Watcher fixtures | BUILT / SIMULATED | OS-X6, R02-B1 |
| S1-5.7 | Wedge: human pause, revocation, escalation | role 8; Peace escalation (54) | HUMAN | R08-B1, R54-B1 |
| S1-5.8 | Wedge: shadow, canary, rollback workflow | 27, 45 canary, version rollback | SIMULATED / HUMAN | R27-B1, R45-B2, OS-P6 |
| S1-5.9 | TapeAudit: hash, source, retention and availability treated separately | `src/os/products/tapeaudit.js` | BUILT (local re-implementation) | OS-P1 |
| S1-5.10 | RelayWatch: health conditions, false alerts, stale data, failover policy | `src/os/products/relaywatch.js`; `npm run os:relays` | SIMULATED (fixtures); reroute only proposed to an allow-listed healthy relay; no endpoint rotation | OS-P2, OS-L5 |
| S1-5.11 | TapeTrust: what data makes the score, who can update it | `src/os/products/tapetrust.js` | BUILT; weights change only with a human approval | OS-P3 |
| S1-5.12 | "Already in my hands" needs evidence | The owner's own TapeAudit, RelayWatch and TapeTrust were not supplied. The three products here are new local components that answer S1's questions; they are **not integrations** with, and make no claim about, the owner's projects. | CONTEXT | - |

### S1 section 6: release lifecycle A to M

| ID | Stage | Where | Gate | State | Tests |
|---|---|---|---|---|---|
| S1-6A | Goal intake | role 12 | 1 | BUILT | R12-B1, OS-W3 |
| S1-6B | Policy specification (inputs, units, defaults, assumptions) | `policy.js`; human policy approval | 0, 1 | BUILT / HUMAN | OS-X1, OS-W2 |
| S1-6C | Candidate generation | role 5 | 1 | BUILT | R05-B2, OS-X2 |
| S1-6D | Local validation | role 4; `local-verify.js` | 1 | BUILT | R04-B1 |
| S1-6E | Correctness proof (exhaustive) | role 1 | 1 | BUILT | R01-B1 |
| S1-6F | Adversarial and environmental tests | 49 Red Team, 53 Chaos | 2 | BUILT | R49-B1, R53-B1 |
| S1-6G | Candidate ranking | role 6 | 2 | BUILT | R06-B1, OS-X4 |
| S1-6H | Tape-out rehearsal and provenance | role 44 (simulated chain); DNA Bank; audit export | 4 | SIMULATED; tape-out DISABLED | R44-B1, R11-B1, OS-P4 |
| S1-6I | Guardian decision | role 3 | 3 | BUILT | R03-B2 |
| S1-6J | Shadow mode | role 27; role 45 shadow mode | 4 | SIMULATED | R27-B1, R45-B1 |
| S1-6K | Canary release | role 45 canary (SIM ledger, named approval) | 4 | SIMULATED / HUMAN | R45-B2 |
| S1-6L | Promote / rollback / pause | `versions.js`; role 8; self-heal rollback | 3 | BUILT / HUMAN; live promotion DISABLED | OS-X6, OS-P6, R08-B1 |
| S1-6M | Monitoring and learning | roles 2, 58, 34, 35 | 4, 5 | SIMULATED / proposals | R02-B1, R58-B1, R34-B1 |

### S1 section 7: Guardian checklist

| ID | Checklist group | Where | State | Tests |
|---|---|---|---|---|
| S1-7.1 | Circuit identity: chain ID, processor, netlist hash, dimensions, provenance, implementation/factory status | Guardian `subject`, `hash_binding`, `implementation` checks; Watcher | BUILT locally; chain identity from fixtures only | R03-B1, R02-B1, OS-W5 |
| S1-7.2 | Circuit behaviour: matches spec, coverage, gate count; stateful handling | Guardian `verified` check (full coverage required); Arena metrics | BUILT for combinational; stateful NOT BUILT | R03-B2, OS-X4 |
| S1-7.3 | Input integrity: source, freshness, quorum, units, stale behaviour | roles 24, 32, 71; policy domain checks | SIMULATED | R24-B1, R32-B1, R71-B1, OS-X1 |
| S1-7.4 | Wallet permissions: per-tx and daily caps, target/selector allow-list, expiry, key permissions, revocation, on-chain enforcement | role 45 checks caps, recipient allow-list and expiry on the SIM ledger; role 46 may change fee fields only; revocation by role 8 | SIMULATED; on-chain enforcement and key permissions NOT BUILT (no wallet exists) | R45-B1, R46-B1, RNN-V1 |
| S1-7.5 | Release controls: shadow/canary, who approves, emergency pause, rollback, links between version, spec, compiler and report | Guardian scope/expiry/approval/veto/stop checks; version store | BUILT / HUMAN | R03-B2, OS-X6, OS-W7 |
| S1-7.6 | Runtime health: relay age, RPC errors, reverts, implementation change, safe behaviour if the Watcher fails | Watcher fixtures; RelayWatch; Doctor | SIMULATED | R02-B2, OS-P2, R58-B1 |
| S1-7 note | A Guardian PASS is a bounded verdict | decision is `ELIGIBLE_LIVE_ACTION_DISABLED` with limitation text | BUILT | R03-B2 |

### S1 section 8: design risks

| ID | Risk | Response here | Tests |
|---|---|---|---|
| S1-8.1 | "Humans cannot override" versus the kill switch | Emergency Stop is human-controlled and independent; it stops and revokes but grants nothing | R08-B1, R08-B2, OS-K5 |
| S1-8.2 | 1,000 simulations is not "safe for mainnet" | qualification says what it does not mean | OS-Q1 |
| S1-8.3 | Limits of formal verification | bounded domains, coverage stated | OS-X1, R01-B1 |
| S1-8.4 | A/B testing | Shadow comparison takes no action | R27-B1 |
| S1-8.5 | Meaning of "better circuit" | Pareto comparison, correctness first | OS-X4, `test/arena.test.js` |
| S1-8.6 | Circuit DNA / genetic evolution | children are new untrusted candidates; parents unchanged | OS-X5, R10-B1 |
| S1-8.7 | Reputation score | proposes only; human decides permissions | OS-E3 |
| S1-8.8 | Public on-chain decision proofs | local export only; publication DISABLED | OS-P4, R07-B2 |
| S1-8.9 | Self-healing / rerouting | proposals only; reroute only to an allow-listed healthy relay with approval; no rotation | OS-P2, OS-P5 |
| S1-8.10 | Processor/factory upgrade risk | mismatch kept unresolved; Guardian blocks | OS-W5, R02-B1, R44-B1 |
| S1-8.11 | Key custody/permissions | no keys exist; `live.sign` never grantable | OS-K1, RNN-L1 |
| S1-8.12 | Wording "on-chain proof of every decision" | not claimed anywhere; evidence is a local hash chain | OS-K2 |

### S1 section 9: MVP flow

| ID | Step | Where | State | Tests |
|---|---|---|---|---|
| S1-9.1 | User supplies processor/ID/netlist and a spec | baseline CLI; OS workflow takes a goal | BASELINE + BUILT | `test/verify.test.js`, OS-W1 |
| S1-9.2 | Fetch from chain, record chain, registration, dimensions, hash | baseline RPC verifier (user runs it); OS role 44 uses a simulated chain | BASELINE; network not used in this task | `test/rpc.test.js`, R44-B1 |
| S1-9.3 | TAP-02 parse and compare local evaluation with on-chain results | baseline | BASELINE | `test/tap02.test.js`, `test/verify.test.js` |
| S1-9.4 | Exhaustive truth table, else state limits | baseline; role 1 | BUILT | R01-B1 |
| S1-9.5 | Counterexamples on mismatch | baseline; role 1 | BUILT | R01-B2 |
| S1-9.6 | Wallet/agent configuration checks | role 45 (simulated) | SIMULATED | R45-B1 |
| S1-9.7 | Report with PASS/FAIL, method, coverage, warnings, hashes, timestamp, block | baseline report; OS reports | BUILT | `test/report.test.js` |
| S1-9.8 | Optional on-chain attestation | role 7 | DISABLED | R07-B2 |
| S1-9.9 | Watcher monitors version, implementation, relay freshness, outcomes, budget, errors | role 2; RelayWatch | SIMULATED | R02-B1, R02-B2, OS-P2 |
| S1-9.10 | On a trigger: alert, pause/revoke or ask a human; auto-reroute only to a trusted, tested route | self-heal; RelayWatch; role 8 | BUILT (proposals) / HUMAN | OS-P2, OS-P5, R08-B1 |
| S1-9 exclusions | Keep out: NL-to-mainnet, autonomous treasury/trading, self-modifying Guardian, crossover marketplace, reputation-driven permissions, unbounded on-chain logs | all DISABLED or proposal-only; crossover exists only as a local sandbox operator, not a marketplace | DISABLED / BUILT | R63-B1, R59-B1, R35-B1, OS-E3, OS-X5 |
| S1-9 minimum | Parser/evaluator; spec format; truth-table checker; differential replay; report schema; release gate; read-only Watcher; demo smart account; stop + revocation tests; threat model page | all BUILT except: differential on-chain replay (needs a chain read: NOT run in this task) and a demo smart account (NOT BUILT; simulated Executor instead) | see rows above |

### S1 section 10: test plan

| ID | Item | Where / test | State |
|---|---|---|---|
| S1-10 correctness | Exhaustive results reproducible | OS-K10, OS-W9, R01-B1 | BUILT |
| | Parser/evaluator differential tests | `test/tap02.test.js`, `test/verify.test.js` | BASELINE |
| | Malformed netlist, wrong dimensions, wrong packing fail closed | R01-B2, `test/codec.test.js` | BUILT |
| | Property-based and fuzz tests | exhaustive enumeration over bounded domains, seeded fault injection (R53-B1), seeded mutations (OS-X5); no separate fuzz library | partly BUILT |
| | Stateful LATCH/REF tests | NOT BUILT: no stateful circuits are supported | NOT BUILT |
| S1-10 deployment | Release blocked on hash mismatch | R03-B2, OS-X6 | BUILT |
| | Deployment rejected when a Guardian check fails | R03-B1 | BUILT |
| | Budget cap tested above and below the boundary | OS-K8, R45-B1 (simulated, not on-chain) | SIMULATED |
| | Revoke/pause/kill switch tested independently | R08-B1, RNN-S1, RNN-V1 for all 73 | BUILT |
| | Rollback records the exact version and handles pending actions | OS-X6, OS-P6 | BUILT |
| S1-10 monitoring | Stale relay detection and alert | OS-P2, R02-B2 | SIMULATED; timing SLA not measured |
| | Implementation change invalidates clearance | OS-W5 | BUILT |
| | Watcher downtime does not report healthy | R02-B2 | BUILT |
| | Event trail supports replay | OS-K2, OS-K3, R39-B1 | BUILT |
| S1-10 product metrics | Time to report, testable-spec rate, false-positive rates, second-client reproducibility, setup time | NOT BUILT as measured metrics (no users in this build); reproducibility covered by OS-W9 | NOT BUILT |
| S1-10 learning metrics | Chronological evaluation, held-out baseline, regression and rollback frequency, acceptance thresholds | R39-B1, R35-B1, R34-B1 | BUILT (proposals) |

### S1 section 11: roadmap phases mapped to gates

| S1 phase | Gate here | State |
|---|---|---|
| Phase 0: evidence and specification | Gate 0 | BUILT. "Document the actual state of TapeAudit/RelayWatch/TapeTrust" cannot be done: the owner's projects were not supplied (S1-5.12). |
| Phase 1: Verifier + Watcher | Gate 1 | BASELINE + BUILT |
| Phase 2: Guardian release gate | Gate 3 | BUILT locally |
| Phase 3: sandbox, replay, shadow | Gate 2 (shadow: Gate 4) | BUILT / SIMULATED |
| Phase 4: restricted executor | Gate 4 | SIMULATED / DISABLED |
| Phase 5: Architect and candidate Arena | Gates 1 and 2 | BUILT |
| Phase 6: Evolver | Gate 5 | BUILT (proposals) |
| Phase 7: Circuit DNA, market, agent economy | Gate 2 (DNA Bank) and Later | BUILT / SIMULATED |

### S1 sections 12 to 14

| ID | Item | State |
|---|---|---|
| S1-12 | Pitch language | CONTEXT; README keeps the rule "AI may propose. Deterministic checks must verify. Humans set the limits and keep the emergency stop." |
| S1-13 | Final verdict | CONTEXT |
| S1-14 | Sources | CONTEXT; no source was fetched in this task |

## 4. S3: master role catalog

| ID | Item | Where | State | Tests |
|---|---|---|---|---|
| S3-A to S3-I | Roles 1 to 71 plus Verifier and Watcher, with priority and status | 73 units; full row per role in [`ROLE_MATRIX.md`](ROLE_MATRIX.md) | every unit BUILT as a sandbox unit; live actions DISABLED | OS-C1 to OS-C7; RNN-* for all 73 |
| S3 priority key | P0 8, P1 13, P2 33, P3 19 | `src/os/catalog.js` | BUILT | OS-C2 |
| S3 status key | IMPLEMENTED PROTOTYPE / PARTIAL / PLANNED / CONCEPT kept as each role's *source status* | ROLE_MATRIX column "Source status (S3)" | kept unchanged as source history | OS-C5 |
| S3 snapshot | Read-only Verifier + Watcher; POPCOUNT8 live result; factory warnings unresolved; local 4-bit candidate; date/clock discrepancy unresolved | README, baseline evidence | BASELINE, kept unchanged | `test/report.test.js` |
| S3-J | Consolidation suggestions | overridden by the directive (see section 0); shared kernel only | documented | OS-C4 |
| S3-J principle | Deterministic software for verification, permissions, hashing, limits, budgets, state; models only draft or propose | kernel; proposer | BUILT | OS-K1, OS-K11 |
| S3-K P0.1 to P0.8 | Verifier, Watcher, structured policy, local Architect/NAND, Arena, Guardian bound to hashes, audit trail and approval record, emergency pause | roles 1, 2, 4, 5, 6, 3, 7, 8; `policy.js`; human console | BUILT | R01 to R08 behaviour tests |
| S3-K P1 | Planner, Translator, support/docs, Collection Data and Memory, Red Team, diagnostics, health, backup | roles 12 to 16, 22, 23, 49, 55, 58, 67, 69 | BUILT | their R-tests |
| S3-K P1 | Browser UI smoke tests and supported OS/Node matrix | baseline UI has `test/server.test.js`; there is no UI for the OS runtime (CLI only); OS/Node matrix: Linux Node 22 agent-run only | partly BUILT | `test/server.test.js` |
| S3-K P2 | Oracle adapters with freshness, shadow, chronological replay, chain read adapters, human-authorised tape-out, restricted executor, limited recovery automation | roles 24, 27, 39, 44, 45, 56, 57 | SIMULATED; tape-out and live execution DISABLED | their R-tests |
| S3-K P3 | RSI, child agents, clones/fusion, DAO, reputation-driven permissions, Treasury, banking, farming, sniping, bridges, public posting, spy features, Infinity | roles 35, 43, 41, 42, 59, 60, 61, 63, 47, 66, 28, 29, 19; ecosystem modules | built only in restricted sandbox form: proposals, simulations, refusals; every live action DISABLED; reputation never changes permissions by itself | their R-tests; OS-E1 to OS-E3 |
| S3-L.1 | Run the latest package on the intended Windows machine | not possible for the agent. Owner-reported: the 163-test package passed 163/163 with `arena:check` passing on Windows PowerShell 5.1, Node v26.13.0 (npm version not captured). **This new package has not been run on Windows.** | open for the owner | - |
| S3-L.2 | Keep `LOCAL ONLY — NOT TAPED OUT` prominent | baseline wording kept | BASELINE | `test/candidate.test.js` |
| S3-L.3 | Investigate the factory mismatch before relying on the pinned list | documentary review only; cause unresolved; not re-read in this task | open | - |
| S3-L.4 | No daily budgets without a sound stateful/wallet design; no AI score as enforcement | daily caps exist only in the simulated budget; TapeTrust and reputation scores enforce nothing | SIMULATED | OS-K8, OS-P3, OS-E3 |
| S3 entry products | TapeAudit, RelayWatch, TapeTrust described by the owner | local re-implementations, not integrations (S1-5.12) | BUILT | OS-P1 to OS-P3 |

## 5. Not implemented, with reasons

Every item below also appears in a row above.

- Live chain reads, transactions, signing, tape-out, deployment, publication, on-chain records, payments, trading, lending, bridging, yield deposits and reserve moves: **DISABLED** by the directive. Requests are refused with `LIVE_ACTION_DISABLED` and logged.
- A wallet or smart account that enforces caps on-chain: **NOT BUILT**; budget caps are simulated only.
- Stateful (LATCH/REF) circuit verification: **NOT BUILT**; only combinational NAND-only circuits are supported.
- Differential on-chain replay of the OS workflow: **NOT BUILT** in this task (no network); the baseline RPC verifier still exists for the owner to run.
- A language model: **NOT BUILT** by design; `llm-assisted` roles use a deterministic template proposer.
- Measured product metrics (time to report, false-positive rates, setup time): **NOT BUILT**; there are no users or field data in this build.
- A web UI for the OS runtime: **NOT BUILT**; the OS is CLI only. The baseline web UI is unchanged.
- Integration with the owner's own TapeAudit, RelayWatch and TapeTrust: **NOT BUILT**; those projects were not supplied.
- Windows run of this package by the agent: **not possible** here.
