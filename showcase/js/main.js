/* MUL2 Introduction - navigation of the learning path (one page at a time, #hash).

   The Introduction is a path in levels (SP_LEVELS): every level holds
   one or more sections of chapters, written in Markdown and rendered by
   tutorials/js/special.js (TUT_SPECIAL). A chapter can show an
   interactive page of this folder (SC.sections) inside its text.
     #intro         the showcase of the CUF on an airliner (the start page,
                    outside the levels)
     #path          the map of the levels
     #sp/<id>/<k>   chapter k of the section <id>
     #<page>        an interactive page: shown alone when no chapter
                    contains it (the appendices), otherwise the chapter
                    that contains it is opened */
'use strict';

(function (SC) {
  const h = SC.h;
  const SP = window.TUT_SPECIAL;
  const LEVELS = SP.LEVELS;
  const PATH = SP.INDEX.filter((s) => s.path != null);
  const list = document.getElementById('nav-list');
  SC.resizableNav(document.getElementById('nav'), 'mul2.navW');
  const body = document.getElementById('sec-body');
  const head = {
    kicker: document.getElementById('sec-kicker'),
    title: document.getElementById('sec-title'),
    lead: document.getElementById('sec-lead'),
  };
  let unmount = null;

  // the chapter that shows each interactive page; the others are appendices
  const pageHome = {};
  PATH.forEach((s) => s.chapters.forEach((c, k) => (c.pages || []).forEach((p) => {
    if (!pageHome[p]) pageHome[p] = { id: s.id, k };
  })));
  const INTRO = SC.sections.find((s) => s.id === 'intro');
  const appendices = SC.sections.filter((s) => !pageHome[s.id] && s !== INTRO);
  appendices.forEach((s, k) => { s.num = 'A' + (k + 1); });
  const level = (L) => LEVELS.find((l) => l.level === L) || { level: L, title: 'Level ' + L };

  function setHead(kicker, title, lead) {
    head.kicker.textContent = kicker;
    head.title.textContent = title;
    head.lead.textContent = lead || '';
    head.lead.style.display = lead ? '' : 'none';
    document.title = 'MUL2 · ' + title;
  }

  /* ------------------------------------------------------------ menu */
  function drawMenu(cur) {
    list.innerHTML = '';
    list.append(h('div.nav-group', 'Start'),
      INTRO ? h('a.nav-item' + (cur.intro ? '.active' : ''), { href: '#intro' },
        h('span.nav-ico', '✈'), h('span.nav-txt', h('b', INTRO.title), h('span', INTRO.sub))) : '',
      h('a.nav-item' + (cur.path ? '.active' : ''), { href: '#path' },
        h('span.nav-ico', '★'), h('span.nav-txt', h('b', 'The learning path'), h('span', 'From the bar to the nonlinear analysis and the process'))));
    LEVELS.forEach((l) => {
      const secs = PATH.filter((s) => s.path === l.level);
      if (!secs.length) return;
      list.append(h('div.nav-group', `Level ${l.level} · ${l.title}`));
      secs.forEach((s) => {
        const on = s.id === cur.id;
        list.append(h('a.nav-item' + (on ? '.active' : ''), { href: `#sp/${s.id}/${on ? cur.k : 0}` },
          h('span.nav-ico.sp-lvl', { style: `--c: ${l.color || 'var(--accent)'}` }, String(l.level)),
          h('span.nav-txt', h('b', s.title), h('span', s.chapters.length + ' chapters'))));
        if (on) {
          list.append(h('div.tut-substeps', s.chapters.map((c, q) =>
            h('a.tut-step' + (q === cur.k ? '.on' : q < cur.k ? '.done' : ''), { href: `#sp/${s.id}/${q}` }, h('b', String(q + 1)), c.title))));
        }
      });
    });
    if (appendices.length) {
      list.append(h('div.nav-group', 'Appendices'));
      appendices.forEach((s) => list.append(h('a.nav-item' + (s.id === cur.page ? '.active' : ''), { href: '#' + s.id },
        h('span.nav-ico.appx', s.num), h('span.nav-txt', h('b', s.title), h('span', s.sub)))));
    }
  }

  /* ------------------------------------------------------------ the map of the levels */
  function showPath() {
    drawMenu({ path: true });
    setHead('Introduction', 'The learning path',
      'MUL2 is built on the Carrera Unified Formulation. The path starts from what a student of structures already knows, the finite element method on a bar, and climbs one level at a time to refined, multi-field and nonlinear models and to the simulation of the manufacturing process. Every chapter has the theory, a few interactive pages computed in the browser and the input files of MUL2.');
    body.append(h('div.sp-levels', LEVELS.map((l) => {
      const secs = PATH.filter((s) => s.path === l.level);
      return h('div.card.sp-level' + (secs.length ? '' : '.soon'),
        h('div.sp-level-num', { style: `--c: ${l.color || 'var(--accent)'}` }, String(l.level)),
        h('div', h('h2', l.title), h('p.muted', l.short || ''),
          secs.length ? secs.map((s) => h('div.sp-level-links', s.chapters.map((c, q) => h('a', { href: `#sp/${s.id}/${q}` }, `${q + 1}. ${c.title}`))))
            : h('div.small.muted', 'In preparation.')));
    })));
    const guides = h('div.card', { style: { marginTop: '14px' } }, h('h3', 'Further reading'),
      h('p.small.muted', { html: 'E. Carrera, M. Cinefra, M. Petrolo, E. Zappino, <i>Finite Element Analysis of Structures through Unified Formulation</i>, Wiley, 2014: the chapters of each level refer to it. The Theoretical, User and Implementation guides of MUL2 (folder DOC) give the complete derivations and the input reference.' }));
    body.append(guides);
  }

  /* ------------------------------------------------------------ the start page */
  function showIntro() {
    drawMenu({ intro: true });
    setHead('Introduction · ' + INTRO.kicker, INTRO.title, INTRO.lead);
    unmount = INTRO.mount(body) || null;
    body.appendChild(h('div.pager', h('span'),
      h('a.btn.primary', { href: '#path' }, 'The learning path: from the bar to the nonlinear analysis →')));
  }

  /* ------------------------------------------------------------ a chapter of the path */
  function showChapter(id, k) {
    const s = SP.meta(id);
    k = Math.max(0, Math.min(s.chapters.length - 1, k));
    drawMenu({ id, k });
    const l = level(s.path);
    const c = s.chapters[k];
    setHead(`Level ${l.level} · ${s.title} · chapter ${k + 1} of ${s.chapters.length}`, c.title, '');
    const q = PATH.indexOf(s);
    const prev = PATH[q - 1], next = PATH[q + 1];
    const opts = {
      top: false,
      back: { href: '#path', label: 'The learning path' },
      before: prev ? { href: `#sp/${prev.id}/${prev.chapters.length - 1}`, label: `Level ${prev.path} · ${prev.title}` } : { href: '#path', label: 'The learning path' },
      after: next ? { href: `#sp/${next.id}/0`, label: `Level ${next.path} · ${next.title}` } : { href: '#path', label: 'The learning path' },
    };
    body.append(h('div.small.muted', 'Loading…'));
    SP.load(id).then(() => {
      if (location.hash !== `#sp/${id}/${k}` && !location.hash.startsWith(`#sp/${id}/${k}`)) return;
      unmount = SP.show(body, id, k, opts);
    }).catch((err) => { body.innerHTML = ''; body.append(h('div.note.bad', err.message)); });
  }

  /* ------------------------------------------------------------ an interactive page alone */
  function showPage(s) {
    drawMenu({ page: s.id });
    setHead('Appendix ' + s.num.slice(1) + ' · ' + s.kicker, s.title, s.lead);
    unmount = s.mount(body) || null;
    const k = appendices.indexOf(s);
    const prev = appendices[k - 1], next = appendices[k + 1];
    body.appendChild(h('div.pager',
      prev ? h('a.btn', { href: '#' + prev.id }, '← ' + prev.num + ' ' + prev.title) : h('a.btn', { href: '#path' }, '← The learning path'),
      next ? h('a.btn.primary', { href: '#' + next.id }, next.num + ' ' + next.title + ' →') : h('span')));
  }

  function route() {
    if (unmount) { try { unmount(); } catch (e) { /* ignore */ } }
    unmount = null;
    body.innerHTML = '';
    document.getElementById('nav').classList.remove('open');
    const hash = location.hash.slice(1);
    const m = /^sp\/([\w-]+)\/(\d+)/.exec(hash);
    if (m && SP.has(m[1])) showChapter(m[1], +m[2]);
    else if (INTRO && (hash === '' || hash === 'intro')) showIntro();
    else if (pageHome[hash]) { location.replace(`#sp/${pageHome[hash].id}/${pageHome[hash].k}`); return; }
    else if (appendices.find((s) => s.id === hash)) showPage(appendices.find((s) => s.id === hash));
    else showPath();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  document.getElementById('nav-toggle').addEventListener('click',
    () => document.getElementById('nav').classList.toggle('open'));
  route();
})(window.SC);
