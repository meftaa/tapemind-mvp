# TapeMind

**Build a logic circuit, test every input, and share a result anyone can replay.**

[Open Circuit Studio](https://tapemind.xyz/) · [TapeGit](https://tapegit.com/repo.html?r=1.2.507) · [X Layer deployment](#x-layer-deployment) · [Watch the full video on X (1:35)](https://x.com/mefta_/status/2136196247338000502) · [Run locally](#run-locally)

[![CI](https://github.com/meftaa/tapemind-mvp/actions/workflows/ci.yml/badge.svg)](https://github.com/meftaa/tapemind-mvp/actions/workflows/ci.yml)
[![Node.js 20 or newer](https://img.shields.io/badge/Node.js-20%2B-166534)](package.json)
[![MIT license](https://img.shields.io/badge/license-MIT-087f73)](LICENSE)

[![Watch the full TapeMind video on X — a circuit fails the fourth test, then passes after rewiring](preview/tapemind-preview.gif)](https://x.com/mefta_/status/2136196247338000502)

**[▶ Watch the full video on X](https://x.com/mefta_/status/2136196247338000502)** · [Download MP4](https://raw.githubusercontent.com/meftaa/tapemind-mvp/main/preview/tapemind.mp4) · 720p · 16.4 MiB

Three input combinations pass. The fourth exposes a wiring mistake. The video follows that failure from the 3D board to the truth table, then shows how a second person can replay the check with a circuit passport.

## Try a spending limit

Open [Studio](https://tapemind.xyz/#studio) as a guest and enter **Allow up to 10**. Try an amount of **10**, then **11**. The first passes because the limit is inclusive. The second fails. Select a cell in the decision grid to trace how the signal reaches the output.

Both inputs are four bits wide. With 16 possible amounts and 16 possible limits, TapeMind can check all **256 pairs** against `amount <= limit`. Two circuits agree on every pair but use different amounts of logic.

| Design | NAND gates | Logic depth | Matching pairs |
| --- | ---: | ---: | ---: |
| Borrow ripple | 20 | 8 | 256 / 256 |
| Multiplexer chain | 30 | 11 | 256 / 256 |

[Inspect the comparison](examples/arena/arena-spend-cap.json) or run `npm run arena:check` locally. You can also export the simulation as standalone HTML.

## X Layer deployment

**[TapeMind processor #507](https://www.oklink.com/xlayer/address/0xE55662cDa65F3eD78efedf177152a59f6543d295) · [Circuit #1](https://www.oklink.com/xlayer/tx/0xef8216945990c6c3fd2603eb0500967622dc025a0b41b36ab22b3d6fcf900adb) · [TapeGit repository](https://tapegit.com/repo.html?r=1.2.507)**

On 25 December 2026, we deployed the spending-limit rule above to **X Layer mainnet** (chain ID `196`). Circuit #1 returns `1` when the amount is at or below the limit and `0` otherwise. It evaluates the rule without moving funds.

We queried the deployed circuit for **all 256 input pairs**. Every result matched the [spending-limit specification](examples/specs/spend-cap.json). TapeOut Canvas adds two NAND gates to buffer the output of the 20-gate borrow-ripple design. The deployed circuit therefore uses **22 NAND gates**, with eight input pins, one output and no stored state.

### Clone the on-chain source

The [TapeGit snapshot](https://tapegit.com/repo.html?r=1.2.507) contains **633 files** from [GitHub revision `2ae38d2d`](https://github.com/meftaa/tapemind-mvp/commit/2ae38d2d181405d2a96f2bc329cf2dfb54c9dc03). It has its own single-commit history. The nine files in `preview/` remain on GitHub, and the snapshot links to the GIF and video at that revision. Later GitHub changes require a separate TapeGit push.

Install the [TapeGit Git helper](https://tapegit.com/guide.html), then run these commands. Cloning requires no wallet.

```sh
git clone tape://1.2.507.tape tapemind-onchain
cd tapemind-onchain
git fsck --strict
git rev-parse HEAD
```

At publication, a fresh clone passed the integrity check and matched every file in the prepared snapshot. The original TapeGit commit is `94d262fd9e808433e6e34dad155cfab973884621`.

<details>
<summary><strong>Deployment receipts, contract addresses and verification data</strong></summary>

### Transaction receipts

| Event | X Layer block | Transaction |
| --- | ---: | --- |
| Created TapeMind (TMIND) processor #507 | 79,444,066 | [`0x4fe86d4e…ab5d85`](https://www.oklink.com/xlayer/tx/0x4fe86d4e073d1a8074e4a025566c80ae97621e65074f304bb5119b9dd2ab5d85) |
| Minted 22 NAND transistors | 79,444,157 | [`0x1f1b2dfe…81910a`](https://www.oklink.com/xlayer/tx/0x1f1b2dfee002bde1e33fe8be22bf02c7c53bb39bebb182b43f0238b42281910a) |
| Deployed circuit #1 | 79,444,165 | [`0xef821694…900adb`](https://www.oklink.com/xlayer/tx/0xef8216945990c6c3fd2603eb0500967622dc025a0b41b36ab22b3d6fcf900adb) |
| Opened the circuit container | 79,444,279 | [`0x2c90bc76…05e700`](https://www.oklink.com/xlayer/tx/0x2c90bc767d7867a611a9ece954c8a28370bf9b2f03eac3f72a51e33ff105e700) |
| Published the snapshot to `main` | 79,445,061 | [`0xe85a3a28…b675a4`](https://www.oklink.com/xlayer/tx/0xe85a3a28a3a585a20b0e4f87260d9e5080b88ef2abf4a86ab3a0f64fd8b675a4) |
| Set `HEAD` to `refs/heads/main` | 79,445,062 | [`0xbf66e49e…9fd122`](https://www.oklink.com/xlayer/tx/0xbf66e49e775efa688b98c1a4c5655421e8d97c0e33c7a6f35c52c7ae679fd122) |

### Contracts and storage

| Component | X Layer address |
| --- | --- |
| Processor #507 · circuit contract | [`0xE55662cDa65F3eD78efedf177152a59f6543d295`](https://www.oklink.com/xlayer/address/0xE55662cDa65F3eD78efedf177152a59f6543d295) |
| TMIND transistors | [`0x5FBCd48F8CAB327B4C751F2d577AC69C4f90E7e8`](https://www.oklink.com/xlayer/address/0x5FBCd48F8CAB327B4C751F2d577AC69C4f90E7e8) |
| Circuit #1 · repository container | [`0x003493E610267Bcf6966A12b0D371ec787111D0A`](https://www.oklink.com/xlayer/address/0x003493E610267Bcf6966A12b0D371ec787111D0A) |
| TapeOut factory | [`0x1f09daefa827f02cbb40967cc91b259763760761`](https://www.oklink.com/xlayer/address/0x1f09daefa827f02cbb40967cc91b259763760761) |
| Container opener | [`0x536add8f30f03b69f6fbf29d425a816a0dc50106`](https://www.oklink.com/xlayer/address/0x536add8f30f03b69f6fbf29d425a816a0dc50106) |
| TapeGit storage registry | [`0xd6efb7adcc9c83dc4924ad56f6a8e4e969b9adb6`](https://www.oklink.com/xlayer/address/0xd6efb7adcc9c83dc4924ad56f6a8e4e969b9adb6) |
| TapeGit branch registry | [`0x29a46c3c3a29065551e6ae7fc3070fc600db9adb`](https://www.oklink.com/xlayer/address/0x29a46c3c3a29065551e6ae7fc3070fc600db9adb) |

- **Processor** — TapeMind (`TMIND`), supply cap of 1,000,000 transistors, creator-set price of 0 BEM per transistor.
- **Circuit encoding** — 154 bytes. The low four bits encode the amount and the high four bits encode the limit. For example, `0xAA` passes (10 ≤ 10) and `0xAB` fails (11 > 10).
- **Netlist SHA-256** — `767388b701614ce96a29ba811c218a006e7eb97ab7886154b1b049e90e0e1fea`
- **Git tree** — `d77ae2044c0fe1bd43a3d5a91fad802677555b1d`
- **One-time setup fees** — 0.10 BEM for the processor, 0.01 BEM for the mint batch, 0.0013 OKB for the circuit and 0.08 OKB for the container, excluding gas.
- **Initial upload** — 1,999,635 bytes across two Git packs and 85 data chunks. The upload account spent 0.00899052 OKB in gas across 88 transactions, including the pack index and branch updates.

</details>

## Explore the workspace

| Tool | What you can do |
| --- | --- |
| [Studio](https://tapemind.xyz/#studio) & [Copilot](https://tapemind.xyz/#copilot) | Ask a circuit question in English or Chinese. Try `Build XOR`, inspect the proposed gates, then test or simplify the design. |
| [Templates](https://tapemind.xyz/#templates) & [Builder](https://tapemind.xyz/#builder) | Start with a voting rule or an access check. Drag wires between pins, arrange gates in 2D and follow live signals on a rotatable 3D board. |
| [Passport](https://tapemind.xyz/#passport) | Compare the full truth table with the target rule. Find the first mismatch, spot unused gates and export a JSON record for independent replay. |
| [Apps](https://tapemind.xyz/#apps) | Turn a circuit into a calculator. Share a link, copy a sandboxed iframe or download an offline HTML file. |
| [Projects](https://tapemind.xyz/#projects) & [Activity](https://tapemind.xyz/#activity) | Save named versions of a design. Activity keeps the last 20 saved simulations in this browser. |
| [Community](https://tapemind.xyz/#community) | Fork a shared circuit or solve a mission within a gate budget. Public submissions are permanent. Keep private designs out of posts. |
| [Radar](https://tapemind.xyz/#radar) | Inspect public circuit data at a specific block. Watch up to five IDs per processor while the tab is visible. |
| [Developers](https://tapemind.xyz/#developers) & [Workbench](https://tapemind.xyz/workbench/) | Run batch checks, explore the 73-role sandbox, review Guardian decisions and compare circuit snapshots. |

### Saving and privacy

- **Guest mode** keeps your draft and versions in this browser. The interface supports English, 简体中文 and বাংলা.
- **Google sign-in** enables an optional username and syncs your Builder draft plus up to 100 named versions. Choose **Import guest projects from this browser** in your profile to copy existing work. The originals stay on the device. If edits conflict, you choose which version to keep. [Account guide](docs/ACCOUNTS.md)
- **Generate** handles supported logic gates, NAND synthesis, resistor networks, unloaded voltage dividers and first-order RC calculations locally. Other questions may go to the hosted model. Omit secrets and verify generated suggestions against the rule. [How generation works](docs/GENERATE.md)

> [!IMPORTANT]
> A matching passport establishes agreement with the selected rule over the tested inputs. It cannot establish deployment, adoption or transaction safety. Wallet connections, signing and transfers are paused on the hosted site during [origin review](docs/review/metamask/UPDATE.md). The [Wallet tab](https://tapemind.xyz/#wallet) can query a public BSC Testnet balance by address. No wallet is needed for circuit design or replay.

## Run locally

Use Git and Node.js 20+ with npm. The following install matches [CI](.github/workflows/ci.yml).

```sh
git clone https://github.com/meftaa/tapemind-mvp.git
cd tapemind-mvp
npm ci --omit=dev --ignore-scripts --no-audit --no-fund
npm start
```

Open [Circuit Studio](http://127.0.0.1:5173/src/web/studio.html) or the [sandbox workbench](http://127.0.0.1:5173/). The local server uses a sample community board. Google sign-in, cloud sync and hosted inference require the deployed services.

### Replay a passport

From the repository root, run the 51 bundled examples across nine rules. Save the first passport and check it independently with Node.js or Python 3.9+.

```sh
node sdk/cli.mjs batch sdk/examples.json > results.json
node -e "console.log(JSON.stringify(require('./results.json')[0].passport))" > first.json
node sdk/cli.mjs replay first.json
python3 sdk/tapemind.py first.json
```

Both replay tools work offline. Exit code `0` means every row matched, `1` indicates a counterexample and `2` indicates invalid evidence or an unsupported rule. See the [SDK guide](sdk/README.md) for input limits and CI integration.

## Development and verification

```sh
npm test
npm run arena:check
npm run os:manifests:check
npm run os:matrix:check
```

<details>
<summary>Recorded sandbox baseline</summary>

[![Recorded sandbox test result](https://img.shields.io/badge/tests-1185%2F1185%20passing-15803d)](docs/ROADMAP.md)

The sandbox records this historical result for consistency with its API and dashboard. See [CI runs](https://github.com/meftaa/tapemind-mvp/actions/workflows/ci.yml) for current results.

```sh
npm test  # 1185 tests, no network needed
```

</details>

### Further reading

- [Studio guide](docs/STUDIO.md) · [Workspace walkthrough](docs/V3.md) · [Technical reference](docs/TECHNICAL_README.md)
- [Public circuit checks](docs/PUBLIC_CHECKS.md) · [Read-only watcher](tools/watch/README.md) · [Guardian review](docs/GUARDIAN_CHECKS.md)
- [Mainnet readiness](MAINNET_READINESS.md) · [Security reporting](SECURITY.md) · [Roadmap](docs/ROADMAP.md)

Contributions are welcome. Include a reproducible example and the expected output when reporting a mismatch. For changes to circuit logic, add a regression test and run the checks above.

TapeMind is an independent community project unaffiliated with TapeOut. Released under the [MIT License](LICENSE).
