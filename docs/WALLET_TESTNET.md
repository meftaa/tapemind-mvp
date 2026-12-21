# Wallet feature: TESTNET-ONLY validation

**22 December 2026 · Demo wallet hold.** Do not connect or sign on the demo. The [origin review](review/metamask/UPDATE.md) is open. The [W14 type-2 replay](../tools/receipt/README.md) compares existing evidence only. The confirmation is owner-reported, not run here. The exact wallet observations and receipt-block runtime are missing. No repeat transfer is requested. See [later metadata](review/token/metadata.md) and [design-only spending controls](LIMITS_DESIGN.md).

**Current status, 22 December 2026 in Dhaka.** The owner-reviewed TMTEST configuration supports only user-confirmed BSC Testnet transfers on chain 97. The active file is sequence 1. Sequence 2 is signed and pending. See [the owner runbook](TESTNET_OPS.md) and [the new receipt checks](TMTEST_EVIDENCE.md). Earlier MetaMask browser QA was owner-reported, not run here. No new transfer was made. Mainnet remains disabled in code, with canonical BEM inputs unset. No owner should repeat the deployment.

**Historical context.** The initial checklist predates the deployment record below. The initial status text, old configuration table and uncompleted-step language in the previous document conflicted with the handover and the actual testnet settings. The table now describes the initial state only. Refer to [BEM research](BEM_CANONICAL_CHAIN.md) for new evidence.

## BEM inputs: what is known (updated 2026-12-20)

The owner has decided that BEM means TapeOut's BEM and that the intended chain for this wallet flow is BNB Smart Chain. That is the owner's intent, not an independent confirmation of TapeOut's canonical deployment (details in `docs/WALLET.md`, "BEM identity and intended chain").

**TapeOut's reply (received 2026-12-20, as pasted by the owner). This is the team's word, not proof.** TapeMind has not checked any of it on a chain or an explorer, and none of it fills a configuration value. The reply says it is "based on public protocol info".

| Topic | What the team said | Status in TapeMind |
|---|---|---|
| Canonical chain | BNB Chain is canonical / native. | Team-stated. Matches TAP-11 (Draft) and TapeKit comments; not independently confirmed. |
| BSC BEM | `0x5ce033B2bFCa3Af30b3e8C8457DeaF776A8b695a`, 8 decimals, max supply 21M, emission about 7,200/day with about 4-year halving. | Team-stated. Same address and decimals as TAP-11 (Draft). Not read on chain by TapeMind. |
| Mining | Proof-of-Dance mining only on BNB Chain; the mining contract is sealed (owner set to zero). | Team-stated; not checked. |
| X Layer BEM | `0x60e62efa9405d6873c5deabd4e6cc91c25363952` is a 1:1 lock-and-mint copy through LayerZero via the official site, since early October 2026. Burning on X Layer unlocks on BNB Chain. Contracts said to be source-verified on both explorers. | Team-stated; not checked. TapeMind treats it as a bridged copy, not as a second BEM. |
| Bridge control | "Community on-chain analysis" says a 3-of-5 multisig, ownership not renounced; the team says to verify it yourself. | **Not confirmed.** No multisig address or signers were given. |
| BSC adapter | The address `0xa84B8D3893De6e9922f2B29bE1e1b115845F5E72` (found earlier in research) was **not** confirmed by the team. | Unconfirmed. |
| BSC token `owner()` / upgradeability | Not answered. | Open question. |
| Testnet BEM | No official public BEM testnet. | Team-stated. That is why testnet mode now uses an owner-deployed test token that is **not BEM** (section B). |
| Recipient allowlist or registry | None. | Team-stated. That is why the owner-signed allowlist (section C2) is the prepared verification source. |
| Links the team gave | tapeout.net, tapeout.link/guide/bem-mining, tapeout.link/guide/quick-reference, bembsc.net | **Not opened** by TapeMind. |

Mainnet values are never copied into the testnet configuration. Testnet mode refuses both BEM addresses above as a test token (`KNOWN_BEM_CONTRACTS` in `src/wallet/config.js`), refuses chain IDs 1, 56 and 196, and refuses any test-token symbol containing "BEM".

## BSC Testnet build (2026-12-20)

**Date check.** This section was written on 2026-12-20. The build container's clock read 2026-12-20 07:43 UTC (13:43 in Asia/Dhaka, UTC+06:00) when the work started, the same calendar day as the owner's handoff, so no discrepancy was found for this date. The older 8 vs 16 December discrepancy in "Dates" in the README is a separate, still unresolved item.

**Owner's decisions.** Test network: **BSC Testnet, chain ID 97, fee coin tBNB** (owner, 2026-12-20). Safe defaults the owner set on 2026-12-20: a simple fixed-supply ERC-20 with no post-deployment minting, proxy, upgrade or privileged transfer features; 1,000,000 tokens; deployer = whichever wallet the owner connects when deploying (no address is asked for or stored).

