// Read-only JSON-RPC client.
// - Only the read methods in ALLOWED_METHODS can be sent. Anything that could sign or send is refused.
// - One endpoint per client. It never rotates endpoints, including after a rate limit.
// - Minimum gap between requests, small batches, per-request timeout, at most 2 retries on transport errors.
// - Stops for good on HTTP 429 or a rate-limit error message (sticky), until a new client is created.
// - A per-client call budget bounds the total number of calls.

import { decodeRevertReason } from './abi.js';
import { redactUrl } from './hex.js';

export const ALLOWED_METHODS = Object.freeze(new Set([
  'eth_chainId', 'eth_blockNumber', 'eth_getBlockByNumber', 'eth_call', 'eth_getStorageAt', 'eth_getCode',
]));

export class RpcError extends Error {
  constructor(message, kind, extra = {}) { super(message); this.name = 'RpcError'; this.kind = kind; Object.assign(this, extra); }
}
// kind: 'transport' | 'timeout' | 'http' | 'rate_limited' | 'rpc' | 'revert' | 'malformed' | 'budget' | 'refused' | 'aborted'

const sleep = (ms, signal) => new Promise((resolve, reject) => {
  if (ms <= 0) return resolve();
  const t = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); reject(new RpcError('cancelled', 'aborted')); }, { once: true });
});

const RATE_RE = /rate.?limit|too many requests|exceeded|throttl|limit reached|capacity/i;
const TRANSIENT_RE = /timeout|busy|temporar|unavailable|try again/i;

export function validateRpcUrl(url) {
  if (typeof url !== 'string') throw new RpcError('RPC URL missing', 'refused');
  if (url.startsWith('mock://')) return url;
  let u;
  try { u = new URL(url); } catch { throw new RpcError('RPC URL is not a valid URL', 'refused'); }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) throw new RpcError('RPC URL must use https (http only for localhost)', 'refused');
  return url;
}

export function createRpcClient({
  url, fetchImpl = globalThis.fetch, timeoutMs = 10_000, minGapMs = 150, maxRetries = 2,
  maxCalls = 1500, batchSize = 8, signal = null, now = () => Date.now(), sleepImpl = sleep,
} = {}) {
  validateRpcUrl(url);
  let nextId = 1;
  let lastSent = -Infinity;
  let stopped = null;
  const stats = { requests: 0, calls: 0, batches: 0, retries: 0, errors: 0, rateLimited: false };

  async function post(body) {
    if (stopped) throw stopped;
    if (signal?.aborted) throw new RpcError('cancelled', 'aborted');
    const wait = lastSent + minGapMs - now();
    if (wait > 0) await sleepImpl(wait, signal);
    for (let attempt = 0; ; attempt++) {
      lastSent = now();
      stats.requests++;
      const ctrl = new AbortController();
      const onAbort = () => ctrl.abort();
      signal?.addEventListener('abort', onAbort, { once: true });
      const timer = setTimeout(() => ctrl.abort('timeout'), timeoutMs);
      let res;
      try {
        res = await fetchImpl(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal });
      } catch (e) {
        clearTimeout(timer); signal?.removeEventListener('abort', onAbort);
        if (signal?.aborted) throw new RpcError('cancelled', 'aborted');
        const timedOut = ctrl.signal.aborted;
        if (attempt < maxRetries) { stats.retries++; await sleepImpl(1000 * (attempt + 1), signal); continue; }
        stats.errors++;
        throw new RpcError(timedOut ? `RPC request timed out after ${timeoutMs} ms` : `RPC network error: ${e?.message || e}${e?.cause?.message ? ` (${e.cause.message})` : ''}`, timedOut ? 'timeout' : 'transport');
      }
      clearTimeout(timer); signal?.removeEventListener('abort', onAbort);
      if (res.status === 429) {
        stats.rateLimited = true; stats.errors++;
        stopped = new RpcError('RPC rate limited (HTTP 429). Stopped; TapeMind does not retry or switch endpoints.', 'rate_limited');
        throw stopped;
      }
      if (res.status >= 500 && attempt < maxRetries) { stats.retries++; await sleepImpl(1000 * (attempt + 1), signal); continue; }
      if (!res.ok) { stats.errors++; throw new RpcError(`RPC HTTP ${res.status}`, 'http', { status: res.status }); }
      let json;
      try { json = await res.json(); } catch { stats.errors++; throw new RpcError('RPC returned a body that is not JSON', 'malformed'); }
      return json;
    }
  }

  function checkOne(resp, id) {
    if (!resp || typeof resp !== 'object' || resp.jsonrpc !== '2.0' || resp.id !== id) throw new RpcError('malformed JSON-RPC response', 'malformed');
    if (resp.error) {
      const msg = String(resp.error.message ?? 'RPC error');
      if (RATE_RE.test(msg) || resp.error.code === -32005 || resp.error.code === 429) {
        stats.rateLimited = true;
        stopped = new RpcError(`RPC rate limited: ${msg}. Stopped; TapeMind does not retry or switch endpoints.`, 'rate_limited');
        throw stopped;
      }
      const data = typeof resp.error.data === 'string' ? resp.error.data : resp.error.data?.data;
      const reason = decodeRevertReason(data) ?? (/revert/i.test(msg) ? msg.replace(/^execution reverted:?\s*/i, '') || 'execution reverted' : null);
      if (reason !== null || resp.error.code === 3) throw new RpcError(`execution reverted: ${reason ?? msg}`, 'revert', { reason: reason ?? msg, code: resp.error.code });
      throw new RpcError(`RPC error ${resp.error.code ?? ''}: ${msg}`.trim(), TRANSIENT_RE.test(msg) ? 'transport' : 'rpc', { code: resp.error.code });
    }
    if (!('result' in resp)) throw new RpcError('JSON-RPC response has no result', 'malformed');
    return resp.result;
  }

  function guard(method) {
    if (!ALLOWED_METHODS.has(method)) throw new RpcError(`method ${method} is not allowed: TapeMind is read-only`, 'refused');
    if (stats.calls >= maxCalls) throw new RpcError(`call budget of ${maxCalls} reached; stopping`, 'budget');
    stats.calls++;
  }

  return {
    url,
    displayUrl: url.startsWith('mock://') ? url : redactUrl(url),
    stats,
    get stopped() { return stopped; },
    /** Single request. Throws RpcError. */
    async request(method, params = []) {
      guard(method);
      const id = nextId++;
      return checkOne(await post({ jsonrpc: '2.0', id, method, params }), id);
    },
    /**
     * Batch of requests, chunked to batchSize. Returns an array of {ok, result} | {ok:false, error}
     * in order. Transport-level failures and rate limits throw for the whole batch.
     */
    async batch(calls) {
      const out = [];
      for (let i = 0; i < calls.length; i += batchSize) {
        const chunk = calls.slice(i, i + batchSize);
        const body = chunk.map(([method, params]) => { guard(method); return { jsonrpc: '2.0', id: nextId++, method, params }; });
        stats.batches++;
        const json = await post(body.length === 1 ? body[0] : body);
        const arr = Array.isArray(json) ? json : [json];
        if (arr.length !== body.length) throw new RpcError('batch response has the wrong number of entries', 'malformed');
        const byId = new Map(arr.map((r) => [r?.id, r]));
        for (const b of body) {
          try { out.push({ ok: true, result: checkOne(byId.get(b.id), b.id) }); }
          catch (e) { if (e.kind === 'rate_limited' || e.kind === 'malformed') throw e; out.push({ ok: false, error: e }); }
        }
      }
      return out;
    },
  };
}
