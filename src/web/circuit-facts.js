import {circuitNotes} from './circuit-context.js';

// Match complete questions. Component names inside design or troubleshooting
// requests are not enough to choose a canned explanation.
export function circuitFact(question,language='en'){
  if(typeof question!=='string'||!['en','zh'].includes(language))return null;
  const say=(en,zh)=>language==='zh'?zh:en;
  const note=topic=>circuitNotes(topic,language)[0];
  const text=question.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ')
    .replace(/[?!.。]+$/,'')
    .replace(/[?!.。, ]*(?:(?:please )?(?:answer |explain )?in one (?:english )?sentence|(?:请)?用一句话(?:回答|解释|说明)?|简短回答)$/,'')
    .replace(/^(?:please |briefly |in one sentence,? |请|用一句话|简单|简要)+/,'').trim();
  const topic=text.replace(/^(?:请)?用(?:中文|英文|汉语|英语)/,'').replace(/[, ]*(?:in (?:simplified )?(?:chinese|english)|用(?:中文|英文|汉语|英语)回答)$/,'').replace(/^(?:what (?:is|are) |what's |describe |explain |define |tell me about |什么是|介绍一下|解释一下|介绍|解释|简述|说明)/,'')
    .replace(/^(?:an? |the )/,'').replace(/(?:是什么|是指什么|的定义)$/,'').trim();

  if(/^(?:(?:(?:digital|boolean) )?logic(?:al)? rules?|boolean rules?|(?:数字|布尔)?逻辑规则|逻辑法则)(?: in tapemind)?$/.test(topic))
    return say('A logic rule tells a circuit which output to produce for each combination of inputs. For example, a two-input AND gate outputs 1 only when both inputs are 1. Every other combination gives 0.',
      '逻辑规则规定了每种输入组合对应的输出。例如，双输入与门（AND）只有在两个输入都为 1 时才输出 1，其余情况都输出 0。');
  if(/^(?:dc|direct current)(?: \(dc\)| \(direct current\))?$|^直流电?(?:\(dc\))?$/.test(topic))
    return say('Direct current (DC) flows in one direction, even if its magnitude changes.',
      '直流电的方向不变，电流大小可以随时间变化。');
  if(/^(?:ac|alternating current(?: \(ac\))?|交流电?)$/.test(topic))
    return say('Alternating current (AC) periodically reverses direction.','交流电的方向随时间周期性改变。');
  if(/^(?:(?:the )?difference between )?(?:ac (?:vs\.?|and) dc|dc (?:vs\.?|and) ac|直流电?[和与]交流电?(?:的区别|有什么区别)?|交流电?[和与]直流电?(?:的区别|有什么区别)?)$/.test(topic))
    return note('direct current');
  if(/^(?:voltage|potential difference|电压|电势差)$/.test(topic))
    return say('Voltage is the difference in electric potential between two points, measured in volts (joules per coulomb).',
      '电压是两点之间的电势差，单位是伏特（焦耳每库仑）。');
  if(/^(?:(?:electric )?current|电流)$/.test(topic))
    return say('Electric current is the rate at which charge passes a point, measured in amperes (coulombs per second).',
      '电流是单位时间内通过某一截面的电荷量，单位是安培（库仑每秒）。');
  if(/^(?:(?:electric(?:al)? )?power|电功率|功率)$/.test(topic))
    return say('Power is the rate of energy transfer, measured in watts. Instantaneous electrical power is P = VI.',
      '功率是单位时间内传递的能量，单位是瓦特。瞬时电功率等于电压与电流的乘积，P=VI。');
  if(/^(?:ohm['’]?s law|欧姆定律)$/.test(topic))return note('ohm');
  if(/^(?:(?:electrical )?impedance|阻抗)$/.test(topic))
    return say('Impedance is the complex ratio of sinusoidal voltage to current at a given frequency, measured in ohms. Its real part is resistance and its imaginary part is reactance.',
      '阻抗是给定频率下正弦电压与电流的相量之比，单位是欧姆。阻抗的实部为电阻，虚部为电抗。');
  if(/^(?:equivalent series resistance|esr|等效串联电阻)$/.test(topic))
    return say('Equivalent series resistance (ESR) models energy losses in a real component as a resistor in series with an ideal component. Its value depends on frequency and temperature.',
      '等效串联电阻（ESR）用与理想元件串联的电阻表示实际元件的能量损耗，其值与频率和温度有关。');
  if(/^(?:(?:voltage )?ripple|纹波(?:电压)?)$/.test(topic))
    return say('Ripple is a repeating variation superimposed on a DC level, often due to rectification or switching. State whether the measured amplitude is peak-to-peak or RMS.',
      '纹波是叠加在直流电平上的周期性波动，常由整流或开关动作产生。测量时要注明幅值是峰峰值还是有效值。');
  if(/^(?:(?:electrical )?resistance|resistors?|电阻器?)$/.test(topic)||
     /^(?:(?:why|how) (?:does a resistor|do resistors) (?:limit|reduce|restrict) (?:the )?(?:current|current flow|flow of current)|what does a resistor do|(?:为什么)?电阻器?(?:为什么|如何|怎么)?(?:能|可以|会)?(?:限流|限制电流|减小电流)(?:的大小)?|电阻器?的作用是什么)$/.test(text))
    return say('A resistor opposes current flow, so at a fixed voltage V a higher resistance R gives a smaller current I = V/R.',
      '电阻对电流有阻碍作用，根据欧姆定律 I=V/R，电压一定时，电阻越大，电流越小。');
  if(/^(?:capacitance|电容量)$/.test(topic))
    return say('Capacitance is charge per unit voltage, C = Q/V, measured in farads.',
      '电容量是极板所带电荷量与两端电压的比值，C=Q/V，单位是法拉。');
  if(/^(?:capacitors?|电容器?)$/.test(topic)||
     /^(?:what (?:does a capacitor|do capacitors) (?:store|do)|(?:where|how) (?:does a capacitor|do capacitors) store (?:electrical )?energy|电容器?(?:储存|存储|存)(?:的)?(?:是什么|什么)|电容器?是?(?:怎么|如何)(?:储存能量|储能)的?|电容器?的作用是什么)$/.test(text))
    return say('A capacitor holds equal and opposite charges on its plates and stores energy in the electric field between them (E = CV²/2).',
      '电容器两极板带等量异号电荷，能量储存在极板之间的电场中（E=CV²/2）。');
  if(/^(?:inductors?|电感器?)$/.test(topic))return note('inductor');
  if(/^(?:rc (?:circuit|filter)|rc ?(?:电路|滤波器))$/.test(topic))return note('RC');
  if(/^(?:diodes?|二极管)$/.test(topic))
    return say('A diode conducts current mainly in one direction when forward biased.',
      '二极管具有单向导电性，正向偏置时容易导通，反向偏置时通常只有很小的漏电流。');
  if(/^(?:shift registers?|移位寄存器)$/.test(topic)||
     /^(?:how (?:does a shift register|do shift registers) work|what does a shift register do|移位寄存器(?:(?:如何|怎么)工作|的工作原理(?:是什么)?))$/.test(text))
    return say('A shift register chains flip-flops so each active clock edge moves stored bits one stage, allowing delay or serial-to-parallel conversion.',
      '移位寄存器由多个触发器串联而成，每个有效时钟沿把数据移到下一级，可用于延时或串并转换。');
  if(/^(?:propagation delay|传播延迟)$/.test(topic))
    return say('Propagation delay is the time between an input transition and the corresponding output transition.',
      '传播延迟是从输入信号发生跳变到输出信号产生相应跳变的时间。');
  if(/^(?:(?:timing |logic )?glitch(?:es)?|(?:时序|逻辑)?毛刺)$/.test(topic)||
     /^(?:why do (?:unequal )?(?:propagation |gate |timing )?delays cause glitches|why do glitches occur in (?:digital|logic) circuits|what causes (?:timing )?glitches in (?:digital|logic) circuits|(?:数字电路|逻辑电路|传播延迟|门延迟)为什么会?(?:产生|出现|导致)毛刺)$/.test(text))
    return say('A glitch is a brief unwanted pulse that can occur when unequal propagation delays make signals arrive at a gate at different times.',
      '毛刺是短暂的异常脉冲，不同路径的传播延迟使信号先后到达同一逻辑门时就可能产生毛刺。');
  if(/^(?:(?:electrical )?transformers?|变压器)$/.test(topic)||
     /^(?:how (?:does a transformer|do transformers) work|what does a transformer do|变压器(?:(?:如何|怎么)工作|的工作原理(?:是什么)?))$/.test(text))
    return say('A transformer uses changing magnetic flux from its primary winding to induce voltage in its secondary winding, with the ideal voltage ratio equal to the turns ratio.',
      '变压器通过初级绕组产生的变化磁通在次级绕组中感应出电压，理想情况下电压比等于匝数比。');
  return null;
}
