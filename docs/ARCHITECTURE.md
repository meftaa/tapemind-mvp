# TapeMind architecture (MVP)

**Local Gate 3–4 review · 23 December 2026.** [Review instructions and limits](GUARDIAN_CHECKS.md). Public BSC reads, a local review record, and a three-way shadow comparison. 1156 / 1156 tests passing on Node 24.24.0. The earlier release counts below are historical.

**23 December 2026 · Local review.** [Public circuit checks](../docs/PUBLIC_CHECKS.md) add address lookup, header confirmation, BSC gas estimates, G1 polling and local RSI proposals. 1146 / 1146 tests passing on Node 24.24.0, npm 11.21.3 and Debian 13.7 x86_64. Guardian blocks the #3151 reference. Earlier results below are historical.

## Review boundaries

The standalone [receipt checker](../tools/receipt/README.md) runs outside the browser. Its offline replay accepts partial public evidence without granting any authority. In this source revision the demo hostname and Netlify deploy aliases skip wallet discovery and action registration on both wallet pages. The [hold](review/metamask/UPDATE.md) is a UI precaution. It cannot revoke extension permissions or change previously served code. The [limits design](LIMITS_DESIGN.md) is a proposal outside the executor.

## Netlify runtime

The read-only [function](../netlify/functions/os-api.mjs) resolves the OS web API by URL at request time. This keeps each module's relative paths intact. Bundling the registry into the adapter had moved its manifest lookup to the function directory. Keep the source tree, examples, fixtures and role matrix in the [included files](../netlify.toml). The [adapter check](../scripts/netlify-check.mjs) imports the adapter in isolation before copying those runtime files into position. The hosted demos are simulations. They cannot use an enrolled console.

This project is the first, read-only part of **TapeMind OS** (the project name is TapeMind; "TapeBrain" in earlier drafts was a naming mistake). TapeMind OS is a long-term vision, not a built product. The diagram below shows the intended lifecycle and marks what exists here.

## Where this code sits in the TapeMind OS lifecycle

```
 Human goal + hard limits                                  human
        ▼
 Translator / policy intake                                PLANNED (LLM may draft; human reviews)
        ▼
 Planner / orchestrator (Main, Brain)                      PLANNED: distinct role units, sandbox-only
        ▼
 Architect + NAND compiler                                 PARTIAL: src/candidate/, one policy only,
        │                                                  LOCAL ONLY — NOT TAPED OUT
        ▼
 Sandbox / Arena                                           PARTIAL: src/arena/ limited local prototype,
        │                                                  one policy, 256/256, advisory only,
        │                                                  LOCAL ONLY — NOT TAPED OUT
        ▼
 Independent Verifier                                      PROTOTYPE: src/core/verify.js (read-only)
        ▼
 Guardian / release gate                                   PLANNED (readiness.js is advisory only)
        ▼
 Accountable human approval                                human
        ▼
 Chain adapter (tape-out / writes)                         read-only half only (rpc.js, adapter.js);
        │                                                  no write path, by design
        ▼
 Restricted executor + wallet/contract-enforced limits     PLANNED, later gate; not in scope
        ▼
 Watcher + audit/result recorder                           PROTOTYPE: src/core/watcher.js (read-only);
        │                                                  local reports only, no evidence store
        ▼
 Evolver / RSI proposes a candidate                        CONCEPT; proposals only, never
        └──► re-enters Sandbox → Verifier → Guardian       self-approved or self-deployed

 Emergency pause / revocation                              human control, independent of all of the above
```

The loop is deliberately **not** "AI observes its own outcome, rewrites the live policy and deploys itself". Every proposed successor is a new untrusted candidate. AI may propose; deterministic checks verify; humans set the limits and keep the emergency stop. There is no language model anywhere in this codebase: every verdict below is computed by deterministic code. The full role-by-role status is in `docs/ROLE_CATALOG.md`, the gate order in `docs/ROADMAP.md`, and where each of the 73 roles sits on the gates in `docs/ROLE_GATE_MAP.md`. Each box in the diagram is one or more distinct catalog roles, not a merger of them.

