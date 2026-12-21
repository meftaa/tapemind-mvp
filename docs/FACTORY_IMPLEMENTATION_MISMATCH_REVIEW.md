# Factory implementation mismatch on BNB Smart Chain (circuit #3151): research memo

> **Historical memo.** The [December 22 follow-up](FACTORY_FOLLOWUP.md) confirms the October and November factory upgrade receipts, reads the current slot and beacon owner at block 140686712, and reruns circuit 3151 at block 140686717. Both warnings remain. Source review and complete event coverage are still open. The following text preserves the earlier evidence and its limits.

Scope: read-only documentary research. No RPC call, no alternate endpoint, no transaction, no deployment, no tape-out, and no change to source code, tests or the live reports was made for this memo. Research date: 2026-12-16 by the build container's clock (the date/clock discrepancy is a separate, unresolved item; see the last section). Section 7 records evidence that the user provided afterwards; it was not obtained or re-checked in this environment.

## 1. Summary and status

**Status: UNRESOLVED.**

- The live report records that, at BNB Smart Chain block 139689068, the TapeOut processor factory's ERC-1967 implementation slot held `0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4`, while TapeMind's pinned value is `0xa68ccf4931d98ad0a4be15ee40542edc0dec6422`. The factory was also reported as not sealed (`isSealed()` = false).
- New, directly verified from the official repositories: the official TapeKit reference implementation replaced its pinned BNB Smart Chain factory implementation with a **third** value, `0x77080dd83c16bdf6d71055c3a191fc890b5a8fe2`, in commit `37c617e7e332787c8a32a81e4d7d05a28a06c156` (2026-10-22), and still pins it at TapeKit `main` (`ebf861bced437b99f20b71deb1445340ea018206`, 2026-11-23). The commit message states that the factory implementations changed and the circuit beacons were renounced on 2026-10-22. An unmerged TAP-10 v1.2 draft in the TAPs repository says the same.
- So TapeMind's pinned value is out of date against the official reference implementation. That is a documented fact. It does **not** explain the reported value: `0x51535d8e…` appears in no official source found (TAPs and TapeKit, every branch and every pull-request head), and it is neither the old (`0xa68ccf49…`) nor the documented new (`0x77080dd8…`) implementation.
- The cause of the reported value is therefore unresolved. Both warnings stand unchanged: **the factory implementation differs from the pinned list**, and **the factory is not sealed**.
- Follow-up evidence from the user (section 7): a user-run read at block 139712477 returned the same factory implementation, `isSealed()` false, a zero beacon owner and 9,376 bytes of code at `0x51535d8e…`; a BscScan screenshot shows that contract created at block 132387602; the factory's events page could not show older events, so no `Upgraded` event was confirmed or ruled out. This makes a one-off misreading less likely, but it does not establish when or how the slot was changed, or by whom. **Status stays UNRESOLVED.**
- The #3151 result stays as narrow as it was: POPCOUNT8 matched 256/256 for processor `0xb1024b89886b9a34aa4ff5f31c411d708b20a14c`, circuit #3151, spec SHA-256 `0x2b335a11…2049a0`, at block 139689068, with the local TAP-02 simulation agreeing. It says nothing about the factory, the protocol, any wallet or the system as a whole.

## 2. What the report says, and what each warning means

Values copied from `examples/live/live-bsc-3151.json` (report SHA-256 `0x9e8b0f49f2cd77f2e13aed35c4d90ce8553e853f4e5f2a52e9ff7ca056a80425`; file not modified). They come from the commissioning user's own run and were not re-read here.

