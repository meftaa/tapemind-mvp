# Build environment's live attempt (refused, RPC ERROR)

This file records the build environment's own attempt, which never reached the chain. A later read-only run by the commissioning user on their own machine succeeded; its reports are `live-bsc-3151.json` and `live-bsc-3151.txt` in this folder, and its scope and warnings are described in the README under "Current status".

- When: 2026-12-16, about 12:43-12:44 UTC, by the build container's system clock (not independently confirmed; see "Dates" in the README)
- Network: BNB Smart Chain (chain ID 56), endpoint `https://bsc-dataseed.bnbchain.org` (the official default; no other endpoint was tried)
- Processor: `0xb1024b89886b9a34aa4ff5f31c411d708b20a14c`, circuit ID 3151, spec `examples/specs/popcount8.json`
- Command:
  ```bash
  NODE_USE_ENV_PROXY=1 node bin/tapemind.js verify --network bsc \
    --processor 0xb1024b89886b9a34aa4ff5f31c411d708b20a14c --circuit 3151 \
    --spec examples/specs/popcount8.json --quiet \
    --out examples/live/attempt-bsc-3151.json --text examples/live/attempt-bsc-3151.txt
  ```
  (`NODE_USE_ENV_PROXY=1` makes Node's built-in fetch use the environment's HTTPS proxy. The first try without it never left the machine.)
- Result: **RPC ERROR**, exit code 2. No block was read, so there is no block number.
- Cause: the build environment's outbound proxy refused the connection to `bsc-dataseed.bnbchain.org:443` with HTTP 403 ("this session's network settings don't allow this host"), three times (one request plus two retries). The endpoint itself was never reached.
- Calls made: one `eth_chainId` request (3 HTTP attempts). No wallet, no signing, no transactions.

The report files `attempt-bsc-3151.json` / `.txt` record this failed attempt. They are not evidence about the chain.

To run the real check, use the same command from a machine with normal internet access (drop `NODE_USE_ENV_PROXY=1` unless you are behind a proxy).
