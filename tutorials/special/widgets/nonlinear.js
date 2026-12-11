/* MUL2 tutorials - widgets of the special section "Nonlinear analysis".

   Every widget is SP_WIDGETS[name](element, ctx), ctx = {bench, chart,
   table, h}: bench holds the results of the validation group
   "nonlinear" (TESTS/VALIDATION/g_nonlinear.py). The small models are
   solved here in JavaScript with the formulas of the chapters; the
   models of MUL2 are larger but follow the same steps. */
'use strict';

(function () {
  const W = window.SP_WIDGETS = window.SP_WIDGETS || {};
  const h = SC.h;
  const f = (v, d = 4) => (v == null || !isFinite(v) ? '–' : Math.abs(v) >= 1e4 || (Math.abs(v) < 1e-3 && v !== 0) ? v.toExponential(2) : v.toFixed(d));
  const slider = (label, min, max, step, value, on, fmt) => {
    const out = h('b.mono');
    const set = (v) => { out.textContent = fmt ? fmt(v) : String(v); };
    set(value);
    return h('div.ctl', h('div.lbl', label, ' ', out), SC.slider(min, max, step, value, (v) => { set(v); on(v); }));
  };

  /* ---------------------------------------------------------------- elastica
     cantilever of unit length, dead tip load normal to the undeformed
     axis, alpha = P L^2 / EI: theta'' = -alpha cos(theta), theta(0) = 0,
     theta'(1) = 0 (shooting on theta'(0), RK4). Returns the shape. */
  function elastica(alpha, n = 400) {
    function run(k0, keep) {
      let th = 0, k = k0, x = 0, y = 0;
      const dt = 1 / n, pts = keep ? [[0, 0, 0]] : null;
      const fn = (t, q) => [q, -alpha * Math.cos(t), Math.cos(t), Math.sin(t)];
      for (let i = 0; i < n; i++) {
        const a = fn(th, k), b = fn(th + 0.5 * dt * a[0], k + 0.5 * dt * a[1]);
        const c = fn(th + 0.5 * dt * b[0], k + 0.5 * dt * b[1]), d = fn(th + dt * c[0], k + dt * c[1]);
        th += dt * (a[0] + 2 * b[0] + 2 * c[0] + d[0]) / 6;
        k += dt * (a[1] + 2 * b[1] + 2 * c[1] + d[1]) / 6;
        x += dt * (a[2] + 2 * b[2] + 2 * c[2] + d[2]) / 6;
        y += dt * (a[3] + 2 * b[3] + 2 * c[3] + d[3]) / 6;
        if (keep) pts.push([x, y, th]);
      }
      return { k, x, y, th, pts };
    }
    if (alpha <= 0) return { x: 1, y: 0, th: 0, pts: [[0, 0, 0], [1, 0, 0]] };
    let lo = 0, hi = 2 * alpha;
    for (let i = 0; i < 60; i++) {
      const mid = 0.5 * (lo + hi);
      if (run(mid, false).k > 0) hi = mid; else lo = mid;
    }
    return run(0.5 * (lo + hi), true);
  }
  const elasticaCurve = (() => {
    let cache = null;
    return () => {
      if (!cache) {
        cache = [];
        for (let i = 0; i <= 80; i++) { const a = 10 * i / 80, e = elastica(a, 200); cache.push([a, e.y, 1 - e.x]); }
      }
      return cache;
    };
  })();

  W['lin-vs-elastica'] = function (el, ctx) {
    const st = { a: 2 };
    const shape = SC.canvas2d('', drawShape);
    shape.wrap.style.height = '330px';
    const out = h('div.sp-wout');
    const fe = ctx.bench && ctx.bench.series[0] && ctx.bench.series[0].curves;
    const curve = ctx.chart([
      { pts: elasticaCurve().map((p) => [p[0], p[1]]), color: '#34d399', label: 'w/L elastica' },
      { pts: elasticaCurve().map((p) => [p[0], p[2]]), color: '#22d3ee', label: 'u/L elastica (shortening)' },
      { pts: [[0, 0], [10, 10 / 3]], color: '#f87171', dash: [6, 4], label: 'w/L linear = α/3' },
      fe ? { pts: fe['w/L FE'][0].map((a, i) => [a, fe['w/L FE'][1][i]]), color: '#facc15', dotsOnly: true, r: 4, label: 'MUL2 108 (validation)' } : null,
      fe ? { pts: fe['u/L FE'][0].map((a, i) => [a, fe['u/L FE'][1][i]]), color: '#facc15', dotsOnly: true, r: 4 } : null,
    ].filter(Boolean), { height: 330, xlab: 'α = PL²/EI', ylab: 'tip displacement / L', x: [0, 10], y: [0, 1.2],
      overlay: (c, X, Y) => { c.strokeStyle = 'rgba(255,255,255,0.5)'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(X(st.a), Y(0)); c.lineTo(X(st.a), Y(1.2)); c.stroke(); c.setLineDash([]); } });
    let E = elastica(st.a);
    function drawShape(c, Wd, Hd) {
      c.fillStyle = '#070b16'; c.fillRect(0, 0, Wd, Hd);
      const lin = st.a / 3;
      const span = Math.max(1.0, Math.min(lin, 3.4));
      const sc = Math.min((Wd - 70) / 1.25, (Hd - 50) / (span + 0.15));
      const ox = 40, oy = 26;
      const P = (x, y) => [ox + sc * x, oy + sc * y];
      // clamp
      c.fillStyle = '#5d6f94';
      c.fillRect(ox - 14, oy - 22, 14, 60);
      c.strokeStyle = 'rgba(232,236,244,0.3)'; c.setLineDash([4, 4]); c.lineWidth = 2;
      c.beginPath(); c.moveTo(...P(0, 0)); c.lineTo(...P(1, 0)); c.stroke(); c.setLineDash([]);
      // linear
      c.strokeStyle = '#f87171'; c.lineWidth = 3; c.beginPath();
      for (let i = 0; i <= 50; i++) { const s = i / 50, w = st.a * s * s * (3 - s) / 6; const p = P(s, w); i ? c.lineTo(...p) : c.moveTo(...p); }
      c.stroke();
      // elastica
      c.strokeStyle = '#34d399'; c.lineWidth = 4; c.beginPath();
      E.pts.forEach((q, i) => { const p = P(q[0], q[1]); i ? c.lineTo(...p) : c.moveTo(...p); });
      c.stroke();
      // the loads (dead: vertical)
      [[E.x, E.y, '#34d399'], [1, lin, '#f87171']].forEach(([x, y, col]) => {
        const [px, py] = P(x, y);
        if (py > Hd + 20) return;
        c.strokeStyle = c.fillStyle = col; c.lineWidth = 2;
        c.beginPath(); c.moveTo(px, py - 34); c.lineTo(px, py - 6); c.stroke();
        c.beginPath(); c.moveTo(px, py - 1); c.lineTo(px - 5, py - 10); c.lineTo(px + 5, py - 10); c.fill();
      });
      c.font = '12px Inter, Segoe UI, sans-serif'; c.textAlign = 'left';
      c.fillStyle = '#34d399'; c.fillText('elastica (exact, dead load P)', Wd - 230, Hd - 30);
      c.fillStyle = '#f87171'; c.fillText('linear theory', Wd - 230, Hd - 12);
      c.fillStyle = '#c9d4ee'; c.fillText('true scale', 10, Hd - 10);
    }
    function update() {
      E = elastica(st.a);
      shape.redraw(); curve.redraw();
      const lin = st.a / 3;
      out.innerHTML = '';
      out.append(ctx.table(['', 'elastica', 'linear'], [
        ['tip deflection w/L', f(E.y), f(lin)],
        ['tip shortening u/L', f(1 - E.x), '0'],
        ['tip rotation', (E.th * 180 / Math.PI).toFixed(1) + '°', (Math.atan(st.a / 2) * 180 / Math.PI).toFixed(1) + '° (slope α/2)'],
        ['error of the linear w', '', (E.y > 0 ? ((lin / E.y - 1) * 100).toFixed(1) : '0') + ' %']]));
    }
    el.append(h('div.card',
      h('div.sp-wgrid', h('div', shape.wrap), h('div', slider('Load α = PL²/EI', 0, 10, 0.05, st.a, (v) => { st.a = v; update(); }, (v) => v.toFixed(2)), out,
        h('p.small.muted', 'The dots are the results of MUL2 (analysis 108, 5 B4 elements with a Q9 section) of the validation campaign, Chapter 8.'))),
      h('div', { style: { marginTop: '12px' } }, curve.wrap)));
    update();
  };

  /* ---------------------------------------------------------------- rigid rotation
     F = R(theta) diag(s, 1): the Green strain sees only the stretch s. */
  W['rigid-rotation'] = function (el, ctx) {
    const st = { th: 30, s: 1 };
    const cv = SC.canvas2d('', draw);
    cv.wrap.style.height = '300px';
    const out = h('div');
    function F() {
      const t = st.th * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
      return [[c * st.s, -s], [s * st.s, c]];
    }
    function draw(c, Wd, Hd) {
      c.fillStyle = '#070b16'; c.fillRect(0, 0, Wd, Hd);
      const sc = Math.min(Wd, Hd) / 3.4, cx = Wd / 2 - sc * 0.4, cy = Hd / 2 + sc * 0.5;
      const P = (x, y) => [cx + sc * x, cy - sc * y];
      const sq = [[0, 0], [1, 0], [1, 1], [0, 1]];
      c.strokeStyle = 'rgba(232,236,244,0.35)'; c.setLineDash([5, 4]); c.lineWidth = 1.5;
      c.beginPath(); sq.forEach((p, i) => (i ? c.lineTo(...P(...p)) : c.moveTo(...P(...p)))); c.closePath(); c.stroke(); c.setLineDash([]);
      const Fm = F();
      const map = ([x, y]) => [Fm[0][0] * x + Fm[0][1] * y, Fm[1][0] * x + Fm[1][1] * y];
      c.fillStyle = 'rgba(99,140,255,0.25)'; c.strokeStyle = '#638cff'; c.lineWidth = 2.5;
      c.beginPath(); sq.map(map).forEach((p, i) => (i ? c.lineTo(...P(...p)) : c.moveTo(...P(...p)))); c.closePath(); c.fill(); c.stroke();
      // a fibre along X
      c.strokeStyle = '#facc15'; c.lineWidth = 2; c.beginPath(); c.moveTo(...P(0, 0.5 * Fm[0][1] / 1 * 0)); c.moveTo(...P(...map([0, 0.5]))); c.lineTo(...P(...map([1, 0.5]))); c.stroke();
      c.fillStyle = '#c9d4ee'; c.font = '12px Inter, Segoe UI, sans-serif'; c.textAlign = 'left';
      c.fillText('dashed: reference configuration   blue: current configuration', 10, 18);
      c.fillStyle = '#facc15'; c.fillText('yellow: a fibre along X', 10, 34);
    }
    function update() {
      cv.redraw();
      const Fm = F(), Hm = [[Fm[0][0] - 1, Fm[0][1]], [Fm[1][0], Fm[1][1] - 1]];
      const eps = [Hm[0][0], Hm[1][1], Hm[0][1] + Hm[1][0]];
      const C = [[Fm[0][0] ** 2 + Fm[1][0] ** 2, Fm[0][0] * Fm[0][1] + Fm[1][0] * Fm[1][1]], [0, Fm[0][1] ** 2 + Fm[1][1] ** 2]];
      const E = [(C[0][0] - 1) / 2, (C[1][1] - 1) / 2, C[0][1]];
      const cls = (v) => (Math.abs(v) < 1e-12 ? 'sp-ok' : 'sp-bad');
      out.innerHTML = '';
      out.append(ctx.table(['', 'ε (linear)', 'E (Green–Lagrange)'], [
        ['xx', `<span class="${cls(eps[0] - (st.s - 1))}">${f(eps[0])}</span>`, f(E[0])],
        ['yy', `<span class="${cls(eps[1])}">${f(eps[1])}</span>`, f(E[1])],
        ['γ<sub>xy</sub>', `<span class="${cls(eps[2])}">${f(eps[2])}</span>`, f(E[2])]]),
      h('p.small.muted', { html: `The true stretch of the fibre along X is ${f(st.s - 1)} (E<sub>xx</sub> = (s² − 1)/2 = ${f((st.s * st.s - 1) / 2)}). E does not change with θ; ε does: red values are strains that are not there.` }));
    }
    el.append(h('div.card', h('div.sp-wgrid', cv.wrap, h('div',
      slider('Rigid rotation θ', -90, 90, 1, st.th, (v) => { st.th = v; update(); }, (v) => v + '°'),
      slider('Stretch along X (before the rotation) s', 0.7, 1.4, 0.01, st.s, (v) => { st.s = v; update(); }, (v) => v.toFixed(2)),
      out))));
    update();
  };

  /* ---------------------------------------------------------------- two unknowns
     epsilon = U + 2 V^2, sigma = epsilon (Pagani, Carrera, Chiaia 11.5). */
  W['two-dof'] = function (el, ctx) {
    const st = { U: 0.2, V: 0.5 };
    const out = h('div');
    const mat = (label, M, note) => h('div', h('span.lbl', { html: label }),
      h('div.sp-mat', M.flat().map((v) => h('span', f(v, 3)))), note ? h('span.small.muted', { html: note }) : null);
    function fint(U, V) { const s = U + 2 * V * V; return [s, 4 * V * s]; }
    function update() {
      const { U, V } = st, s = U + 2 * V * V;
      const KS = [[1, 2 * V], [4 * V, 8 * V * V]];
      const KSs = [[1, 2 * V], [2 * V, 2 * U + 8 * V * V]];
      const Km = [[1, 4 * V], [4 * V, 16 * V * V]];
      const Ks = [[0, 0], [0, 4 * s]];
      const KT = [[1, 4 * V], [4 * V, 4 * U + 24 * V * V]];
      const e = 1e-6, fd = [[0, 0], [0, 0]];
      [[e, 0], [0, e]].forEach((d, j) => {
        const p = fint(U + d[0], V + d[1]), m = fint(U - d[0], V - d[1]);
        fd[0][j] = (p[0] - m[0]) / (2 * e); fd[1][j] = (p[1] - m[1]) / (2 * e);
      });
      const fi = fint(U, V);
      const ks = [KS[0][0] * U + KS[0][1] * V, KS[1][0] * U + KS[1][1] * V];
      const kss = [KSs[0][0] * U + KSs[0][1] * V, KSs[1][0] * U + KSs[1][1] * V];
      const errS = Math.hypot(ks[0] - fi[0], ks[1] - fi[1]), errSs = Math.hypot(kss[0] - fi[0], kss[1] - fi[1]);
      const errT = Math.hypot(KT[0][0] - fd[0][0], KT[0][1] - fd[0][1], KT[1][0] - fd[1][0], KT[1][1] - fd[1][1]);
      const det = KT[0][0] * KT[1][1] - KT[0][1] * KT[1][0];
      out.innerHTML = '';
      out.append(
        h('p', { html: `ε = U + 2V² = <b>${f(s)}</b>, σ = ε, &nbsp; f<sub>int</sub> = [σ, 4Vσ] = [${f(fi[0])}, ${f(fi[1])}]` }),
        h('div.sp-mats',
          mat('K<sub>S</sub> (secant)', KS, errS < 1e-12 ? '<span class="sp-ok">K<sub>S</sub>q = f<sub>int</sub> ✓</span> not symmetric' : ''),
          mat('K<sub>S</sub><sup>sym</sup> (symmetrised)', KSs, errSs < 1e-12 ? '<span class="sp-ok">same f<sub>int</sub> ✓</span>' : ''),
          mat('K<sub>mat</sub>', Km), h('div', h('span.lbl', '+')), mat('K<sub>σ</sub>', Ks, '4σ: only from the stress'),
          h('div', h('span.lbl', '=')), mat('K<sub>T</sub>', KT, 'symmetric'),
          mat('∂f<sub>int</sub>/∂q (finite differences)', fd, errT < 1e-6 ? '<span class="sp-ok">= K<sub>T</sub> ✓</span>' : '<span class="sp-bad">≠ K<sub>T</sub></span>')),
        h('div.note.' + (det > 1e-12 ? 'ok' : det < -1e-12 ? 'bad' : 'warn'), { html: `det K<sub>T</sub> = 4U + 8V² = 4σ = ${f(det)}: ` + (det > 1e-12 ? 'positive definite, <b>stable</b> equilibrium.' : det < -1e-12 ? 'a negative eigenvalue, <b>unstable</b>: a compressive strain makes the V direction lose its stiffness.' : '<b>critical</b> (singular tangent).') }));
    }
    el.append(h('div.card', h('div.sp-wgrid',
      h('div', slider('U', -1, 1, 0.01, st.U, (v) => { st.U = v; update(); }, (v) => v.toFixed(2)),
        slider('V', -1, 1, 0.01, st.V, (v) => { st.V = v; update(); }, (v) => v.toFixed(2))),
      h('div.small.muted', 'The secant matrix is one of many with K q = f_int: the symmetrised one gives the same force. The tangent is unique: it is the derivative of the force, which the finite differences check.')), out));
    update();
  };

  /* ---------------------------------------------------------------- Newton on one unknown
     shallow two-bar truss (von Mises), half span 1, rise 0.5, EA = 1,
     Green strain of the bars: f(w) = w (2h - w)(h - w) / L0^3. */
  const H0 = 0.5, L0 = Math.hypot(1, H0);
  const ft = (w) => w * (2 * H0 - w) * (H0 - w) / L0 ** 3;
  const dft = (w) => ((2 * H0 - 2 * w) * (H0 - w) - w * (2 * H0 - w)) / L0 ** 3;
  W['newton-1dof'] = function (el, ctx) {
    /* residual tolerance relative to the load, as the default of NL_INFO.dat */
    const TOL = 1e-6;
    const st = { method: 'newton', lam: 0.025, iters: [] };
    const wLim = (() => { let lo = 0, hi = H0; for (let i = 0; i < 60; i++) { const m = 0.5 * (lo + hi); if (dft(m) > 0) lo = m; else hi = m; } return lo; })();
    const pLim = ft(wLim);
    const plot = SC.canvas2d('', draw);
    plot.wrap.style.height = '340px';
    const out = h('div');
    function solve() {
      const it = [];
      let w = 0, ok = false;
      const k0 = dft(0);
      for (let j = 0; j < 60; j++) {
        const r = ft(w) - st.lam;
        it.push({ w, r });
        if (Math.abs(r) <= TOL * st.lam) { ok = true; break; }
        let k;
        if (st.method === 'newton') k = dft(w);
        else if (st.method === 'modified') k = k0;
        else k = w === 0 ? k0 : ft(w) / w;
        if (st.method === 'picard') { const wn = st.lam / k; it[it.length - 1].k = k; w = wn; } else { it[it.length - 1].k = k; w = w - r / k; }
        if (!isFinite(w) || Math.abs(w) > 5) break;
      }
      st.iters = it; st.ok = ok;
    }
    function draw(c, Wd, Hd) {
      c.fillStyle = '#070b16'; c.fillRect(0, 0, Wd, Hd);
      const pad = { l: 56, r: 14, t: 14, b: 32 }, xr = [-0.05, 1.25], yr = [-0.05, 0.075];
      const X = (x) => pad.l + (x - xr[0]) / (xr[1] - xr[0]) * (Wd - pad.l - pad.r);
      const Y = (y) => Hd - pad.b - (y - yr[0]) / (yr[1] - yr[0]) * (Hd - pad.t - pad.b);
      c.font = '11px Inter, Segoe UI, sans-serif'; c.strokeStyle = 'rgba(99,140,255,0.13)'; c.fillStyle = '#8b9cc0';
      for (let k = 0; k <= 5; k++) {
        const x = xr[0] + (xr[1] - xr[0]) * k / 5, y = yr[0] + (yr[1] - yr[0]) * k / 5;
        c.beginPath(); c.moveTo(X(x), pad.t); c.lineTo(X(x), Hd - pad.b); c.stroke();
        c.beginPath(); c.moveTo(pad.l, Y(y)); c.lineTo(Wd - pad.r, Y(y)); c.stroke();
        c.textAlign = 'center'; c.fillText(SC.fmt(x, 2), X(x), Hd - pad.b + 14);
        c.textAlign = 'right'; c.fillText(SC.fmt(y, 3), pad.l - 5, Y(y) + 4);
      }
      c.strokeStyle = 'rgba(232,236,244,0.4)'; c.beginPath(); c.moveTo(pad.l, Y(0)); c.lineTo(Wd - pad.r, Y(0)); c.stroke();
      c.fillStyle = '#e8ecf4'; c.textAlign = 'center'; c.fillText('apex displacement w', (pad.l + Wd) / 2, Hd - 3);
      c.save(); c.translate(12, Hd / 2); c.rotate(-Math.PI / 2); c.fillText('internal force f(w) and load λ', 0, 0); c.restore();
      c.save(); c.beginPath(); c.rect(pad.l, pad.t, Wd - pad.l - pad.r, Hd - pad.t - pad.b); c.clip();
      c.strokeStyle = 'rgba(232,236,244,0.75)'; c.lineWidth = 3; c.beginPath();
      for (let i = 0; i <= 300; i++) { const w = xr[0] + (xr[1] - xr[0]) * i / 300; i ? c.lineTo(X(w), Y(ft(w))) : c.moveTo(X(w), Y(ft(w))); }
      c.stroke();
      c.strokeStyle = '#f87171'; c.setLineDash([6, 4]); c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(pad.l, Y(st.lam)); c.lineTo(Wd - pad.r, Y(st.lam)); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#f472b6'; c.beginPath(); c.arc(X(wLim), Y(pLim), 4, 0, 2 * Math.PI); c.fill();
      c.fillText('limit point', X(wLim) + 30, Y(pLim) - 8);
      // iterations: from (w_j, f(w_j)) along the slope k to the load line, then down to the curve
      c.lineWidth = 1.5;
      st.iters.forEach((q, j) => {
        const nx = st.iters[j + 1];
        if (!nx) return;
        c.strokeStyle = '#facc15';
        c.beginPath();
        if (st.method === 'picard') { c.moveTo(X(0), Y(0)); c.lineTo(X(nx.w), Y(st.lam)); } else { c.moveTo(X(q.w), Y(ft(q.w))); c.lineTo(X(nx.w), Y(st.lam)); }
        c.stroke();
        c.strokeStyle = 'rgba(34,211,238,0.8)'; c.setLineDash([3, 3]);
        c.beginPath(); c.moveTo(X(nx.w), Y(st.lam)); c.lineTo(X(nx.w), Y(ft(nx.w))); c.stroke(); c.setLineDash([]);
      });
      st.iters.forEach((q, j) => { c.fillStyle = j === st.iters.length - 1 ? (st.ok ? '#34d399' : '#f87171') : '#22d3ee'; c.beginPath(); c.arc(X(q.w), Y(ft(q.w)), 3.5, 0, 2 * Math.PI); c.fill(); });
      c.restore();
      c.fillStyle = '#c9d4ee'; c.textAlign = 'left';
      c.fillText(`λ = ${st.lam.toFixed(4)}   limit load ${pLim.toFixed(4)}`, pad.l + 8, pad.t + 14);
    }
    function update() {
      solve(); plot.redraw();
      const rows = st.iters.map((q, j) => {
        const r = Math.abs(q.r), r0 = j > 0 ? Math.abs(st.iters[j - 1].r) : null, r00 = j > 1 ? Math.abs(st.iters[j - 2].r) : null;
        const order = r0 && r00 && r > 0 && r0 > 0 && r0 < 1 ? Math.log(r / r0) / Math.log(r0 / r00) : null;
        return [j, f(q.w, 6), r.toExponential(2), order && isFinite(order) ? order.toFixed(2) : ''];
      });
      const last = st.iters[st.iters.length - 1];
      out.innerHTML = '';
      out.append(h('div.note.' + (st.ok ? (last.w > 2 * wLim + 0.2 ? 'warn' : 'ok') : 'bad'),
        st.ok ? (last.w > 2 * wLim + 0.2 ? `Converged in ${st.iters.length - 1} iterations, but on the far branch (w = ${f(last.w, 3)}): the truss has snapped through. The path between the limit points is skipped.` : `Converged in ${st.iters.length - 1} iterations to w = ${f(last.w, 6)}.`)
          : (st.lam > pLim ? 'No convergence in 60 iterations: above the limit load there is no equilibrium near the start.' : 'No convergence in 60 iterations.')),
      ctx.table(['j', 'w<sub>j</sub>', '|r<sub>j</sub>|', 'order'], rows.slice(0, 14)),
      rows.length > 14 ? h('div.small.muted', `… ${rows.length - 14} more iterations`) : '',
      h('div.small.muted', { html: 'order = log(r<sub>j</sub>/r<sub>j−1</sub>) / log(r<sub>j−1</sub>/r<sub>j−2</sub>): 2 for Newton (quadratic), 1 for the others (linear).' }));
    }
    const seg = SC.seg([{ v: 'newton', t: 'Full Newton' }, { v: 'modified', t: 'Modified Newton' }, { v: 'picard', t: 'Picard (secant)' }], st.method, (v) => { st.method = v; update(); });
    el.append(h('div.card', h('div.sp-wgrid', plot.wrap, h('div',
      SC.control('Method', seg),
      slider('Load λ (one step from w = 0)', 0.002, 0.06, 0.0005, st.lam, (v) => { st.lam = v; update(); }, (v) => v.toFixed(4)),
      out))));
    update();
  };

  /* ---------------------------------------------------------------- benchmarks */
  const bench = (ctx, el) => {
    if (ctx.bench) return ctx.bench;
    el.append(h('div.note.warn', 'The results of the validation (TESTS/VALIDATION/results/nonlinear.json) were not found when the page was generated.'));
    return null;
  };
  const curveOf = (s, name) => (s.curves[name] ? s.curves[name][0].map((x, i) => [x, s.curves[name][1][i]]) : []);
  const checksLike = (B, re) => B.checks.filter((c) => re.test(c.name));
  const status = (c) => `<span class="tag ${c.status === 'PASS' ? 'g' : c.status === 'INFO' ? 'a' : 'r'}">${c.status}</span>`;

  W['bench-provenance'] = function (el, ctx) {
    const B = bench(ctx, el);
    if (!B) return;
    const pass = B.checks.filter((c) => c.status === 'PASS').length, fail = B.checks.filter((c) => c.status === 'FAIL').length;
    el.append(h('div.note.' + (fail ? 'bad' : 'ok'), { html: `Validation run of <b>${B.version || 'MUL2'}</b> (${B.commit || 'unknown commit'}): <b>${pass}</b> checks passed${fail ? `, <b>${fail}</b> failed` : ''}, ${B.checks.length - pass - fail} informative. The numbers below come from that run.` }));
  };

  W['bench-elastica'] = function (el, ctx) {
    const B = bench(ctx, el);
    if (!B) return;
    const s = B.series[0], T = B.tables[0];
    const ex = elasticaCurve().filter((p) => p[0] <= 3.3);
    el.append(h('div.card', h('div.sp-wgrid',
      ctx.chart([
        { pts: ex.map((p) => [p[0], p[1]]), color: '#34d399', label: 'w/L elastica' },
        { pts: ex.map((p) => [p[0], p[2]]), color: '#22d3ee', label: 'u/L elastica' },
        { pts: [[0, 0], [3.3, 1.1]], color: '#f87171', dash: [6, 4], label: 'w/L linear' },
        { pts: curveOf(s, 'w/L FE'), color: '#facc15', dotsOnly: true, r: 4.5, label: 'MUL2 108' },
        { pts: curveOf(s, 'u/L FE'), color: '#facc15', dotsOnly: true, r: 4.5 }], { height: 320, xlab: 'α = PL²/EI', ylab: 'tip displacement / L', x: [0, 3.3], y: [0, 1.1] }).wrap,
      h('div', ctx.table(T.headers, T.rows), h('p.small.muted', 'Newton it.: the largest number of iterations of a step (10 load steps).')))));
  };

  W['bench-column'] = function (el, ctx) {
    const B = bench(ctx, el);
    if (!B) return;
    const s = B.series[1], amp = [];
    for (let i = 0; i <= 60; i++) { const q = 0.88 * i / 60, u = Math.PI / 2 * Math.sqrt(q); amp.push([q, q === 0 ? 1 : 3 * (Math.tan(u) - u) / u ** 3]); }
    const rows = checksLike(B, /^beam-column/).map((c) => [c.name.replace(/^beam-column /, '').replace(/: .*/, ''), f(c.measured, 5), f(c.reference, 5), (100 * (c.measured / c.reference - 1)).toFixed(2) + ' %', status(c)]);
    el.append(h('div.card', h('div.sp-wgrid',
      ctx.chart([{ pts: amp, color: '#34d399', label: 'closed form 3(tan u − u)/u³' },
        { pts: [[0, 1], [0.88, 1]], color: '#f87171', dash: [6, 4], label: 'linear analysis' },
        { pts: curveOf(s, 'FE (108)'), color: '#facc15', dotsOnly: true, r: 4.5, label: 'MUL2 108' }], { height: 300, xlab: 'P / P_cr', ylab: 'w / w_lin', x: [0, 0.88] }).wrap,
      h('div', ctx.table(['P/P<sub>cr</sub>', 'w FE [m]', 'w closed form [m]', 'difference', ''], rows)))));
  };

  W['bench-arch'] = function (el, ctx) {
    const B = bench(ctx, el);
    if (!B) return;
    const s = B.series[2], T = B.tables[1];
    const names = Object.keys(s.curves);
    const cols = ['#34d399', '#638cff', '#f87171'];
    const series = names.map((n, i) => ({ pts: curveOf(s, n), color: cols[i % 3], label: n, dots: i > 0, width: i === 0 ? 3 : 1.5, r: 2.6 }));
    const lim = Math.max(...curveOf(s, names[0]).map((p) => p[1]));
    el.append(h('div.card', h('div.sp-wgrid',
      ctx.chart(series, { height: 360, xlab: 'crown displacement u_z [m] (downwards negative)', ylab: 'load factor λ',
        overlay: (c, X, Y, Wd) => { c.strokeStyle = '#f472b6'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(0, Y(lim)); c.lineTo(Wd, Y(lim)); c.stroke(); c.setLineDash([]); c.fillStyle = '#f472b6'; c.textAlign = 'right'; c.font = '11px Inter, Segoe UI, sans-serif'; c.fillText('limit load ' + lim.toFixed(3), Wd - 20, Y(lim) - 5); } }).wrap,
      h('div', ctx.table(T.headers, T.rows),
        h('p.small.muted', 'The crown moves down (negative u_z). The x axis runs from the inverted arch on the left to the start on the right: read the path from right to left.')))));
  };

  W['bench-thin'] = function (el, ctx) {
    const B = bench(ctx, el);
    if (!B) return;
    const T = B.tables[2];
    el.append(h('div.card', ctx.table(T.headers, T.rows)));
  };

  W['bench-checks'] = function (el, ctx) {
    const B = bench(ctx, el);
    if (!B) return;
    const rows = B.checks.map((c) => [status(c), c.name, c.measured == null ? '' : f(c.measured, 6), c.reference == null ? '' : f(c.reference, 6), c.tol ? (100 * c.err).toFixed(3) + ' % (tol ' + (100 * c.tol).toFixed(1) + ' %)' : '']);
    el.append(h('details.sp-quiz', h('summary', h('span.sp-q', 'All'), `the ${B.checks.length} checks of the nonlinear validation group`),
      h('div', { style: { padding: '6px 12px 12px' } }, ctx.table(['', 'check', 'MUL2', 'reference', 'error'], rows))));
  };
})();
