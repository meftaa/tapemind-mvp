# TapeMind circuit passports

**LOCAL ONLY — NOT TAPED OUT**

Reproduce small, single-output NAND circuits without accounts or network calls. Run these examples from the checkout root with Node 20+ or Python 3.9+. The SDK uses relative source imports, so keep the source tree together. No package installation is needed for these commands.

## Run the examples

```sh
node sdk/cli.mjs batch sdk/examples.json > results.json
node -e "console.log(JSON.stringify(require('./results.json')[0].passport))" > first.json
node sdk/cli.mjs replay first.json
python3 sdk/tapemind.py first.json
```

The example file has 51 cases across nine rules and supported widths. A batch accepts an array of 1–100 objects like `{"design":{"inputs":2,"gates":[[2,3]]},"target":"NAND"}`. Output order follows the input. Each result is MATCH, MISMATCH or ERROR. Node CLI files are limited to 1 MB. Replay takes a single passport object, not a batch wrapper. The Python and browser replay file limit is 32,000 bytes. Use unique JSON keys and ordinary integer values. Exit codes for either CLI:

- 0 — all rows matched
- 1 — at least one counterexample
- 2 — invalid input, altered evidence or unsupported rule

## JavaScript

```js
import {createPassport, replayPassport, diagnose, reference, shareFragment} from './sdk/index.mjs';
const design = reference(2,'NAND');
const report = await createPassport(design,'AND');
console.log((await replayPassport(report)).matched); // 0 of 4 rows
const {original,candidate} = diagnose(design,'AND');
console.log(original.mismatches, candidate.outputs); // [0,1,2,3] and 0001
console.log(shareFragment(report)); // append to the studio URL
```

The web module lives at `/src/web/passport-core.js` and requires a secure context for Web Crypto. The fragment includes the entire design and target. Anyone with the link can read them. The recipient recomputes all rows. Do not use this to distribute confidential designs. Export a JSON passport to compare saved evidence.

## Python

```python
from sdk.tapemind import create_passport, replay_passport
record = create_passport({"inputs": 2, "gates": [[2,3]]}, "NAND")
assert replay_passport(record)["matched"] == 4
```

The Python implementation recomputes each truth table, depth and SHA-256 digest without calling JavaScript. This cross-check does not constitute an external audit.

## Contract and limits

- 1–8 input bits, 1–64 NAND pairs. Signals 0 and 1 are constants. Signal 2 is A, 3 is B, etc. Gate i (zero-based) has signal index 2 + input count + i. Each operand must reference an earlier signal. The final gate is the output.
- Truth table row k uses A as bit 0. AND, OR, NAND and NOR operate across all pins. XOR is odd parity and XNOR even parity. NOT requires one input. MAJ is two of three. CAP requires eight bits and means unsigned A–D ≤ E–H, low bit first.
- Circuit DNA hashes the normalized ordered design including unused gates. It detects exact structural identity, not general behavioral equivalence. The passport digest hashes all fields except digest. Both use UTF-8 compact JSON with sorted object keys. The record format is TapeMind/1.
- Doctor checks every row. For failures it proposes a newly synthesized circuit for the stated target and shows the first failing input. For matching circuits it tests a reference and a dead-gate / common-subexpression reduction, proposing an equivalent candidate only if one metric improves without worsening the other. Depth is measured at the output. No global optimum, cost, or speed claim follows.
- A replay may faithfully reproduce a failing circuit. Check matched against total. A digest cannot establish the origin of replaceable evidence. Keep a separately trusted copy of the expected digest and confirm the intended rule. These checks say nothing about on-chain behavior or adoption.
