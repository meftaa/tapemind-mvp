# TapeOut BEM · Two bridge messages reconciled

**22 December 2026, Dhaka.** The two sampled deliveries support BSC as the origin and X Layer as a bridged representation. They do not settle the owner's canonical choice. Both production fields remain unset. No wallet or transaction submission was involved.

## What the receipts show

[Selected logs and identifiers](bridge-samples.json) cover two separate historical messages on 21 December 2026 UTC. Both source and destination receipts succeeded for both messages. Amounts in this table are BEM, with eight decimals, taken from the bridge events and associated token logs. Other actions in the same transactions fall outside this comparison.

| Direction | Source block → destination block | Gross in sent event | Sent to fee recipient | Net credited |
|---|---|---:|---:|---:|
| [BSC → X Layer](https://layerzeroscan.com/tx/0xeef7c259e0b2d6b2910d79f1672a5cc7cd8777baff36f5583838ebf2159fad47) | 140661688 → 79096461 | 33.83768300 | 0.16918900 | 33.66849400 |
| [X Layer → BSC](https://layerzeroscan.com/tx/0x28582d3dc7b4ee92cef59aa740df1dfdcaebcf19b5e9f4303f6597ea5dd11dcc) | 79095610 → 140659944 | 50.41109700 | 0.25205600 | 50.15904100 |

- In the [outbound BSC receipt](https://bscscan.com/tx/0xeef7c259e0b2d6b2910d79f1672a5cc7cd8777baff36f5583838ebf2159fad47), the transfer into the adapter equaled the transfer from the zero address on X Layer, consistent with locking and minting.
- In the other direction, the X Layer transfer to the zero address equaled the [BSC transfer out of the adapter](https://bscscan.com/tx/0xf8cf8f6b6dd53efaa7b8befef9e9dfb63650ab173a7eb74d5ae05b9e952a228c), consistent with burning and releasing.
- In both source receipts the difference went to the observed fee recipient. For each gross amount G in base units, the observed net equals `100 × floor((G − floor(G × 50 / 10000)) / 100)`. The fee transfers exceeded the floored 50 basis points by 59 and 52 base units respectively. This matches the rounding model in the [public client](https://www.tapeout.net/app/assets/index-C7k74P3a.js), SHA-256 `3206e78bb5ed8113c3989fb6d665d1a67c3420bfaa8f8744d0ad55467344f392`. This is a historical observation, separate from gas or any production fee policy.

## Reproduction and limits

The [LayerZero public API](https://layerzero.network/blog/cross-chain-compliance) supplied candidate transaction pairs. From the [adapter query](https://scan.layerzero-api.com/v1/messages/oapp/30102/0xa84B8D3893De6e9922f2B29bE1e1b115845F5E72?limit=10) the first delivered item in each direction was selected. The query changes over time. Use the saved message GUIDs and transaction hashes for replay.

For each leg, verify the chain ID and fetch the transaction receipt and corresponding block by number from the recorded endpoint. Match the receipt to the block hash and indexed transaction. Check the [OFT event declarations](https://github.com/LayerZero-Labs/devtools/blob/4973ba8bef7b0fdf7268469abea3ea50dbd4bbd8/packages/oft-evm/contracts/interfaces/IOFT.sol#L60-L72) against the saved event topics, corresponding bridge emitters, identical GUIDs, reciprocal endpoint IDs and identical net amount. Check the specified token transfer logs against the bridge amounts and direction. Log indices in the JSON are decimal block log indices. The evidence omits unrelated log data and end-user identities. One public RPC per chain was used.

The [TAP-11 draft](https://github.com/TapeOutProtocol/TAPs/blob/527477ecb7cf68ee9e86d8292669d57fe1680572/TAPs/TAP-11.md#L114), updated 9 October 2026, identifies the BSC token for price notation and leaves settlement outside its scope. The [project website](https://tapeout.net/) describes one-to-one bridging. That is the team's word, not proof of full accounting. In these samples the **net** amounts match across chains.

Neither sample establishes continuous backing, fee ceilings, recipient eligibility, administrative powers or a canonical settlement mandate. No definitive dated issuer declaration of transfer policy was located. Obtain deployed source matches for both bridge applications, governance and fee-change evidence, a dated issuer policy and the owner's separate choice of chain and contract. TMTEST on chain 97 remains unrelated.