The statuses in that diagram describe the baseline read-only tool. **Separately, the TapeMind OS local sandbox runtime (`src/os/`) now implements every box as sandbox units** (see `docs/OS_RUNTIME.md`, `docs/ROLE_MATRIX.md` and `docs/TRACEABILITY.md`):

```
 Human goal + hard limits          human console (enrolled OS login, named operator, scoped expiring approvals)
 Translator / Language             roles 12, 13: bounded English and Bangla grammar; asks when unsure
 Brain / Main / Super              roles 14 to 16: plan, run allow-listed roles, find conflicts; decide nothing
 Architect + NAND                  roles 5, 4: up to 100 bounded variants after a human policy approval; NAND-only
 Sandbox / Arena                   role 6 + src/os/circuit/sandbox-arena.js: exhaustive, fail closed
 Independent Verifier              role 1: exhaustive local check, counterexamples
 Guardian                          role 3: fail closed; best outcome ELIGIBLE_LIVE_ACTION_DISABLED
 Human approval                    human console, release and promotion scopes
 Chain adapter / Executor          roles 44, 45: simulated chain and SIM ledger; send, sign, tape-out DISABLED
 Watcher + Audit Trail             roles 2, 7: fixtures; hash-chained evidence; local export only
 Evolver / RSI                     roles 34, 35: proposals from failed-closed candidates; never self-approved
 Emergency Stop (role 8)           human only; persists in the state folder; no AI role can reach it
```

Each role runs in its own process through `bin/tapemind-role.js`, with only the roles on its invoke allow-list loaded. A role can hold no `live.*` or `human.*` capability; a live request returns `DISABLED` and is logged as evidence. The runtime touches no network, wallet, key, signing, transaction, tape-out, deployment or publication path.

What the implemented parts have shown, precisely: one live read-only check of BNB Smart Chain circuit #3151 against POPCOUNT8 at block 139689068 (256/256, local simulation agreeing), with two unresolved warnings (factory implementation differs from the pinned TAP list; factory not sealed); and one local 20-NAND `amount <= cap` candidate checked on all 256 inputs locally, not taped out, valid only for values 0–15 that the caller has range-checked. A limited local Arena compares such candidates on 256/256 inputs and local structural metrics, advisory only. None of these says anything about the TapeOut protocol as a whole, a wallet or TapeMind OS.

## Data flow (Verifier)

```
 user input (network, RPC URL, processor, circuit ID, spec JSON)
        │  validated and bounded: hex.js / spec.js
        ▼
 session.js ── createRpcClient (rpc.js) ── fetch ──► one JSON-RPC endpoint (or the mock node)
        │                 ▲ allow-list of 6 read methods, gap, batches, timeout, budget, stop on 429
        ▼
 adapter.js  (only documented read-only TapeOut calls, strict ABI decoding: abi.js, keccak.js)
        │
        ▼
 verify.js
   1. eth_chainId == network table?            no → RPC ERROR
   2. pin latest block, check its age          stale → UNKNOWN
   3. factory.isCPU(processor)                 no → UNSUPPORTED
   4. factory impl slot, isSealed, beacon impl, processor code hash
                                               unreadable → UNKNOWN; differs → warning
   5. circuitInfo, name, ownerOf, netlist      netlist hashed (SHA-256)
   6. tap02.js: decode, well-formedness, REF closure (fetched at the same block)
   7. stateful → UNSUPPORTED; dimension mismatch → MISMATCH; too wide → UNSUPPORTED or sample
   8. eval(id, packed x) for every x (batched eth_call at the pinned block)
        compare with compileSpec(spec)(x)      → counterexamples
        compare with local TAP-02 simulation   → differential cross-check
   9. verdict (fail closed), mock → MOCK DATA
        ▼
 report.js  (canonical JSON + SHA-256, text rendering, reproduce command)
        ▼
 watcher.js (periodic read-only re-reads vs report baseline) → readiness.js (advisory)
```

Every value in the verdict is computed by deterministic code. No language model is involved in any PASS/FAIL decision.

