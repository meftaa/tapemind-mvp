# TapeMind MVP build notes

**Local Gate 3–4 review · 23 December 2026.** [Review instructions and limits](docs/GUARDIAN_CHECKS.md). Public BSC reads, a local review record, and a three-way shadow comparison. 1156 / 1156 tests passing on Node 24.24.0. The earlier release counts below are historical.

**23 December 2026 · Local review.** [Public circuit checks](docs/PUBLIC_CHECKS.md) add address lookup, header confirmation, BSC gas estimates, G1 polling and local RSI proposals. 1146 / 1146 tests passing on Node 24.24.0, npm 11.21.3 and Debian 13.7 x86_64. Guardian blocks the #3151 reference. Earlier results below are historical.

## Wallet and evidence review · 22 December 2026, Dhaka

Based on `0bd5102`. Added the standalone receipt checker to the offline suite, two endpoint checks and four demo hold checks. The full run includes all 77 receipt tests. See [current output](TEST_OUTPUT.txt). No wallet config, token, production switch, signed list or Netlify deployment was changed in this review. The demo hold applies when the new UI is served. [Review details](MAINNET_READINESS.md).

## Earlier releases

## Netlify follow-up · 22 December 2026, Dhaka

The pre-mainnet archive (SHA-256 `0c89f7d801ed22b5c5319efc14d71753734059221e76b36bca1cbafa4f37ac8f`) contained a static import in the function. Bundling that version with esbuild 0.25.12 reproduced the missing role manifest error. The corrected adapter loads the OS from its shipped module URL. Deployment `6b2977b541ad978b68ce72f5` passed 19 public checks, including Gate 3. Its 262 runtime files are a subset of this repository. Preserve the deployed file selection when updating the site. Do not publish the entire development checkout or the surrounding release archives.

The corrected function SHA-256 is `5f67906d069be6aa9ecb0149fd72dd83428097d41e4c7d27b37602bc8a46ec17`. The offline adapter check now runs within the standard CI test command. It does not require esbuild. Windows pre-mainnet checks passed (owner-reported, not run here). The build and tool versions are outstanding. The original package notes below are historical.

## Pre-mainnet integration · 22 December 2026, Dhaka

Source `d687a394a35bf0961554b9829db779bbb59c0f6e` from the bundled repository. The source export matched all 409 tracked files. The original manifest verified 421 hashes. No npm packages were added. Merge review retained the Guardian and server changes in the same architecture document. Browser and CLI demos have separate simulated state. The dashboard, README and roadmap now agree.

| Linux x86_64, Debian 13.7, kernel 6.18.64 | npm | npm test | Arena / manifests / matrix | Testnet / production |
|---|---|---|---|---|
| Node v20.20.2 | 10.8.2 | 1037 pass, 0 fail, 0 skipped | 0 / 0 / 0 | 0 / 3 |
| Node v22.24.0 | 10.9.9 | 1037 pass, 0 fail, 0 skipped | 0 / 0 / 0 | 0 / 3 |
| Node v24.24.0 | 11.21.3 | 1037 pass, 0 fail, 0 skipped | 0 / 0 / 0 | 0 / 3 |

[TEST_OUTPUT.txt](TEST_OUTPUT.txt) contains integrated logs. Archive checks are reported in the release report. Exit 3 on production is required. The validated testnet config digest remains `0xb31ba28df8b96967932c3c9c16bd80889cef8a134f63a596803ad494520e45a4`. Sequence 1 returned VALID and sequence 2 returned UNCERTAIN with the build clock. A simulated time of 2026-12-26 09:00 UTC returned VALID for sequence 2. The owner helper was rehearsed in disposable worktrees with simulated time. The active repo document stayed on sequence 1.

The local workbench and both wallet pages returned HTTP 200 in headless Chromium 158.0.8127.0 without wallet extensions. All three local pages were checked in Chinese, English and Bangla, including the English wallet mode badges. No external calls or page exceptions were observed. The overview returned 73 roles and three API evaluations were exercised. This check did not exercise MetaMask, Bitget or the hosted site. Owner Windows and wallet runs remain pending. The original MetaMask QA is owner-reported, not run here.

The [release checklist](MAINNET_READINESS.md) distinguishes passed controls from failed and outstanding prerequisites. The package records no production authorization. Patches were prepared in an isolated local checkout. No remote changes were made.

---

## Historical record through 21 December 2026

Earlier status and test counts below apply to their original builds. Current decisions and outstanding items are in the release section above.

## Starting state (2026-12-16)

