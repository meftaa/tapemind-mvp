// Synthetic examples plus the saved W14 receipt. No live requests or approvals.
import test from 'node:test';
import assert from 'node:assert/strict';
import {checkPreview, agree as comparePair} from './receipt.mjs';

// Label synthetic RPC records with distinct sources, just as the collector does.
function agree(form, records) {
  return comparePair(form, records.map((record, i) => ({endpoint:snapshots[i].endpoint,...record})));
}

const id='0x'+'ab'.repeat(32), blockHash='0x'+'cd'.repeat(32);
const from='0x9fd2044f102a433492b7a020de60d52bedbbe8b4';
const to='0x6a39ebbd7f8fca3e8f47617437260a5a3ccdaeef';
const recipient='1452cb27fae929923fd8a2ed3496d15ab57b6b7e'.padStart(64,'0');
const unit='1'.padStart(64,'0');
const data={publicTransactionHash:id,estimatedGas:'34591',previewLimit:'38051',previewPriceWei:'100000000',
 previewEstimatedFeeWei:'3459100000000',previewMaximumFeeWei:'3805100000000',walletLimit:'38051',walletPriceWei:'100000000'};
const common={blockHash,blockNumber:'0x'+(149824880).toString(16),transactionIndex:'0x0'};
const tx={...common,hash:id,nonce:'0x2',chainId:'0x61',from,to,type:'0x0',value:'0x0',input:'0xa9059cbb'+recipient+unit,
 gas:'0x'+(38051).toString(16),gasPrice:'0x5f5e100'};
const log={...common,transactionHash:id,address:to,removed:false,data:'0x'+unit,
 topics:['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef','0x'+from.slice(2).padStart(64,'0'),'0x'+recipient]};
const receipt={...common,from,to,type:tx.type,transactionHash:id,status:'0x1',gasUsed:'0x84d0',effectiveGasPrice:tx.gasPrice,logs:[log]};
const base={tx,receipt,chainId:'0x61',block:{number:tx.blockNumber,hash:blockHash,transactions:[id]},
 runtimeHash:'4bfcb384734c3d4273403d874c8de3110d2ec8954537a6d8098c5a5975ffb793'};
test('exact synthetic pair yields field comparison only',()=>{
 const r=agree(data,[base,structuredClone(base)]);
 assert.equal(r.actualFeeWei,'3400000000000'); assert.equal(r.ownerEvidence,'REVIEW_REQUIRED');
 assert.equal(r.production,'DISABLED'); assert.equal(r.result,'MATCHED_FIELDS_ONLY');
});
test('blank form stays blocked',()=>assert.throws(()=>checkPreview(Object.fromEntries(Object.keys(data).map(k=>[k,null])))));
for (const [name,v] of Object.entries({estimatedGas:34591,previewLimit:'38050',previewPriceWei:'1e8',walletLimit:'38052',walletPriceWei:'1',previewEstimatedFeeWei:'1',previewMaximumFeeWei:'1',publicTransactionHash:null,extra:'1'})) {
 test('reject invalid '+name,()=>assert.throws(()=>checkPreview({...data,[name]:v})));
}
for (const [name,change] of Object.entries({
 wrongNetwork:x=>x.chainId='0x38',wrongTransactionNetwork:x=>x.tx.chainId='0x1',early:x=>x.tx.blockNumber='0x8ea26f8',
 oldNonce:x=>x.tx.nonce='0x1',receiptMissing:x=>x.receipt=null,reverted:x=>x.receipt.status='0x0',
 reorg:x=>x.block.hash=id,wrongInclusion:x=>x.block.transactions=[],wrongRuntime:x=>x.runtimeHash='',
 wrongSender:x=>x.tx.from=to,wrongToken:x=>x.tx.to=from,nativeValue:x=>x.tx.value='0x1',amount:x=>x.tx.input=x.tx.input.slice(0,-1)+'2',
 repriced:x=>x.tx.gasPrice='0x1',newFeeType:x=>x.tx.type='0x2',changedLimit:x=>x.tx.gas='0x1',
 effectivePrice:x=>x.receipt.effectiveGasPrice='0x1',overLimit:x=>x.receipt.gasUsed='0xffff',
 changedReceipt:x=>x.receipt.transactionHash=blockHash,duplicateLog:x=>x.receipt.logs.push(log),
 removed:x=>x.receipt.logs[0].removed=true,recipient:x=>x.receipt.logs[0].topics[2]=id,
 disagreement:x=>x.receipt.gasUsed='0x84d1'
})) test('block '+name,()=>{const other=structuredClone(base);change(other);assert.throws(()=>agree(data,[base,other]));});
test('second endpoint required',()=>assert.throws(()=>agree(data,[base])));

