const numbers='ZERO ONE TWO THREE FOUR FIVE SIX SEVEN EIGHT NINE TEN ELEVEN TWELVE THIRTEEN FOURTEEN FIFTEEN'.split(' ');
const limit=/^(?:ALLOW (?:(?:A )?(?:SPENDING|SPEND|PAYMENTS?|AMOUNTS?) )?(?:OF )?UP TO|(?:PAYMENT|SPENDING|SPEND) (?:LIMIT|CAP)|LIMIT|付款上限|消费上限|上限|সীমা)\s*[:=]?\s*(-?\d+|[A-Z]+)\s*[.!。।]?$/;

// Match whole commands only. A question about a policy isn't a build request.
export function parseLimit(input){
  const q=input.normalize('NFKC').trim().replace(/\s+/g,' ').toUpperCase()
    .replace(/[০-৯]/g,d=>String(d.charCodeAt(0)-0x9e6));
  const match=limit.exec(q);
  if(!match)return null;
  const numeric=/^-?\d+$/.test(match[1]);
  const n=numeric?Number(match[1]):numbers.indexOf(match[1]);
  if(!numeric&&n===-1)return null;
  return n>=0&&n<=15?{value:n}:{error:'range'};
}

export function limitHint(input,lang){
  const t=(en,zh,bn)=>lang==='zh'?zh:lang==='bn'?bn:en;
  if(/\b(?:daily|per day|a day|each day|every day)\b|每天|每日|প্রতিদিন|দৈনিক/i.test(input)&&
     /\b(?:allow|spend\w*|payment\w*|limit|cap|budget)\b|消费|上限|付款|预算|সীমা|খরচ/i.test(input))
    return t('A daily budget needs stored spending history. This circuit only compares one amount with one limit.',
      '每日预算需要保存消费历史。此电路只能比较单笔金额与上限。','দৈনিক বাজেটের জন্য আগের খরচের হিসাব সংরক্ষণ করতে হয়। এই সার্কিট একবারে একটি পরিমাণ ও একটি সীমা তুলনা করে।');
  if(parseLimit(input)?.error)return t('Use a whole number from 0 to 15 for the limit.','上限必须是 0 到 15 的整数。','সীমা হিসেবে ০ থেকে ১৫ পর্যন্ত পূর্ণসংখ্যা দিন।');
  return null;
}

// Only suggest a template. The user supplies the facts and chooses whether to open it.
export function ruleGuidance(input,lang='en'){
  const q=input.normalize('NFKC').trim().replace(/\s+/g,' ');
  const t=(en,zh,bn)=>lang==='zh'?zh:lang==='bn'?bn:en;
  const hint=limitHint(q,lang);
  if(hint)return {message:hint};
  if(parseLimit(q))return null;
  if(/\b(?:safe|safety|should I|risky)\b|安全|নিরাপদ/i.test(q)&&
     /\b(?:spend\w*|payment\w*|allow|limit|refund\w*)\b|支出|消费|付款|退款|上限|খরচ|সীমা/i.test(q)){
    return {message:t('This circuit cannot judge financial safety. It only checks whether one amount is at or below a limit. No payment is made.',
      '此电路不能判断财务安全，只能检查单笔金额是否超过上限。不会执行付款。',
      'সার্কিট আর্থিক নিরাপত্তা বিচার করতে পারে না। এটি শুধু একটি পরিমাণ সীমার মধ্যে আছে কি না দেখে। কোনো অর্থ প্রদান হয় না।'),builder:true};
  }
  if(!/^(?:(?:please|create a rule to|build a rule to) )?(?:allow|deny|approve|reject|refund|permit|block|pay|enable|disable|grant|accept|authorize|limit|spending cap|payment limit)\b|^(?:if|when) .+\b(?:allow|deny|approve|refund|pay)\b|^(?:允许|拒绝|退款|上限|সীমা)|^如果.+(?:允许|拒绝|退款|付款)|^যদি.+(?:অনুমতি|ফেরত)/i.test(q))return null;
  const parts=q.split(/\b(?:only if|if|when|provided that)\b/i);
  const condition=parts.length===2?(parts[0]?parts[1]:parts[1].split(/,|\bthen\b/i)[0]).trim().replace(/[.!?]$/,''):'';
  const inputs=condition.split(/\s+(?:and|or)\s+/i).map(s=>s
    .replace(/^(?:the )?(?:order|item) (?:has been|is|was) /i,'')
    .replace(/^not older than (\d+ days?)$/i,'within $1')).filter(Boolean);
  const pair=inputs.length===2&&/ and /i.test(condition)&&!/[(),]|\b(?:unless|except|but)\b/i.test(condition);
  const lines=[t('This rule is not supported directly. No action is taken.','暂不支持直接执行此规则。不会执行任何操作。','এই নিয়ম সরাসরি সমর্থিত নয়। কোনো পদক্ষেপ নেওয়া হয়নি।')];
  if(inputs.length)lines.push(t('Supply these yes/no inputs','请提供以下是非输入','এই হ্যাঁ বা না ইনপুটগুলো দিন')+' — '+inputs.join(' · '));
  if(/\bdays?\b/i.test(condition))lines.push(t('You must supply the time check from stored dates. The circuit has no history.','请根据保存的日期提供时间判断结果。电路没有历史记录。','সংরক্ষিত তারিখ থেকে সময়ের শর্ত যাচাই করে ফল দিন। সার্কিটে ইতিহাস থাকে না।'));
  return {message:lines.join('\n'),and:pair,builder:true};
}
