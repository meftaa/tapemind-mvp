import { toolsForReport } from './public-inspector.js';
import { cycle } from '../core/live-cycle.js';
import { icon } from './icons.js';

export function mountReview(t) {
  const panel = document.createElement('article');
  panel.className = 'tm-inspection';
  panel.id = 'bsc-inspection';
  const add = (parent, kind, text) => {
    const e = document.createElement(kind);
    e.textContent = text;
    parent.append(e);
    return e;
  };
  const btn = (parent, text, action, name) => {
    const b = add(parent, 'button', text);
    b.type = 'button';
    b.onclick = action;
    b.prepend(icon(name));
    return b;
  };
  const attach = () => {
    const tab = location.hash.slice(1) || 'tab-overview';
    if (
      [
        'tab-overview',
        'tab-demo',
        'tab-gate3',
        'tab-gate4',
        'tab-gate5',
        'tab-ready',
      ].includes(tab)
    ) {
      document.getElementById(tab.replace('tab-', 'panel-')).prepend(panel);
    }
  };
  for (const num of [3,4]){
    const grid=document.querySelector('#panel-gate'+num+' > .grid');
    if (!grid) continue;
    const details=document.createElement('details');
    details.className='ci-sandbox';
    add(details,'summary',t('Optional sandbox exercises','可选沙盒练习','ঐচ্ছিক স্যান্ডবক্স অনুশীলন'));
    grid.before(details);details.append(grid);
  }
  attach();
  window.addEventListener('hashchange', attach);
  add(panel, 'small', 'BSC / 56    ·    POPCOUNT8    ·    #3151');
  add(
    panel,
    'h2',
    t('Live circuit review', '实时电路核查', 'লাইভ সার্কিট যাচাই'),
  );
  add(
    panel,
    'p',
    t(
      'Read 256 inputs on each of two public nodes. The Guardian controls a local reference export only. The examples below run separately.',
      '在两个公共节点上分别验证 256 个输入。守护仅控制本地参考表导出。下方示例独立运行。',
      'দুইটি পাবলিক নোডে ২৫৬টি করে ইনপুট পরীক্ষা করুন। গার্ডিয়ান শুধু স্থানীয় রেফারেন্স রপ্তানি নিয়ন্ত্রণ করে। নিচের উদাহরণগুলো আলাদা।',
    ),
  );
  add(panel, 'p', 'bsc-dataseed.bnbchain.org  ·  bsc-rpc.publicnode.com');
  const own = add(
    panel,
    'a',
    t(
      'Check another BSC processor and circuit →',
      '检查其他 BSC 处理器和电路 →',
      'অন্য BSC প্রসেসর ও সার্কিট যাচাই →',
    ),
  );
  own.href = '#tab-verify';
  const row = add(panel, 'div', '');
  row.className = 'tm-inspect-actions';
  const state = add(
    panel,
    'p',
    t(
      'No live review in this session.',
      '尚未检查。',
      'এই সেশনে এখনো যাচাই হয়নি।',
    ),
  );
  state.setAttribute('role', 'status');
  const results = add(panel, 'div', '');
  let control, job, expiry;
  function save(value, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
    );
    a.download = name + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  function lock() {
    clearTimeout(expiry);
    control?.abort();
    job = null;
    start.disabled = false;
    stop.disabled = true;
    results.replaceChildren();
    state.textContent = t(
      'Stopped. Reference locked.',
      '已停止，参考表已锁定。',
      'বন্ধ। রেফারেন্স লক করা হয়েছে।',
    );
  }
  const start = btn(
    row,
    t('Run live review', '开始核查', 'যাচাই শুরু'),
    async () => {
      lock();
      const current = (control = new AbortController());
      start.disabled = true;
      stop.disabled = false;
      state.textContent = '…';
      const timer = setTimeout(() => {
        if (control === current) {
          lock();
          state.textContent = 'TIMEOUT · BLOCKED';
        }
      }, 180000);
      try {
        const response = await fetch('/examples/specs/spend-cap.json', {
          signal: current.signal,
        });
        if (!response.ok) throw Error('Arena spec unavailable');
        const next = await cycle(await response.json(), {
          signal: current.signal,
          onStep: (label) => {
            if (!current.signal.aborted) state.textContent = label + ' …';
          },
        });
        if (current.signal.aborted) return;
        job = next;
        const { record } = next;
        const { review, guardian, arena, replay } = record;
        const first = review.reports[0];
        state.textContent =
          review.status +
          ' · ' +
          t('Local reference', '本地参考', 'স্থানীয় রেফারেন্স') +
          ' · ' +
          guardian.outcome +
          ' · ' +
          record.createdAt;
        const card = (label, value) => {
          const div = add(results, 'div', '');
          add(div, 'strong', label);
          add(div, 'p', value);
        };
        card(
          'G0 · BSC',
          review.block
            ? '#' + review.block.number + ' · ' + review.block.hash
            : review.status,
        );
        card(
          'G1 · POPCOUNT8',
          review.reports
            .map(
              (r) =>
                r?.chain?.rpc +
                ' · ' +
                r?.method?.coverage?.checked +
                '/256 · ' +
                r?.result?.status,
            )
            .join('\n') || 'UNKNOWN',
        );
        card(
          'G1 · Watch',
          review.watch
            ? review.watch.overall + ' · #' + review.watch.observed.blockNumber
            : 'UNKNOWN',
        );
        card(
          'G2 · LOCAL ONLY — NOT TAPED OUT',
          arena.candidates
            .map((c) => c.id + ' · ' + (c.passed ? '256/256' : 'FAIL'))
            .join('\n'),
        );
        card(
          'G3 · Guardian / reference export',
          guardian.outcome +
            '\n' +
            guardian.checks
              .map((c) => (c.passed ? '✓ ' : '× ') + c.id)
              .join('   '),
        );
        if (first?.implementation)
          card(
            'Factory · observed / pinned',
            first.implementation.factoryImplementation +
              '\n' +
              first.implementation.factoryImplementationListed,
          );
        for (const reason of review.watch?.checks ?? []) {
          if (['FAIL', 'WARNING', 'UNKNOWN'].includes(reason.state))
            card(reason.label, reason.detail);
        }
        card(
          'G4 · Local replay',
          replay
            ? replay.checked + ' · ' + replay.mismatches.length + ' mismatches'
            : 'UNKNOWN',
        );
        card('G5 · ' + guardian.proposal.action, guardian.proposal.detail);
        const details = add(results, 'details', '');
        add(
          details,
          'summary',
          t('Readiness for this BSC run', '本次核查结果', 'এই পরীক্ষার প্রস্তুতি') +
            ' · ' +
            record.readiness.blockers.length,
        );
        for (const item of record.readiness.items) {
          add(details, 'strong', item.state + ' · ' + item.label);
          add(details, 'p', item.detail);
        }
        for (const err of review.errors) card('RPC', err);
        if (review.status === 'MATCH')
          toolsForReport(
            results,
            review.reports[1],
            review.watch,
            t,
            current.signal,
          );
        const actions = add(results, 'div', '');
        actions.className = 'tm-inspect-actions';
        btn(
          actions,
          t('Export inspection', '导出核查记录', 'রিপোর্ট ডাউনলোড'),
          () => save(record, 'tapemind-inspection'),
          'download',
        );
        const ref = btn(
          actions,
          t('Export reference', '导出参考表', 'রেফারেন্স ডাউনলোড'),
          async () => {
            ref.disabled = true;
            try {
              const v = await next.reference();
              if (job === next && !current.signal.aborted)
                save(v, 'local-reference');
            } catch {
              state.textContent = 'BLOCKED';
            }
          },
          'save',
        );
        ref.disabled = !record.referenceEligible;
        if (record.referenceEligible)
          expiry = setTimeout(
            () => {
              ref.disabled = true;
              state.textContent = 'EXPIRED · BLOCKED';
            },
            Math.max(0, review.block.timestamp * 1000 + 120000 - Date.now()),
          );
      } catch (error) {
        if (!current.signal.aborted) {
          lock();
          state.textContent = 'BLOCKED · ' + error.message;
        }
      } finally {
        clearTimeout(timer);
        if (current === control) start.disabled = false;
      }
    },
    'verify',
  );
  start.className = 'primary';
  const stop = btn(
    row,
    t('Stop & lock', '停止并锁定', 'বন্ধ ও লক'),
    lock,
    'gate3',
  );
  stop.disabled = true;
  window.addEventListener('pagehide', lock);
}
