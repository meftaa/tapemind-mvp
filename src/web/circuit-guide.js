// Read-only reference for an unavailable answer service. Match narrow topics
// before broad component names. Never infer component values or a diagnosis.
import {circuitFact} from './circuit-facts.js';
import {circuitNotes} from './circuit-context.js';

const topics=[
  [/\b(?:op[- ]?amps?|operational amplifiers?)\b|运放|运算放大器/i,
    'An op-amp amplifies the difference between its inputs. With stable negative feedback the inputs are nearly equal during linear operation. For clipping, check the supply rails, input common-mode range and output swing under load.',
    '运放放大两个输入端的电压差。在稳定负反馈下线性工作时，两输入端电压近似相等。若输出削顶，请核对供电、输入共模范围和带载输出摆幅。'],
  [/\b(?:[np][- ]?)?mosfets?\b|场效应管|MOS管/i,
    'A MOSFET’s gate-to-source voltage controls conduction. For heating or incomplete switching, compare the actual VGS with the data sheet’s RDS(on) test voltage. The threshold only marks the onset of conduction. Also check switching losses.',
    'MOSFET 由栅源电压控制导通。发热或导通不充分时，核对实际 VGS 与手册中 RDS(on) 的测试电压，阈值仅表示开始导通。还要检查开关损耗。'],
  [/\b(?:bjts?|npn|pnp|transistors?)\b|三极管|晶体管/i,
    'In a bipolar transistor switch, base drive controls collector current. Check the pinout, polarity, base resistor and collector current limit before assuming the device is saturated.',
    '双极型三极管作开关时，基极驱动影响集电极电流。先检查引脚、极性、基极电阻和集电极限流，再判断是否饱和。'],
  [/\b(?:pull[- ]?(?:up|down)|floating (?:pin|input)|open[- ]drain)\b|上拉|下拉|悬空|开漏/i,
    'A pull-up or pull-down gives an undriven input a defined level. For an open-drain output, choose a pull-up that meets both the allowed sink current and the rise time set by wiring capacitance.',
    '上拉或下拉电阻能让悬空输入具有确定电平。开漏输出的上拉电阻应兼顾允许的灌电流和线路电容决定的上升时间。'],
  [/\b(?:decoupling|bypass capacitor|supply noise)\b|去耦|旁路电容|电源噪声/i,
    'A decoupling capacitor supplies brief current pulses locally. Keep the loop from the supply pin through the capacitor and back to ground short to reduce inductive voltage spikes.',
    '去耦电容就近提供瞬时电流。缩短电源引脚、电容与地之间的回路，可减小寄生电感造成的电压尖峰。'],
  [/\b(?:flyback diode|relay|solenoid)\b|继电器|续流二极管|电磁阀/i,
    'A DC coil can produce a large voltage spike when switched off. A flyback diode across the coil, reverse-biased during normal drive, provides a path for the decaying current.',
    '直流线圈断电时会产生高压尖峰。并在线圈两端的续流二极管在正常通电时反偏，断电时为逐渐衰减的电流提供通路。'],
  [/\b(?:voltage divider|potential divider)\b|分压/i,
    'For an unloaded divider, Vout = Vin × R2/(R1 + R2), with R2 connected to ground. If the measured voltage is too low, include the load resistance in parallel with R2.',
    '分压器空载时 Vout = Vin × R2/(R1 + R2)，其中 R2 接地。实测电压偏低时，考虑负载与 R2 并联后的等效电阻。'],
  [/\b(?:leds?|light.emitting diode)\b|发光二极管|灯珠/i,
    'If an LED stays dark, check polarity, the return path and whether the supply exceeds the forward voltage. For one LED use a series resistor R ≈ (Vs − Vf)/I and check its I²R power rating.',
    'LED 不亮时检查正负极、回流路径和电源电压是否高于正向压降。单个 LED 的串联限流电阻约为 R = (Vs − Vf)/I，还需核对 I²R 功耗。'],
  [/\b(?:rectifier|rectification|bridge rectifier)\b|整流/i,
    'A full-wave bridge routes both AC half cycles through the load in the same direction. A reservoir capacitor reduces ripple, which increases with load current and decreases with capacitance.',
    '全波整流桥使交流两个半周的电流都沿同一方向流过负载。储能电容可降低纹波，负载电流越大纹波越大，电容量越大纹波越小。'],
  [/\b(?:buck|boost) converter|\b(?:ldo|voltage regulator)\b|稳压器|降压转换|升压转换/i,
    'A buck converter steps voltage down, a boost converter steps it up, and an LDO regulates a lower voltage by dissipating heat. For voltage sag check input headroom, load current and thermal limits.',
    'Buck 降压，Boost 升压，LDO 通过耗散热量来稳压降压。输出电压下降时，检查输入余量、负载电流和温度限制。'],
  [/\b(?:rc|low.pass|high.pass|time constant)\b|时间常数|低通|高通/i,
    'An RC network takes time to charge because the resistor limits capacitor current. After one time constant τ = RC, the capacitor voltage has moved about 63% toward its final value. For a first-order series RC filter, cutoff is 1/(2πRC).',
    'RC 电路中电阻限制电容充电电流，因此电压变化需要时间。经过一个时间常数 τ = RC，电容电压完成总变化量的约 63%。一阶串联 RC 滤波器的截止频率为 1/(2πRC)。'],
  [/\b(?:pwm|pulse.width modulation|duty cycle)\b|脉宽调制|占空比/i,
    'PWM changes the fraction of each period spent high. For a signal switching between 0 and V, the average is duty cycle × V. A low-pass filter smooths the pulses but slows changes.',
    'PWM 调节每个周期内高电平所占的比例。在 0 和 V 之间切换时，平均电压是占空比乘以 V。低通滤波能减小纹波，但会降低响应速度。'],
  [/\b(?:adc|dac|aliasing|sampling rate)\b|模数转换|数模转换|混叠|采样率/i,
    'An ADC samples a voltage and quantizes it into codes. A DAC converts codes back to analog levels. To avoid aliasing, limit input bandwidth below half the sampling rate before sampling.',
    'ADC 对电压采样并量化成数字码，DAC 把数字码转成模拟电平。为避免混叠，应在采样前将输入带宽限制在采样率的一半以下。'],
  [/\b(?:metastability|setup time|hold time|clock domain)\b|亚稳态|建立时间|保持时间|跨时钟/i,
    'A flip-flop input changing too close to the clock edge can violate setup or hold time and cause metastability. A two-stage synchronizer reduces risk for a single slowly changing bit. Use a handshake or FIFO for a data bus.',
    '触发器输入在时钟沿附近变化可能违反建立或保持时间，引发亚稳态。缓慢变化的单比特信号可用两级同步器降低风险，多位数据应采用握手或异步 FIFO。'],
  [/\b(?:debounc\w*|contact bounce|switch bounce)\b|按键抖动|消抖|去抖/i,
    'Mechanical contacts can generate several edges per press. Wait until the input stays stable for the measured bounce interval, or use an RC network followed by a Schmitt trigger.',
    '机械按键一次按下可能产生多个边沿。可等待信号稳定超过实测抖动时间再确认，或使用 RC 网络和施密特触发器。'],
  [/\b(?:mux|multiplexers?)\b|多路选择器|数据选择器/i,
    'A 2-to-1 multiplexer selects A when S = 0 and B when S = 1. Its output is (NOT S AND A) OR (S AND B). Check the select bit and enable polarity first.',
    '二选一多路选择器在 S = 0 时选 A，在 S = 1 时选 B。输出为 (NOT S AND A) OR (S AND B)。先检查选择位和使能极性。'],
  [/\b(?:digital counters?|binary counters?|clock divider|modulo counter)\b|计数器|分频器/i,
    'An n-bit binary up counter advances on each active clock edge and wraps after 2ⁿ states. For missed counts check reset polarity, enable and clock edges.',
    'n 位二进制加法计数器在每个有效时钟沿递增，经过 2ⁿ 个状态后回绕。漏计时检查复位极性、使能信号和时钟边沿。'],
  [/\b(?:nands?|universal gates?)\b|与非门|通用逻辑门/i,
    'A two-input NAND outputs 0 only for 11. Tying its inputs together makes NOT. Inverting a NAND output makes AND, and feeding it two inverted inputs makes OR. These operations suffice for any Boolean function.',
    '两输入与非门仅在输入为 11 时输出 0。两输入相连可实现非门，输出取反可实现与门，两个输入分别取反可实现或门。这些运算足以构造任意布尔函数。']
];

