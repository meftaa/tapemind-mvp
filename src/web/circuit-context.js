// Supply physical laws and design constraints to the small server model.
// Unknown topics still go to the model with the original question.
const concepts=[
  [/变压器|transformer/i,
    '变压器通过电磁感应改变交流电压。降压变压器的次级匝数少于初级匝数，输出交流电压低于输入交流电压，理想情况下 V₂/V₁=N₂/N₁。',
    'Transformers use electromagnetic induction. A step-down transformer reduces AC voltage because its secondary winding has fewer turns than its primary winding. Ideally V₂/V₁=N₂/N₁.'],
  [/直流|交流电|direct current|alternating current|\bDC\b/i,
    '直流电是方向不随时间改变的电流，大小可以变化。直流电源（例如电池）有电压。交流电的方向周期性改变。',
    'Direct current flows in one direction and may vary in magnitude. DC sources such as batteries have voltage. Alternating current reverses direction periodically.'],
  [/电阻|欧姆|限流|resist|ohm|current.limit/i,
    '欧姆定律 I=V/R。电压一定时，电阻越大，电流越小。电阻把电能转化为热，功率 P=VI。',
    'Ohm’s law I=V/R. Increasing resistance reduces current at fixed voltage. A resistor dissipates power P=VI as heat.'],
  [/电容|capacit/i,
    '电容器两极板带等量异号电荷，能量储存在电场中。Q=CV，E=CV²/2。有限电流下电容电压不能突变。',
    'A capacitor holds opposite charges on its plates and stores energy in an electric field. Q=CV and E=CV²/2. Its voltage cannot jump with finite current.'],
  [/电感|induct/i,
    '电感在磁场中储能，E=LI²/2，V=L di/dt。有限电压下电感电流不能突变。',
    'An inductor stores magnetic field energy E=LI²/2. V=L di/dt, so current cannot jump with finite voltage.'],
  [/滤波|filter|\bRC\b/i,
    '一阶串联 RC 电路中，电容两端为低通输出，电阻两端为高通输出。时间常数 RC，截止频率 1/(2πRC)。',
    'For a first-order series RC network, taking output across C gives low-pass and across R gives high-pass. Time constant RC, cutoff 1/(2πRC).'],
  [/串联|并联|基尔霍夫|series|parallel|kirchhoff/i,
    '串联各元件电流相同，并联各支路电压相同。节点流入电流之和等于流出之和，闭合回路电压代数和为零。',
    'Series elements share current. Parallel branches share voltage. Currents balance at a node and signed voltage changes sum to zero around a loop.'],
  [/二极管|diode|\bleds?\b/i,
    '二极管主要沿正向导电。LED 需要限流，串联电阻近似为电源电压减去正向压降再除以目标电流。',
    'Diodes conduct mainly forward. Limit LED current. For a series resistor use R=(supply voltage − forward drop)/desired current.'],
  [/寄存器|触发器|锁存器|register|flip.flop|latch/i,
    'D 触发器在有效时钟沿采样并保存一位。锁存器在有效电平期间透明。移位寄存器由多级触发器组成，每个有效时钟沿将数据移到下一级，常用于串并转换或数据延时。',
    'A D flip-flop samples one bit on a clock edge and holds it. A latch is level-sensitive. A shift register chains flip-flops and shifts bits one stage per active edge for serial/parallel conversion or delay.'],
  [/逻辑门|异或|与非|或非|\b(?:x?nor|xor|nand|logic gates?)\b/i,
    '两输入 XOR 在输入不同时为 1。NAND 仅在两输入均为 1 时为 0。NOR 仅在两输入均为 0 时为 1。',
    'Two-input XOR detects different bits. NAND is zero only for 11. NOR is one only for 00.'],
  [/加法器|adder/i,
    '半加器的和为 A XOR B，进位为 A AND B。全加器还接收低位进位，三个输入中至少两个为 1 时产生进位。',
    'Half adder sum=A XOR B, carry=A AND B. A full adder includes carry-in and carries out when at least two of three inputs are high.'],
  [/毛刺|延迟|glitch|propagation|timing/i,
    '实际门电路有传播延迟。不同路径的信号到达时间不同，可能产生短暂毛刺。静态真值表不反映时序。',
    'Unequal propagation delays through different paths may create short glitches. Static truth tables alone do not capture timing.'],
  [/tapemind|builder|构建器|工作室/i,
    'TapeMind 构建器支持 2D 和 3D 与非门接线、真值表验证和本地草稿自动保存，不支持模拟电路仿真。',
    'TapeMind Builder supports 2D and 3D NAND wiring, truth-table checks and local draft autosave. It does not simulate analog components.']
];

