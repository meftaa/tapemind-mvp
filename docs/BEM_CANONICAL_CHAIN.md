# TapeOut BEM chain decision

**22 December follow-up.** [Two bridge deliveries](review/bem/UPDATE.md) reconcile gross amounts, fees and net credits in both directions. [Sampled controller records](review/bem/summary.md) show the same 3-of-5 threshold and owner set at two blocks. The remaining governance, deployed source and issuer questions still block production. No canonical chain has been selected.

**Recommendation for owner review on 22 December 2026, Dhaka.** Treat BNB Smart Chain (BSC, 56) as the likely origin of TapeOut BEM. Treat X Layer (196) as a separate bridged representation. The BSC token's immutable minter is the mining pool, the BSC adapter points at that token, the two bridge peers point at each other, and the adapter held exactly the observed X Layer supply in two snapshots. This supports an origin and representation distinction. It cannot establish the publisher's policy or guarantee continued backing.

**Decision pending.** `canonicalChain = null`, `canonicalToken = null` (TODO(owner)). No production configuration was filled. Neither mainnet is an accepted transfer network. TMTEST on BSC Testnet (97) remains a different token. [BemFoundation/BEM](https://github.com/BemFoundation/BEM/blob/main/README.md) describes TRC20 BEMT and BEMPIRE. Its repository title is a name collision. Exclude it from TapeOut evidence.

## Evidence and timing

[Public RPC results and source records](evidence/bem-reads.json) include the exact calls, returned values or errors, runtime byte counts and SHA-256 digests, block hashes, source matches and index snapshots. SHA-256 of the JSON is `c7855addf9d6b7f8f23ad2635831ef5f9b12098de21e7e61e9117cf7b01fda4b`. Each column below uses the indicated snapshot. All UTC dates in this section are 21 December 2026, already 22 December in Dhaka.

| Snapshot | Verified on-chain at block | UTC block time | Public RPC |
|---|---:|---|---|
| B1 | 140686902 | 18:13:31 | [BNB Chain](https://bsc-dataseed.bnbchain.org) |
| X1 | 79107769 | 18:13:25 | [X Layer](https://rpc.xlayer.tech) |
| B2 | 140686973 | 18:14:03 | [BNB Chain](https://bsc-dataseed.bnbchain.org) |
| X2 | 79107802 | 18:13:58 | [X Layer](https://rpc.xlayer.tech) |

These were direct JSON-RPC requests with chain-ID checks, explicit numeric block tags and advancing heads. All four hashes matched on a repeat read at 18:15:34 UTC. One endpoint per chain was used. Caching, RPC error or reorganization remain possible. An earlier BSC read at block 140686746 returned missing-state errors for some calls and was discarded. Source comparisons used decoded runtime bytes against Sourcify's on-chain bytecode. No independent compilation or audit was performed.

| Evidence | BSC, B1 unless stated | X Layer, X1 unless stated |
|---|---|---|
| Token | `0x5ce033B2bFCa3Af30b3e8C8457DeaF776A8b695a` | `0x60e62efa9405d6873c5deabd4e6cc91c25363952` |
| Source | [Sourcify PodToken](https://sourcify.dev/server/v2/contract/56/0x5ce033B2bFCa3Af30b3e8C8457DeaF776A8b695a?fields=all) exact creation and runtime matches, 2,205 runtime bytes. [Creation receipt](https://bscscan.com/tx/0x56efdeb110507588bb69a50525cd8d69d62d199c9b1ad3649924200651a72275) confirmed via RPC at 117234424. | 13,138 runtime bytes. **BLOCKED** for source. [Sourcify](https://sourcify.dev/server/v2/contract/196/0x60e62efa9405d6873c5deabd4e6cc91c25363952?fields=all) had no match. Explorer access returned HTTP 403. |
| Token control | PodToken has no owner or upgrade function. `owner()` reverted. ERC-1967 implementation, admin and beacon slots zero. The source supports a direct ERC-20. | `owner()` is the multisig below. All three ERC-1967 slots zero. Alternate upgrade paths and complete administrative powers **BLOCKED** pending source. |
| Mint authority | PodToken restricts mint to immutable `minter()` = `0x7E2E0DC66a3bD9103E69b766afA62d9f7b697b46`. Cap 21,000,000.00000000. | `minter()` reverted. Peer and endpoint reads support incoming bridge credits. Exclusive mint authority and exact burn rules **BLOCKED** pending source. A revert alone cannot establish these. |
| Symbol, decimals, totalSupply | BEM, 8, **750,454.86659080** (75,045,486,659,080 base units) | BEM, 8, **18,813.35179900** (1,881,335,179,900 base units). Count separately from BSC issuance to avoid double counting. |
| Bridge | Adapter `0xa84B8D3893De6e9922f2B29bE1e1b115845F5E72` returns the BSC token via `token()`. `peers(30274)` returns the X Layer token. | `token()` returns the X Layer token itself. `peers(30102)` returns the BSC adapter. |
| Indexed holders | [GeckoTerminal](https://api.geckoterminal.com/api/v2/networks/bsc/tokens/0x5ce033b2bfca3af30b3e8c8457deaf776a8b695a/info) 17,236 at 18:12:52 UTC | [GeckoTerminal](https://api.geckoterminal.com/api/v2/networks/x-layer/tokens/0x60e62efa9405d6873c5deabd4e6cc91c25363952/info) 1,229 at 17:46:42 UTC |
| Sample liquidity | B2, pool `0x2f5ec19ab0583D3FCd9bcbcD9AB416d2858EeA38` held 4,101.95533525 BEM. [DEX Screener](https://api.dexscreener.com/token-pairs/v1/bsc/0x5ce033B2bFCa3Af30b3e8C8457DeaF776A8b695a) indexed BEM/USDT V3 liquidity at $35,950.63, retrieved 18:12:44 UTC. | X2, pool `0x2ccf8aa17f5df9fb5d51c9de12135a913ff29f7a` held 2,257.52947763 BEM. [GeckoTerminal](https://api.geckoterminal.com/api/v2/networks/x-layer/tokens/0x60e62efa9405d6873c5deabd4e6cc91c25363952/pools) indexed BEM/WOKB V3 reserves at $21,484.8725, retrieved 18:13:23 UTC. |

The two sample pools returned expected token pairs and nonzero active liquidity. Holders are indexed addresses, which may include pools and custodians. Dollar estimates are third-party, use different methodologies and cover individual pools only. They cannot establish executable depth or identity.

### Governance and bridge

The BSC [PodMining proxy](https://sourcify.dev/server/v2/contract/56/0x7E2E0DC66a3bD9103E69b766afA62d9f7b697b46?fields=all) reported `isSealed() = true`, `owner() = 0x0000000000000000000000000000000000000000` and [implementation](https://sourcify.dev/server/v2/contract/56/0xa3DBe873DA37cD4e4a13c7cEf23a7dB6Ca60f898?fields=all) `0xa3dbe873da37cd4e4a13c7cef23a7db6ca60f898`. Sourcify reports runtime `match` for both. The implementation's upgrade authorization requires an owner and an unsealed state. The processor factory in the #3151 warning is a separate contract. The public [mining page](https://www.tapeout.net/pod/) uses **Proof of Design**, in conflict with older “Proof-of-Dance” wording.

Both bridge applications report [LayerZero V2](https://metadata.layerzero-api.com/v1/metadata/deployments) endpoint `0x1a44076050125825900e736c501f859c50fe728c` and six shared decimals. [LayerZero's OFT reference](https://docs.layerzero.network/v2/concepts/technical-reference/oft-reference) explains the architecture. BSC `balanceOf(adapter)` matched X Layer `totalSupply()` at B1/X1 and B2/X2. Each pair was sampled several seconds apart. Neither comparison proves a complete cross-chain history. The adapter had 11,851 runtime bytes and zero standard proxy slots. Its source match and possible alternative control paths remain **BLOCKED**.

Both `owner()` reads and both endpoint `delegates(application)` reads returned **`0xb3d85b42a045c1a88d800cad0f55d2566a4d3138`**. At B2 and X2 this contract returned version 1.4.1, threshold 3 and these five public owner addresses in the same order.

1. `0x571d447f4f24688ec35ccf07f1d6993655f6af15`
2. `0x1183a1a0f98dd2ef8f66895c6811bbf43032843e`
3. `0x10234c956afb92e72981395bd2d7bfb93be83efa`
4. `0x9e511687c9cb754c9879e94409c8c68e33968789`
5. `0x847fd73f075130b5913b72d846fdb8b947091bc5`

This corroborates a 3-of-5 owner configuration. It does not identify individuals, demonstrate independent control or establish that every action requires three signatures. These owners govern the observed bridge applications. They do not own the underlying BSC token.

## Interpretation of earlier claims

| Claim | Assessment |
|---|---|
| BNB Chain is canonical | **TapeOut team's word, not proof** as a policy statement. [TAP-11 draft, line 114](https://github.com/TapeOutProtocol/TAPs/blob/527477ecb7cf68ee9e86d8292669d57fe1680572/TAPs/TAP-11.md#L114), [TapeKit](https://github.com/TapeOutProtocol/TapeKit/blob/ebf861bced437b99f20b71deb1445340ea018206/apps/tapesend/src/data/tapesend.ts#L1071) and the chain evidence strongly support BSC as origin. [TapeTape](https://github.com/TapeOutProtocol/TapeTape/blob/0842f99ead0c8b55ce211fb230ddb59eadad2b80/core/crates/tapetape-core/src/chain.rs#L108-L121) names both addresses. Older BSC-only comments cannot establish the absence of an X Layer representation. |
| Bridge is 1:1 and both sources verified | [Guide](https://tapeout.link/guide/bem-mining) describes this model. The snapshots support parity. [Tape Pool](https://github.com/TapePool/TapePool-Dapp/) lists the adapter, independently corroborated by reciprocal peers. The complete bridge accounting and both explorer verification badges remain unconfirmed. |
| No official public BEM testnet or recipient list | **TapeOut team's word, not proof**. Public TapeOutProtocol searches for “BEM testnet”, “BEM allowlist” and “BEM recipient registry” supplied no affirmative evidence. No list appears in the matched PodToken contract. This cannot exclude a separately deployed service. Keep each production field unset. |

## Evidence still needed

1. **BLOCKED, source verification.** Open [BSC adapter code](https://bscscan.com/address/0xa84B8D3893De6e9922f2B29bE1e1b115845F5E72#code) and [X Layer token code](https://web3.okx.com/explorer/xlayer/address/0x60e62efa9405d6873c5deabd4e6cc91c25363952/contract). Both explorer requests returned 403 here. [Adapter Sourcify lookup](https://sourcify.dev/server/v2/contract/56/0xa84B8D3893De6e9922f2B29bE1e1b115845F5E72?fields=all) and the X Layer lookup returned 404. No match on that service says nothing about other explorers. Paste each public URL, chain ID, address, verification level, compiler settings, contract name, proxy and implementation labels, and links to the full source showing bridge mint, burn, custody, peer control and upgrade authority. If an explorer claims verification, compare its deployed runtime digest to B1 or X1. For BSC PodToken, [BscScan](https://bscscan.com/address/0x5ce033B2bFCa3Af30b3e8C8457DeaF776A8b695a#code) also returned 403, but Sourcify and the matching RPC runtime provide the independent source evidence above.
2. **BLOCKED, publisher evidence.** Supply a dated public TapeOut announcement identifying the canonical token and any testnet or recipient verification source, ideally with a deployment transaction or registry specification. Record any conflict before making a chain decision.
3. **OWNER.** Decide the canonical chain and exact contract separately in writing. These findings authorize no configuration, payment, bridge or release.

To reproduce any recorded call, select a snapshot and its exact read key in the JSON. This example reads the BSC adapter's peer using the original numeric block. Run from the repository root with Node 20+ in PowerShell or Bash. It accepts only the three listed read methods. If the endpoint has pruned state, keep the error and use a public archive reader for the same chain and block. Paste the snapshot ID, key, block hash and response or error. Do not share private endpoint credentials.

```sh
node -e "const s=require('./docs/evidence/bem-reads.json').snapshots.B1, r=s.reads['adapter.peers(uint32):0x7642']; if(['eth_call','eth_getCode','eth_getStorageAt'].includes(r.method)===false)throw Error('read only'); fetch(s.rpc,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:r.method,params:r.params})}).then(x=>x.text()).then(x=>console.log(s.block.hash,x))"
```
