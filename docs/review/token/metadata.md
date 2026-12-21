# TMTEST display and metadata · 22 December 2026, Dhaka

The owner’s MetaMask confirmation showed **Unknown** and **<0.000001** (owner-reported, not run here). The following findings concern those two labels. The red **Review alert** still requires separate investigation. No cause for that warning can be inferred from these labels, the mined receipt or the signed recipient list.

## Display behavior

At public MetaMask Extension revision `a385d18621f036d3314333e44b4fa0962b261f43`, the [send heading](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/pages/confirmations/components/confirm/info/shared/send-heading/send-heading.tsx#L27-L72) gets the symbol and amount separately.

- [Symbol lookup](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/pages/confirmations/components/confirm/info/hooks/useTokenDetails.ts#L8-L19) uses the token list for the particular chain and sending account. It displays Unknown when no symbol is available. [Tests](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/pages/confirmations/components/confirm/info/hooks/useTokenDetails.test.ts#L101-L200) cover missing or unmatched tokens. This is a plausible explanation. The installed version and account’s token list are unknown.
- [Amount calculation](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/pages/confirmations/components/confirm/info/hooks/use-token-values.ts#L28-L59) uses the decoded value and decimals. The [formatter](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/shared/lib/format-amount.ts#L69-L81) abbreviates nonzero values below 0.000001. One TMTEST base unit is 0.00000001, consistent with the screenshot. The rounded label alone cannot confirm the exact amount.

## Chain 97 public readback

At [block 149828346](https://testnet.bscscan.com/block/149828346), 2026-12-21 19:58:01 UTC, two BNB Chain endpoints agreed on the block hash, the [original deployment receipt](https://testnet.bscscan.com/tx/0xceeb906437838e98609bb38be93391ea9c4b2462d10217854a179e040b4eae1e) and all four ABI calls to `0x6a39ebbd7f8fca3e8f47617437260a5a3ccdaeef`. The endpoints share an operator.

| Call | Decoded result |
|---|---|
| name() | TapeMind Test Token - NOT BEM |
| symbol() | TMTEST |
| decimals() | 8 |
| totalSupply() | 100000000000000 base units |

The values agree with the [Solidity constants](https://github.com/meftaa/tapemind-mvp/blob/0bd5102f9abe16009f51bf91c3b36e45202c7cd3/contracts/TapeMindTestToken.sol#L14-L20). The 1,402-byte runtime SHA-256 `4bfcb384734c3d4273403d874c8de3110d2ec8954537a6d8098c5a5975ffb793` matches the [recorded Remix-unit build](https://github.com/meftaa/tapemind-mvp/blob/0bd5102f9abe16009f51bf91c3b36e45202c7cd3/docs/evidence/tmtest-build.json). No new compilation was performed. These are later observations. They cannot establish which data the wallet used when rendering the prompt.

## Reproduction

Inspect metadata.json (SHA-256 `87093cda627d37fdb24a1f968d1b05d645dde0f45c5aa54b4c7e13317535626e`). For a new observation run `python3 read.py` in a disposable copy with curl available. This replaces metadata.json in the current directory. The script checks chain 97, pins the lower of two observed heads, compares both sets of public responses and validates the recorded contract values. No wallet or signing is involved.

Environment was Debian GNU/Linux 13.7, Linux 6.18.64 x86_64, Python 3.12.16, Node v24.24.0, npm 11.21.3. The published source’s `node --test test/wallet/tmtest-evidence.test.js` passed 3/3 with zero skipped. These tests cover earlier saved records only.
