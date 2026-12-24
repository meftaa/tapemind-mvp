// Loaded only after a user explicitly chooses a QR login.
import {ACCOUNT_REQUEST, SIGN_REQUEST} from './account-wallet.js';

const chain='eip155:1';
const reason={code:6000,message:'Sign-in closed'};
let clientPromise;

// Keep relay pairing keys in memory, never in the guest or cloud workspace.
function volatileStorage(){
  const store=new Map();
  return {
    async getKeys(){return [...store.keys()]},
    async getEntries(){return [...store]},
    async getItem(key){return store.get(key)},
    async setItem(key,value){store.set(key,value)},
    async removeItem(key){store.delete(key)}
  };
}

async function initialize(projectId){
  const {SignClient}=await import('@walletconnect/sign-client');
  return SignClient.init({
    projectId,storage:volatileStorage(),logger:'silent',telemetryEnabled:false,
    metadata:{name:'TapeMind',description:'Account sign-in only',url:location.origin,
      icons:[location.origin+'/src/web/mark.svg']}
  });
}

async function render(canvas,uri){
  const {default:qr}=await import('qrcode');
  await qr.toCanvas(canvas,uri,{width:280,margin:4,errorCorrectionLevel:'M'});
}

export async function connectQR(projectId,canvas,signal){
  if(!globalThis.isSecureContext||!/^[0-9a-f]{32}$/i.test(projectId))throw Error('qr-config');
  signal.throwIfAborted();
  clientPromise??=initialize(projectId).catch(error=>{clientPromise=null;throw error});
  const client=await clientPromise;
  return pair(client,canvas,signal,render);
}

// EIP-1193 adapter. The account client validates the complete SIWE text before
// passing it here. The relay receives one signing request and no other calls.
export async function pair(client,canvas,signal,draw){
  signal.throwIfAborted();
  let pairingTopic,sessionTopic,closed=false,requested=false;
  function hide(){
    canvas.hidden=true;
    canvas.width=0;
  }
  const closeSession=topic=>client.disconnect({topic,reason}).catch(()=>{});
  const closePairing=topic=>client.core.pairing.disconnect({topic}).catch(()=>{});
  async function disconnect(){
    if(closed)return;
    closed=true;
    hide();
    signal.removeEventListener('abort',cancel);
    const pending=[];
    if(sessionTopic)pending.push(closeSession(sessionTopic));
    if(pairingTopic)pending.push(closePairing(pairingTopic));
    // Relay connectivity is not required to complete a verified browser login.
    await Promise.race([Promise.all(pending),new Promise(done=>setTimeout(done,1200))]);
  }
  let reject;
  const cancellation=new Promise((_,fail)=>{reject=fail});
  function cancel(){
    reject(signal.reason);
    void disconnect();
  }
  signal.addEventListener('abort',cancel,{once:true});
  async function open(){
    const {uri,approval}=await client.connect({
      optionalNamespaces:{eip155:{chains:[chain],methods:[SIGN_REQUEST],events:['accountsChanged','chainChanged']}}
    });
    pairingTopic=/^wc:([a-f0-9]{64})@2\?/.exec(uri)?.[1];
    if(!pairingTopic)throw Error('qr-uri');
    // A late wallet response after closing the dialog must never proceed to sign.
    const authorized=approval().then(session=>{
      sessionTopic=session.topic;
      if(closed)void closeSession(sessionTopic);
      return session;
    });
    if(closed){
      void closePairing(pairingTopic);
      authorized.catch(()=>{});
      throw Error('qr-closed');
    }
    const [session]=await Promise.all([authorized,draw(canvas,uri)]);
    hide();
    const ns=session.namespaces[chain]||session.namespaces.eip155;
    const account=ns?.accounts?.find(a=>/^eip155:1:0x[0-9a-f]{40}$/i.test(a));
    if(closed||!account||!ns.methods?.includes(SIGN_REQUEST))throw Error('qr-account');
    const address=account.split(':')[2];
    const provider={
      async request({method,params}){
        if(closed)throw Error('qr-closed');
        if(method===ACCOUNT_REQUEST)return [address];
        if(method==='eth_chainId')return '0x1';
        if(method!==SIGN_REQUEST||requested||params?.length!==2||params[1]!==address||
           !/^0x(?:[0-9a-f]{2}){1,1024}$/i.test(params[0]))throw Error('qr-request');
        requested=true;
        const result=await Promise.race([
          client.request({topic:sessionTopic,chainId:chain,request:{method:SIGN_REQUEST,params}}),
          cancellation
        ]);
        if(closed)throw Error('qr-closed');
        return result;
      }
    };
    return {provider,disconnect};
  }
  try{return await Promise.race([open(),cancellation])}
  catch(error){await disconnect();throw error}
}
