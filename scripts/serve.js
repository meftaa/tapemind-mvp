#!/usr/bin/env node
// Tiny static server for the web UI. Binds to 127.0.0.1 by default. Serves files from src/ and the
// page itself; no API, no proxy, no storage. The page talks to the RPC endpoint directly.
//
// Opt-in for a browser preview or another machine: HOST=0.0.0.0 npm start
// With a non-loopback HOST, requests are accepted only when their Host header is localhost,
// 127.0.0.1, the bound address, or a name listed in ALLOWED_HOSTS (comma-separated, e.g. the
// preview's hostname). That blocks DNS-rebinding style access from other sites.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleOsApi } from '../src/os/web-api.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const ALLOWED = [join(ROOT, 'src') + sep, join(ROOT, 'examples') + sep];
const PORT = Number(process.env.PORT ?? 5173);
const HOST = process.env.HOST ?? '127.0.0.1';
const EXTRA_HOSTS = (process.env.ALLOWED_HOSTS ?? '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src https: http://localhost:* http://127.0.0.1:*; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

export function resolvePath(urlPath) {
  let p;
  try { p = decodeURIComponent(new URL(urlPath, 'http://x').pathname); } catch { return null; }
  if (p === '/' || p === '/index.html') return join(ROOT, 'src', 'web', 'index.html');
  if (p.includes('\0')) return null;
  const full = normalize(join(ROOT, p));
  return ALLOWED.some((a) => full.startsWith(a)) ? full : null;
}

export function hostAllowed(hostHeader, { bound = HOST, extra = EXTRA_HOSTS } = {}) {
  if (!hostHeader) return false;
  let name;
  try { name = new URL(`http://${hostHeader}`).hostname.toLowerCase().replace(/^\[|\]$/g, ''); } catch { return false; }
  return ['localhost', '127.0.0.1', '::1', String(bound).toLowerCase()].includes(name) || extra.includes(name);
}

export function createAppServer(opts = {}) {
  return createServer(async (req, res) => {
    const headers = { 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' };
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, headers); return res.end(); }
    if (!hostAllowed(req.headers.host, opts)) { res.writeHead(421, headers); return res.end('Host not allowed. Add it to ALLOWED_HOSTS to serve it.'); }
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
  createAppServer().listen(PORT, HOST, () => {
    console.log(`TapeMind UI on http://${HOST === '0.0.0.0' ? '127.0.0.1' : HOST}:${PORT}  (read-only; Ctrl+C to stop)`);
    if (!['127.0.0.1', 'localhost', '::1'].includes(HOST)) console.log(`Listening on ${HOST}: reachable from other machines. Allowed Host names: localhost, 127.0.0.1, ${HOST}${EXTRA_HOSTS.length ? ', ' + EXTRA_HOSTS.join(', ') : ''}. The UI holds no secrets and can only make read-only calls.`);
  });
}
