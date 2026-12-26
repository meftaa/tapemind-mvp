// Operator-only. See docs/ACCOUNTS.md before applying any changes.
import {database,checkReady} from '../netlify/lib/storage.mjs';
import {getStore} from '@netlify/blobs';
import {pathToFileURL} from 'node:url';
import {migrateProfile,releaseUsernameOnDeletion} from '../netlify/lib/username.mjs';

const valid = id => /^[a-f0-9]{64}$/.test(id);
const read = (store,key) => store.get(key,{type:'json'});

export async function migrateProfiles(store,apply=false) {
  const {blobs}=await store.list({prefix:'profile/'});
  let legacy=0;
  for(const {key} of blobs){
    const id=key.slice('profile/'.length);
    if(!valid(id))throw Error('Unexpected profile key');
    const data=await read(store,key);
    if(data && Object.keys(data).some(k=>!['username','token','pending','nextChangeAt'].includes(k))){
      legacy++;
      if(apply)await migrateProfile(store,id);
    }
  }
  return {scanned:blobs.length,legacy,apply};
}

// Blobs has no multi-key transaction. Stop traffic and drain requests first.
// Keep the primary identity until last so interrupted operations can be retried.
export async function eraseAccount(auth,accounts,id,apply=false){
  const root='identity/'+id;
  if(!valid(id)||(await read(auth,root))?.id!==id)throw Error('Expected an existing primary account ID');
  const keys=[];
  for(const [prefix,match] of [
    ['session/',row=>row.user?.id===id],
    ['flow/',row=>row.link?.id===id],
    ['identity/',row=>row.owner===id]
  ]){
    for(const {key} of (await auth.list({prefix})).blobs){
      const row=await read(auth,key);
      if(row && match(row))keys.push(key);
    }
  }
  if(apply){
    for(const key of keys)await auth.delete(key);
    await releaseUsernameOnDeletion(accounts,id);
    for(const prefix of ['workspace/','profile/','reviews/'])await accounts.delete(prefix+id);
    await auth.delete(root);
  }
  return {relatedAuthRecords:keys.length,apply};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);
  const apply=args.at(-1)==='--apply';
  if(apply)args.pop();
  const {NETLIFY_SITE_ID:siteID,NETLIFY_AUTH_TOKEN:token}=process.env;
  const mode=process.env.TM_STORAGE;
  if(!siteID||!['netlify','supabase'].includes(mode))throw Error('Specify site and active storage explicitly');
  if(mode==='netlify'&&!token)throw Error('Missing operator token');
  const db=mode==='supabase'?database(process.env):null;
  try {
    if(db)await checkReady(db.open,siteID);
    const open=db?.open??(name=>getStore({name,siteID,token,consistency:'strong'}));
    const accounts=open('tm-account-v1');
    if(args.length===1 && args[0]==='migrate')console.log(await migrateProfiles(accounts,apply));
    else if(args.length===2 && args[0]==='delete')console.log(await eraseAccount(open('tm-auth-v1'),accounts,args[1],apply));
    else throw Error('Expected migrate or delete <primary-id>, optionally followed by --apply');
  } catch {
    console.error('Account maintenance failed. Verify configuration and target before retrying.');
    process.exitCode=1;
  } finally {await db?.close()}
}
