# Studio accounts

The Studio header opens a localized sign-in dialog. Guest mode needs no account. A guest draft and named versions stay in this browser. To copy them into an account, sign in and choose **Import guest projects from this browser** on the profile. The original guest data stays in place.

## Provider configuration

1. In Google Cloud, configure OAuth consent and create a Web application OAuth client. Add the exact authorized redirect URI `https://tapemind.xyz/api/auth/callback`. If you serve another allowed host, either redirect to the canonical host before login or register its corresponding callback too. Sessions belong to a single origin.
2. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the site's Netlify Functions environment. Keep both out of the client bundle and source control. Google sign-in is unavailable without these settings. The Google provider uses the `openid email profile` scopes, a one-time state and PKCE.
3. The [origin review](review/metamask/UPDATE.md) must be resolved and the owner must separately approve in writing before wallet controls can return. Production hides the section and wallet navigation and refuses challenge, verification and linking requests. Wallet-only users cannot sign back in during the hold. Linked users can use Google. Only the local source fixture exercises linking. No production variable enables this.
4. The Netlify site must support Functions and Blobs. Two private stores, `tm-auth-v1` and `tm-account-v1`, are opened by functions. No browser database credentials are needed. Monitor quotas and storage costs. Before public rollout confirm the site's security warning has been resolved and review the privacy notice, user data deletion process and expiry cleanup policy.
5. After deployment, verify the production callback, the absence of wallet controls, cross-device restore, stale-write rejection and logout. Never ask a user to send a signature, session cookie or secret to support.

## Scope and safeguards

- Google’s verified subject identifies the user. Each Google login refreshes the read-only name and verified email. Initials come from text, with the email as fallback. No Google image is fetched or retained.
- A username is optional. The profile endpoint accepts only `username`. Use 3–20 ASCII letters, digits or underscores. Uppercase normalizes to lowercase. Reserved names are admin, tapemind, tapeout, guardian, support and official. Leaving the field blank skips initial setup. Every successful claim including the first starts a 30-day wait. Repeating the same name keeps the original date.
- A conditional profile write serializes edits. A new username uses `onlyIfNew`. An old, released claim can be reused by matching its ETag. A failed rename keeps the old name. The next profile access can finish an interrupted change.
- Production cookies are Secure, HttpOnly, SameSite=Lax and host-scoped. Sessions expire in seven days. Logging out revokes the session. Expired sessions and abandoned challenges become invalid, though stored records can remain until removed. No automatic retention job is included.
- Signed-in accounts sync a Builder draft and up to 100 named versions. Unsent changes are cached under the account ID in browser storage until acknowledged. Avoid shared browsers for private designs. If two devices edit the same workspace, open the profile to explicitly select a version. A conflicting version is never silently overwritten.

## Operator maintenance

For the optional PostgreSQL backend follow [the Supabase migration and recovery guide](SUPABASE.md). Set the operator shell variable `TM_STORAGE` explicitly to the authoritative backend (`netlify` or `supabase`). The Supabase backend requires `TM_SUPABASE_URL`, `TM_DATA_KEY` and the site ID.

Run only after authorization, from a trusted operator shell with NETLIFY_SITE_ID set for the intended site and NETLIFY_AUTH_TOKEN for Blobs operations. Keep credentials out of source and browser code. The web app has no account deletion endpoint.

- Profile access rewrites legacy display name and bio data out of the profile. After rollout, run `node scripts/profile-maintenance.mjs migrate` to count remaining records including dormant accounts. Append `--apply` to scrub them. Repeat the dry run to verify zero legacy rows.
- For a verified deletion request, pause account and authentication traffic and drain in-flight requests. Blobs cannot transact across stores. Confirm the primary account ID and run `node scripts/profile-maintenance.mjs delete <primary-id>` for a dry run. Append `--apply` only for an authorized permanent deletion. This removes sessions, linked sign-in flows, aliases, cloud workspace, profile and primary identity, and releases the username. Retry interrupted operations before reopening traffic. Browser-local copies and provider accounts are separate.

## Local checks

Install locked dependencies with `npm ci --ignore-scripts`. Run `npm test`. For the static build, install esbuild with the pinned command in netlify.toml, then run `node scripts/publish.mjs` with an empty public directory. This script writes only local files. Run `python scripts/qa/accounts.py` with Chromium and Python Playwright installed. The QA scripts use a loopback server, in-memory storage, simulated Google endpoints and an ephemeral test wallet. They never use live identities or production data. The ordinary static source server has no Netlify account backend.
