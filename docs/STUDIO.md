# TapeMind Circuit Studio

Open /src/web/studio.html locally after npm start. Netlify serves this file at /.
The original 73-role sandbox is at /src/web/index.html. Explore links open its individual tabs.

Enter “Allow up to 10” or “上限 10”. Only unsigned integers 0 through 15 are supported. This parser is deterministic. The limit is a simulation input. Both built-in designs are compiled and checked over all 256 pairs. Use the sliders or decision grid, inspect NAND signals, then export a standalone HTML simulator or the selected inputs and canonical Arena report. Only the nested Arena document carries its own report hash. Saved cases are editable local browser history, limited to twenty and unsuitable as evidence of adoption.

LOCAL ONLY — NOT TAPED OUT

The Wallet tab reads a public tBNB balance only after an explicit request. It shares the entered address with bsc-testnet-rpc.publicnode.com, checks chain 97 and discards stale responses. It does not discover providers, request signatures or replay the completed trial. Existing site restrictions remain in force.

The broader roadmap remains open. The studio does not host private model credentials, autonomous roles, a persistent indexer, background alerts, public missions or a marketplace. Wallet QA, independent review and mainnet release remain separate decisions.

## Workflows · 23 December 2026
Use #copilot for local text routing, #builder for NAND design and export, #community for the free exchange and structured missions, and #radar for live reads. Run node scripts/studio-check.mjs to exercise the new jobs and the original imported cap. Netlify deployment requires Node 22.12+ and npm ci. Use Netlify for the community API. The loopback server has no Blobs account.

The eight local jobs plan, build, measure, simulate, simplify, check equivalence, review and hash. A nearest-centroid text classifier selects bounded tasks. Type Build XOR, Test 0110 or Optimize my circuit. Inspect the selected intent and expected bits before replacing a design. Input A toggles fastest. Only browsers reporting an available LanguageModel can optionally generate an explanation. The 73-role sandbox stays separate. No model can publish, change permissions or authorize a transaction.

Proof of Useful Circuit records local truth-table agreement, structural measurements and a netlist digest. It cannot prove adoption. The free board evaluates submissions on the server. Public posts are permanent, unauthenticated and have no financial value. Circuit and mission listings use bounded structured data only. Do not share private logic. The design limit is a best-effort cap, not a quota guarantee during concurrent writes.

Radar checks a selected processor at a pinned recent block. The index covers eight recent IDs plus a requested ID and up to five watched IDs per processor. Auto refresh requires a visible browser tab. Storage and notices stay local. Read failures stop polling. No background notifications, consensus guarantees or historical backfill.

### Local language model and monitoring
Run npm ci --ignore-scripts then node scripts/publish.mjs with Node 22.12 or newer. The build prepares the browser assets in public/. npm start alone is for the core workbench. For local model hosting the server must serve the generated /ml/ assets and the dedicated language worker policy. The hosted community endpoint uses Netlify Blobs. Run node scripts/community-check.mjs against the disposable local Blobs server.

In Copilot, ask about named gates for circuit-derived truth tables. For free-form chat, a supported installed browser model can answer or explicitly load SmolLM2-135M-Instruct (about 160 MB including runtime). This downloads fixed model files from Hugging Face, verifies their SHA-256 and uses browser storage where available. Prompts stay local. The small model is English-oriented and may give incorrect answers. Neither model output nor a marketplace match establishes real-world usage, authority, correctness beyond the checked inputs or eligibility for release.

Radar summaries require a loaded model and separate opt-in. Keep the visible tab open. Treat the raw observation as the evidence and inspect warnings separately. The board check downloads listings and compares against the local design. Only explicit publication shares circuit gates.

Netlify serves the inference worker at `/api/language-worker.js` with its own response policy. The static site keeps its original script restrictions. Check the actual worker response and load the model in a fresh browser after deploy.
