// Private pipe for a throwaway Chromium test wallet. No RPC or real browser wallet.
import {createInterface} from 'node:readline';
import {generatePrivateKey,privateKeyToAccount} from 'viem/accounts';
import {hexToString} from 'viem';
const account=privateKeyToAccount(generatePrivateKey());
console.log(account.address);
for await(const line of createInterface({input:process.stdin})){
  const message=hexToString(line);
  const [domain,address,,statement,,uri]=message.split('\n');
  const origin=new URL(process.argv[2]);
  if(domain!==origin.host+' wants you to sign in with your Ethereum account:'||
    address!==account.address||uri!=='URI: '+origin.origin||
    !['Sign in to TapeMind. No transactions or payments.',
      'Link this wallet to my TapeMind account. No transactions or payments.'].includes(statement))
    throw Error('Unexpected request');
  console.log(await account.signMessage({message}));
}
