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
