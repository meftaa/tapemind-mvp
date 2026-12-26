import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {checkAssets} from '../scripts/check-assets.mjs';

test('release blocks secrets, private files and encoded build variables without logging matches',t=>{
  const folder=mkdtempSync(join(tmpdir(),'asset-test-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const secret='fixture-only@value/with spaces';
  const check=()=>checkAssets(folder,{GOOGLE_CLIENT_SECRET:secret});
  const put=s=>writeFileSync(join(folder,'app.js'),s);
  put('fetch("/api/account/reviews")');
  check();
  for(const value of [secret,encodeURIComponent(secret),'TM_DATA_KEY','postgresql://role:placeholder@db.invalid','sk-'+'x'.repeat(35)]){
    put(value);
    assert.throws(check,err=>err.message.includes('credential')&&!err.message.includes(value));
  }
  put('OK');
  writeFileSync(join(folder,'.env.local'),'');
  assert.throws(check,/unexpected file/);
});
