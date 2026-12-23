# Defect ledger (TapeMind OS local build)

**Local Gate 3–4 review · 23 December 2026.** [Review instructions and limits](GUARDIAN_CHECKS.md). Public BSC reads, a local review record, and a three-way shadow comparison. 1156 / 1156 tests passing on Node 24.24.0. The earlier release counts below are historical.

**23 December 2026 · Local review.** [Public circuit checks](../docs/PUBLIC_CHECKS.md) add address lookup, header confirmation, BSC gas estimates, G1 polling and local RSI proposals. 1146 / 1146 tests passing on Node 24.24.0, npm 11.21.3 and Debian 13.7 x86_64. Guardian blocks the #3151 reference. Earlier results below are historical.

## Current disposition · 22 December 2026, Dhaka

| Reference | Change and evidence | Remaining limit |
|---|---|---|
| L1 | Replaced typed-name CLI approval with local OS-account enrollment. The console keeps its approval register and tag material in memory. [G3-01 to G3-10](../test/os/gate3.test.js) | Shared logins share trust. Windows permissions require owner review. Web demos are simulated. |
| L2–L7 | Historical scope limits still apply to the local simulations. | No general compiler, live runtime or authentication claim beyond the enrolled OS account. |
| N1 | The bundled Gate 3 demo returned HTTP 500 when the registry looked for role 1 beside the function. Runtime loading preserves the registry directory. [Regression check](../scripts/netlify-check.mjs) | Verify the actual bundled API after each deployment. |
| L8 | Historical CLI-only description superseded. The workbench has a read-only sandbox API. [Web API tests](../test/os/web-api.test.js) | Ephemeral results only. |
| L9 | Debian 13.7 runs now cover Node v20.20.2, v22.24.0 and v24.24.0. [Test record](../TEST_OUTPUT.txt) | Windows pre-mainnet checks passed (owner-reported, not run here). Exact versions and the new adapter check remain pending. |
| W2 | [Main MetaMask identifier and Bitget legacy source](SECURITY_REVIEW.md) confirmed in primary references. | Labels are self-reported. Bitget rdns unconfirmed. |
| W4, W10–W13 | Chain 97 only. Recheck chain, config, fee fields, lifetime and current recipient evidence. [Controls](../test/wallet/preconditions.test.js) | User wallet behavior and live hosting require separate checks. |
| W14 | [Public type-2 replay](../tools/receipt/README.md) reconciles the corrected request with the receipt. | Historical code and exact wallet observations missing. Do not repeat. |
| W17 | [Site alert](review/metamask/UPDATE.md) remains unexplained. Demo wallet discovery and controls paused in source. | Verify deployment and resolve the origin review before resuming. |
| W15 | Opt-in signed pairs switch at the 300-second skew boundary. Both signatures and every mirror must agree. [Tests](../test/wallet/renewal.test.js) | Single document still active. No durable highest-sequence store. Owner publishes the successor and reviews future settings. |
| W16 | HTTP service binds to 127.0.0.1 and checks host, port and supplied origin. [Tests](../test/local-serving.test.js) | Does not govern a hosted deployment. |
| Evidence | [Two factory upgrades](FACTORY_FOLLOWUP.md) and [BEM governance reads](BEM_CANONICAL_CHAIN.md) narrow earlier questions. | Both factory warnings remain. No new implementation pin, canonical-chain decision or security sign-off. |

See the [decision record](../MAINNET_READINESS.md) for unresolved items. No existing test was deleted. The console fixtures now supply bound approvals and isolated operator enrollment.

---

## Historical record through 21 December 2026

Earlier status and test counts below apply to their original builds. Current decisions and outstanding items are in the release section above.

The directive asked for a ledger of non-safety-critical failures found while building, and for no safety-critical failure to be bypassed. No safety check was weakened or skipped to make a test pass. Every entry below was found by the agent on Node v22.23.5 / Linux.

## Fixed during the build

