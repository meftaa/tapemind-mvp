// Netlify Function: serves the read-only TapeMind OS API (/api/os/*) with the same handler as scripts/serve.js.
// Every request runs in a fresh in-memory sandbox (see src/os/web-api.js). GET/HEAD only.
// Keep the OS in its original directory. The role registry resolves manifests
// relative to its own module URL. netlify.toml includes the source tree.
const osModule = new URL('../../src/os/web-api.js', import.meta.url).href;

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };

export default async (req) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405, headers: JSON_HEADERS });
  const u = new URL(req.url);
  try {
    const { handleOsApi } = await import(osModule);
    const r = await handleOsApi(u.pathname + u.search);
    if (!r) return new Response(JSON.stringify({ ok: false, error: 'Not found' }), { status: 404, headers: JSON_HEADERS });
    return new Response(req.method === 'HEAD' ? null : JSON.stringify(r.body), { status: r.status, headers: JSON_HEADERS });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String(e?.message ?? e) }), { status: 500, headers: JSON_HEADERS });
  }
};

export const config = { path: '/api/os/*' };
