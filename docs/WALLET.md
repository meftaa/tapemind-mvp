# Existing-wallet connection and BEM recipient preflight

**Production transfers remain disabled in code.** `PRODUCTION_TRANSFERS_PERMITTED_IN_CODE = false` and the production BEM fields stay unset. The owner-reviewed [testnet configuration](../src/wallet/testnet-config.js) enables only user-confirmed TMTEST transfers on BSC Testnet (chain 97). TMTEST is a test token, never BEM.

The older mock-only and unconfigured testnet descriptions predate the deployment record in [WALLET_TESTNET.md](WALLET_TESTNET.md). Deployment, explorer verification and MetaMask QA on 20 December 2026 are owner-reported, not run here. Recheck this revision with [TESTNET_OPS.md](TESTNET_OPS.md) and see the [control review](SECURITY_REVIEW.md) for local evidence and remaining limits.

This feature is **separate** from circuit verification, the Watcher, the candidate generator, the Arena and the TapeMind OS sandbox runtime. None of those imports it, and it imports none of them (it uses only the pure helpers `src/core/keccak.js`, `src/core/hex.js` and the read-only client `src/core/rpc.js`). Static tests enforce both directions (`test/wallet/separation.test.js`).

## BEM identity and intended chain (owner decision 2026-12-19; TapeOut reply 2026-12-20)

- **Token identity (owner decision):** BEM means TapeOut's BEM, not any other token with that name.
- **Intended chain (owner decision):** the owner's wallet flow is intended for BEM on **BNB Smart Chain**. This records the owner's intent only. It is **not** an independent confirmation of TapeOut's canonical BEM deployment, and it fills no configuration value.
- **Official status: UNRESOLVED.** TapeOut's own sources (read-only research, 2026-12-19, TAPs main `527477e`, TapeKit main `ebf861b`, TapeTape main `0842f99`) list BEM on BNB Smart Chain (TAP-11, still a Draft; TapeKit and TapeTape code) and a different BEM address on X Layer (TapeTape code and config only, said to be checked through a "BEM cross-chain bridge" whose full address is not published). TapeKit code comments say BEM is only on BNB Smart Chain. No TapeOut source explains which deployment is canonical or what the X Layer token's status is. This stays unresolved until TapeOut confirms it officially.
- **TapeOut's reply (received 2026-12-20, pasted by the owner): the team's word, not proof.** The team says BNB Chain is canonical; BSC BEM is `0x5ce033B2bFCa3Af30b3e8C8457DeaF776A8b695a` with 8 decimals, 21M max supply and about 7,200/day emission halving about every 4 years; Proof-of-Dance mining runs only on BNB Chain and the mining contract is sealed (owner zeroed); X Layer BEM `0x60e62efa9405d6873c5deabd4e6cc91c25363952` is a 1:1 LayerZero lock-and-mint copy through the official site since early October 2026, burned on X Layer to unlock on BNB Chain, with contracts said to be source-verified on both explorers; there is no official public BEM testnet and no recipient allowlist or registry. The reply says it is "based on public protocol info". **Not confirmed:** the bridge's control (the team cites "community on-chain analysis" of a 3-of-5 multisig, ownership not renounced, and says to verify it yourself; no multisig address or signers given), the BSC adapter address `0xa84B8D3893De6e9922f2B29bE1e1b115845F5E72` (not confirmed), and the BSC token's `owner()` and upgradeability (not answered). The links the team gave (tapeout.net, tapeout.link/guide/bem-mining, tapeout.link/guide/quick-reference, bembsc.net) were **not opened**. TapeMind has checked none of this on a chain or an explorer. The full table is in `docs/WALLET_TESTNET.md`.
- **Official status: team-stated, not independently confirmed.** The team's statement that BNB Chain is canonical matches TAP-11 (Draft) and TapeKit, and is recorded as the team's word. It fills no production value: production stays disabled in code.
- **Effect on the code.** Testnet mode now accepts only an **owner-deployed test token that is not BEM** (`token.kind: 'owner-test-token-not-bem'`; reviewed source `contracts/TapeMindTestToken.sol`, symbol `TMTEST`), refuses any test-token symbol containing "BEM", and refuses both BEM addresses above as a test token (`KNOWN_BEM_CONTRACTS` in `src/wallet/config.js`, listed only so they can be refused). The prepared recipient source is the owner-signed allowlist, with new offline tools to build and assemble it. Production BEM deployment values stay `null` and the code keeps production transfers disabled. Testnet mode refuses BNB Smart Chain mainnet (chain 56) and X Layer (chain 196) in any case.
- **Test network (owner choice, 2026-12-20).** Chain 97 uses tBNB for fees. The TMTEST configuration specifies 8 decimals and contract `0x6A39ebbd7f8fcA3e8f47617437260a5A3CCDAeEF`. The active testnet review covers a signed allowlist, a maximum age of seven days and minimum sequence 1. See [TESTNET_OPS.md](TESTNET_OPS.md) for renewal and review steps.
- **Clarification request:** the GitHub issue to TapeOut was approved by the owner but has **not** been posted from this build (blocked by a permission check). The team's reply above reached the owner by another route. The open questions are the bridge multisig, the adapter and the BSC token's owner and upgradeability.