| Item | Value in the report |
|---|---|
| Network / chain ID | BNB Smart Chain, expected 56, node reported 56 |
| Pinned block | 139689068 (`0x8537c6c`), hash `0x7543253ad9b00e53be19464bc66d5771c7a882f8a51bd0b77c538fe16f41bcbd`, block time 2026-12-16T13:26:30Z |
| RPC | `https://bsc-dataseed.bnbchain.org` (single endpoint) |
| Factory (UUPS proxy) | `0x68224f668083c29e9800be2a646d42d18cedf7e2` |
| Factory implementation, read | `0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4` (`eth_getStorageAt` of slot `0x360894a1…382bbc`) |
| Factory implementation, pinned in TapeMind | `0xa68ccf4931d98ad0a4be15ee40542edc0dec6422` (`src/core/networks.js`) |
| `isSealed()` | false |
| Circuit beacon | `0xf8d6d8eb894d6971c8976ad8b4971cbefe028156` |
| Beacon `implementation()` | `0x8e1d125def6d3826c278299273a0760d47626068`, matches pinned |
| Processor proxy code hash | `0xd8c4b0216e0aadd615fbd134465b6af060a11769edc7c844d8f14d1b8a783992`, matches pinned |
| `isCPU(processor)` | true |
| Beacon `owner()` | **not read** (TapeMind 0.1.0 does not read it) |

Where TapeMind's pinned values come from: `src/core/networks.js` cites `https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md` and `…/TAP-10.md` (Deployments). The URLs name the `main` branch, not a commit, so the code records no commit identifier. In the TAPs history, TAP-02 last changed in `d8fb3de` (2026-10-04) and TAP-10 in `8dc19e4` (2026-09-28), and both list `0xa68ccf49…` at every commit since; TAPs `main` is at `527477ecb7cf68ee9e86d8292669d57fe1680572` (2026-11-10). The TAP-02 and TAP-10 files fetched from `main` on 2026-12-16 have SHA-256 `8db03f62…d8850f` and `7c5e87c3…b159d4`, identical to that commit.

**Warning 1, `factory_impl` (WARN).** Exact meaning in the code (`src/core/verify.js`, lines 201–208): the 20-byte address in the factory's ERC-1967 implementation slot at the pinned block is not equal to the constant pinned in `networks.js`. It means the code behind the factory at that block is not the code TapeMind's list names, and TapeMind has not reviewed it. The report's text "(the factory has been upgraded or the list is out of date)" is the code's fixed wording listing two possibilities; it is not a finding about which one is true.

**Warning 2, `factory_sealed` (WARN).** Exact meaning in the code: `isSealed()` on the factory returned a value other than 1 at the pinned block, so the factory has not been sealed and its owner can still upgrade it. The report adds that "the factory owner can still upgrade circuit code" and that "processor code can be upgraded after this check". The official TapeKit commit `37c617e` and the TAP-10 v1.2 draft state that the circuit beacon was renounced (owner 0) on 2026-10-22, which in their model fixes the code of existing processors. TapeMind did not read `beacon.owner()`, so whether that held at block 139689068 is **not verified**. The same sources also say that, while the factory is unsealed, whoever controls it can still change the processor table and deregister a processor (`isCPU`), which TapeMind's "registered" check relies on. The warning therefore stands as written; its wording about the upgrade path is a point to check, not a reason to soften it.

## 3. Evidence table

