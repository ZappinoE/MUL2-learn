/* MUL2 capability showcase - navigation (one page at a time, #hash). */
'use strict';

(function (SC) {
  const h = SC.h;
  const ORDER = [
    ['Start', ['intro']],
    ['Pages', ['cuf', 'elements', 'beam', 'plate', 'fdk', 'ndk', 'multidim', 'rmvt', 'multifield', 'analyses', 'nonlinear', 'sensor', 'heater']],
    ['Appendices', ['materials', 'versor', 'shear', 'curved', 'shellnucleus', 'bcs', 'fields', 'post']],
  ];
  const list = document.getElementById('nav-list');
  SC.resizableNav(document.getElementById('nav'), 'mul2.navW');
  const body = document.getElementById('sec-body');
  const sections = [];
  let unmount = null;

  ORDER.forEach(([group, ids], gi) => {
    list.appendChild(h('div.nav-group', group));
    ids.forEach((id, k) => {
      const s = SC.sections.find((q) => q.id === id);
      if (!s) return;
      s.num = gi === 0 ? '★' : gi === 1 ? String(k + 1) : 'A' + (k + 1);
      sections.push(s);
      const b = h('button.nav-item', { 'data-id': s.id },
        h('span.nav-ico' + (gi === 2 ? '.appx' : ''), s.num), h('span.nav-txt', h('b', s.title), h('span', s.sub)));
      b.addEventListener('click', () => { location.hash = s.id; });
      list.appendChild(b);
    });
  });

  function show() {
    const id = location.hash.slice(1);
    const s = sections.find((q) => q.id === id) || sections[0];
    if (unmount) { try { unmount(); } catch (e) { /* ignore */ } }
    [...list.querySelectorAll('.nav-item')].forEach((b) => b.classList.toggle('active', b.dataset.id === s.id));
    document.getElementById('sec-kicker').textContent = (s.num === '★' ? 'Intro' : s.num.startsWith('A') ? 'Appendix ' + s.num.slice(1) : 'Page ' + s.num) + ' · ' + s.kicker;
    document.getElementById('sec-title').textContent = s.title;
    document.getElementById('sec-lead').textContent = s.lead;
    document.title = 'MUL2 · ' + s.title;
    body.innerHTML = '';
    unmount = s.mount(body) || null;
    // previous / next
    const k = sections.indexOf(s);
    const prev = sections[k - 1], next = sections[k + 1];
    body.appendChild(h('div.pager',
      prev ? h('a.btn', { href: '#' + prev.id }, '← ' + prev.num + ' ' + prev.title) : h('span'),
      next ? h('a.btn.primary', { href: '#' + next.id }, next.num + ' ' + next.title + ' →') : h('span')));
    document.getElementById('nav').classList.remove('open');
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', show);
  document.getElementById('nav-toggle').addEventListener('click',
    () => document.getElementById('nav').classList.toggle('open'));
  show();
})(window.SC);
