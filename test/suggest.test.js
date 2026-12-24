import {directAnswer,relatedGuide,clarification} from '../src/web/local-answers.js';
import {circuitFact} from '../src/web/circuit-facts.js';
import {replyLanguage,reviewAnswer} from '../src/web/circuit-context.js';
import {solveCircuit} from '../src/web/circuit-solver.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {checkedRoute,generateCircuit,studioMode} from '../src/web/suggest.js';
import {studioHelp} from '../src/web/studio-help.js';
import {readApp} from '../src/web/apps.js';
test('accepted AI operations round trip and match every reference row',()=>{
  for(const op of ['AND','OR','XOR','NAND','NOR','XNOR']){
    for(let n=2;n<=8;n++){
      const item=readApp(checkedRoute(op+' '+n,n+'-input '+op));
      assert.equal(item.target,op);
      assert.equal(item.design.inputs,n);
    }
  }
  for(let n=0;n<=15;n++)assert.equal(readApp(checkedRoute('LIMIT '+n,'Limit '+n)).sample,16*n+8);
  assert.equal(readApp(checkedRoute('NOT 1','NOT')).target,'NOT');
  assert.equal(readApp(checkedRoute('MAJ 3','多数表决')).target,'MAJ');
});
test('invalid or conflicting proposals cannot open an app',()=>{
  for(const spec of ['OR 2','XOR 8','XOR 9','LIMIT 50','XOR 2; alert(1)',null])
    assert.throws(()=>checkedRoute(spec,'XOR গেট'));
  assert.throws(()=>checkedRoute('LIMIT 11','上限 10'));
});

