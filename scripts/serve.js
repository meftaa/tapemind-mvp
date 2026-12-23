#!/usr/bin/env node
// Loopback-only static server and read-only OS sandbox API. The browser handles its own RPC.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sampleBoard } from './sample-board.js';
import { handleOsApi } from '../src/os/web-api.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const ALLOWED = [join(ROOT, 'src') + sep, join(ROOT, 'examples') + sep];
const PORT = Number(process.env.PORT ?? 5173);
const TYPES = { '.webp': 'image/webp', '.webm': 'video/webm', '.md': 'text/plain; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self'; worker-src 'self'; connect-src https: http://localhost:* http://127.0.0.1:*; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

export function resolvePath(urlPath) {
  let p;
  try { p = decodeURIComponent(new URL(urlPath, 'http://x').pathname); } catch { return null; }
  if (p === '/' || p === '/index.html') return join(ROOT, 'src', 'web', 'index.html');
  if (p.includes('\0')) return null;
  if (['/docs/CLOCK_REVIEW.md','/docs/FACTORY_RECHECK.md'].includes(p)) return join(ROOT,p);
  const full = normalize(join(ROOT, p));
  return ALLOWED.some((a) => full.startsWith(a)) ? full : null;
}

// The pure predicate still supports an explicit list for callers. The server never passes one.
export function hostAllowed(hostHeader, { extra = [], port } = {}) {
  if (typeof hostHeader !== 'string') return false;
  const parts = /^([a-z0-9.-]+)(?::([0-9]{1,5}))?$/.exec(hostHeader.toLowerCase());
  if (!parts || (port !== undefined && (parts[2] ?? '80') !== String(port))) return false;
  return ['localhost', '127.0.0.1', ...extra].includes(parts[1]);
}

export function createAppServer() {
  return createServer(async (req, res) => {
    const headers = { 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'same-origin' };
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, headers); return res.end(); }
    if (!hostAllowed(req.headers.host, { port: req.socket.localPort })) { res.writeHead(421, headers); return res.end('Local host and port required.'); }
    // Browsers may omit Origin on normal navigation and same-origin reads.
    if (req.headers.origin !== undefined && req.headers.origin !== new URL('http://' + req.headers.host).origin) {
      res.writeHead(403, headers); return res.end('Same origin required.');
    }
    if (req.url.split('?')[0] === '/api/community') {
      const id = new URL(req.url, 'http://localhost').searchParams.get('id');
      const data = sampleBoard(id);
      res.writeHead(data ? 200 : 404, { ...headers, 'Content-Type': TYPES['.json'] });
      res.end(req.method === 'HEAD' ? undefined : JSON.stringify(data ?? { error: 'Not found' }));
      return;
    }
    if ((req.url ?? '').split('?')[0] === '/api/chain-head') {
      const {default:head}=await import('../netlify/functions/chain-head.mjs');
      const reply=await head(new Request('http://localhost'+req.url,{method:req.method}));
      res.writeHead(reply.status,{...headers,'Content-Type':TYPES['.json']});res.end(await reply.text());return;
    }
    if ((req.url ?? '').startsWith('/api/os/')) {
      try {
        const apiRes = await handleOsApi(req.url);
        if (!apiRes) { res.writeHead(404, { ...headers, 'Content-Type': TYPES['.json'] }); return res.end(JSON.stringify({ ok: false, error: 'Not found' })); }
        res.writeHead(apiRes.status, { ...headers, 'Content-Type': TYPES['.json'] });
        return res.end(req.method === 'HEAD' ? undefined : JSON.stringify(apiRes.body));
      } catch (e) {
        res.writeHead(500, { ...headers, 'Content-Type': TYPES['.json'] });
        return res.end(JSON.stringify({ ok: false, error: String(e?.message ?? e) }));
      }
    }
    const file = resolvePath(req.url ?? '/');
    const type = file && TYPES[extname(file)];
    if (!file || !type) { res.writeHead(404, headers); return res.end('Not found'); }
    try {
      const body = await readFile(file);
      res.writeHead(200, { ...headers, 'Content-Type': type });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch { res.writeHead(404, headers); res.end('Not found'); }
  });
}

const samePath = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
if (process.argv[1] && samePath(resolve(process.argv[1]), fileURLToPath(import.meta.url))) {
  const server = createAppServer();
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`TapeMind UI on http://127.0.0.1:${server.address().port}  (local only, Ctrl+C to stop)`);
  });
}
