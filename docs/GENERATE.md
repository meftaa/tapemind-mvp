# Circuit suggestion service

The production Netlify function forwards one short description to a single selected provider through the isolated Railway function. It stores a random credential in a site-specific strong-consistency blob store. Pin the public fingerprint from GET /api/generate as PROXY_SHA256 on the Railway function. Never put the credential or provider keys in source. Deploy the matching railway/generate.mjs separately as a Bun function. Railway references the V2 service variables GROQ_API_KEY, GROQ_FREE_ONLY, OPENROUTER_API_KEY and AI_FREE_ONLY. Groq requires a free account. OpenRouter uses openrouter/free. No Gemini requests.

Limits are 4 requests per minute per hashed IP bucket and 20 daily attempts per provider across the site (UTC). Only counters and the service credential are stored by this function. Build requests return one validated rule. Answer requests accept up to 500 characters and return up to 3000 characters of plain text. Auto mode accepts short descriptions (up to 160 characters) and allows either a validated proposal or an explanation. Answers cannot run code or edit a design. Only the prompt, language, mode and provider are forwarded, without design or chat history. Only the production site origin is enabled. Preview hosts use local generation and an installed browser model if available. Without AI, Studio offers related local guides and a link to on-device Copilot. Deploy Railway before the Netlify function and UI to enable open-ended answers.

Groq uses openai/gpt-oss-20b with low reasoning effort. A provider request gets 22 seconds and no automatic retries. The browser can try OpenRouter after a Groq availability failure within the overall 29-second timeout. Free model availability can change.

## GitHub deployments

Connect the existing Netlify site and Railway AI service to `meftaa/tapemind-mvp` on `main` with the repository root as the build directory. Netlify uses `netlify.toml`. Railway uses `railway.toml` and the Bun container in `railway/Dockerfile`. Leave the Railway start command unset so the image starts the API. Keep the existing public domain and production variables. A standalone Railway Function requires a service with a GitHub source for automatic builds. A successful /health check verifies startup only. Test AI through Circuit Studio to verify the proxy and provider configuration.

## Free on-device questions

Type a question in Studio and select **On-device AI · 520 MB** (本地 AI). A compatible browser downloads the quantized Qwen2.5-0.5B-Instruct model from Hugging Face. This optional model requires no API credentials. Allow extra memory for WebAssembly and model buffers. The worker checks SHA-256 hashes against the pinned revision before use and tries to cache the files. The first run can take several minutes. When loaded, Generate uses the model in that tab until you turn it off or leave. No prompt is sent to a provider in this mode. Short answers from small models can be wrong.

Known gate builds, supported NAND wiring questions, single-resistor calculations and first-order RC values run locally without loading a model. The regular Generate action still uses the hosted service for other prompts unless the on-device model is enabled.

The production check uses a phone-sized Chrome viewport against the public site. It tests the initial Chinese language choice, remembered English selection, local calculations and two real model prompts. A Railway health response without the answer protocol identifier or Git revision is insufficient to verify a GitHub deployment.
