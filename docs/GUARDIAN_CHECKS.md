# BSC inspection and local review

## Goal

A visitor can check a BSC circuit against a declared specification, distinguish observed behavior from deployment trust, record a review and compare a public read with both the specification and local logic. Only public reads are available. No release, asset movement or deployment is authorized.

## Browser walkthrough

1. Use Node 24. From TapeMind-Studio run npm ci and npm start (npm.cmd on Windows). Open [Studio](http://127.0.0.1:5173/src/web/studio.html?lang=en). Choose Check factory now. Dataseed and PublicNode must agree on the same recent block, code digest, implementation, seal and beacon state. Save the observation. A green circuit pin does not clear the other checks.
2. Choose Check a circuit. For BSC use the default registered processor 0xb1024b89886b9a34aa4ff5f31c411d708b20a14c and #3151 with POPCOUNT8, or supply another registered processor, ID and matching spec. Address lookup alone does not verify behavior. A public provider sees public query data and client IP.
3. Verify, then optionally set a baseline and observe G1. Keep the tab visible for polling. G1 distinguishes a matching baseline from a conflicting TAP-10 pin. Return to verification. Changes and watcher refreshes clear unsaved decisions and comparisons.
4. For the two-provider #3151 workflow, open [Guardian](http://127.0.0.1:5173/src/web/index.html?lang=en#tab-gate3) and select Run live review. A blocked reference export is compatible with open public inspection. Review the warnings. Enter an alias, without personal details, and select Record review. Save the record privately. The alias is self-declared. This browser control cannot authenticate a person or enforce external release rights.
5. In G4 enter a decimal input and choose Compare on BSC. PublicNode rechecks chain 56 and the pinned header, reads circuit data and performs a read-only evaluation. Compare the specification, local TAP-02 result and on-chain result. Save the comparison. Hold cancels a pending read and locks the comparison until another review. Stop & lock clears the preset session. A fresh check is needed after changing targets.
6. The optional sandbox exercises are separate. The G4 simulation ledger cannot move funds. The diagnostic JSON is editable and self-hashes are integrity aids only. There is no external executor or authenticated review service.

## Recorded checks

In evidence/gates-inspection.json both nodes evaluated 256 inputs for #3151 at block 140982989. See evidence/gates-comparison.json for the browser QA alias and input 255, with output 8 in all three checks. This record is an automated UI test, never an owner approval. The separate address-entry flow observed G1 WARNING at 140983224 and input 170 matched 4 at 140983206. These observations apply to the stated blocks.

Read [factory evidence](FACTORY_RECHECK.md) and [clock evidence](CLOCK_REVIEW.md). Two upgrades explain the outdated pin. The deployed implementation lacks verified reproducible source here. The seal is zero, and the beacon owner is zero instead of the factory. No trust pin was changed. The original research snapshot and the later BSC block represent different events. The old container clock has no independent synchronization evidence.

## Release criteria still open

Reproducible implementation and deployment verification, reviewed pins, resolution of seal and beacon custody, independent review, authenticated external enforcement and owner acceptance remain outstanding. The current release stays blocked. This build was prepared locally. No Netlify or GitHub update.
