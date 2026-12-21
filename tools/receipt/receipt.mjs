// MEFTA | W14 public receipt comparison. Chain 97 only. Never connects to a wallet.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const endpoints = ['https://data-seed-prebsc-1-s1.bnbchain.org:8545', 'https://bsc-testnet-dataseed.bnbchain.org'];
const token = '0x6a39ebbd7f8fca3e8f47617437260a5a3ccdaeef';
const sender = '0x9fd2044f102a433492b7a020de60d52bedbbe8b4';
const recipient = '0x1452cb27fae929923fd8a2ed3496d15ab57b6b7e';
const runtime = '4bfcb384734c3d4273403d874c8de3110d2ec8954537a6d8098c5a5975ffb793';
const event = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const word = address => address.slice(2).padStart(64, '0');
const unit = '1'.padStart(64, '0');
const hash = v => typeof v === 'string' && /^0x[0-9a-f]{64}$/.test(v);
const fields = ['estimatedGas','previewLimit','previewPriceWei','previewEstimatedFeeWei',
  'previewMaximumFeeWei','walletLimit','walletPriceWei'];
function requireThat(ok, msg) { if (!ok) throw Error(msg); }
function quantity(v) {
  requireThat(typeof v === 'string' && /^0x(0|[1-9a-f][0-9a-f]{0,63})$/.test(v), 'Missing or malformed RPC quantity');
  return BigInt(v);
}
function preview(data, publicOnly) {
  requireThat(data && hash(data.publicTransactionHash), 'Need a public transaction hash, lowercase with 0x prefix');
  requireThat(Object.keys(data).length === fields.length + 1, 'Use only the supplied fields');
  const [gas, limit, price, estimate, ceiling, walletLimit, walletPrice] = fields.map(field => {
    const v = data[field];
    if (publicOnly && field.startsWith('wallet') && v === null) return null;
    requireThat(typeof v === 'string' && /^[1-9][0-9]{0,77}$/.test(v) && BigInt(v) < 2n**256n, 'Missing or invalid positive decimal string for ' + field);
    return BigInt(v);
  });
  requireThat(limit === (gas*110n+99n)/100n, 'Preview gas limit differs');
  requireThat(estimate === gas*price && ceiling === limit*price, 'Preview fee arithmetic differs');
  requireThat((walletPrice === null) === (walletLimit === null), 'Incomplete wallet observations');
  requireThat(walletLimit === null || (limit === walletLimit && price === walletPrice), 'Unedited wallet suggestion and preview differ');
  return { limit, price, ceiling };
}

export function checkPreview(data) { return preview(data, false); }

// TapeMind quotes a single price. For type 2 this comparison requires the
// exact same worst-case price and, separately, an exact effective price.
// A valid but cheaper type-2 transaction is reported for review, never
// silently counted as matching the original preview.
function checkPrices(tx, receipt, block, price) {
  requireThat(tx.type === receipt.type && ['0x0','0x2'].includes(tx.type), 'Unexpected or inconsistent transaction type');
  const effective = quantity(receipt.effectiveGasPrice);
  let base = null, cap = null, priority = null;
  if (tx.type === '0x0') {
    requireThat(tx.maxFeePerGas == null && tx.maxPriorityFeePerGas == null, 'Legacy transaction has dynamic fee fields');
    requireThat(quantity(tx.gasPrice) === price && effective === price, 'Legacy price differs');
  } else {
    base = quantity(block.baseFeePerGas);
    cap = quantity(tx.maxFeePerGas);
    priority = quantity(tx.maxPriorityFeePerGas);
    requireThat(priority <= cap && base <= cap, 'Invalid fee caps or block base fee');
    const expected = base + (priority < cap - base ? priority : cap - base);
    requireThat(effective === expected, 'Receipt price disagrees with block base fee and transaction caps');
    if (tx.gasPrice !== undefined) requireThat(quantity(tx.gasPrice) === effective, 'RPC mined price differs');
    requireThat(cap === price, 'Maximum price differs from preview');
    requireThat(effective === price, 'Effective price differs from preview. Review the actual price separately');
  }
  return { transactionType:tx.type, baseFeeWei:base?.toString() ?? null, maxFeePerGasWei:cap?.toString() ?? null,
    maxPriorityFeePerGasWei:priority?.toString() ?? null, effectiveGasPriceWei:effective.toString() };
}

