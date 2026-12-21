# BSC Testnet operations and wallet QA

**22 December 2026 · Demo wallet hold.** Do not connect or sign on the demo. The [origin review](review/metamask/UPDATE.md) is open. The [W14 type-2 replay](../tools/receipt/README.md) compares existing evidence only. The confirmation is owner-reported, not run here. The exact wallet observations and receipt-block runtime are missing. No repeat transfer is requested. See [later metadata](review/token/metadata.md) and [design-only spending controls](LIMITS_DESIGN.md).

**Owner-run only. Chain 97, TMTEST, eight decimals.** TMTEST is separate from BEM. Keep production disabled. The initial setup notes in [WALLET_TESTNET.md](WALLET_TESTNET.md) are historical. Deployment actions and prior MetaMask QA are **owner-reported, not run here**. The [public receipts](TMTEST_EVIDENCE.md) were checked separately. No new wallet QA is claimed.

## 1. Publish the signed sequence 2 once

**Window opens 26 December 2026 at 08:55 UTC (14:55 Dhaka) and closes strictly before 27 December at 09:07 UTC (15:07 Dhaka).** Target 26 December at 09:00 UTC (15:00 Dhaka) or shortly after, leaving ample delivery time. The 300-second skew admits sequence 2 five minutes before its signed issue time. An early change would interrupt verification of B. The old list is stale exactly at expiry. The sequence 2 expiry is 2 January 2027 at 08:00 UTC (14:00 Dhaka). Arrange its successor well before that.

| Signed document | SHA-256 of the exact file |
|---|---|
| Current sequence 1 | `f704de2fd503ad7ccb61e980e23afc99fb45d02764ea4a0e665538f94f7a5001` |
| Pending sequence 2 | `f7a0275ad5106e997836a88cbd9eaf1a71f897282334b307ae6f29d5d65e540c` |

