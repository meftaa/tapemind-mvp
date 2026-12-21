# Circuit 3151 and the BSC factory

**Update on 22 December.** [Original receipts and archive slots](review/factory/UPDATE.md) confirm implementation creation at 116041991, proxy creation at 116042002 and both observed changes. Complete log coverage and source matches are outstanding. Preserve both warnings and the reviewed pin.

**2026-12-22 in Dhaka, 2026-12-21 UTC. Decision — retain both warnings and leave the pin unchanged.** Two upgrade transactions explain how the factory moved beyond the values in TAPs and TapeKit. The current implementation is identifiable at the observed blocks. Its source and the complete upgrade history still require confirmation. A pin records a reviewed expectation. Copying a live observation into it would remove a warning without reviewing that code.

## What changed

Read-only BNB Smart Chain, chain ID 56. The factory proxy is [0x68224f668083c29e9800be2a646d42d18cedf7e2](https://bscscan.com/address/0x68224f668083c29e9800be2a646d42d18cedf7e2#events). The following four transactions were **verified on-chain at the indicated blocks** using successful receipts and matching block hashes from [BNB Chain RPC](https://bsc-dataseed.bnbchain.org). The transaction links let the owner compare the explorer, which returned HTTP 403 here.

| BSC block | UTC | Receipt evidence |
|---|---|---|
| 129161279 | 2026-10-22 16:23:20 | [Creation](https://bscscan.com/tx/0xaeda6139f69ef00c8d6e5968c7413b54ccf056cf1145acd9546c2f431add7a94) of 0x77080dd8… |
| 129161678 | 2026-10-22 16:26:20 | [Upgrade](https://bscscan.com/tx/0x220d63eef7993570ab2f40a973053bacd56171d8aead0d95dbea1a0d9589ec42) to 0x77080dd8… at log index 422. The circuit beacon emitted OwnershipTransferred from the factory to zero at index 425. |
| 132387602 | 2026-11-08 11:50:48 | [Creation](https://bscscan.com/tx/0xd1077e26c94f4e404b7500ded06a01ce9192d076fdfa9ab8ac2a91d7e3bc88ee) of 0x51535d8e… confirms the earlier owner-reported screenshot. |
| 132388725 | 2026-11-08 11:59:14 | [Upgrade](https://bscscan.com/tx/0x8a6e692cc223d2582a7c70e89974f560dc3a943513118df1bcb45305ba53b58e) to 0x51535d8e… at log index 169, after the November 3 TAP-10 draft measurement. |

For both upgrades, the outer transaction was from `0x571d447f4f24688ec35ccf07f1d6993655f6af15` to `0xb3d85b42a045c1a88d800cad0f55d2566a4d3138`. Its input matched the Safe execTransaction selector and targeted the factory. The nested selector matched upgradeToAndCall, with the implementation address matching the factory's indexed Upgraded log. Each receipt also emitted logs from other addresses. Only the factory emitter counts for this comparison. The outer transaction sender alone cannot establish the signer set, purpose or code review.

[ERC-1967](https://eips.ethereum.org/EIPS/eip-1967) implementation and admin slots were recomputed with the local Keccak helper. The admin slot is zero. This is consistent with a UUPS proxy where upgrade authority can live in implementation logic. The zero value does not establish a seal.

## Block-pinned readback

[Evidence file](evidence/factory/readbacks.json) contains UTC collection times, exact read-only methods and parameters, selected response fields, bytecode hashes and the historical RPC errors. File SHA-256 `6a530e9dbc272450bebd10fb8b5ffd737eb5259840335b772b4f32dd3f5bd96d`. Transaction inputs are summarized as selectors and addresses. Runtime Keccak-256 applies to the returned bytecode bytes.

**Verified on-chain at block 140686712** (2026-12-21 18:12:06 UTC) via [BNB Chain](https://bsc-dataseed.bnbchain.org) and [BlockReq](https://bsc-rpc.blockreq.com/v1/rpc/public). Both returned hash `0xd628588b61ae9c3bee3c6809edb56757cc603aca452ef0492824019d35dd870a` and the same six state reads. The operators' underlying infrastructure was not checked for independence.

| Read | Result |
|---|---|
| Implementation slot | 0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4 |
| Admin slot | All 32 bytes zero |
| Factory isSealed() | false |
| Factory owner() | 0xb3d85b42a045c1a88d800cad0f55d2566a4d3138 |
| Circuit beacon 0xf8d6d8eb894d6971c8976ad8b4971cbefe028156 owner() | Zero address |
| Beacon implementation() | 0x8e1d125def6d3826c278299273a0760d47626068, matches the circuit pin |

At BSC block 140687202 (18:15:46 UTC, BNB Chain RPC), the same factory owner had code, reported VERSION 1.4.1, threshold 3 and five addresses via getOwners. These are current interface responses at that block. They do not establish who controlled earlier upgrades or the powers of any modules. Compare [BEM ownership evidence](BEM_CANONICAL_CHAIN.md) separately.

### Implementation inventory

Code sizes were read with eth_getCode from BNB Chain at 140686712. Each address below is an exact BscScan source-page link.

| Address | Contract and deployment | Source match | Project evidence |
|---|---|---|---|
| [0xa68ccf4931d98ad0a4be15ee40542edc0dec6422](https://bscscan.com/address/0xa68ccf4931d98ad0a4be15ee40542edc0dec6422#code) | Yes, 7,671 bytes. Creation block 116041991. | BLOCKED | TapeMind pin, [TAP-02](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md#deployments) and [TAP-10 main](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-10.md#deployments). Their earlier measurements are project reports. |
| [0x77080dd83c16bdf6d71055c3a191fc890b5a8fe2](https://bscscan.com/address/0x77080dd83c16bdf6d71055c3a191fc890b5a8fe2#code) | Yes, 7,734 bytes, block 129161279 | BLOCKED | [TapeKit config](https://github.com/TapeOutProtocol/TapeKit/blob/main/kernel/src/config.js), [TAP-10 draft](https://github.com/TapeOutProtocol/TAPs/blob/6dbb2d3ef596c240620e9617aa973f21bf882a48/TAPs/TAP-10.md#deployments), [PR 88](https://github.com/TapeOutProtocol/TAPs/pull/88) open and unmerged when checked. |
| [0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4](https://bscscan.com/address/0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4#code) | Yes, 9,376 bytes, block 132387602 | BLOCKED | No full-address hit in the TapeOutProtocol GitHub code search. The November upgrade receipt and fresh slot reads identify this implementation. |

The main-branch Git blobs checked for TAP-02, TAP-10 and TapeKit config respectively were `a6dc60997d8a2aab256774f2eadbaa61b6c14e1a`, `c89a77d86578b1f443e7cf4c930036596bb5fc98` and `67012ce15ae64b8f713aa6b1500c500f4a2917dc`. The draft blob was `448105757175fe2e00922784099035c5d35d0c67`. BscScan denied automated access. Sourcify returned 404 with null creation and runtime matches for each address. IPFS metadata retrieval returned HTTP 429. These outcomes leave source verification unknown. A verified circuit implementation does not establish factory source verification.

## POPCOUNT8 and dates

**Verified on-chain at block 140686717** (2026-12-21 18:12:08 UTC, [BNB Chain RPC](https://bsc-dataseed.bnbchain.org)). [Fresh JSON report](evidence/factory/live-3151-140686717.json) for circuit 3151, 256/256 inputs matched and all 256 local evaluations agreed. The spec and netlist hashes match the earlier report. The CLI made 268 calls in 44 requests, with zero retries. Report self-hash `0x803a480c00b2a5067c241dd4f13b2a22e5fb173d0394b92dc6cc76a4b1eef12c`. File SHA-256 `4df82f3a9b6e12c560d09d9aa9340f02f91cad570c35fc33caf862a5392552a8`. The raw age of −3 seconds measures run start minus a block timestamp fetched later. The CLI displays zero for negative ages. Neither reading certifies clock accuracy.

- Keep **factory_impl**. The implementation changed, and the observed runtime has not been reviewed against verified source. Only consider pinning 0x51535d8e… after source, bytecode, authorization history and fresh independent reads are reviewed. A pin change is a separate decision.
- Keep **factory_sealed**. The factory is unsealed. Its role in processor registration persists. The report's broad processor-upgrade wording needs qualification given the beacon ownership transfer and zero owner. Whether a particular processor is mutable requires reviewing that mechanism separately. A successful truth table cannot settle either warning.
- The 8 December 2026 date is explicitly the **research snapshot** in the handover S1 file (SHA-256 `cd3684d16643a490ebdbd3c9f8053ca12be2c25862d92f1606f7190512795a7c`). The 16 December historical build clock is a separate, unverified timestamp. The original [owner report](../examples/live/live-bsc-3151.json) is **owner-reported, not run here** for block 139689068. A fresh header read independently confirmed its hash and 2026-12-16 13:26:30 UTC timestamp. Historical state reads returned missing trie node. This resolves how to label the dates. The original workstation and session clock difference remains unverified. No timestamp was rewritten.

## Reproduction and missing evidence

For a new read at the network head, run from the repository root with Node 20 or later. Give the two output files fresh names before repeating.

```sh
node bin/tapemind.js verify --network bsc --processor 0xb1024b89886b9a34aa4ff5f31c411d708b20a14c --circuit 3151 --spec examples/specs/popcount8.json --quiet --out report-3151-new.json --text report-3151-new.txt
```

[BNB Chain documents](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/) that its public mainnet endpoint disables eth_getLogs. The first combined batch returned -32005. The state reads succeeded separately. The [SQD BNB index](https://sqd.dev/chains/binance/) returned partial ranges and some 529 errors. Targeted indexed windows identified the October and November events and the BNB receipts confirmed them. **Complete coverage remains BLOCKED.** No missing range counts as a negative result. BlockReq limited historical state to recent blocks.

1. Open all three BscScan links in the inventory. Paste the displayed contract name, exact or similar match status, compiler, optimization settings, source URL, creator transaction and block for each. Include the [factory events page](https://bscscan.com/address/0x68224f668083c29e9800be2a646d42d18cedf7e2#events) if available. Do not connect a wallet.
2. For full history, use a BSC archive reader that permits the selected range. In PowerShell, set `$env:BSC_ARCHIVE_RPC` locally to that reader. Keep it private. Verify the chain response is 0x38 and the block hash matches 140686712 above. If the service caps ranges, divide the inclusive interval into supported contiguous ranges without gaps. Never treat service errors or truncated results as complete.

```powershell
function Read-FactoryEvidence($Method, $Arguments) {
  $body = @{jsonrpc='2.0'; id=1; method=$Method; params=$Arguments} | ConvertTo-Json -Depth 12 -Compress
  $reply = Invoke-RestMethod -Method Post -Uri $env:BSC_ARCHIVE_RPC -ContentType 'application/json' -Body $body
  if ($reply.error -or $null -eq $reply.result) { throw 'No complete RPC result. Check supported history and range.' }
  $reply.result
}
if ((Read-FactoryEvidence 'eth_chainId' @()) -ne '0x38') { throw 'Wrong network' }
$pin = Read-FactoryEvidence 'eth_getBlockByNumber' @('0x862b578',$false)
if ($pin.hash -ne '0xd628588b61ae9c3bee3c6809edb56757cc603aca452ef0492824019d35dd870a') { throw 'Wrong block' }
$filter = @{address='0x68224f668083c29e9800be2a646d42d18cedf7e2'; topics=@('0xbc7cd75a20ee27fd9adebab32041f755214dbc6bffa90cc0225b39da2e5c2d3b'); fromBlock='0x6eaa912'; toBlock='0x862b578'}
$logs = @(Read-FactoryEvidence 'eth_getLogs' @($filter))
ConvertTo-Json -InputObject $logs -Depth 12
```

Paste only the public ranges covered, block hashes, receipt transaction hashes, log indices, emitter, topics, removed flag and any redacted RPC error code. For the old deployment also paste the public receipt's contractAddress and status. No endpoint credentials, keys, wallet actions or signatures are needed.