export function replyLanguage(prompt,fallback='en'){
  if(/用英文|用英语|\bin english\b/i.test(prompt))return 'en';
  if(/用中文|用汉语|\bin (?:simplified )?chinese\b/i.test(prompt))return 'zh';
  if(/[一-鿿]/u.test(prompt))return 'zh';
  if(/[অ-৿]/u.test(prompt))return 'bn';
  return /[a-z]{3}/i.test(prompt)?'en':fallback;
}

export function circuitNotes(question,lang){
  return concepts.filter(([pattern])=>pattern.test(question)).slice(0,3).map(row=>row[lang==='zh'?1:2]);
}

export function circuitMessages(question,lang){
  const zh=lang==='zh';
  const context=circuitNotes(question,lang);
  const system=zh?'你是电子电路老师。用简体中文直接回答，最多两句。缺少条件时请先提问，不要猜测或索取密码。':
    'Teach electronics in '+(lang==='bn'?'Bengali':'English')+'. Answer in at most two sentences. Ask for missing information. Never request credentials.';
  const content=context.length?[zh?'已知事实：':'Facts:',...context,zh?'请引用上面的原理，简短回答下面的问题。':'Use the facts above to answer briefly.',question].join('\n'):question;
  return [{role:'system',content:system},{role:'user',content}];
}

// Use the actual instructions so future wording changes are covered too.
const fold=text=>text.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]/gu,'');
const instructions=new Set(['en','zh','bn'].flatMap(lang=>
  circuitMessages('',lang)[0].content.split(/[.。।!?！？]/).map(fold).filter(Boolean)));
export function echoesInstructions(answer){
  const normalized=fold(answer);
  return [...instructions].some(sentence=>normalized.includes(sentence));
}

// Small models can append unsupported claims after a sound explanation.
// Reject known contradictions rather than presenting them alongside the reference.
export function reviewAnswer(question,lang,answer){
  if(echoesInstructions(answer))return null;
  const invalidPower=/功率.{0,15}(?:电流[与和乘×]电阻|电阻[与和乘×]电流)(?:的乘积)?|power is (?:the product of )?current (?:times|and) resistance|\bP\s*=\s*(?:I\s*[*×·]?\s*R|R\s*[*×·]?\s*I)(?![²^\w])/i;
  const invalidRegister=/移位寄存器.{0,200}(?:通常是模拟信号源|模拟信号输入)|shift register.{0,200}normally uses analog inputs/is;
  const short=/一句话|简述|one (?:english )?sentence|in brief/i.test(question);
  const sentence=short&&answer.trim().match(/^.*?(?:[。！？]|[.!?](?=\s|$))/s)?.[0];
  const result=sentence?.length>12?sentence:answer;
  // Turns ratios compare two windings on the same transformer.
  if(/step[- ]down transformer|降压变压器/i.test(question) &&
     /(?:fewer|less|more).{0,45}(?:than|compared (?:to|with)) (?:an? |the )?step[- ]up transformer|比升压变压器.{0,15}(?:多|少)/i.test(result)){
    return circuitNotes('transformer',lang)[0];
  }
  const invalidDC=/直流电.{0,15}(没有电压|无电压|电压为零)|direct current.{0,20}(no voltage|zero voltage)/i;
  const invalidCapacitance=/capacitance (?:of a capacitor )?is the amount of charge(?! per unit voltage)/i;
  // Reject answers that change a timing question into an unrelated discussion
  // of noise, or contradict the defining direction of direct current.
  const timingMismatch=/glitch|毛刺/i.test(question)&&!/delay|arrival|timing|延迟|时序|到达/i.test(result);
  const dcMismatch=/直流电|direct current/i.test(question)&&
    (/无方向性|改变大小和方向|没有方向|no direction/i.test(result)||
     !/单向|一个方向|同一方向|方向不|方向保持|方向固定|one direction|same direction|unidirectional/i.test(result));
  if(timingMismatch||dcMismatch||invalidPower.test(result)||invalidRegister.test(result)||invalidDC.test(result)||invalidCapacitance.test(result)){
    return lang==='zh'?'模型的解释与电路原理冲突，已隐藏。请参考电路原理。':
      'The generated explanation conflicted with circuit principles and was withheld.';
  }
  return result;
}
