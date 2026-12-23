import { lookup, confirmHeader } from '../core/public-inspector.js';
import { readinessChecklist } from '../core/readiness.js';
import { icon } from './icons.js';
const $ = (id) => document.getElementById(id);
function add(root, tag, text = '', cls = '') {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  root.append(el);
  return el;
}
function action(root, title, key, fn) {
  const button = add(root, 'button', title, 'secondary');
  button.type = 'button';
  button.prepend(icon(key));
  button.onclick = fn;
  return button;
}
function row(parent, title, value) {
  const line = add(parent, 'div', '', 'ci-line');
  add(line, 'span', title);
  add(line, 'b', String(value ?? '—'));
  return line;
}
function blockLink(parent, number, chain) {
  if (chain !== 56 || !Number.isSafeInteger(number)) return;
  const a = add(parent, 'a', 'BscScan · #' + number + ' ↗');
  a.href = 'https://bscscan.com/block/' + number;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
}
function output(root) {
  const box = add(root, 'div', '', 'ci-output');
  box.setAttribute('role', 'status');
  return box;
}
function save(value, filename) {
  const a = document.createElement('a');
  a.download = filename + '.json';
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function pending(el) {
  el.textContent = '…';
}
function failure(box, error) {
  box.textContent =
    'Unavailable · ' + String(error?.message || 'Read failed').slice(0, 240);
}
export function chainBar(parent, t) {
  const button = action(
    parent,
    t('BSC block', 'BSC 区块', 'BSC ব্লক'),
    'radar',
    async () => {
      button.disabled = true;
      pending(info);
      try {
        const res = await fetch('/api/chain-head', {
          cache: 'no-store',
          signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) throw Error('No current block');
        const { block, chainId, source } = await res.json();
        if (
          !/^0x[0-9a-f]{64}$/i.test(block?.hash) ||
          chainId !== 56 ||
          !Number.isSafeInteger(block?.number) ||
          Math.abs(Date.now() / 1000 - block.timestamp) > 120 ||
          !Number.isSafeInteger(block.timestamp)
        )
          throw Error('Stale block');
        info.replaceChildren();
        add(info, 'small', 'BNB Smart Chain · 56 · ' + source);
        row(info, t('Block', '区块', 'ব্লক'), block.number);
        row(info, 'UTC', new Date(block.timestamp * 1000).toISOString());
        row(info, 'Hash', block.hash);
        blockLink(info, block.number, 56);
        add(
          info,
          'p',
          t(
            'Recent observation only. Verify a circuit separately.',
            '仅为近期区块信息。电路需要单独验证。',
            'সাম্প্রতিক ব্লক। সার্কিট আলাদাভাবে যাচাই করুন।',
          ),
        );
      } catch (e) {
        failure(info, e);
      } finally {
        button.disabled = false;
      }
    },
  );
  button.classList.add('ci-head');
  button.setAttribute('aria-label', button.textContent);
  const info = output(parent);
  info.classList.add('ci-head-result');
  info.hidden = true;
  const invoke = button.onclick;
  button.onclick = () => {
    info.hidden = false;
    invoke();
  };
}
export function toolsForReport(root, report, watch, t, signal) {
  const card = add(root, 'section', '', 'ci-summary');
  const { chain, subject, circuit } = report;
  add(
    card,
    'small',
    chain.network +
      '  /  ' +
      chain.reportedChainId +
      '  ·  #' +
      subject.circuitId,
  );
  add(
    card,
    'h3',
    report.spec.name +
      ' · ' +
      report.method.coverage.checked +
      '/' +
      report.method.coverage.total,
  );
  row(card, t('Processor', '处理器', 'প্রসেসর'), subject.processor);
  row(
    card,
    t('Verified block', '验证区块', 'যাচাই করা ব্লক'),
    chain.block.number,
  );
  row(card, 'UTC', chain.block.time);
  row(card, 'Hash', chain.block.hash);
  blockLink(card, chain.block.number, chain.reportedChainId);
  row(card, t('Circuit owner', '电路所有者', 'সার্কিটের মালিক'), circuit.owner);
  row(
    card,
    t('Inputs / outputs / gates', '输入 / 输出 / 门', 'ইনপুট / আউটপুট / গেট'),
    [circuit.nIn, circuit.nOut, circuit.gateCount].join(' / '),
  );
  row(card, 'SHA-256', report.netlist.sha256);
  const blockers = readinessChecklist(report, watch).blockers;
  row(
    card,
    'Guardian · ' + t('readiness only', '仅就绪检查', 'প্রস্তুতি মাত্র'),
    blockers.length ? 'BLOCKED · ' + blockers.join(' · ') : 'REVIEW REQUIRED',
  );
  for (const warning of report.warnings) add(card, 'p', warning, 'ci-warning');
  const pin = action(
    card,
    t('Check block hash', '核对区块哈希', 'ব্লক হ্যাশ যাচাই'),
    'verify',
    async () => {
      pin.disabled = true;
      pending(check);
      try {
        const b = await confirmHeader(report, { signal });
        check.textContent =
          'MATCH · #' +
          b.number +
          ' · ' +
          b.url +
          (b.sameSource ? ' · same endpoint' : '') +
          ' · header only';
      } catch (e) {
        failure(check, e);
      } finally {
        pin.disabled = false;
      }
    },
  );
  const check = output(card);
  if (chain.key === 'bsc') {
    const box = add(card, 'div', '', 'ci-part');
    add(
      box,
      'h3',
      t('Circuit gas estimate', '电路 Gas 估算', 'সার্কিট গ্যাসের হিসাব'),
    );
    add(
      box,
      'p',
      t(
        'One eval call using the verified block and a current gas price. Checking costs no on-chain fee.',
        '按验证区块和当前 Gas 价格估算一次 eval。查询无需支付链上费用。',
        'যাচাই করা ব্লকে একটি eval কল ও বর্তমান গ্যাস দরের হিসাব। পড়ার জন্য অনচেইন ফি নেই।',
      ),
    );
    const max = 2 ** circuit.nIn - 1;
    const label = add(
      box,
      'label',
      t('Decimal input', '十进制输入', 'দশমিক ইনপুট') + ' · 0–' + max,
    );
    const input = add(label, 'input', '', 'ci-input');
    input.inputMode = 'numeric';
    input.value = '0';
    input.maxLength = 5;
    let serial = 0,
      task;
    const quote = action(
      box,
      t('Estimate gas', '估算 Gas', 'গ্যাস হিসাব করুন'),
      'activity',
      async () => {
        const turn = ++serial;
        quote.disabled = true;
        pending(result);
        task = new AbortController();
        try {
          const { estimateCircuitGas } = await import('../core/circuit-gas.js');
          const gas = await estimateCircuitGas({
            report,
            input: input.value,
            signal: AbortSignal.any([signal, task.signal]),
          });
          if (turn !== serial || signal.aborted) return;
          result.replaceChildren();
          row(result, 'IN → OUT', gas.input + ' → ' + gas.output);
          row(result, 'Gas × wei', gas.gasUnits + ' × ' + gas.gasPriceWei);
          row(
            result,
            t('Estimated fee', '预估费用', 'আনুমানিক ফি'),
            gas.estimatedFeeBnb + ' BNB',
          );
          row(result, 'UTC', gas.quotedAt);
          row(result, 'RPC', gas.rpc);
          add(result, 'p', gas.notice);
          action(
            result,
            t('Save quote', '保存估算', 'হিসাব সংরক্ষণ'),
            'download',
            () => save(gas, 'tapemind-gas-' + gas.blockNumber),
          );
        } catch (e) {
          if (turn === serial) failure(result, e);
        } finally {
          if (turn === serial) quote.disabled = false;
        }
      },
    );
    quote.classList.add('ci-gas');
    const result = output(box);
    input.oninput = () => {
      serial++;
      task?.abort();
      quote.disabled = false;
      result.replaceChildren();
    };
  }
  const rsi = add(card, 'div', '', 'ci-part');
  add(
    rsi,
    'h3',
    t('RSI · Circuit improvement', 'RSI · 电路改进', 'RSI · সার্কিট উন্নয়ন'),
  );
  add(
    rsi,
    'p',
    t(
      'Compare local NAND designs and recheck every input. Suggestions cannot change a deployed circuit.',
      '本地对比与非门设计，复核全部输入。建议不会修改已部署电路。',
      'স্থানীয় ডিজাইনের প্রতিটি ইনপুট যাচাই করুন। প্রস্তাব প্রকাশিত সার্কিট বদলাবে না।',
    ),
  );
  const improve = action(
    rsi,
    t('Run RSI', '运行 RSI', 'RSI চালান'),
    'gate5',
    async () => {
      improve.disabled = true;
      pending(proposal);
      try {
        const { proposeRSI } = await import('../core/circuit-rsi.js');
        const plan = await proposeRSI({ report, watch });
        if (signal.aborted) return;
        proposal.replaceChildren();
        add(proposal, 'b', plan.status + ' · ' + plan.summary);
        if (plan.before && plan.after) {
          row(proposal, 'NAND', plan.before.gates + ' → ' + plan.after.gates);
          row(proposal, 'Depth', plan.before.depth + ' → ' + plan.after.depth);
        }
        row(
          proposal,
          t('Inputs checked', '输入检查数', 'পরীক্ষিত ইনপুট'),
          plan.checked,
        );
        for (const w of plan.warnings) add(proposal, 'p', w, 'ci-warning');
        if (plan.candidate)
          action(
            proposal,
            t('Export local proposal', '导出本地建议', 'স্থানীয় প্রস্তাব সংরক্ষণ'),
            'download',
            () => save(plan, 'tapemind-rsi-' + chain.block.number),
          );
      } catch (e) {
        failure(proposal, e);
      } finally {
        improve.disabled = false;
      }
    },
  );
  improve.classList.add('ci-rsi');
  const proposal = output(rsi);
  return card;
}

export function mountInspector(t) {
  const form = $('verifyForm');
  const find = document.createElement('div');
  find.className = 'ci-find chain-only';
  $('circuitId').closest('.row2').after(find);
  const search = action(
    find,
    t('Check address & circuit', '检查地址和电路', 'ঠিকানা ও সার্কিট যাচাই'),
    'search',
    async () => {
      invalidate();
      const task = (controller = new AbortController());
      pending(info);
      search.disabled = true;
      try {
        const data = await lookup({
          network: $('network').value,
          address: $('processor').value,
          id: $('circuitId').value,
          signal: task.signal,
        });
        if (task.signal.aborted) return;
        info.replaceChildren();
        row(info, data.network, '#' + data.block.number);
        row(
          info,
          t('Registered processor', '已注册处理器', 'নিবন্ধিত প্রসেসর'),
          data.registered ? 'YES' : 'NO',
        );
        row(info, 'Code hash', data.codeHash || 'No bytecode');
        if (data.info)
          row(
            info,
            '#' + data.circuitId + ' · IN / OUT / Gates',
            [data.info.nIn, data.info.nOut, data.info.gateCount].join(' / '),
          );
        if (data.reverted)
          add(
            info,
            'p',
            t(
              'Circuit lookup reverted. Check the ID.',
              '电路读取失败，请核对编号。',
              'সার্কিট আইডি যাচাই করুন।',
            ),
          );
        if (!data.registered)
          add(
            info,
            'p',
            t(
              'Use a registered TapeOut processor to verify a circuit.',
              '请使用注册的 TapeOut 处理器。',
              'নিবন্ধিত TapeOut প্রসেসর প্রয়োজন।',
            ),
          );
        blockLink(info, data.block.number, data.chainId);
      } catch (e) {
        if (!task.signal.aborted) failure(info, e);
      } finally {
        if (task === controller) search.disabled = false;
      }
    },
  );
  search.id = 'check-processor';
  add(
    find,
    'p',
    t(
      'Public default node · Leave ID blank for address only. This check does not verify behavior.',
      '默认公共节点 · 仅查地址时留空编号。此检查不验证行为。',
      'পাবলিক নোড · শুধু ঠিকানার জন্য আইডি খালি রাখুন। এটি আচরণ যাচাই করে না।',
    ),
  );
  const info = output(find);
  let controller, tools, report;
  function invalidate() {
    controller?.abort();
    search.disabled = false;
    info.replaceChildren();
  }
  for (const type of ['input', 'change'])
    form.addEventListener(type, invalidate);
  const panel = add($('resultCard'), 'div');
  panel.id = 'ci-report';
  const history = add($('watchResult').parentElement, 'div');
  function render(watch) {
    tools?.abort();
    tools = new AbortController();
    panel.replaceChildren();
    history.replaceChildren();
    if (!report) return;
    toolsForReport(panel, report, watch, t, tools.signal);
    if (watch) {
      row(history, 'G1 · #' + watch.target.circuitId, watch.overall);
      if (watch.observed?.blockNumber)
        blockLink(
          history,
          watch.observed.blockNumber,
          report.chain.reportedChainId,
        );
      const a = add(
        history,
        'a',
        t('Review gas & RSI →', '查看 Gas 和 RSI →', 'গ্যাস ও RSI দেখুন →'),
      );
      a.href = '#tab-verify';
      a.onclick = () =>
        setTimeout(() => panel.scrollIntoView({ block: 'start' }), 150);
    }
  }
  window.addEventListener('tm-verification', (e) => {
    invalidate();
    report = e.detail;
    render(null);
  });
  window.addEventListener('tm-observation', (e) => render(e.detail));
}
