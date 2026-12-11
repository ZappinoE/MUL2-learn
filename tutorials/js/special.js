/* MUL2 tutorials - the special sections.

   A special section is a short course on one theme, in chapters:
     #sp/<id>/<k>   chapter k of section <id>
   The list (special/data/index.js) is loaded with the page; the chapters
   of a section (special/data/<id>.js, HTML with MathML, written by
   TOOLS/special_data.py from the Markdown sources in special/src/<id>)
   and the scripts of its widgets are loaded when the section is opened.
   A widget is a <div class="sp-widget" data-w="name"> of a chapter,
   filled by SP_WIDGETS[name](element, context); it may return a
   function that stops it when the page changes. A <div class="sp-page"
   data-p="id"> shows the page "id" of the capability showcase
   (SC.sections) inside the chapter.

   The same file renders the learning path of the Introduction
   (showcase/index.html): there window.SP_BASE = '../tutorials/' locates
   the data, and the sections with a "path" level are listed by level. */
'use strict';

(function () {
  const h = SC.h;
  const INDEX = window.SP_INDEX || [];
  const LEVELS = window.SP_LEVELS || [];
  const BASE = window.SP_BASE || '';
  // the special sections of the tutorials: not the levels of the path,
  // unless they are marked for both
  const TUT = INDEX.filter((s) => s.path == null || s.tutorials);
  const meta = (id) => INDEX.find((s) => s.id === id);
  const data = (id) => (window.SP_DATA || {})[id];
  window.SP_WIDGETS = window.SP_WIDGETS || {};

  /* ------------------------------------------------------------ loading */
  const scripts = {};
  function loadScript(rel) {
    const src = new URL(BASE + rel, document.baseURI).href;
    if (!scripts[src] && [...document.scripts].some((e) => e.src === src)) scripts[src] = Promise.resolve();
    if (!scripts[src]) {
      scripts[src] = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = resolve;
        s.onerror = () => { delete scripts[src]; reject(new Error(src + ' not found')); };
        document.head.appendChild(s);
      });
    }
    return scripts[src];
  }
  // the chapters first, then the widget scripts in their order
  function load(id) {
    const m = meta(id);
    return loadScript(`special/data/${id}.js`).then(() =>
      (m.scripts || []).reduce((p, src) => p.then(() => loadScript(src)), Promise.resolve()));
  }

  /* ------------------------------------------------------------ helpers for the widgets */
  // a small x-y chart: series [{pts: [[x, y]], color, label, dash, dots, width}]
  function chart(series, o = {}) {
    const c = SC.canvas2d('', draw);
    c.wrap.style.height = (o.height || 300) + 'px';
    function draw(ctx, W, H) {
      ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, W, H);
      const pad = { l: 62, r: 16, t: 16 + 16 * Math.ceil(series.filter((s) => s.label).length / 3), b: 36 };
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      series.forEach((s) => s.pts.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }));
      if (o.x) [x0, x1] = o.x;
      if (o.y) [y0, y1] = o.y;
      if (!o.y) { const sy = (y1 - y0) || 1; y0 -= 0.04 * sy; y1 += 0.04 * sy; }
      const X = (x) => pad.l + (x - x0) / ((x1 - x0) || 1) * (W - pad.l - pad.r);
      const Y = (y) => H - pad.b - (y - y0) / ((y1 - y0) || 1) * (H - pad.t - pad.b);
      ctx.font = '11px Inter, Segoe UI, sans-serif';
      ctx.strokeStyle = 'rgba(99,140,255,0.13)'; ctx.fillStyle = '#8b9cc0'; ctx.lineWidth = 1;
      for (let k = 0; k <= 5; k++) {
        const y = y0 + (y1 - y0) * k / 5, x = x0 + (x1 - x0) * k / 5;
        ctx.beginPath(); ctx.moveTo(pad.l, Y(y)); ctx.lineTo(W - pad.r, Y(y)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(X(x), pad.t); ctx.lineTo(X(x), H - pad.b); ctx.stroke();
        ctx.textAlign = 'right'; ctx.fillText(SC.fmt(y, 3), pad.l - 6, Y(y) + 4);
        ctx.textAlign = 'center'; ctx.fillText(SC.fmt(x, 3), X(x), H - pad.b + 15);
      }
      if (y0 < 0 && y1 > 0) { ctx.strokeStyle = 'rgba(232,236,244,0.35)'; ctx.beginPath(); ctx.moveTo(pad.l, Y(0)); ctx.lineTo(W - pad.r, Y(0)); ctx.stroke(); }
      ctx.fillStyle = '#e8ecf4'; ctx.textAlign = 'center';
      ctx.fillText(o.xlab || '', (pad.l + W - pad.r) / 2, H - 4);
      ctx.save(); ctx.translate(13, (pad.t + H - pad.b) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(o.ylab || '', 0, 0); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(pad.l, pad.t - 4, W - pad.l - pad.r, H - pad.t - pad.b + 8); ctx.clip();
      series.forEach((s) => {
        ctx.strokeStyle = s.color; ctx.lineWidth = s.width || 2; ctx.setLineDash(s.dash || []);
        if (!s.dotsOnly) { ctx.beginPath(); s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.stroke(); }
        ctx.setLineDash([]);
        if (s.dots || s.dotsOnly) { ctx.fillStyle = s.color; s.pts.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(X(x), Y(y), s.r || 3.2, 0, 2 * Math.PI); ctx.fill(); }); }
      });
      if (o.overlay) o.overlay(ctx, X, Y, W, H);
      ctx.restore();
      let lx = pad.l + 6, ly = 14;
      series.filter((s) => s.label).forEach((s) => {
        const w = ctx.measureText(s.label).width + 34;
        if (lx + w > W - pad.r) { lx = pad.l + 6; ly += 16; }
        ctx.strokeStyle = ctx.fillStyle = s.color; ctx.lineWidth = 2; ctx.setLineDash(s.dash || []);
        if (s.dotsOnly) { ctx.beginPath(); ctx.arc(lx + 9, ly - 4, 3.2, 0, 2 * Math.PI); ctx.fill(); }
        else { ctx.beginPath(); ctx.moveTo(lx, ly - 4); ctx.lineTo(lx + 18, ly - 4); ctx.stroke(); }
        ctx.setLineDash([]); ctx.fillStyle = '#c9d4ee'; ctx.textAlign = 'left'; ctx.fillText(s.label, lx + 24, ly);
        lx += w;
      });
    }
    return c;
  }
  function table(headers, rows, cls) {
    return h('table.t' + (cls ? '.' + cls : ''), h('tr', headers.map((x) => h('th', { html: x }))),
      rows.map((r) => h('tr', r.map((x) => h('td', { html: String(x) })))));
  }

  /* ------------------------------------------------------------ list and menu */
  function card(m) {
    return h('a.card.pick.tut-card.sp-card', { href: `#sp/${m.id}/0`, style: `--c: ${m.color || 'var(--accent)'}` },
      h('div.row', h('span.sp-ico', m.icon || '★'), h('span.tag.b', m.level || '')),
      h('h2', m.title), h('p.muted', m.short || ''),
      h('div.small.muted', `${m.chapters.length} chapters: ` + m.chapters.map((c) => c.title).join(' · ')));
  }
  function list() {
    if (!TUT.length) return null;
    return h('div.sp-list',
      h('div.sp-list-head', h('div.kicker', 'Special sections'), h('p.muted', 'Short courses on one theme: the theory from the linear analysis onwards, how MUL2 implements it, how to use it, and the benchmarks of the validation.')),
      h('div.cards', TUT.map(card)));
  }
  function menu(navList, id, k) {
    if (!TUT.length) return;
    navList.append(h('div.nav-group', 'Special sections'));
    TUT.forEach((m) => {
      const on = m.id === id;
      navList.appendChild(h('a.nav-item' + (on ? '.active' : ''), { href: `#sp/${m.id}/${on ? k : 0}` },
        h('span.nav-ico.sp-nav-ico', m.icon || '★'), h('span.nav-txt', h('b', m.title), h('span', m.kicker || 'Special section'))));
      if (on) {
        navList.appendChild(h('div.tut-substeps', m.chapters.map((c, q) =>
          h('a.tut-step' + (q === k ? '.on' : q < k ? '.done' : ''), { href: `#sp/${m.id}/${q}` }, h('b', String(q + 1)), c.title))));
      }
    });
  }

  /* ------------------------------------------------------------ a chapter */
  let pendingAnchor = null;
  /* opts: top (false: the page has its own title bar), back {href, label}
     for the top bar, before / after {href, label} for the pager at the
     first and at the last chapter */
  function show(root, id, k, opts = {}) {
    const m = meta(id), D = data(id);
    const n = m.chapters.length;
    k = Math.max(0, Math.min(n - 1, k));
    const C = D.chapters[k];
    const back = opts.back || { href: '#', label: 'All tutorials' };
    const after = opts.after || back;
    root.innerHTML = '';
    const top = opts.top === false ? null : h('div.tut-top',
      h('a.btn', { href: back.href }, '← ' + back.label),
      h('div.tut-title', h('div.kicker', `${m.kicker || 'Special section'} · chapter ${k + 1} of ${n}`), h('h1', C.title)));
    const body = h('div.card.sp-body', { html: C.html });
    const intro = k === 0 ? h('div.grid.two.sp-intro',
      h('div.card', h('h3', 'What you will learn'), h('ul', (m.learn || []).map((t) => h('li', t))),
        m.prerequisites ? h('p.small.muted', h('b', 'Before you start: '), m.prerequisites) : null),
      h('div.card', h('h3', 'The chapters'), h('ol.sp-toc', m.chapters.map((c, q) =>
        h('li', h('a', { href: `#sp/${id}/${q}` }, c.title)))))) : null;
    const pager = h('div.pager',
      k > 0 ? h('a.btn', { href: `#sp/${id}/${k - 1}` }, '← ' + m.chapters[k - 1].title)
        : opts.before ? h('a.btn', { href: opts.before.href }, '← ' + opts.before.label) : h('span'),
      k < n - 1 ? h('a.btn.primary', { href: `#sp/${id}/${k + 1}` }, m.chapters[k + 1].title + ' →')
        : h('a.btn' + (opts.after ? '.primary' : ''), { href: after.href }, after.label + (opts.after ? ' →' : '')));
    root.append(...[top, intro, body, pager].filter(Boolean));

    // cross references to other chapters: open the chapter, then the anchor
    body.addEventListener('click', (ev) => {
      const a = ev.target.closest('a.ref');
      if (!a) return;
      const anchor = a.getAttribute('href').slice(1);
      if (document.getElementById(anchor)) { ev.preventDefault(); document.getElementById(anchor).scrollIntoView({ behavior: 'smooth', block: 'center' }); flash(anchor); return; }
      const q = D.chapters.findIndex((c) => c.html.includes(`id="${anchor}"`));
      if (q >= 0) { ev.preventDefault(); pendingAnchor = anchor; location.hash = `#sp/${id}/${q}`; }
    });

    const stops = [];
    body.querySelectorAll('.sp-widget').forEach((el) => {
      const fn = window.SP_WIDGETS[el.dataset.w];
      if (!fn) { el.append(h('div.note.bad', `widget “${el.dataset.w}” not found`)); return; }
      try {
        const stop = fn(el, { bench: D.bench, meta: m, chart, table, h });
        if (typeof stop === 'function') stops.push(stop);
      } catch (err) { el.append(h('div.note.bad', `widget “${el.dataset.w}”: ${err.message}`)); console.error(err); }
    });
    body.querySelectorAll('.sp-page').forEach((el) => {
      const s = (window.SC && SC.sections || []).find((q) => q.id === el.dataset.p);
      if (!s) { el.append(h('div.note.bad', `page “${el.dataset.p}” not found`)); return; }
      const inner = h('div.sp-page-body');
      el.append(h('div.sp-page-head', h('span.sp-page-tag', 'Interactive page'), h('h3', s.title), h('p.muted', s.lead)), inner);
      try {
        const stop = s.mount(inner);
        if (typeof stop === 'function') stops.push(stop);
      } catch (err) { inner.append(h('div.note.bad', `page “${s.id}”: ${err.message}`)); console.error(err); }
    });
    if (pendingAnchor) {
      const a = pendingAnchor; pendingAnchor = null;
      setTimeout(() => { const t = document.getElementById(a); if (t) { t.scrollIntoView({ block: 'center' }); flash(a); } }, 30);
    }
    return () => stops.forEach((f) => { try { f(); } catch (e) { /* ignore */ } });
  }
  function flash(anchor) {
    const t = document.getElementById(anchor);
    if (!t) return;
    t.classList.add('sp-flash');
    setTimeout(() => t.classList.remove('sp-flash'), 1600);
  }

  window.TUT_SPECIAL = {
    INDEX, LEVELS, TUT, list, menu, show, load, chart, table, meta,
    has: (id) => !!meta(id),
    chapters: (id) => meta(id).chapters.length,
    loaded: (id) => !!data(id),
  };
})();