"Directly verified" means read here from the primary source (repository content obtained by `git clone` of the official repositories, or the project's own files). "Reported" means stated by a source and not independently checked here.

| # | Value / statement | Source | Source type | Status |
|---|---|---|---|---|
| E1 | Slot read `0x51535d8e…fc4`, `isSealed()` false, block 139689068, hash `0x7543…bcbd`, chain ID 56 | `examples/live/live-bsc-3151.json` | Project report from the user's own read-only run | Reported (on-chain values not re-read; report hash, spec hash, netlist hash and text rendering were checked offline earlier, see README) |
| E2 | TapeMind pinned factory implementation `0xa68ccf49…6422`, source cited as TAPs `blob/main` | `src/core/networks.js` | Project source | Directly verified |
| E3 | TAP-02 Deployments: factory `0x68224F66…F7e2` (UUPS), implementation `0xa68cCF49…6422` "matches", not sealed, measured 2026-09-29 at block 124,767,866 | [TAP-02 @ 527477e](https://github.com/TapeOutProtocol/TAPs/blob/527477ecb7cf68ee9e86d8292669d57fe1680572/TAPs/TAP-02.md#deployments) | Official spec (Draft, updated 2026-10-04) | Text directly verified; the on-chain measurement is reported |
| E4 | TAP-10 v1.1 Deployments: same factory implementation as seal constant; read 2026-09-27 at block 124389612; factory not sealed | [TAP-10 @ 527477e](https://github.com/TapeOutProtocol/TAPs/blob/527477ecb7cf68ee9e86d8292669d57fe1680572/TAPs/TAP-10.md#deployments) | Official spec (Draft v1.1, updated 2026-09-28) | Text directly verified; measurement reported |
| E5 | TapeKit commit: "On 2026-10-22 both processor beacons were renounced … The factory stays upgradeable"; pinned BSC factory implementation changed from `0xa68ccf49…` to `0x77080dd83c16bdf6d71055c3a191fc890b5a8fe2` | [TapeKit commit 37c617e](https://github.com/TapeOutProtocol/TapeKit/commit/37c617e7e332787c8a32a81e4d7d05a28a06c156) (`kernel/src/config.js`, `send/contracts/script/deploy-page.mjs`, tests) | Official reference implementation | Commit content directly verified; the on-chain events it describes are reported |
| E6 | TapeKit `main` still pins `0x77080dd8…8fe2` for BSC | [TapeKit @ ebf861b, kernel/src/config.js line 69](https://github.com/TapeOutProtocol/TapeKit/blob/ebf861bced437b99f20b71deb1445340ea018206/kernel/src/config.js#L69) | Official reference implementation | Directly verified |
| E7 | TAP-10 v1.2 draft: BSC factory implementation `0x77080dD8…8fe2` "since 2026-10-22; before … `0xa68cCF49…6422`"; beacon owner `0x0…0`, renounced 2026-10-22 at block 129161678; read 2026-11-03 at block 131397702; factory not sealed | [TAP-10 @ 6dbb2d3 (branch `tap-10-v1.2`, PR #88 head)](https://github.com/TapeOutProtocol/TAPs/blob/6dbb2d3ef596c240620e9617aa973f21bf882a48/TAPs/TAP-10.md#deployments) | Official repository, unmerged draft | Text directly verified; not in `main` (checked by git ancestry); PR #88's open/closed state not checked (GitHub API not available here); measurements reported |
| E8 | `0x51535d8e…` appears in no file and no change of TAPs or TapeKit on any branch or pull-request head | Full clones of both repositories with all branches and `refs/pull/*/head`, searched case-insensitively (`git grep`, `git log -G`) | Official repositories | Directly verified (absence in these repositories only) |
| E9 | Web search for the full address returned no relevant result | Web search, 2026-12-16 | Search engine | Verified absence of indexed hits only; weak evidence |
| E10 | Verified source, deployer and creation block of `0x51535d8e…` | [BscScan address page](https://bscscan.com/address/0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4#code) | Block explorer | **Not verified**: this environment's proxy refused bscscan.com (HTTP 403); no workaround was tried |
| E11 | Verified source of `0x77080dd8…` | [BscScan address page](https://bscscan.com/address/0x77080dd83c16bdf6d71055c3a191fc890b5a8fe2#code) | Block explorer | **Not verified** (same reason) |
| E12 | ERC-1967 slot `0x360894a1…382bbc` and event topic `Upgraded(address)` = `0xbc7cd75a20ee27fd9adebab32041f755214dbc6bffa90cc0225b39da2e5c2d3b` | Recomputed with the project's `src/core/keccak.js`; both match TAP-10 | Local computation | Directly verified |
| E13 | `0x51535d8e…fc4` created in transaction `0xd1077e26c94f4e404b7500ded06a01ce9192d076fdfa9ab8ac2a91d7e3bc88ee` at block 132387602, from `0x571d447f4f24688eC35Ccf07f1D6993655F6aF15` (transcribed from the screenshot; see section 7) | BscScan address page, via the user's screenshot | Block explorer, user-provided screenshot | Reported (user-provided BscScan screenshot; not seen here) |
| E14 | At block 139712477 (hash `0x768cd6f3a9ad3ced50b3ef5df1371a08f0ac1b42904dbc95cc5c7441aed6ddea`): factory implementation `0x51535d8e…fc4`, `isSealed()` false, beacon `owner()` zero address, code present at `0x51535d8e…` (9,376 bytes) | User-run follow-up read on their own machine | Read-only JSON-RPC, user-run | Reported (user-run follow-up read; not a re-read of block 139689068) |
| E15 | Factory events page showed only the latest 25 events and warned that event logs were temporarily unavailable | BscScan factory events page, as described by the user | Block explorer, user-provided | Reported; no `Upgraded` event confirmed or ruled out |

## 4. Observations, confirmed facts and hypotheses

### Observations (what the report shows; not re-read here)

- At block 139689068 the factory slot held `0x51535d8e…`; `isSealed()` was false; the beacon implementation and processor proxy code hash matched the pinned values; chain ID was 56.

### Confirmed facts (from primary sources, directly verified)

1. TapeMind's pinned factory implementation is the value in TAP-02 and TAP-10 v1.1 on TAPs `main`, cited without a commit identifier (E2–E4).
2. The official TapeKit reference implementation changed its pinned BSC factory implementation to `0x77080dd8…` on 2026-10-22 and still pins it (E5, E6). TapeMind's pinned value is therefore out of date against the official reference implementation. The merged TAPs on `main` still list `0xa68ccf49…`.
3. The reported value `0x51535d8e…` matches neither the old nor the documented new implementation, and appears in no official repository content found (E8).
4. TapeMind 0.1.0 does not read `circuitBeacon.owner()`, which the newer official model uses to decide whether processors are frozen.

### Hypotheses (none confirmed)

| Hypothesis | For | Against / missing | Status |
|---|---|---|---|
| H1. The factory was upgraded again after the documented 2026-10-22 upgrade (between blocks 131397702 and 139689068) | Official sources document that this factory is upgradeable and was upgraded once; `isSealed()` false; contract created at block 132387602 and the same value read again at 139712477 (E13, E14, reported) | No official record of a second upgrade; no `Upgraded` event or upgrade transaction seen (E15); source of `0x51535d8e…` not seen | Open (consistent with the follow-up evidence; see section 7) |
| H2. TapeMind's list is stale | Confirmed as a fact (fact 2) | Stale relative to `0x77080dd8…`, but the reported value is not `0x77080dd8…`, so staleness alone does not explain it | Partly confirmed; not the explanation of the observed value |
| H3. Proxy interpretation (wrong slot or wrong proxy pattern) | — | TAP-02 and TAP-10 both name the factory a UUPS proxy and say to compare the ERC-1967 implementation slot; TapeMind reads exactly that slot (constant recomputed, E12) and TapeKit does the same | Not supported; not excluded without the raw slot word |
| H4. Wrong network | — | Report shows chain ID 56, `isCPU` true, beacon implementation and proxy code hash equal to the BSC values, netlist byte-identical to the TAP-02 vector for #3151 | Not supported |
| H5. Report or decoding bug | — | Report is internally consistent (hash recomputes, text = render(JSON)); the slot is decoded strictly (66-character word) | Less likely after the user-run follow-up read returned the same value at a new block (E14); not excluded by a read from the same endpoint |
| H6. The single node returned a wrong value | Only one endpoint was used; TAP-10 requires agreement of several operators for seal checks | Testing this needs a second operator, which this review is instructed not to suggest | Open, out of scope here |
| H7. An upgrade to code that the TapeOut project has not published or reviewed | Value is absent from official repositories | No evidence about who set it or what it does; a contract's creator is not necessarily the account that changed the factory's slot | Open |

## 5. Smallest safe next check (read-only, block-pinned)

*Follow-up:* the user has since run the block-pinned read below at block 139712477, and looked at the BscScan pages (section 7). What is still missing is the factory's `Upgraded` event history (block and transaction of the change to `0x51535d8e…`), which the events page could not show. Reading that history from a source that shows the full log, once BscScan's event logs are available again, is the remaining step; the original proposal is kept below as written.

Two constraints shape this. Block 139689068 itself can no longer be re-read on the documented endpoint: TAP-02 (Security Considerations) measured that bsc-dataseed keeps about 128 blocks of state. And this project's README records, from the BNB Chain JSON-RPC documentation, that `eth_getLogs` is disabled on `https://bsc-dataseed.bnbchain.org` (that page could not be re-opened from this environment, so treat this as reported). A log query for `Upgraded` events is therefore not the next step on that endpoint, and switching endpoints is out of scope.

**Proposed check (owner's own machine, same documented endpoint, no wallet, no signing).** Pick one fresh block and read four values at exactly that block, in one batch, right away:

```bash
RPC=https://bsc-dataseed.bnbchain.org
B=$(curl -s $RPC -H 'content-type: application/json' --data '{"jsonrpc":"2.0","id":0,"method":"eth_blockNumber","params":[]}' | sed -E 's/.*"result":"([^"]+)".*/\1/')
echo "pinned block $B"
curl -s $RPC -H 'content-type: application/json' --data '[
 {"jsonrpc":"2.0","id":1,"method":"eth_getStorageAt","params":["0x68224f668083c29e9800be2a646d42d18cedf7e2","0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc","'$B'"]},
 {"jsonrpc":"2.0","id":2,"method":"eth_call","params":[{"to":"0x68224f668083c29e9800be2a646d42d18cedf7e2","data":"0x631f9852"},"'$B'"]},
 {"jsonrpc":"2.0","id":3,"method":"eth_call","params":[{"to":"0xf8d6d8eb894d6971c8976ad8b4971cbefe028156","data":"0x8da5cb5b"},"'$B'"]},
 {"jsonrpc":"2.0","id":4,"method":"eth_getCode","params":["0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4","'$B'"]}]'
```

The four reads are: (1) the raw 32-byte ERC-1967 slot word of the factory, (2) `isSealed()`, (3) the circuit beacon's `owner()`, which TapeMind 0.1.0 never read, and (4) whether `0x51535d8e…` has code. Save the output with the block number. None of these changes anything on chain.

How it separates the hypotheses:

- Raw slot word ends in `51535d8e…fc4` again and (4) returns code: the earlier value is reproduced at a new block, which counts against a one-off report, decoding or transcription error (H5). It does not by itself show when or by whom the change was made (H1, H7), and a single endpoint cannot exclude H6.
- Raw slot word ends in `77080dd8…8fe2`: the block-139689068 reading is not reproduced; H5/H6, or a further change back, become the leading questions.
- Any other value: record it; it is new evidence and the cause stays open.
- (3) returns zero: matches the official statement that the beacon was renounced (processors frozen), which bears on the wording of Warning 2 (not on whether it stands). A non-zero owner contradicts the official sources and is itself a finding.

**Complementary read with no RPC.** Open the BscScan pages for `0x51535d8e…` and `0x77080dd8…` and the factory's event history (E10, E11), and record for `0x51535d8e…` whether it has verified source, its contract name, its creator and its creation block, and the block and transaction of any `Upgraded` event (topic `0xbc7cd75a…2d3b`, E12) that names it. That is what would distinguish H1 from H7. It was not possible from this environment.

Until these are done, keep the cause unresolved and keep both warnings.

## 6. Sources

- TAPs repository: <https://github.com/TapeOutProtocol/TAPs>
  - `main` at `527477ecb7cf68ee9e86d8292669d57fe1680572` (2026-11-10). TAP-02 last changed `d8fb3de` (2026-10-04); TAP-10 last changed `8dc19e4` (2026-09-28). The repository has no git tags (`git ls-remote --tags`); GitHub releases were not checked.
  - Branch `tap-10-v1.2` / PR #88 head `6dbb2d3ef596c240620e9617aa973f21bf882a48` (2026-11-03), not merged into `main`.
- TapeKit repository: <https://github.com/TapeOutProtocol/TapeKit>
  - Commit `37c617e7e332787c8a32a81e4d7d05a28a06c156` (2026-10-22), "Processors frozen: … update pinned factory implementations …".
  - `main` at `ebf861bced437b99f20b71deb1445340ea018206` (2026-11-23); no later change to the pinned factory implementation. No git tags.
- BscScan pages (not reachable from this environment): <https://bscscan.com/address/0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4#code>, <https://bscscan.com/address/0x77080dd83c16bdf6d71055c3a191fc890b5a8fe2#code>, <https://bscscan.com/address/0x68224f668083c29e9800be2a646d42d18cedf7e2>.
- Project files: `examples/live/live-bsc-3151.json` / `.txt`, `examples/live/ATTEMPT.md`, `src/core/networks.js`, `src/core/verify.js`, `src/core/adapter.js`.

Method note: the GitHub REST API was not available to this session for these repositories, so history was read by anonymous `git clone` of the public repositories (all branches and pull-request heads fetched). Pull-request state, issue discussions and comments were therefore not read.

## 7. Follow-up evidence provided by the user (2026-12-16)

Everything in this section was provided by the user after the memo above was written. None of it was obtained or re-checked in this environment, which still cannot reach BscScan or any RPC endpoint.

**BscScan screenshot (user-provided).** Based on the user-provided BscScan screenshot, implementation `0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4` was created in transaction `0xd1077e26c94f4e404b7500ded06a01ce9192d076fdfa9ab8ac2a91d7e3bc88ee` at block 132387602 (`0x7e41312`), from `0x571d447f4f24688eC35Ccf07f1D6993655F6aF15`.

- The creator address above is taken from the user-provided screenshot (40 hexadecimal characters after `0x`). An earlier transcription, recorded in an earlier version of this memo, contained 41 hexadecimal characters after `0x`. The user-provided screenshot was later rechecked and shows `0x571d447f4f24688eC35Ccf07f1D6993655F6aF15`. The origin of the earlier extra character is not established. The address has not been checked against BscScan from this environment.
- Creating an implementation contract and setting the factory's implementation slot to it are separate acts. The creator of `0x51535d8e…` is not shown to be the account that changed the factory, and nothing here says the code is safe or reviewed.

**User-run follow-up read at block 139712477.** The user ran a read-only check on their own machine at BNB Smart Chain block 139712477 (`0x853d7dd`), hash `0x768cd6f3a9ad3ced50b3ef5df1371a08f0ac1b42904dbc95cc5c7441aed6ddea`. It returned:

| Read | Result |
|---|---|
| Factory ERC-1967 implementation | `0x51535d8e41fe8e9b26134ed6deeee71a66b33fc4` (same as the report) |
| `isSealed()` | false |
| Circuit beacon `owner()` | zero address |
| Code at `0x51535d8e…` | present, 9,376 bytes |

This is a follow-up read at a later block. It is **not** a historical re-read of block 139689068, and it does not change or replace the original live report.

**BscScan factory events page (user-provided).** The page showed only the latest 25 events and warned that event logs were temporarily unavailable. No `Upgraded` event was confirmed or ruled out.

**What this changes, and what it does not.**

- The reported implementation is reproduced at a later block (E14), so a one-off report, decoding or transcription error at block 139689068 (H5) is less likely. One endpoint cannot exclude H6.
- The contract's creation block, 132387602, is later than block 131397702, at which the TAP-10 v1.2 draft reports the slot held `0x77080dd8…` (E7). If both reported values are accurate, the slot changed to `0x51535d8e…` at some block from 132387602 to 139689068. That is consistent with H1, but it rests on reported values only, and no `Upgraded` event or upgrade transaction has been seen.
- A zero beacon owner matches the official statement that the circuit beacon was renounced (E5, E7). It bears on the wording of Warning 2 about upgrading processor code, not on whether the warning stands: the factory is still unsealed, and its implementation is still not the one this project lists or the one TapeKit pins.
- Who changed the factory's implementation, when exactly, and whether that code was reviewed remain unknown. **Status: UNRESOLVED.** Both warnings stand.

## 8. Date/clock discrepancy (separate, unresolved)

Not investigated in this memo and unchanged: the build container's clock and the block time in the report read 16 December 2026, while the user's session has shown 8 December 2026. Nothing above depends on it or resolves it.