- The project folder held only the uploaded product deep-dive (`TapeMind_OS_Deep_Dive_EN.txt`). There was no existing TapeMind code, package manager setup, framework or tests to preserve.
- Tooling available in the build environment: Node 22, npm, Python 3, git. No UI framework was present, so the MVP uses plain ES modules with no runtime dependencies.
- Network: the build sandbox blocks outbound connections to blockchain RPC hosts (`rpc.xlayer.tech`, `xlayerrpc.okx.com` and others return HTTP 403 from the sandbox proxy). GitHub raw content and documentation sites were reachable. **No live chain read was possible from the build environment.** Live mode is implemented and must be exercised from a machine with normal internet access.

## Plan

1. Read primary sources: TapeOut TAPs (TAP-02 netlist format and evaluation semantics, TAP-10 deployments), TapeKit SPEC, chain RPC docs; read community projects (TruthTable, Gatewright, Bastion Warden, TapeGate Agent, ANNEAL, Fusebox) only as prior art.
2. Core, framework-free and testable without a browser:
   - `tap02.js`: TAP-02 decoder, well-formedness check, one-beat evaluator, bit packing, tested against the official TAP-02 vectors (SHA-256 pinned).
   - `spec.js`: a small declared-spec format (builtin, boolean expressions, explicit table, unsigned comparator) with a reference evaluator and a spec hash.
   - `rpc.js` + `abi.js` + `adapter.js`: read-only JSON-RPC client (timeouts, minimum gap, conservative batching, stop on rate limit, no endpoint rotation) and a TapeOut adapter restricted to documented read-only functions, selectors checked against keccak256 in tests.
   - `verify.js`: exhaustive on-chain `eval` sweep at a pinned block, compared with the spec and with a local TAP-02 simulation of the fetched netlist; fail-closed status logic.
   - `report.js`: reproducible JSON + text report with spec/netlist/report hashes.
   - `watcher.js`: read-only polling with backoff, stop-on-rate-limit, implementation/netlist drift detection.
   - `readiness.js`: advisory release checklist.
   - `mocknode.js`: a fake JSON-RPC node built from fixtures, so mock mode exercises the same RPC/ABI path as live mode and is always labelled MOCK DATA.
3. Static web UI (no build step) + CLI + tiny local static server.
4. Tests with `node --test`.
5. README, architecture note, roadmap, sample report, example specs.

## Decisions

- Default network is BNB Smart Chain (56), because TAP-02 states its encoding and read-only functions were confirmed against BNB Smart Chain mainnet. X Layer (196) is supported with addresses from TAP-10 Deployments, marked as "TAP-02 not compared on this chain".
- Stateful circuits (nState > 0) are reported UNSUPPORTED for spec verification in this MVP, even though `step()` is documented in TAP-02, because a sequential spec format is not built yet.
- A VERIFIED verdict requires: right chain, readable implementation state, registered processor, exhaustive on-chain sweep matching the spec, and the local TAP-02 simulation of the fetched netlist agreeing with every on-chain output. Anything less is MISMATCH, PARTIAL/SAMPLED, UNKNOWN, UNSUPPORTED or RPC ERROR.
- No signing, no transactions, no wallet connection, no backend.

## Outcome (2026-12-16)

- Built as planned. 116 tests pass (`npm test`).
- Live RPC still unreachable from the build sandbox, so no live circuit was verified; the README gives the exact commands for BNB Smart Chain #3151 (POPCOUNT8), #4707 (NAND2 guess) and X Layer #1 (XOR2 community claim).
- Changes made while testing: the netlist decoder now reads field by field like `reference.py`, so truncation errors report the same byte offset; spec names such as `__proto__` are reserved; the RPC client no longer waits before its first request; the live call budget is 4,500 so a 12-input sweep fits.
- No headless browser was available, and installing one was out of scope, so the UI was checked by syntax, module/ID wiring and the static server tests only.

## Correction pass (2026-12-16)

- Dates come from the build container's system clock, which read 16 December 2026 (build timestamp). The deep-dive's 8 December 2026 is its research snapshot date, a separate item. The user's session shows 8 December 2026; the 8 vs 16 December clock difference is unverified. No timestamps changed; mock samples regenerated.
- Reports now print `node bin/tapemind.js verify ...` instead of `npx tapemind ...`; both sample commands were run and matched.
- One live read-only attempt on BNB Smart Chain #3151: the environment proxy refused `bsc-dataseed.bnbchain.org` with HTTP 403. RPC ERROR, no block read, no other endpoint tried. Transport errors now include the underlying cause.
- Server: opt-in `HOST` and `ALLOWED_HOSTS`, default stays `127.0.0.1`, other Host headers get 421. Two new tests: host check and running the sample reports' reproduce commands (118 total).
- Clean-copy `npm test` output saved to `TEST_OUTPUT.txt`; full project zipped as `tapemind-mvp.zip`.