export function circuitGuide(prompt,lang='en'){
  if(typeof prompt!=='string'||!['en','zh'].includes(lang))return null;
  const q=prompt.normalize('NFKC').trim();
  if(!q||q.length>1000)return null;
  const fact=circuitFact(q,lang);
  if(fact)return fact;
  const topic=topics.find(([pattern])=>pattern.test(q));
  if(topic)return topic[lang==='zh'?2:1];
  // Keep ambiguous words such as “register”, “filter” and “series” out of
  // the fallback unless the prompt supplies an electronics context.
  if(!/\b(?:circuits?|resistors?|capacitors?|inductors?|diodes?|transformers?|kirchhoff|ohms?|logic gates?|flip.flops?|shift registers?|adders?|xor|nor|propagation delay|direct current|alternating current)\b|电路|电阻|电容|电感|二极管|变压器|基尔霍夫|欧姆|逻辑门|触发器|移位寄存器|加法器|异或|传播延迟|直流电|交流电/i.test(q))return null;
  return circuitNotes(q,lang)[0]??null;
}

// Keep specialized explanations ahead of general component advice. Match both
// the part and the intent, since the same part can have unrelated failure modes.
const analogTopics=[
  [/comparator|比较器/i,/chatter|oscillat|noise|hysteresis|抖动|噪声|迟滞/i,
    'Noise near one threshold can make a comparator switch repeatedly. Positive feedback adds hysteresis with separate rising and falling thresholds. Choose a gap larger than the expected noise but smaller than the signal change you need to detect.',
    '门限附近的噪声可能使比较器反复翻转。通过正反馈引入迟滞，分别设置上升和下降阈值。迟滞宽度应大于预期噪声，但小于需要检测的信号变化。'],
  [/zener|稳压二极管|齐纳/i,/series resistor|limit current|串联电阻|限流/i,
    'In reverse breakdown a Zener diode takes a large change in current for little voltage change. The series resistor drops the excess supply voltage and limits current. Check diode power at minimum load and regulation at maximum load.',
    '齐纳二极管在反向击穿区电压变化小而电流变化大，串联电阻分担多余电压并限流。轻载时检查二极管功耗，重载时检查是否仍能稳压。'],
  [/AC[- ]coupl|coupling capacitor|交流耦合|耦合电容/i,/offset|block|DC|high.pass|直流|隔直|高通/i,
    'A series coupling capacitor charges to the DC offset, then passes no steady current in the ideal case. Together with the resistance seen across its terminals it forms a high-pass filter, so low frequencies are attenuated too.',
    '串联耦合电容充电后，理想情况下无稳态直流电流。它与两端所见的等效电阻构成高通滤波器，低频交流信号也会衰减。'],
  [/\bNTC\b|负温度系数热敏电阻/i,/self[- ]?heat|自热/i,
    'An NTC thermistor’s resistance falls as its temperature rises. Measuring current heats it and can make the inferred temperature too high. Reduce the excitation current or use short measurement pulses.',
    'NTC 热敏电阻的温度越高，阻值越低。测量电流引起自热，会使测得的温度偏高。可减小激励电流或采用短脉冲测量。'],
  [/\bESR\b|等效串联电阻/i,/heat|loss|ripple|发热|损耗|纹波/i,
    'Ripple current dissipates power in the capacitor’s equivalent series resistance (ESR). Loss is approximately RMS ripple current squared times ESR at the ripple frequency. Check the ripple rating and temperature.',
    '纹波电流流过电容的等效串联电阻（ESR）产生热量。损耗约为纹波电流有效值的平方乘以该频率下的 ESR，需核对允许的纹波电流和温升。'],
  [/diode|二极管/i,/reverse leakage|reverse.bias.*leak|反向.*漏电/i,
    'Below breakdown, thermally generated minority carriers contribute a small reverse leakage current. Leakage usually increases with junction temperature. Compare measurements at the specified reverse voltage and temperature.',
    '普通 PN 结二极管在击穿前也有热产生的少数载流子形成反向漏电流。漏电流通常随结温上升而增大，比较时需核对反向电压和温度条件。'],
  [/photodiode|光电二极管/i,/light|photocurrent|光信号|光电流/i,
    'Absorbed light creates electron-hole pairs. The junction field separates them, producing photocurrent that is approximately proportional to incident optical power within the linear range.',
    '吸收光子后产生电子和空穴，结区电场将它们分离而形成光电流。在线性范围内，同一波长下光电流近似正比于入射光功率。'],
  [/\bLDO\b|linear regulator|线性稳压/i,/heat|hot|power loss|发热|发烫|功耗|过热/i,
    'An LDO dissipates roughly the input-to-output voltage drop times load current, plus its own supply loss. Check junction temperature and heat dissipation. Reducing input voltage can help if sufficient dropout margin remains.',
    'LDO 的主要发热功率约为输入输出压差乘以负载电流，另有自身静态功耗。检查结温和散热条件，在保留稳压余量的前提下可减小输入输出压差。'],
  [/shunt|sense resistor|分流电阻|采样电阻/i,/kelvin|four.wire|开尔文|四线/i,
    'Kelvin sensing uses two leads for load current and two separate high-impedance sense leads directly at the resistor. The voltage measurement excludes the load leads’ voltage drops.',
    '开尔文四线接法用两根引线承载负载电流，另两根高阻测量线直接接到分流电阻的取样端，避免把大电流引线和接触电阻上的压降计入测量值。'],
  [/ground loop|地环路/i,/hum|audio|嗡声|音频/i,
    'Multiple ground paths can form a loop carrying mains-frequency current. Disconnect signal cables one at a time with power off to isolate the loop. Use balanced audio or a suitable signal isolator. Never disconnect protective earth.',
    '多条接地路径可能形成回路，工频电流在共用阻抗上产生嗡声。关机后逐一断开信号线再复测，定位回路。可用平衡连接或音频隔离器，切勿断开保护地。'],
  [/electrolytic|电解电容/i,/backward|reverse|polarity|接反|反向/i,
    'Reverse voltage can damage the dielectric of a polarized electrolytic capacitor, increasing leakage and causing heat or rupture. Remove power and safely discharge before inspection. Verify polarity and replace damaged parts.',
    '有极性电解电容承受反向电压可能损坏介质，导致漏电增大、发热甚至破裂。先断电并安全放电，再核对极性并更换受损元件。'],
  [/emitter follower|射极跟随器/i,/buffer|impedance|gain|缓冲|阻抗|增益/i,
    'An emitter follower has relatively high input impedance, low output impedance and voltage gain close to unity in linear operation. It can drive a heavier load while drawing little input current.',
    '射极跟随器在线性工作时输入阻抗较高、输出阻抗较低，电压增益接近一。它能减轻前级负担，同时为负载提供较大的电流。']
];

