// Build only. Do not print matched bytes, variable values or file contents.
import {readFileSync,readdirSync,lstatSync} from 'node:fs';
import {join} from 'node:path';
const sensitive=/^(?:TM_(?:DATA_KEY|BACKUP_KEY|SUPABASE_URL)|DATABASE_URL|NETLIFY_AUTH_TOKEN|GOOGLE_CLIENT_SECRET|[A-Z0-9_]+_(?:API_KEY|PRIVATE_KEY|CLIENT_SECRET|ACCESS_TOKEN))$/i;
const tokenPattern=/-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|postgres(?:ql)?:\/\/[^\s/]+:[^\s/]+@|(?:sb_secret_|gh[pousr]_|github_pat_|nfp_|sk-(?:proj-|or-v1-)?|gsk_)[a-zA-Z0-9_-]{24,}|AIza[\w-]{35}|GOCSPX-[\w-]{20,}|\b(?:TM_SUPABASE_URL|TM_DATA_KEY|TM_BACKUP_KEY|GOOGLE_CLIENT_SECRET|NETLIFY_AUTH_TOKEN)\b/i;
export function checkAssets(folder,env=process.env){
  const secrets=Object.entries(env).filter(([name,v])=>sensitive.test(name)&&v?.length>=8)
    .flatMap(([,v])=>[v,encodeURIComponent(v),JSON.stringify(v).slice(1,-1)]);
  const forbidden=new Set(secrets);
  for(const file of readdirSync(folder,{recursive:true})){
    const path=join(folder,file),stat=lstatSync(path);
    if(stat.isSymbolicLink()||/(?:^|[\\/])(?:\.git|\.env(?:\..*)?|private\.json)(?:[\\/]|$)|\.(?:key|pem|p12|sql|map|zip|bak)$/i.test(file))
      throw Error('Private or unexpected file in deployment');
    if(stat.isDirectory())continue;
    const data=readFileSync(path);
    if([...forbidden].some(value=>data.includes(value))||tokenPattern.test(data.toString('latin1')))
      throw Error('Potential credential in deployment output. Build stopped.');
  }
}