## Second correction pass (2026-12-16, container clock)

- `npm test` failed on Node 20.20.2 (user report): the quoted glob `"test/*.test.js"` is only expanded by `node --test` on Node 21+. Replaced with `scripts/run-tests.js`, which lists the files itself. `package.json` declares Node.js `>=20`. The current version's `npm test` has been run and passes on Node 22.23.5 (Linux) only. Node 20 is untested, and the current version is untested on Windows. Added a regression test (119 total). `npm run sample-report` moved to `scripts/sample-reports.js` so it no longer depends on shell `;`.
- Node 20 could not be run here: the container has Node 22 only, and running a downloaded Node 20 binary was refused by this environment's permission check.
- Dates: timestamp source named (container system clock, UTC; the chat app's server time showed the same day). Build timestamp and research snapshot date are listed separately; the 8 vs 16 December clock difference is unverified.
- Still not live-verified.

## Windows path fixes (container clock 2026-12-16)

- User's Windows run (PowerShell, Node v26.13.0, `npm.cmd test`, previous version): 116 passed, 3 failed of 119. Causes: `new URL(...).pathname` used as a file path in `test/separation.test.js` and the CLI test, and a `/`-separated `endsWith` check on `resolvePath('/')`.
- Fixed with `fileURLToPath` and `path.join`; the server test now asserts exact `path.join` results and refuses a backslash traversal. `scripts/serve.js` compares its own path case-insensitively on Windows. No test skipped or weakened. One new guard test against `.pathname` file paths (120 total).
- Windows cannot be run here, so the fixed version is untested on Windows until the user reruns `npm.cmd test`.

## Live result and Windows pass (documentation only, container clock 2026-12-16)

- The user ran the read-only verification on their own machine: BNB Smart Chain #3151, block 139689068, POPCOUNT8, 256/256 match, local TAP-02 cross-check agrees, VERIFIED AGAINST SPEC, with two warnings (factory implementation differs from the pinned TAP list; factory not sealed). Reports copied unchanged to `examples/live/live-bsc-3151.*`.
- Offline checks here: report hash recomputes; spec hash matches `examples/specs/popcount8.json`; netlist hex matches its hash and the official TAP-02 vector and evaluates to popcount; text equals the render of the JSON. On-chain values were not re-read here.
- The user reports `npm.cmd test` 120/120 on Windows PowerShell; Node version not stated.
- Block time from the chain (2026-12-16T13:26:30Z) agrees with the container clock; the user's 8 December session date is still unexplained, so the date discrepancy stays unresolved.
- No code or test changes in this step.

## Local candidate generator milestone (container clock 2026-12-16)

Baseline before any change: the ZIP with SHA-256 `18cedb8e438b00cef58dc0ee68dfd588e45f32b0a9e3e918c71453964ce048e7`; `npm test` 120 pass, 0 fail, 0 skipped (Node 22.23.5, Ubuntu 24.04 Linux, this container). Live reports `examples/live/live-bsc-3151.json` (SHA-256 `71b70a62…347bb`) and `.txt` (`4b091f21…e4f4f`) are recorded so they can be checked unchanged afterwards.

Planned changes:
- `examples/specs/spend-cap.json` checked against the requested policy (8 inputs, pins 0-3 amount LSB first, pins 4-7 cap LSB first, one output `allow`, `allow = amount <= cap`). It already matches, so it is reused unchanged and its spec hash stays the same.
- New, separate module `src/candidate/` (compiler, independent policy reference, local checker, artifact). It emits only NAND records, never LATCH or REF, and never reads a network.
- New CLI command `tapemind candidate` that writes a deterministic artifact labelled `LOCAL CANDIDATE — NOT TAPED OUT` and, only after a full 256/256 check passes, `VERIFIED LOCALLY AGAINST SPEC — NOT ON-CHAIN`. Any mismatch, incomplete sweep, hash mismatch or unsupported spec exits non-zero with a failure label.
- Readiness checklist and watcher baseline refuse candidate artifacts, so they can never stand in for a live report.
- New tests in `test/candidate.test.js`; no existing test removed, skipped or loosened. Live verify/watch code does not import the new module.

Outcome:
- Built as planned. `examples/specs/spend-cap.json` matched the requested policy exactly and was reused unchanged (file SHA-256 `d8e40926…090da`, spec hash `0x35e88656…9affde`).
- Candidate: 20 NAND gates, netlist SHA-256 `0x20c7a191…40f4723`, compiler 0.1.0; both constructions (`borrow-ripple` 20, `mux-chain` 30) pass 256/256 before selection. Result `VERIFIED LOCALLY AGAINST SPEC — NOT ON-CHAIN`; stage `LOCAL CANDIDATE — NOT TAPED OUT`.
- Changes to existing files: CLI gains `candidate` (dynamic import) and `watch --baseline` now refuses non-report files; `readiness.js` treats a candidate artifact as nothing live verified; UI gains a "Local candidate" tab; `package.json` gains `npm run candidate`; README, ARCHITECTURE, ROADMAP and IMPLEMENTATION_SUMMARY updated. Live reports, earlier tests and the date note unchanged.
- Tests: 138 pass, 0 fail, 0 skipped (120 earlier + 18 new) on Node v22.23.5, Ubuntu 24.04.5 LTS, from a fresh extraction of the ZIP. Not run on Windows or Node 20. No network, RPC, signing or tape-out was used.
- While testing: the first build kept one unused NOT gate (21 gates); a dead-gate pruning pass was added (20 gates). One guardian line quoted the live label and was reworded so the artifact never contains the unqualified `VERIFIED AGAINST SPEC`.


## Documentation reconciliation pass (container clock 2026-12-16)

- Inputs: the owner's updated TapeMind OS Full Idea and Master Role Catalog. Read as the product vision and a catalog of possible roles, not a requirement to build 73 AI agents (superseded later by the owner's role catalog decision: all 73 roles stay distinct, separately deployable units). Project name is TapeMind; "TapeBrain" was a naming mistake (the code and docs never used it).
- Changed: `README.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `IMPLEMENTATION_SUMMARY.md`, this file. Added: `docs/ROLE_CATALOG.md` (73 roles: 2 implemented prototype, 6 partial, 14 planned, 51 concept; overlaps; deterministic-module recommendations, superseded later by the role catalog owner-decision pass).
- Not changed: `src/`, `test/`, `bin/`, `scripts/`, `fixtures/`, `examples/` (including the live #3151 reports, byte for byte), `package.json`, `TEST_OUTPUT.txt`. Checked by comparing against a copy taken before the edits.
- Test platforms as now recorded: 138/138 on Node 22.23.5 Linux here; 138/138 on Node 20.20.2 Linux reported by the owner's review (not run here; the "Node 20 untested" lines above were true when written); 138/138 (0 failed, 0 skipped) on Windows PowerShell reported by the owner for this package, Node.js version not captured (not run here). The earlier "not run on Windows" lines were true when written.

## Windows result for the 138-test package (documentation only, container clock 2026-12-16)

- The owner reports `npm.cmd test` in Windows PowerShell on this package: 138 passed, 0 failed, 0 skipped. The screenshot does not show the Node.js version, so it is recorded as not captured.
- Docs updated to record this and to remove the statement that a Windows run was still needed. No source or test changed.
- Kept as they were: both factory warnings on #3151, the 0–15 range limit, LOCAL ONLY — NOT TAPED OUT, and the unresolved date/clock discrepancy.

## Local Arena milestone (container clock 2026-12-16)

- Baseline: ZIP SHA-256 `65f97d9d843b1c3420ab88fcd9319939091e0811d0714444630c3d899cfbb147` (82 files), identical to the project folder; 138 tests.
- Inspection: the only comparison was the compiler's internal pick of the smaller of its two constructions in `buildCandidate()`. Kept as it is.
- Added: `src/arena/arena.js`, CLI `arena` (dynamic import), `scripts/arena-examples.js`, `examples/arena/` (two candidate files and the report), `test/arena.test.js` (7 tests), `npm run arena`. Docs: README, ROADMAP, ARCHITECTURE, ROLE_CATALOG, IMPLEMENTATION_SUMMARY, this file, `TEST_OUTPUT.txt`.
- Not changed: the Verifier, watcher, candidate check, compiler, candidate artifact and its example, labels, live #3151 reports, UI, earlier tests.
- Decisions: candidates sorted by id and no paths or timestamps in the report, so it reproduces on any OS; costs compared only when every candidate passed (fail closed otherwise); equal lowest cost is a tie; `selected` is always null and `promoted` always false.
- Tests: 145 pass, 0 fail, 0 skipped on Node v22.23.5, Ubuntu 24.04.5 LTS, from a fresh extraction of the ZIP. Not run on Node 20. (Not run on Windows when built; see the next section.) No network, RPC, signing or tape-out was used. The factory mismatch and the date/clock discrepancy remain unresolved.

## Windows result for the 145-test Arena package (documentation only, container clock 2026-12-16)

- The owner reports `npm.cmd test` in Windows PowerShell on the 145-test Arena package: 145 passed, 0 failed, 0 skipped. The screenshot does not show the Node.js version, so it is recorded as not captured. User-reported; not run here.
- Docs updated to record this and to remove wording that said this package still needed a Windows run. No source or test changed. (At that point no Node 20 run of this package was recorded; see the next section.)

## Node 20 result for the 145-test Arena package (documentation only, container clock 2026-12-16)

- The owner reports that an independent fresh extraction of the 145-test Arena ZIP passed 145/145 on Node 20.20.2/Linux. User-reported; not run here (this environment has Node 22 only).
- The Windows PowerShell result stays user-reported: 145 passed, 0 failed, 0 skipped, Node.js version not captured.
- No source or test changed. Gate 2 remains incomplete.

## Factory implementation mismatch review (documentation only, container clock 2026-12-16)

- Added `docs/FACTORY_IMPLEMENTATION_MISMATCH_REVIEW.md`: read-only documentary research on the #3151 `factory_impl` warning. Status **UNRESOLVED**.
- Established from the official repositories: TapeKit commit `37c617e7e332787c8a32a81e4d7d05a28a06c156` (2026-10-22, still pinned at TapeKit `main` `ebf861bced437b99f20b71deb1445340ea018206`) replaced the pinned BNB Smart Chain factory implementation `0xa68ccf49…` with `0x77080dd83c16bdf6d71055c3a191fc890b5a8fe2`; an unmerged TAP-10 v1.2 draft (`6dbb2d3`) says the same. This project's pinned value (from TAPs `main` at `527477e`, cited without a commit) is out of date against it. The reported `0x51535d8e…` matches neither and was found in no official source; BscScan could not be reached from this environment.
- README: one sentence added under the factory-implementation warning recording this, and the new memo added to the project layout list. Both warnings kept as they were; the date/clock discrepancy unchanged and unresolved.
- Not changed: `src/`, `test/`, `bin/`, `scripts/`, `fixtures/`, `examples/` (including the live #3151 reports), `package.json`, `TEST_OUTPUT.txt`. No RPC call, alternate endpoint, transaction or tape-out was used.

## Follow-up evidence for the factory review (documentation only, container clock 2026-12-16)

- Recorded in `docs/FACTORY_IMPLEMENTATION_MISMATCH_REVIEW.md` (new section 7 and evidence rows E13–E15), each labelled as user-provided: the BscScan screenshot (creation transaction, block 132387602, creator address as given, 41 hex digits, flagged as a likely transcription slip, not corrected), the user-run follow-up read at block 139712477 (same implementation, `isSealed()` false, beacon owner zero, 9,376 bytes of code; not a re-read of block 139689068), and the events page that could not show older events (no `Upgraded` event confirmed or ruled out).
- README: one sentence added under each factory warning. Status stays UNRESOLVED; both warnings kept; nothing inferred about who installed the implementation or whether it is safe; the date/clock discrepancy unchanged and unresolved.
- Not changed: `src/`, `test/`, `bin/`, `scripts/`, `fixtures/`, `examples/` (including the original live #3151 reports), `package.json`, `TEST_OUTPUT.txt`. Nothing was re-read from the chain or from BscScan in this environment.

## Creator address correction (documentation only, container clock 2026-12-16)

- An earlier transcription of the creator address, recorded in the previous section, contained 41 hexadecimal characters after `0x`. The user-provided BscScan screenshot was later rechecked and shows `0x571d447f4f24688eC35Ccf07f1D6993655F6aF15` (40 hex characters). The origin of the earlier extra character is not established. The memo now records the 40-character value, still labelled as screenshot-derived, and no longer says it needs checking.
- The memo's earlier string comparison with an address listed in TAP-10 was removed with the typo note, because its only purpose was checking the transcription. Nothing is inferred about who controlled the address or who installed the factory implementation.
- Status stays UNRESOLVED; both warnings, the other evidence and its labels, and the unresolved date/clock discrepancy are unchanged. Only this file and `docs/FACTORY_IMPLEMENTATION_MISMATCH_REVIEW.md` changed; no source, test or live report.

## Arena report re-check milestone (container clock 2026-12-16)

- Baseline: ZIP SHA-256 `762899832bed191940ae322ba13e988385fa0ede941226ed08289fb21af88bc9`, identical to the project folder; 145 tests.
- Added: `src/arena/recheck.js`, CLI `arena --check` (dynamic import, inside the `arena` command), `test/arena-recheck.test.js` (7 tests), `npm run arena:check`. Docs: README, ROADMAP, ARCHITECTURE, ROLE_CATALOG, IMPLEMENTATION_SUMMARY, this file, `TEST_OUTPUT.txt`.
- Not changed: `src/arena/arena.js` and its report format, the Verifier, watcher, candidate check, compiler, candidate artifact, labels, all shipped examples (the Arena example report still has `reportSha256` `0x8f049a67ce417476da066a90ac7af1a1e797848f0cbb365a27c2372d5ee01388`), live #3151 reports, UI, earlier tests.
- Decisions: compare canonical JSON, so formatting and key order are ignored and values are not; never read inputs from the saved report; a reproduced failed-closed report exits 3, never 0; the spec must be a file (`--spec` built-in names are refused for `--check`); component versions were not added to the report, which would have changed the report format and the example's hash.
- Tests: 152 pass, 0 fail, 0 skipped on Node v22.23.5, Ubuntu 24.04.5 LTS, from a fresh extraction of the ZIP. Not run on Windows or Node 20 when built; see the next section. No network, RPC, signing or tape-out was used. Gate 2 remains incomplete; the factory mismatch, both warnings and the date/clock discrepancy remain unresolved.

## Platform results for the 152-test re-check package (documentation only, container clock 2026-12-16)

- Agent run (this build environment): Node v22.23.5/Linux (Ubuntu 24.04.5 LTS), fresh extraction, 152 passed, 0 failed, 0 skipped.
- Independent review, reported by the owner: fresh extraction, Node 20.20.2/Linux, 152 passed, 0 failed, 0 skipped. Not run here (this environment has Node 22 only).
- Windows PowerShell, reported by the owner: `npm.cmd test`, 152 passed, 0 failed, 0 skipped. Node.js version not captured. Not run here.
- Docs updated to record these and to remove wording that said this package had not been run on Windows or Node 20. No source or test changed. The comment in `scripts/run-tests.js` that calls Node 20 and Windows untested is older than these runs and was left as it is, because this pass changes no source file.
- Kept as they were: Gate 2 incomplete; the Arena report re-check is a consistency check against the supplied files only, not authentication or proof of where they came from; the factory implementation mismatch and both factory warnings unresolved; the 8 vs 16 December date/clock discrepancy unresolved.

## NAND logic depth milestone (container clock 2026-12-16)

- Baseline: ZIP SHA-256 `247c1cbe2329c0f3cdc7be9d12a5a815a05ce960d76149ec02c1f9138d58a6f8`, identical to the project folder; 152 tests.
- Added: `src/arena/depth.js` (NAND logic depth in gate levels; imports only `src/core/tap02.js`), `test/arena-depth.test.js` (10 tests), `test/fixtures/arena-report-v1-spend-cap.json` (the old `/1` example report, byte for byte), one test in `test/arena-recheck.test.js` for refusing older reports.
- Changed: `src/arena/arena.js` (Arena 0.2.0, report format `tapemind-arena-report/2`, `comparisonSemantics: "tapemind-arena-comparison/2"`, depth computed from the validated netlist for passing candidates only, Pareto comparison with `DOMINATES_ALL_OTHERS` / `TIE` / `TRADE_OFF_NO_OVERALL_WINNER`, new metrics label, rules and one new limitation); `src/arena/recheck.js` (re-check format `/2`, refuses `/1` reports with a regenerate message, reports the supported format); `bin/tapemind.js` (help text and exit-code comment only); `test/arena.test.js` and `test/arena-recheck.test.js` (assertions updated for the new comparison); `examples/arena/arena-spend-cap.json` and `.txt` (regenerated; new `reportSha256` `0x4c04ebdec0f1e7c8c513e1496511e41a8033027c202433fa38cf9cddefce4079`); docs: README, ROADMAP, ARCHITECTURE, ROLE_CATALOG, IMPLEMENTATION_SUMMARY, this file, `TEST_OUTPUT.txt`.
- Not changed: the two Arena candidate files (byte-identical), the Verifier, watcher, candidate check, compiler, candidate artifact, the live #3151 reports, the UI, `package.json`, `scripts/`.
- Decisions: depth is computed only after a candidate passes 256/256, from bytes re-decoded by `tap02.load`, and a NAND-count disagreement with the checker fails the candidate closed; byte length stays in the metrics for reference but is never compared; no weighted score and no single winner when the Pareto front has more than one point; the old report format is refused rather than translated, because its comparison semantics differ.
- Tests: 163 pass, 0 fail, 0 skipped on Node v22.23.5, Ubuntu 24.04.5 LTS, from a fresh extraction of the ZIP. **Not run on Windows or Node 20 when built**; see the next section for a later Node 20 result. The 152-test results recorded in the previous section apply to the earlier package only. No network, RPC, signing or tape-out was used. Gate 2 remains incomplete; the factory mismatch, both warnings and the date/clock discrepancy remain unresolved.

## Gate 2 documentation clarification (container clock 2026-12-16)

- Baseline: ZIP SHA-256 `00acc6a53b1ca43778e3050bc44e69c716947b5bad3b9c0e5e7fefcb5753e190`, identical to the project folder; 163 tests.
- Documentation only. Changed: `docs/ROADMAP.md`, `README.md`, `IMPLEMENTATION_SUMMARY.md`, `docs/ROLE_CATALOG.md`, this file, `TEST_OUTPUT.txt`. Not changed: `src/`, `test/`, `examples/`, `bin/`, `scripts/`, `fixtures/`, `package.json`, the report format.
- Gate 2 stays INCOMPLETE. The Gate 2 section now lists each criterion from the Gate 2 description with its status for the current 4-bit policy, then what remains (a written owner decision on which comparison metrics count; the owner's sign-off), an open question on the web UI that is flagged for the owner rather than decided, what is not Gate 2 work (the Guardian, Gate 3; `arena --check` is not the Guardian) and a labelled future-scope list (adversarial and historical inputs for non-exhaustive cases, other policies and larger circuits, an optional separate study of whether local structural metrics relate to TapeOut cost or speed).
- Platform results recorded: author run 163/163 on Node v22.23.5 / npm 10.9.9 / Ubuntu 24.04.5 LTS for ZIP `00acc6a53b1ca43778e3050bc44e69c716947b5bad3b9c0e5e7fefcb5753e190`; independent fresh extraction of that ZIP 163/163 on Node v20.20.2/Linux (user-reported, not run here). Not run on Windows. This docs-only package was run here from a fresh extraction on Node v22.23.5 (`TEST_OUTPUT.txt`).
- Kept as they were: the factory implementation mismatch and both factory warnings (unresolved), the 8 vs 16 December date/clock discrepancy (unresolved), `LOCAL ONLY — NOT TAPED OUT`. No network, RPC, signing, deployment or tape-out was used.

## Owner Gate 2 decisions recorded (container clock 2026-12-16)

- Baseline: ZIP SHA-256 `4854c9d44cb418e68fa6790504f23e9e923e3cb02ecbae0d32c599afd09bd6b7`, identical to the project folder; 163 tests.
- Documentation only. Changed: `docs/ROADMAP.md`, `README.md`, `IMPLEMENTATION_SUMMARY.md`, `docs/ROLE_CATALOG.md`, this file, `TEST_OUTPUT.txt`. Not changed: `src/`, `test/`, `examples/`, `bin/`, `scripts/`, `fixtures/`, `package.json`, the report format.
- Recorded the owner's decisions: NAND count and NAND logic depth (gate levels) approved as the current Arena's local structural comparison metrics; netlist byte size reference only (always 7 × NAND count); side-by-side Pareto comparison kept, with no weighted score and no single overall winner when metrics trade off; no claim that the metrics predict TapeOut cost, speed, timing, gas or savings; an Arena web UI is not a Gate 2 requirement but a later product/UI follow-up.
- Gate 2 stays INCOMPLETE; these decisions are not final acceptance. The previous section's open metric and web UI questions are kept there as history and are now settled by these decisions.
- Kept as they were: the factory implementation mismatch and both factory warnings (unresolved), the 8 vs 16 December date/clock discrepancy (unresolved), `LOCAL ONLY — NOT TAPED OUT`. No network, RPC, signing, deployment or tape-out was used. Not run on Windows.


## Owner Gate 2 acceptance

- The owner explicitly signed off on the Gate 2 criteria for the current 4-bit `amount <= cap` local Arena scope and instructed that Gate 2 be marked complete. Gate 2 is **COMPLETE for this defined scope only**. This is not production readiness, Gate 3 completion, tape-out, deployment or real-money approval.
- Acceptance includes: exhaustive 256/256 current-policy checks with boundaries; correctness-first, fail-closed behavior; advisory-only Pareto comparison using owner-approved NAND count and NAND logic depth (gate levels) as local structural metrics; byte length reference-only; CLI report re-check; web UI not required for Gate 2. No cost/speed claims.
- Windows evidence (user-provided screenshots): Windows PowerShell 5.1, Node v26.13.0; `npm.cmd test` 163 passed, 0 failed, 0 skipped; `npm.cmd run arena:check` passed. `npm` version was not captured. The ZIP SHA-256 shown by PowerShell matched `50b1fcf1524249e32f229aba6799dbcdcc960a8ff7d2db9138937ef401ba2c6b`. This was user-run, not performed here.
- No source, test, example, script or report-format changes are part of this acceptance-doc update. The factory implementation mismatch, both warnings, and date/clock discrepancy remain unresolved.

## Role catalog owner-decision pass (documentation only, container clock 2026-12-16)

- Documentation and architecture planning only. Changed: `docs/ROLE_CATALOG.md` (rewritten), `docs/ROADMAP.md`, `README.md`, `docs/ARCHITECTURE.md`, `IMPLEMENTATION_SUMMARY.md`, this file. Added: `docs/ROLE_GATE_MAP.md`. Not changed: `src/`, `test/`, `examples/` (live reports byte-for-byte), `bin/`, `scripts/`, `fixtures/`, `package.json`, `TEST_OUTPUT.txt`, `docs/FACTORY_IMPLEMENTATION_MISMATCH_REVIEW.md`, the report formats.
- Owner decision: the 71 original roles plus the Verifier and the Watcher (73 entries) all stay distinct and are meant to exist eventually as separately deployable role units; none merged, dropped or collapsed. Each role now has a mode (deterministic, LLM-assisted or human-controlled), deployment boundary, permissions, home gate and cross-gates, dependencies, restriction and acceptance criteria. Statuses unchanged.
- Count: the source catalog has 73 entries; its consolidation heading's "74 separate models" does not match its own numbering. 73 is used.
- The catalog's mode, gate and dependency data were checked mechanically: 73 unique roles, no role depends on a role with a later home gate, and every cross-gate is later than the role's home gate.
- Kept as they were: Gate 2 COMPLETE only for the owner-accepted 4-bit `amount <= cap` local Arena scope; Gates 3 to 5 not built; the factory implementation mismatch and both factory warnings (unresolved); the 8 vs 16 December date/clock discrepancy (unresolved); `LOCAL ONLY — NOT TAPED OUT`. No network, RPC, signing, deployment or tape-out was used. Not run on Windows or Node 20 here.

## TapeMind OS local sandbox build (container clock 2026-12-16 to 2026-12-17)

- Baseline: `tapemind-mvp-73-roles.zip`, SHA-256 `d0f5be7f948d88caf3cc2a2fe42e3c92e480672cd7629072bd721c1d59728581`, identical to the project folder; 163 tests.
- Directive: MASTER BUILD DIRECTIVE v2 (owner). Implementation, not documentation only. Built in P0 → P3 order with the suite run after each batch; durable checkpoints kept outside the package.
- Conservative assumptions, documented instead of asking: role numbering follows the baseline catalog (Verifier 1, Watcher 2, Emergency Stop 8); "LLM-assisted" roles use a deterministic template proposer (no model, no network); the owner's TapeAudit, RelayWatch and TapeTrust were not supplied, so new local components answer S1's questions instead; S3's merge suggestions are overridden by the directive's 73 separate units; the human console has named operators but no authentication.
- Defects found and fixed are in `docs/DEFECT_LEDGER.md`. No safety check was loosened. One baseline test changed (`test/separation.test.js`, a one-file documented skip for the detection-only `secret-words.js`).
- Reproduce: `npm test`, `npm run arena:check`, `npm run os:manifests:check`, `npm run os:matrix:check` (see `docs/OS_RUNTIME.md`). All offline and deterministic.
- Result: 887/887 on Node v22.23.5, npm 10.9.9, Ubuntu 24.04.5 LTS (Linux x86_64), agent-run from a clean extraction. Not run on Windows by the agent.
- Kept as they were: the factory implementation mismatch and both warnings (unresolved), the date/clock discrepancy (unresolved), `LOCAL ONLY — NOT TAPED OUT`, Gate 2 scope. No network, RPC, wallet, signing, transaction, tape-out, deployment or publication.

## Circuit Studio · 23 December 2026

[Studio guide](docs/STUDIO.md) covers the Netlify entry point, 4-bit simulations, local exports and public balance lookup. Wallet connection remains paused on the demo.

[Studio workflows](docs/STUDIO.md) adds local circuit tools, bounded live indexing and a free community board. Independent review remains outstanding.

## BSC review · 23 December 2026

See [the inspection guide](docs/LIVE_REVIEW.md) and bundled evidence for the local review candidate. Historical test counts refer to earlier packages.
