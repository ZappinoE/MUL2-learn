/* MUL2 capability showcase - shared helpers (DOM, controls, colours). */
'use strict';
window.SC = window.SC || { sections: [] };

(function (SC) {
  /** h('div.card#id', {attr}, children...) -> element */
  SC.h = function (spec, attrs, ...kids) {
    const m = /^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i.exec(spec);
    const el = document.createElement((m && m[1]) || 'div');
    if (m && m[2]) {
      m[2].replace(/([.#])([\w-]+)/g, (_, t, v) => {
        if (t === '.') el.classList.add(v); else el.id = v;
      });
    }
    if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
      kids.unshift(attrs); attrs = null;
    }
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
    }
    const add = (c) => {
      if (c == null || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    };
    kids.forEach(add);
    return el;
  };
  const h = SC.h;

  /** segmented control: options [{v, t, title, disabled}] */
  SC.seg = function (options, value, onChange) {
    const box = h('div.seg');
    const set = (v) => {
      [...box.children].forEach((b) => b.classList.toggle('on', b.dataset.v === String(v)));
    };
    options.forEach((o) => {
      const b = h('button', { 'data-v': String(o.v), title: o.title || null, disabled: !!o.disabled }, o.t);
      b.addEventListener('click', () => { set(o.v); onChange(o.v); });
      box.appendChild(b);
    });
    set(value);
    box.setValue = set;
    return box;
  };

  SC.control = function (label, el) {
    return h('div.ctl', h('div.lbl', label), el);
  };

  SC.checkbox = function (label, checked, onChange) {
    const inp = h('input', { type: 'checkbox' });
    inp.checked = !!checked;
    inp.addEventListener('change', () => onChange(inp.checked));
    return h('label.check', inp, label);
  };

  SC.slider = function (min, max, step, value, onInput) {
    const inp = h('input', { type: 'range', min, max, step, value });
    inp.addEventListener('input', () => onInput(parseFloat(inp.value)));
    return inp;
  };

  SC.select = function (options, value, onChange) {
    const s = h('select');
    options.forEach((o) => s.appendChild(h('option', { value: o.v }, o.t)));
    s.value = value;
    s.addEventListener('change', () => onChange(s.value));
    return s;
  };

  SC.stat = (value, label) => h('div.stat', h('b', String(value)), h('span', label));

  /** light / dark theme: html[data-theme="light"], remembered in localStorage
      'mul2.theme' (applied before the page is drawn by a line in <head>);
      every .theme-btn of the page toggles it */
  SC.theme = {
    get: () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'),
    set(t) {
      if (t === 'light') document.documentElement.dataset.theme = 'light';
      else delete document.documentElement.dataset.theme;
      try { localStorage.setItem('mul2.theme', t); } catch (e) { /* no storage */ }
      SC.theme.label();
      window.dispatchEvent(new Event('resize'));
    },
    label() {
      document.querySelectorAll('.theme-btn').forEach((b) => {
        b.textContent = SC.theme.get() === 'light' ? '☾' : '☀';
        b.title = SC.theme.get() === 'light' ? 'Dark theme' : 'Light theme';
      });
    },
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest && e.target.closest('.theme-btn')) SC.theme.set(SC.theme.get() === 'light' ? 'dark' : 'light');
  });
  SC.theme.label();

  /** left menu resizable by dragging its right edge (width in --nav-w,
      remembered in localStorage under key; double-click: default width) */
  SC.resizableNav = function (nav, key) {
    const root = document.documentElement;
    const set = (w) => root.style.setProperty('--nav-w', Math.round(w) + 'px');
    const changed = () => window.dispatchEvent(new Event('resize'));
    try { const w = parseFloat(localStorage.getItem(key)); if (w >= 180 && w <= 640) set(w); } catch (e) { /* no storage */ }
    const grip = h('div.nav-resize', { title: 'Drag to resize the menu · double-click: default width' });
    nav.appendChild(grip);
    grip.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      grip.classList.add('on');
      const left = nav.getBoundingClientRect().left;
      const move = (ev) => {
        const w = Math.max(180, Math.min(640, ev.clientX - left));
        set(w);
        try { localStorage.setItem(key, String(Math.round(w))); } catch (err) { /* no storage */ }
        changed();
      };
      const up = () => {
        grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up);
        grip.classList.remove('on');
      };
      grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up);
    });
    grip.addEventListener('dblclick', () => {
      root.style.removeProperty('--nav-w');
      try { localStorage.removeItem(key); } catch (e) { /* no storage */ }
      changed();
    });
  };

  /* ------------------------------------------------------------ colours */
  // diverging blue - white - red, t in [-1, 1]
  const DIV = [[-1, [40, 76, 190]], [-0.5, [102, 150, 240]], [0, [236, 238, 244]],
    [0.5, [245, 140, 100]], [1, [190, 30, 45]]];
  // sequential (viridis-like), t in [0, 1]
  const SEQ = [[0, [68, 1, 84]], [0.25, [59, 82, 139]], [0.5, [33, 145, 140]],
    [0.75, [94, 201, 98]], [1, [253, 231, 37]]];
  function ramp(stops, t) {
    if (t <= stops[0][0]) return stops[0][1];
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        const a = stops[i - 1], b = stops[i];
        const u = (t - a[0]) / (b[0] - a[0]);
        return [0, 1, 2].map((k) => a[1][k] + u * (b[1][k] - a[1][k]));
      }
    }
    return stops[stops.length - 1][1];
  }
  SC.diverging = (t) => ramp(DIV, Math.max(-1, Math.min(1, t)));
  SC.sequential = (t) => ramp(SEQ, Math.max(0, Math.min(1, t)));
  SC.rgb = (c, a) => (a == null ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
    : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
  SC.hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

  SC.legendDiverging = function (title, lo, hi) {
    const bar = h('div.bar');
    const stops = [];
    for (let i = 0; i <= 10; i++) stops.push(SC.rgb(SC.diverging(-1 + i / 5)) + ` ${i * 10}%`);
    bar.style.background = `linear-gradient(90deg, ${stops.join(',')})`;
    return h('div.legend', h('div', title), bar, h('div.ends', h('span', lo), h('span', '0'), h('span', hi)));
  };

  SC.legendSwatches = function (items) {
    return h('div.legend', items.map((it) => h('div.lrow',
      h('span.sw', { style: { background: it.color, borderRadius: it.round ? '50%' : '3px' } }), it.text)));
  };

  SC.fmt = function (v, d = 3) {
    if (v == null || !isFinite(v)) return '-';
    const a = Math.abs(v);
    if (a !== 0 && (a < 1e-3 || a >= 1e5)) return v.toExponential(2);
    return (+v.toFixed(d)).toString();
  };

  // superscripts for monomial labels
  const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  SC.sup = (n) => String(n).split('').map((c) => SUP[c]).join('');
  const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
  SC.sub = (n) => String(n).split('').map((c) => SUB[c] || c).join('');

  /* ------------------------------------------------------------ input files */
  // number for a .dat file: short, no exponent noise
  SC.num = function (v) {
    if (Math.abs(v) < 1e-12) return '0.0';
    const s = (+v.toPrecision(8)).toString();
    return /[.e]/.test(s) ? s : s + '.0';
  };

  /** "How it is written in the input": tabs of .dat files.
      set(files): files = [{ name, text, hl: [line numbers 1-based] | RegExp,
      note }]; the highlighted lines are the ones the feature acts on. */
  SC.inputCard = function (title, intro) {
    const tabs = h('div.ftabs'), body = h('div');
    const card = h('div.card.input-card', h('div.row', h('h3', { style: { margin: 0 } }, title || 'How it is written in the input')),
      intro ? h('p.small.muted', intro) : null, tabs, body);
    let files = [], cur = 0;
    function show(k) {
      cur = k;
      [...tabs.children].forEach((b, i) => b.classList.toggle('on', i === k));
      const f = files[k];
      body.innerHTML = '';
      if (!f) return;
      const lines = f.text.replace(/\n$/, '').split('\n');
      const isHl = (line, i) => (f.hl instanceof RegExp ? f.hl.test(line)
        : Array.isArray(f.hl) ? f.hl.includes(i + 1) : false);
      // one block per line (CSS: wraps long records, indents the continuation)
      const pre = h('pre.dat', lines.map((line, i) => h('span' + (isHl(line, i) ? '.hl' : ''), line)));
      const copy = h('button.btn.copy', 'Copy');
      copy.addEventListener('click', () => {
        try { navigator.clipboard.writeText(f.text); copy.textContent = 'Copied'; } catch (e) { copy.textContent = 'Select and copy'; }
        setTimeout(() => { copy.textContent = 'Copy'; }, 1200);
      });
      body.append(h('div.dat-wrap', copy, pre), f.note ? h('div.small.muted', { html: f.note, style: { marginTop: '6px' } }) : null);
    }
    card.set = function (list) {
      const keep = files[cur] && list.findIndex((f) => f.name === files[cur].name);
      files = list;
      tabs.innerHTML = '';
      files.forEach((f, i) => {
        const b = h('button.ftab', f.name);
        b.addEventListener('click', () => show(i));
        tabs.appendChild(b);
      });
      show(keep != null && keep >= 0 ? keep : 0);
    };
    return card;
  };

  /** 2D canvas with device-pixel-ratio handling; draw(ctx, w, h) */
  SC.canvas2d = function (wrapClass, draw) {
    const cv = h('canvas');
    const wrap = h('div.canvas-wrap' + (wrapClass ? '.' + wrapClass : ''), cv);
    const api = { canvas: cv, wrap, draw, ctx: cv.getContext('2d') };
    api.redraw = function () {
      const r = cv.getBoundingClientRect();
      if (r.width < 2) return;
      const dpr = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(r.width * dpr) || cv.height !== Math.round(r.height * dpr)) {
        cv.width = Math.round(r.width * dpr);
        cv.height = Math.round(r.height * dpr);
      }
      api.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      api.ctx.clearRect(0, 0, r.width, r.height);
      api.draw(api.ctx, r.width, r.height);
    };
    new ResizeObserver(() => api.redraw()).observe(wrap);
    return api;
  };
})(window.SC);
