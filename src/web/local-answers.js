import {circuitFact} from './circuit-facts.js';
import {digitalHelp} from './digital-help.js';
import {analogHelp,circuitGuide} from './circuit-guide.js';
import {tapeMindGuide} from './tapemind-guide.js';
import {studioHelp} from './studio-help.js';

// Only complete definition questions and product help should bypass inference.
// A bare gate name is a build command in Studio.
export function directAnswer(prompt,lang){
  const fact=circuitFact(prompt,lang)||digitalHelp(prompt,lang)||analogHelp(prompt,lang);
  if(fact)return fact;
  const q=prompt.normalize('NFKC').trim();
  if(/^(?:(?:what (?:is|are)|explain|define|describe) (?:an? |the )?(?:(?:and|or|not|x?nor|nand|xor)(?: gate)?|logic gates?|truth tables?|circuits?)|(?:什么是|解释|介绍)(?:真值表|电路|逻辑门|(?:异或|同或|与非|或非|与|或|非)门))[?!.。]*$/i.test(q))
    return studioHelp(q,lang);
  return tapeMindGuide(q,lang);
}

// Keep this path synchronous and independent of the API and browser models.
export function relatedGuide(prompt,lang){
  return circuitGuide(prompt,lang)||studioHelp(prompt,lang);
}

export function clarification(prompt,lang){
  if(lang==='bn')return 'কোন উপাদান বা গেট নিয়ে জানতে চান? ইনপুট, প্রত্যাশিত আউটপুট ও সমস্যার বিবরণ দিন।';
  const zh=lang==='zh';
  if(/tapemind|website|this (?:app|site)|网站|本应用/i.test(prompt))
    return zh?'你在使用 TapeMind 的哪个页面？请告诉我想完成的操作、点击的按钮以及看到的结果。':
      'Which TapeMind page are you using? What did you want to do, which control did you try, and what happened?';
  if(/calculat|how much|how many|value|计算|多少|求值/i.test(prompt))
    return zh?'你要求哪个量？请列出已知数值、单位和连接方式，例如“12 V 电源接 1 kΩ 电阻，电流是多少？”':
      'Which quantity do you need? Include the known values, units and connections. For example, “What current flows through 1 kΩ at 12 V?”';
  return zh?'请说明元件或逻辑门、输入和预期输出。如果在排查问题，实际输出与预期有什么不同？':
    'Which component or gate are you asking about? Include the inputs and expected output. If you’re troubleshooting, what happened instead?';
}
