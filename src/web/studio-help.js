import {lookup} from './coordination.js';

export function isQuestion(prompt){
  return /^(?:please )?(?:who|what|why|where|when|how|which|can|could|do|does|is|are|explain|describe|define|compare|help|tell|show|teach|difference)\b|[?？]|什么|如何|解释|介绍|怎么|为什么|কী|কি |কিভাবে|বুঝিয়ে|বলুন/i.test(prompt);
}

// Explanations are read-only. Return null for build instructions so that the
// existing generator retains its input validation and provider policy.
export function studioHelp(prompt, lang='en'){
  const q=prompt.normalize('NFKC').trim().replace(/\s+/g,' ');
  const t=(en,zh,bn)=>lang==='zh'?zh:lang==='bn'?bn:en;
  if(!isQuestion(q)&&!/^(?:tapemind|help|truth table|logic gates?|circuits?|website|builder|circuit studio|真值表|সার্কিট)$/i.test(q))return null;

  if(/\b(?:save|saving|autosave|restore|projects?|drafts?)\b|保存|草稿|সংরক্ষণ/i.test(q))
    return t('Builder saves one draft in this browser. To keep a version, choose Save version…, name the project and select Save builder version. Export JSON to move it to another device.',
      '构建器在浏览器中自动保存一份草稿。点击“保存版本”，输入项目名称并确认保存。可导出 JSON 到其他设备。',
      'বিল্ডার এই ব্রাউজারে একটি খসড়া রাখে। সংস্করণ রাখতে প্রকল্পের নাম দিয়ে সংরক্ষণ করুন। অন্য ডিভাইসে নিতে JSON ডাউনলোড করুন।');
  if(/\b(?:3d|2d|builder|wiring|wire|connect pins|rotate|zoom|fullscreen)\b|构建器|接线|বিল্ডার/i.test(q))
    return t('Open Builder and choose 2D or 3D. Drag a gate to move it. Tap an output pin, then a later gate’s input to connect them. In 3D, drag the board to rotate and pinch to zoom.',
      '打开构建器并选择 2D 或 3D。拖动门来移动它，先点输出引脚，再点后续门的输入引脚接线。拖动底板旋转，双指缩放。',
      'বিল্ডারে 2D বা 3D বেছে নিন। গেট টেনে সরান। আউটপুট পিন ছুঁয়ে পরের গেটের ইনপুট পিন ছুঁয়ে সংযোগ দিন। 3D-তে বোর্ড টেনে ঘোরান ও দুই আঙুলে জুম করুন।');
  if(/\b(?:passport|verify|verification|test my circuit)\b|电路护照|পাসপোর্ট/i.test(q))
    return t('Open Check passport in Builder to compare every input combination with the selected rule. A mismatch shows where the outputs differ. Download report saves the results.',
      '在构建器中打开电路护照，逐行对比输出和规则。可查看不匹配的输入并下载报告。',
      'বিল্ডার থেকে পাসপোর্ট খুলে প্রতিটি ইনপুটের ফল নিয়মের সঙ্গে মিলিয়ে দেখুন। অমিল দেখুন ও প্রতিবেদন ডাউনলোড করুন।');
  if(/\b(?:website|site|tapemind|circuit studio|this app|this tool|templates?)\b|本站|网站|ওয়েবসাইট/i.test(q))
    return t('TapeMind lets you build and test digital circuits. Type “XOR gate” to simulate one, use a template to explore examples, or open Builder to wire NAND gates by hand.',
      'TapeMind 用于搭建和测试数字电路。输入“异或门”进行模拟，使用模板查看示例，或在构建器里手动连接与非门。',
      'TapeMind দিয়ে ডিজিটাল সার্কিট তৈরি ও পরীক্ষা করতে পারেন। “XOR গেট” লিখে চালান, টেমপ্লেট দেখুন বা বিল্ডারে NAND গেট সংযুক্ত করুন।');
  const gate=lookup(q.replace(/\b(and|not|or)(?=\s+(?:logic )?gate\b)/gi,s=>s.toUpperCase()),lang==='zh');
  if(gate&&!/\b\d{1,2}[ -]?inputs?\b/i.test(q))
    return gate.replace(/when ([A-Z])/g,(_,letter)=>'when '+letter.toLowerCase());
  if(/\b(?:logic gates?|gates?)\b|逻辑门|লজিক গেট/i.test(q) && !gate)
    return t('A logic gate takes one or more binary inputs and produces a single bit. AND needs both inputs on, OR needs at least one, and NOT flips its input. Ask “What is NAND?” to see a truth table.',
      '逻辑门接收一个或多个二进制输入，输出一位。与门需要两个输入都为 1，或门只需一个为 1，非门将输入取反。',
      'লজিক গেট এক বা একাধিক বাইনারি ইনপুট থেকে একটি বিট দেয়। AND-এ দুটি ইনপুটই ১ হতে হয়, OR-এ অন্তত একটি। NOT ইনপুট উল্টে দেয়।');
  if(/truth table|真值表|সত্যক সারণি/i.test(q))
    return t('A truth table lists every possible input combination and its output. Two binary inputs give four rows. In Builder, tap a row to see how that signal travels through the gates.',
      '真值表列出每种输入组合及其输出。两个二进制输入有四行。点击构建器中的一行可查看信号。','সত্যক সারণিতে প্রতিটি সম্ভাব্য ইনপুট ও আউটপুট থাকে। দুটি বাইনারি ইনপুটে চারটি সারি হয়। বিল্ডারে সারি ছুঁয়ে ফল দেখুন।');
  if(/^(?:(?:please )?(?:describe|explain|define|what(?: is|'s| are)|tell me about) )?(?:(?:a|an|the) )?(?:digital |logic |electronic |electrical )?circuits?[?.!]*$|什么是电路|介绍电路|সার্কিট কী/i.test(q))
    return t('A circuit connects components so electrical signals can travel between them. In a digital circuit, gates turn inputs of 0 or 1 into an output. For example, an AND gate turns a light on only when both switches are on. Try “AND gate” to test it.',
      '电路把元件连接起来传递电信号。数字电路用逻辑门处理 0 和 1。例如，只有两个开关都打开时，与门才点亮灯。输入“与门”即可试用。',
      'সার্কিটে বিভিন্ন অংশের মধ্যে বৈদ্যুতিক সংকেত যায়। ডিজিটাল সার্কিটে গেট ০ বা ১ ইনপুট নিয়ে ফল দেয়। যেমন AND গেটে দুটো সুইচ চালু হলেই বাতি জ্বলে। “AND গেট” লিখে দেখুন।');
  return '';
}
