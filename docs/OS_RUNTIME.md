# TapeMind OS local runtime: how to build, run and test

Everything here runs offline on your own machine. There is no network, RPC, wallet, key, signing, transaction, tape-out, deployment or publication code path. Every live action is modelled, refused with `LIVE_ACTION_DISABLED` and recorded as `live_action_blocked` evidence.

Requires Node.js 20 or newer. No dependencies to install.

## Local workbench setup

Install Node.js 20 or newer and Git. In a terminal, run the following commands.

```sh
git clone https://github.com/meftaa/tapemind-mvp.git
cd tapemind-mvp
npm start
```

Open http://127.0.0.1:5173/src/web/index.html in your browser on the same machine.
Choose Developer mode to find the sandbox tools. Keep the server on loopback.
Run examples use simulated data. Wallet signing, payments and live releases stay disabled.
Stop the server with Ctrl+C.

## Test

```
npm test                    # whole suite: baseline tests, test/os, test/roles
npm run test:os             # OS kernel, catalog, circuit, workflow, products, ecosystem, CLI
npm run test:roles          # one test file per role unit (73 files)
npm run arena:check         # baseline Gate 2 Arena report re-check
npm run os:manifests:check  # the 73 manifests match the catalog
npm run os:matrix:check     # docs/ROLE_MATRIX.md and role-matrix.json are current
```

## Run

```
npm run os:roles                                   # list the 73 role units
node bin/tapemind.js os run --goal "Allow a payment only when the amount is at most the cap"
node bin/tapemind.js os qualify --decisions 1000   # Sandbox First qualification (simulation)
node bin/tapemind.js os relays                     # RelayWatch on the offline fixture
node bin/tapemind.js os audit-verify evidence.json # re-check an exported evidence bundle
node bin/tapemind-role.js guardian --example       # run ONE role unit in its own process
```

Without `--operator`, the workflow waits at the first human gate. Before approving, follow [Gate 3 setup and the stop drill](GATE3_REVIEW.md). Use `os enroll` once and the same private external `--state DIR` for every command. The console requires the enrolled OS login and exact operator name at approval and use. Resume and restore also require enrollment. The best possible result is `ELIGIBLE_LIVE_ACTION_DISABLED`.

Approval tags and their register last for one console only. Stop state, revocations, vetoes and enrollment persist locally. Preserve existing restrictions during migration. Keep the state folder out of the repository and all packages. Web and CLI demos use isolated simulated controls. See [Gate 3 review](GATE3_REVIEW.md) for the Windows ACL requirement, local trust assumptions and remaining live blockers.

## Layout

| Path | What it is |
|---|---|
| `src/os/kernel/` | permissions, evidence log, simulated clock, human console, budget caps, simulated ledger, proposer, runtime |
| `src/os/circuit/` | bounded policy format, compiler, NAND optimiser, sandbox Arena, mutation and crossover, version store, local verification |
| `src/os/roles/NN-key/` | the 73 role units, each with `index.js` and `manifest.json` |
| `src/os/workflow/` | end-to-end pipeline and the 1,000-decision qualification |
| `src/os/products/` | TapeAudit, RelayWatch, TapeTrust, audit export, self-healing |
| `src/os/ecosystem/` | Agent DAO, Agent Economy, reputation |
| `src/os/fixtures/` | offline fixtures (relays, chain, oracle, news and others) |
| `bin/tapemind-role.js` | worker boundary: one role in one process |
| `scripts/gen-os-manifests.js`, `scripts/gen-role-matrix.js` | generators with `--check` modes |

The baseline Verifier, Watcher, candidate generator, Arena and web UI (`src/core`, `src/candidate`, `src/arena`, `src/web`) are unchanged; `bin/tapemind.js` only gained the `os` subcommand.

## Determinism

The OS uses a simulated clock that starts at 2026-01-01T00:00:00Z and only moves forward, seeded randomness and canonical JSON hashing. Two runs with the same inputs give the same output, except approval tags (random console key) and anything hashed over them (test OS-W9).
