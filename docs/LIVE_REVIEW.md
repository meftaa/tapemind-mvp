# BSC circuit review · local release candidate

Run npm start with Node 24. Open http://127.0.0.1:5173/src/web/index.html?lang=en#tab-demo and choose **Run live review**. No account is required. The separate sandbox examples retain their existing controls and cannot clear the inspection. A failed check never requests a retry or a payment. A new inspection displaces the last one. Save the diagnostic JSON before closing the page. Stop & lock cancels the active review and invalidates its local reference.

## Command line

Run from the project root. Node 24.24.0 and npm 11.21.3 were used for local checks.

```sh
node scripts/live-cycle.mjs > inspection.json
node scripts/compare-inspections.mjs evidence/inspection.json evidence/mobile.json
node --test scripts/bsc-review.test.mjs
npm test
```

The live command emits JSON on stdout and progress on stderr. Exit 3 means a circuit match with a blocked reference. Exit 2 means inconclusive or conflicting reads. Exit 0 only permits a local inspection reference. Offline comparisons require two matched historical inspections in ascending block order. The comparison cannot grant permissions or establish provider authenticity. No answer keys, web credentials or funds are required.

## Boundaries

- G0 and G1 read BNB Smart Chain 56 from two public RPC services. They compare a common block ten heights behind the lower head and recheck it after reading. Each evaluates all 256 POPCOUNT8 vectors, checks TAP-02 and reads bytecode for five addresses. This is a block observation, not a finality guarantee. The subsequent watcher reads state from one provider and compares its block header with both providers. It does not continuously poll.
- G2 independently reruns the two local 4-bit amount ≤ cap designs. They have different semantics from circuit 3151. LOCAL ONLY — NOT TAPED OUT.
- G3 enforces checks on the built-in local export path. The decision is recomputed before export. No saved JSON can authorize that path. This code is user-controlled and cannot enforce restrictions outside TapeMind. Production acceptance requires an independent enforcement boundary, owner acceptance and separate review.
- G4 replays fetched circuit logic locally. A failed policy blocks local reference export while allowing diagnostic downloads. No broadcast, account changes, transfers or contract deployment.
- G5 provides a review proposal and an offline comparison of observed changes. No automatic edits, retraining, promotions or votes.
- The historical evidence folder holds local records only. Public build scripts do not copy it. The OS overview test counter describes the local public-check package. Use the current handoff for this build.
- Never update pinned addresses simply to make checks pass. Review the implementation's source, deployment and authority separately. A factory that remains upgradeable cannot satisfy the present sealing rule. Testnet asset TMTEST has no bearing on BEM settlement.
