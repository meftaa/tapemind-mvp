// A single fixed BSC read. No user-supplied RPC method, parameters or destination.
import { createSession } from '../../src/core/session.js';
import { checkHeader } from '../../src/core/public-inspector.js';
let cached,
  pending,
  retryAt = 0;
async function read() {
  const privateRoute = process.env.TAPEMIND_BSC_RPC_URL;
  if (privateRoute) {
    const url = new URL(privateRoute);
    if (
      process.env.TAPEMIND_BSC_FREE_ONLY !== 'true' ||
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.hash ||
      url.port ||
      !url.hostname.includes('.') ||
      /^(\d+\.){3}\d+$/.test(url.hostname)
    )
      throw Error();
  }
  const secureFetch = (url, init) =>
    fetch(url, { ...init, redirect: 'error', credentials: 'omit' });
  const { adapter } = createSession({
    network: 'bsc',
    rpcUrl: privateRoute,
    fetchImpl: secureFetch,
    signal: AbortSignal.timeout(12000),
  });
  if ((await adapter.chainId()) !== 56) throw Error();
  const number = await adapter.blockNumber();
  const block = checkHeader(await adapter.block(number), number);
  if (Date.now() / 1000 - block.timestamp > 90) throw Error();
  return {
    chainId: 56,
    block,
    observed: Date.now(),
    source: privateRoute ? 'configured' : 'public',
  };
}
export default async function head(req) {
  if (req.method !== 'GET' || new URL(req.url).search)
    return new Response(null, { status: 405 });
  try {
    if (Date.now() < retryAt) throw Error();
    if (!cached || Date.now() - cached.observed >= 20000) {
      pending ??= read()
        .catch((e) => {
          retryAt = Date.now() + (e.kind === 'rate_limited' ? 300000 : 30000);
          throw e;
        })
        .finally(() => {
          pending = null;
        });
      cached = await pending;
    }
    return Response.json(cached, {
      headers: {
        'cache-control': 'public, max-age=10',
        'x-content-type-options': 'nosniff',
      },
    });
  } catch {
    return Response.json(
      { error: 'BSC observation unavailable' },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    );
  }
}
export const config = { path: '/api/chain-head', rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
