import {test} from 'node:test';
import assert from 'node:assert/strict';
import {discoverWallets, signInWallet} from '../src/web/account-wallet.js';

test('account wallet discovery is passive, recognizes late providers and rejects conflicting identities', t => {
  const win = new EventTarget();
  globalThis.window = win;
  t.after(() => { delete globalThis.window; });
  const request = () => assert.fail('discovery asked for access');
  const first = {request}, second = {request}, mobile = {request};
  const announce = provider => win.dispatchEvent(new CustomEvent('eip6963:announceProvider', {
    detail: {provider, info: {name: 'My\u202ewallet', uuid: 'e91c1bf1-504e-4da5-bfdb-11af87bae175'}}
  }));
  win.ethereum = {providers:[first,second]};
  win.addEventListener('eip6963:requestProvider', () => announce(first));
  let options;
  const stop = discoverWallets(list => { options = list; });
  assert.deepEqual(options.map(o=>o.name), ['Mywallet','Browser wallet']);
  win.okxwallet = mobile;
  win.dispatchEvent(new Event('ethereum#initialized'));
  assert.equal(options.at(-1).provider, mobile);
  announce(second);
  assert.deepEqual(options, [{provider:mobile,name:'OKX Wallet'}]);
  stop();
  delete win.okxwallet;
  win.dispatchEvent(new Event('ethereum#initialized'));
  assert.equal(options.length,1);
});

const address = '0x'+'ab'.repeat(20);
const signature = '0x'+'aa'.repeat(65);
const user = {id:'wallet-test',provider:'wallet',address};
const origin = 'https://tapemind.xyz';
function challenge(time=Date.now()) {
  return [
    'tapemind.xyz wants you to sign in with your Ethereum account:', address, '',
    'Sign in to TapeMind. No transactions or payments.', '', 'URI: '+origin,
    'Version: 1', 'Chain ID: 56', 'Nonce: '+'3'.repeat(32),
    'Issued At: '+new Date(time).toISOString(),
    'Expiration Time: '+new Date(time+300000).toISOString()
  ].join('\n');
}

function mockLogin(t) {
  globalThis.location = new URL(origin);
  globalThis.isSecureContext = true;
  t.after(() => { delete globalThis.location; delete globalThis.isSecureContext; });
  const calls = [];
  const mock = {message:challenge(),calls,signature};
  mock.provider = {
    async request({method,params}) {
      calls.push(method);
      if (method === 'eth_requestAccounts') return [address];
      if (method === 'eth_chainId') return '0x38';
      assert.equal(method,'personal_sign');
      assert.deepEqual(params,['0x'+Buffer.from(mock.message).toString('hex'),address]);
      if (mock.refused) throw Object.assign(Error('rejected'), {code:4001});
      return mock.signature;
    }
  };
  t.mock.method(globalThis,'fetch',async (url,opts) => {
    calls.push(url);
    assert.equal(opts.mode,'same-origin');
    assert.equal(opts.redirect,'error');
    assert.equal(opts.credentials,'same-origin');
    assert.equal(opts.method,'POST');
    if (url === '/api/auth/challenge') {
      assert.deepEqual(JSON.parse(opts.body),{address,chainId:56});
      return Response.json({message:mock.message});
    }
    assert.equal(url,'/api/auth/verify');
    assert.deepEqual(JSON.parse(opts.body),{message:mock.message,signature});
    return Response.json({user});
  });
  return mock;
}

test('wallet login signs only the one exact same-origin SIWE challenge',async t => {
  const mock = mockLogin(t);
  assert.deepEqual(await signInWallet(mock.provider),user);
  assert.deepEqual(mock.calls,['eth_requestAccounts','eth_chainId','/api/auth/challenge','personal_sign','/api/auth/verify']);
});

test('unexpected wallet login payloads are rejected before signing',async t => {
  const mock = mockLogin(t);
  const m = mock.message;
  for (mock.message of [null, '', m.replace('tapemind.xyz','other.test'), m.replace(origin,'https://other.test'),
      m.replace('Chain ID: 56','Chain ID: 1'), m.replace(address,'0x'+'aa'.repeat(20)),
      m.replace('Sign in','Change'), m+'\nResources:\n- https://other.test', m.replace('Nonce: ','Nonce: !'),
      challenge(Date.now()-310000), challenge(Date.now()+310000), m.replace('Expiration Time:', 'Invalid:')]) {
    await assert.rejects(signInWallet(mock.provider), /challenge/);
  }
  assert.ok(!mock.calls.includes('personal_sign'));
  assert.ok(!mock.calls.includes('/api/auth/verify'));
});

test('wallet login has no retries on refusal, malformed signature or insecure origin',async t => {
  const mock = mockLogin(t);
  globalThis.isSecureContext = false;
  await assert.rejects(signInWallet(mock.provider),/insecure/);
  assert.equal(mock.calls.length,0);
  globalThis.isSecureContext = true;
  mock.refused = true;
  await assert.rejects(signInWallet(mock.provider), {code:4001});
  mock.refused = false;
  mock.signature = 'invalid';
  await assert.rejects(signInWallet(mock.provider),/signature/);
  assert.equal(mock.calls.filter(m=>m==='personal_sign').length,2);
  assert.ok(!mock.calls.includes('/api/auth/verify'));
});
