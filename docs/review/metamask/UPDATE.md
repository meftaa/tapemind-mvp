# W14 · Wallet origin review

**Support contact, 22 December.** A manual review was requested through the official wallet-free support messenger. The automated intake requested a public account address for human routing. The initial request included no wallet address, logs or screenshot. No human classification was established in this record. The [public domain utility](https://metamask.github.io/eth-phishing-detect/) reported the exact hostname as unblocked at the time of checking. That observation cannot explain the earlier prompt. The source revision pauses wallet controls and discovery on this hostname and its Netlify deploy aliases. The served pages sampled below predate that change.

**22 December 2026, Dhaka · OPEN. Pause wallet connections and signing on this deployment.** The owner reports no current alerts (owner-reported, not run here). The earlier MetaMask prompt showed a red triangle beside the requesting hostname and a Review alert button. Neither the expanded wording nor the installed extension version is available. The absence of a current alert alone cannot establish why the earlier one appeared.

## Served assets

Netlify identified `6b2977b541ad978b68ce72f5` as the current ready deploy during the check, published 21 December at 19:02:25.994 UTC. The deploy record has no commit or branch binding. We compared the delivered bytes against [the reviewed source](https://github.com/meftaa/tapemind-mvp/tree/0bd5102f9abe16009f51bf91c3b36e45202c7cd3) directly.

| Sample | Observation |
|---|---|
| 10 wallet modules, five core modules, wallet language module and two stylesheets | All 18 matched their Git blobs byte for byte. |
| Testnet page with and without `?lang=en`, plus the production wallet page | All three differed from Git. The observed differences were a hosting comment, two rewritten navigation links and the public Netlify badge script. |
| Deploy-specific URL compared with the public site | Testnet HTML with `?lang=en`, UI, testnet config and transfer module matched in all four comparisons. |
| Host-added badge script | Recorded a 36,372-byte response outside the repository. Its behavior is unassessed. No causal link to the alert was established. |

[Public response evidence](served.json) has SHA-256 `0c3857e52878b45a53bd9591dbc1db1061439ae818111070abc28e611fc636fe`. These are snapshots taken from 20:40:53 through 20:42:22 UTC on December 21. The testnet HTML SHA-256 `9d8cd8255ea392f195fcd6c4455840bd1b10461b53e9f068f4ddfb46d76314c7` also matched the earlier preflight snapshot. These reads cannot reconstruct the browser's cached state or the wallet's classification at signing time.

For reproduction, use ordinary public HTTPS GET requests with Cache-Control no-cache. Concatenate the recorded base URL and path. Compare the response body length and SHA-256 with each entry. Compare Git bytes at the recorded revision after dropping the query string. The verification environment used Debian GNU/Linux 13.7 x86_64, Linux 6.18.64, Python 3.12.16, curl 8.14.1, Node v24.24.0 and npm 11.21.3. The HTTP comparison used Python and curl without running any delivered script.

## Interpretation and disposition

MetaMask's [origin alert logic](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/pages/confirmations/hooks/alerts/useOriginTrustSignalAlerts.ts#L28-L46) and [URL indicator](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/components/app/confirm/info/row/url.tsx#L87-L129) are consistent with a warning about the requesting site. The [token-symbol fallback](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/pages/confirmations/components/confirm/info/hooks/useTokenDetails.ts#L8-L19) separately explains a possible Unknown label. These observations do not identify the exact alert or prove either compromise or misclassification.

1. Keep wallet protections enabled. Close the wallet page and [disconnect the site in MetaMask](https://support.metamask.io/th/more-web3/dapps/disconnect-wallet-from-a-dapp/). Do not replay the transfer or change domains to bypass a warning.
2. Preserve any existing redacted alert details privately. If unavailable, retain the gap. Seek [manual classification review](https://support.metamask.io/it/configure/wallet/how-to-turn-on-security-alerts/) through [MetaMask Support](https://support.metamask.io/), providing only the public hostname, approximate request time of 2026-12-21 19:51 UTC, observed symptom and known extension version. The support contact update below supersedes this initial plan.
3. To close the origin issue, record a dated explanation or classification review for the exact hostname. Document remediation if required. Have the owner and an independent reviewer reconcile the served release, including host additions, and confirm the disposition before resuming wallet QA. If the evidence is inconclusive, keep the item open. This review gives no mainnet authorization.
