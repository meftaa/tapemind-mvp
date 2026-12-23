import { createHash, timingSafeEqual } from 'node:crypto';
const digest = value => createHash('sha256').update(value).digest();
export function authorized(req, secret) {
  const supplied = req.headers.get('x-api-key');
  return Boolean(secret && secret.trim().length >= 32 && supplied &&
    timingSafeEqual(digest(secret), digest(supplied)));
}

// Local fallback in addition to the platform's per-IP limit.
const buckets = new Map();
function overLimit(ip) {
  const now = Date.now();
  let bucket = buckets.get(ip);
  if (!bucket || bucket.until <= now) {
    if (buckets.size >= 4096) buckets.delete(buckets.keys().next().value);
    bucket = { count: 0, until: now + 60000 };
    buckets.set(ip, bucket);
  }
  return ++bucket.count > 30;
}
const osModule = new URL('../../src/os/web-api.js', import.meta.url).href;

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };

export default async (req, context) => {
  if (overLimit(context?.ip || 'unknown')) return new Response(null, { status: 429, headers: { ...JSON_HEADERS, 'Retry-After': '60' } });
  if (!authorized(req, process.env.TAPEMIND_OS_API_KEY)) {
    return new Response(req.method === 'HEAD' ? null : JSON.stringify({ok:false,error:'Private OS API'}), {status:401,headers:JSON_HEADERS});
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405, headers: JSON_HEADERS });
  const u = new URL(req.url);
  try {
    const { handleOsApi } = await import(osModule);
    const r = await handleOsApi(u.pathname + u.search);
    if (!r) return new Response(JSON.stringify({ ok: false, error: 'Not found' }), { status: 404, headers: JSON_HEADERS });
    return new Response(req.method === 'HEAD' ? null : JSON.stringify(r.body), { status: r.status, headers: JSON_HEADERS });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Unavailable' }), { status: 500, headers: JSON_HEADERS });
  }
};

export const config = { path: '/api/os/*', rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