The [configured raw copy](https://raw.githubusercontent.com/meftaa/tapemind-mvp/main/allowlist/bsc-testnet-allowlist.json) fetched on 21 December 2026 at 18:12:56 UTC matched sequence 1 exactly. The offline checker returned `VALID`. Headers included `Cache-Control: max-age=300` and `Access-Control-Allow-Origin: *`. A cached older copy can persist after publication.

### PowerShell shortcut for a fresh main checkout

Use this procedure **or** the Bash procedure below. Keep the helper in the extracted package. It reads the target checkout from the current directory, checks the real clock and signed file, then updates only the working copy of the active list and three test pins. It cannot commit or push. The helper only applies to the exact shipped test and signed lists. It refuses changes after the deadline. Never change the system time or override the runtime clock for publication.

Start in the extracted `tapemind-mvp` directory during the window. Run one block at a time. If a command fails, stop. Review the current GitHub commit and working tree first.

```powershell
$ErrorActionPreference = 'Stop'
function Confirm-TapeMindExit { if ($LASTEXITCODE -ne 0) { throw "Command failed with exit $LASTEXITCODE" } }
$helper = (Resolve-Path .\scripts\stage-renewal.js).Path
Set-Location ..
git clone -c core.autocrlf=false --branch main --single-branch https://github.com/meftaa/tapemind-mvp.git tapemind-rollover
Confirm-TapeMindExit
Set-Location .\tapemind-rollover
git config user.name meftaa
Confirm-TapeMindExit
git config user.email 108037955+meftaa@users.noreply.github.com
Confirm-TapeMindExit
git log -1 --oneline
Confirm-TapeMindExit
if (git status --porcelain) { throw 'Stop. Checkout is not clean.' }
Confirm-TapeMindExit
```

If the active list is already sequence 2, verify the hosted copy and do not publish again. If an unfamiliar change is present, review it first. Prepare and review the two-file change.

```powershell
node $helper --prepare
Confirm-TapeMindExit
npm.cmd run wallet:tools -- check-allowlist allowlist/bsc-testnet-allowlist.json
Confirm-TapeMindExit
npm.cmd test
Confirm-TapeMindExit
git add -- allowlist/bsc-testnet-allowlist.json test/wallet/shipped-allowlist.test.js
Confirm-TapeMindExit
git diff --cached --check
Confirm-TapeMindExit
git diff --cached
```

Require `VALID` sequence 2 for chain 97, the expected SHA-256 above, all tests passing and just the two intended files in the diff. The new test file SHA-256 is `9192ce0ab7c6123bcf98ec40b1bc909410ec81c660a2b6080ec393b79c9d6220`. Only MEFTA should perform the following publication after review. Use the normal pull request process if required by the branch rules. Allow time for hosting caches and review.

```powershell
git fetch origin main
Confirm-TapeMindExit
if ((git rev-parse HEAD) -ne (git rev-parse FETCH_HEAD)) { throw 'Main has moved. Stop and review.' }
node $helper --check
Confirm-TapeMindExit
git commit -m "Renew BSC Testnet TMTEST allowlist to sequence 2 and update exact test pins"
Confirm-TapeMindExit
node $helper --check
Confirm-TapeMindExit
git push origin HEAD:refs/heads/main
Confirm-TapeMindExit
git rev-parse HEAD
```

Verify the hosted copy. If a cache serves the old copy, wait and repeat **only this block**. Do not repeat the push.

```powershell
$url = 'https://raw.githubusercontent.com/meftaa/tapemind-mvp/main/allowlist/bsc-testnet-allowlist.json'
$hosted = [IO.Path]::GetTempFileName()
curl.exe -fsS -D - $url -o $hosted
Confirm-TapeMindExit
if ((Get-FileHash -Algorithm SHA256 -Path $hosted).Hash -ne 'f7a0275ad5106e997836a88cbd9eaf1a71f897282334b307ae6f29d5d65e540c') { throw 'Hosted file does not match sequence 2.' }
npm.cmd run wallet:tools -- check-allowlist $hosted
Confirm-TapeMindExit
```

Return the commit hash, UTC time, public checker output and CORS/cache headers. Never include credentials. The JavaScript helper was rehearsed offline with simulated time on disposable copies of the original and upgraded source. PowerShell and the live publication steps remain owner-run.

### Git Bash alternative

**MEFTA only.** Use Bash or Git Bash in a fresh directory, with Node 20+, npm, Git and curl. Open a new shell for these blocks. Stop on any failed command. Do not use a simulated date for publication. Use an accurately synchronized computer clock. Do not copy the unsigned payload file. The existing signed file needs no additional signature.

The release test pins the active allowlist by file hash and by two times. A file-only switch makes CI fail. The procedure below keeps every assertion, moving exactly those three pins with the signed file. It works on the baseline `d687a39` and on this package while those exact files remain unchanged.

### Prepare in the window

```bash
set -eu
git clone -c core.autocrlf=false --branch main --single-branch https://github.com/meftaa/tapemind-mvp.git tapemind-rollover
cd tapemind-rollover
git config user.name meftaa
git config user.email 108037955+meftaa@users.noreply.github.com
git log -1 --oneline
test -z "$(git status --porcelain)"
check_window() {
  node -e 'const n=Date.now(); if(n<Date.parse("2026-12-26T08:55:00Z") || n>=Date.parse("2026-12-27T09:07:00Z")) throw Error("Outside owner publication window")'
}
check_window
src=allowlist/pending/bsc-testnet-allowlist-seq2.signed.json
dst=allowlist/bsc-testnet-allowlist.json
pin=test/wallet/shipped-allowlist.test.js
node - "$dst" "$src" "$pin" <<'JS'
const fs = require('node:fs'), crypto = require('node:crypto');
const [dst,src,pin] = process.argv.slice(2);
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const hashes = ['f704de2fd503ad7ccb61e980e23afc99fb45d02764ea4a0e665538f94f7a5001',
  'f7a0275ad5106e997836a88cbd9eaf1a71f897282334b307ae6f29d5d65e540c',
  '48c7e55556ba4bb6a68727378ab93edb84d9ebcdaffc285a21cfa86f76bbd82f'];
for (const [i,file] of [dst,src,pin].entries()) {
  if (hash(file)!==hashes[i]) throw Error('Stop and review changed file '+file);
}
JS
npm run wallet:tools -- check-allowlist "$src"
cp "$src" "$dst"
cmp "$src" "$dst"
node - "$pin" <<'JS'
const fs = require('node:fs'), file = process.argv[2];
let text = fs.readFileSync(file,'utf8');
for (const [oldPin,newPin] of [
  ['f704de2fd503ad7ccb61e980e23afc99fb45d02764ea4a0e665538f94f7a5001','f7a0275ad5106e997836a88cbd9eaf1a71f897282334b307ae6f29d5d65e540c'],
  ['2026-12-21T00:00:00Z','2026-12-28T00:00:00Z'],
  ['2026-12-27T10:00:00Z','2027-01-02T09:00:00Z'],
]) {
  if (text.split(oldPin).length!==2) throw Error('Unexpected test pin');
  text = text.replace(oldPin,newPin);
}
fs.writeFileSync(file,text);
JS
npm run wallet:tools -- check-allowlist "$dst"
npm test
git add -- "$dst" "$pin"
git diff --cached --check
git diff --cached
```

Both checks must return exit 0, `"status": "VALID"`, sequence 2, chain 97, one recipient, and document digest `0x7cc831983fa0eae8b9b5492c5141df03ac3c57b246caf855577efd455fd1268a`. Inspect the staged diff for exactly those two files. If the upstream file has already changed, stop and reconcile the publisher's result instead of overwriting it.

### Owner decision and publication

Only proceed in the same shell after reviewing the diff, with enough time for delivery. These commands are instructions for the owner. No push was performed in the package build.

```bash
check_window
git fetch origin main
test "$(git rev-parse HEAD)" = "$(git rev-parse FETCH_HEAD)"
git commit -m "Renew BSC Testnet TMTEST allowlist to sequence 2 and update exact test pins"
check_window
git push origin HEAD:refs/heads/main
git rev-parse HEAD
```

If branch protection requires a pull request, follow that policy and ensure the actual merge to main occurs inside the window. Never force a push. Check the exact hosted bytes after GitHub updates.

```bash
url=https://raw.githubusercontent.com/meftaa/tapemind-mvp/main/allowlist/bsc-testnet-allowlist.json
hosted=$(mktemp)
curl -fsS -D - "$url" -o "$hosted"
cmp "$src" "$hosted"
npm run wallet:tools -- check-allowlist "$hosted"
```

Require the sequence 2 result above and browser-readable CORS. A bare `VALID` can describe sequence 1 during overlap. If a cache still serves sequence 1, wait for refresh and repeat the hosted check, without another push. On mismatch, missing content or stale data stop wallet testing. Return the commit hash, UTC, the public checker output, relevant public response headers and any error. Never return credentials or signing material.

## 2. Future renewals without the narrow cutover

**Implemented locally, opt-in, inactive on the existing URL.** The present owner-reviewed configuration still accepts one signed document at each mirror. Keep that format for section 1. Deploy the new client before adopting this mode and provide a separate owner-chosen HTTPS URL so older clients continue using their single-document endpoint.

1. On the owner's PC, create overlapping signed lists in the usual way. Keep chain, token and issuer identical, increment the sequence by exactly one, move both dates forward, and issue the next list strictly before the preceding expiry. Each lifetime must be at most `maxDocumentAgeSeconds` (currently 604800 seconds).
2. Assemble a public envelope containing only `format` and `documents`. This example uses the two shipped signed documents offline. Run from this package's root. It creates a local file and publishes nothing.

```bash
node --input-type=module <<'JS'
import { readFileSync, writeFileSync } from 'node:fs';
import { BEM_TESTNET_CONFIG as base } from './src/wallet/testnet-config.js';
import { inspectAllowlistDocument, RENEWAL_FORMAT } from './src/wallet/verification.js';
const paths = ['test/wallet/fixtures/seq1.signed.json', 'allowlist/pending/bsc-testnet-allowlist-seq2.signed.json'];
const documents = paths.map(path => JSON.parse(readFileSync(path,'utf8')));
const docText = JSON.stringify({ format: RENEWAL_FORMAT, documents }, null, 2) + '\n';
const config = { ...base, verification: { ...base.verification, renewal: 'overlap-v1' } };
for (const [time, sequence] of [['2026-12-26T08:54:59Z',1],['2026-12-26T08:55:00Z',2]]) {
  const r = await inspectAllowlistDocument({ docText, config, nowMs: Date.parse(time) });
  if (r.status !== 'VALID' || r.summary.sequence !== sequence) throw Error(JSON.stringify(r));
  console.log(time, r.summary);
}
writeFileSync('rollover-demo.json',docText,{flag:'wx'});
JS
```

3. For actual adoption, use the current and next signed files. Publish the same bundle at each new URL. In a separate reviewed change set `verification.renewal` to `'overlap-v1'` and `verification.documentUrls` to those URLs in the testnet config. A changed digest disables transfers until the owner reviews the new config. Preserve exact test pins for the new deployment. Run `npm run wallet:tools -- check-allowlist <bundle-file>` with the new config, confirm the active sequence and digest against the signed list, run the tests and repeat QA. The unchanged config deliberately refuses this format.
4. Once the successor is active, prepare the next pair (2 + 3, then 3 + 4). Publish each new pair during the current list's normal lifetime. The older signed member can expire in place. No manual publication at the minute of cutover is needed. Missing the next renewal still causes expiry.

Every mirror must respond and agree on the complete canonical envelope. Both Ed25519 signatures and all address, issuer, sequence and date bindings must validate, including the inactive member. Only the higher sequence applies once its issue time is within 300 seconds. Recipient lists are never combined. No fallback to a lower sequence is allowed if the selected member is expired, is below the configured minimum or omits the recipient. The clock is sampled after fetching and verifying all copies. Errors stop verification.

**Remaining limit.** The client has no persistent sequence memory. A previously signed, still-current pair can be replayed across sessions if every mirror returns it and its active sequence meets the configured floor. Raise `minSequence` after adoption of a newer list and obtain a fresh owner review for that config change. Clock accuracy, HTTPS delivery and revocation remain operational dependencies. This design does not supply instant revocation.

## 3. W14 fee comparison in MetaMask

**Historical procedure only.** Use the existing [receipt replay](../tools/receipt/README.md). Keep wallet QA paused pending review.

Use an isolated test-only profile with MetaMask only. No mainnet, no bridge and no real funds. The earlier submitted transfer `0x0beca8814909c63b5c832666221442158527fc44a53a69ef86514ec7f79cdf3f` at block 149563128 predates the fix. The later fee prompt was rejected. Both are owner-reported, not run here.

1. Record UTC, package SHA-256, OS, Node, npm, browser and extension versions. Run `npm test`, `npm run wallet:config:testnet`, then `npm start`. Require matching owner review and enabled user-confirmed testnet mode. Open <http://127.0.0.1:5173/src/web/wallet-testnet.html>.
2. Connect your test account A `0x9fd2044f102A433492b7a020de60D52BedbbE8B4`. Verify **chain 97** in both the page and MetaMask. Recipient B is `0x1452cB27FaE929923Fd8A2Ed3496D15Ab57B6b7E`. Require `VERIFIED` with the expected active sequence, fresh check time and expiry. Enter `0.00000001` TMTEST (one base unit).
3. Review the transfer. Confirm sender, recipient, token contract `0x6A39ebbd7f8fcA3e8f47617437260a5A3CCDAeEF`, amount 1 in base units, and native transfer value 0. Record estimated gas G, gas limit L, gas price P in wei per gas, estimated fee and maximum fee. One gwei equals 10⁹ wei. Check L = ceil(1.10 × G), estimate = G × P, maximum = L × P. Divide fee wei by 10¹⁸ for tBNB.
4. Before the 120-second preview expires, click once to open MetaMask. Record the wallet's unedited suggested gas limit, price and fee details. Confirm they agree with L and P, including units. A rounded display or "Site suggested" alone cannot establish a match. If exact details are unavailable, the chain or transaction differs, or anything is unclear, reject and record BLOCKED. Do not change the fee or retry automatically.
5. Only the owner may approve **one** testnet transfer after all comparisons pass. Inspect `https://testnet.bscscan.com/tx/<transaction-hash>`. Require success, the same chain, sender and token contract, zero native value, exactly one TMTEST transfer to B of 1 base unit, matching gas limit and gas price, gas used ≤ L and actual fee = gas used × effective gas price ≤ maximum. Estimated gas can differ from used gas. Report any wallet repricing or differing transaction type. If status is unknown, check wallet activity and the explorer before any further action.
6. Return the public transaction hash, block, observed fields above, verdict and redacted screenshots of the preview and wallet. Do not expose sensitive wallet details. On failure stop testing and disable testnet transfers in the owner's deployment pending review.

## 4. Optional Bitget Wallet checklist

Use Bitget alone in an isolated test profile, with a funded test account you control. Test A needs tBNB and TMTEST. Never import an existing recovery phrase for this exercise. Test B is the signed recipient. C must be an owner-chosen unlisted test address. Use the same page and record format as W14. The historical two-phase checklist in [WALLET_TESTNET.md](WALLET_TESTNET.md) began with transfers disabled. For a strict Phase 1 rerun, use an isolated copy with `transfers.enabled: false`, keep all public source values unchanged and verify the disabled state. Use the original reviewed build for Phase 2. Do not edit the deployed config for this rehearsal.

| Step | Owner action and pass criterion |
|---|---|
| Q1 | Load with Bitget only. No preselection, popup or request. Separately repeat discovery with both extensions, require two distinct entries. Display labels do not authenticate a provider. |
| Q2 / Q2b | Connect, approve account sharing only, verify account and chain 97. Disconnect, reconnect and reject. Expect `REJECTED_BY_USER` with no second prompt. |
| Q3 | Change accounts in the wallet and back. Account updates and previous checks and previews clear. |
| Q4 | Select a different **test** network yourself. Expect wrong network, `CHAIN_MISMATCH`, no fee preview and no automatic switch. Return to 97. |
| Q5 | Skip the optional live mainnet exercise under this run's chain-97 restriction. Record SKIPPED. Use `node --test test/wallet/testnet.test.js` for the offline refusal checks. |
| Q6 | Disconnect, reconnect, lock or revoke access. Require cleared account and disconnection status when reported. |
| Q7 | Try a 39-digit address, a broken mixed-case checksum and a name. All must be malformed. |
| Q8 | B must verify for the active chain, issuer, sequence and expiry. Check alone opens no wallet prompt. |
| Q9 | C must remain unverified. Review cannot proceed. Repeat in Phase 2 and require recipient refusal before fees or wallet prompt. |
| Q10 | On the reviewed enabled build, preview 1 base unit to B. Check all W14 fields, cancel, and require no prompt. |
| Q11 | Prepare again and reject the single wallet prompt. Expect nothing sent, confirmation disabled and no retry. |
| Q12 | Let the preview expire for more than 120 seconds. Confirmation must refuse without a prompt. |
| Q13 | Only if separately chosen by the owner, perform the W14 comparisons for one Bitget test transfer and verify the explorer receipt. Otherwise record OWNER pending. |
| Q14 | Leave connected for five minutes and reload. Expect no unsolicited requests or transaction. |

Return Q-by-Q PASS, FAIL, BLOCKED or SKIPPED, UTC, test environment and package hash, redacted screenshots for Q2, Q10, Q11, Q13, and any public Q13 transaction hash. A skipped or incomplete action is not a pass.