function checkRecord(data, {chainId, tx, receipt: r, block, runtimeHash, runtimeError}, publicOnly) {
  const {limit,price,ceiling} = preview(data, publicOnly);
  const id = data.publicTransactionHash;
  requireThat(chainId === '0x61' && tx?.chainId === chainId, 'Wrong or unknown network');
  requireThat(tx.hash === id && r?.transactionHash === id && r.status === '0x1', 'Missing, different or unsuccessful receipt');
  const height = quantity(tx.blockNumber);
  requireThat(height > 149824879n && quantity(tx.nonce) > 1n, 'Earlier transfer cannot count for this retest');
  requireThat(hash(tx.blockHash) && block?.hash === tx.blockHash && r.blockHash === tx.blockHash &&
    r.blockNumber === tx.blockNumber && block.number === tx.blockNumber, 'Block disagreement');
  const index = quantity(tx.transactionIndex);
  requireThat(Array.isArray(block.transactions) && index < BigInt(block.transactions.length) && block.transactions[Number(index)] === id &&
    tx.transactionIndex === r.transactionIndex, 'Transaction inclusion differs');
  const fees = checkPrices(tx, r, block, price);
  const pruned = runtimeHash === null && runtimeError === 'missing trie node';
  requireThat((runtimeHash === runtime && runtimeError == null) || (publicOnly && pruned),
    'Missing or different historical TMTEST runtime');
  requireThat(tx.from === sender && tx.to === token && tx.value === '0x0' && r.from === sender && r.to === token &&
    tx.input === '0xa9059cbb'+word(recipient)+unit, 'Wrong sender, contract, value, method, recipient or amount');
  requireThat(Array.isArray(r.logs) && r.logs.length === 1, 'Expected exactly one transfer log');
  const log = r.logs[0];
  requireThat(log.address === token && log.transactionHash === id && log.blockHash === tx.blockHash &&
    log.blockNumber === tx.blockNumber && log.transactionIndex === tx.transactionIndex && log.removed === false &&
    log.data === '0x'+unit && JSON.stringify(log.topics) === JSON.stringify([event,'0x'+word(sender),'0x'+word(recipient)]),
    'Event mismatch or removed event');
  const used = quantity(r.gasUsed);
  const actual = used*quantity(r.effectiveGasPrice);
  requireThat(quantity(tx.gas) === limit &&
    used > 0n && used <= limit && actual <= ceiling, 'Mined fee or gas differs');
  return { chainId: 97, ...fees, receiptBlockRuntime: pruned ? 'UNAVAILABLE' : 'MATCH',
    transactionHash:id, blockNumber:height.toString(), blockHash:tx.blockHash,
    index:index.toString(), nonce:quantity(tx.nonce).toString(), gasUsed:used.toString(), gasLimit:limit.toString(),
    gasPriceWei:price.toString(), actualFeeWei:actual.toString(), maximumFeeWei:ceiling.toString() };
}