// Reuse established guidance only for the specific questions it answers.
const directTopics=[
  [/op[- ]?amp|operational amplifier|运放|运算放大器/i,/clipp|削顶/i],
  [/decoupling|bypass capacitor|去耦|旁路电容/i,/near|close|placement|loop|就近|靠近|回路/i],
  [/\bLEDs?\b|发光二极管/i,/dark|won.t light|not light|不亮/i],
  [/flyback diode|续流二极管/i,/coil|relay|protect|线圈|继电器|保护/i],
  [/voltage divider|分压器/i,/load|too low|负载|偏低/i],
  [/open[- ]drain|开漏/i,/rise time|pull.up|上升时间|上拉/i],
  [/\bBJT\b|三极管/i,/saturat|饱和/i],
  [/\bADC\b|模数转换/i,/aliasing|混叠/i],
  [/\bPWM\b|脉宽调制/i,/average|平均/i],
  [/bridge rectifier|桥式整流/i,/ripple|纹波/i],
  [/buck converter|降压转换/i,/boost|升压/i],
  [/\bRC\b/i,/one time constant|一个时间常数/i]
];

export function analogHelp(prompt,lang='en'){
  if(typeof prompt!=='string'||!['en','zh'].includes(lang))return null;
  const q=prompt.normalize('NFKC').trim();
  if(!q||q.length>240||/\d|[=Ω]|\b(?:calculate|compute|design|build|generate|create|simulate|how many|how much|SI unit|NAND|MOSFET)\b|计算|求值|设计|搭建|生成|模拟|国际单位|与非门|场效应管/i.test(q))return null;
  const match=([component,intent])=>component.test(q)&&intent.test(q);
  const topic=analogTopics.find(match);
  if(topic)return topic[lang==='zh'?3:2];
  if(directTopics.some(match))return circuitGuide(q,lang);
  return null;
}
