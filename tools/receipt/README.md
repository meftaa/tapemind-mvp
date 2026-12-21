# W14 receipt comparison

This Node.js CLI is limited to the recorded one-base-unit TMTEST transfer on BSC Testnet 97. It has no wallet integration. Do not repeat the transfer. The [origin warning](../../docs/review/metamask/UPDATE.md) remains open.

## Offline checks from the repository root

- `npm run test:receipt` runs 77 cases that are also included in `npm test`.
- `npm run receipt:replay` reads [preview](evidence/preview.json) and [two saved responses](evidence/snapshots.json). Expect **exit 2** and `PUBLIC_FIELDS_ONLY`. Both RPC URLs belong to the same operator. A replay checks consistency of supplied evidence, without proving the network's current state.

The [type-2 transaction](https://testnet.bscscan.com/tx/0x5fa6af3c6525bdf1f8dff0a15f2e3681536268e8cc0975615c171e0e148d22cc) at block 149827517 used 34,232 gas out of 38,051. The base fee was zero. Both caps and the effective price were 100,000,000 wei per gas. The observed fee was 0.0000034232 tBNB, below the preview ceiling of 0.0000038051 tBNB. The preview estimated 34,591 gas. See [EIP-1559](https://eips.ethereum.org/EIPS/eip-1559) for the difference between caps and effective price.

The extension confirmation is owner-reported, not run here. The exact unedited wallet limit and price remain null. Never derive either observation from a receipt, a rounded label or a preview. Historical runtime was unavailable on the two queried endpoints. The [later token observation](../../docs/review/token/metadata.md) belongs to another block.

## Optional public reads

Run `node tools/receipt/receipt.mjs` with one option. Only replay is offline. The other modes can make HTTPS requests to the two fixed BSC Testnet endpoints.

| Option | Scope |
|---|---|
| `--status` | Read current chain data. No wallet input. |
| `--public` | Compare public receipt fields to a local observation file. A consistent partial comparison exits 2. |
| `--strict` (default) | Require both exact wallet observations and matching historical code. A field match exits 0 and still needs owner review. |
| `--replay` | Use the supplied files without making any requests. |

For a local comparison copy `observed.example.json` to `observed.json` in this directory. Use only the public transaction hash and recorded decimal strings in gas units and wei as named. Leave missing values null. Keep this file private and outside any deployment or ZIP. Missing required evidence, incompatible records or read failures block the comparison with exit 3. The CLI cannot authorize a transfer or resolve the site warning.
