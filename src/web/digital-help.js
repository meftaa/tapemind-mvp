// Answer a complete concept question only. Bare gate names belong to Builder.
// Each entry matches a topic after stripping ordinary question phrasing.
const topics=[
  [/^(?:universal (?:logic )?gates?|nand (?:gate )?(?:a )?universal(?: gate)?|通用逻辑门|与非门为什么是通用门)$/,
    'NAND is universal because NAND(A,A) gives NOT A. Invert a NAND output for AND, or invert both inputs before NAND for OR. These operations can express any Boolean function.',
    '与非门能实现任意布尔函数。两输入接到一起得到非门，输出取反得到与门，两个输入分别取反再接与非门得到或门。'],
  [/^(?:de ?morgan(?:['’]s)? (?:laws?|theorems?)|德[摩莫]根(?:定律|定理|法则))$/,
    'De Morgan’s laws invert each input and swap AND with OR. NOT(A AND B) = (NOT A) OR (NOT B). NOT(A OR B) = (NOT A) AND (NOT B).',
    '德摩根定律把每个输入取反，同时交换与、或运算。非(A 与 B) = 非A 或 非B，非(A 或 B) = 非A 与 非B。'],
  [/^(?:xor(?: gate)? (?:and|vs\.?|versus) (?:an? )?or(?: gate)?|or (?:and|vs\.?) xor|异或门?[与和]或门)$/,
    'For two inputs, OR outputs 1 if either or both inputs are 1. XOR outputs 1 only when the inputs differ. When both are 1, OR gives 1 and XOR gives 0.',
    '两个输入只要有一个为 1，或门就输出 1。异或门仅在输入不同时输出 1。两个输入都是 1 时，或门输出 1，异或门输出 0。'],
  [/^(?:half[ -]adders?|半加器)$/,
    'A half adder adds two bits without a carry-in. The sum is A XOR B and the carry is A AND B.',
    '半加器把两个二进制位相加，不接收低位进位。和为 A 异或 B，进位为 A 与 B。'],
  [/^(?:full[ -]adders?|全加器)$/,
    'A full adder adds two bits and a carry-in. The sum is A XOR B XOR Cin. Carry-out is 1 if at least two of the three inputs are 1.',
    '全加器把两个二进制位和低位进位相加。和为 A 异或 B 异或 Cin，三个输入中至少两个为 1 时向高位进位。'],
  [/^(?:multiplexers?|mux|多路选择器|数据选择器)$/,
    'A multiplexer routes one of several inputs to a single output. The select bits choose which input passes through. For a 2-to-1 mux, S = 0 selects input 0 and S = 1 selects input 1.',
    '多路选择器根据选择信号，从多个输入中选一路送到输出端。例如二选一电路的选择位为 0 时选第 0 路，为 1 时选第 1 路。'],
  [/^(?:binary decoders?|二进制译码器)$/,
    'An enabled n-bit binary decoder activates exactly one of 2ⁿ outputs, selected by the binary input. For example, input 10 selects output 2 on a 2-to-4 decoder.',
    '使能后，n 位二进制译码器根据输入编码激活 2ⁿ 个输出中的一个。例如，二线四线译码器输入 10 时选中第 2 路。'],
  [/^(?:latch(?:es)? (?:and|vs\.?|versus) (?:a )?flip[ -]?flops?|锁存器[与和]触发器)$/,
    'A latch is level-sensitive and follows its input while enabled. An edge-triggered flip-flop samples only at the active clock edge and holds the result between edges.',
    '锁存器对电平敏感，使能期间输出跟随输入。边沿触发器只在有效时钟沿采样，在两次有效边沿之间保持结果。'],
  [/^(?:setup(?: time)? (?:and|\/) hold times?|建立时间[和与]保持时间)$/,
    'Setup time is the minimum time data must be stable before the active clock edge. Hold time is the required stable interval after that edge. Violations can cause metastability.',
    '建立时间是有效时钟沿之前数据需保持稳定的最短时间，保持时间是该边沿之后需保持稳定的时间。违反这些要求可能导致亚稳态。'],
  [/^(?:rising (?:clock )?edge|上升沿)$/,
    'A rising edge is a transition from logic low (0) to high (1). A rising-edge-triggered flip-flop samples at that transition.',
    '上升沿是从低电平 0 到高电平 1 的跳变。上升沿触发的触发器在这个时刻采样。'],
  [/^(?:metastability|亚稳态)$/,
    'Metastability can occur when data changes too close to a clock edge. A flip-flop may take extra time to settle to 0 or 1. A two-stage synchronizer reduces this risk for a single slowly changing bit.',
    '数据在时钟沿附近变化时，触发器可能进入亚稳态，需要额外时间才能稳定为 0 或 1。对单个缓慢变化的信号可用两级同步器降低风险。'],
  [/^(?:active[ -]low(?: signals?)?|低电平有效)$/,
    'An active-low signal is asserted at logic 0. For example, an active-low reset requests a reset when the pin is low.',
    '低电平有效表示信号在逻辑 0 时生效。例如低电平有效的复位引脚为 0 时发出复位请求。'],
  [/^(?:digital comparators?|magnitude comparators?|数字比较器|数值比较器)$/,
    'A digital magnitude comparator compares two binary numbers and indicates whether A is greater than, equal to or less than B.',
    '数字比较器比较两个二进制数，指出 A 大于、等于还是小于 B。'],
  [/^(?:(?:3|three)[ -]input majority (?:gate|circuit|voter)|[三3]输入多数表决(?:电路|器|门))$/,
    'A three-input majority gate outputs 1 when at least two inputs are 1. Its rule is AB OR AC OR BC, where each product means AND.',
    '三输入多数表决电路在至少两个输入为 1 时输出 1，否则输出 0。可将三对输入分别相与，再将结果相或。'],
  [/^(?:xnor(?: gate)?|同或门)(?:什么时候输出 ?1|何时输出 ?1)?$/,
    'A two-input XNOR gate outputs 1 for equal inputs (00 and 11) and 0 for unequal inputs (01 and 10).',
    '双输入同或门在两个输入相同时输出 1，即 00 和 11。输入为 01 或 10 时输出 0。'],
  [/^(?:gr[ae]y code|格雷码)$/,
    'Adjacent values in Gray code differ in only one bit. For example, the two-bit order is 00, 01, 11, 10. This reduces ambiguity when a position sensor crosses a boundary.',
    '格雷码中相邻数值的编码只有一位不同。例如两位格雷码顺序为 00、01、11、10，可减少位置传感器跨越边界时的读数歧义。'],
  [/^(?:even parity(?: bit)?|偶校验位?)$/,
    'Even parity sets the parity bit so the total count of ones is even. It detects an odd number of bit flips but misses an even number.',
    '偶校验位使数据和校验位中 1 的总数为偶数。它能检测奇数个位翻转的错误，但不能检测偶数个位翻转的错误。'],
  [/^(?:pull[ -]?up resistors?|上拉电阻)$/,
    'A pull-up resistor holds an undriven input high so it does not float. When a switch connects the input to ground, the resistor limits the current.',
    '上拉电阻使没有驱动的输入保持高电平，避免悬空。当开关把输入接地时，电阻还能限制电流。'],
  [/^(?:(?:switch|button) debouncing|按键(?:为什么需要)?(?:消抖|去抖))$/,
    'Mechanical contacts can bounce and produce several edges from one press. Debouncing accepts a change only after the input stays stable for a suitable interval.',
    '机械触点弹跳会让一次按键产生多个边沿，可能被误判为多次按下。消抖可等输入稳定一段时间后再确认变化。'],
  [/^(?:synchronous reset (?:and|vs\.?) asynchronous reset|同步复位[与和]异步复位)$/,
    'Synchronous reset takes effect on an active clock edge. Asynchronous reset can assert without waiting for a clock edge. Its release is often synchronized to meet timing requirements.',
    '同步复位在有效时钟沿生效。异步复位无需等待时钟沿即可生效，释放时通常需要同步以满足时序要求。'],
  [/^(?:d[ -]?flip[ -]?flops?|d ?触发器)$/,
    'A D flip-flop samples D at the active clock edge. After the propagation delay Q reflects that sample and holds it until the next active edge, unless overridden by an asynchronous control.',
    'D 触发器在有效时钟沿采样 D，经过传播延迟后 Q 显示采样值。若无异步控制干预，它会保持该值直到下一个有效边沿。'],
  [/^(?:demultiplexers?|demux|解复用器|数据分配器)$/,
    'A demultiplexer uses select bits to route a single input to one of several outputs. Other outputs remain inactive.',
    '解复用器根据选择信号，把一个输入送到多路输出中的一路，其他输出保持无效。'],
  [/^(?:priority encoders?|优先编码器)$/,
    'When several inputs are active at once, a priority encoder outputs the binary index of the highest-priority active input.',
    '多个输入同时有效时，优先编码器只对优先级最高的有效输入进行编码，输出其二进制编号。'],
  [/^(?:finite[ -]state machines?|fsm|有限状态机)$/,
    'A finite state machine stores one of a finite set of states. Its current state and inputs determine the next state. For example, a turnstile can move from locked to unlocked after payment.',
    '有限状态机在有限个状态中保存当前状态，根据当前状态和输入决定下一次状态转移。例如，闸机收到付款信号后从锁定转为解锁。']
];

export function digitalHelp(prompt,lang='en'){
  if(typeof prompt!=='string'||!['en','zh'].includes(lang))return null;
  const q=prompt.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ').replace(/[?!.。]+$/,'')
    .replace(/^(?:please |briefly |请|简单|简要)+/,'');
  const rows=q.match(/^how many rows (?:are (?:there )?in|does) (?:a )?(?:truth table (?:with|for) (\d+) (?:binary )?inputs|(\d+)[ -]input truth table)(?: have)?$|^(\d+)个?输入的真值表有多少行$/);
  const states=q.match(/^how many states does (?:an? )?(\d+)[ -]bit binary counter have$|^(\d+)位二进制计数器有多少个?状态$/);
  if(rows||states){
    const n=Number((rows||states).slice(1).find(Boolean));
    if(n<1||n>64)return null;
    const count=2n**BigInt(n);
    if(rows)return lang==='zh'?`每个二进制输入有两种取值，因此真值表有 2^${n} = ${count} 行。`:
      `Each binary input doubles the combinations, so the table has 2^${n} = ${count} rows.`;
    return lang==='zh'?`完整的 ${n} 位二进制计数器有 2^${n} = ${count} 个状态，从 0 到 ${count-1n}。`:
      `A full ${n}-bit binary counter has 2^${n} = ${count} states, from 0 through ${count-1n}.`;
  }
  const topic=q.replace(/^(?:what (?:is|are|does) |what's |how (?:does|do) |why (?:is|use) |explain |define |describe |compare |什么是|解释|介绍|为什么要用)/,'')
    .replace(/^(?:the difference between |the |an? )/,'').replace(/^(?:an? |the )/,'')
    .replace(/(?: work| mean| do|是什么|的作用是什么|有什么作用|如何工作|怎么工作|的工作原理是什么|有什么区别)$/,'');
  if(topic===q&&!/什么时候|为什么|何时/.test(q))return null;
  const match=topics.find(([pattern])=>pattern.test(topic));
  return match?match[lang==='zh'?2:1]:null;
}
