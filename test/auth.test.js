import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { handleAuth } from '../netlify/functions/auth.mjs';

const origin = 'https://tapemind.xyz';
const cookie = response => response.headers.get('set-cookie').split(';')[0];
function setup(overrides = {}) {
  const records = new Map();
  let version = 0;
  const store = {
    async setJSON(key, data, { onlyIfMatch, onlyIfNew } = {}) {
      if (onlyIfNew && records.has(key)) return { modified: false };
      if (onlyIfMatch && onlyIfMatch !== records.get(key)?.etag) return { modified: false };
      records.set(key, { data, etag: String(++version) });
      return { modified: true };
    },
    async delete(key) { records.delete(key); },
    async get(key) { return records.get(key)?.data; },
    async getWithMetadata(key) { return records.get(key); }
  };
  const deps = { open: () => store, accounts: () => store, env: {}, request: () => { throw Error('no network'); }, ...overrides };
  const call = (path, body, cookies = '', from = origin, host = origin, id = '') => handleAuth(
    new Request(host + '/api/auth/' + path, {
      method: body ? 'POST' : 'GET', headers: { cookie: cookies, origin: from, 'X-TapeMind-User': id, 'content-type': 'application/json' },
      body: body && JSON.stringify(body)
    }), deps);
  async function grant(account) {
    const response = await call('challenge', { address: account.address, chainId: 56 });
    assert.equal(response.status, 200);
    const { message } = await response.json();
    const signature = await account.signMessage({ message });
    return { flow: cookie(response), proof: { message, signature } };
  }
  return { call, grant, records };
}

test('wallet sign-in binds browser, domain, nonce, signature and account, then rotates and revokes sessions', async () => {
  const { call, grant, records } = setup();
  const account = privateKeyToAccount(generatePrivateKey());
  const { flow, proof } = await grant(account);
  assert.match(proof.message, /^tapemind\.xyz wants you to sign in/);
  assert.match(proof.message, /URI: https:\/\/tapemind\.xyz\nVersion: 1\nChain ID: 56\nNonce: [a-f0-9]{32}\n/);
  assert.equal((await call('verify', proof)).status, 401);
  const alias = 'https://www.tapemind.xyz';
  assert.equal((await call('verify', proof, flow, alias, alias)).status, 401);
  assert.equal((await call('verify', { ...proof, message: proof.message + '.' }, flow)).status, 401);
  const responses = await Promise.all([call('verify', proof, flow), call('verify', proof, flow)]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 401]);
  const success = responses.find(r => r.ok);
  assert.match(success.headers.get('set-cookie'), /^__Host-tm-session=[a-f0-9]{64}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=604800; Secure/);
  const session = cookie(success);
  assert.equal((await call('verify', proof, flow)).status, 401);
  const { user } = await success.json();
  assert.equal(user.address, account.address);
  assert.equal(user.provider, 'wallet');
  assert.match(user.id, /^[a-f0-9]{64}$/);
  const read = async c => (await (await call('session', undefined, c)).json()).user;
  assert.deepEqual(await read(session), user);
  assert.equal(await read(session + '; ' + session), null);
  const next = await grant(account);
  const rotated = cookie(await call('verify', next.proof, session + '; ' + next.flow));
  assert.equal(await read(session), null);
  assert.deepEqual(await read(rotated), user);
  assert.equal((await call('logout', {}, rotated, alias)).status, 403);
  assert.equal((await call('logout', {}, rotated)).status, 200);
  assert.equal(await read(rotated), null);
  assert.deepEqual([...records.keys()], ['identity/' + user.id], 'logout removes all sessions and flows but preserves account ownership');
});

test('wrong signer, expired grant, expired session and malformed or cross-origin requests fail closed', async () => {
  const { call, grant, records } = setup();
  const account = privateKeyToAccount(generatePrivateKey());
  const other = privateKeyToAccount(generatePrivateKey());
  const { flow, proof } = await grant(account);
  const signature = await other.signMessage({ message: proof.message });
  assert.equal((await call('verify', { ...proof, signature }, flow)).status, 401);
  assert.equal((await call('verify', proof, flow)).status, 401);
  const expired = await grant(account);
  for (const row of records.values()) row.data.expires = Date.now() - 1;
  assert.equal((await call('verify', expired.proof, expired.flow)).status, 401);
  const current = await grant(account);
  const session = cookie(await call('verify', current.proof, current.flow));
  for (const row of records.values()) row.data.expires = Date.now() - 1;
  assert.equal((await (await call('session', undefined, session)).json()).user, null);
  assert.equal((await call('challenge', { address: account.address, chainId: 0 })).status, 400);
  assert.equal((await call('challenge', {}, '', 'https://example.org')).status, 403);
  assert.equal((await call('session', undefined, '', origin, 'https://example.org')).status, 403);
  assert.equal((await call('google')).headers.get('location'), '/?account=error');
  assert.deepEqual(await (await call('session')).json(), { user: null, googleConfigured: false, walletConnectProjectId: null });
});

