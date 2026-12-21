# BSC factory deployment records · 22 December 2026, Dhaka

**Historical investigation.** The [subsequent receipt checks](UPDATE.md) resolved both leads. The current offline comparator also reads `originals.json`.

**Keep both factory warnings and the original pin.** Two additional nonce values provide a specific lead for the missing creation receipts. Their historical block numbers and transaction hashes remain unknown.

## Public records and comparison

[BNB Chain](https://bsc-dataseed.bnbchain.org) and [BlockReq](https://bsc-rpc.blockreq.com/v1/rpc/public) each returned chain 56. For each of the two known later creation transactions, the transaction had no destination, the receipt returned success and the resulting contract matched the recorded implementation. These endpoints agreed on the selected fields in `creation-receipts.json`. They may share infrastructure.

Both records name the same creator, [0x571d447f4f24688ec35ccf07f1d6993655f6af15](https://bscscan.com/address/0x571d447f4f24688ec35ccf07f1d6993655f6af15). Using that public address and each nonce below, the [ordinary CREATE address calculation](https://eips.ethereum.org/EIPS/eip-1014#address-formula) reproduces all four addresses in the table.

| Nonce | Contract address | Evidence |
|---:|---|---|
| 733 | 0xa68ccf4931d98ad0a4be15ee40542edc0dec6422 | Address matches [TAP-02](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md#deployments) implementation. Receipt missing. |
| 734 | 0x68224f668083c29e9800be2a646d42d18cedf7e2 | Address matches factory proxy. Receipt missing. |
| 1294 | 0x77080dd83c16bdf6d71055c3a191fc890b5a8fe2 | [Creation receipt](https://bscscan.com/tx/0xaeda6139f69ef00c8d6e5968c7413b54ccf056cf1145acd9546c2f431add7a94), block 129161279 |
| 1318 | 0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4 | [Creation receipt](https://bscscan.com/tx/0xd1077e26c94f4e404b7500ded06a01ce9192d076fdfa9ab8ac2a91d7e3bc88ee), block 132387602 |

To reproduce offline, keep `compare.mjs` next to `creation-receipts.json` and run `node /path/to/compare.mjs` from the root of [TapeMind 0bd5102](https://github.com/meftaa/tapemind-mvp/tree/0bd5102f9abe16009f51bf91c3b36e45202c7cd3). The comparison passed for all four addresses. Two have supporting receipts. The comparison uses the existing project Keccak helper. Debian GNU/Linux 13.7, Linux 6.18.64 x86_64, Node v24.24.0, npm 11.21.3.

## Remaining evidence

The [TapeOut client](https://www.tapeout.net/app/assets/index-C7k74P3a.js) uses a BSC fromBlock value of 115900000. It is a query start and cannot establish creation time. A limited SQD sender query did not locate the missing records. Further requests returned HTTP 529. No complete historical range was established.

Next, use an indexed BSC sender history to retrieve transactions at nonces 733 and 734 for the address above. Confirm sender, nonce, transaction hash, successful receipt, contract address, block header and factory initialization event against chain 56. The address matches alone cannot establish implementation history, source verification, administration or sealing. The observed implementation still differs from the pin and the factory still reports unsealed in [the project readbacks](https://github.com/meftaa/tapemind-mvp/blob/0bd5102f9abe16009f51bf91c3b36e45202c7cd3/docs/FACTORY_FOLLOWUP.md).
