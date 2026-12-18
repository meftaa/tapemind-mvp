// Role 12 — Translator (P1, LLM-assisted -> deterministic rule-based proposer, sandbox + human control).
// English, Bangla or Chinese goal -> DRAFT tapemind-policy/1 plus clarifying questions. It never certifies its
// own translation: a named human must approve the policy before the Architect builds from it.
import { propose } from '../_shared.js';
import { normalizePolicy } from '../../circuit/policy.js';

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const FW_DIGITS = '０１２３４５６７８９';
export const toAsciiDigits = (s) => s
  .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
  .replace(/[０-９]/g, (d) => String(FW_DIGITS.indexOf(d)));
const OPS = [
  ['<=', /(at most|not more than|no more than|up to|less than or equal to|<=|≤|এর বেশি না|বেশি নয়|কম বা সমান|সর্বোচ্চ|不超过|不大于|最多|至多|小于等于|小于或等于|不高于)/i],
  ['>=', /(at least|greater than or equal to|>=|≥|কমপক্ষে|অন্তত|至少|不少于|大于等于|大于或等于|不低于)/i],
  ['<', /(less than|below|under|<|এর কম|কম|小于|低于|少于)/i],
  ['>', /(more than|above|greater than|over|>|এর বেশি|বেশি|大于|高于|超过|多于)/i],
  ['==', /(exactly|equal to|==|ঠিক|等于|正好|恰好)/i],
];
const AMOUNT = /(amount|payment|spend|transfer|পরিমাণ|টাকা|পেমেন্ট|খরচ|金额|付款|支付|转账|花费|消费|数额)/i;
const CAP = /(cap|limit|budget|সীমা|বাজেট|লিমিট|上限|限额|额度|预算|限制)/i;
const FLAG = /(approved|whitelisted|allow-?listed|verified recipient|অনুমোদিত|已批准|已授权|白名单|允许列表|已验证收款人)/i;

export function parseGoal(goal) {
  const raw = String(goal ?? '');
  const text = toAsciiDigits(raw).trim();
  const language = /[ঀ-৿]/.test(raw) ? 'bn' : (/[\u4e00-\u9fff]/.test(raw) ? 'zh' : 'en');
  const zh = language === 'zh';
  const questions = [];
  const nums = (text.match(/\d+/g) ?? []).map(Number);
  const op = OPS.find(([, re]) => re.test(text))?.[0] ?? null;
  const hasAmount = AMOUNT.test(text); const hasCap = CAP.test(text); const hasFlag = FLAG.test(text);
  if (!text) questions.push(zh ? '电路应该做出什么判断？请描述规则。' : 'What should the circuit decide? Please describe the rule.');
  if (!hasAmount) questions.push(zh ? '需要检查哪个数值（例如支付金额）？' : 'Which value is being checked (for example the payment amount)?');
  if (!op) questions.push(zh ? '该数值应如何比较：不超过、小于、至少还是等于？' : 'How should the value compare: at most, less than, at least or exactly?');
  const tooBig = nums.find((n) => n > 255);
  if (tooBig !== undefined) questions.push(zh ? `${tooBig} 超过 255（该策略格式支持穷举检查的最大值）。应改用什么更小的单位？` : `${tooBig} is above 255, the largest value this policy format supports exhaustively. Which smaller unit should be used?`);
  questions.push(zh ? '这些数值使用什么单位？比较双方是否使用相同单位？' : 'What unit are the values in, and are both sides in the same unit?');
  questions.push(zh ? '如果数值缺失、超出范围或过期，调用方是否应拒绝并升级给人工处理？（默认：是）' : 'If a value is missing, out of range or stale, should the caller deny and escalate to a human? (default: yes)');
  if (!hasAmount || !op || tooBig !== undefined || !text) return { language, draft: null, questions, text };
  const max = Math.max(15, ...nums);
  const width = Math.max(4, Math.ceil(Math.log2(max + 1)));
  const inputs = [{ name: 'amount', width, unit: 'units' }];
  const rules = [];
  if (hasCap && !nums.length) { inputs.push({ name: 'cap', width, unit: 'units' }); rules.push({ left: 'amount', op, right: 'cap' }); }
  else if (nums.length) rules.push({ left: 'amount', op, const: nums[0] });
  else { questions.push(zh ? '上限是固定数字还是第二个输入字段（cap）？' : 'Is the limit a fixed number or a second input (cap)?'); return { language, draft: null, questions, text }; }
  if (hasFlag) { inputs.push({ name: 'approved', kind: 'flag' }); rules.push({ flag: 'approved' }); }
  const draft = { format: 'tapemind-policy/1', name: 'Draft policy from goal', goal: String(goal).slice(0, 1000), language, inputs, rules, combine: 'all', output: 'allow', assumptions: ['Translated by rule-based templates; a human must check every number and operator.'] };
  let normalized = null; let error = null;
  try { normalized = normalizePolicy(draft); } catch (e) { error = e.message; questions.push(`The draft does not fit the format: ${e.message}`); }
  return { language, draft: normalized, questions, text, error };
}

export async function run(input, ctx) {
  const r = parseGoal(input.goal);
  ctx.log('translation_draft', { language: r.language, drafted: Boolean(r.draft), questions: r.questions.length });
  return propose(ctx, 'policy-draft', { detectedLanguage: r.language, draftPolicy: r.draft, clarifyingQuestions: r.questions, certified: false }, { basis: ['rule-based templates (EN/BN/ZH)'], requires: ['named-human-policy-approval'] });
}

export async function example() { return { goal: 'Allow a payment only when the amount is at most the cap' }; }
