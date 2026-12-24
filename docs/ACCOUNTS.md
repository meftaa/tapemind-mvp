# Studio accounts

The Studio header opens a localized sign-in dialog. Guest mode needs no account. A guest draft and named versions stay in this browser. To copy them into an account, sign in and choose **Import guest projects from this browser** on the profile. The original guest data stays in place.

## Provider configuration

1. In Google Cloud, configure OAuth consent and create a Web application OAuth client. Add the exact authorized redirect URI `https://tapemind.xyz/api/auth/callback`. If you serve another allowed host, either redirect to the canonical host before login or register its corresponding callback too. Sessions belong to a single origin.
2. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the site's Netlify Functions environment. Keep both out of the client bundle and source control. Google sign-in is unavailable without these settings. The Google provider uses the openid and email scopes, a one-time state and PKCE.
3. Create a WalletConnect project at https://dashboard.reown.com and allow the deployed origins. Set the public 32-character hexadecimal project ID as `WALLETCONNECT_PROJECT_ID` in the Netlify Functions environment. The browser receives this ID and loads the QR client only when requested. A QR uses the Ethereum chain ID for message signing. No mainnet transaction is enabled.
4. The Netlify site must support Functions and Blobs. Two private stores, `tm-auth-v1` and `tm-account-v1`, are opened by functions. No browser database credentials are needed. Monitor quotas and storage costs. Before public rollout confirm the site's security warning has been resolved and review the privacy notice, user data deletion process and expiry cleanup policy.
5. After deployment, verify the production callback, wallet prompts on a supported browser, cross-device restore, stale-write rejection and logout. Never ask a user to send a signature, session cookie or secret to support.

## Scope and safeguards

- To use two methods for one workspace, open the profile within 15 minutes of sign-in and select Link a wallet or Link Google account. Complete the second proof there before using the second method independently. Both methods then open the original account. Separate existing accounts cannot be merged. Google uses the verified provider subject. Wallet accounts use the verified EVM address. The private profile stores a display name and bio.
- Wallet sign-in supports injected EIP-1193 wallets, including EIP-6963 discovery and compatible mobile wallet browsers. The only signature is a five-minute SIWE challenge with origin, address, chain and one-time nonce. No network switch, token approval or transaction is requested. WalletConnect QR is available for compatible mobile wallets. Smart contract wallets are not supported. The existing balance and transfer hold stays in place.
- Production cookies are Secure, HttpOnly, SameSite=Lax and host-scoped. Sessions expire in seven days. Logging out revokes the session. Expired sessions and abandoned challenges become invalid, though stored records can remain until removed. No automatic retention job is included.
- Signed-in accounts sync a Builder draft and up to 100 named versions. Unsent changes are cached under the account ID in browser storage until acknowledged. Avoid shared browsers for private designs. If two devices edit the same workspace, open the profile to explicitly select a version. A conflicting version is never silently overwritten.
- Use the original method or an explicitly linked method on each device. Authorizing a wallet login grants no access to the private OS, Guardian decisions, payments or transaction signing.

## Local checks

Install locked dependencies with `npm ci --ignore-scripts`. Run `npm test`. For the static build, install esbuild with the pinned command in netlify.toml, then run `node scripts/publish.mjs` with an empty public directory. This script writes only local files. Run `python scripts/qa/accounts.py` with Chromium and Python Playwright installed. The QA scripts use a loopback server, in-memory storage, simulated Google endpoints and an ephemeral test wallet. They never use live identities or production data. The ordinary static source server has no Netlify account backend.
