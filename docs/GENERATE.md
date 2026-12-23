# Circuit suggestion service

The production Netlify function forwards one short description to a single selected provider through the isolated Railway function. It stores a random credential in a site-specific strong-consistency blob store. Pin the public fingerprint from GET /api/generate as PROXY_SHA256 on the Railway function. Never put the credential or provider keys in source. Deploy the matching railway/generate.mjs separately as a Bun function. Railway references the V2 service variables GROQ_API_KEY, GROQ_FREE_ONLY, OPENROUTER_API_KEY and AI_FREE_ONLY. Groq requires a free account. OpenRouter uses openrouter/free. No Gemini requests.

Limits are 4 requests per minute per hashed IP bucket and 20 daily attempts per provider across the site (UTC). Only counters and the service credential are stored by this function. No provider text beyond a single validated rule is returned. Only the production site origin is enabled. Preview hosts use local generation.

Groq uses openai/gpt-oss-20b with low reasoning effort. A provider request gets 22 seconds and no automatic retries. On timeout choose Local or another provider explicitly. Free model availability can change.
