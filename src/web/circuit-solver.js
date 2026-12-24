// Deterministic explanations only. No network, user code or changes to the workspace.
import {reference} from './passport-core.js';
import {assess} from './builder.js';

function synthesis(q,t){
  if(!/\bnands?\b|与非门/i.test(q)||!/using|with|from|only|implement|synthesi[sz]e|make|build|construct|design|realize|convert|how many|用|实现|搭建|দিয়ে|ব্যবহার|বানাব|তৈরি/i.test(q))return null;
  const text=q.replace(/与非门/g,' NAND ').replace(/同或门?|异或门?|或非门?|与门|或门|非门/g,
    m=>' '+({同或:'XNOR',异或:'XOR',或非:'NOR',与:'AND',或:'OR',非:'NOT'})[m.replace('门','')]+' ');
  const names=[...text.matchAll(/\b(xnor|xor|nor|inverter|majority|AND|OR|NOT)\b/gi)]
    .filter(m=>!/^(and|or|not)$/.test(m[0])||/^\s+(?:(?:logic )?gate|using|from|with|গেট)/i.test(text.slice(m.index+m[0].length)));
  if(names.length!==1||/\bnands?\s+(?:using|from|with)\b/i.test(text))return null;
  const op=names[0][0].toUpperCase();
  const target=op==='INVERTER'?'NOT':op==='MAJORITY'?'MAJ':op;
  const width=text.match(/(\d+)[ -]*(?:inputs?|输入|ইনপুট)/i);
  const n=width?Number(width[1]):target==='NOT'?1:target==='MAJ'?3:2;
  if(n>8||n<1||(target==='NOT'?n!==1:target==='MAJ'?n!==3:n<2))return null;
  const design=reference(n,target),result=assess(design,target);
  if(result.mismatches.length)return null;
  const pin=i=>i<n+2?String.fromCharCode(63+i):'G'+(i-n-1);
  const lines=design.gates.map(([a,b],i)=>`G${i+1} = NAND(${pin(a)}, ${pin(b)})`);
  const count=lines.length;
  if(target==='NOT')lines.unshift(t('Connect both NAND inputs to A. The output is the inverse of A.',
    '把与非门的两个输入端连接到同一个信号 A，输出就是 A 的反相。',
    'NAND-এর দুটি ইনপুটেই A দিন। আউটপুট হবে A-এর বিপরীত।'));
  return [t(`${op} using ${count} NAND ${count===1?'gate':'gates'}`,`用 ${count} 个与非门实现 ${op}`,`${count}টি NAND গেট দিয়ে ${op}`),
    ...lines,`OUT = G${count} · ${result.matched}/${result.total} ${t('rows verified','行验证通过','সারি যাচাই হয়েছে')}`].join('\n');
}

const scale={p:1e-12,n:1e-9,u:1e-6,μ:1e-6,m:1e-3,k:1e3,K:1e3,M:1e6};
const format=x=>String(Number(x.toPrecision(6)));
function display(x,unit){
  const power=x===0?0:Math.max(-4,Math.min(3,Math.floor(Math.log10(Math.abs(x))/3)));
  return format(x/10**(3*power))+' '+['p','n','µ','m','','k','M','G'][power+4]+unit;
}

