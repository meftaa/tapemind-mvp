# Circuit Studio generation

Press Generate for a circuit question in English or Chinese. Supported gate builds, NAND synthesis, common circuit definitions, single resistors, series and parallel resistor networks, unloaded dividers and first-order RC calculations run locally. Other questions go to the production Netlify function. Visitors need no API key, model download or sign-in. Copilot's separate optional local model is independent of Studio.

Studio answers common logic questions and TapeMind help directly in English and Chinese. It shows related local guidance while the server works. If a request fails, times out or reaches the rate limit, Studio can still show a topic guide or ask for missing details. These guides run in the page without a model, credentials or request quota. They cannot solve every open-ended problem. Requests blocked for sensitive information still require rephrasing.

The tab reuses up to 12 successful answers for five minutes when both the prompt and reply language match. Leaving the page clears this in-memory cache.

## Server inference

Netlify runs Qwen2.5-0.5B-Instruct with llama.cpp on Linux x64. The first request on a cold instance streams a pinned 429 MB GGUF file from the official Qwen repository into temporary server storage. The SHA-256 digest and length are checked before loading. Only model weights are fetched. The model host receives no user prompts. Warm instances reuse the model with a fresh context per request. Model responses are advisory. Short circuit principles are presented separately when available.

Qwen requires no paid inference API. Compute, bandwidth and builds still count toward hosting quotas. Traffic can exhaust a free plan's allowance. Allow at least 512 MB of temporary disk and sufficient memory for weights and context. Startup can take several seconds.

## Request limits

Netlify limits `/api/generate` to 12 requests per 60 seconds for each IP address and domain pair. This applies to every provider. The function rejects links and common credential patterns. Keep secrets out of prompts.

- **Qwen** has no additional application-level per-minute limit or site-wide daily cap. Hosting quotas and the Netlify rate limit still apply.
- **Groq and OpenRouter** remain available for legacy clients. They share an additional limit of four requests per minute per hashed IP bucket. Each provider also has its own site-wide cap of 20 attempts per UTC day.

## Deployment and verification

Connect Netlify and the Railway service to the repository root of `meftaa/tapemind-mvp`, branch `main`. Netlify reads `netlify.toml`. Railway reads `railway.toml` and runs the Node container in `railway/Dockerfile`. Leave the start override empty and keep the existing API domain. A standalone Railway Function requires a GitHub-linked service for automatic deployments. The Railway proxy uses the existing `PROXY_SHA256` fingerprint from GET /api/generate for service authentication. Never put private credentials in source. The Qwen provider does not need a Groq or OpenRouter key.

The production check waits for Netlify's matching Git revision, opens a phone-sized Chrome window, exercises Generate in both languages and checks that the browser fetches no model files. It also builds the Railway container and exercises its protected endpoint separately. A live Railway deployment is confirmed only when /health returns the expected Git SHA and studio-answers-v2. Netlify can answer independently while Railway is unavailable.
