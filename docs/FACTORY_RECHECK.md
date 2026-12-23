# BSC factory recheck · 23 December 2026

**The two upgrades explain the mismatch. The live mismatch and unsealed factory remain active.** TapeMind can inspect the deployed circuit and compare its outputs. A successful comparison cannot resolve factory trust.

## What was checked

[Block 140982754](https://bscscan.com/block/140982754) at 07:13:10 UTC on chain 56 was ten blocks behind the lower of the two observed heads. [BNB Chain Dataseed](https://bsc-dataseed.bnbchain.org) and [PublicNode](https://bsc-rpc.publicnode.com) agreed on the block hash, ERC-1967 implementation, runtime digests, factory owner and seal word, beacon owner and implementation. Both returned the same header again after the reads. This does not establish finality or operational independence.

| [TAP-10 §13.8](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-10.md) factory condition | Observed | Result |
|---|---|---|
| Factory implementation matches the listed BSC seal constant | `0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4` | Mismatch |
| Factory reports exactly 1 for isSealed() | Zero | Unsealed |
| Circuit beacon owner is the factory | Zero address | Mismatch |
| Circuit implementation matches the listed circuit implementation | `0x8e1d125def6d3826c278299273a0760d47626068` | Match |

The factory returned owner `0xb3d85b42a045c1a88d800cad0f55d2566a4d3138`. The beacon is a separate contract. Its zero owner means the factory's unsealed status alone does not demonstrate that it can change an existing processor through that beacon. Neither immutability nor complete upgrade authority has been established.

## Why the addresses differ

The BSC deployment table in TAP-10 records a snapshot at block 124389612 with implementation `0xa68ccf4931d98ad0a4be15ee40542edc0dec6422`. The [TapeKit BSC configuration](https://github.com/TapeOutProtocol/TapeKit/blob/main/kernel/src/config.js) contains the October implementation `0x77080dd83c16bdf6d71055c3a191fc890b5a8fe2`. [Earlier receipt and slot evidence](review/factory/UPDATE.md) records changes at blocks 129161678 and 132388725. The current read agrees with the November implementation. These observations establish a chronology, without establishing continuous event coverage or approval to replace the pin. See [factory history](FACTORY_FOLLOWUP.md).

## Source evidence

The November runtime is 9,376 bytes. SHA-256 of the decoded bytes is `6450096259d0e246234f837fd95c4bdaa5a6ad8bc91253246b6e209df6e4f5b7`. The metadata suffix contains the Solidity 0.8.24 marker and an IPFS multihash corresponding to `QmajVsiR8XviaRN31wSGdYdkfYMFtRuH2d2QBuJDkjJwwb`. The separate metadata fetches at ipfs.io and dweb.link returned 429, and gateway.pinata.cloud timed out. [Sourcify](https://sourcify.dev/server/v2/contract/56/0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4?fields=all) returned 404 with null matches. [BscScan](https://bscscan.com/address/0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4#code) returned HTTP 403 here. Source availability remains unknown. Reproducible compiler inputs, an exact deployment and runtime comparison, and explicit pin review are outstanding. A new pin alone would leave the seal and beacon-owner conditions unmet.

## Recheck

Run `node scripts/factory-recheck.mjs` with Node 24 from the project root. The script emits a new JSON observation to stdout. It does not overwrite the archived evidence. It checks two public RPC endpoints and fetches the published documents, Sourcify and BscScan. Verify that the BSC columns and configuration order still match the parser when those documents change. IPFS checks are separate. The [archived JSON](../evidence/factory-recheck.json) SHA-256 is `725aaed8ff464141b5c29c4e5b03f62320c4364dc6377e616d4fc04379914fe7`.
