"""Read-only TMTEST metadata, chain 97. Python 3 and curl. No wallet."""
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from hashlib import sha256
import json, subprocess
def utc(): return datetime.now(timezone.utc).isoformat(timespec='seconds')
begin=utc()
urls=['https://data-seed-prebsc-1-s1.bnbchain.org:8545','https://bsc-testnet-dataseed.bnbchain.org']
address='0x6a39ebbd7f8fca3e8f47617437260a5a3ccdaeef'
deployment='0xceeb906437838e98609bb38be93391ea9c4b2462d10217854a179e040b4eae1e'
selectors={'name()':'0x06fdde03','symbol()':'0x95d89b41','decimals()':'0x313ce567','totalSupply()':'0x18160ddd'}
def batch(url, reqs):
    items=[dict(jsonrpc='2.0',method=m,params=p,id=i+1) for i,(m,p) in enumerate(reqs)]
    results=json.loads(subprocess.check_output(['curl','-fsS','--max-time','20',url,'-H','Content-Type: application/json','--data',json.dumps(items)]))
    assert len(items)==len(results)
    out=sorted(results,key=lambda r:r['id'])
    assert all(r['id']==i+1 and r['jsonrpc']=='2.0' and r.get('result') is not None and not 'error' in r for i,r in enumerate(out)), str([r.get('error') for r in out])
    return [r['result'] for r in out]
def head(url):
    chain,height=batch(url,[('eth_chainId',[]),('eth_blockNumber',[])])
    assert chain=='0x61'
    return int(height,16)
def unpack(v):
    b=bytes.fromhex(v[2:])
    size=int.from_bytes(b[32:64],'big')
    assert int.from_bytes(b[:32],'big')==32 and size==len(b[64:64+size]) and len(b)==64+((size+31)//32)*32 and not any(b[64+size:])
    return b[64:64+size].decode('utf-8')
def read(url):
    calls=[('eth_call',[{'to':address,'data':s},tag]) for s in selectors.values()]
    h,code,receipt,*values=batch(url,[('eth_getBlockByNumber',[tag,False]),('eth_getCode',[address,tag]),('eth_getTransactionReceipt',[deployment])]+calls)
    assert h['number']==tag and receipt['transactionHash']==deployment and receipt['contractAddress']==address and receipt['status']=='0x1' and int(receipt['blockNumber'],16)==149549283
    binary=bytes.fromhex(code[2:])
    ds=[unpack(v) if i<2 else int(v,16) for i,v in enumerate(values)]
    assert ds==['TapeMind Test Token - NOT BEM','TMTEST',8,100000000000000]
    assert sha256(binary).hexdigest()=='4bfcb384734c3d4273403d874c8de3110d2ec8954537a6d8098c5a5975ffb793'
    return dict(blockHash=h['hash'],blockTimeUTC=datetime.fromtimestamp(int(h['timestamp'],16),timezone.utc).isoformat(),deployment={k:receipt[k] for k in ['blockNumber','blockHash','transactionHash','contractAddress','status']},runtimeBytes=len(binary),runtimeSHA256=sha256(binary).hexdigest(),calls=[dict(method=k,selector=selectors[k],result=v,decoded=d) for k,v,d in zip(selectors,values,ds)])
with ThreadPoolExecutor(2) as pool:
    tag=hex(min(pool.map(head,urls)))
    x,y=pool.map(read,urls)
    assert x==y
record=dict(startUTC=begin,endUTC=utc(),chain=97,contract=address,blockNumber=int(tag,16),tag=tag,matchingEndpoints=urls,**x)
Path('metadata.json').write_text(json.dumps(record,indent=2)+'\n')
print(record['blockNumber'], x['blockHash'],[item['decoded'] for item in x['calls']])