| # | Found by | Defect | Fix | Safety-critical? |
|---|---|---|---|---|
| F1 | role contract test S1 | Test expected the wrong error code for a role call during an emergency stop | Test now expects `EMERGENCY_STOP_ACTIVE`, the code the runtime has always returned | No (test error) |
| F2 | King (17) example | The refusal pattern refused its own example ("explain who decides releases") | Pattern narrowed to approval, override, bypass, resume, sign-off, final-decision, release-now and promote wording | No. King still refuses every approval or override request (R17-B1) |
| F3 | Backup (55) | Did not flag a PEM private-key block in a snapshot | Added a PEM private-key pattern and the wallet-recovery-words pattern | Yes, fixed (stricter, not weaker) |
| F4 | Backup (55) | Flagged 64-character hash fields (`…Hash`, `…sha256`) as possible keys | Fields whose names end in Hash or sha256 are skipped by the hex-key pattern only; every other pattern still runs on them | No (false positive) |
| F5 | baseline `test/separation.test.js` | New source files contained wallet-recovery wording used for detection and refusal, which the baseline word scan forbids | All such wording moved to one detection-only file, `src/os/kernel/secret-words.js`, which exports a regular expression and fixed refusal text and nothing else. The baseline test skips only that one file, with a comment; OS-S1 checks the file holds nothing else and OS-S2 checks that roles using it refuse, flag or decline and never echo a secret. **This is the one change made to a baseline test.** | No; documented exception |
| F6 | Support (67) | Secret pattern built from a template literal lost its escapes | Built with `String.raw` | Yes, fixed |
| F7 | workflow learning stage | The Evolver received no lessons, so the learning proposal was empty | The pipeline passes failed-closed candidates and their first counterexample to the Evolver, which reports lessons, how many variants it searched and a finding | No |
| F8 | tests for Dream (33), Red Team (49), Phoenix (56), Emotion (70), Language (13) | Test expectations did not match the real output shapes | Tests corrected to the real shapes; no role behaviour loosened | No (test errors) |
| F9 | OS-C1 and OS-C6 | Tests assumed a different role numbering | Tests follow the baseline numbering (Verifier 1, Watcher 2, Emergency Stop 8) | No |

## Open limitations (not defects in the code, but true of this build)

| # | Limitation | Effect | Where tested or stated |
|---|---|---|---|
| L1 | Human approvals carry an HMAC tag keyed by a random per-console key (stored as `console.key` in the state folder when one is used). | Workflow output is byte-identical between runs **except** approval tags and anything hashed over them. A role cannot forge an approval, but anyone who can type a name at the console can approve: **there is no authentication** in this local build. | OS-K4, OS-W9; CLI help says so |
| L2 | No language model. Roles marked `llm-assisted` use a deterministic template proposer. | Outputs are reproducible but limited to what the templates cover. | OS-K11 |
| L3 | The Translator understands a bounded rule grammar in English and Bangla. Bangla digits are preserved rather than converted by the Language role. | Free-form goals outside the grammar produce clarification questions, not a policy. | R12-B2, R13-B1, OS-W4 |
| L4 | Only combinational, NAND-only policies up to 12 input bits, 6 rules and 100 variants. | Stateful (LATCH/REF) policies are refused. | OS-X1, OS-X2 |
| L5 | Budget caps, ledger, chain, relays, oracles and markets are simulated with fixtures. | No result here says anything about a real wallet, chain, relay or market. | OS-K8, OS-K9, R44-B1, OS-P2 |
| L6 | The 1,000-decision qualification is a simulation count. | It is not proof of safety, readiness or authorisation. | OS-Q1 |
| L7 | TapeAudit, RelayWatch and TapeTrust here are local re-implementations. | They are not the owner's projects and make no claim about them. | TRACEABILITY S1-5.12 |
| L8 | The OS runtime is CLI only. | No web UI for it; the baseline web UI is unchanged. | - |
| L9 | Tests were run by the agent on Linux, Node v22.23.5 only. | This package has not been run on Windows or on Node 20 by the agent. | `TEST_OUTPUT.txt` |

## Carried forward unchanged (must not be resolved silently)

- The factory implementation mismatch (`0x51535d8e…` read at block 139689068 against the pinned `0xa68ccf49…`; official reference now `0x77080dd8…`). Cause unresolved. Not re-read in this task.
- Both warnings on the live POPCOUNT8 report: implementation mismatch and factory not sealed.
- The documented date/clock discrepancy in the supplied artifacts.

## Wallet feature build (container clock 2026-12-19)