## Files

| File | What it does |
|---|---|
| `src/wallet/address.js` | Strict address and chain ID parsing (EIP-55 checksum, zero address refused). |
| `src/wallet/providers.js` | Finds browser wallets (EIP-6963, Bitget's `window.bitkeep.ethereum`, generic `window.ethereum`) and lets the user choose. |
| `src/wallet/connection.js` | Connects one chosen wallet with the minimum permission; tracks account/network changes; explicit disconnect; read-only reader. |
| `src/wallet/config.js` | Production (mainnet) configuration, all `null`, transfers disabled in code; refused mainnet chain list; accepted test network list (97 only); evaluation of both modes. |
| `src/wallet/testnet-config.js` | Reviewed TMTEST configuration on chain 97, including the recipient verification source. |
| `src/wallet/verification.js` | Recipient verification against the owner-configured source; deterministic and fail-closed. Each result carries `meaning` and a source-specific `sourceMeaning`. |
| `src/wallet/allowlist-build.js` | Offline builders for the owner-signed allowlist: payload from the owner's spec (lowercase, sorted, unique; refuses mainnet chains and BEM contracts) and document assembly from the owner's signature. No key, no network. |
| `contracts/TapeMindTestToken.sol` | Fixed supply of 1,000,000 TMTEST with 8 decimals. The deployment record is in [WALLET_TESTNET.md](WALLET_TESTNET.md). |
| `src/wallet/transfer.js` | Transfer preflight, user confirmation, and the one user-confirmed send through the wallet. |
| `src/wallet/view.js` | Plain-text view models for the page (tested). |
| `src/wallet/ui.js`, `src/web/wallet.html`, `src/web/wallet-testnet.html`, `src/web/wallet.css` | The separate wallet pages (production page: mainnet disabled; testnet page: `data-wallet-mode="testnet"`, marked TESTNET ONLY). The two pages use separate fixed configurations. |
| `scripts/wallet-config.js` | `npm run wallet:config` (production: always disabled in code) and `npm run wallet:config:testnet` (what the testnet config still needs, and its review digest). |
| `scripts/wallet-tools.js` | Offline owner helpers: function selector, code hash of saved bytecode, `allowlist-new`, `allowlist-assemble` (checks the signature with a public key), canonical allowlist payload, public-key and signature hex, offline allowlist check. Refuses private key files. |
| `test/wallet/*.test.js`, `test/wallet/mocks.js` | Offline wallet tests (testnet mode in `testnet.test.js`; test token and allowlist tools in `testtoken.test.js`; BSC Testnet chain pinning, token config, safeguards and production isolation in `bsc-testnet.test.js`) with mock wallets, mock readers and test-only Ed25519 keys. |

Open the pages with `npm start`, then `http://127.0.0.1:5173/src/web/wallet-testnet.html` (testnet) or `/src/web/wallet.html` (production, mainnet disabled).

## Feature 1: connect an existing wallet

TapeMind never creates, imports or holds a wallet. No seed phrase, private key, keystore or signing key is asked for or accepted; the wallet keeps custody and makes every signature.

**Wallet detection** (`buildWalletList`, `watchWallets`). Nothing is requested from any wallet while detecting.

| Route | How it is labelled | Source |
|---|---|---|
| EIP-6963 announcement with rdns `io.metamask`, from exactly one provider | MetaMask, a display hint | MetaMask [main extension build setting](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/development/build/set-environment-variables.ts#L128-L130), [announcement](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/app/scripts/inpage.js#L116-L120), [provider test](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/test/e2e/provider/eip-6963.spec.js#L58-L62) |
| `window.bitkeep.ethereum` | Bitget Wallet, a display hint | Bitget [FAQ §2](https://web3.bitget.com/en/docs/resource/faq) and [EVM guide](https://web3.bitget.com/en/docs/connect/mainnet/evm) |
| Any other EIP-6963 announcement | its self-reported name plus its rdns, as "other wallet" | EIP-6963 |
| `window.ethereum` not already found above | "Unidentified browser wallet (window.ethereum)", **never** MetaMask, even if `isMetaMask` is set | other wallets set that flag too |

- Bitget's EIP-6963 `rdns` value was not found in Bitget's docs, so a Bitget EIP-6963 announcement shows under its own self-reported name, not the "Bitget Wallet" label. The same provider object is listed once.
- [EIP-6963](https://eips.ethereum.org/EIPS/eip-6963#rdns) treats rdns as self-reported. A documented identifier says what the extension publishes. It cannot authenticate the extension installed on this machine.
- Refused: malformed announcements; two different providers with the same `uuid` (both dropped); two different providers claiming `io.metamask` (neither gets the label). Icons are kept only as `data:image/...` URIs and shown with `<img>`; control and direction-override characters are removed from names.
- With several wallets, nothing is selected by default; the user chooses, then presses Connect.

**Permissions** (`createWalletConnection`).

- Connect sends exactly one permission request, `eth_requestAccounts`, then reads `eth_chainId`. Nothing is requested on page load.
- After that, the wallet is used only through a read-only reader that allows `eth_chainId`, `eth_blockNumber`, `eth_getBlockByNumber`, `eth_getCode`, `eth_call`, `eth_estimateGas`, `eth_gasPrice`. Every signing, permission, chain-switching, chain-adding, asset-watching, encryption-key and raw-transaction method is refused before it reaches the wallet (tested).
- The page shows the wallet label, a shortened account (`0xAbCd…1234`), the chain ID and the connection state.
- **Account change, network change, wallet `disconnect` event, empty account list, malformed account or chain:** the connection's generation changes and everything checked or prepared before it is discarded; an empty or malformed answer disconnects.
- **Disconnect** forgets the account and chain in TapeMind and stops listening. EIP-1193 gives sites no standard way to revoke the wallet's own site permission; remove it in the wallet if you want to.
- **Wrong network:** TapeMind explains the mismatch ("Your wallet is on chain X; BEM is configured on chain Y. Switch the network in your wallet if you want to continue. TapeMind does not switch it.") and never calls a chain-switch or chain-add method. With no configured BEM chain it says it cannot judge the network.

## Feature 2: automatic BEM recipient verification before a send

"Automatic" means the preflight runs the check itself, every time, before a transfer can be prepared and again just before the send. It never sends anything by itself.

**What "verified" means.** Only that the owner-configured verification source lists this exact recipient address for this exact chain (and, for a signed allowlist, this token contract), checked at the time shown. It is **not** identity or KYC, **not** a legal status and **not** a guarantee that the recipient is trustworthy. Display names, social profiles, transaction history, address format, wallet labels and unconfigured APIs are never used.

**Statuses.** Only `VERIFIED` is eligible. Everything else blocks transaction preparation.

| Status | When |
|---|---|
| `VERIFIED` | The configured source lists the exact address, every reader agrees, data is fresh. |
| `NOT_VERIFIED` | The source answers clearly that the address is not listed. |
| `MALFORMED_ADDRESS` | Not `0x` + 40 hex digits, whitespace around it, bad EIP-55 checksum, or the zero address. The source is not contacted. |
| `NOT_CONFIGURED` | No valid owner-provided source (the case in this package). |
| `CHAIN_MISMATCH` | The wallet's chain differs from the source's (or token's) chain. |
| `UNAVAILABLE` | A reader or document could not be reached, or the browser cannot check Ed25519 signatures. One attempt each; no retry, no other endpoint. |
| `STALE` | Block older than the configured limit; allowlist expired, too old, or older than the owner's minimum sequence. |
| `CONTRADICTORY` | Readers disagree on the answer or on a block hash; allowlist copies differ. |
| `UNTRUSTED` | Reader on another chain; no code or a different code hash at the registry; bad, foreign or wrong-key signature; document for another chain, token or issuer; malformed or unsorted list. |
| `UNCERTAIN` | Answer is not a clean bool word, the call reverted, a block or document is dated in the future, a malformed block. |

Every result records the chain ID, the normalised recipient, the source (kind, registry address or issuer key id, owner's description), the check time, the block number and hash per reader (registry) or the sequence, issue and expiry times (allowlist), the reasons, and a `bindingDigest` over all of it. The same inputs give the same result; nothing is cached, and no argument, flag, label or "cached result" can turn a result into `VERIFIED` (tested).

**Source kind A: owner-specified on-chain registry** (`kind: 'onchain-registry'`).

```js
verification: {
  kind: 'onchain-registry',
  chainId: <OWNER>,                       // must equal token.chainId
  registry: '<OWNER: lowercase 0x registry address>',
  registryCodeHash: '<OWNER: keccak256 of the registry runtime code, 0x + 64 hex>',
  functionSignature: '<OWNER: name(address)>',   // a view function taking exactly one address
  selector: '<OWNER: first 4 bytes of keccak256(functionSignature)>',
  returns: 'bool',                        // only bool is accepted
  maxBlockAgeSeconds: <OWNER: 1..3600>,
  rpcUrls: ['<OWNER: https RPC URL>', ...],      // independent readers; may be empty
  useWalletReader: <OWNER: true|false>,  // also read through the connected wallet
  minAgreeingReaders: <OWNER: 1..10>,     // readers that must all answer and agree
  source: '<OWNER: who operates the registry and where this is published>',
}
```

Per reader, once each: `eth_chainId` must equal the configured chain; the latest block is read and pinned; `eth_getCode` at that block must hash to `registryCodeHash`; `eth_call` of `selector + address` at that block must return exactly one 32-byte word equal to 0 or 1. Every reader must succeed; all must agree; two readers reporting the same block number with different hashes is `CONTRADICTORY`. RPC URLs use the existing read-only client with `maxRetries: 0`.

**Source kind B: owner-signed allowlist** (`kind: 'signed-allowlist'`).

```js
verification: {
  kind: 'signed-allowlist',
  chainId: <OWNER>,
  tokenContract: '<OWNER: must equal token.contract>',
  issuer: '<OWNER: key id>',
  publicKeyHex: '<OWNER: Ed25519 public key, 0x + 64 hex>',
  documentUrls: ['<OWNER: https URL>', ...],     // every copy must be identical
  maxDocumentAgeSeconds: <OWNER: 60..2678400>,
  minSequence: <OWNER>,                   // older lists are refused as STALE
  source: '<OWNER: who signs the list and where it is published>',
}
```

Document format (`tapemind-bem-recipient-allowlist/1`):

```json
{
  "format": "tapemind-bem-recipient-allowlist/1",
  "payload": { "chainId": 0, "tokenContract": "0x…", "issuer": "key id", "sequence": 0,
               "issuedAt": "YYYY-MM-DDTHH:MM:SSZ", "expiresAt": "YYYY-MM-DDTHH:MM:SSZ",
               "recipients": ["0x… lowercase, sorted, unique"] },
  "signature": { "alg": "Ed25519", "keyId": "key id", "value": "0x + 128 hex" }
}
```

WebCrypto verifies the Ed25519 signature over the canonical JSON payload. Unavailable verification returns `UNAVAILABLE`. The owner signs on their own machine. The shipped configuration accepts a single signed document per URL. An optional `renewal: "overlap-v1"` policy requires a separate owner review and a pair of signed documents at every configured URL. See [TESTNET_OPS.md](TESTNET_OPS.md) for the exact file format, activation boundary and replay limits.

**What an owner-signed allowlist proves.** Only that the owner listed this exact address for this exact chain and token contract, in a signed list that is still valid. It does not prove who controls the address, identity, KYC or that the recipient is trustworthy. Every result from this source carries that text as `sourceMeaning`, and the page shows it.

## Transfer safety

1. **Preflight** requires a connected wallet on chain 97, a reviewed and enabled testnet configuration, an exact positive decimal amount and a verified recipient. The code checks `eth_chainId` before and after reading fees. Fee inputs must be positive hexadecimal quantities and the product of the gas limit (110% of the estimate rounded up) and price must fit in 256 bits. The preview is frozen, tied to this connection and usable once for at most 120 seconds.
2. **Confirmation screen** (`describeConfirmation`): network, token contract, from, recipient, recipient status with source and check time, exact amount (and base units), estimated fee (estimate × price) and maximum fee (gas limit × price) in the native coin and gwei, total ("amount + about fee, at most max fee"); for the owner test token the title and a Token line say `TEST TOKEN - NOT BEM`, expiry. The fee is an estimate; the wallet's own screen shows the final fee.
3. **User confirmation** checks a trusted click event in the confirmation handler and active browser user activation when available. The separate wallet prompt remains the owner’s final decision.
4. **Send** requires the same connection, account and generation. The code verifies the recipient again. Any change in signed sequence or payload digest requires another preview. After a fresh network read the code checks the configuration digest, owner review, time limits and evidence again. It then requests one `eth_sendTransaction` with the reviewed sender, token contract, encoded recipient and amount, zero native value and the displayed gas limit and gas price. The owner checks the final network, amount and fees in the wallet. There is no retry. Check wallet activity after an unknown outcome. See W14 in [DEFECT_LEDGER.md](DEFECT_LEDGER.md).

There is no automatic, scheduled, agent-initiated or background send, and no bypass flag. No TapeMind OS role (Guardian, Evolver, RSI, Executor or any other) can import this code or hold a wallet, signing, transaction, funds or payment capability (`live.*` capabilities can never be granted; tested). TapeMind never asks for token approvals.

## Owner-provided values still required

**Mainnet / production:** none are being collected. Production transfers are disabled in code and stay so until the owner's separate written approval after the testnet results and a security review; that would need a reviewed code change, not a config edit.

**Testnet:** the exact list, with how each value is checked independently, is in [`docs/WALLET_TESTNET.md`](WALLET_TESTNET.md) ("Owner configuration checklist"). In short: the test network's name, chain ID and official source; the owner-deployed test token (`token.kind: 'owner-test-token-not-bem'`, its symbol, contract, decimals and explorer page; never BEM); one verification source on that test network; `transfers.enabled = true`; and an `ownerReview` whose `configDigest` matches exactly those values (`npm run wallet:config:testnet`). The digest is a local consistency marker tying the review to these values, mode included; it is not a signature and does not authenticate who edited the file. Testnet mode refuses chain IDs 1, 56 and 196 and any value shared with the production config.

## Gates and roles

This is a human-initiated, human-signed wallet feature. It is not a TapeMind OS role and not the restricted executor. In `docs/ROADMAP.md` it sits under Gate 4 as a separate human path, with no gate status changed: Gate 2 stays COMPLETE only for the 4-bit `amount <= cap` local scope; Gate 3 is not accepted; Gate 4 live execution stays disabled (role 45 Executor remains simulation-only and cannot reach this code). Related roles, all unchanged: 44 Chain Agent (read-only chain adapter; this feature has its own read-only reader), 45 Executor, 46 Gas Fee (fee display here is not that role), 59 BEM Treasury (concept; this feature holds no treasury, no custody and makes no payout), 3 Guardian and 8 Emergency Stop (not wired to this feature; they cannot approve or send through it).

## Tests and commands

```
npm test                      # whole suite, includes test/wallet
npm run test:wallet           # wallet tests only
npm run wallet:config         # production status: always PRODUCTION_DISABLED_IN_CODE (exit 3)
npm run wallet:config:testnet # testnet status, missing values and review digest (exit 3 while off)
npm run wallet:tools -- selector "name(address)"   # also codehash, allowlist-new, allowlist-assemble, allowlist-payload, pubkey-hex, sig-hex, check-allowlist
```

Offline tests use mock providers, fixed times, local fixtures and the already signed testnet documents. No live wallet or chain is required. See [SECURITY_REVIEW.md](SECURITY_REVIEW.md) for exactly what was checked.

**Remaining owner checks** include testing this revision on Windows and verifying the behavior of the installed wallet extensions. Prior browser results refer to an earlier build.
