# Wallet and local server control review

**22 December 2026 · Demo wallet hold.** Do not connect or sign on the demo. The [origin review](review/metamask/UPDATE.md) is open. The [W14 type-2 replay](../tools/receipt/README.md) compares existing evidence only. The confirmation is owner-reported, not run here. The exact wallet observations and receipt-block runtime are missing. No repeat transfer is requested. See [later metadata](review/token/metadata.md) and [design-only spending controls](LIMITS_DESIGN.md).

**Internal review, not an external audit.** The independent security sign-off remains **BLOCKED**. The checks here cover stated controls, offline wallet behavior, local HTTP responses and source references. They do not establish the absence of Critical or High findings. No independent severity assessment, live extension testing or live transaction was performed in this review. Production remains disabled.

## What needs protection

| Asset | Actors and trust boundary | Control and remaining responsibility |
|---|---|---|
| Owner intent, account and test fee balance | Owner → page → selected wallet | The preview binds the account, connection and amount. The owner must check the network, token, amount and fees again in the wallet. Only the wallet controls signing. |
| Recipient authorization | Owner → signed public files → HTTPS host → browser | Verify the signed payload, current validity and binding. Only the owner can sign a new list. A host can withhold data. The browser relies on its clock. |
| Network and fee accuracy | Wallet or RPC reader → browser | Read the wallet network again. Validate response types and enforce independent configured checks where available. The page cannot establish that a provider is truthful. |
| Code and settings | Repository maintainer and hosting service → browser | Configuration digests detect settings drift. The owner must review code and published content separately. The digest excludes the review record and cannot authenticate an editor. |
| UI and simulation output | Local HTTP listener → browser | Restrict the listener, check HTTP headers, serve read-only data and render text. The host operating system and installed extensions remain trusted components. |

The assets exclude custody. TapeMind holds no owner signing material. The OS sandbox and its Emergency Stop are separate from a user operating a browser wallet. They cannot cancel an existing wallet request.

## Control priorities and results

Priorities below reflect the importance of the requested control. They are not ratings of discovered vulnerabilities. The final severity assessment is outstanding.

| Priority | Requirement and reason | Local implementation and evidence |
|---|---|---|
| Critical | Production transfers must stay disabled on every page. | `src/wallet/config.js` keeps `PRODUCTION_TRANSFERS_PERMITTED_IN_CODE = false`. Only testnet mode and chain 97 can pass. The existing `test/wallet/separation.test.js` enforces a single wallet request site and UI path. `test/wallet/bsc-testnet.test.js` and `preconditions.test.js` require no transfer request for 1, 56 or 196. |
| High | Network and connection must still match after a user reviews the transfer. | `src/wallet/transfer.js` binds the review to a connection object, checks event generation and reads `eth_chainId` before and after fee estimation and after the final recipient check. The tests cover refusal, absence of a fresh read and a successful mock on 97. |
| High | The reviewed evidence must still be current at the last decision. | A fresh signed-list check must match the reviewed sequence and payload digest. A change in either direction requires a new preview. Final checks cover the next activation, expiry, maximum age, configured registry freshness, the 120-second review window and the owner-reviewed config. See `test/wallet/preconditions.test.js` and `renewal.test.js`. |
| Medium | Fee display and the request must refer to the same quantities. | Reject unusable RPC quantities and a maximum fee outside 256 bits. The existing `transfer.test.js` checks gas headroom, price and single use. The wallet can choose different fees. W14 still needs the owner’s test in [TESTNET_OPS.md](TESTNET_OPS.md). |
| Medium | Keep the development UI on this machine. | `scripts/serve.js` binds to 127.0.0.1. Requests need the listener's actual port and a loopback Host. When Origin is supplied it must match the local HTTP origin. Responses request same-origin resource use. See `test/local-serving.test.js` and `test/server.test.js`. |
| Medium | Render extension data as display text. | Wallet UI and language translation use text nodes. The separation tests exclude inline handlers and dynamic HTML insertion in wallet code. The CSP restricts scripts to the same origin and disallows framing. Static checks cover selected patterns only. |
| Low | Keep provider references and user-facing names current. | The primary source for `io.metamask` is recorded in `src/wallet/providers.js`. The Bitget legacy route is documented. A Bitget announcement identifier remains unconfirmed. Recheck vendor references with each extension update. |

### What these checks depend on

