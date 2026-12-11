/* MUL2 learning path - widgets of Level 1 (Introduction to the CUF).

   bar-nucleus: a bar clamped at y = 0 under a distributed axial load,
   E A = 1, L = 1. Every element matrix comes from the nucleus
   k_ij = int N_j,y E A N_i,y dy and every load vector from
   P_j = int N_j q dy, integrated with five Gauss points (exact for the
   polynomials of these elements and loads). */
'use strict';

(function () {
  const W = window.SP_WIDGETS = window.SP_WIDGETS || {};
  const h = SC.h;
  const GP = [-0.906179845938664, -0.538469310105683, 0, 0.538469310105683, 0.906179845938664];
  const GW = [0.236926885056189, 0.478628670499366, 0.568888888888889, 0.478628670499366, 0.236926885056189];

  // Lagrange functions of n equally spaced nodes on [-1, 1] and their derivatives
  function lag(n, xi) {
    const x = Array.from({ length: n }, (_, a) => -1 + 2 * a / (n - 1));
    const N = [], dN = [];
    for (let a = 0; a < n; a++) {
      let p = 1, d = 0;
      for (let b = 0; b < n; b++) {
        if (b === a) continue;
        let t = 1 / (x[a] - x[b]);
        for (let c = 0; c < n; c++) if (c !== a && c !== b) t *= (xi - x[c]) / (x[a] - x[c]);
        d += t;
        p *= (xi - x[b]) / (x[a] - x[b]);
      }
      N.push(p); dN.push(d);
    }
    return { N, dN };
  }
  const LOADS = {
    uniform: { q: () => 1, u: (y) => y - y * y / 2, f: (y) => 1 - y, text: 'uniform q' },
    linear: { q: (y) => y, u: (y) => (y - y * y * y / 3) / 2, f: (y) => (1 - y * y) / 2, text: 'q growing linearly, q = q₀ y/L' },
  };

  // element matrix and load vector of an element [ya, yb] with n nodes
  function element(n, ya, yb, q) {
    const J = (yb - ya) / 2;
    const k = Array.from({ length: n }, () => new Array(n).fill(0)), p = new Array(n).fill(0);
    GP.forEach((xi, g) => {
      const { N, dN } = lag(n, xi);
      const y = ya + (xi + 1) * J;
      for (let j = 0; j < n; j++) {
        p[j] += GW[g] * J * N[j] * q(y);
        for (let i = 0; i < n; i++) k[j][i] += GW[g] * J * (dN[j] / J) * (dN[i] / J);
      }
    });
    return { k, p };
  }
  function solve(A, b) {
    const n = b.length, M = A.map((r, i) => r.concat(b[i]));
    for (let c = 0; c < n; c++) {
      let piv = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
      [M[c], M[piv]] = [M[piv], M[c]];
      for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let q = c; q <= n; q++) M[r][q] -= f * M[c][q]; }
    }
    const x = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let q = r + 1; q < n; q++) s -= M[r][q] * x[q]; x[r] = s / M[r][r]; }
    return x;
  }
  function model(nn, ne, load) {
    const L = LOADS[load], ndof = ne * (nn - 1) + 1;
    const K = Array.from({ length: ndof }, () => new Array(ndof).fill(0)), F = new Array(ndof).fill(0);
    for (let e = 0; e < ne; e++) {
      const { k, p } = element(nn, e / ne, (e + 1) / ne, L.q);
      const off = e * (nn - 1);
      for (let j = 0; j < nn; j++) { F[off + j] += p[j]; for (let i = 0; i < nn; i++) K[off + j][off + i] += k[j][i]; }
    }
    // clamp at node 0: drop its row and column
    const u = [0].concat(solve(K.slice(1).map((r) => r.slice(1)), F.slice(1)));
    const field = (y) => {
      const e = Math.min(ne - 1, Math.floor(y * ne)), ya = e / ne, J = 1 / (2 * ne);
      const xi = (y - ya) / J - 1, { N, dN } = lag(nn, xi);
      let v = 0, d = 0;
      for (let a = 0; a < nn; a++) { v += N[a] * u[e * (nn - 1) + a]; d += dN[a] / J * u[e * (nn - 1) + a]; }
      return [v, d];
    };
    return { u, field, ndof };
  }

  W['bar-nucleus'] = function (el, ctx) {
    const st = { nn: 2, ne: 2, load: 'uniform' };
    const out = h('div');
    const plots = h('div.sp-wgrid');
    function update() {
      const L = LOADS[st.load], M = model(st.nn, st.ne, st.load);
      const ex = [], exf = [], fe = [], fef = [], nodes = [];
      for (let q = 0; q <= 200; q++) { const y = q / 200; ex.push([y, L.u(y)]); exf.push([y, L.f(y)]); }
      for (let e = 0; e < st.ne; e++) for (let q = 0; q <= 40; q++) {
        const y = Math.min((e + q / 40) / st.ne, 1 - 1e-9) + (q === 0 ? 1e-9 : 0);
        const [v, d] = M.field(y);
        fe.push([y, v]); fef.push([y, d]);
      }
      M.u.forEach((v, a) => nodes.push([a / (M.ndof - 1), v]));
      plots.innerHTML = '';
      plots.append(
        ctx.chart([{ pts: ex, color: '#34d399', label: 'exact u_y', width: 3 }, { pts: fe, color: '#facc15', label: 'finite elements', dash: [5, 3] },
          { pts: nodes, color: '#facc15', dotsOnly: true, r: 4 }], { height: 260, xlab: 'y / L', ylab: 'u_y EA / (q₀ L²)', x: [0, 1] }).wrap,
        ctx.chart([{ pts: exf, color: '#34d399', label: 'exact N', width: 3 }, { pts: fef, color: '#f472b6', label: 'finite elements' }],
          { height: 260, xlab: 'y / L', ylab: 'axial force N / (q₀ L)', x: [0, 1] }).wrap);
      // the element matrix of the first element, scaled to integers
      const { k } = element(st.nn, 0, 1, () => 0);
      const den = { 2: 1, 3: 3, 4: 40 }[st.nn];
      const tip = M.u[M.u.length - 1], tipEx = L.u(1);
      out.innerHTML = '';
      out.append(
        h('div', h('span.lbl', { html: `Element matrix from the nucleus, k<sub>ij</sub> × ${den} L<sub>e</sub>/EA` }),
          h('div.sp-mat', { style: `grid-template-columns: repeat(${st.nn}, auto)` }, k.flat().map((v) => h('span', String(Math.round(v * den)))))),
        ctx.table(['', 'finite elements', 'exact'], [
          ['unknowns (clamp removed)', String(M.ndof - 1), ''],
          ['tip displacement', tip.toFixed(6), tipEx.toFixed(6)],
          ['axial force at the clamp', M.field(1e-9)[1].toFixed(4), L.f(0).toFixed(4)]]));
    }
    el.append(h('div.card',
      h('div.sp-wgrid',
        h('div',
          SC.control('Element', SC.seg([2, 3, 4].map((v) => ({ v, t: 'B' + v + (v === 2 ? ' (linear)' : v === 3 ? ' (quadratic)' : ' (cubic)') })), st.nn, (v) => { st.nn = +v; update(); })),
          SC.control('Number of elements', SC.seg([1, 2, 4, 8].map((v) => ({ v, t: String(v) })), st.ne, (v) => { st.ne = +v; update(); })),
          SC.control('Load', SC.seg(Object.keys(LOADS).map((v) => ({ v, t: LOADS[v].text })), st.load, (v) => { st.load = v; update(); }))),
        out),
      h('div', { style: { marginTop: '12px' } }, plots)));
    update();
  };
})();
