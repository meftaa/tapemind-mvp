# TapeMind unified workspace · local review build

Based on TapeMind-Studio-cb69b00.zip. Start with Node 24 and npm 11. Run npm ci --ignore-scripts then npm start. Open http://127.0.0.1:5173/src/web/studio.html for the unified overview. The local root retains its OS route for compatibility. Hosted Netlify routing already maps / to studio.html.

## Walkthrough

1. Open Studio and set amount 8, cap 10. Compare both circuits. Replace the Builder design using the selected circuit. The row is 168 because amount occupies the low four bits. Inspect the gate graph, change a bit, then undo or export evidence. All generated circuit artifacts are LOCAL ONLY — NOT TAPED OUT.
2. Save an input pair in Studio. Open Overview and select the entry to restore it. Activity keeps the latest 20 cases on this device. Save or export unsaved work before changing language or switching between the OS and Studio documents.
3. Press Ctrl or Command + K. Search for verifier or a role key. Choose a role and run an example in the sandbox. Filter by this session's outcomes. Only the last ten timestamps and outcomes per role in the current document are retained. No model or real execution is inferred from the role category.
4. On mobile use More for the full catalog. Choose Settings to change theme. The OS retains its original three languages. Studio includes English, Simplified Chinese and a Bengali navigation layer with English fallback.
5. Wallet displays the existing read-only balance and release status. Respect the site warning. Do not connect or sign. Mainnet remains disabled.

## Integration and release

One shared pair of files, src/web/shell.js and shell.css, supplies both entry points. Existing OS panel IDs and Studio hashes remain valid. The dashboard requests /api/os/overview and the role search reads /api/os/roles. Unavailable data stays unavailable. The existing server and Netlify handlers retain their respective capabilities. The local static server does not emulate hosted Blobs or inference assets.

Run npm test, node scripts/studio-check.mjs, node scripts/community-check.mjs, node scripts/netlify-check.mjs and node scripts/publish.mjs. The Python browser checks in scripts/qa require Playwright and CHROMIUM_PATH pointing to an installed Chromium binary. Run each with the loopback server active. For a future approved Netlify release, use the package root with netlify.toml, publish public, and verify redirects, function responses, model loading, community persistence and CSP in a deployment preview before promotion. Roll back to the previously verified deployment on failure.

## Remaining acceptance work

Check physical devices, assistive technology and theme contrast across all legacy panels. Complete Bengali text in Studio. Verify the hosted environment separately. The OS is a sandbox. There is no authenticated multi-user workspace, remote project sync, unified notification backend or transaction feed in this build. No new account or payment capabilities are implied.
