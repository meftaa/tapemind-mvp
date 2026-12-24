// Server-only. Supabase is opt-in. Never retry a failed database write against Blobs.
import {getStore} from '@netlify/blobs';
import postgres from 'postgres';
import supabaseCA from './supabase-ca.mjs';
import {createCodec} from './record-codec.mjs';
import {postgresStore} from './postgres-store.mjs';

export const scopes = ['tm-auth-v1','tm-account-v1','tm-exchange-v1'];
export const control = 'tm-migration-v1';

export function databaseOptions(value) {
  // Accept only a dedicated Supavisor transaction-pooler role. Parse explicitly
  // so URL parameters cannot turn off TLS verification or override the user.
  let url;
  try { url=new URL(value); } catch { throw Error('Invalid pooler URL'); }
  if (!['postgres:','postgresql:'].includes(url.protocol) ||
      !/^[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname) ||
      !/^tapemind_app\.[a-z0-9]{20}$/.test(url.username) || !url.password ||
      url.port!=='6543' || url.pathname!=='/postgres' || url.search || url.hash) {
    throw Error('Invalid pooler settings');
  }
  return {
    host:url.hostname, port:6543, username:url.username, password:decodeURIComponent(url.password),
    database:'postgres', ssl:{rejectUnauthorized:true,ca:supabaseCA}, prepare:false, max:1,
    idle_timeout:10, connect_timeout:8, max_lifetime:300, fetch_types:false, onnotice:()=>{}
  };
}

export function database(env) {
  const options=databaseOptions(env.TM_SUPABASE_URL);
  const codec=createCodec(env.TM_DATA_KEY);
  const sql=postgres(options);
  return {
    open:name=>postgresStore(sql,codec,name),
    close:()=>sql.end({timeout:5})
  };
}

export async function checkReady(open,site) {
  const ready=await open(control).get('ready');
  if (!site || ready?.site!==site || ready.version!==1 ||
      !scopes.every(name=>Number.isSafeInteger(ready.counts?.[name]) && ready.counts[name]>=0)) {
    throw Error('Unverified storage');
  }
}

let pool;
export function storage(name,env=process.env,blobs=getStore) {
  if(!scopes.includes(name))throw Error('Unknown store');
  const mode=env.TM_STORAGE??((env.TM_SUPABASE_URL||env.TM_DATA_KEY)?'maintenance':'netlify');
  if(mode==='netlify')return blobs({name,consistency:'strong'});
  if(mode!=='supabase')throw Error('Storage paused');
  pool??=database(env);
  const store=pool.open(name);
  // One readiness check per request-scoped store. A wrong key or empty database
  // must never be mistaken for a new account.
  let checked;
  return Object.fromEntries(Object.entries(store).map(([method,fn])=>[method,async(...args)=>{
    checked??=checkReady(pool.open,env.TM_SITE_ID??env.SITE_ID);
    await checked;
    return fn(...args);
  }]));
}

export function paused(env=process.env) {
  if(env.TM_STORAGE!=='maintenance')return null;
  return Response.json({error:'maintenance'}, {status:503, headers:{
    'Cache-Control':'no-store','Retry-After':'120','X-TapeMind-Storage':'paused'
  }});
}