## Trust boundaries

| Boundary | What crosses it | How it is handled |
|---|---|---|
| User → tool | addresses, IDs, spec JSON, netlist hex, RPC URL | Strict parsing with size and depth limits (`hex.js`, `spec.js`). Specs cannot contain code: expressions are parsed by a small grammar, never evaluated as JavaScript. Names such as `__proto__` are rejected. RPC URLs must be https (http only for localhost). |
| Tool → RPC endpoint | read-only JSON-RPC calls | Method allow-list enforced before any traffic. No signing methods, no `eth_sendRawTransaction`, no wallet connection. One endpoint per run, never rotated. |
| RPC endpoint → tool | chain ID, blocks, call results | Treated as untrusted: every response is checked for JSON-RPC shape, IDs, hex format, ABI offsets, lengths and zero padding; malformed data is an error, never a value. Chain ID and block age are checked first. The netlist-vs-eval cross-check catches a node or contract whose two views disagree. A node that lies consistently cannot be detected; the report records which endpoint was used. |
| Browser → local server | Host, port and Origin | `npm start` binds only to `127.0.0.1`. It accepts `127.0.0.1` or `localhost` on the listening port (421 otherwise) and checks any supplied Origin against that HTTP origin (403 otherwise). The static UI and read-only OS sandbox API accept GET and HEAD. Wallet prompts remain in the browser. |
| On-chain strings → UI | processor `name()`, revert reasons | Rendered with `textContent` only. The local server sends a strict CSP (`script-src 'self'`, no inline script). Names are labelled "unverified label". |
| Tool → user | verdict, report | Fail-closed status logic; mock and local results are bannered and can never show VERIFIED; the disclaimer is in the UI and every report; words like "safe", "secure" and "guaranteed" are never used as a conclusion (tested). |
| Tool → anywhere else | nothing | No backend, no telemetry, no publishing. Reports are local downloads. |

## Pinned configuration

`src/core/networks.js` holds chain IDs, the official default RPC endpoints, and the TapeOut factory, beacon, implementation addresses and proxy code hash for each chain, each with its source (TAP-02, TAP-10). Addresses are compiled into the client rather than fetched, the rule TAP-10 sets for its own clients. Changing them means editing one file, and the verifier warns whenever what it reads on-chain differs from this table.

## Why the mock node sits at the JSON-RPC layer

Mock mode swaps only `fetch`. The RPC client, ABI encoder/decoder, adapter, TAP-02 decoder, verifier and report all run unchanged, so the tests and the demo exercise the same code that live mode runs. The mock uses chain ID 31337 and addresses that cannot collide with the live tables, and the verifier turns any mock verdict into MOCK DATA.

## Local candidate generator (separate from the live path)

`src/candidate/` is a local-only prototype that compiles one policy (4-bit `amount <= cap`, pins 0-3 amount and 4-7 cap, LSB first, one output `allow`) into a NAND-only TAP-02 netlist and checks it.

```
 spec JSON (examples/specs/spend-cap.json)
        │  normalizeSpec (spec.js) → assertPolicySpec (policy.js): anything else is UNSUPPORTED
        ▼
 compiler.js   NandBuilder (constant folding, NOT-NOT removal, sharing) → dead-gate pruning
               constructions: borrow-ripple, mux-chain → NAND records (7 bytes each), output gate last
        ▼
 check.js      for each of 256 (amount, cap) pairs:
                 reference  = policy.js referenceAllow (plain integers; imports nothing but hex.js)
                 witnesses  = tap02.js load+beat on the emitted bytes (required)
                              compiler IR model, declared spec evaluator (when supplied)
                 every witness must equal the reference; strict output padding
               decideStatus(): pass only with 256/256, no mismatch, no error, NAND-only, hashes recompute
        ▼
 artifact.js   tapemind-local-candidate/1: spec + hash, netlist + hash, pin map, gate count,
               compiler version, candidates, coverage, lifecycle, guardian hand-off; no timestamp
```

Separation rules, enforced by tests:

- `verify.js`, `watcher.js`, `report.js`, the RPC client, the adapter and the mock node do not import `src/candidate/`. The CLI loads it only inside the `candidate` command (dynamic import), and the UI only when its "Local candidate" button is pressed.
- `src/candidate/` imports no RPC, adapter, session, network or mock module and no `node:` module, and makes no network call.
- The artifact has its own format, `onChain: false`, `tapedOut: false`, `liveVerification: null`, and no chain, block, processor or circuit fields. Its pass label is always `VERIFIED LOCALLY AGAINST SPEC — NOT ON-CHAIN`, never the live `VERIFIED AGAINST SPEC`.
- `readiness.js` treats a candidate artifact as "nothing live verified", and `watch --baseline` refuses it.

## Local Arena (limited prototype, separate from the live path)

`src/arena/arena.js` compares two or more candidates for one explicitly supplied spec. **LOCAL ONLY — NOT TAPED OUT. Advisory only.**

```
 spec JSON (explicit; --spec is required)
        │  normalizeSpec → assertPolicySpec (only 4-bit amount <= cap) → spec hash
        ▼
 for each candidate file (tapemind-arena-candidate/1 or tapemind-local-candidate/1):
        │  parse; refuse any other format (live/mock reports included)
        │  recompute candidate/artifact hash; artifact → its own full recheckArtifact()
        │  declared spec hash must equal the Arena spec hash
        │  check.js checkCandidate(netlist, Arena spec, declared hashes): 256 pairs,
        │     reference + TAP-02 simulator + declared spec evaluator
        │  arenaAccepts(): passed, 256/256 exactly, no mismatch/error, 3 witnesses, spec bound
        │  only if accepted: depth.js re-decodes the bytes (tap02 load) →
        │     NAND count + NAND logic depth (gate levels); declared depth ignored;
        │     bytes = 7 × NAND, shown for reference, never compared
        ▼
 compare only if every candidate (>= 2) was accepted, by Pareto dominance on
 (NAND count, logic depth); no weighted score:
        one candidate dominates all others → DOMINATES_ALL_OTHERS (advisory only)
        equal points, nothing better        → TIE (no winner)
        different points on the front       → TRADE_OFF_NO_OVERALL_WINNER (human decision)
        ▼
 tapemind-arena-report/2 (Arena 0.2.0, tapemind-arena-comparison/2): selected null, promoted false, onChain false, tapedOut false,
 networkAccess "none"; sorted by id, no timestamps, no paths; reportSha256
```

Re-check of a saved report (`src/arena/recheck.js`, `tapemind arena --check`), offline and CLI only:

```
 saved tapemind-arena-report/2 (untrusted)      spec file + candidate files (supplied explicitly)
        │  parse, shape check; an older /1 report      │
        │  is refused (regenerate it), never current     │
        │  recompute reportSha256 (self-hash)            ▼
        │                                         runArena() from scratch
        ▼                                                │
 canonical JSON (sorted keys, no whitespace) ── must equal ── canonical JSON of the new report
        │
 0 reproduced + complete │ 3 reproduced, but records a failed-closed Arena │ 2 anything else
```

The saved report's own spec, candidates and results are never used as inputs. This is a consistency and reproducibility check against the supplied files, not authentication or proof of input provenance: a report and inputs replaced together, consistently, still pass. `recheck.js` imports only `src/core/hex.js` and `src/arena/arena.js`.

NAND logic depth (`src/arena/depth.js`, imports only `src/core/tap02.js`): primary inputs and the constant signals have depth 0, each NAND has depth 1 + the larger depth of its two inputs, and the circuit depth is the largest depth of any output. It is a local structural count, not latency, timing, gas, tape-out cost or financial savings.

Separation rules, enforced by tests: the Arena imports only `src/core/hex.js`, `src/core/spec.js`, `src/candidate/*` and `src/arena/depth.js`; no RPC, adapter, session, network, mock-node, verifier or watcher module and no `node:` module. No core or candidate module imports the Arena, and the CLI loads it only inside the `arena` command. A test replaces `fetch` and `WebSocket` with throwing stubs during a run and counts zero calls. The Arena does not change the Verifier, the candidate check or any existing label.