// The divider is unloaded. Preserve R1/R2 labels even if the question
// lists R2 first. With no labels, state the assumed orientation explicitly.
function network(parts,volts,divider,parallel,t){
  if(parts.length<2||parts.length>12||parts.some(p=>!(p.value>0)))return null;
  const labels=parts.map(p=>p.label).filter(Boolean);
  if(new Set(labels).size!==labels.length)return null;
  const numbers=parts.map(p=>p.value);
  if(divider){
    if(parts.length!==2||volts===undefined||labels.some(n=>n!=='1'&&n!=='2'))return null;
    if(parts[0].label==='2'||parts[1].label==='1')numbers.reverse();
    const [top,bottom]=numbers;
    const total=top+bottom,output=volts*(bottom/total);
    if(!Number.isFinite(total)||!Number.isFinite(output))return null;
    return t('Unloaded divider. R1 connects to Vin, R2 to ground.',
      '空载分压器。R1 接输入电压，R2 接地。','লোডবিহীন বিভাজক। R1 ইনপুটে ও R2 গ্রাউন্ডে।')+
      `\nVin = ${display(volts,'V')}, R1 = ${display(top,'Ω')}, R2 = ${display(bottom,'Ω')}`+
      `\nVout = Vin × R2 / (R1 + R2) = ${display(output,'V')}`;
  }
  const sum=numbers.reduce((acc,r)=>acc+(parallel?1/r:r),0);
  const equivalent=parallel?1/sum:sum;
  if(!Number.isFinite(equivalent)||equivalent<=0)return null;
  const formula=parallel?'1 / ('+numbers.map(r=>'1/'+format(r)).join(' + ')+')':numbers.map(format).join(' + ');
  const result=parallel?t('Parallel resistors','并联电阻','সমান্তরাল রোধ'):t('Series resistors','串联电阻','শ্রেণি সংযোগ');
  const answer=result+`\nReq = (${formula}) Ω = ${display(equivalent,'Ω')}`;
  if(volts===undefined)return answer;
  const current=volts/equivalent;
  const watts=volts*current;
  if(!Number.isFinite(current)||!Number.isFinite(watts))return null;
  return answer+`\nI = V / Req = ${display(current,'A')}\nP = V × I = ${display(watts,'W')}`;
}

