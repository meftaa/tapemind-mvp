# Parallel Reality reviews

Chip reviews are computed from the currently selected design and scenario. The local reviewer can inspect exact input assignments like `A=1 B=0`, restrict a query to matching rows with `A=1`, or probe a baseline gate with `G2`. It also answers about the most sensitive inputs, target match count, possible gate removal and timing limitations. English, Chinese and Bangla use the same simulation data. The reviewer treats a gate number as meaningful within one design only. Gate numbers are one-based in the UI.

## What the results mean

A flip toggles a pin independently on every row. A pin override fixes that input for all rows. A gate override replaces the selected signal before downstream NANDs run. Design comparison evaluates another chip with the same input width. A rises count is the number of baseline-zero outputs that become one. Falls are the reverse. A change can be intentional. Compare against the chosen target before diagnosing it as an error.

Historical replay preserves duplicates. The frequency of outcomes depends on those supplied observations. Input sensitivity and target checks always evaluate the entire truth table, even during a replay. Target matches use the original input assignment as the reference. A design without a target has no verified correctness metric. This simulator cannot measure chip speed, power, physical glitches or future demand.

## Saved tests

Choose **Saved tests**, name the current replay and select **Save test**. Signed-in users can reopen a test from another device. Guests keep tests in the current browser, separately from any account. Signing in does not upload guest data. Opening a test restores its chip, width, active data and scenario in a review copy. The builder and existing projects stay unchanged.

A private collection holds up to 20 tests. The authenticated `/api/account/reviews` handler uses the configured account backend and existing session. It checks the expected account, validates the circuit, recomputes metrics and requires the current collection revision for each save and delete. A stale tab must reopen the list before retrying. No automatic migration runs during deployment. See [storage migration](SUPABASE.md) for the separate switch procedure.

## API and privacy

Call `askReviewer({question,summary,language,signal,cloud})` after an explicit request. The summary consists of the complete result of `reviewChip` plus `inputs`, `gateCount`, `scenario` and a Boolean `sampled`. For selected-case tracing, include the original `design` and the zero-based row `position` in the summary. Neither field is sent to the model. The language is `en`, `zh` or `bn`. Render the returned plain text using textContent. Cancel obsolete questions using the signal when switching chips or scenarios.

Cloud advice is disabled by default. If enabled, the reviewer uses the existing same-origin `POST /api/generate` endpoint with provider `qwen` and mode `answer`. It sends the question, language, scenario category, replay flag and numeric totals including the held pin count and number of distinct test inputs. Project metadata, wiring, gate signals and raw replay rows are excluded. Anything typed into the question itself can be sent. Avoid entering private data. No API keys or model weights are needed in the browser. No account credentials accompany the request.

The local reviewer can also answer “What if A=1 H=0?” on an eight-input multi-pin test without changing the current settings. Local results appear immediately. The online request has a 27-second deadline. Provider advice appears separately from measured results. If an endpoint is unavailable, times out or gives unsupported advice, the measured response remains visible. No local model is downloaded. Run `node --test test/parallel-agent.test.js test/parallel-core.test.js` for offline checks. API success is tested with a stub and does not establish connectivity to a production model.

## Browser checks

After the static build, run `python scripts/qa/parallel.py` with Playwright and Chromium installed. The script launches the local account fixture and simulates an unavailable model. It checks English, Bangla and Chinese, trace questions, local fallback, playback, repeated and malformed observations, both exports, cross-design comparison, fullscreen Builder and saved versions. No live site credentials are used.

From Builder or My projects, select **Review chip**. Choose **Trace this case** to inspect a changed path for the selected row, or ask **Verify my chip** to locate the first mismatch against the original target. Select **Test data → Import input data** for historical observations. A review never writes changes into either circuit.

## Interactive agent workspace

Select a robot or its card to open the design, impact, replay or risk view of the current result. Drag the scene horizontally to turn it. Select the chip to reset the camera. **Pause 3D** controls animation independently of **Start replay**, which steps through cases. **Change test** brings the live settings to the top. **Done** returns them below the scene. A rise or fall describes a digital output transition. Whether that is desirable depends on the chip's target.

The four views share the local simulation. No model calls are made by selecting them. The 3D scene and Three.js r180 subset come from the supplied TapeMind-3D.html. The Three.js MIT license ships with the code. The original drawing of a dashboard, example decisions, bundled fonts and global keyboard handlers are omitted. Only the scene loads on demand. The local WebP is a frame rendered from that scene. It remains visible when WebGL 2 is unavailable and provides the initial reduced-motion view.

## Add custom test data

Open **Change test → Add data**. Tap the pins in **By hand**, choose a repeat count and select **Add row**. **Generate** appends random inputs, a repeating sequence of all combinations, a single high pin moving from A onward, or alternating all-zero and all-one rows. Use **Paste or file** for a spreadsheet, CSV, TSV, compact binary rows or a JSON array of numeric input IDs. In all modes A is the first column and the low bit. For example, `10` on a two-pin chip is A=1, B=0, numeric ID 1.

The optional last column must have the header `Count`. For example, `A,B,Count` followed by `1,0,3` repeats the input three times. All methods share an editable list. File imports append to the list. Up to 10,000 rows after expanding repeats and 1 MiB of input text are supported. **Run test** applies the list. Closing the dialog cancels pending edits. Switch between **All inputs** and **My rows** without losing the list for the current chip. Data stays in memory for this review. Changing chips or leaving the review resets the list.

## Setting multiple inputs

Open **Change test → Set multiple inputs**. Choose **0** or **1** on each pin to hold it across all rows. **–** uses that row’s original value. **Clear** releases all the pins at the current width. **All 0** and **All 1** fill every available pin, including those marked **+** that extend the test copy.

For example, set A to 1, C to 0 and H to 1 on the XOR example. With all other pins free, the 256 original combinations produce 32 distinct test inputs. **Next change** jumps to a row whose output differs. The bit strings read from A on the left to H on the right. **Release one pin** counts how many test outputs would change if only that pin were released. The other holds remain in effect. Repeated rows count individually.

The JSON export records the pin settings in `scenario.values` in A–H order. Each entry is 0, 1 or null for free. The metrics include `distinctTestInputs` and `releaseChanges`, with null for free pins in the latter.

## Testing more inputs

For a fixed or inverted input, the Input menu includes the chip’s own pins followed by options to extend a test copy through H. Selecting H on the two-input XOR enables A through H and checks all 256 combinations. Change the test width with **Test inputs** or select **Use original**. Each width keeps its own test data during this review. The builder draft and saved chip remain unchanged.

The copy keeps the original NAND connections and combines the added pins with the original output. AND, OR, NAND, NOR, XOR and XNOR keep their respective target rules. For other designs, the menu explicitly offers output XOR with the new pins and the copy has no target. Options that would exceed the 64-gate limit are omitted.

## Production verification

The production build checks the public files for credential patterns and known secret values. The GitHub release check waits for the exact commit on the official HTTPS domain, checks deployed Studio assets, verifies anonymous access to saved records is denied, and submits a synthetic prompt to the model.

The isolated storage job obtains a short-lived GitHub Actions identity restricted to this repository, workflow, branch and endpoint. Only that job can request `POST /api/ready`. It reads a fixed unused key through the active account backend and checks the configured database connection and migration marker. It never writes data or returns account records, counts or credentials. A connection alone does not establish that live accounts have been moved.
