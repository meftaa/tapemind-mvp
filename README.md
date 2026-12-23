# TapeMind — Local Sandbox OS & Read‑Only Circuit Verifier

**V3 · [Workspace walkthrough](docs/V3.md)** · Build an app, inspect NAND signals in 3D, save versions and replay circuit passports. Older test totals below describe earlier builds.

**Local Gate 3–4 review · 23 December 2026.** [Review instructions and limits](docs/GUARDIAN_CHECKS.md). Public BSC reads, a local review record, and a three-way shadow comparison. 1156 / 1156 tests passing on Node 24.24.0. The earlier release counts below are historical.

**23 December 2026 · Local review.** [Public circuit checks](docs/PUBLIC_CHECKS.md) add address lookup, header confirmation, BSC gas estimates, G1 polling and local RSI proposals. 1146 / 1146 tests passing on Node 24.24.0, npm 11.21.3 and Debian 13.7 x86_64. Guardian blocks the #3151 reference. Earlier results below are historical.
 
[Live BSC review and local Guardian](docs/LIVE_REVIEW.md) · Local review candidate, 23 December 2026
 
[Unified workspace guide and release checks](docs/UNIFIED.md) · Local review build

**22 December 2026 · Review in progress.** Do not connect a wallet or sign on the demo. The [origin warning](docs/review/metamask/UPDATE.md) is unresolved. This revision pauses wallet discovery and controls on the demo hostname and its Netlify deploy aliases. The earlier hosted build was checked separately. A Git update alone does not establish what is served.

The [type-2 receipt replay](tools/receipt/README.md) matches the public fee fields. It cannot establish the exact wallet settings. See [factory history](docs/review/factory/UPDATE.md), [BEM bridge samples](docs/review/bem/UPDATE.md), [proposed limits](docs/LIMITS_DESIGN.md) and the [mainnet decision record](MAINNET_READINESS.md). Production remains disabled.

**A community-built prototype that checks a circuit before anyone trusts it.**
TapeMind verifies TAP‑02 NAND logic circuits against a declared spec, watches them for drift, and runs a 73‑role safety-gated pipeline, all locally and read-only. Mainnet writes, signing and payments are disabled by design. A separate **BSC Testnet-only** wallet flow (test token TMTEST, **NOT BEM**) lets the owner send user-confirmed test transfers.