export function compare(data, record) { return checkRecord(data, record, false); }
async function read(endpoint, method, params = []) {
  const response = await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(18000),
    headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});
  requireThat(response.ok, 'Public node HTTP ' + response.status);
  const msg = await response.json();
  if (method === 'eth_getCode' && msg.jsonrpc === '2.0' && msg.id === 1 &&
      msg.error?.code === -32000 && msg.error.message === 'missing trie node' && msg.result == null) return null;
  requireThat(msg.jsonrpc === '2.0' && msg.id === 1 && !msg.error && msg.result != null, method + ' unavailable or not mined');
  return msg.result;
}
export async function observe(id) {
  requireThat(hash(id), 'Invalid public transaction hash');
  return Promise.all(endpoints.map(async endpoint => {
    const chainId = await read(endpoint,'eth_chainId');
    requireThat(chainId === '0x61','Wrong RPC chain');
    const tx = await read(endpoint,'eth_getTransactionByHash',[id]);
    requireThat(tx.hash === id && tx.chainId === chainId,'Transaction or network mismatch');
    requireThat(quantity(tx.blockNumber) > 149824879n && quantity(tx.nonce) > 1n, 'Earlier transfer cannot count for this retest');
    const receipt = await read(endpoint,'eth_getTransactionReceipt',[id]);
    const block = await read(endpoint,'eth_getBlockByNumber',[tx.blockNumber,false]);
    const code = await read(endpoint,'eth_getCode',[token,tx.blockNumber]);
    if (code === null) return {endpoint, chainId, tx, receipt, block, runtimeHash:null, runtimeError:'missing trie node'};
    requireThat(typeof code === 'string' && /^0x(?:[0-9a-f]{2})+$/.test(code),'Missing runtime');
    const runtimeHash = createHash('sha256').update(Buffer.from(code.slice(2),'hex')).digest('hex');
    return {endpoint,chainId,tx,receipt,block,runtimeHash};
  }));
}
function pair(data, reads, publicOnly) {
  requireThat(reads.length === 2, 'Both public endpoints required');
  requireThat(endpoints.every(url => reads.filter(x => x.endpoint === url).length === 1),
    'Distinct configured endpoints required');
  const [a,b] = reads.map(item => checkRecord(data,item,publicOnly));
  requireThat(JSON.stringify(a) === JSON.stringify(b),'Public endpoints disagree');
  return {result:publicOnly ? 'PUBLIC_FIELDS_ONLY' : 'MATCHED_FIELDS_ONLY',
    ownerEvidence:'REVIEW_REQUIRED', walletObservation:data.walletLimit === null ? 'MISSING' : 'SUPPLIED_UNVERIFIED',
    warningReview:'OPEN', production:'DISABLED', ...a};
}
export function agree(data, reads) { return pair(data, reads, false); }
export function publicComparison(data, reads) { return pair(data, reads, true); }
async function status() {
  const heights = await Promise.all(endpoints.map(async e => {
    requireThat(await read(e,'eth_chainId') === '0x61','Wrong RPC chain');
    return quantity(await read(e,'eth_blockNumber'));
  }));
  const tag = '0x' + (heights[0] < heights[1] ? heights[0] : heights[1]).toString(16);
  const snapshots = await Promise.all(endpoints.map(async e => {
    const header = await read(e,'eth_getBlockByNumber',[tag,false]);
    requireThat(header.number === tag && hash(header.hash) && quantity(tag) >= 149824879n,'Missing or earlier block');
    const code = await read(e,'eth_getCode',[token,tag]);
    requireThat(typeof code === 'string' && /^0x(?:[0-9a-f]{2})+$/.test(code) &&
      createHash('sha256').update(Buffer.from(code.slice(2),'hex')).digest('hex') === runtime,'TMTEST runtime differs');
    const count = quantity(await read(e,'eth_getTransactionCount',[sender,tag]));
    requireThat(count >= 2n,'Mined count inconsistent with the baseline');
    return {block:quantity(tag).toString(),hash:header.hash,timeUTC:new Date(Number(quantity(header.timestamp))*1000).toISOString(),
      minedCount:count.toString(),result:count === 2n ? 'NO_NEW_MINED_DIRECT_TRANSACTION_AT_BLOCK' : 'NEW_ACTIVITY_REQUIRES_PUBLIC_RECEIPT'};
  }));
  requireThat(JSON.stringify(snapshots[0]) === JSON.stringify(snapshots[1]),'Public endpoints disagree');
  return {...snapshots[0],chainId:97,endpoints,checkedUTC:new Date().toISOString(),production:'DISABLED'};
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    const mode = args[0] ?? '--strict';
    requireThat(args.length <= 1 && ['--strict','--status','--replay','--public'].includes(mode),
      'Use --replay, --public, --status or --strict');
    const json = path => JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
    if (mode === '--status') {
      console.log(JSON.stringify(await status(),null,2));
    } else {
      const replay = mode === '--replay';
      const strict = mode === '--strict';
      const data = json(replay ? 'evidence/preview.json' : 'observed.json');
      preview(data,!strict);
      const reads = replay ? json('evidence/snapshots.json') : await observe(data.publicTransactionHash);
      const result = pair(data, reads, !strict);
      console.log(JSON.stringify({...result, mode, endpoints, ...(replay ?
        {capturedUTC:reads.map(x => x.capturedUTC)} : {checkedUTC:new Date().toISOString()})},null,2));
      if (!strict) process.exitCode = 2; // incomplete by design, never a full verification
    }
  } catch (error) {
    console.log(JSON.stringify({result:'BLOCKED',reason:error.code === 'ENOENT' ? 'Missing input file. See tools/receipt/README.md' :
      error instanceof SyntaxError ? 'Invalid JSON' : error.message, production:'DISABLED'}));
    process.exitCode = 3;
  }
}
