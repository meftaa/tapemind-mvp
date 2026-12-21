// Language switcher for the wallet pages (zh / en / bn), sharing the main site's saved choice
// ('tapemind_lang', default zh, ?lang= overrides). Only the page's fixed labels are translated.
// Wallet status, checks and confirmation details come from src/wallet and stay in English, so they
// match what the wallet extension shows; a note says so in zh and bn. Display only: this module
// never touches the wallet, the configuration or any transfer.

const STORAGE_KEY = 'tapemind_lang';
const SUPPORTED = ['zh', 'en', 'bn'];

const COMMON = {
  htmlLang: { zh: 'zh-CN', en: 'en', bn: 'bn' },
  skip: { zh: '跳到内容', en: 'Skip to content', bn: 'কনটেন্টে যান' },
  brandSub: { zh: '本地沙盒与验证器', en: 'Local sandbox and verifier', bn: 'স্থানীয় স্যান্ডবক্স ও যাচাইকারী' },
  navOverview: { zh: '概览与关卡', en: 'Overview and gates', bn: 'ওভারভিউ ও গেট' },
  navGroupWallet: { zh: '钱包', en: 'Wallet', bn: 'ওয়ালেট' },
  navTestnet: { zh: '测试网钱包', en: 'Testnet wallet', bn: 'টেস্টনেট ওয়ালেট' },
  navMainnet: { zh: '主网（已禁用）', en: 'Mainnet (disabled)', bn: 'মেইননেট (নিষ্ক্রিয়)' },
  navDocs: { zh: '钱包文档与 QA', en: 'Wallet docs and QA', bn: 'ওয়ালেট ডকস ও QA' },
  footMainnet: { zh: '主网转账：已禁用', en: 'Mainnet transfers: disabled', bn: 'মেইননেট ট্রান্সফার: নিষ্ক্রিয়' },
  noticeSep: { zh: '与电路验证相互独立。', en: 'Separate from circuit verification.', bn: 'সার্কিট যাচাই থেকে আলাদা।' },
  noticeBody: {
    zh: '本页面从不创建或持有钱包，也从不索要助记词、私钥或 keystore。你的钱包保管资产并完成每一次签名。不会自动或在后台发送任何内容。“已验证”仅表示所配置的来源在此链上列出了该确切地址；它不代表身份/KYC、法律身份，也不保证收款方可信。',
    en: null, // English uses the notice already written in the HTML (kept out of this file)
    bn: 'এই পেজ কখনো ওয়ালেট তৈরি বা ধরে রাখে না এবং কখনো সিড ফ্রেজ, প্রাইভেট কী বা কী-স্টোর চায় না। আপনার ওয়ালেটই সম্পদ রাখে এবং প্রতিটি স্বাক্ষর করে। স্বয়ংক্রিয়ভাবে বা ব্যাকগ্রাউন্ডে কিছুই পাঠানো হয় না। "যাচাইকৃত" মানে শুধু এই যে কনফিগার করা উৎস এই চেইনের জন্য ঠিক এই ঠিকানাটি তালিকাভুক্ত করেছে; এটি পরিচয়/KYC, আইনি অবস্থা বা প্রাপক বিশ্বাসযোগ্য হওয়ার নিশ্চয়তা নয়।',
  },
  statNetwork: { zh: '网络', en: 'Network', bn: 'নেটওয়ার্ক' },
  statToken: { zh: '代币', en: 'Token', bn: 'টোকেন' },
  statCheck: { zh: '收款地址检查', en: 'Recipient check', bn: 'প্রাপক যাচাই' },
  statSigning: { zh: '签名', en: 'Signing', bn: 'স্বাক্ষর' },
  valYourWallet: { zh: '你的钱包', en: 'Your wallet', bn: 'আপনার ওয়ালেট' },
  deltaSigning: { zh: 'TapeMind 从不自行签名或发送', en: 'TapeMind never signs or sends by itself', bn: 'TapeMind কখনো নিজে স্বাক্ষর বা পাঠায় না' },
  hConfig: { zh: '配置', en: 'Configuration', bn: 'কনফিগারেশন' },
  hWallet: { zh: '1. 连接钱包', en: '1. Connect a wallet', bn: '১. ওয়ালেট সংযুক্ত করুন' },
  walletHint: { zh: '钱包名称由浏览器扩展自行报告，本页面无法证明其真实性。', en: 'Wallet names are reported by the browser extension itself and cannot be proven by this page.', bn: 'ওয়ালেটের নাম ব্রাউজার এক্সটেনশন নিজেই জানায়; এই পেজ তা প্রমাণ করতে পারে না।' },
  walletLegend: { zh: '在此浏览器中找到的钱包', en: 'Wallets found in this browser', bn: 'এই ব্রাউজারে পাওয়া ওয়ালেট' },
  btnConnect: { zh: '连接所选钱包', en: 'Connect selected wallet', bn: 'নির্বাচিত ওয়ালেট সংযুক্ত করুন' },
  btnDisconnect: { zh: '断开连接', en: 'Disconnect', bn: 'সংযোগ বিচ্ছিন্ন করুন' },
  hSend: { zh: '2. 收款地址与金额', en: '2. Recipient and amount', bn: '২. প্রাপক ও পরিমাণ' },
  lblRecipient: { zh: '收款地址', en: 'Recipient address', bn: 'প্রাপকের ঠিকানা' },
  btnCheck: { zh: '检查收款地址', en: 'Check recipient', bn: 'প্রাপক যাচাই করুন' },
  btnPrepare: { zh: '查看转账', en: 'Review transfer', bn: 'ট্রান্সফার পর্যালোচনা' },
  hConfirm: { zh: '3. 确认', en: '3. Confirm', bn: '৩. নিশ্চিত করুন' },
  btnConfirm: { zh: '确认并打开我的钱包', en: 'Confirm and open my wallet', bn: 'নিশ্চিত করে আমার ওয়ালেট খুলুন' },
  btnCancel: { zh: '取消', en: 'Cancel', bn: 'বাতিল' },
  langNote: {
    zh: '钱包状态、检查结果和确认详情以英文显示，以便与你的钱包显示内容一致。',
    en: '',
    bn: 'ওয়ালেটের অবস্থা, যাচাইয়ের ফল ও নিশ্চিতকরণের বিবরণ ইংরেজিতে দেখানো হয়, যাতে আপনার ওয়ালেটের সাথে মেলে।',
  },
};