[![Status](https://img.shields.io/badge/status-community%20prototype-1b49c9)](#1-project-overview)
[![Tests](https://img.shields.io/badge/tests-1185%2F1185%20passing-15803d)](#9-testing-instructions)
[![CI](https://github.com/meftaa/tapemind-mvp/actions/workflows/ci.yml/badge.svg)](https://github.com/meftaa/tapemind-mvp/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/live%20demo-Netlify-00ad9f?logo=netlify&logoColor=white)](https://tapemind-demo.netlify.app)
[![Live actions](https://img.shields.io/badge/live%20actions-DISABLED-b91c1c)](#10-safety-boundary--security)
[![Node](https://img.shields.io/badge/node-%E2%89%A520-339933?logo=node.js&logoColor=white)](#4-requirements--prerequisites)
[![Dependencies](https://img.shields.io/badge/dependencies-0-1b49c9)](#3-technology-stack)
[![Languages](https://img.shields.io/badge/UI-%E4%B8%AD%E6%96%87%20%7C%20EN%20%7C%20%E0%A6%AC%E0%A6%BE%E0%A6%82%E0%A6%B2%E0%A6%BE-3730a3)](#2-features--architecture)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)

<p align="center"><img src="preview/teaser.gif" alt="TapeMind showcase teaser" width="640"></p>

---

## Quick Access & Live Verification

| What | Link |
|---|---|
| **Live sandbox demo** | https://tapemind-demo.netlify.app |
| Health check (JSON) | https://tapemind-demo.netlify.app/api/os/overview |
| Spend‑cap circuit, amount 9 vs cap 12 | https://tapemind-demo.netlify.app/api/os/eval-spend-cap?amount=9&cap=12 |
| Gate 3 Guardian demo | https://tapemind-demo.netlify.app/api/os/gate3-demo |
| Demo wallet access on hold | [Origin review](docs/review/metamask/UPDATE.md) |
| Wallet docs and QA record | [`docs/WALLET.md`](docs/WALLET.md), [`docs/WALLET_TESTNET.md`](docs/WALLET_TESTNET.md) |
| Full technical README | [`docs/TECHNICAL_README.md`](docs/TECHNICAL_README.md) |

Verify it yourself in under a minute:

```bash
git clone https://github.com/meftaa/tapemind-mvp.git
cd tapemind-mvp
npm test        # 1185 tests, no network needed
npm start       # http://127.0.0.1:5173
```

> **Scope.** The verifier and OS use read-only or simulated paths. The separate TMTEST page can request an owner-confirmed BSC Testnet transfer on chain 97. Production transfers remain disabled in code. TapeMind is independent of TapeOut.
>
> **Netlify demo.** The [22 December deployment](https://6b2977b541ad978b68ce72f5--tapemind-demo.netlify.app) uses the runtime files in this revision, including the [function adapter](netlify/functions/os-api.mjs). The API runs in a simulated environment. See [mainnet blockers](MAINNET_READINESS.md), [testnet rollover and QA](docs/TESTNET_OPS.md), [Gate 3 review](docs/GATE3_REVIEW.md) and [control review](docs/SECURITY_REVIEW.md).

---

## 1. Project Overview

### The problem
A circuit can say "yes" to moving money. Most systems simply hope that answer is right. There is rarely a reproducible proof of what was checked, who approved it, or whether the circuit has drifted since.

### The solution
TapeMind treats trust as a receipt, not a feeling:

- **Verify:** compare a circuit with its declared spec by exhaustive local evaluation (up to 12 inputs) or read-only `eth_call` checks. Above 12 inputs it samples deterministically and can find counterexamples, but it **never** returns `VERIFIED`.
- **Gate:** a fail-closed Guardian blocks every release unless verification, hash bindings, watcher state, permission scope and a **named human approval** all pass.
- **Watch:** compare observable signals with a verified baseline and report `OK`, `WARNING`, `FAIL` or `UNKNOWN`. It never claims "safe".
- **Record:** every workflow, demo and API run produces a hash-chained evidence log.

### Purpose and scope
`tapemind-mvp` v0.1.0 is a prototype for the community to inspect, test and break. Gate 2 is complete only for the owner-accepted 4‑bit `amount <= cap` scope. Later gates are interactive sandbox demos. See the [roadmap](docs/ROADMAP.md).

<p align="center"><img src="preview/overview.jpg" alt="TapeMind OS overview" width="860"></p>

---

## 2. Features & Architecture

### Gates

| Gate | Status | What it does |
|---|---|---|
| **0–1** Read-only Verifier & Watcher | `PROTOTYPE` | `eth_call` verification, local TAP‑02 simulation, drift watcher, canonical JSON reports with SHA‑256 hashes |
| **2** Local Arena & 4‑bit spend cap | `COMPLETE_SCOPED` | NAND-only netlists, 256/256 exhaustive check, Pareto comparison on NAND count and logic depth |
| **3** Guardian & Human Console | `NOT_COMPLETE` (demo) | Fail-closed release gate, named human approval, independent Emergency Stop |
| **4** Shadow & Simulated Execution | `SANDBOX_ONLY` (demo) | Shadow replay, canary with simulated (SIM) funds and budget caps, live mode permanently disabled |
| **5** Learning & Improvement | `PROPOSAL_ONLY` (demo) | Evolver, RSI, Dream, Time‑Travel, Agent School, Teacher, Mirror, Queen: propose only, protected components refused |
| **Later** Local safe ecosystem | `LOCAL_SAFE_ONLY` | Advisory Agent DAO with human veto, SIM-only economy, evidence-based reputation |

### Pipeline

```
 human goal (ZH / EN / BN)
        │
        ▼
 Translator ─► Brain ─► Main ─► Architect ─► NAND Agent ─► Arena
                                                            │
        ┌───────────────────────────────────────────────────┘
        ▼
 Verifier ─► Watcher ─► Guardian ──(named human approval)──► ELIGIBLE_LIVE_ACTION_DISABLED
                           │                                     (live actions stay off)
                     Emergency Stop
                           │
                           ▼
              hash-chained evidence ─► learning proposals (never self-approved)
```

### Arena result (Gate 2, 4‑bit spend cap)

**LOCAL ONLY — NOT TAPED OUT**

| Candidate | NAND gates | Logic depth | Bytes | Exhaustive check | Result |
|---|---|---|---|---|---|
| `borrow-ripple` | 20 | 8 | 140 | 256/256 pass | **Pareto optimal** |
| `mux-chain` | 30 | 11 | 210 | 256/256 pass | dominated |

<p align="center"><img src="preview/arena.jpg" alt="Arena Pareto chart" width="860"></p>

### 73 role units

| Mode | Count | Notes |
|---|---|---|
| Deterministic | 42 | Pure local logic |
| LLM-assisted | 27 | Local deterministic templates, **no external language model** |
| Human-controlled | 4 | Emergency Stop, BEM Treasury, Banker, Tank: fail closed without a named human operator |

By priority: P0 8 · P1 13 · P2 33 · P3 19. By home gate: Gate 1 10 · Gate 2 12 · Gate 3 10 · Gate 4 10 · Gate 5 8 · Later 23.
Full catalog: [`docs/ROLE_CATALOG.md`](docs/ROLE_CATALOG.md) · matrix: [`docs/ROLE_MATRIX.md`](docs/ROLE_MATRIX.md).

### Local products (fixture sandbox)

| Product | What it produces |
|---|---|
| **RelayWatch** | Fixture relay lag and health; failover *proposals* only, automatic rotation disabled |
| **TapeTrust** | Explainable local unsigned evidence summary and score (never a safety verdict or audit) |
| **Self-Healing** | Sandbox-only failover or rollback proposals |

### Web workbench
White, CSP-clean workbench with WAI-ARIA tabs and live switching between 中文, English and বাংলা: Overview, All-Gates Demo, Gate 3/4/5 demos, OS Workflow, 73 Role Units with a sandbox runner, Arena, Qualify & Local Products, Circuit Verifier, Watcher, 20‑NAND Playground, Release Readiness, Limits & Sources.

<p align="center"><img src="preview/playground.jpg" alt="20-NAND spend-cap playground" width="860"></p>

---

## 3. Technology Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js ≥ 20 (ES modules), **zero npm dependencies** |
| Circuits | TAP‑02 NAND-only netlists (no latches, no refs, no state) |
| Verification | Exhaustive local evaluation, read-only `eth_call` |
| Evidence | SHA‑256 hash-chained logs and canonical JSON reports (`node:crypto`) |
| Web UI | Vanilla HTML, CSS and JavaScript; no inline scripts or styles |
| Server | `node:http` static server with read-only GET API |
| Hosting | Netlify static site + Netlify Function for `/api/os/*` |
| Tests | Node built-in test runner (TAP output) |

---

## 4. Requirements & Prerequisites

- Node.js **20 or newer** (tested on v20.20.2, v22.24.0 and v24.24.0 on Linux)
- Git
- No API keys, no wallet, no accounts, no `npm install`

---

## 5. Installation and Setup

```bash
git clone https://github.com/meftaa/tapemind-mvp.git
cd tapemind-mvp
npm start
```

Open http://127.0.0.1:5173. Local core tests use Node alone. The hosted community function uses @netlify/blobs. Use Node 22.12+ and npm ci for deployment.

---

## 6. Environment & Configuration Settings

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `5173` | Port for the local web server |

The local server listens on `127.0.0.1` only. `HOST` and `ALLOWED_HOSTS` cannot widen access. The server checks the request host, port and any supplied origin. Use [the local console instructions](docs/GATE3_REVIEW.md) to enroll under your own OS login. The browser runs isolated simulations.

---

## 7. Run and Build Commands

| Command | What it does |
|---|---|
| `npm start` | Start the web workbench and read-only API |
| `npm test` | Run the full test suite |
| `npm run arena` | Run the Gate 2 Arena on the built-in candidates |
| `npm run arena:check` | Re-check the Arena report SHA‑256 from the supplied files |
| `npm run os:demo` | Run the TapeMind OS demo in the terminal |
| `npm run os:run` | Run the end-to-end workflow for the spend-cap goal |
| `npm run os:roles` | List the 73 role units |
| `npm run os:manifests:check` | Check that all 73 role manifests are in sync |
| `npm run os:matrix:check` | Check that the role matrix is up to date |
| `npm run sample-report` | Write sample verifier reports |

---

## 8. Live Deployment URL

**https://tapemind-demo.netlify.app**

Read-only API (GET only; any other method returns HTTP 405):

| Endpoint | Returns |
|---|---|
| `/api/os/overview` | Counts, gate status, verification runs, open items |
| `/api/os/roles` | All 73 role units |
| `/api/os/role?key=<role>[&human=<name>]` | One role run in a fresh sandbox |
| `/api/os/workflow` | End-to-end OS workflow trace |
| `/api/os/arena` | Gate 2 Arena report |
| `/api/os/qualify` | Sandbox-first qualification |
| `/api/os/products` | RelayWatch, TapeTrust, Self-Healing |
| `/api/os/gate-demo` | All-Gates demo |
| `/api/os/gate3-demo` · `gate4-demo` · `gate5-demo` | Gate demos |
| `/api/os/eval-spend-cap?amount=&cap=` | 20‑NAND spend-cap evaluation with domain guard |

Deployment config lives in [`netlify.toml`](netlify.toml) and [`netlify/functions/os-api.mjs`](netlify/functions/os-api.mjs). Every request runs in a fresh in-memory sandbox.

---

## 9. Testing Instructions

```bash
npm test
npm run arena:check
npm run os:manifests:check
npm run os:matrix:check
```

| Environment | Result |
|---|---|
| Debian GNU/Linux 13.7 x86_64, kernel 6.18.64 | 1118 / 1118 passed on each of Node v20.20.2 (npm 10.8.2), v22.24.0 (npm 10.9.9) and v24.24.0 (npm 11.21.3) |
| Windows PowerShell 5.1 | Pre-mainnet ZIP, 1037/1037 and follow-up checks passed (owner-reported, not run here). Exact Node/npm versions and the new adapter check remain open. |
| `arena:check`, `os:manifests:check`, `os:matrix:check` | All passed |
| `wallet:config:testnet` / `wallet:config` | 0 / 3 expected. Production stays disabled. |

The full `npm test` command also runs the offline Netlify adapter check. To run only that check, use `node scripts/netlify-check.mjs`. It stages a temporary copy of the function and its runtime files, then checks nine routes and GET/HEAD handling. No deployment or Netlify account is required.

See [test output](TEST_OUTPUT.txt). The 997-test base is commit `d687a39`. The [CI workflow](.github/workflows/ci.yml) runs on pushes to main and pull requests. The checks above were run locally.

## 10. Safety Boundary & Security

These restrictions cover the OS runtime and production. The separate manual TMTEST wallet flow is described in [the testnet record](docs/WALLET_TESTNET.md).

| Capability | Today | Future, per the roadmap |
|---|---|---|
| Live blockchain writes, transactions and payments | `DISABLED_BY_DESIGN` | Gate 4 restricted executor, **only after a security review**, with spending limits enforced on-chain or by the wallet |
| Live wallet, key management, real-funds custody | `DISABLED_BY_DESIGN` | Gate 4 executor's own least-privilege key, never passing through the verifier or watcher |
| Hardware / on-chain tape-out | `DISABLED_BY_DESIGN` | Manual only, behind the Guardian and a named human. **Automatic tape-out is not planned** |
| External language model | `NOT_BUILT` | May draft specs for human review; **never** marks anything verified or approves a change |

- The best possible Guardian outcome is `ELIGIBLE_LIVE_ACTION_DISABLED`.
- The Emergency Stop cannot be invoked or overridden by any AI role and grants no withdrawal authority.
- RSI refuses protected components: guardian, verifier, emergency-stop and `kernel/*`.
- TapeMind **never** asks for a seed phrase, private key or password. The Support role refuses them and escalates.
- The server accepts GET/HEAD only, sends a strict Content-Security-Policy and checks the Host header.

---

## 11. Open Unresolved Items

Surfaced honestly rather than hidden:

1. **Factory implementation mismatch:** the deployed factory implementation differs from the pinned TAP‑10 listing. See the [upgrade evidence](docs/FACTORY_FOLLOWUP.md). Source and pin review remain open.
2. **Live report #3151:** the implementation-mismatch warning and the factory-not-sealed (upgradeable) warning both remain active.
3. **Date / clock discrepancy:** research snapshot date (2026‑12‑08) versus unverified container build clock (2026‑12‑16 to 2026‑12‑17).

---

## 12. Project Layout & Documentation

```
bin/          CLI entry points
src/core/     TAP-02 codec, spec, verifier, watcher, reports
src/candidate/ local NAND candidate generator
src/arena/    Gate 2 Arena
src/os/       TapeMind OS kernel, 73 role units, web API
src/web/      web workbench (ZH / EN / BN)
examples/     specs, candidates, Arena reports
test/         test suite
docs/         architecture, roadmap, role catalog, traceability
netlify/      Netlify Function for the read-only API
preview/      README images
```

| Document | Topic |
|---|---|
| [`docs/TECHNICAL_README.md`](docs/TECHNICAL_README.md) | Full technical README: verdicts, spec format, limits, live circuits |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Architecture |
| [`docs/OS_RUNTIME.md`](docs/OS_RUNTIME.md) | TapeMind OS runtime |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Gated roadmap |
| [`docs/ROLE_GATE_MAP.md`](docs/ROLE_GATE_MAP.md) | Role, gate and dependency map |
| [`docs/TRACEABILITY.md`](docs/TRACEABILITY.md) | Requirement traceability |
| [`docs/DEFECT_LEDGER.md`](docs/DEFECT_LEDGER.md) | Defect ledger |

---

## Contributing

This is a prototype, and it is shared early on purpose. **Break it. Question it. Help build it.**
Open an [issue](https://github.com/meftaa/tapemind-mvp/issues) for bugs, wrong claims or ideas.

## License

Released under the [MIT License](LICENSE). Copyright © 2026 MEFTA (meftaa).

---

<p align="center"><b>TapeMind. Proof before trust.</b><br><sub>Independent community prototype · not affiliated with TapeOut</sub></p>

## Circuit Studio · 23 December 2026

[Studio guide](docs/STUDIO.md) covers the Netlify entry point, 4-bit simulations, local exports and public balance lookup. Wallet connection remains paused on the demo.

[Studio workflows](docs/STUDIO.md) adds local circuit tools, bounded live indexing and a free community board. Independent review remains outstanding.
