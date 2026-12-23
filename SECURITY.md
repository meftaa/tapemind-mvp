# Security

TapeMind is a demo. Independent security sign-off is blocked. Do not use it for funds or sensitive data. Wallet connection and signing remain paused on the demo.

[Report a vulnerability privately](https://github.com/meftaa/tapemind-mvp/security/advisories/new). Omit credentials and personal information.

## Deployment

Build with the command in netlify.toml from a clean checkout. The hosted OS API requires an x-api-key header. Configure TAPEMIND_OS_API_KEY as a random secret of at least 32 characters in Netlify's production Functions scope only. Access stays closed without it. Never embed this value in frontend code. Use the local workbench for private sandbox workflows.