## Release gate vs emergency stop

TapeMind only advises. The readiness checklist is advisory and enforces nothing. A future Guardian should be a deterministic, blocking policy that automation cannot bypass, bound to exact spec, netlist and implementation hashes, while accountable humans keep the ability to pause agents and revoke permissions at any time, independently of the Guardian. The Verifier and the Guardian stay separate: the Verifier establishes a bounded fact; the Guardian enforces release policy using that fact and other checks. See `docs/ROADMAP.md`.

## Wallet connection and BEM recipient preflight (separate feature)

`src/wallet/` and the page `src/web/wallet.html` are separate from everything above. Nothing in `src/core/` (verifier, watcher), `src/candidate/`, `src/arena/` or `src/os/` imports them, and they import only `src/core/keccak.js`, `src/core/hex.js` and the read-only client `src/core/rpc.js` (both directions are checked by `test/wallet/separation.test.js`).

```
 user chooses a wallet (EIP-6963 / window.bitkeep.ethereum / window.ethereum, self-reported names)
        ▼
 connect: eth_requestAccounts, eth_chainId            permission request; nothing on page load
        ▼
 read-only wallet reader                              chain, block, code, call, gas estimate only
        ▼
 recipient verification (owner-configured source)     registry or signed allowlist; fail closed;
        │                                             bound to chain ID + exact address; no cache
        ▼
 transfer preflight                                   config reviewed + enabled; verify again now;
        │                                             exact amount; fee estimate; single-use, 120 s
        ▼
 confirmation screen → trusted user click             synthetic/agent/background attempts refused
        ▼
 verify again → ONE eth_sendTransaction               the WALLET shows, signs and submits; no retry
```

Trust boundary: the wallet extension holds every key and makes every signature. Names and rdns values come from the extension and are not proven. RPC readers and allowlist hosts are transport only: a registry answer counts only if every configured reader agrees and the registry code hash matches; an allowlist counts only if the owner's Ed25519 signature verifies and it is bound to the chain, token, issuer, sequence and validity window. The production BEM fields remain unset. The separate TMTEST testnet flow requires a fresh chain 97 read, the exact reviewed connection and unchanged signed list at final confirmation. See [control checks](SECURITY_REVIEW.md). Mainnet (production) transfers are disabled in code; a separate testnet configuration refuses chain IDs 1, 56 and 196 and any value shared with production, and its review digest covers the mode. Testnet mode accepts only chain 97 (BSC Testnet, `ACCEPTED_TEST_NETWORKS`) and only an owner-deployed test token that is not BEM (`token.kind: 'owner-test-token-not-bem'`; symbols containing "BEM" and the known BEM contracts are refused). An owner-signed allowlist proves only that the owner listed an exact address for an exact chain and token; the owner's key and signing stay on the owner's machine. See `docs/WALLET.md` and `docs/WALLET_TESTNET.md`.

See [`WALLET.md`](WALLET.md) and [`WALLET_TESTNET.md`](WALLET_TESTNET.md). Historical status on 2026-12-20 (owner-reported, not run here) — TMTEST (test token, NOT BEM) deployed and verified on BSC Testnet; owner-signed allowlist hosted and VALID; QA Phase 1 and Phase 2 passed in MetaMask (one 1-base-unit transfer, tx `0x0beca8814909c63b5c832666221442158527fc44a53a69ef86514ec7f79cdf3f`); testnet transfers enabled and owner-reviewed; mainnet transfers disabled in code.

## Circuit Studio · 23 December 2026

[Studio guide](STUDIO.md) covers the Netlify entry point, 4-bit simulations, local exports and public balance lookup. Wallet connection remains paused on the demo.

[Studio workflows](STUDIO.md) adds local circuit tools, bounded live indexing and a free community board. Independent review remains outstanding.

## 23 December 2026 · Local evidence update

[Live inspection scope and limits](LIVE_REVIEW.md). Two BSC observations matched #3151. The factory pin mismatch and unsealed status still block the local reference. No external release.