const BY_MODE = {
  testnet: {
    footSecond: { zh: '测试网转账：需用户确认', en: 'Testnet transfers: user-confirmed', bn: 'টেস্টনেট ট্রান্সফার: ব্যবহারকারী-নিশ্চিত' },
    title: { zh: '测试网钱包', en: 'Testnet wallet', bn: 'টেস্টনেট ওয়ালেট' },
    sub: {
      zh: '连接现有钱包，并在任何转账前检查 TMTEST（测试代币，非 BEM）收款地址',
      en: 'Connect an existing wallet and check a TMTEST (test token, NOT BEM) recipient before any transfer',
      bn: 'যেকোনো ট্রান্সফারের আগে একটি বিদ্যমান ওয়ালেট সংযুক্ত করুন এবং TMTEST (টেস্ট টোকেন, BEM নয়) প্রাপক যাচাই করুন',
    },
    badge: { zh: 'BSC 测试网 · 链 97', en: 'BSC Testnet · chain 97', bn: 'BSC টেস্টনেট · চেইন 97' },
    noticeLead: { zh: '仅限测试网。无真实资金，无主网。', en: 'Testnet only. No real funds, no mainnet.', bn: 'শুধু টেস্টনেট। কোনো আসল তহবিল নেই, মেইননেট নেই।' },
    noticeLeadBody: {
      zh: '请使用只持有测试代币的测试专用钱包账户。主网链 ID 会被拒绝。',
      en: 'Use a test-only wallet account holding only test tokens. Mainnet chain IDs are refused.',
      bn: 'শুধু টেস্ট টোকেন রাখা একটি টেস্ট-অনলি ওয়ালেট অ্যাকাউন্ট ব্যবহার করুন। মেইননেট চেইন আইডি প্রত্যাখ্যান করা হয়।',
    },
    stats: [
      [{ zh: 'BSC 测试网', en: 'BSC Testnet', bn: 'BSC টেস্টনেট' }, { zh: '仅链 ID 97；主网链 ID 会被拒绝', en: 'Chain ID 97 only; mainnet chain IDs are refused', bn: 'শুধু চেইন আইডি 97; মেইননেট চেইন আইডি প্রত্যাখ্যাত' }],
      [{ zh: 'TMTEST', en: 'TMTEST', bn: 'TMTEST' }, { zh: '无价值的测试代币，8 位小数。非 BEM', en: 'Test token with no value, 8 decimals. NOT BEM', bn: 'মূল্যহীন টেস্ট টোকেন, ৮ দশমিক। BEM নয়' }],
      [{ zh: '签名白名单', en: 'Signed allowlist', bn: 'স্বাক্ষরিত অনুমোদন-তালিকা' }, { zh: '所有者签名的名单，每次转账前实时检查', en: 'Owner-signed list, checked live before every transfer', bn: 'মালিকের স্বাক্ষরিত তালিকা, প্রতিটি ট্রান্সফারের আগে সরাসরি যাচাই' }],
    ],
    amount: { zh: '金额（TMTEST，测试代币 - 非 BEM）', en: 'Amount (TMTEST, test token - NOT BEM)', bn: 'পরিমাণ (TMTEST, টেস্ট টোকেন - BEM নয়)' },
    foot: {
      zh: 'TapeMind 钱包页面。社区工具，与 TapeOut 无隶属关系。仅限 BSC 测试网：由用户确认、钱包签名的 TMTEST 测试代币（非 BEM）转账。无审计背书。',
      en: 'TapeMind wallet page. Community tool, not affiliated with TapeOut. BSC Testnet only: user-confirmed, wallet-signed transfers of the TMTEST test token (NOT BEM). No audit claims.',
      bn: 'TapeMind ওয়ালেট পেজ। কমিউনিটি টুল, TapeOut-এর সাথে সম্পর্কিত নয়। শুধু BSC টেস্টনেট: ব্যবহারকারী-নিশ্চিত, ওয়ালেট-স্বাক্ষরিত TMTEST টেস্ট টোকেন (BEM নয়) ট্রান্সফার। কোনো অডিট দাবি নেই।',
    },
  },
  mainnet: {
    footSecond: { zh: '主网钱包：仅检查', en: 'Mainnet wallet: check only', bn: 'মেইননেট ওয়ালেট: শুধু যাচাই' },
    title: { zh: '主网钱包', en: 'Mainnet wallet', bn: 'মেইননেট ওয়ালেট' },
    sub: {
      zh: '连接现有钱包，并在任何转账前检查 BEM 收款地址',
      en: 'Connect an existing wallet and check a BEM recipient before any transfer',
      bn: 'যেকোনো ট্রান্সফারের আগে একটি বিদ্যমান ওয়ালেট সংযুক্ত করুন এবং BEM প্রাপক যাচাই করুন',
    },
    badge: { zh: '主网 · 转账已禁用', en: 'Mainnet · transfers disabled', bn: 'মেইননেট · ট্রান্সফার নিষ্ক্রিয়' },
    noticeLead: { zh: '主网转账已禁用。', en: 'Mainnet transfers are disabled.', bn: 'মেইননেট ট্রান্সফার নিষ্ক্রিয়।' },
    noticeLeadBody: {
      zh: '本页面可以连接钱包并检查收款地址，但无法准备或发送任何转账。',
      en: 'This page can connect a wallet and check a recipient, but no transfer can be prepared or sent.',
      bn: 'এই পেজ ওয়ালেট সংযুক্ত করে প্রাপক যাচাই করতে পারে, কিন্তু কোনো ট্রান্সফার প্রস্তুত বা পাঠানো যায় না।',
    },
    stats: [
      [{ zh: '主网', en: 'Mainnet', bn: 'মেইননেট' }, { zh: '代码中已禁用转账', en: 'Transfers disabled in code', bn: 'কোডে ট্রান্সফার নিষ্ক্রিয়' }],
      [{ zh: 'BEM', en: 'BEM', bn: 'BEM' }, { zh: '未配置转账', en: 'Not configured for transfers', bn: 'ট্রান্সফারের জন্য কনফিগার করা নেই' }],
      [{ zh: '只读', en: 'Read-only', bn: 'শুধু-পঠন' }, { zh: '仅检查；无法发送任何内容', en: 'Checks only; nothing can be sent', bn: 'শুধু যাচাই; কিছুই পাঠানো যায় না' }],
    ],
    amount: { zh: '金额（BEM）', en: 'Amount (BEM)', bn: 'পরিমাণ (BEM)' },
    foot: {
      zh: 'TapeMind 钱包页面。社区工具，与 TapeOut 无隶属关系。主网转账已禁用。无审计背书。',
      en: 'TapeMind wallet page. Community tool, not affiliated with TapeOut. Mainnet transfers are disabled. No audit claims.',
      bn: 'TapeMind ওয়ালেট পেজ। কমিউনিটি টুল, TapeOut-এর সাথে সম্পর্কিত নয়। মেইননেট ট্রান্সফার নিষ্ক্রিয়। কোনো অডিট দাবি নেই।',
    },
  },
};

