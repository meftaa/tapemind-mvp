// Only browser-safe, deterministic tools. No OS kernel or private API client.
import {compileConstruction} from '../candidate/compiler.js';
import {assertInDomain,referenceAllow,DOMAIN_LIMIT} from '../candidate/policy.js';
import {load,evalComb} from '../core/tap02.js';
import {EXAMPLE_SPECS} from '../core/examples.js';
import {normalizeSpec,specHash} from '../core/spec.js';
import {builtinArenaCandidates,runArena} from '../arena/arena.js';

export async function publicArena(){
  const input=EXAMPLE_SPECS['spend-cap'];
  const {spec}=normalizeSpec(input);
  return runArena(input,await builtinArenaCandidates(await specHash(spec)));
}

export function publicSpendCap(rawAmount,rawCap){
  const parse=s=>/^\d+$/.test(s)?Number(s):NaN;
  const amount=parse(rawAmount),cap=parse(rawCap);
  try{assertInDomain(amount,cap)}
  catch{return {domainGuard:'REJECTED_FAIL_CLOSED',allow:0,problems:[DOMAIN_LIMIT]}}
  const built=compileConstruction('borrow-ripple');
  const packedInput=amount|(cap<<4);
  const nandAllow=Number(evalComb(load(built.bytes,8,1),packedInput));
  const expected=referenceAllow(amount,cap);
  return {domainGuard:'PASSED',amount,cap,packedInput,packedBinary:packedInput.toString(2).padStart(8,'0'),
    gateCount:built.gates.length,nandAllow,referenceAllow:expected,agree:nandAllow===expected};
}
