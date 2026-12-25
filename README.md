# TapeMind

**Build a logic circuit, test every input, and share a result anyone can replay.**

[Open Circuit Studio](https://tapemind.xyz/) · [Watch the full video on X (1:35)](https://x.com/mefta_/status/2136196247338000502) · [Run locally](#run-locally) · [Developer SDK](sdk/README.md)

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