const ORIGINAL_NOTICE = new WeakMap();

export const WALLET_I18N = Object.freeze({ COMMON, BY_MODE, STORAGE_KEY, SUPPORTED });

function resolveLang(doc, win) {
  try {
    const q = new URLSearchParams(win.location.search).get('lang');
    if (q && SUPPORTED.includes(q.toLowerCase())) return q.toLowerCase();
  } catch { /* ignore */ }
  try {
    const saved = win.localStorage.getItem(STORAGE_KEY);
    if (saved && SUPPORTED.includes(saved)) return saved;
  } catch { /* ignore */ }
  return 'zh';
}

/** Apply one language to the wallet page's fixed labels. Exported for tests. */
export function applyWalletLanguage(doc, lang) {
  const mode = doc.body?.dataset?.walletMode === 'testnet' ? 'testnet' : 'mainnet';
  const M = BY_MODE[mode];
  const pick = (entry) => entry[lang] ?? entry.en;
  const set = (sel, entry) => { const el = doc.querySelector(sel); if (el) el.textContent = pick(entry); };

  doc.documentElement.lang = pick(COMMON.htmlLang);
  set('.skip', COMMON.skip);
  set('.brand-sub', COMMON.brandSub);
  const groups = doc.querySelectorAll('.nav-group-label');
  if (groups[1]) groups[1].textContent = pick(COMMON.navGroupWallet);
  set('a.nav-btn[href="/"] > span', COMMON.navOverview);
  set('#nav-wallet-testnet > span:first-of-type', COMMON.navTestnet);
  set('#nav-wallet-mainnet > span:first-of-type', COMMON.navMainnet);
  set('#nav-wallet-docs > span:first-of-type', COMMON.navDocs);
  const foot = doc.querySelectorAll('.sidebar-foot > div');
  if (foot[0]) foot[0].textContent = pick(COMMON.footMainnet);
  if (foot[1]) foot[1].textContent = pick(M.footSecond);
  set('#pageTitle', M.title);
  set('.topbar .page-sub', M.sub);
  set('.mode-badge.sandbox', M.badge);

  const notice = doc.querySelector('.disclaimer-bar');
  if (notice && !ORIGINAL_NOTICE.has(doc)) ORIGINAL_NOTICE.set(doc, [...notice.childNodes].map((n) => n.cloneNode(true)));
  if (notice && lang === 'en') notice.replaceChildren(...ORIGINAL_NOTICE.get(doc).map((n) => n.cloneNode(true)));
  else if (notice) {
    const lead = doc.createElement('strong'); lead.textContent = pick(M.noticeLead);
    const sep = doc.createElement('strong'); sep.textContent = pick(COMMON.noticeSep);
    notice.replaceChildren(lead, doc.createTextNode(` ${pick(M.noticeLeadBody)} `), sep, doc.createTextNode(` ${pick(COMMON.noticeBody)}`));
  }

  const labels = doc.querySelectorAll('.grid-stats .stat-label');
  const values = doc.querySelectorAll('.grid-stats .stat-value');
  const deltas = doc.querySelectorAll('.grid-stats .stat-delta');
  [COMMON.statNetwork, COMMON.statToken, COMMON.statCheck, COMMON.statSigning].forEach((e, i) => { if (labels[i]) labels[i].textContent = pick(e); });
  M.stats.forEach(([v, d], i) => { if (values[i]) values[i].textContent = pick(v); if (deltas[i]) deltas[i].textContent = pick(d); });
  if (values[3]) values[3].textContent = pick(COMMON.valYourWallet);
  if (deltas[3]) deltas[3].textContent = pick(COMMON.deltaSigning);

  set('#h-config', COMMON.hConfig);
  set('#h-wallet', COMMON.hWallet);
  set('#walletHint', COMMON.walletHint);
  set('#walletList > legend', COMMON.walletLegend);
  set('#btnConnect', COMMON.btnConnect);
  set('#btnDisconnect', COMMON.btnDisconnect);
  set('#h-send', COMMON.hSend);
  set('label[for="recipient"]', COMMON.lblRecipient);
  set('label[for="amount"]', M.amount);
  set('#btnCheck', COMMON.btnCheck);
  set('#btnPrepare', COMMON.btnPrepare);
  set('#h-confirm', COMMON.hConfirm);
  set('#btnConfirm', COMMON.btnConfirm);
  set('#btnCancel', COMMON.btnCancel);
  set('.foot > span', M.foot);

  if (doc.body?.dataset?.walletHold === 'review') {
    const label = {en:'Wallet paused', zh:'钱包已暂停', bn:'ওয়ালেট স্থগিত'};
    const reason = {
      en:'Wallet access is paused during review of a site warning. Do not connect or sign.',
      zh:'正在核查网站警告，钱包已暂停使用。请勿连接钱包或签名。',
      bn:'সাইটের সতর্কতা পর্যালোচনা করা হচ্ছে। ওয়ালেট সংযোগ বা স্বাক্ষর করবেন না।',
    };
    if (foot[1]) foot[1].textContent = pick(label);
    set('#cfgBadge', label);
    set('#cfgStatus', reason);
    set('.topbar .page-sub', reason);
  }
  const note = doc.getElementById('langNote');
  if (note) { note.textContent = pick(COMMON.langNote); note.hidden = !note.textContent; }

  for (const btn of doc.querySelectorAll('.lang-btn')) {
    const active = btn.dataset.lang === lang;
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.classList.toggle('is-active', active);
  }
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  let lang = resolveLang(document, window);
  applyWalletLanguage(document, lang);
  for (const btn of document.querySelectorAll('.lang-btn')) {
    btn.addEventListener('click', () => {
      if (!SUPPORTED.includes(btn.dataset.lang)) return;
      lang = btn.dataset.lang;
      try { window.localStorage.setItem(STORAGE_KEY, lang); } catch { /* ignore */ }
      applyWalletLanguage(document, lang);
    });
  }
}