test('Google callback requires browser state and PKCE, uses verified server identity, and consumes the grant once', async () => {
  let calls = 0, expectedHash, verified = true;
  const { call } = setup({
    env: { GOOGLE_CLIENT_ID: 'test-client', GOOGLE_CLIENT_SECRET: 'test-secret' },
    request: async (url, opts) => {
      calls++;
      if (url === 'https://oauth2.googleapis.com/token') {
        const verifier = opts.body.get('code_verifier');
        assert.equal(createHash('sha256').update(verifier).digest('base64url'), expectedHash);
        assert.equal(opts.body.get('redirect_uri'), origin + '/api/auth/callback');
        assert.equal(opts.body.get('client_secret'), 'test-secret');
        return Response.json({ access_token: 'server-only' });
      }
      assert.equal(url, 'https://openidconnect.googleapis.com/v1/userinfo');
      assert.equal(opts.headers.Authorization, 'Bearer server-only');
      return Response.json({ sub: '42', email: 'test@example.org', email_verified: verified });
    }
  });
  const start = async () => {
    const response = await call('google');
    const url = new URL(response.headers.get('location'));
    assert.equal(url.origin, 'https://accounts.google.com');
    assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
    assert.ok(!url.href.includes('test-secret'));
    expectedHash = url.searchParams.get('code_challenge');
    return { flow: cookie(response), path: 'callback?code=abc&state=' + url.searchParams.get('state') };
  };
  const { flow, path } = await start();
  const finish = async (path, flow) => call(path, undefined, flow);
  assert.equal((await finish(path)).headers.get('location'), '/?account=error');
  assert.equal((await finish(path + 'x', flow)).headers.get('location'), '/?account=error');
  assert.equal(calls, 0);
  const login = await finish(path, flow);
  assert.equal(login.headers.get('location'), '/?account=profile');
  const session = await (await call('session', undefined, cookie(login))).json();
  assert.equal(session.user.provider, 'google');
  assert.equal(session.user.email, 'test@example.org');
  assert.equal(session.googleConfigured, true);
  assert.ok(!JSON.stringify(session).includes('server-only'));
  assert.equal((await finish(path, flow)).headers.get('location'), '/?account=error');
  assert.equal(calls, 2);
  verified = false;
  const second = await start();
  assert.equal((await finish(second.path, second.flow)).headers.get('location'), '/?account=error');
});

function linkedFixture() {
  const env = { GOOGLE_CLIENT_ID: 'client', GOOGLE_CLIENT_SECRET: 'secret', WALLETCONNECT_PROJECT_ID: 'a'.repeat(32) };
  let googleSub = 'one';
  const { call, grant, records } = setup({ env, request: async url =>
    Response.json(url.endsWith('/token') ? { access_token: 'test' } :
      { sub: googleSub, email: googleSub+'@example.org', email_verified: true }) });
  const session = async c => (await call('session', undefined, c)).json();
  const owner = async response => {
    const token = cookie(response);
    return { token, user: (await session(token)).user };
  };
  async function beginGoogle(current) {
    const r = current ? await call('link-google', {}, current.token, origin, origin, current.user.id) : await call('google');
    assert.equal(r.status, current ? 200 : 303);
    const url = new URL(current ? (await r.json()).url : r.headers.get('location'));
    assert.equal(url.origin, 'https://accounts.google.com');
    const path = 'callback?code=ok&state=' + url.searchParams.get('state');
    return (token = current?.token) => call(path, undefined, [cookie(r), token].filter(Boolean).join('; '));
  }
  async function google(sub = 'one', current) {
    googleSub = sub;
    const response = await (await beginGoogle(current))();
    assert.equal(response.headers.get('location'), '/?account=profile');
    return owner(response);
  }
  async function beginWallet(wallet, current) {
    const response = await call('challenge', { address: wallet.address, chainId: 56, link: true },
      current.token, origin, origin, current.user.id);
    assert.equal(response.status, 200);
    const { message } = await response.json();
    assert.match(message, /Link this wallet to my TapeMind account/);
    const signature = await wallet.signMessage({ message });
    return (token = current.token) => call('verify', { message, signature }, [cookie(response), token].join('; '));
  }
  async function wallet(account, current) {
    if (current) return owner(await (await beginWallet(account, current))());
    const { flow, proof } = await grant(account);
    return owner(await call('verify', proof, flow));
  }
  return { call, records, google, wallet, beginGoogle, beginWallet, session, env };
}

