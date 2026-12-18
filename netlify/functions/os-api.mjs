// Netlify Function: serves the read-only TapeMind OS API (/api/os/*) with the same handler as scripts/serve.js.
// Every request runs in a fresh in-memory sandbox (see src/os/web-api.js). GET/HEAD only.
import { handleOsApi } from '../../src/os/web-api.js';

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };

export default async (req) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405, headers: JSON_HEADERS });
  const u = new URL(req.url);
  try {
    const r = await handleOsApi(u.pathname + u.search);
    if (!r) return new Response(JSON.stringify({ ok: false, error: 'Not found' }), { status: 404, headers: JSON_HEADERS });
    return new Response(req.method === 'HEAD' ? null : JSON.stringify(r.body), { status: r.status, headers: JSON_HEADERS });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String(e?.message ?? e) }), { status: 500, headers: JSON_HEADERS });
  }
};

export const config = { path: '/api/os/*' };
