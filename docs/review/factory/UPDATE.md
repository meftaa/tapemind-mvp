# BSC factory deployment and upgrade evidence

22 December 2026, Dhaka · Chain 56 · Read-only

**The original implementation and proxy creation receipts are now confirmed. Keep the reviewed pin and both warnings.** The later factory implementation differs from the pin and the factory reported unsealed in the [earlier readbacks](https://github.com/meftaa/tapemind-mvp/blob/0bd5102f9abe16009f51bf91c3b36e45202c7cd3/docs/FACTORY_FOLLOWUP.md). This update resolves the original deployment dates and transactions only.

## Original deployments

[BNB Chain](https://bsc-dataseed.bnbchain.org) and [BlockReq](https://bsc-rpc.blockreq.com/v1/rpc/public) agreed on selected fields for both successful contract creations by `0x571d447f4f24688ec35ccf07f1d6993655f6af15`. The hashes were present at the corresponding transaction indices in the BNB Chain blocks. The RPC services may share infrastructure.

| Created on 15 August 2026 UTC | Nonce | Block | Runtime size at creation |
|---|---:|---:|---:|
| [Original implementation at 07:39:51](https://bscscan.com/tx/0x191a58b4c15247e9dd63d6b575d3d3960d985bae0c1a258619291d7f0ca3dec1) | 733 | 116041991 | 7,671 bytes |
| [Factory proxy at 07:39:56](https://bscscan.com/tx/0x831a3428b6c171a87b8b3ad7d2121b6fb15d8b14a635935306da1cdab8d75946) | 734 | 116042002 | 130 bytes |

The proxy receipt contains an `Upgraded(address)` log at index 200 selecting the original implementation, an ownership transfer from zero to the creator at 201 and an `Initialized(uint64)` value of one at 206. The **separate circuit beacon** at `0xf8d6d8eb894d6971c8976ad8b4971cbefe028156` emitted its own upgrade at index 205 to `0xb9e2f952b67c54f28a8fae544ce5a15ba31761de`. That initial beacon implementation differs from the later circuit implementation. Keep beacon history separate from proxy history.

## Historical state samples

[The archive](https://bsc-mainnet.public.blastapi.io) returned no code immediately before each original deployment. The proxy's [ERC-1967](https://eips.ethereum.org/EIPS/eip-1967) implementation slot was zero at 116042001. At the following individual heights it returned these addresses.

| Sampled blocks | Factory implementation |
|---|---|
| 116042002, 124389612, 129161677 | `0xa68ccf4931d98ad0a4be15ee40542edc0dec6422` |
| 129161678, 132388724 | `0x77080dd83c16bdf6d71055c3a191fc890b5a8fe2` |
| 132388725, 140697403 | `0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4` |

The sample at 124389612 agrees with [TAP-10](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-10.md#deployments). The adjacent samples also agree with the October and November upgrades. The full-range request for proxy upgrade logs from 116042002 through 140697403 returned a rate-limit error. These individual observations cannot exclude intervening changes. Complete event coverage, authority history, source matches, reproducible builds and independent review remain open.

## Reproduction

Require `eth_chainId` equal to `0x38`. Use `eth_getTransactionCount` at the historical creator nonce boundaries. Compare `eth_getTransactionByHash` and `eth_getTransactionReceipt` against [originals.json](originals.json), including contract addresses, successful status, block hashes and events. Check the hash at each transaction index using `eth_getBlockByNumber` with the second argument false. Use the factory, slot, addresses and heights in [slot-history.json](slot-history.json) for `eth_getStorageAt` and `eth_getCode` on an archive reader. SHA-256 digests cover decoded bytes. Null code hashes indicate an observed empty runtime.

Debian GNU/Linux 13.7, Linux 6.18.64 x86_64, Python 3.12.16, Node v24.24.0, npm 11.21.3. The existing local Keccak helper reproduced all three event signature topics. No wallet or transaction submission.
