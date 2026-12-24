(() => {
  const root = document.documentElement;
  const screen = document.getElementById('welcome');
  const supported = ['zh', 'en', 'bn'];
  const query = new URLSearchParams(location.search);
  let requested = query.get('lang')?.toLowerCase();
  if(query.has('account')){
    try{
      requested ||= sessionStorage.getItem('tm.loginLocale');
      sessionStorage.removeItem('tm.loginLocale');
      if(supported.includes(requested)){
        query.set('lang',requested);
        history.replaceState(null,'','?'+query+location.hash);
      }
    }catch{}
  }
  let saved, prompted;
  try {
    saved = localStorage.getItem('tapemind_lang');
    prompted = localStorage.getItem('tm.languagePrompted');
  } catch {}
  const lang = supported.includes(requested) ? requested : supported.includes(saved) ? saved : 'zh';
  const offerLanguage = !supported.includes(saved) && !prompted && !supported.includes(requested);
  root.lang = lang === 'zh' ? 'zh-CN' : lang;
  root.dataset.locale = lang;
  const labels = {
    zh: ['欢迎来到 TapeMind', '构建。验证。改进。', '加载时间较长。', '重新加载'],
    bn: ['TapeMind-এ স্বাগতম', 'তৈরি করুন। যাচাই করুন। উন্নত করুন।', 'লোড হতে সময় লাগছে।', 'আবার লোড করুন']
  }[lang] || ['Welcome to TapeMind', 'Build. Verify. Improve.', 'Loading is taking longer than expected.', 'Reload'];
  screen.querySelector('strong').textContent = labels[0];
  screen.querySelector('span').textContent = labels[1];
  const retry = screen.querySelector('button');
  retry.textContent = labels[3];
  retry.onclick = () => location.reload();
  const timeout = setTimeout(() => {
    screen.querySelector('span').textContent = labels[2];
    retry.hidden = false;
  }, 10000);
  const ready = new Set();
  function finish(event) {
    ready.add(event.type);
    if (ready.size !== 2) return;
    clearTimeout(timeout);
    const remaining = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650 - (performance.now() - start);
    setTimeout(() => {
      root.removeAttribute('data-boot');
      screen.remove();
      window.dispatchEvent(new CustomEvent('tm-welcome-done', {detail: {offerLanguage}}));
    }, Math.max(0, remaining));
  }
  const start = performance.now();
  for (const name of ['tm-shell-ready','tm-page-ready'])
    window.addEventListener(name, finish, {once:true});
})();