test('Studio distinguishes help from example chips in all three languages',async()=>{
  for(const q of ['Why does my NAND circuit glitch?','如何在构建器中设计计数器？','ফ্লিপ ফ্লপ কী','How do I save a copy in TapeMind?'])
    assert.equal(studioMode(q),'answer');
  assert.equal(studioMode('RC filter cutoff'),'auto');
  assert.equal(studioMode('both switches on'),'auto');
  assert.equal(studioMode('生成异或门'),'build');
  for(const prompt of ['what is logic rule','What is a logical rule?', 'Define Boolean rules']){
    assert.match(directAnswer(prompt,'en'),/AND.*both inputs are 1/);
  }
  assert.match(directAnswer('什么是逻辑规则？','zh'),/与门/);
  assert.match(directAnswer('Explain a logic rule in Chinese','zh'),/与门/);
  assert.match(directAnswer('什么是 TapeMind？','zh'),/电路/);
  assert.match(directAnswer('What is TapeMind?','en'),/circuit/i);
  for(const prompt of ['XOR gate','4-input AND','Limit 10','生成与非门']){
    assert.equal(directAnswer(prompt,'en'),null);
  }
  assert.match(relatedGuide('Why is my MOSFET overheating?','en'),/MOSFET/);
  assert.match(relatedGuide('我的 MOSFET 为什么会过热？','zh'),/栅|散热|电流/);
  assert.match(clarification('求值','zh'),/单位/);
  assert.match(clarification('my custom device','en'),/inputs/);
  assert.match(solveCircuit('Charge on a 10 µF capacitor at 3 V?'),/30 µC/);
  assert.match(solveCircuit('2微法电容在10伏时储存多少能量？','zh'),/100 µJ/);
  assert.match(solveCircuit('Total power at 8 V with 2 Ω and 6 Ω in series?'),/8 W/);
  assert.equal(solveCircuit('Power in each resistor at 8 V with 2 Ω and 6 Ω in series?'),null);
  assert.match(directAnswer('How many rows are in a 6-input truth table?', 'en'),/64 rows/);
  assert.match(directAnswer('什么是格雷码？','zh'),/一位/);
  assert.match(directAnswer('Why is my op-amp clipping?', 'en'),/output swing/);
  assert.match(directAnswer('如何在构建器里退出全屏？','zh'),/Esc/);
  assert.equal(replyLanguage('请用英文解释电容'),'en');
  assert.equal(replyLanguage('Explain voltage in Chinese'),'zh');
  assert.match(circuitFact('为什么电阻可以限制电流？用一句话回答。','zh'),/I=V\/R.*电压一定/);
  assert.match(circuitFact('What does a capacitor store? Answer in one sentence.'),/electric field.*CV²/);
  assert.match(circuitFact('什么是直流电？','zh'),/方向不变/);
  assert.equal(circuitFact('Why does my capacitor overheat?'),null);
  assert.equal(circuitFact('电阻为什么会烧坏？','zh'),null);
  assert.match(solveCircuit('分压器输入12伏，R1=2千欧，R2=1千欧，输出电压是多少？','zh'),/4 V/);
  assert.match(solveCircuit('How do I calculate the equivalent resistance of 300 Ω and 600 Ω in parallel?'),/200 Ω/);
  assert.match(reviewAnswer('What does a step-down transformer do?', 'en',
    'It has fewer secondary turns compared to a step-up transformer.'), /fewer turns than its primary/);
  assert.match(reviewAnswer('什么是直流电？','zh','直流电无方向性。'),/隐藏/);
  assert.match(reviewAnswer('Why do propagation delays cause glitches?','en','Noise causes errors.'),/withheld/);
  assert.match(reviewAnswer('电阻','zh','功率是电流与电阻的乘积。'),/隐藏/);
  assert.equal(reviewAnswer('电阻','zh','P=I²R'),'P=I²R');
  assert.equal(reviewAnswer('简述移位寄存器','zh','移位寄存器按时钟信号逐位传输数据。它通常是模拟信号源。'),'移位寄存器按时钟信号逐位传输数据。');
  assert.match(solveCircuit('如何用与非门实现非门？','zh'),/两个输入端.*同一个/);
  assert.match(solveCircuit('How can I make XOR using NAND?'),/4 NAND gates[\s\S]*4\/4/);
  assert.match(solveCircuit('What current flows through 1 kΩ at 12 V?'),/12 mA/);
  assert.match(solveCircuit('10 kΩ 和 100 nF 的 RC 滤波器截止频率？','zh'),/159.155 Hz/);
  assert.equal(solveCircuit('Why does an RC network delay signals?'),null);
  assert.equal(solveCircuit('At 5 V, is a 1 kΩ resistor safe for a red LED?'),null);
  assert.match(studioHelp('Describe a circuit'),/both switches/);
  assert.match(studioHelp('What is TapeMind?'),/digital circuits/);
  assert.match(studioHelp('How do I save my project?'),/draft/);
  assert.match(studioHelp('What is an XOR gate?'),/01 → 1.*11 → 0/);
  assert.match(studioHelp('什么是电路？','zh'),/电信号/);
  assert.match(studioHelp('সার্কিট কী','bn'),/সংকেত/);
  assert.equal(studioHelp('How does a shift register work?'),'');
  assert.equal(studioHelp('Build NAND'),null);
  for(const [spec,...examples] of [['XOR 2','XOR gate','异或门','XOR গেট'],['AND 4','4-input AND','4 输入与门','৪ ইনপুট AND'],['LIMIT 10','Limit 10','上限 10','সীমা ১০']]){
    for(const prompt of examples){
      assert.equal(studioHelp(prompt),null);
      const r=await generateCircuit(prompt,undefined,new AbortController().signal,false,()=>assert.fail());
      assert.equal(r.route,checkedRoute(spec,prompt));
    }
  }
});
test('automatic selection preserves rejections and falls back only on availability errors',async()=>{
  const controller=new AbortController(),calls=[];
  let reason='capacity';
  const ask=async(prompt,p)=>{
    calls.push(p);
    if(reason)throw Error(reason);
    return {route:checkedRoute('AND 2',prompt),spec:'AND 2'};
  };
  const run=p=>generateCircuit(p,undefined,controller.signal,true,ask);
  assert.equal((await run('XOR gate')).route,checkedRoute('XOR 2','XOR gate'));
  await assert.rejects(run('Why does a circuit heat up?'),{message:'capacity'});
  reason=null;
  assert.equal((await run('both switches on')).spec,'AND 2');
  assert.deepEqual(calls,['qwen','qwen']);
  for(reason of ['conflict','invalid','request','limit'])await assert.rejects(run('both switches on'),{message:reason});
  reason='unavailable';
  controller.abort();
  await assert.rejects(run('XOR gate'));
  assert.equal(calls.filter(x=>x!=='qwen').length,0);
  const original=globalThis.LanguageModel;
  let destroyed=false;
  try{
    globalThis.LanguageModel={availability:async()=>'available',create:async()=>({
      prompt:async q=>'Local '+q,destroy(){destroyed=true}
    })};
    const q='Explain propagation delay in a ripple counter';
    const signal=new AbortController().signal;
    const result=await generateCircuit(q,undefined,signal,true,async()=>{throw Error('limit')});
    assert.equal(result.answer,'Local '+q);
    assert.ok(destroyed);
    destroyed=false;
    await assert.rejects(generateCircuit(q,undefined,signal,true,async()=>{throw Error('limit')},'en','answer',false),{message:'limit'});
    assert.equal(destroyed,false);
    await assert.rejects(generateCircuit(q,undefined,signal,true,async()=>{throw Error('request')}),{message:'request'});
  }finally{
    if(original)globalThis.LanguageModel=original;
    else delete globalThis.LanguageModel;
  }
});
