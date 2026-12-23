# Gate 3 review for MEFTA

**Local Gate 3–4 review · 23 December 2026.** [Review instructions and limits](GUARDIAN_CHECKS.md). Public BSC reads, a local review record, and a three-way shadow comparison. 1156 / 1156 tests passing on Node 24.24.0. The earlier release counts below are historical.

**LOCAL ONLY — NOT TAPED OUT**

The local Guardian now checks the same circuit, report, watch and permissions that the console approved. Its highest result is `ELIGIBLE_LIVE_ACTION_DISABLED`. It cannot release, tape out or promote a live circuit. The sandbox version store can move its own in-memory pointer with separate approval.

**Decision pending.** MEFTA has accepted Gate 2 for the local 4-bit policy only. The Gate 3 roadmap also requires a live report and a reviewed deployment. A passing local exercise does not supply either. No Gate 3 acceptance or mainnet authorization is recorded here.

## Requirements and evidence

Comparison against the Gate 3 section in [ROADMAP.md](ROADMAP.md) at `d687a39`. The tests named below exercise the changes in [gate3.test.js](../test/os/gate3.test.js). An OS role report always describes a sandbox run.

| Requirement | Baseline gap | Current check and evidence | Status |
|---|---|---|---|
| Exact spec and netlist | Accepted any nonblank strings, compared two reported values | Role 03 requires 32-byte lowercase hex hashes. It reruns verification against the normalized spec and netlist bytes and compares the complete result. G3-05, G3-06, R03-B2 | PASS locally |
| Full VERIFIED report | A claimed outcome with matching counters could stand in for the report | Runtime tracks the most recent Role 01 result in memory. Guardian checks `verified`, outcome, all 2ⁿ combinations, 1–12 inputs and the exact replay. Imported summaries fail. G3-06, G3-09 | PASS locally |
| Clean watch after verification | Only the overall status was required | Runtime invalidates the old watch on a new verification or watch. Role 03 requires the subsequent Role 02 result, three clean rows, and the block time ≤ watch time ≤ decision time, within 30 simulated minutes of the block. G3-08, G3-09, R02-B2 | PASS locally |
| Processor and implementation | A missing mismatch flag could suffice | Role 02 carries the observed processor, implementation, pin, sealing and block. Role 03 requires the built-in fixture with matching pin and sealed processor. A custom observation, override, warning or unresolved status blocks. The approval binds the processor, implementation and watch hash. G3-08, G3-09, OS-W5 | PASS for fixtures |
| Expiring scope | Action and permissions could default. Approval omitted scope details | Explicit `release`, `promotion` or `tapeout`, empty permissions, no extra fields and UTC expiry in (now, now + 30 days]. The approval binds the entire scope, including expiry, plus both report hashes. G3-05, G3-07 | PASS locally |
| Named human approval and L1 | A typed name alone could issue an approval. Cross-run state contained a reusable console key | A named operator must enroll under the current OS login. The console checks enrollment at both issue and use. The approval register and tag key are per console and never written to disk. G3-01 to G3-03, G3-10, OS-K4, OS-L2 | PASS under the local trust assumptions below |
| Human veto and independent Emergency Stop | Separate control already existed. A running process could miss a later stop | Role 08 stays separate. Stop and revocation are checked again from the same state directory. Veto blocks the bound approval or the action for the circuit. Only the enrolled account can resume or restore. G3-04, G3-10, OS-L3, R08-B1/B2 | PASS for local sandbox |
| No automatic release | Disabled by runtime | Every eligible action still returns `performed: false` and `DISABLED`. A blocked decision never attempts it. G3-05, OS-W1, R03-L1 | PASS |
| Live VERIFIED report, reviewed implementation, clean live watch | Requires evidence of a specific deployed circuit | No live adapter was added. The sandbox fixture is synthetic and does not establish a deployed circuit binding. The implementation mismatch and unsealed warning on #3151 remain open. See [factory review](FACTORY_IMPLEMENTATION_MISMATCH_REVIEW.md). | BLOCKED |
| Gate 3 acceptance | Separate owner decision required | Review the records below and specify the scope in writing. | OWNER |

## Local console setup

Use a dedicated, individually authenticated OS account and an owner-controlled directory outside the checkout, outside shared storage, with private parent directories. On a shared login, anyone running as that account could act under its name. Authenticate to the OS yourself. TapeMind never asks for a password. Enrollment is a local administrative step, performed once per state directory. It refuses to overwrite an existing enrollment.

**PowerShell** from the project root, with a new state path under your profile. Review the directory permissions with `icacls` before approving. Stop if another untrusted account can modify the directory.