- **Single URL and replay.** The active review still uses a single HTTPS URL, Ed25519 and `minSequence: 1`. The signature covers chain, token, recipient list, issuer, sequence and times. The verifier accepts up to 300 seconds of clock skew before issue and no grace at expiry. No network response is cached by the wallet code. The opt-in overlap policy requires both signatures and identical configured copies. The current build does not persist the highest sequence seen across separate reviews. During overlap, an older unexpired list at or above the configured floor can still be accepted in a fresh session. The owner must review a higher floor when older lists need to be refused. [TESTNET_OPS.md](TESTNET_OPS.md) describes the migration and limits. Automatic durable revocation remains unresolved.
- **Wallet and RPC trust.** Account and chain events follow the [EIP-1193 provider interface](https://eips.ethereum.org/EIPS/eip-1193#events-1). The final read and the wallet's subsequent handling are distinct actions. The app cannot independently enforce the network inside the wallet. Reject a mismatched wallet prompt. Fee inputs follow the hex quantity convention in [EIP-1474](https://eips.ethereum.org/EIPS/eip-1474#quantity). The optional registry path checks the code hash and a boolean at a pinned block per reader, block age, and agreement across all configured readers. Responses can agree without being correct. The active TMTEST source uses a signed list.
- **Configuration and UI.** The testnet page reads a fixed config from its module. The exact local digest is `0xb31ba28df8b96967932c3c9c16bd80889cef8a134f63a596803ad494520e45a4`. This review did not edit those values. A trusted UI click and browser activation when available are interaction checks. The owner still confirms in the wallet. No background request or retry is part of the transfer path.
- **HTTP boundary.** [Browsers may omit Origin on reads](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Origin). These checks do not authenticate a user. Only GET and HEAD are served. The local CSP permits HTTPS and loopback connections for direct RPC reads and local UI use. Netlify is a distinct deployment under `netlify.toml`. Its current hosted headers and contents were not tested here.
- **Dependency surface.** `package.json` declares no npm runtime or development dependencies. Runtime trust still includes Node, the browser, its WebCrypto implementation, the chosen provider, hosting and the local machine. Deployment tools and CI actions are outside this check.

### Provider evidence

The MetaMask main extension build selects `io.metamask` in the [build settings](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/development/build/set-environment-variables.ts#L128-L130). The [in-page provider](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/app/scripts/inpage.js#L116-L120) and [provider test](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/test/e2e/provider/eip-6963.spec.js#L58-L62) corroborate that label. [EIP-6963](https://eips.ethereum.org/EIPS/eip-6963#rdns) describes self-attestation. This resolves the source question for MetaMask’s main build only. It cannot authenticate a particular installed wallet.

Bitget’s [FAQ](https://web3.bitget.com/en/docs/resource/faq) and [EVM connection guide](https://web3.bitget.com/en/docs/connect/mainnet/evm) document `window.bitkeep.ethereum`. Its [RainbowKit page](https://web3.bitget.com/en/docs/connect/adaptor/rainbowkit) discusses EIP-6963. No verified Bitget rdns value is configured. The older provider link returned 404 during source checking. If a newer official page explicitly documents the value, return its public URL, release, section and exact rdns text. Until then retain the legacy display route. No label affects recipient verification, amount, fee or network authorization.

## Reproduction and evidence

Run from the extracted project root. The two config commands should return 0 and 3 respectively.

```bash
node --test test/local-serving.test.js test/wallet/preconditions.test.js
node --test test/local-serving.test.js test/server.test.js test/os/web-api.test.js test/wallet/preconditions.test.js
npm run test:wallet
npm run wallet:config:testnet
npm run wallet:config
```

On Debian GNU/Linux 13.7 x86_64, Linux 6.18.64, Node v24.24.0, npm 11.21.3, the focused suite passed 14/14 and the combined server/OS/control suite passed 39/39. These are overlapping runs. For a comparison, the same 14 tests were run in a temporary copy with only `scripts/serve.js`, `src/wallet/transfer.js` and `src/wallet/providers.js` restored from `d687a39`. The renewal verifier and new fixtures stayed present. The original production switch and explicit chain refusal test already passed. The other 13 checks required the new behavior or documentation. This comparison measures the new requirements, not a count of security findings.

For the release record, retain the full test summary, OS and runtime versions, release hash and both configuration statuses. See the owner-only QA steps in [TESTNET_OPS.md](TESTNET_OPS.md). Prior deployment and MetaMask results are **owner-reported, not run here**. Leave the severity assessment and independent review open until the owner receives a release-specific written assessment, evidence of remediation and the reviewer's sign-off. No production change is part of this document.
