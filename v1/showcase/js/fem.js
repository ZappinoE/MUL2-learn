/* MUL2 capability showcase - shape functions of the program.

   Node orders are those of MUL2 (TESTS/VALIDATION/vlib.py Q_PATTERN and
   H_PATTERN, User Guide "Element node order"); the hierarchical (HLE)
   functions follow Theoretical Guide chapter 7; the tying points follow
   the table "Tied strain rows and tying points" of the MITC chapter. */
'use strict';

(function (SC) {
  const F = {};

  F.grid = (p) => Array.from({ length: p + 1 }, (_, k) => -1 + 2 * k / p);
  F.lag = function (nodes, k, x) {
    let v = 1;
    for (let j = 0; j < nodes.length; j++) if (j !== k) v *= (x - nodes[j]) / (nodes[k] - nodes[j]);
    return v;
  };

  /* ------------------------------------------------------------ 1D */
  F.lineNodes = (n) => F.grid(n - 1);
  F.line = (n, x) => { const g = F.grid(n - 1); return g.map((_, k) => F.lag(g, k, x)); };

  /* ------------------------------------------------------------ quads */
  // (a, b) 1-based grid indices of each node, in the MUL2 order
  F.Q_PATTERN = {
    Q4: [1, [[1, 1], [2, 1], [2, 2], [1, 2]]],
    Q9: [2, [[1, 1], [2, 1], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [1, 2], [2, 2]]],
    Q16: [3, [[1, 1], [2, 1], [3, 1], [4, 1], [4, 2], [4, 3], [4, 4], [3, 4], [2, 4], [1, 4],
      [1, 3], [1, 2], [2, 2], [3, 2], [3, 3], [2, 3]]],
  };
  F.quadNodes = (topo) => {
    const [p, pat] = F.Q_PATTERN[topo]; const g = F.grid(p);
    return pat.map(([a, b]) => [g[a - 1], g[b - 1]]);
  };
  F.quad = (topo, r, s) => {
    const [p, pat] = F.Q_PATTERN[topo]; const g = F.grid(p);
    return pat.map(([a, b]) => F.lag(g, a - 1, r) * F.lag(g, b - 1, s));
  };

  /* ------------------------------------------------------------ triangles */
  F.triNodes = (topo) => (topo === 'T3' ? [[0, 0], [1, 0], [0, 1]]
    : [[0, 0], [1, 0], [0, 1], [0.5, 0], [0.5, 0.5], [0, 0.5]]);
  F.tri = (topo, xi, eta) => {
    const l1 = 1 - xi - eta;
    if (topo === 'T3') return [l1, xi, eta];
    return [l1 * (2 * l1 - 1), xi * (2 * xi - 1), eta * (2 * eta - 1), 4 * l1 * xi, 4 * xi * eta, 4 * eta * l1];
  };

  /* ------------------------------------------------------------ hexahedra */
  const H27a = [1, 3, 3, 1, 1, 3, 3, 1, 2, 1, 1, 3, 3, 2, 3, 1, 2, 1, 3, 2, 2, 2, 1, 3, 2, 2, 2];
  const H27b = [1, 1, 3, 3, 1, 1, 3, 3, 1, 2, 1, 2, 1, 3, 3, 3, 1, 2, 2, 3, 2, 1, 2, 2, 3, 2, 2];
  const H27c = [1, 1, 1, 1, 3, 3, 3, 3, 1, 1, 2, 1, 2, 1, 2, 2, 3, 3, 3, 3, 1, 2, 2, 2, 2, 3, 2];
  F.H_PATTERN = {
    H8: [1, [[1, 1, 1], [2, 1, 1], [2, 2, 1], [1, 2, 1], [1, 1, 2], [2, 1, 2], [2, 2, 2], [1, 2, 2]]],
    H27: [2, H27a.map((a, i) => [a, H27b[i], H27c[i]])],
  };
  F.hexNodes = (topo) => {
    const [p, pat] = F.H_PATTERN[topo]; const g = F.grid(p);
    return pat.map(([a, b, c]) => [g[a - 1], g[b - 1], g[c - 1]]);
  };
  F.hex = (topo, r, s, t) => {
    const [p, pat] = F.H_PATTERN[topo]; const g = F.grid(p);
    return pat.map(([a, b, c]) => F.lag(g, a - 1, r) * F.lag(g, b - 1, s) * F.lag(g, c - 1, t));
  };

  /* ------------------------------------------------------------ Gauss */
  const GL = {
    1: [0],
    2: [-1 / Math.sqrt(3), 1 / Math.sqrt(3)],
    3: [-Math.sqrt(0.6), 0, Math.sqrt(0.6)],
    4: [-0.861136311594053, -0.339981043584856, 0.339981043584856, 0.861136311594053],
  };
  F.gauss = (n) => GL[n] || [];

  /* ------------------------------------------------------------ Taylor */
  // monomials x^a z^b, a + b <= N, by degree and inside a degree by the power of z
  F.taylorTerms = function (N) {
    const out = [];
    for (let n = 0; n <= N; n++) for (let b = 0; b <= n; b++) out.push([n - b, b]);
    return out;
  };
  F.monoLabel = function (a, b, v1 = 'x', v2 = 'z') {
    if (a === 0 && b === 0) return '1';
    const part = (v, e) => (e === 0 ? '' : e === 1 ? v : v + SC.sup(e));
    return part(v1, a) + part(v2, b);
  };

  /* ------------------------------------------------------------ HLE */
  F.legendre = function (n, x) {
    if (n === 0) return 1;
    let p0 = 1, p1 = x;
    for (let k = 2; k <= n; k++) { const p2 = ((2 * k - 1) * x * p1 - (k - 1) * p0) / k; p0 = p1; p1 = p2; }
    return p1;
  };
  // phi_k = (L_k - L_{k-2}) / sqrt(2 (2k - 1)), k >= 2: zero at +-1
  F.phi = (k, x) => (F.legendre(k, x) - F.legendre(k - 2, x)) / Math.sqrt(2 * (2 * k - 1));
  const VERT = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  // modes of one HQ4 cell of order p, in the order of the paper
  F.hleModes = function (p) {
    const m = [];
    for (let v = 0; v < 4; v++) m.push({ kind: 'vertex', v });
    for (let k = 2; k <= p; k++) {
      for (let s = 0; s < 4; s++) m.push({ kind: 'side', side: s, k });
      if (k >= 4) for (let i = 2; i <= k - 2; i++) m.push({ kind: 'internal', i, j: k - i });
    }
    return m;
  };
  F.hleCount = (p) => (p < 4 ? 4 * p : 4 + 4 * (p - 1) + (p - 2) * (p - 3) / 2);
  F.hleEval = function (mode, r, s) {
    if (mode.kind === 'vertex') { const [a, b] = VERT[mode.v]; return 0.25 * (1 + a * r) * (1 + b * s); }
    if (mode.kind === 'side') {
      const k = mode.k;
      switch (mode.side) {
        case 0: return 0.5 * (1 - s) * F.phi(k, r);
        case 1: return 0.5 * (1 + r) * F.phi(k, s);
        case 2: return 0.5 * (1 + s) * F.phi(k, r);
        default: return 0.5 * (1 - r) * F.phi(k, s);
      }
    }
    return F.phi(mode.i, r) * F.phi(mode.j, s);
  };
  // local vertices (start, end) of the parameter of each side: s1 v1->v2,
  // s2 v2->v3, s3 v4->v3, s4 v1->v4
  F.HLE_SIDE = [[0, 1], [1, 2], [3, 2], [0, 3]];

  /* ------------------------------------------------------------ MITC tying */
  const a = 1 / Math.sqrt(3), b = Math.sqrt(0.6);
  const c = 0.861136311594053, d = 0.339981043584856;
  const tens = (xs, ys) => { const o = []; ys.forEach((y) => xs.forEach((x) => o.push([x, y]))); return o; };
  F.TYING = {
    B2: [{ rows: 'γyz, γxy (5, 6)', pts: [[0]], field: 'constant' }],
    B3: [{ rows: 'γyz, γxy (5, 6)', pts: [[-a], [a]], field: 'linear' }],
    B4: [{ rows: 'γyz, γxy (5, 6)', pts: [[-b], [0], [b]], field: 'quadratic' }],
    Q4: [
      { rows: 'γxz (4)', pts: tens([0], [-1, 1]), field: 'constant in ξ, linear in η' },
      { rows: 'γyz (5)', pts: tens([-1, 1], [0]), field: 'linear in ξ, constant in η' }],
    Q9: [
      { rows: 'εxx, γxz (1, 4)', pts: tens([-a, a], [-b, 0, b]), field: 'linear in ξ, quadratic in η' },
      { rows: 'εyy, γyz (2, 5)', pts: tens([-b, 0, b], [-a, a]), field: 'quadratic in ξ, linear in η' },
      { rows: 'γxy (6)', pts: tens([-a, a], [-a, a]), field: 'bilinear' }],
    Q16: [
      { rows: 'εxx, γxz (1, 4)', pts: tens([-b, 0, b], [-c, -d, d, c]), field: 'quadratic in ξ, cubic in η' },
      { rows: 'εyy, γyz (2, 5)', pts: tens([-c, -d, d, c], [-b, 0, b]), field: 'cubic in ξ, quadratic in η' },
      { rows: 'γxy (6)', pts: tens([-b, 0, b], [-b, 0, b]), field: 'biquadratic' }],
  };

  SC.fem = F;
})(window.SC);
