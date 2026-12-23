// Keep WebAssembly permission scoped to this worker, independent of static header merging.
import { readFile } from 'node:fs/promises';
const source = new URL('../../.build-output/language-worker.js', import.meta.url);
const headers = {
  'Content-Type': 'text/javascript; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co"
};
export default async function language(req) {
  if (!['GET', 'HEAD'].includes(req.method)) return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  return new Response(req.method === 'HEAD' ? null : await readFile(source), { headers });
}
export const config = { path: '/api/language-worker.js', rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
