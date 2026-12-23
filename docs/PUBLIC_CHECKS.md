# Public circuit checks · local review build

**Local Gate 3–4 review · 23 December 2026.** [Review instructions and limits](GUARDIAN_CHECKS.md). Public BSC reads, a local review record, and a three-way shadow comparison. 1156 / 1156 tests passing on Node 24.24.0. The earlier release counts below are historical.

Use Node 24, npm ci and npm start. For Windows PowerShell use npm.cmd. Open [Verification](http://127.0.0.1:5173/src/web/index.html?lang=en#tab-verify) in a modern browser. No visitor account, signing or API token is needed.

1. For the first run use BSC chain 56, processor 0xb1024b89886b9a34aa4ff5f31c411d708b20a14c, circuit 3151, POPCOUNT8. For another processor use a valid nonzero address. Mixed case needs a valid checksum. Leave the ID blank only for an address lookup. Check address & circuit uses the network's default public RPC and checks bytecode and factory registration. This lookup alone cannot establish circuit behavior.
2. Verify with the actual declared specification for your circuit. Check coverage and block hash. For verified reports, use Check block hash for a second header read. On X Layer this may be the same endpoint. The block explorer link is available for BSC. Never put private provider credentials in the browser.
3. For an exhaustive BSC result on a supported endpoint, enter a decimal input and select Estimate gas. The direct evaluation uses the pinned block and current gas price. Providers can reject historical estimates. The application does not substitute a different block or charge a fee. A change to the input clears the estimate.
4. Use the verified result as a baseline on the Watcher tab. Run once or start a visible-tab G1 watch at 30–900 seconds. Hidden tabs pause. Only the interval persists. A failed or unknown observation or rate limit stops automatic checks. A warning requires review even when the circuit matches. Editing a target invalidates prior readings.
5. Run RSI to simplify redundant NAND logic locally and replay every vector. Export a candidate only if offered. LOCAL ONLY — NOT TAPED OUT. No automatic changes, training or cost claims.
6. For two public BSC providers, open [Live review](http://127.0.0.1:5173/src/web/index.html?lang=en#tab-demo) and run the #3151 inspection. A local Guardian blocks reference export when evidence is incomplete or unfavorable. Diagnostic reports remain available. Other circuits have an advisory readiness checklist. See [limits](LIVE_REVIEW.md).

## Provider configuration

BSC block in the workspace overview and search calls GET /api/chain-head. The local server and Netlify function share the same handler. It defaults to public BSC Dataseed. An operator may set TAPEMIND_BSC_RPC_URL in the server environment to an HTTPS BSC provider with a free plan and hard spending controls. TAPEMIND_BSC_FREE_ONLY must also be true. This is an operator declaration. The code cannot verify the provider's billing plan. Leave both unset for the default. The handler coalesces concurrent reads and caches the observation for 20 seconds per warm process. It refuses caller-supplied RPC parameters. No credentials belong in this archive or in browser storage.

The optional provider applies only to the shared BSC head. The verifier, lookup, watcher and gas estimator contact public nodes directly. A node can observe IP and public query details. The two-provider comparison deliberately uses distinct public endpoints. No hosted model key is required for RSI. A block hash match does not establish finality, ownership or release approval.

## Recorded observations

The evidence/public-*.json files are historical browser exports, excluded from the static site. At BSC block 140980283 the two nodes agreed on all 256 inputs for #3151. The factory implementation differed from the pinned list and the factory was unsealed. The local reference stayed blocked. Input 255 yielded 8. The quote was 176258 gas at 50000000 wei per gas. The RSI candidate used 51 NAND gates instead of 55, depth 16 in both. Recheck current state before relying on any historical reading.
