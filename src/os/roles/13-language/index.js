// Role 13 — Language (P1, LLM-assisted -> deterministic glossary proposer). Localises report and policy
// text between English, Bangla and Chinese using a fixed glossary. Numbers, operators and limits are
// preserved and checked; anything outside the glossary is left as is and flagged for a human translator.
import { propose } from '../_shared.js';

export const GLOSSARY = Object.freeze({
  'allow': 'অনুমতি', 'deny': 'প্রত্যাখ্যান', 'amount': 'পরিমাণ', 'cap': 'সীমা', 'verified': 'যাচাইকৃত', 'blocked': 'আটকানো',
  'local simulation only': 'শুধু স্থানীয় সিমুলেশন', 'not taped out': 'টেপ-আউট করা হয়নি', 'disabled': 'নিষ্ক্রিয়', 'simulation': 'সিমুলেশন',
  'human approval': 'মানুষের অনুমোদন', 'proposal': 'প্রস্তাব', 'warning': 'সতর্কতা', 'unknown': 'অজানা', 'policy': 'নীতি',
});
export const GLOSSARY_ZH = Object.freeze({
  'allow': '允许', 'deny': '拒绝', 'amount': '金额', 'cap': '上限', 'verified': '已验证', 'blocked': '已拦截',
  'local simulation only': '仅限本地模拟', 'not taped out': '未流片', 'disabled': '已禁用', 'simulation': '模拟',
  'human approval': '人工审批', 'proposal': '提案', 'warning': '警告', 'unknown': '未知', 'policy': '策略',
});
const BN_TO_EN = Object.fromEntries(Object.entries(GLOSSARY).map(([e, b]) => [b, e]));
const ZH_TO_EN = Object.fromEntries(Object.entries(GLOSSARY_ZH).map(([e, z]) => [z, e]));
const OTHER_TO_EN = { ...BN_TO_EN, ...ZH_TO_EN };
const tokens = (s) => (String(s)
  .replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d))
  .replace(/[０-９]/g, (d) => '０１２３４５６７８９'.indexOf(d))
  .match(/\d+|<=|>=|==|!=|[<>]/g) ?? []);

export function localise(text, target) {
  const dict = target === 'bn' ? GLOSSARY : (target === 'zh' ? GLOSSARY_ZH : OTHER_TO_EN);
  let out = String(text);
  const keys = Object.keys(dict).sort((a, b) => b.length - a.length);
  const untranslated = [];
  const flags = (target === 'bn' || target === 'zh') ? 'gi' : 'g';
  for (const k of keys) out = out.replace(new RegExp(k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags), dict[k]);
  const leftoverRe = (target === 'bn' || target === 'zh') ? /[A-Za-z]{3,}/g : /[ঀ-৿]{2,}|[\u4e00-\u9fff]{2,}/g;
  for (const w of out.match(leftoverRe) ?? []) untranslated.push(w);
  const preserved = JSON.stringify(tokens(text)) === JSON.stringify(tokens(out));
  return { text: out, preserved, untranslated: [...new Set(untranslated)] };
}

export async function run(input, ctx) {
  const target = input.target === 'en' ? 'en' : (input.target === 'zh' ? 'zh' : 'bn');
  const r = localise(input.text ?? '', target);
  return propose(ctx, 'localisation', { target, ...r, preservationCheck: r.preserved ? 'NUMBERS_AND_OPERATORS_PRESERVED' : 'MISMATCH_REJECT_THIS_TRANSLATION', needsHumanTranslator: r.untranslated.length > 0 }, { basis: ['fixed glossary (EN/BN/ZH)'], requires: ['human-review'] });
}

export async function example() { return { text: 'Allow when amount <= cap. Local simulation only.', target: 'bn' }; }