```powershell
$state = Join-Path $HOME '.tapemind-console'
$goal = 'Allow a payment only when the amount is at most the cap'
node bin/tapemind.js os enroll --by meftaa --state "$state"
icacls "$state"
node bin/tapemind.js os status --state "$state"
node bin/tapemind.js os run --goal "$goal" --state "$state"
node bin/tapemind.js os run --goal "$goal" --operator meftaa --approve policy --state "$state"
node bin/tapemind.js os run --goal "$goal" --operator meftaa --approve policy,release --state "$state" --out "$state/workflow.json" --evidence-out "$state/evidence.json"
node bin/tapemind.js os audit-verify "$state/evidence.json"
```

**POSIX shell** from the project root.

```sh
state="$HOME/.tapemind-console"
goal='Allow a payment only when the amount is at most the cap'
node bin/tapemind.js os enroll --by meftaa --state "$state"
node bin/tapemind.js os status --state "$state"
node bin/tapemind.js os run --goal "$goal" --state "$state"
node bin/tapemind.js os run --goal "$goal" --operator meftaa --approve policy --state "$state"
node bin/tapemind.js os run --goal "$goal" --operator meftaa --approve policy,release --state "$state" --out "$state/workflow.json" --evidence-out "$state/evidence.json"
node bin/tapemind.js os audit-verify "$state/evidence.json"
```

Expected workflow results, in order, are `WAITING_FOR_HUMAN_POLICY_APPROVAL` (exit 4), `WAITING_FOR_HUMAN_RELEASE_APPROVAL` (exit 4) and `ELIGIBLE_LIVE_ACTION_DISABLED` (exit 0) on the clean fixture. The last run must show `operatorMode: OS_ACCOUNT`, `liveActions: DISABLED`, no failed Guardian checks and a valid evidence chain. The flags authorize only a local simulation. Review the policy-only output before using the release simulation flag.

### Stop drill and review

Use the same directory throughout. In a POSIX shell or PowerShell after setup, run these one at a time. The stop blocks the run. Resume only after confirming that this is the drill you initiated.

```sh
node bin/tapemind.js os stop --by meftaa --state "$state" --reason "local drill"
node bin/tapemind.js os run --goal "$goal" --operator meftaa --approve policy,release --state "$state"
node bin/tapemind.js os status --state "$state"
node bin/tapemind.js os resume --by meftaa --state "$state" --reason "drill complete"
node bin/tapemind.js os run --goal "$goal" --operator meftaa --approve policy,release --watch-processor sim:processor-2 --state "$state"
node --test test/os/gate3.test.js test/os/cli.test.js test/roles/03-guardian.test.js test/roles/08-emergency-stop.test.js
```

Require `STOPPED_BY_HUMAN` during the drill and `BLOCKED_BY_GUARDIAN` for processor 2 after resume. Both blocked runs exit 2. Check the test summary for zero failures and skips. Record the package SHA-256, OS, Node/npm versions, workflow status, failed checks, evidence head and test summary. Keep private state local. A decision to accept this local scope should identify the package hash, simulation limits and remaining live blockers. Withhold full Gate 3 acceptance while those blockers remain.

## Trust boundary and migration

- **OS-account authentication.** Node reads the effective OS user, UID and home directory using `os.userInfo()`. The enrollment binds a hash of those fields and platform, the canonical state path and the chosen name. POSIX checks real/effective UID equality and ownership, and rejects group or other permissions on the state directory and files. Windows depends on the profile ACL and the OS-provided username and profile path. Node's UID there is a placeholder. No independent Windows SID or ACL validation is implemented. Windows tests and operator review remain outstanding.
- **Local limits.** There is no fresh OS challenge at every click, physical-presence check, second factor, remote authentication or multisig. A process running as the same user, an unlocked shared session, or anyone with control of the code or state can act as that account. One operator per directory. Another directory creates an independent sandbox. Keep the path fixed. Serialize changes to controls. Atomic replacement avoids partial writes but cannot arbitrate simultaneous writers.
- **State.** The CLI defaults to `.tapemind-os-state` in the working directory. Use the explicit external path above for all console operations. For an existing installation, inspect the previous stop, veto and revocation state before any migration. Preserve those controls in the new directory by moving only the reviewed `console-state.json` with private permissions while all runs are stopped. Do not copy or publish old `console.key` files. Version 1 approvals are retired. Re-enroll and review outstanding approvals from scratch. Never discard an active stop by switching directories.
- **Expiry and provenance.** Time is simulated. The sandbox validates freshness and expiry against its simulated clock. Restarting the console invalidates all its approvals. Runtime evidence is in memory. A saved report or single-role worker cannot supply the preceding runtime verification and watch by passing JSON alone.
- **Web and CLI demos.** Web requests and `os demo` use isolated, ephemeral `SIMULATED_ONLY` consoles. Their typed names are scenario inputs. They cannot read or write enrolled state, and no simulated receipt works in an authenticated console. The real CLI workflow uses `os run`. The separate testnet wallet is outside the Guardian. A local stop cannot reverse a transfer or control an external wallet.
