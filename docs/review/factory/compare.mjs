// Offline direct contract address checks for these four public BSC records only.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const { keccak256 } = await import(pathToFileURL(resolve('src/core/keccak.js')).href);
const {controls} = JSON.parse(readFileSync(new URL('creation-receipts.json',import.meta.url)));
const creator = '0x571d447f4f24688ec35ccf07f1d6993655f6af15';
const {matchingRecords} = JSON.parse(readFileSync(new URL('originals.json',import.meta.url)));
assert.deepEqual(matchingRecords.map(r => r.nonce), [733,734]);
const leads = matchingRecords.map(r => {
 assert.equal(r.status,1);
 assert.equal(r.chainId,56);
 return {...r,address:r.contractAddress,hash:r.tx};
});
for(const row of [...leads,...controls]){
 assert.equal(row.creator,creator);
 assert.ok(Number.isInteger(row.nonce) && row.nonce >= 256 && row.nonce <= 65535);
 // RLP list of a 20-byte creator and this two-byte nonce.
 const input = 'd894'+creator.slice(2)+'82'+row.nonce.toString(16).padStart(4,'0');
 const result = '0x'+keccak256(Buffer.from(input,'hex')).slice(-40);
 assert.equal(result,row.address);
 console.log(row.nonce,result,row.hash);
}
