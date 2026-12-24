import {paused} from '../lib/storage.mjs';
import { createHash, randomBytes } from 'node:crypto';
import { getAddress, verifyMessage } from 'viem';
import { createSiweMessage } from 'viem/siwe';
import { accountStore, resolveIdentity, authStore, cookie, digest, getUser, issue, readCookie, revoke, token, trustedOrigin, isLoopback } from '../lib/session.mjs';

export const config = {
  path: '/api/auth/*',
  rateLimit: { windowLimit: 40, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};
const headers = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };
const reply = (data, status = 200) => Response.json(data, { status, headers });
const redirect = location => new Response(null, { status: 303, headers: { ...headers, location } });
const invalid = () => reply({ error: 'invalid' }, 400);
const denied = () => reply({ error: 'unauthorized' }, 401);
const callback = '/api/auth/callback';
const ttl = 300;

async function start(req, store, flow, response) {
  const secret = token();
  await store.setJSON('flow/' + digest(secret), {
    ...flow, origin: new URL(req.url).origin, expires: Date.now() + ttl * 1000
  });
  response.headers.append('Set-Cookie', cookie(req, 'flow', secret, ttl));
  return response;
}

// Bind every grant to the browser and host that requested it. A conditional
// write makes duplicate and concurrent submissions mutually exclusive.
async function consume(req, store, provider, expected) {
  const secret = readCookie(req, 'flow');
  if (!secret) return null;
  const key = 'flow/' + digest(secret);
  const row = await store.getWithMetadata(key, { type: 'json' });
  const data = row?.data;
  if (!row?.etag || data?.origin !== new URL(req.url).origin || data.provider !== provider ||
      !(data.expires > Date.now()) || !expected || expected !== data.challenge) return null;
  const result = await store.setJSON(key, { used: true }, { onlyIfMatch: row.etag });
  if (!result.modified) return null;
  await store.delete(key);
  return data;
}

// Link intent must originate in a same-origin POST from the active account.
// Bind it to this exact session, including across the Google redirect.
async function linkIntent(req, store, provider) {
  const user = await getUser(req, store, true);
  if (!user || user.id !== req.headers.get('x-tapemind-user')) return null;
  if (provider === 'wallet' ? user.address : user.email) return null;
  return { id: user.id, session: digest(readCookie(req, 'session')) };
}

async function finish(req, store, flow, identity, accounts) {
  const google = identity.provider === 'google';
  let owner;
  if (flow.link) {
    owner = await getUser(req, store, true);
    if (!owner || owner.id !== flow.link.id || digest(readCookie(req, 'session')) !== flow.link.session) {
      return google ? redirect('/?account=error') : denied();
    }
  }
  const user = await resolveIdentity(store, identity, owner, accounts);
  if (!user) return google ? redirect('/?account=conflict') : reply({ error: 'conflict' }, 409);
  const response = google ? redirect('/?account=profile') : reply({ user });
  response.headers.append('Set-Cookie', await issue(req, store, user));
  response.headers.append('Set-Cookie', cookie(req, 'flow', '', 0));
  return response;
}

async function challenge(req, store, { address, chainId, link = false }) {
  if (typeof link !== 'boolean') return invalid();
  const intent = link && await linkIntent(req, store, 'wallet');
  if (link && !intent) return reply({ error: 'reauthenticate' }, 401);
  if (!Number.isSafeInteger(chainId) || chainId < 1 || typeof address !== 'string' ||
      !/^0x[a-fA-F0-9]{40}$/.test(address) || /^0x0+$/.test(address)) return invalid();
  const url = new URL(req.url);
  const issuedAt = new Date();
  address = getAddress(address);
  const message = createSiweMessage({
    address, chainId, domain: url.host, uri: url.origin, version: '1',
    statement: intent ? 'Link this wallet to my TapeMind account. No transactions or payments.' : 'Sign in to TapeMind. No transactions or payments.',
    nonce: randomBytes(16).toString('hex'), issuedAt,
    expirationTime: new Date(issuedAt.getTime() + ttl * 1000)
  });
  return start(req, store, { provider: 'wallet', challenge: message, address, link: intent }, reply({ message }));
}

async function verify(req, store, { message, signature }, accounts) {
  if (typeof message !== 'string' || typeof signature !== 'string' || !/^0x[a-fA-F0-9]{130}$/.test(signature)) return invalid();
  const flow = await consume(req, store, 'wallet', message);
  if (!flow) return denied();
  const address = flow.address;
  const valid = await verifyMessage({ address, message, signature }).catch(() => false);
  if (!valid) return denied();
  const user = { id: digest('wallet:' + address.toLowerCase()), provider: 'wallet', address };
  return finish(req, store, flow, user, accounts);
}

async function google(req, store, clientId, link = false) {
  const verifier = token();
  const state = token();
  const params = new URLSearchParams({
    client_id: clientId, redirect_uri: new URL(req.url).origin + callback,
    response_type: 'code', scope: 'openid email profile', prompt: 'select_account', state,
    code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url')
  });
  const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + params;
  return start(req, store, { provider: 'google', challenge: state, verifier, link },
    link ? reply({ url }) : redirect(url));
}