| # | Found by | Item | Resolution | Safety-critical? |
|---|---|---|---|---|
| W1 | baseline `test/separation.test.js` | The baseline word scan forbids `window.ethereum`, `eth_requestAccounts` and `eth_sendTransaction` anywhere in `src/`, which the requested wallet feature needs. | The baseline test now skips the one folder `src/wallet/`, with a comment. `test/wallet/separation.test.js` applies narrower rules there: one `eth_requestAccounts` site (connect), one `eth_sendTransaction` call (inside `submitConfirmedTransfer`), no signing, key, chain-switch, permission, approval, storage, timer or logging code, no import of wallet code from anywhere else, and wallet code imports only three pure core helpers. Every other file keeps the full baseline scan. **Second documented change to a baseline test.** | No; documented, narrower exception |
| W2 | design check | Wallet recognition: rdns `io.metamask` is the label trigger for MetaMask, but the value was not found quoted on a MetaMask page during this build; Bitget's EIP-6963 rdns was not found in Bitget's docs. | MetaMask label kept with a recorded caveat (confirm before relying on it); Bitget recognised only by its documented `window.bitkeep.ethereum`. | No; display label only, never used for verification |
| W3 | scope | No canonical BEM token, chain, registry or allowlist exists in the project. | Every canonical value `null`; transfers disabled; owner values listed in `docs/WALLET.md`. | Yes, kept closed |
| W4 | owner request (testnet-only validation) | A reviewed production config could have enabled mainnet transfers by config alone. | Production transfers now disabled in code (`PRODUCTION_TRANSFERS_PERMITTED_IN_CODE = false`); separate testnet config and page; testnet refuses chain IDs 1, 56, 196 and values shared with production; digest covers the mode. | Yes, stricter |
| W6 | owner decision (2026-12-19) | TapeOut's own sources list BEM on BNB Smart Chain and a different address on X Layer, with no official explanation. | Recorded the owner's intended chain (BNB Smart Chain) as intent only, not as confirmation of TapeOut's canonical deployment; status kept UNRESOLVED; no configuration value filled; code unchanged. | Yes, kept closed |
| W5 | doc check | The first draft of the allowlist steps used `xxd`, which is not on every machine (it was not in the build container). | Added `wallet:tools pubkey-hex` (refuses private key files) and `sig-hex`; the documented OpenSSL steps were run end to end in the build container with a throwaway key on the mock chain values, and the result checked as VALID; the key was deleted. | No |
| W7 | owner decision (2026-12-20) after TapeOut's reply | TapeOut's team says there is no official public BEM testnet, so testnet mode could never be filled with a testnet BEM. | Testnet mode now accepts only `token.kind: 'owner-test-token-not-bem'`; refuses symbols containing "BEM" and the known BSC and X Layer BEM contracts; the confirmation screen says `TEST TOKEN - NOT BEM`. Reviewed source `contracts/TapeMindTestToken.sol` (not deployed; compiled and run in a local EVM outside the project; static checks in `test/wallet/testtoken.test.js`). Testnet config `token.symbol` changed from `'BEM'` to `null`. | Yes, stricter |
| W8 | owner decision (2026-12-20) | TapeOut has no recipient registry or allowlist; the owner-signed allowlist had no builder and its meaning was stated only in general terms. | Added `src/wallet/allowlist-build.js` and `wallet:tools allowlist-new` / `allowlist-assemble` (public-key signature check, private key files refused); each result now carries `sourceMeaning`: the allowlist proves only that the owner listed this exact address for this exact chain and token, not identity, KYC or trustworthiness. Key generation and signing stay with the owner. | No; tooling and wording |
| W9 | doc check | TapeOut's reply could be read as confirmation. | Recorded in `docs/WALLET.md` and `docs/WALLET_TESTNET.md` as the team's word, not proof; bridge multisig, the BSC adapter and the BSC token's owner/upgradeability listed as not confirmed; the team's links listed as not opened. | No |
| W10 | owner decision (2026-12-20) | The owner chose BSC Testnet as the test network. | Testnet config: `network.name` 'BSC Testnet', `token.chainId` 97, `token.nativeSymbol` 'tBNB', `network.officialSource` BNB Chain's wallet-configuration page (read 2026-12-20). `network.isTestnet` left `null` for the owner to confirm; all other values `null`; transfers off. Chain-97 owner steps added to `docs/WALLET_TESTNET.md`. | No; values from the owner's choice and the official page |
| W11 | owner request (2026-12-20, "complete the BSC Testnet MVP") | Testnet mode accepted any non-mainnet chain the config named; the test token needed a constructor input; the owner's defaults (18 decimals, "TapeMind Test Token") differed from the reviewed contract. | Testnet mode now accepts only chain 97 (`ACCEPTED_TEST_NETWORKS`; `TEST_CHAIN_NOT_ACCEPTED` status; checks in config, recipient check, preflight, send and allowlist builder). TMTEST supply fixed at 1,000,000 (constant, no constructor argument). Kept the existing name ("... - NOT BEM") and 8 decimals because the project already defined them (the owner's defaults apply only where none existed); recorded in `docs/WALLET_TESTNET.md`. Testnet config filled with the network, token kind/symbol/decimals and allowlist defaults; contract, key, hosting, `transfers.enabled` and review left for the owner. Wallet test mocks moved from chain 31337 to 97 (in-memory only). New `test/wallet/bsc-testnet.test.js` (8 tests). | Yes, stricter |
| W12 | owner request (2026-12-20, "take ownership ... on-chain") | MetaMask reported Ethereum mainnet (chain 1) to Remix three times after the owner said "ready". | Deploy stopped each time; on the owner's pick, one `wallet_switchEthereumChain` request to 0x61 was sent from the Remix page and the owner approved it in MetaMask. Deploy happened only after chain 97 and a tBNB balance were confirmed; the owner confirmed the deploy in MetaMask. TMTEST `0x6A39ebbd7f8fcA3e8f47617437260a5A3CCDAeEF`, verified on BscScan Testnet. TapeMind's own wallet code still never switches chains. | No |
| W13 | browser QA (2026-12-20, owner's Chrome, MetaMask) | The testnet page said "Amount (BEM)" and "BEM recipient"; Disconnect showed "No wallet selected" instead of DISCONNECTED_BY_USER; the config line claimed owner values were missing when all were filled. | Labels now say TMTEST (test token, NOT BEM); Disconnect renders the connection snapshot; the config line reports the real state. `test/wallet/testnet-labels.test.js`. | No (display only) |
| W14 | browser QA Phase 2 (2026-12-20, tx `0x0beca881…cdf3f`) and read-only RPC check | The confirmation showed 0.0000051725 tBNB (51,725 gas × `eth_gasPrice` 0.1 gwei), but the transaction carried no fee fields and MetaMask chose 1 gwei (type-2, max = priority = 1 gwei; 0.000051332 tBNB paid). The shown fee was 10x below the wallet's. | Preflight sets gas limit = estimate + 10% and requires a non-zero price; both are bound into the prepared digest, shown as estimated and maximum fee, and sent as `gas` / `gasPrice` with the one `eth_sendTransaction`. Unit-tested with the QA numbers (`fee regression` and `fee guard` in `test/wallet/transfer.test.js`). Live check 2026-12-20 ~14:40 UTC on tapemind-demo.netlify.app (deploy 6b27e514…): the page offered 38,051 gas × 0.1 gwei; MetaMask's prompt showed Speed "Site suggested" and network fee "< 0.0001 tBNB" (MetaMask does not show the exact gwei there). The owner rejected the prompt; the page showed "Nothing was sent" and the sender's nonce stayed 2 (latest = pending). No transaction was sent to test the fix. | Yes (user sees the fee before approving) |

See [`WALLET.md`](WALLET.md) and [`WALLET_TESTNET.md`](WALLET_TESTNET.md). Status on 2026-12-20: TMTEST (test token, NOT BEM) deployed and verified on BSC Testnet; owner-signed allowlist hosted and VALID; QA Phase 1 and Phase 2 passed in MetaMask (one 1-base-unit transfer, tx `0x0beca8814909c63b5c832666221442158527fc44a53a69ef86514ec7f79cdf3f`); testnet transfers enabled and owner-reviewed; mainnet transfers disabled in code.

## Circuit Studio · 23 December 2026

[Studio guide](STUDIO.md) covers the Netlify entry point, 4-bit simulations, local exports and public balance lookup. Wallet connection remains paused on the demo.

[Studio workflows](STUDIO.md) adds local circuit tools, bounded live indexing and a free community board. Independent review remains outstanding.

## 23 December 2026 · Local evidence update

[Live inspection scope and limits](LIVE_REVIEW.md). Two BSC observations matched #3151. The factory pin mismatch and unsealed status still block the local reference. No external release.
