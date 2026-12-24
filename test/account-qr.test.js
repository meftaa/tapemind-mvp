import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pair,connectQR} from '../src/web/account-qr.js';

const address='0x'+'a'.repeat(40);
const chain='eip155:1';
const pairing='c'.repeat(64);
const uri='wc:'+pairing+'@2?relay-protocol=irn&symKey='+'b'.repeat(64);

function fixture(){
  const calls=[],sessions=[],pairings=[];
  const controller=new AbortController();
  const canvas={hidden:false,width:0};
  const session={topic:'session1',namespaces:{eip155:{
    accounts:[chain+':'+address],methods:['personal_sign']
  }}};
  let approve;
  const approval=new Promise(resolve=>{approve=()=>resolve(session)});
  const client={
    async connect({optionalNamespaces,requiredNamespaces}){
      assert.equal(requiredNamespaces,undefined);
      assert.deepEqual(optionalNamespaces,{eip155:{
        chains:[chain],methods:['personal_sign'],events:['accountsChanged','chainChanged']
      }});
      return {uri,approval:()=>approval};
    },
    async request(data){calls.push(data);return 'signature'},
    async disconnect({topic}){sessions.push(topic)},
    core:{pairing:{async disconnect({topic}){pairings.push(topic)}}}
  };
  const connect=()=>pair(client,canvas,controller.signal,(target,q)=>{
    assert.equal(q,uri);target.width=280;
  });
  return {calls,sessions,pairings,canvas,session,connect,controller,approve};
}

test('WalletConnect adapter signs once on the approved account and closes both topics',async()=>{
  const f=fixture();
  const pending=f.connect();
  await Promise.resolve();
  assert.equal(f.canvas.width,280);
  assert.equal(f.calls.length,0);
  f.approve();
  const {provider,disconnect}=await pending;
  assert.equal(f.canvas.width,0);
  assert.equal(f.canvas.hidden,true);
  assert.deepEqual(await provider.request({method:'eth_requestAccounts'}),[address]);
  assert.equal(await provider.request({method:'eth_chainId'}),'0x1');
  const request={method:'personal_sign',params:['0x0102',address]};
  await assert.rejects(provider.request({method:'eth_sendTransaction'}));
  await assert.rejects(provider.request({...request,params:['0x0102','0x'+'f'.repeat(40)]}));
  assert.equal(await provider.request(request),'signature');
  await assert.rejects(provider.request(request));
  assert.deepEqual(f.calls,[{topic:'session1',chainId:chain,request}]);
  await disconnect();
  await disconnect();
  assert.deepEqual(f.sessions,['session1']);
  assert.deepEqual(f.pairings,[pairing]);
});

test('canceling a QR clears it and rejects even a late approval',async()=>{
  const f=fixture();
  const pending=f.connect();
  await Promise.resolve();
  f.controller.abort();
  await assert.rejects(pending,{name:'AbortError'});
  f.approve();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.canvas.width,0);
  assert.deepEqual(f.calls,[]);
  assert.deepEqual(f.sessions,['session1']);
  assert.deepEqual(f.pairings,[pairing]);
});

test('WalletConnect rejects wrong chains and missing project identifiers',async t=>{
  const f=fixture();
  f.session.namespaces.eip155.accounts=['eip155:56:'+address];
  f.approve();
  await assert.rejects(f.connect(),/qr-account/);
  assert.deepEqual(f.calls,[]);
  const original=Object.getOwnPropertyDescriptor(globalThis,'isSecureContext');
  Object.defineProperty(globalThis,'isSecureContext',{value:true,configurable:true});
  t.after(()=>original?Object.defineProperty(globalThis,'isSecureContext',original):delete globalThis.isSecureContext);
  await assert.rejects(connectQR('',f.canvas,f.controller.signal),/qr-config/);
});