async function complete(req, store, env, request, accounts, walletEnabled) {
  const url = new URL(req.url);
  const failure = redirect('/?account=error');
  const code = url.searchParams.get('code');
  const flow = await consume(req, store, 'google', url.searchParams.get('state'));
  if (!flow || (flow.link && !walletEnabled) || !code || code.length > 2048 || url.searchParams.has('error')) return failure;
  const options = { redirect: 'error', signal: AbortSignal.timeout(9000) };
  const exchange = await request('https://oauth2.googleapis.com/token', {
    ...options, method: 'POST',
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: url.origin + callback, grant_type: 'authorization_code',
      code_verifier: flow.verifier, code
    })
  });
  if (!exchange.ok) return failure;
  const { access_token } = await exchange.json();
  if (typeof access_token !== 'string' || !access_token) return failure;
  // Read identity directly from Google's authenticated endpoint, never from
  // an unverified ID token or a browser-supplied email.
  const profile = await request('https://openidconnect.googleapis.com/v1/userinfo', {
    ...options, headers: { Authorization: 'Bearer ' + access_token }
  });
  if (!profile.ok) return failure;
  const { sub, email, email_verified, name } = await profile.json();
  if (typeof sub !== 'string' || !sub || typeof email !== 'string' || !email || email_verified !== true) return failure;
  // Retain only the verified email and text needed for initials, never Google's picture.
  const googleName = typeof name === 'string' ? name.replace(/[\p{Cc}\s]+/gu, ' ').trim() : '';
  const user = { id: digest('google:' + sub), provider: 'google', email, googleName };
  return finish(req, store, flow, user, accounts);
}

export async function handleAuth(req, { open = authStore, accounts = accountStore, env = process.env, request = fetch } = {}) {
  const url = new URL(req.url);
  if (!trustedOrigin(url)) return reply({ error: 'origin' }, 403);
  const googleConfigured = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  const route = req.method + ' ' + url.pathname;
  // docs/review/metamask/UPDATE.md is open. No production setting can lift this hold.
  const walletEnabled = isLoopback(url) && !env.NETLIFY;
  if (!walletEnabled && ['POST /api/auth/challenge', 'POST /api/auth/verify', 'POST /api/auth/link-google'].includes(route)) {
    return reply({ error: 'wallet_paused' }, 403);
  }
  try {
    if (route === 'GET /api/auth/session') {
      const user = await getUser(req, open());
      if (!walletEnabled) {
        if (user) delete user.address;
        return reply({ user, googleConfigured });
      }
      const project = env.WALLETCONNECT_PROJECT_ID;
      const walletConnectProjectId = /^[a-f0-9]{32}$/i.test(project ?? '') ? project : null;
      return reply({ user, googleConfigured, walletConnectProjectId });
    }
    if (route === 'GET /api/auth/google') {
      if (!googleConfigured) return redirect('/?account=error');
      return await google(req, open(), env.GOOGLE_CLIENT_ID);
    }
    if (route === 'GET ' + callback) {
      if (!googleConfigured) return redirect('/?account=error');
      return await complete(req, open(), env, request, accounts, walletEnabled);
    }
    if (req.method !== 'POST') return reply({ error: 'method' }, 405);
    if (req.headers.get('origin') !== url.origin) return reply({ error: 'origin' }, 403);
    if (route === 'POST /api/auth/logout') {
      const store = open();
      await revoke(req, store);
      const flow = readCookie(req, 'flow');
      if (flow) await store.delete('flow/' + digest(flow));
      const response = reply({ user: null });
      for (const name of ['session', 'flow']) response.headers.append('Set-Cookie', cookie(req, name, '', 0));
      return response;
    }
    if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return invalid();
    const raw = await req.text();
    if (raw.length > 4096) return reply({ error: 'size' }, 413);
    let data;
    try { data = JSON.parse(raw); } catch { return invalid(); }
    if (!data || typeof data !== 'object') return invalid();
    if (route === 'POST /api/auth/link-google') {
      if (!googleConfigured) return reply({ error: 'unconfigured' }, 503);
      const store = open();
      const link = await linkIntent(req, store, 'google');
      if (!link) return reply({ error: 'reauthenticate' }, 401);
      return await google(req, store, env.GOOGLE_CLIENT_ID, link);
    }
    if (route === 'POST /api/auth/challenge') return await challenge(req, open(), data);
    if (route === 'POST /api/auth/verify') return await verify(req, open(), data, accounts);
    return reply({ error: 'route' }, 404);
  } catch {
    if (route === 'GET ' + callback || route === 'GET /api/auth/google') return redirect('/?account=error');
    return reply({ error: 'unavailable' }, 503);
  }
}

export default async function auth(req) {
  return paused()??handleAuth(req);
}
