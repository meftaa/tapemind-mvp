# TapeMind · MetaMask warning review

**Earlier analysis.** See the [subsequent host and support review](UPDATE.md). The cause remains unconfirmed.

22 December 2026, Dhaka · W14 · BSC Testnet, chain 97

**Hold further wallet connections and signing on `tapemind-demo.netlify.app`.** The red domain indicator most closely matches the extension's high-risk website classification. The owner reports no current alerts (owner-reported, not run here). The earlier screenshot shows a collapsed warning in one transaction prompt. There is no screenshot of its expanded details. Its precise wording, trigger, original data provider and extension version are unknown. Neither a compromise nor a false positive has been established.

## Two separate signals

| Evidence | Interpretation |
|---|---|
| Red triangle immediately before the hostname, red Request from label and singular Review alert | Strong visual match to a dangerous origin alert in the inspected source. MetaMask maps the hostname's cached Block recommendation to Malicious, displays a red triangle, marks the request origin field Danger, and uses the singular button for one unconfirmed danger-level field. A lower-level warning uses a different color. |
| Unknown next to the token quantity | The send heading gets its symbol from the active account's token list for that chain and contract. Missing token or symbol can produce Unknown. The displayed quantity can also be shortened. This cannot explain or clear the red domain indicator. |
| Site suggested, rounded fee and a successful receipt | The transaction can be mined even after a warning. Public chain data cannot reconstruct the alert, exact pre-signing wallet fee screen or wallet extension version. |

## Public list cross-check

The exact hostname did not appear in the blacklist array of the [public MetaMask configuration](https://raw.githubusercontent.com/MetaMask/eth-phishing-detect/main/src/config.json) retrieved here (3,932,122 bytes, SHA-256 ba8eb341a9e9a604de42cc71879bc7d6c4ed2acb348c53420a0d8c61ab714b2c). This is a narrow exact-text check. That static file does not reproduce the extension’s cached recommendation, additional services or the state at the time of signing. It cannot clear the alert.

## Decision and next evidence

1. Close the site. Use the wallet's own connected-sites manager to disconnect that origin. Leave protections enabled. Avoid further requests or rerunning the transfer to reproduce the alert. The signed recipient list checks a recipient, not the requesting website.
2. Review existing records only. In MetaMask Activity, locate the chain 97 transaction ending `148d22cc` from 22 December 01:51:48 Dhaka. Check its hash and any accessible details. Activity may not retain the original warning. Check any existing redacted capture of the expanded alert. Otherwise leave its wording unknown.
3. For a site classification, request manual review through [MetaMask Support](https://support.metamask.io/). Provide the hostname, UTC observation window, extension version if known, and a cropped redacted image of the alert. Do not send credentials or full diagnostic exports. No report was submitted.
4. Retain the hold pending a documented explanation, owner review of the served deployment and independent assessment. A successful receipt, changed token label or clean project source comparison alone cannot resolve website trust.

## Primary sources

The inspected public source revision is [a385d18621f0](https://github.com/MetaMask/metamask-extension/tree/a385d18621f036d3314333e44b4fa0962b261f43). Its equivalence to the installed build is unconfirmed. Wallet observations are **owner-reported, not run here**.

- [Origin hostname and cached recommendation](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/hooks/useOriginTrustSignals.ts#L14-L57) · [Origin field severity](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/pages/confirmations/hooks/alerts/useOriginTrustSignalAlerts.ts#L28-L46) · [URL icon colors](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/components/app/confirm/info/row/url.tsx#L87-L129)
- [Field colors](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/components/app/confirm/info/row/alert-row/alert-row.tsx#L28-L41) · [Danger-level fields](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/hooks/useAlerts.ts#L88-L109) · [Review button](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/pages/confirmations/components/confirm/footer/footer.tsx#L135-L146) · [Field count supplied to button](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/pages/confirmations/components/confirm/footer/footer.tsx#L258-L270) · [English origin alert labels](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/app/_locales/en/messages.json#L1643-L1651)
- [Token lookup and fallback](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/pages/confirmations/components/confirm/info/hooks/useTokenDetails.ts#L6-L21) · [Send heading](https://github.com/MetaMask/metamask-extension/blob/a385d18621f036d3314333e44b4fa0962b261f43/ui/pages/confirmations/components/confirm/info/shared/send-heading/send-heading.tsx#L26-L86)
- [MetaMask security alerts and manual review](https://support.metamask.io/it/configure/wallet/how-to-turn-on-security-alerts/) · [MetaMask Activity and transaction details](https://support.metamask.io/ja/manage-crypto/transactions/how-to-find-a-transaction-id/)
