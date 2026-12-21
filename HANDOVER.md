# TapeMind handover · 22 December 2026, Dhaka

**22 December 2026 · Review in progress.** Do not connect a wallet or sign on the demo. The [origin warning](docs/review/metamask/UPDATE.md) is unresolved. This revision pauses wallet discovery and controls on the demo hostname and its Netlify deploy aliases. The earlier hosted build was checked separately. A Git update alone does not establish what is served.

The [type-2 receipt replay](tools/receipt/README.md) matches the public fee fields. It cannot establish the exact wallet settings. See [factory history](docs/review/factory/UPDATE.md), [BEM bridge samples](docs/review/bem/UPDATE.md), [proposed limits](docs/LIMITS_DESIGN.md) and the [mainnet decision record](MAINNET_READINESS.md). Production remains disabled.

**MEFTA / meftaa · Netlify integration · mainnet blocked**

This source includes the Netlify function fix and its offline regression check. Run `npm test` in the project root. On Windows PowerShell use `npm.cmd test`. Do not reapply the original five patches to a checkout that already includes these changes. The ZIP, patches and reports mentioned below refer to the earlier pre-mainnet archive. See [build notes](BUILD_NOTES.md) for the deployment record.

## Earlier pre-mainnet archive

The code starts from GitHub `meftaa/tapemind-mvp` main at `d687a394a35bf0961554b9829db779bbb59c0f6e`. All changes are in this ZIP and a matching patch series. The original handover ZIP has SHA-256 `bd091496b79a8ce97fdd044f95463164592666304677e33b3d78648a5c39ed2a`. Keep that ZIP for its original notes, concept documents and three-branch Git bundle. The current package contains no Git database.

## Read first

1. [Mainnet decision record](MAINNET_READINESS.md). Keep the production switch false and every undecided production field null. There is no mainnet authorization.
2. [Testnet instructions](docs/TESTNET_OPS.md). The Dec 26 reminder is a notification only. Sequence 1 remains active in the shipped tree. Sequence 2 is signed and pending. Publish only during the stated window. No signing or wallet interaction is needed to host this existing file.
3. [Factory evidence](docs/FACTORY_FOLLOWUP.md) and [BEM research](docs/BEM_CANONICAL_CHAIN.md). Read-only observations are block-specific. Both original warnings and the factory pin remain.
4. [Gate 3 review](docs/GATE3_REVIEW.md) and [internal control review](docs/SECURITY_REVIEW.md). Sandbox approvals cannot authorize live action.
5. [Roadmap](docs/ROADMAP.md), [defect ledger](docs/DEFECT_LEDGER.md), [TMTEST evidence](docs/TMTEST_EVIDENCE.md) and [test record](TEST_OUTPUT.txt). The earlier pre-mainnet archive contains its own historical reports.

### Time-sensitive owner action

Publish `allowlist/pending/bsc-testnet-allowlist-seq2.signed.json` at `allowlist/bsc-testnet-allowlist.json` on main **only between 26 December 2026 14:55 Dhaka inclusive and 27 December 15:07 Dhaka exclusive**. Allow for caching. The target is 15:00 Dhaka on December 26. The [runbook](docs/TESTNET_OPS.md) handles the three pinned test values as well. A file-only copy would leave a failing test. Require sequence 2, one recipient, chain 97 and file SHA-256 `f7a0275ad5106e997836a88cbd9eaf1a71f897282334b307ae6f29d5d65e540c` from the hosted copy. The new overlap mode is inactive and should use a separate reviewed URL.

This ZIP remains a snapshot of the old active file. After publication, preserve the newer signed list and matching test pins when integrating later changes. Never deploy this entire snapshot over a newer release. The signed-file switch is independent of the full patch series.

## Windows checks

From the extracted project root, use PowerShell. The tests have no npm dependencies. Use Node 20 or later. No account or wallet is needed.

```powershell
[Environment]::OSVersion.VersionString
$PSVersionTable.PSVersion
node --version
npm.cmd --version
npm.cmd test
npm.cmd run arena:check
npm.cmd run os:manifests:check
npm.cmd run os:matrix:check
npm.cmd run wallet:config:testnet
npm.cmd run wallet:config
$LASTEXITCODE
```

Return the exact versions, OS build, ZIP SHA-256, test summary, check exit codes and printed statuses. Expect 1118 passes, no failures or skips, three successful consistency checks, then 0 for testnet and 3 for production. Run `npm.cmd start` to open `http://127.0.0.1:5173` on the same machine. Complete the owner-only exercises separately. Do not share credentials or private console state.

## Historical patch review for the original archive only

Use the complete ordered series in a separate fresh checkout. These instructions use Git Bash from the directory containing the extracted `patches` and `tapemind-mvp` folders. They only create a local review branch. Stop on mismatched base, conflicts or failed checks. Check any later main updates independently.

```bash
set -eu
git clone -c core.autocrlf=false --branch main https://github.com/meftaa/tapemind-mvp.git tapemind-review
cd tapemind-review
git switch -c review-premainnet d687a394a35bf0961554b9829db779bbb59c0f6e
git config user.name meftaa
git config user.email 108037955+meftaa@users.noreply.github.com
git am ../patches/*.patch
git diff --check d687a394a35bf0961554b9829db779bbb59c0f6e HEAD
git rev-parse HEAD^{tree}
npm test
```

Compare the resulting tree with the tree ID in `reports/agent6.txt`. Commit IDs can vary with commit times. For checksum verification run `sha256sum -c MANIFEST.txt` from the extracted ZIP root. The manifest covers every file except itself. The outer ZIP digest accompanies the download. Machine-generated log durations and process IDs will differ across reruns.

## Boundaries and reconciled history

- The original README said 994, the old dashboard 996 and the original handover 997. The baseline was 997. This package contains 40 additional tests. The dashboard reports the recorded package result, never a live CI feed.
- Early wallet setup text conflicted with the later deployment record and active configuration. Chain 97, the TMTEST token and owner-reviewed single-document source govern this snapshot. The MetaMask QA is owner-reported, not run here. The original receipt predates W14. Bitget validation remains optional for this prototype.
- Prior statements on the absence of authentication described the old console. Use a dedicated OS account with explicit enrollment and a private directory outside the checkout. Review the [migration and stop policy](docs/GATE3_REVIEW.md) before adopting the changes. Demo operators remain synthetic.
- Legacy claims about BEM are separated from block-pinned reads. No official public BEM testnet or recipient registry remains the TapeOut team's word, not proof. BEM means TapeOut BEM. TMTEST and BEMT are different assets.
- The Gate 2 decision covers only the 4-bit local Arena. LOCAL ONLY — NOT TAPED OUT. Dates on the earlier research snapshot, build and chain are distinct. Historical workstation clock accuracy remains unverified.
- MEFTA controls signatures, accounts, wallet confirmations, chain decisions, Gate 3 acceptance, merges and publication. Never request or share secrets. No automatic tape-out or live executor is authorized. Only consider a written production decision after all applicable prerequisites pass.