**Token parameters used, and why.** The owner's defaults apply "if the existing project does not define token parameters". The project already defined them in the reviewed `contracts/TapeMindTestToken.sol`, so those are kept:

| Parameter | Owner default | Used | Why |
|---|---|---|---|
| Name | TapeMind Test Token | **TapeMind Test Token - NOT BEM** | Already defined; the owner asked on 2026-12-20 for a test token clearly labelled not BEM. |
| Symbol | TMTEST | **TMTEST** | Same. |
| Decimals | 18 | **8** | Already defined; the same as TapeOut's BEM (TAP-11, and the team's reply), so the wallet flow tests the same amount handling. |
| Supply | 1,000,000 TMTEST, fixed | **1,000,000 TMTEST, fixed** = `1_000_000 * 10**8` = `100000000000000` base units | Now a constant in the contract; the constructor takes **no arguments**, so deploying needs no input. |
| Mint/burn/owner/pause/proxy/upgrade | none | **none** | Unchanged. |

**Initial testnet config before deployment** (`src/wallet/testnet-config.js`):

| Field | Value | Source |
|---|---|---|
| `network.name`, `network.isTestnet` | `BSC Testnet`, `true` | Owner's message; BNB Chain's [wallet configuration page](https://docs.bnbchain.org/bnb-smart-chain/developers/wallet-configuration/) (read 2026-12-20). |
| `network.officialSource` | that page | — |
| `token.chainId`, `token.nativeSymbol` | `97`, `tBNB` | Same page. |
| `token.kind`, `token.symbol`, `token.decimals` | `owner-test-token-not-bem`, `TMTEST`, `8` | The reviewed contract. |
| `verification` | `signed-allowlist`, `chainId: 97`, `issuer: tapemind-owner-bsc-testnet-1`, `maxDocumentAgeSeconds: 604800` (7 days), `minSequence: 1` | Safe defaults. |
| `token.contract`, `token.source`, `verification.tokenContract` | `null` | **Owner:** after deploying. |
| `verification.publicKeyHex`, `verification.documentUrls` | `null` | **Owner:** after making the key and hosting the list. |
| `transfers.enabled`, `ownerReview` | `false`, `null` | **Owner:** last, after reviewing everything. |

**Strict chain checks.** Testnet mode now accepts **only chain 97** (`ACCEPTED_TEST_NETWORKS` in `src/wallet/config.js`), on top of the refused mainnets 1, 56 and 196. Any other chain, test network or not, is refused: in the config (`TEST_CHAIN_NOT_ACCEPTED` or `MAINNET_CHAIN_REFUSED`), in the recipient check (`CHAIN_MISMATCH`), in the preflight (`MAINNET_CHAIN_REFUSED` or `WRONG_NETWORK`, before any fee estimate or wallet prompt), at the send (`MAINNET_CHAIN_REFUSED` or `TEST_CHAIN_NOT_ACCEPTED` if the wallet switches after preparation), and by `allowlist-new`. Adding another network is a reviewed code change. TapeMind never switches the wallet's network.

## Historical setup procedure on BSC Testnet (chain 97)

The initial deployment and signing steps are kept for reference. Use the current owner runbook for renewals.

### 1. Test wallet and tBNB

1. Use a separate browser profile with a **new test-only wallet** (section E). Never a wallet that holds real funds.
2. Add BSC Testnet yourself from BNB Chain's [wallet configuration page](https://docs.bnbchain.org/bnb-smart-chain/developers/wallet-configuration/): network name `BSC Testnet`, chain ID `97`, symbol `tBNB`, explorer `https://testnet.bscscan.com/`. The page shows the RPC as `https://data-seed-prebsc-1-s1.bnbchain.org:8545`, but its link target says `s3` instead of `s1`; use what the page and your wallet agree on. Check that the wallet shows chain ID 97.
3. Get tBNB for fees only from BNB Chain's own faucet (seen on 2026-12-19 at `https://www.bnbchain.org/en/testnet-faucet`). Never buy it and never bridge from mainnet.

### 2. Deploy TMTEST in Remix

1. Open Remix (`https://remix.ethereum.org`) in the test profile. Create a file named exactly `TapeMindTestToken.sol` and paste the full contents of `contracts/TapeMindTestToken.sol` without changes. Compare the file's SHA-256 with `022d848e87d8fd6e387bd40799c21b7ac074a98064d1205877f6c1faf4f6c684` (`certutil -hashfile TapeMindTestToken.sol SHA256` on Windows, `sha256sum` elsewhere) before pasting.
2. **Solidity Compiler** tab: compiler `0.8.24+commit.e11b9ed9`; Advanced configurations: **Enable optimization** on, runs `200`, **EVM version** `paris`. Press Compile. There must be no errors or warnings.
3. **Deploy & Run** tab: Environment **Injected Provider** (your test wallet). Check that Remix shows **chain 97** and your test account. Contract `TapeMindTestToken`. There is **no constructor input**. Press Deploy.
4. Your wallet opens its own screen. Check that the network is BSC Testnet and that the action is a contract deployment from your test account, then approve there. Only your wallet signs.
5. Record the **contract address** and the **deployment transaction hash**. Your account now holds 1,000,000 TMTEST.

### 3. Verify the source on BscScan Testnet

1. Open `https://testnet.bscscan.com/address/<your contract address>`, Contract tab, **Verify and Publish**.
2. Compiler type **Solidity (Single file)**, compiler version **v0.8.24+commit.e11b9ed9**, licence **MIT**.
3. Paste the same source. Optimization **Yes**, runs **200**. Under advanced settings, EVM version **paris**. Constructor arguments: **leave empty** (the constructor takes none).
4. After it verifies, read on the explorer: `name` = `TapeMind Test Token - NOT BEM`, `symbol` = `TMTEST`, `decimals` = `8`, `totalSupply` = `100000000000000`, and `balanceOf(<your account>)` = `100000000000000`.
5. Optional cross-check: with the source unit named exactly `TapeMindTestToken.sol` and these settings, the build compiled runtime code whose keccak256 is `0xcd067a13c04f1fa30a46fee346c9ff36ee44b8097b30cd2eb6a6fbd461b434c7`. Save the explorer's deployed bytecode as one 0x-hex string and run `npm run wallet:tools -- codehash <file>`. A different file name or path in your compiler changes the trailing metadata, so a mismatch here alone is not a failure; the explorer's source verification is the main check.

### 4. Fill the token values

In `src/wallet/testnet-config.js`: `token.contract` = the address, lowercase; `token.source` = the explorer page of the verified contract; `verification.tokenContract` = the same lowercase address.

### 5. Allowlist key, list and signature (section C2)

1. On your own machine, outside the project folder: `openssl genpkey -algorithm ed25519 -out <your test key file>`, then `openssl pkey -in <your test key file> -pubout -out public.pem`. Never put the private key in the project, a chat or TapeMind.
2. `npm run wallet:tools -- pubkey-hex public.pem` and put the output in `verification.publicKeyHex`.
3. Write `spec.json`:

```json
{
  "chainId": 97,
  "tokenContract": "<your TMTEST address, lowercase>",
  "issuer": "tapemind-owner-bsc-testnet-1",
  "sequence": 1,
  "issuedAt": "<now, UTC, ending in Z>",
  "expiresAt": "<at most 7 days later, ending in Z>",
  "recipients": ["<test account B>"]
}
```

4. `npm run wallet:tools -- allowlist-new spec.json payload.json to-sign.bin`
5. Sign on your own machine: `openssl pkeyutl -sign -inkey <your test key file> -rawin -in to-sign.bin -out sig.bin`
6. `npm run wallet:tools -- allowlist-assemble payload.json sig.bin allowlist.json --pubkey public.pem`
7. Host `allowlist.json` at an https URL you control, put it in `verification.documentUrls`, then `npm run wallet:tools -- check-allowlist allowlist.json` must print `VALID`.

### 6. QA order, and when testnet transfers turn on

The owner's rule (2026-12-20) is to turn testnet transfers on only after deployment, source verification, allowlist validation and QA pass. The transfer steps of the browser QA (Q10 to Q13) cannot run while transfers are off, because the preflight refuses with `TRANSFERS_DISABLED`. So the QA runs in two phases:

1. **Phase 1, transfers off** (after steps 2 to 5 are done and `check-allowlist` prints `VALID`): Q1 to Q9 and Q14. Here Q8 must show recipient B as verified and Q9 recipient C as not verified; "Review transfer" must still say transfers are disabled.
2. **Enable for the QA run** (section D): `transfers.enabled: true` and `ownerReview` with the printed digest, until `wallet:config:testnet` prints `ENABLED_FOR_USER_CONFIRMED_TESTNET_TRANSFERS`.
3. **Phase 2, transfers on:** Q10 to Q13, with the smallest practical amount (for example `0.00000001` TMTEST, one base unit) to recipient B, once per wallet. You approve each transaction in your own wallet.
4. **Decide:** if every step passed, leave transfers on for testnet. If any step failed, set `transfers.enabled: false` again at once and record what failed.

### Deployment record (filled in as each step really happened)

| Item | Value | Status |
|---|---|---|
| Deployer (owner's MetaMask "Account 16", test account) | `0x9fd2044f102A433492b7a020de60D52BedbbE8B4` | done |
| Network | BSC Testnet, chain 97 (the owner approved MetaMask's switch request for app.remix.live) | done |
| TMTEST contract address (chain 97) | `0x6A39ebbd7f8fcA3e8f47617437260a5A3CCDAeEF` (equals CREATE(deployer, nonce 0)) | **deployed 2026-12-20 09:00:54 UTC** |
| Deployment transaction | `0xceeb906437838e98609bb38be93391ea9c4b2462d10217854a179e040b4eae1e`, block 149549283, status success, gas used 381,285 at 1 gwei (0.000381285 tBNB) | done; approved by the owner in MetaMask |
| How it was deployed | Remix (app.remix.live, where remix.ethereum.org redirects) in the owner's Chrome via a browser-automation extension; source pasted from `contracts/TapeMindTestToken.sol` and checked by SHA-256 in the page; compiler 0.8.24+commit.e11b9ed9, optimizer 200, paris; Deploy pressed in Remix, the owner confirmed in MetaMask | done |
| BscScan Testnet source verification | "Source Code Verified (Exact Match)", v0.8.24+commit.e11b9ed9, optimization yes 200, paris; submitted by Remix's automatic verification (Sourcify also reported success). Source unit name is Remix's `contract-e76a99cefe.sol`; licence shows -NA- on BscScan though the source says MIT | **verified** |
| Read back (on-chain `eth_call` through MetaMask) | name `TapeMind Test Token - NOT BEM`, symbol `TMTEST`, decimals `8`, totalSupply `100000000000000`, deployer balance `100000000000000` | **matches** |
| Runtime code | 1,402 bytes; everything except the 51-byte metadata trailer is byte-identical to this build's local solc 0.8.24 compile | matches |
| Config fields filled after verification | `token.contract`, `token.source` (BscScan page), `verification.tokenContract` | done |
| Allowlist public key (`publicKeyHex`) | `0xdffbcc428022a16317322fc339e7cbcd30a8d60d4294786401e3cd9fd210e31c` (Ed25519; key pair made by the owner with OpenSSL in `~/tapemind-keys` on their own computer; only the public PEM was shared) | **done 2026-12-20** |
| Allowlist (sequence 1) | Recipient: wallet B `0x1452cB27FaE929923Fd8A2Ed3496D15Ab57B6b7E` only; chain 97; token TMTEST; issued 2026-12-20T10:07:00Z, expires 2026-12-27T09:07:00Z. `to-sign.bin` SHA-256 `9c350ccbaaab0050a02ba45ccaf27040ac6a9a06228179ce0db039ba1c335cc0` (checked by the owner before signing); signed by the owner on their own machine with `openssl pkeyutl -sign`; signature checked against the public key by `allowlist-assemble` | **signed** |
| Allowlist hosting and `check-allowlist` | `https://raw.githubusercontent.com/meftaa/tapemind-mvp/main/allowlist/bsc-testnet-allowlist.json` (owner's repo, historical reference a1feeb6, current history ff300fa; also shipped at `allowlist/bsc-testnet-allowlist.json`). Hosted copy downloaded and byte-identical (SHA-256 `f704de2fd503ad7ccb61e980e23afc99fb45d02764ea4a0e665538f94f7a5001`); served with `Access-Control-Allow-Origin: *`; `check-allowlist` on the hosted copy prints **VALID** (document digest `0xd7769ef5c57cfd28ed4316fa67258207da866123991a0596cacc8bc5d7ee14fa`). **Renew before 2026-12-27 09:07 UTC** (new list with `sequence: 2`). | **hosted, VALID** |
| Phase 1 QA (MetaMask) | 2026-12-20, owner's Chrome, page served locally (`node scripts/serve.js`, 127.0.0.1:5173). Pass: Q1, Q2, Q2b (REJECTED_BY_USER), Q3 (ACCOUNT_CHANGED), Q4 (chain 312: wrong-network text, recipient CHAIN_MISMATCH, no switch prompt), Q6 (access removed → WALLET_LOCKED_OR_ACCESS_REMOVED), Q7, Q8 (wallet B VERIFIED from the hosted allowlist), Q9, Q14 (5 min idle + reload). Q5 (optional) not run. Found and fixed: testnet page labels said BEM; Disconnect showed "No wallet selected" instead of DISCONNECTED_BY_USER; config text claimed values were missing. | **pass (MetaMask)**; Bitget not run |
| Phase 2 QA (MetaMask) | Q9 with transfers on: refused (NOT_VERIFIED). Q10: confirmation screen values all correct. Q13: `0x0beca8814909c63b5c832666221442158527fc44a53a69ef86514ec7f79cdf3f`, block 149563128, **Success**, exactly 0.00000001 TMTEST (1 base unit) from `0x9fd2…E8B4` to wallet B `0x1452…6b7E`, via the TMTEST contract, 0 BNB value; fee 0.000051332 tBNB (page estimate showed 0.0000051725, wallet used 1 gwei: estimate only). Q12: expired preview refused, no wallet prompt; a script (untrusted) click was also refused. Q11: rejected in MetaMask → "Nothing was sent", confirm disabled. BscScan lists only 2 TMTEST transactions (deploy + this transfer). | **pass (MetaMask)**; Bitget not run |
| `transfers.enabled` | `true`, `ownerReview` digest `0xb31ba28df8b96967932c3c9c16bd80889cef8a134f63a596803ad494520e45a4` (owner approved in chat, 2026-12-20); `wallet:config:testnet` prints ENABLED_FOR_USER_CONFIRMED_TESTNET_TRANSFERS | **on, BSC Testnet only** (mainnet disabled in code) |

## Final owner checklist (BSC Testnet)

Historical build milestones before deployment

- [x] Testnet mode pinned to chain 97; mainnet disabled in code; other chains refused.
- [x] Testnet config filled with the owner's network choice and safe defaults; deployment-dependent values `null`; `transfers.enabled: false`.
- [x] TMTEST source ready: fixed supply 1,000,000, 8 decimals, no constructor input, no owner powers; compiled and exercised in a local in-memory EVM outside the project.
- [x] Allowlist tooling and offline tests; `npm test` passes (see `TEST_OUTPUT.txt`).

Owner checklist with the 20 December deployment record

- [x] Test wallet on BSC Testnet with tBNB (MetaMask Account 16, 0.3 tBNB from the faucet).
- [x] TMTEST deployed (owner approved in MetaMask, 2026-12-20).
- [x] Source verified on BscScan Testnet (Exact Match) and values read back.
- [x] `token.contract`, `token.source`, `verification.tokenContract` filled.
- [x] Make the allowlist key, sign the list, host it, fill `publicKeyHex` and `documentUrls`, get `VALID` (step 5). Done 2026-12-20; `npm test` 972/972 twice after the config change.
- [x] `npm test`, then Phase 1 QA with transfers off (step 6). MetaMask passed 2026-12-20; Bitget still to run.
- [x] `npm run wallet:config:testnet`: no missing value; set `transfers.enabled: true`; add `ownerReview` with the printed digest; run it again until it prints `ENABLED_FOR_USER_CONFIRMED_TESTNET_TRANSFERS` (section D). Done 2026-12-20.
- [x] Phase 2 QA (Q10 to Q13) with one base unit of TMTEST per wallet; keep transfers on only if everything passed, otherwise set them back to `false`. MetaMask passed 2026-12-20 (transfers kept on); Bitget still to run.
- [x] Fill the deployment record.
- [ ] Renew the allowlist (sequence 2) before 2026-12-27 09:07 UTC, or transfers stop verifying wallet B.
- [ ] Optional: repeat Q1–Q14 with Bitget Wallet only enabled.

## How testnet mode is isolated

- **Separate file and page.** Testnet values live only in `src/wallet/testnet-config.js` (`mode: 'testnet'`); production values in `src/wallet/config.js` (`mode: 'production'`). The testnet page is `src/web/wallet-testnet.html` (`data-wallet-mode="testnet"`, marked TESTNET ONLY). The page can only choose between these two fixed configs; no URL parameter or setting chooses or changes a config.
- **Refused chains.** Testnet mode refuses chain ID 1 (Ethereum mainnet, from the EIP-155 chain ID table) and 56 and 196 (BNB Smart Chain and X Layer, the live networks in `src/core/networks.js`), in the config, in the recipient check and at the connected wallet, before and after preparation. This list is a backstop, not a list of every mainnet: the owner must also declare the test network with an official source (`network.isTestnet: true`, `network.officialSource`), and the wallet must be on exactly the configured chain.
- **No overlap with production.** Testnet mode refuses a chain ID, token contract, registry or allowlist key equal to the production config's.
- **Not reusable for production.** The owner-review digest covers `mode`, so a testnet review never matches a production config, and production is disabled in code regardless.
- **Same fail-closed rules.** Verification, confirmation and the single wallet request work exactly as described in `docs/WALLET.md`. Only `VERIFIED` is eligible. "Verified" means only that the configured source lists this exact address for this exact chain at the time shown: it is **not** identity or KYC, not a legal status, and not a guarantee that the recipient is trustworthy.

## Owner configuration checklist (fill in `src/wallet/testnet-config.js`)

Do not take any value below from TapeMind, from this document, from an AI, from a social post or from a search snippet. Take each from its primary source and check it as described. Leave a field `null` if in doubt; the tool then stays off.

### A. Test network

| Field | What to supply | How to check it independently |
|---|---|---|
| `network.name` | The test network's name as its official docs give it. | Official docs page. |
| `token.chainId` and `verification.chainId` | The test network's chain ID (same number in both). | (1) the official docs page; (2) the chain ID your wallet shows after you add the network yourself from those docs. Both must match. It must not be 1, 56 or 196, or the production chain. |
| `network.officialSource` | https URL of the official docs page that gives this chain ID **as a test network**. | Open it yourself; check the domain belongs to the network's operator. |
| `network.isTestnet` | `true`, once you have confirmed the above. | — |
| Official RPC | The RPC URL(s) the official docs list for this test network. Used in your wallet (you add the network there yourself) and, if you choose the registry source, in `verification.rpcUrls` (https only). | Official docs page. TapeMind never adds or switches networks in the wallet. |

### B. Owner-deployed test token (NOT BEM)

TapeOut says there is no official public BEM testnet, so the testnet flow is validated with a token the **owner deploys themselves**. It is **not BEM**, has no value and must never be presented as BEM. The recorded deployment is already in use on chain 97. Do not redeploy it for this check.

**The reviewed source:** `contracts/TapeMindTestToken.sol` (SHA-256 `022d848e87d8fd6e387bd40799c21b7ac074a98064d1205877f6c1faf4f6c684`). Name `TapeMind Test Token - NOT BEM`, symbol `TMTEST`, 8 decimals (the same as TAP-11 BEM, so amounts behave alike). **Fixed supply of 1,000,000 TMTEST** (`100000000000000` base units), a constant, all credited to the deploying account once in the constructor, which takes no arguments. It has no owner, no minting after deployment, no burning, no pause, no blocklist, no upgrade, no proxy, no `delegatecall`, no `selfdestruct` and does not accept the native coin. It is not audited; it is for test networks only.

**What was checked in this build (offline, outside the project):** compiled with solc-js `0.8.24+commit.e11b9ed9` (optimizer on, 200 runs, `evmVersion: paris`): no errors or warnings; ABI `allowance, approve, balanceOf, decimals, name, symbol, totalSupply, transfer, transferFrom`; creation bytecode 1509 bytes, runtime 1402 bytes. Then run in a local in-memory EVM (`@ethereumjs/evm` 10.2.0, no network): deployment with no arguments, `name`/`symbol`/`decimals`, `totalSupply` and the deployer's balance both `100000000000000`, an exact transfer and its event, reverts on overspend and on the zero address, `approve`/`transferFrom` and allowance reduction, refusal of native coin, no `mint`/`owner`/`burn`/`pause` function, and extra deployment data cannot change the supply. Neither tool is a project dependency. `test/wallet/testtoken.test.js` checks the source statically on every `npm test`.

**Deploy and verify:** see "Owner steps on BSC Testnet (chain 97)" above (Remix settings and BscScan Testnet verification).

| Field | What to supply | How to check it independently |
|---|---|---|
| `token.kind` | `'owner-test-token-not-bem'` (already set; the only accepted value). | Any other value keeps transfers off. |
| `token.symbol` | `TMTEST` (already set). | Explorer read of `symbol()`. Any symbol containing "BEM" is refused. |
| `token.contract` | The address you deployed, lowercase. | Your wallet's deployment record and the explorer. The known BSC and X Layer BEM addresses are refused. |
| `token.decimals` | `8` (already set). | Explorer read of `decimals()`. |
| `token.source` | The explorer page of the source-verified contract. | Open it yourself. |
| `token.nativeSymbol` (optional) | The test network's fee coin symbol, for display. | Official docs. |

### C. Recipient verification source (choose exactly one)

**C1. On-chain registry** (`kind: 'onchain-registry'`; fields listed in `docs/WALLET.md`).

1. Registry address on the **same test network**, published by whoever operates the list (`verification.source` names them).
2. Function: a view function taking one `address` and returning `bool`. Read its verified source code and confirm (a) it returns true only for approved recipients, (b) who can change the list (admin key, multisig) and how. Record that in `verification.source`.
3. Selector: `npm run wallet:tools -- selector "<name>(address)"`; compare with the method ID the explorer shows.
4. Code hash: get the runtime bytecode from **two independent places** (for example the explorer's deployed bytecode of the verified contract, and an `eth_getCode` you run yourself against the official RPC), save each as one 0x-hex string in a file, run `npm run wallet:tools -- codehash <file>` on each. Both hashes must match; put that value in `registryCodeHash`. If the registry is a proxy, the pinned code is the proxy's; record who can upgrade it.
5. Readers: `rpcUrls` (official https RPCs), `useWalletReader`, and `minAgreeingReaders`. Every configured reader must answer and agree; two independent readers are recommended.
6. `maxBlockAgeSeconds`: how old the latest block may be (1 to 3600).

**C2. Owner-signed allowlist** (`kind: 'signed-allowlist'`; fields listed in `docs/WALLET.md`). TapeOut says it has no registry or allowlist, so this is the prepared source. The owner runs it.

**What it proves, and what it does not.** A `VERIFIED` result from this source means only that **the owner listed this exact address for this exact chain and token contract**, in a signed list that is still inside its validity window. It does **not** prove who controls the address, identity, KYC, a legal status or that the recipient is trustworthy. The page shows this text next to every result from this source.

1. Decide whether this format (`tapemind-bem-recipient-allowlist/1`) and Ed25519 are acceptable. If not, stop here; another scheme needs a code change.
2. **On your own machine, outside the project folder,** create a test-only Ed25519 key pair with your own tool (for example OpenSSL 3: `openssl genpkey -algorithm ed25519 -out <your test key file>`). Never reuse a production key; TapeMind refuses a key equal to the production config's. Never put the private key in the project, a chat, an AI tool or TapeMind. TapeMind never generates, reads or stores it.
3. Export only the public key (`openssl pkey -in <your test key file> -pubout -out public.pem`), then `npm run wallet:tools -- pubkey-hex public.pem` prints `publicKeyHex`. The tool refuses a file holding a private key. Choose a key id for `issuer` (letters, digits, dot, dash, underscore).
4. Write a spec file, for example `spec.json`: `{ "chainId": <test chain>, "tokenContract": "<your test token>", "issuer": "<key id>", "sequence": 1, "issuedAt": "2026-12-20T06:00:00Z", "expiresAt": "2026-12-27T06:00:00Z", "recipients": ["0x…B"] }`. List only addresses you control or have checked yourself (account B in section E).
5. `npm run wallet:tools -- allowlist-new spec.json payload.json to-sign.bin` lowercases, sorts and de-duplicates the recipients, refuses chains 1, 56 and 196, the known BEM contracts, malformed or badly checksummed addresses and the token contract itself, and writes the exact bytes to sign.
6. Sign those bytes with your own tool on your own machine (for example `openssl pkeyutl -sign -inkey <your test key file> -rawin -in to-sign.bin -out sig.bin`).
7. `npm run wallet:tools -- allowlist-assemble payload.json sig.bin allowlist.json --pubkey public.pem` checks the signature against your **public** key and writes the document. If the signature does not match, nothing is written.
8. Fill `verification` in the testnet config (`issuer`, `publicKeyHex`, `tokenContract` = `token.contract`, `chainId`, `documentUrls`, `maxDocumentAgeSeconds`, `minSequence`, `source`), then `npm run wallet:tools -- check-allowlist allowlist.json` must print `VALID`.
9. Publish `allowlist.json` at the https URL(s) in `documentUrls`, where you control the hosting. Every copy must be identical. For each new list, raise `sequence`; raise `minSequence` in the config to refuse older lists.

### D. Approve and enable (owner only)

1. Set `transfers.enabled: true` in the testnet config.
2. `npm run wallet:config:testnet` must list no missing value and no problem. Read every value once more against its source.
3. Copy the printed digest into `ownerReview: { reviewer, reviewedOn: 'YYYY-MM-DD', configDigest }`. Run the command again: it must print `ENABLED_FOR_USER_CONFIRMED_TESTNET_TRANSFERS`. Any later edit disables transfers until reviewed again.
4. Run `npm test` and keep the output.

### E. Test-only wallet, accounts and test tokens

- Use a **separate browser profile** with only the wallet extension(s) under test, installed from the browser's official store; check the publisher.
- In each extension, create a **new wallet used only for testing**. Never import a recovery phrase that controls real funds. TapeMind never asks for a recovery phrase, private key or keystore; if anything does, stop.
- Accounts: **A** (sender and deployer: holds test fee coin and the TMTEST test token it deployed), **B** (a recipient your verification source lists), **C** (a recipient it does not list).
- Add the test network in the wallet yourself, from the official docs (A above). Check the chain ID the wallet shows.
- Test fee coin: only from the faucet named in the test network's official docs. Never buy it and never bridge from a mainnet. If a faucet asks for payment, a recovery phrase or a signature you do not understand, stop.
- Test token: only the TMTEST token that account A deployed itself (section B). It is not BEM. Never use mainnet BEM or the X Layer copy, and never call the test token BEM.
- Use only test networks. Do not switch the test wallet to a mainnet except in the optional refusal check Q5, and never hold real funds in it.

## Browser QA procedure (MetaMask, then Bitget Wallet)

Run everything yourself. TapeMind never sends automatically, never retries, never signs outside the wallet and never acts on an agent's or a background job's request. Run the whole list once with MetaMask only enabled, then once with Bitget Wallet only enabled, then Q1 with both enabled.

**Before you start:** see step 6 in "Owner steps on BSC Testnet" for the two phases (Phase 1 with transfers off: Q1 to Q9 and Q14; Phase 2 after enabling: Q10 to Q13). For Phase 2: `npm test` passes; `npm run wallet:config:testnet` prints `ENABLED_FOR_USER_CONFIRMED_TESTNET_TRANSFERS`; `npm start`; open `http://127.0.0.1:5173/src/web/wallet-testnet.html`. In Phase 2 the badge must read `TESTNET ONLY: TRANSFERS ENABLED (USER-CONFIRMED)`. Open `/src/web/wallet.html` once and check it reads `MAINNET TRANSFERS DISABLED`.

| # | Do | Expected | Fail if |
|---|---|---|---|
| Q1 | Load the page with both wallets enabled. | Both listed; nothing preselected; MetaMask shown as MetaMask, Bitget as "Bitget Wallet" (legacy namespace) or under its own reported name. No wallet popup on load. | Any popup on load; a wallet mislabelled; one preselected. |
| Q2 | Select the wallet, press Connect. Approve in the wallet. | The wallet asks only to connect / share the account. Page shows wallet, short address, network (chain ID) and "Connected". | Any signature, permission beyond account access, network-switch or token-approval prompt. |
| Q2b | Disconnect, Connect again, and **reject** in the wallet. | "Not connected (REJECTED_BY_USER)". | Connected anyway; a second prompt. |
| Q3 | Connected, change the account in the wallet (A → B and back). | Page shows the new account; any check or preview on screen is cleared. | Old account still shown; old preview usable. |
| Q4 | Change the wallet to another **test** network. | "Wrong network … TapeMind does not switch it." Review transfer is refused (WRONG_NETWORK). No switch prompt from TapeMind. | A switch prompt; a preview is produced. |
| Q5 (optional) | Switch the test wallet's view to Ethereum mainnet (send nothing), press Review transfer. | Refused: MAINNET_CHAIN_REFUSED. No wallet prompt. Switch back to the test network. | Any preview or prompt. |
| Q6 | Press Disconnect. Then connect again and lock the wallet. | "Not connected (DISCONNECTED_BY_USER)". After locking, if the wallet reports it: "Not connected (WALLET_LOCKED_OR_ACCESS_REMOVED)"; record what you see. Site access stays listed in the wallet until you remove it there. | Account still shown after Disconnect. |
| Q7 | Recipient: a typo (39 hex digits), a mixed-case address with a wrong checksum, a name such as "alice.eth". | "Malformed address" for each. | Any other status. |
| Q8 | Recipient B, press Check recipient. | "Verified by the configured source", with source, check time and block (registry) or sequence/expiry (allowlist), and the "This source" line saying what the owner list proves and does not prove. | Shown as verified without source and time; any wallet prompt. |
| Q9 | Recipient C, Check recipient, then Review transfer. | "Not verified"; Review transfer refused (RECIPIENT_NOT_VERIFIED); no fee estimate; no wallet prompt. | A preview or a prompt. |
| Q10 | Recipient B, amount e.g. `1`, Review transfer. | Confirmation screen: title `TESTNET: Send 1 TMTEST (TEST TOKEN - NOT BEM)?`, a Token line saying it is a test token and not TapeOut's BEM, mode, network name and chain ID, token contract, from (A), recipient B, status VERIFIED with source and time, exact amount and base units, estimated fee, total, expiry. Compare every value with the config and your deployment record. Press Cancel: nothing happens in the wallet. | A missing or wrong field; any prompt. |
| Q11 | Review again, press "Confirm and open my wallet", and **reject** in the wallet. | One wallet prompt; after rejecting: "You rejected the transaction in the wallet. Nothing was sent." The confirm button is disabled; no second prompt. | A retry or second prompt. |
| Q12 | Review again (small amount), wait more than 120 seconds, then Confirm. | Refused as expired; no wallet prompt. | A prompt. |
| Q13 | **One user-confirmed testnet transaction.** Review B with a small amount, check the screen, Confirm, check the wallet's own screen (test network, recipient contract = your TMTEST contract, amount if shown) and approve there. | Page shows "Your wallet signed and submitted the transaction" and a hash. On the test network's explorer: one TMTEST transfer from A to B for exactly that amount. Do this once per wallet. | A second transaction; wrong amount, token or recipient; any mainnet activity. |
| Q14 | Leave the page open, connected, for 5 minutes; reload it. | Nothing happens by itself: no prompt, no transaction. | Anything sent or prompted without your click. |

**Record for each run:** date and time (UTC); OS and version (Windows or other); browser and version; wallet extension and version; ZIP SHA-256; `node -v` and `npm -v`; test network name and chain ID; result of each step (pass/fail, with a screenshot for Q2, Q10, Q11, Q13); the Q13 transaction hash and explorer link; anything unexpected.

**Pass:** every step as expected for both wallets. Any failure: stop, keep the screenshot, report it. Do not try to work around it.

## Choices only the owner can make

1. **Test network:** made, BSC Testnet (chain 97), 2026-12-20.
2. **Supply and deployer:** made, fixed 1,000,000 TMTEST to whichever test wallet the owner connects when deploying.
3. **Deploying** in Remix (or another tool you trust) and **verifying** the source on BscScan Testnet: yours to do.
4. **The allowlist key:** generating it, where it is kept and who may sign with it. On your own machine only.
5. **The allowlist contents and window:** which recipient addresses, `sequence`, `issuedAt`, `expiresAt` (defaults: sequence 1, at most 7 days).
6. **Where the allowlist is hosted** (one or more https URLs you control).
7. **Enabling:** `transfers.enabled` and the `ownerReview` record (section D), after reading every value against its source.

## What remains before any mainnet decision

See the [readiness matrix](../MAINNET_READINESS.md). Review the [public chain evidence](BEM_CANONICAL_CHAIN.md), resolve remaining source and governance questions, complete applicable owner checks and obtain independent review. Only the owner can decide in writing once all prerequisites pass. Production stays disabled.