export function solveCircuit(prompt,lang='en'){
  if(typeof prompt!=='string'||prompt.length>1000)return null;
  const t=(en,zh,bn)=>lang==='zh'?zh:lang==='bn'?bn:en;
  const q=prompt.normalize('NFKC').replace(/[০-৯]/g,c=>String(c.charCodeAt(0)-0x9e6)).replace(/−/g,'-')
    .replace(/\b(?:milli|micro|nano|pico|kilo|mega)(?=amps?|amperes?|volts?|farads?|ohms?)/gi,p=>({milli:'m',micro:'u',nano:'n',pico:'p',kilo:'k',mega:'M'})[p.toLowerCase()])
    .replace(/兆欧姆?/g,'MΩ').replace(/毫欧姆?/g,'mΩ').replace(/毫伏/g,'mV').replace(/微安/g,'μA')
    .replace(/千欧姆?|কিলোওহম|kiloo?hms?/gi,'kΩ').replace(/欧姆?|ওহম/g,'Ω')
    .replace(/伏特?|ভোল্ট/g,'V').replace(/毫安|মিলিঅ্যাম্পিয়ার/g,'mA').replace(/安培|安(?!全)|অ্যাম্পিয়ার/g,'A')
    .replace(/微法拉?|মাইক্রোফ্যারাড/g,'uF').replace(/纳法拉?|ন্যানোফ্যারাড/g,'nF');
  if(/\bnands?\b|与非门/i.test(q))return synthesis(q,t);
  if(/\b(?:impedance|inductor|diode|led|ripple|transistor|bandpass|rlc|load|loaded|ac|safe|battery life|tolerance|wattage rating)\b|负载|阻抗|电感|二极管|交流|安全|误差|\d,\d|\d\s*[-–—]\s*\d/i.test(q))return null;
  const parallel=/\bparallel\b|并联|並聯|সমান্তরাল/i.test(q);
  const series=/\bseries\b|串联|串聯|শ্রেণি সংযোগ/i.test(q);
  const divider=/\bdivider\b|\bvout\b|分压|分壓/i.test(q);
  if(parallel&&(series||divider))return null;
  if(divider&&/(?:Vout|output(?: voltage)?|输出(?:电压)?)\s*(?:is|=|:|为|是)?\s*[+-]?\d|\d\s*[mμ]?V\s*(?:output|输出)/i.test(q))return null;
  const values={},parts=[];
  // Consume only explicitly dimensioned terms. A bare number, unknown unit
  // or duplicated source must not be silently dropped from the problem.
  const terms=series||parallel||divider?q.replace(/(\d)\s*([kKM])(?![A-Za-zΩ])/g,'$1$2Ω'):q;
  const rest=terms.replace(/(?:\bR(\d+)\s*(?:=|:|is|为|是)\s*)?([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*([pnuμmkK]?)(Ω|ohms?|volts?|amps?|amperes?|farads?|[VAF])(?![a-z])/gi,
    (_,label,num,prefix,unit)=>{
      const key=/^(Ω|o)/i.test(unit)?'R':unit[0].toUpperCase();
      const value=Number(num)*(prefix?scale[prefix]:1);
      if(!Number.isFinite(value)||(label&&key!=='R'))return '0';
      if(key==='R')parts.push({label,value});
      else if(Object.hasOwn(values,key))return '0';
      else values[key]=value;
      return ' ';
    });
  if(/\d|[±%°]|(?:\bor\b|或者|还是|或是)|\bper\b|\/\s*(?:s|h|ms|Ω|A|V)\b/i.test(rest))return null;
  const {V,A,F}=values;
  if((series||parallel||divider)&&F===undefined){
    if(A!==undefined||/\b(?:branch|each|individual|drop across|upper|lower|top|bottom)\b|支路|各自|每个|分别|压降|上臂|下臂/i.test(q))return null;
    if(/\bpower\b|功率/i.test(q)&&(divider||V===undefined||!/\b(?:total|overall|combined)\b|总功率|总共/i.test(q)))return null;
    return network(parts,V,divider,parallel,t);
  }
  if(parts.length>1||parts.length+Object.keys(values).length!==2||parallel||divider)return null;
  const R=parts[0]?.value;
  if(R<=0)return null;
  if(F!==undefined){
    if(F>0&&V!==undefined&&!series&&/charge|energy|电荷|电量|能量|储能/i.test(q)){
      const charge=F*V,energy=charge*V/2;
      if(!Number.isFinite(charge)||!Number.isFinite(energy))return null;
      return t('Ideal capacitor at the stated voltage','给定电压下的理想电容器','নির্দিষ্ট ভোল্টেজে আদর্শ ধারক')+
        `\nQ = C × V = ${display(charge,'C')}\nE = C × V² / 2 = ${display(energy,'J')}`;
    }
    if(!(F>0&&R>0)||!/\brc\b|filter|cut[ -]?off|time constant|low[ -]?pass|high[ -]?pass|滤波|截止|时间常数|ফিল্টার|কাটঅফ|সময় ধ্রুবক/i.test(q))return null;
    const tau=R*F,fc=1/(2*Math.PI*tau);
    if(!Number.isFinite(fc)||fc<=0)return null;
    return t('Ideal first-order RC filter','理想一阶 RC 滤波器','আদর্শ প্রথম ক্রমের RC ফিল্টার')+
      `\nτ = R × C = ${display(tau,'s')}\n${t('Cutoff','截止频率','কাটঅফ')} f_c = 1/(2πRC) = ${display(fc,'Hz')}`;
  }
  const [expression,value,unit]=A===undefined?['I = V / R',V/R,'A']:V===undefined?['V = I × R',A*R,'V']:['R = V / I',V/A,'Ω'];
  if(!Number.isFinite(value)||(unit==='Ω'&&value<=0))return null;
  const watts=R===undefined?V*A:A===undefined?V*value:A*value;
  if(!Number.isFinite(watts))return null;
  return t('Ohm’s law for one ideal resistor','单个理想电阻的欧姆定律','একটি আদর্শ রোধের জন্য ওহমের সূত্র')+
    `\n${expression} = ${display(value,unit)}\nP = V × I = ${display(watts,'W')}`;
}