test('both directions preserve account ID, return both verified identifiers, and allow either future login',async()=>{
  for (const walletFirst of [true,false]) {
    const { google, wallet, session, call, env } = linkedFixture();
    const account = privateKeyToAccount(generatePrivateKey());
    const first = walletFirst ? await wallet(account) : await google();
    const linked = walletFirst ? await google('one', first) : await wallet(account, first);
    assert.equal((await session(first.token)).user, null);
    const expected = { ...first.user, email:'one@example.org', address:account.address };
    assert.deepEqual(linked.user, expected);
    assert.equal((await session(linked.token)).walletConnectProjectId, 'a'.repeat(32));
    env.WALLETCONNECT_PROJECT_ID = 'invalid-config';
    assert.equal((await session(linked.token)).walletConnectProjectId, null);
    await call('logout', {}, linked.token);
    assert.deepEqual((await google()).user,{...expected, provider:'google'});
    assert.deepEqual((await wallet(account)).user,{...expected, provider:'wallet'});
  }
});

test('linking requires same-origin intent, same fresh session and one-time proof', async()=>{
  const { call, records, beginWallet, beginGoogle, google, wallet } = linkedFixture();
  const account = privateKeyToAccount(generatePrivateKey());
  const current = await google();
  const challenge = { address: account.address, chainId: 56, link: true };
  assert.equal((await call('challenge', challenge, current.token)).status, 401);
  assert.equal((await call('challenge', challenge, current.token, 'https://wrong.test', origin, current.user.id)).status, 403);
  const finishWallet = await beginWallet(account, current);
  assert.equal((await finishWallet((await google()).token)).status, 401);
  assert.equal((await finishWallet()).status, 401);
  const other = await wallet(account);
  const finishGoogle = await beginGoogle(other);
  assert.equal((await finishGoogle((await wallet(account)).token)).headers.get('location'), '/?account=error');
  assert.equal((await finishGoogle()).headers.get('location'), '/?account=error');
  assert.equal((await call('link-google', {}, other.token, origin, origin, 'wrong')).status, 401);
  for (const [key, row] of records) if (key.startsWith('session/')) row.data.issuedAt -= 16 * 60000;
  assert.equal((await call('link-google', {}, other.token, origin, origin, other.user.id)).status, 401);
  assert.equal((await call('challenge', challenge, current.token, origin, origin, current.user.id)).status, 401);
});

test('linking cannot take over another account or orphan legacy workspace or profile data', async()=>{
  const { google, wallet, beginWallet, beginGoogle, records, session } = linkedFixture();
  const account = privateKeyToAccount(generatePrivateKey());
  const primary = await google();
  const other = await wallet(account);
  assert.equal((await (await beginWallet(account, primary))()).status, 409);
  assert.equal((await (await beginGoogle(other))()).headers.get('location'), '/?account=conflict');
  records.delete('identity/'+other.user.id);
  assert.equal((await session(other.token)).user,null);
  for (const prefix of ['profile/', 'workspace/']) {
    const key = prefix + other.user.id;
    records.set(key, { data: { existing: true } });
    assert.equal((await (await beginWallet(account, primary))()).status, 409);
    assert.deepEqual(records.get(key).data, { existing: true });
    records.delete(key);
  }
  assert.deepEqual((await wallet(account)).user,other.user);
  assert.deepEqual((await google()).user,primary.user);
});

test('concurrent links admit a single owner and a single alternate method per owner', async()=>{
  for (const sameWallet of [false, true]) {
    const { google, wallet, beginWallet } = linkedFixture();
    const first = await google();
    const users = [first, sameWallet ? await google('two') : first];
    const account = privateKeyToAccount(generatePrivateKey());
    const wallets = [account, sameWallet ? account : privateKeyToAccount(generatePrivateKey())];
    const proofs = await Promise.all(users.map((owner,i)=>beginWallet(wallets[i],owner)));
    const statuses = await Promise.all(proofs.map(async finish=>(await finish()).status));
    assert.deepEqual([...statuses].sort(),[200,409]);
    const winner = statuses.indexOf(200);
    assert.equal((await wallet(wallets[winner])).user.id,users[winner].user.id);
    if (!sameWallet) assert.notEqual((await wallet(wallets[1-winner])).user.id,first.user.id);
  }
});
