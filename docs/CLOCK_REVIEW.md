# Clock evidence review · 23 December 2026

**Confirmed block time.** Two BSC public endpoints returned the same header for [block 139689068](https://bscscan.com/block/139689068). The block time was 16 December 2026 at 13:26:30 UTC. The historical session clock remains unverified.

| Record | Meaning |
| --- | --- |
| 8 December 2026 | Research snapshot date documented in docs/FACTORY_FOLLOWUP.md. It describes the research scope. |
| 16–17 December 2026 | Original container build dates recorded in BUILD_NOTES.md. The clock was not independently synchronized for that build. |
| 16 December 2026, 13:26:30 UTC | BSC block timestamp 1797427590. |
| 16 December 2026, 13:26:40.797 UTC | Original report creation stamp, 10.797 seconds after the block time. The original #3151 verification is owner-reported, not run here. |

## Recheck

On 23 December 2026, the repository RPC adapter queried eth_chainId and eth_getBlockByNumber with ["0x8537c6c", false] at https://bsc-dataseed.bnbchain.org and https://bsc-rpc.publicnode.com. Both reported chain 56 and returned the block number, timestamp and hash in examples/live/live-bsc-3151.json.

Hash: `0x7543253ad9b00e53be19464bc66d5771c7a882f8a51bd0b77c538fe16f41bcbd`

Run from the repository root using Node.js.

```sh
node --input-type=module <<'JS'
import {createSession} from './src/core/session.js';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const r = JSON.parse(readFileSync('examples/live/live-bsc-3151.json'));
for (const rpcUrl of ['https://bsc-dataseed.bnbchain.org','https://bsc-rpc.publicnode.com']) {
  const {adapter} = createSession({network:'bsc', rpcUrl});
  assert.equal(await adapter.chainId(), 56);
  const b = await adapter.block(139689068);
  assert.deepEqual(b, {number:139689068, timestamp:1797427590, hash:r.chain.block.hash});
  console.log(rpcUrl, b);
}
JS
```

## Limits

The research date and block timestamp refer to different events. The header confirms block chronology only. An authenticated time or synchronization record for the original session would be needed to determine why the user saw 8 December. Do not backdate historical records or use those dates as live freshness evidence. Current checks use newly observed block headers against the current client clock and fail on invalid headers. A locally controlled clock cannot independently prove wall time.
