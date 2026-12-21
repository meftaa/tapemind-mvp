# TMTEST public evidence

**22 December 2026 · Demo wallet hold.** Do not connect or sign on the demo. The [origin review](review/metamask/UPDATE.md) is open. The [W14 type-2 replay](../tools/receipt/README.md) compares existing evidence only. The confirmation is owner-reported, not run here. The exact wallet observations and receipt-block runtime are missing. No repeat transfer is requested. See [later metadata](review/token/metadata.md) and [design-only spending controls](LIMITS_DESIGN.md).

Collected 21 December 2026, 18:13:50–18:13:57 UTC (22 December in Dhaka). Reads used the [BNB Chain testnet RPC](https://data-seed-prebsc-1-s1.bnbchain.org:8545) on chain 97. No wallet was connected. Earlier deployment and browser actions are **owner-reported, not run here**. The receipts and public token values were checked independently.

## Reconciliation

| Observation | Evidence |
|---|---|
| Deployment | Verified on-chain at block 149549283 (BNB Chain RPC). [Receipt](https://testnet.bscscan.com/tx/0xceeb906437838e98609bb38be93391ea9c4b2462d10217854a179e040b4eae1e) status 1. Contract `0x6A39ebbd7f8fcA3e8f47617437260a5A3CCDAeEF` emitted one mint event for 100,000,000,000,000 base units to the deployer. |
| Original owner transfer | Verified on-chain at block 149563128 (BNB Chain RPC). [Receipt](https://testnet.bscscan.com/tx/0x0beca8814909c63b5c832666221442158527fc44a53a69ef86514ec7f79cdf3f) status 1. The token emitted a transfer of one base unit to wallet B, with zero native value. The transaction used a 51,725 gas limit. 51,332 gas used × 1,000,000,000 wei per gas = 0.000051332 tBNB. This predates W14. See the separate [corrected request](../tools/receipt/README.md). |
| Token readback | Verified on-chain at block 149814484 (`0x8edfcd4`, 18:13:52 UTC, BNB Chain RPC). Name TapeMind Test Token - NOT BEM, symbol TMTEST, 8 decimals, total supply 1,000,000.00000000. |
| Bytecode | The decoded 1,402-byte `eth_getCode` response at 149814484 and a fresh local build with the recorded Remix unit name both hash to SHA-256 `4bfcb384734c3d4273403d874c8de3110d2ec8954537a6d8098c5a5975ffb793`. |
| Explorer status | **BLOCKED**. The [BscScan Testnet code page](https://testnet.bscscan.com/address/0x6A39ebbd7f8fcA3e8f47617437260a5A3CCDAeEF#code) returned HTTP 403. The historical Exact Match label is owner-reported, not run here. To reconfirm, return its public verification label, compiler version, source filename, optimizer and EVM settings. No wallet interaction is necessary. |

The [saved RPC fields](evidence/tmtest-chain97.json) include the block hash, read parameters, public receipt fields, transaction data and the runtime digest. The source is one public RPC. These observations are limited to the named blocks. [Build results](evidence/tmtest-build.json) record both compilation variants. The standard source filename changes the hash of the metadata. Both variants have the same 1,349-byte prefix before 51 bytes of metadata and the two-byte length. Source SHA-256 is `022d848e87d8fd6e387bd40799c21b7ac074a98064d1205877f6c1faf4f6c684`.

## Reproduce without a wallet

Run `node --test test/wallet/tmtest-evidence.test.js` for the three offline consistency tests. They check the saved records and current contract text. They do not contact a chain or recompile Solidity.

For independent reproduction use a chain-97 reader with historical state. Check `eth_chainId` gives `0x61` and `eth_getBlockByNumber` with `["0x8edfcd4",false]` gives the recorded hash. Repeat the four `eth_call` requests in the JSON at their recorded tags. Query `eth_getCode` with `["0x6a39ebbd7f8fca3e8f47617437260a5a3ccdaeef","0x8edfcd4"]` and hash its decoded bytes. Use `eth_getTransactionReceipt` on each linked hash and `eth_getTransactionByHash` on the original transfer. Report any differing field, the RPC block hash and UTC observation time. Omit personal endpoint credentials.

For the independent build use the unchanged [source](../contracts/TapeMindTestToken.sol), solc-js 0.8.24+commit.e11b9ed9, standard JSON input, source unit `contract-e76a99cefe.sol`, optimizer enabled with 200 runs, EVM Paris, default metadata, output `evm.deployedBytecode.object`. Compare SHA-256 of the decoded bytes. No deployment is required. The compiler was used outside the repository and adds no dependency to the application.
