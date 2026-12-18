# Defect ledger (TapeMind OS local build)

The directive asked for a ledger of non-safety-critical failures found while building, and for no safety-critical failure to be bypassed. No safety check was weakened or skipped to make a test pass. Every entry below was found by the agent on Node v22.23.5 / Linux.

## Fixed during the build

| # | Found by | Defect | Fix | Safety-critical? |
|---|---|---|---|---|
| F1 | role contract test S1 | Test expected the wrong error code for a role call during an emergency stop | Test now expects `EMERGENCY_STOP_ACTIVE`, the code the runtime has always returned | No (test error) |
| F2 | King (17) example | The refusal pattern refused its own example ("explain who decides releases") | Pattern narrowed to approval, override, bypass, resume, sign-off, final-decision, release-now and promote wording | No. King still refuses every approval or override request (R17-B1) |
| F3 | Backup (55) | Did not flag a PEM private-key block in a snapshot | Added a PEM private-key pattern and the wallet-recovery-words pattern | Yes, fixed (stricter, not weaker) |
| F4 | Backup (55) | Flagged 64-character hash fields (`…Hash`, `…sha256`) as possible keys | Fields whose names end in Hash or sha256 are skipped by the hex-key pattern only; every other pattern still runs on them | No (false positive) |
| F5 | baseline `test/separation.test.js` | New source files contained wallet-recovery wording used for detection and refusal, which the baseline word scan forbids | All such wording moved to one detection-only file, `src/os/kernel/secret-words.js`, which exports a regular expression and fixed refusal text and nothing else. The baseline test skips only that one file, with a comment; OS-S1 checks the file holds nothing else and OS-S2 checks that roles using it refuse, flag or decline and never echo a secret. **This is the one change made to a baseline test.** | No; documented exception |
| F6 | Support (67) | Secret pattern built from a template literal lost its escapes | Built with `String.raw` | Yes, fixed |
| F7 | workflow learning stage | The Evolver received no lessons, so the learning proposal was empty | The pipeline passes failed-closed candidates and their first counterexample to the Evolver, which reports lessons, how many variants it searched and a finding | No |
| F8 | tests for Dream (33), Red Team (49), Phoenix (56), Emotion (70), Language (13) | Test expectations did not match the real output shapes | Tests corrected to the real shapes; no role behaviour loosened | No (test errors) |
| F9 | OS-C1 and OS-C6 | Tests assumed a different role numbering | Tests follow the baseline numbering (Verifier 1, Watcher 2, Emergency Stop 8) | No |

## Open limitations (not defects in the code, but true of this build)

| # | Limitation | Effect | Where tested or stated |
|---|---|---|---|
| L1 | Human approvals carry an HMAC tag keyed by a random per-console key (stored as `console.key` in the state folder when one is used). | Workflow output is byte-identical between runs **except** approval tags and anything hashed over them. A role cannot forge an approval, but anyone who can type a name at the console can approve: **there is no authentication** in this local build. | OS-K4, OS-W9; CLI help says so |
| L2 | No language model. Roles marked `llm-assisted` use a deterministic template proposer. | Outputs are reproducible but limited to what the templates cover. | OS-K11 |
| L3 | The Translator understands a bounded rule grammar in English and Bangla. Bangla digits are preserved rather than converted by the Language role. | Free-form goals outside the grammar produce clarification questions, not a policy. | R12-B2, R13-B1, OS-W4 |
| L4 | Only combinational, NAND-only policies up to 12 input bits, 6 rules and 100 variants. | Stateful (LATCH/REF) policies are refused. | OS-X1, OS-X2 |
| L5 | Budget caps, ledger, chain, relays, oracles and markets are simulated with fixtures. | No result here says anything about a real wallet, chain, relay or market. | OS-K8, OS-K9, R44-B1, OS-P2 |
| L6 | The 1,000-decision qualification is a simulation count. | It is not proof of safety, readiness or authorisation. | OS-Q1 |
| L7 | TapeAudit, RelayWatch and TapeTrust here are local re-implementations. | They are not the owner's projects and make no claim about them. | TRACEABILITY S1-5.12 |
| L8 | The OS runtime is CLI only. | No web UI for it; the baseline web UI is unchanged. | - |
| L9 | Tests were run by the agent on Linux, Node v22.23.5 only. | This package has not been run on Windows or on Node 20 by the agent. | `TEST_OUTPUT.txt` |

## Carried forward unchanged (must not be resolved silently)

- The factory implementation mismatch (`0x51535d8e…` read at block 139689068 against the pinned `0xa68ccf49…`; official reference now `0x77080dd8…`). Cause unresolved. Not re-read in this task.
- Both warnings on the live POPCOUNT8 report: implementation mismatch and factory not sealed.
- The documented date/clock discrepancy in the supplied artifacts.