import {publicComparison} from './receipt.mjs';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const read = name => JSON.parse(readFileSync(new URL('evidence/'+name+'.json',import.meta.url),'utf8'));
const snapshots=read('snapshots'), preview=read('preview');
const hex=n=>'0x'+BigInt(n).toString(16);
function dynamic(baseFee=0,tip=100000000) {
  const s=structuredClone(base);
  s.block.baseFeePerGas=hex(baseFee);
  s.tx.type=s.receipt.type='0x2';
  s.tx.maxFeePerGas=s.tx.gasPrice;
  s.tx.maxPriorityFeePerGas=hex(tip);
  return s;
}
function checked(x) {
  return agree(data,[x,structuredClone(x)]);
}
for (const [name,b,p] of [['zero base',0,100000000],['tip equals remainder',40000000,60000000],
  ['tip limited by cap',40000000,70000000],['zero tip',100000000,0]]) {
  test('type 2 '+name,()=>{
    const got=checked(dynamic(b,p));
    assert.equal(got.transactionType,'0x2');
    assert.equal(got.maxFeePerGasWei,'100000000');
    assert.equal(got.maxPriorityFeePerGasWei,String(p));
    assert.equal(got.effectiveGasPriceWei,'100000000');
    assert.equal(got.baseFeeWei,String(b));
    assert.equal(got.ownerEvidence,'REVIEW_REQUIRED');
  });
}
test('derived mined gasPrice is optional for type 2',()=>{
 const x=dynamic(); delete x.tx.gasPrice; assert.equal(checked(x).actualFeeWei,'3400000000000');
});
for (const [label,mutate] of Object.entries({
  'missing priority':x=>delete x.tx.maxPriorityFeePerGas,
  'missing cap':x=>delete x.tx.maxFeePerGas,
  'missing base':x=>delete x.block.baseFeePerGas,
  'noncanonical base':x=>x.block.baseFeePerGas='0x00',
  'negative priority':x=>x.tx.maxPriorityFeePerGas='-1',
  'numeric cap':x=>x.tx.maxFeePerGas=100000000,
  'large base':x=>x.block.baseFeePerGas='0x1'+'0'.repeat(64),
  'priority over cap':x=>x.tx.maxPriorityFeePerGas=hex(100000001),
  'base over cap':x=>x.block.baseFeePerGas=hex(100000001),
  'higher cap at same effective price':x=>x.tx.maxFeePerGas=hex(100000001),
  'effective price inconsistent with caps':x=>x.tx.maxPriorityFeePerGas=hex(99999999),
  'reported gas price differs':x=>x.tx.gasPrice='0x1',
  'receipt price missing':x=>delete x.receipt.effectiveGasPrice,
  'receipt type conflict':x=>x.receipt.type='0x0',
  'unsupported type':x=>x.receipt.type=x.tx.type='0x3',
  'earlier receipt':x=>x.tx.nonce='0x1',
  'missing transaction array':x=>x.block.transactions=id,
  'lower effective price triggers review':x=>x.tx.maxPriorityFeePerGas=x.tx.gasPrice=x.receipt.effectiveGasPrice=hex(90000000)
})) test('type 2 refuses '+label,()=>{const x=dynamic();mutate(x);assert.throws(()=>checked(x))});
test('legacy with mixed pricing refused',()=>{const x=structuredClone(base);x.tx.maxFeePerGas=x.tx.gasPrice;assert.throws(()=>checked(x))});
test('sources must agree on type even at identical prices',()=>assert.throws(()=>agree(data,[dynamic(),base]),/disagree/));
test('sources must agree on base even at identical prices',()=>assert.throws(()=>agree(data,[dynamic(),dynamic(1)]),/disagree/));
test('sources must agree on priority even at identical prices',()=>assert.throws(()=>agree(data,[dynamic(1),dynamic(1,99999999)]),/disagree/));
test('actual owner receipt never provides wallet evidence',()=>{
 const v=publicComparison(preview,snapshots);
 assert.equal(v.result,'PUBLIC_FIELDS_ONLY'); assert.equal(v.walletObservation,'MISSING');
 assert.equal(v.receiptBlockRuntime,'UNAVAILABLE'); assert.equal(v.warningReview,'OPEN');
 assert.equal(v.gasUsed,'34232'); assert.equal(v.actualFeeWei,'3423200000000');
 assert.equal(v.maximumFeeWei,'3805100000000'); assert.equal(v.blockNumber,'149827517');
 assert.equal(v.transactionType,'0x2'); assert.equal(v.production,'DISABLED');
 assert.throws(()=>agree(preview,snapshots),/walletLimit/);
});
test('strict mode still requires historical code independently of claimed fields',()=>{
 const synthetic=dynamic();synthetic.runtimeHash=null;synthetic.runtimeError='missing trie node';
 assert.throws(()=>checked(synthetic),/historical/);
});
test('duplicate endpoint',()=>assert.throws(()=>publicComparison(preview,[snapshots[0],snapshots[0]])));
test('partial manual observations blocked',()=>assert.throws(()=>publicComparison({...preview,walletPriceWei:'1'},snapshots)));
test('changed supplied wallet observation cannot be ignored',()=>assert.throws(()=>publicComparison({...preview,walletPriceWei:'1',walletLimit:'38051'},snapshots)));
for (const [name,change] of Object.entries({
 'unknown RPC error':x=>x.runtimeError='unrelated error',
 'contradictory code':x=>x.runtimeHash=base.runtimeHash,
 'token change':x=>x.tx.to=x.tx.from,
 'different recipient':x=>x.receipt.logs[0].topics[2]=id,
 'inclusion mismatch':x=>x.block.transactions[2]=id,
 'unsupported transaction':x=>x.tx.type=x.receipt.type='0x1',
 'missing cap':x=>delete x.tx.maxFeePerGas
})) test('public comparison blocks '+name,()=>{
 const pair=structuredClone(snapshots);change(pair[0]);assert.throws(()=>publicComparison(preview,pair));
});
test('offline replay returns partial evidence exit 2',()=>{
 const r=spawnSync(process.execPath,[fileURLToPath(new URL('receipt.mjs',import.meta.url)),'--replay'],{encoding:'utf8'});
 assert.equal(r.status,2);assert.equal(JSON.parse(r.stdout).result,'PUBLIC_FIELDS_ONLY');
});

test('strict comparison requires two different configured endpoints', () => {
  const record = {...base, endpoint:snapshots[0].endpoint};
  assert.throws(() => comparePair(data, [record, structuredClone(record)]), /Distinct configured/);
});
test('strict comparison rejects an unrecognized endpoint', () => {
  assert.throws(() => comparePair(data, [{...base, endpoint:snapshots[0].endpoint},
    {...base, endpoint:'https://example.invalid'}]), /Distinct configured/);
});
