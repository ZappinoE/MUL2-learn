/* MUL2 capability showcase - page 1: the Carrera Unified Formulation.

   The stiffness matrix of one beam element is built here exactly as in the
   Theoretical Guide (chapter "The fundamental nucleus"):
     K^{tau s i j}_{kh} = sum_{d,d'} C_{P(k,d) P(h,d')} I^{dd'}_{ji} E^{dd'}_{s tau}
   with the structural integrals I on the axis and the expansion integrals E
   on a rectangular section, for an isotropic 3D law (E = 1, nu = 0.3).
   The element order of the unknowns is node, then component, then term. */
'use strict';

(function (SC) {
  const h = SC.h, F = SC.fem;
  const B = 1.0, H = 1.0, LEN = 2.0, NU = 0.3;
  const LAM = NU / ((1 + NU) * (1 - 2 * NU)), MU = 1 / (2 * (1 + NU));
  const C = [[LAM + 2 * MU, LAM, LAM, 0, 0, 0], [LAM, LAM + 2 * MU, LAM, 0, 0, 0], [LAM, LAM, LAM + 2 * MU, 0, 0, 0],
    [0, 0, 0, MU, 0, 0], [0, 0, 0, 0, MU, 0], [0, 0, 0, 0, 0, MU]];
  const P = [[0, 5, 3], [5, 1, 4], [3, 4, 2]];            // Voigt incidence (0-based)
  const DIR = ['x', 'y', 'z'];

  // derivative of a 1D Lagrange polynomial
  function lagD(nodes, k, x) {
    let s = 0;
    for (let m = 0; m < nodes.length; m++) {
      if (m === k) continue;
      let p = 1 / (nodes[k] - nodes[m]);
      for (let j = 0; j < nodes.length; j++) if (j !== k && j !== m) p *= (x - nodes[j]) / (nodes[k] - nodes[j]);
      s += p;
    }
    return s;
  }
  const mom = (n, half) => (n % 2 ? 0 : 2 * Math.pow(half, n + 1) / (n + 1));

  function build(nn, N) {
    const terms = F.taylorTerms(N), T = terms.length;
    // expansion factor of the derivative d of term t: list of [coef, a, b]
    const ef = (t, d) => {
      const [a, b] = terms[t];
      if (d === 1) return [[1, a, b]];
      if (d === 0) return a ? [[a, a - 1, b]] : [];
      return b ? [[b, a, b - 1]] : [];
    };
    const E = (s, t, d, dd) => {
      let v = 0;
      for (const [c1, a1, b1] of ef(s, d)) for (const [c2, a2, b2] of ef(t, dd)) v += c1 * c2 * mom(a1 + a2, B / 2) * mom(b1 + b2, H / 2);
      return v;
    };
    const g = F.grid(nn - 1), gp = [-0.861136311594053, -0.339981043584856, 0.339981043584856, 0.861136311594053];
    const gw = [0.347854845137454, 0.652145154862546, 0.652145154862546, 0.347854845137454];
    const J = LEN / 2;
    const sf = (i, d, xi) => (d === 1 ? lagD(g, i, xi) / J : F.lag(g, i, xi));
    const I = (j, i, d, dd) => gp.reduce((acc, xi, q) => acc + gw[q] * J * sf(j, d, xi) * sf(i, dd, xi), 0);
    const n = 3 * T * nn;
    const K = new Float64Array(n * n);
    const nucleus = (tau, s, i, j) => {
      const out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (let k = 0; k < 3; k++) for (let hh = 0; hh < 3; hh++) {
        let v = 0;
        for (let d = 0; d < 3; d++) for (let dd = 0; dd < 3; dd++) {
          const c = C[P[k][d]][P[hh][dd]];
          if (c) v += c * I(j, i, d, dd) * E(s, tau, d, dd);
        }
        out[k][hh] = v;
      }
      return out;
    };
    const row = (j, k, s) => j * 3 * T + k * T + s;
    for (let i = 0; i < nn; i++) for (let j = 0; j < nn; j++) for (let tau = 0; tau < T; tau++) for (let s = 0; s < T; s++) {
      const k3 = nucleus(tau, s, i, j);
      for (let k = 0; k < 3; k++) for (let hh = 0; hh < 3; hh++) K[row(j, k, s) * n + row(i, hh, tau)] = k3[k][hh];
    }
    let max = 0; for (const v of K) max = Math.max(max, Math.abs(v));
    return { terms, T, n, K, max, nucleus, row };
  }

  const BEAM_FN = {
    xx: 'C₁₁ E<sub>τ,x s,x</sub> I<sub>ij</sub> + C₄₄ E<sub>τ,z s,z</sub> I<sub>ij</sub> + C₆₆ E<sub>τs</sub> I<sub>i,y j,y</sub>',
    xy: 'C₁₂ E<sub>τ s,x</sub> I<sub>i,y j</sub> + C₆₆ E<sub>τ,x s</sub> I<sub>i j,y</sub>',
    xz: 'C₁₃ E<sub>τ,z s,x</sub> I<sub>ij</sub> + C₄₄ E<sub>τ,x s,z</sub> I<sub>ij</sub>',
    yx: 'C₁₂ E<sub>τ,x s</sub> I<sub>i j,y</sub> + C₆₆ E<sub>τ s,x</sub> I<sub>i,y j</sub>',
    yy: 'C₂₂ E<sub>τs</sub> I<sub>i,y j,y</sub> + C₆₆ E<sub>τ,x s,x</sub> I<sub>ij</sub> + C₅₅ E<sub>τ,z s,z</sub> I<sub>ij</sub>',
    yz: 'C₂₃ E<sub>τ,z s</sub> I<sub>i j,y</sub> + C₅₅ E<sub>τ s,z</sub> I<sub>i,y j</sub>',
    zx: 'C₁₃ E<sub>τ,x s,z</sub> I<sub>ij</sub> + C₄₄ E<sub>τ,z s,x</sub> I<sub>ij</sub>',
    zy: 'C₂₃ E<sub>τ s,z</sub> I<sub>i,y j</sub> + C₅₅ E<sub>τ,z s</sub> I<sub>i j,y</sub>',
    zz: 'C₃₃ E<sub>τ,z s,z</sub> I<sub>ij</sub> + C₄₄ E<sub>τ,x s,x</sub> I<sub>ij</sub> + C₅₅ E<sub>τs</sub> I<sub>i,y j,y</sub>',
  };

  SC.sections.push({
    id: 'cuf',
    title: 'The Carrera Unified Formulation',
    sub: 'Expansions, fundamental nucleus, four loops',
    kicker: 'Introduction',
    lead: 'CUF starts from three-dimensional elasticity: a 3D displacement field and the full 3D constitutive law. The field is split into a known function of the section (or thickness) times an unknown function of the axis (or surface): the richer the expansion, the closer to the 3D solution. Every element, for every theory, is built from one 3 × 3 block — the fundamental nucleus.',
    mount(root) {
      mountStory(root);
      mountCBeam(root);
      root.append(h('h2', { style: { margin: '26px 0 8px', fontSize: '20px' } }, 'The fundamental nucleus, live'));
      const st = { el: 'B3', N: 1, i: 0, j: 0, tau: 1, s: 1, k: 1, hh: 1, upto: null };
      let M;
      const plot = SC.canvas2d('', draw);
      plot.wrap.style.height = '470px';
      const nuc = h('div');
      const pick = h('div');
      const tip = h('div.small.muted', { style: { minHeight: '20px', marginTop: '6px' } });
      const playBtn = h('button.btn', '▶ Play the four loops');
      const controls = h('div.card', h('h3', 'Element'),
        SC.control('Structural element (N_i)', SC.seg(['B2', 'B3', 'B4'].map((v) => ({ v, t: v })), st.el, (v) => { st.el = v; rebuild(); })),
        SC.control('Taylor order of the section (F_τ)', SC.seg([0, 1, 2, 3].map((v) => ({ v, t: 'TE ' + v })), st.N, (v) => { st.N = v; rebuild(); })),
        pick, playBtn, nuc);
      const theory = h('div.grid.two', { style: { marginTop: '16px' } },
        h('div.card', h('h3', 'The idea'),
          h('div.formula', { html: 'u(x,y,z) = Σ<sub>τ</sub> F<sub>τ</sub>(x,z) u<sub>τ</sub>(y),&nbsp;&nbsp; u<sub>τ</sub>(y) = Σ<sub>i</sub> N<sub>i</sub>(y) u<sub>τi</sub>' }),
          h('p', 'The kinematic theory is not hard-coded: it is the list of functions F_τ (Taylor monomials, Lagrange functions of a section mesh, hierarchical Legendre modes). The finite element supplies N_i. The code multiplies two scalar functions and their derivatives.'),
          h('table.t', h('tr', h('th', 'Family'), h('th', 'N_i (structural)'), h('th', 'F_τ (expansion)'), h('th', 'Page')),
            h('tr', h('td', 'beam'), h('td', 'N_i(y): B2, B3, B4'), h('td', 'F_τ(x, z): section'), h('td', '3')),
            h('tr', h('td', 'plate / shell'), h('td', 'N_i(x, y): Q4, Q9, Q16, T3, T6'), h('td', 'F_τ(z): thickness'), h('td', '4')),
            h('tr', h('td', 'solid'), h('td', 'N_i(x, y, z): H8, H27'), h('td', 'F = 1'), h('td', '2')))),
        h('div.card', h('h3', 'The fundamental nucleus'),
          h('div.formula', { html: 'K<sup>τsij</sup><sub>kh</sub> = Σ<sub>d,d′</sub> C<sub>P(k,d) P(h,d′)</sub> · I<sup>dd′</sup><sub>ji</sub> · E<sup>dd′</sup><sub>sτ</sub>' }),
          h('ul',
            h('li', { html: '<b>I</b> — structural integrals of N_j, N_i (or their derivatives) along the element;' }),
            h('li', { html: '<b>E</b> — expansion integrals of F_s, F_τ (or their derivatives) over the section;' }),
            h('li', { html: '<b>P(k,d)</b> — the Voigt row that contains ∂u<sub>k</sub>/∂d: the same nine expressions for every theory.' })),
          h('div.note', 'Theory invariance: the expression contains neither the number of terms nor the type of F_τ. Changing TE 1 into TE 4 or into a Lagrange section changes only the loop bounds.'),
          h('div.small.muted', 'Numbers on this page: isotropic 3D law (E = 1, ν = 0.3, no Poisson correction), section 1 × 1, element length 2.')));
      const input = SC.inputCard('How it is written in the input', 'The beam element of this page as an input: the expansion is a word of NODES.dat, the structural element a record of CONNECTIVITY.dat, the section domain the expansion mesh.');
      root.append(h('div.grid.stage', h('div.card', h('h3', 'Element stiffness matrix — one block per (i, j, τ, s)'), plot.wrap, tip), controls), theory, input);

      function rebuild() {
        stop();
        const nn = +st.el[1];
        M = build(nn, st.N);
        st.i = Math.min(st.i, nn - 1); st.j = Math.min(st.j, nn - 1);
        st.tau = Math.min(st.tau, M.T - 1); st.s = Math.min(st.s, M.T - 1);
        refresh();
      }

      function selectors() {
        const nn = +st.el[1];
        const nodeSeg = (key) => SC.seg(Array.from({ length: nn }, (_, q) => ({ v: q, t: String(q + 1) })), st[key], (v) => { st[key] = v; refresh(); });
        const termSeg = (key) => SC.seg(M.terms.map(([a, b], q) => ({ v: q, t: F.monoLabel(a, b) })), st[key], (v) => { st[key] = v; refresh(); });
        pick.innerHTML = '';
        pick.append(h('div.row', SC.control('i (trial node)', nodeSeg('i')), SC.control('j (test node)', nodeSeg('j'))),
          SC.control('τ (trial term F_τ)', termSeg('tau')), SC.control('s (test term F_s)', termSeg('s')));
      }

      function refresh() {
        selectors();
        const k3 = M.nucleus(st.tau, st.s, st.i, st.j);
        const lab = (q) => F.monoLabel(...M.terms[q]);
        nuc.innerHTML = '';
        const tbl = h('table.t', h('tr', h('th', ''), DIR.map((d) => h('th', 'u' + d))),
          [0, 1, 2].map((k) => h('tr', h('th', 'δu' + DIR[k]), [0, 1, 2].map((hh) => h('td.mono' + (k === st.k && hh === st.hh ? '.hlc' : ''),
            { style: { cursor: 'pointer' }, onclick: () => { st.k = k; st.hh = hh; refresh(); } }, SC.fmt(k3[k][hh], 4))))));
        nuc.append(h('h4', { style: { marginTop: '14px' }, html: `Nucleus K<sup>τsij</sup>: τ = ${lab(st.tau)}, s = ${lab(st.s)}, i = ${st.i + 1}, j = ${st.j + 1}` }), tbl,
          h('div.formula.small', { html: `K<sub>${DIR[st.k]}${DIR[st.hh]}</sub> = ${BEAM_FN[DIR[st.k] + DIR[st.hh]]}` }),
          h('div.small.muted', 'Click an entry of the table. Rows: virtual displacement δu_k (test s, j); columns: displacement u_h (trial τ, i).'));
        tip.textContent = `${M.n} × ${M.n} element matrix = ${+st.el[1]} nodes × 3 components × ${M.T} terms; ${(+st.el[1] * M.T) ** 2} nuclei. Click a cell to select its nucleus.`;
        updateInput();
        plot.redraw();
      }

      function draw(ctx, W, Hh) {
        if (!M) return;
        const S = Math.min(W - 40, Hh - 40), c = S / M.n, ox = (W - S) / 2 + 10, oy = 26;
        plot.geom = { ox, oy, S, c };
        const T = M.T, nn = +st.el[1];
        const limit = st.upto == null ? Infinity : st.upto;
        // order of the loops: i, j, tau, s -> index of a nucleus
        const order = (i, j, tau, s) => ((i * nn + j) * T + tau) * T + s;
        ctx.fillStyle = '#070b16'; ctx.fillRect(ox, oy, S, S);
        for (let r = 0; r < M.n; r++) {
          const j = Math.floor(r / (3 * T)), s = r % T;
          for (let q = 0; q < M.n; q++) {
            const i = Math.floor(q / (3 * T)), tau = q % T;
            if (order(i, j, tau, s) >= limit) continue;
            const v = Math.abs(M.K[r * M.n + q]);
            if (v < 1e-12 * M.max) continue;
            const t = 1 + Math.log10(v / M.max) / 6;
            ctx.fillStyle = SC.rgb(SC.sequential(Math.max(0.05, t)));
            ctx.fillRect(ox + q * c, oy + r * c, Math.max(1, c - (c > 4 ? 0.5 : 0)), Math.max(1, c - (c > 4 ? 0.5 : 0)));
          }
        }
        // node and component bands
        ctx.strokeStyle = 'rgba(232,236,244,0.35)'; ctx.lineWidth = 1;
        for (let a = 1; a < nn; a++) {
          const p = a * 3 * T * c;
          ctx.beginPath(); ctx.moveTo(ox + p, oy); ctx.lineTo(ox + p, oy + S); ctx.moveTo(ox, oy + p); ctx.lineTo(ox + S, oy + p); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(139,156,192,0.15)';
        for (let a = 1; a < 3 * nn; a++) {
          if (a % 3 === 0) continue;
          const p = a * T * c;
          ctx.beginPath(); ctx.moveTo(ox + p, oy); ctx.lineTo(ox + p, oy + S); ctx.moveTo(ox, oy + p); ctx.lineTo(ox + S, oy + p); ctx.stroke();
        }
        ctx.fillStyle = '#8b9cc0'; ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'center';
        for (let a = 0; a < nn; a++) {
          ctx.fillText(`node ${a + 1} (i)`, ox + (a + 0.5) * 3 * T * c, oy - 8);
          ctx.save(); ctx.translate(ox - 10, oy + (a + 0.5) * 3 * T * c); ctx.rotate(-Math.PI / 2); ctx.fillText(`node ${a + 1} (j)`, 0, 0); ctx.restore();
        }
        // the 9 cells of the selected nucleus
        for (let k = 0; k < 3; k++) for (let hh = 0; hh < 3; hh++) {
          const r = M.row(st.j, k, st.s), q = M.row(st.i, hh, st.tau);
          ctx.strokeStyle = k === st.k && hh === st.hh ? '#ffffff' : '#facc15';
          ctx.lineWidth = k === st.k && hh === st.hh ? 2.5 : 1.8;
          const m = Math.max(c, 5);
          ctx.strokeRect(ox + q * c + c / 2 - m / 2, oy + r * c + c / 2 - m / 2, m, m);
        }
        if (st.upto != null) {
          ctx.fillStyle = '#facc15'; ctx.textAlign = 'right';
          ctx.fillText(`nucleus ${Math.min(st.upto, (nn * T) ** 2)} / ${(nn * T) ** 2}`, ox + S, oy + S + 16);
        }
      }
      plot.canvas.addEventListener('click', (e) => {
        if (!plot.geom) return;
        const r = plot.canvas.getBoundingClientRect(), { ox, oy, c } = plot.geom;
        const q = Math.floor((e.clientX - r.left - ox) / c), rr = Math.floor((e.clientY - r.top - oy) / c);
        if (q < 0 || rr < 0 || q >= M.n || rr >= M.n) return;
        const T = M.T;
        st.j = Math.floor(rr / (3 * T)); st.k = Math.floor((rr % (3 * T)) / T); st.s = rr % T;
        st.i = Math.floor(q / (3 * T)); st.hh = Math.floor((q % (3 * T)) / T); st.tau = q % T;
        stop(); refresh();
      });

      let timer = null;
      function stop() { if (timer) clearInterval(timer); timer = null; st.upto = null; playBtn.textContent = '▶ Play the four loops'; }
      playBtn.addEventListener('click', () => {
        if (timer) { stop(); plot.redraw(); return; }
        const nn = +st.el[1], T = M.T, total = (nn * T) ** 2;
        st.upto = 0; playBtn.textContent = '■ Stop';
        const per = Math.max(1, Math.round(total / 60));
        timer = setInterval(() => {
          st.upto += per;
          // the current nucleus becomes the selection
          const idx = Math.min(st.upto, total) - 1;
          st.s = idx % T; st.tau = Math.floor(idx / T) % T; st.j = Math.floor(idx / (T * T)) % nn; st.i = Math.floor(idx / (T * T * nn));
          selectors();
          plot.redraw();
          if (st.upto >= total) { clearInterval(timer); timer = null; playBtn.textContent = '▶ Play the four loops'; setTimeout(() => { st.upto = null; refresh(); }, 600); }
        }, 120);
      });

      function updateInput() {
        const nn = +st.el[1];
        const nodes = [String(nn), ''].concat(Array.from({ length: nn }, (_, q) => `${q + 1}  0.0  ${SC.num(LEN * q / (nn - 1))}  0.0  TE ${st.N}`));
        input.set([
          { name: 'NODES.dat', text: nodes.join('\n'), hl: /TE \d$/, note: `<code>TE ${st.N}</code>: the expansion F_τ (${M.T} monomials). Change it and the matrix above changes size, the formula does not.` },
          { name: 'CONNECTIVITY.dat', text: ['1', '', `${st.el} 1   ${Array.from({ length: nn }, (_, q) => q + 1).join(' ')}   1  1`].join('\n'), hl: [3], note: `<code>${st.el}</code>: the structural functions N_i; the last number points to the section files EXP_*_01.` },
          { name: 'EXP_MESH_01.dat', text: ['4', '', '1  -0.5 0.0 -0.5', '2   0.5 0.0 -0.5', '3   0.5 0.0  0.5', '4  -0.5 0.0  0.5'].join('\n'), hl: [], note: 'The section domain over which the expansion integrals E are computed.' },
          { name: 'EXP_CONN_01.dat', text: ['1', '', 'Q4 1  1   1 2 3 4'].join('\n'), hl: [3], note: 'One Q4 sub-element with lamination 1 (material and angles: Appendix A1, Materials and laminations).' },
          { name: 'ANALYSIS.dat', text: ['101', '', '1 modes', '', 'MITC', 'MITC', 'NONE', 'POISSON NONE'].join('\n'), hl: [8], note: 'The matrix of this page uses the three-dimensional law; by default MUL2 condenses it for TE 0 and TE 1 (Poisson correction).' },
        ]);
      }

      rebuild();
      return () => { stop(); stopViews(); };
    },
  });

  /* ------------------------------------------------ from 3D to CUF (story) */
  const VIEWS = [];
  function stopViews() { VIEWS.splice(0).forEach((v) => v.stopAnimation()); }
  const STORY = [
    {
      t: '3D elasticity',
      html: `<p>The starting point is the <b>three-dimensional</b> problem: a displacement field with three components, functions of the three coordinates, the 3D strains and the full 3D constitutive law.</p>
<div class="formula">u(x, y, z) = [u<sub>x</sub>, u<sub>y</sub>, u<sub>z</sub>]<sup>T</sup>,&nbsp;&nbsp; ε = D u&nbsp; (6 components),&nbsp;&nbsp; σ = C ε,&nbsp; C = 6 × 6</div>
<p>No plane-stress or uniaxial reduction, no shear correction factor, no assumption on how the section deforms: σ<sub>zz</sub>, σ<sub>xz</sub>, σ<sub>yz</sub> are all there. The only approximation is how rich the expansion is.</p>`,
    },
    {
      t: 'Split the coordinates',
      html: `<p>The coordinates are split into those of the <b>axis</b> (the long dimension, y) and those of the <b>section</b> (x, z). The field is a sum of products: known functions of the section times unknown functions of the axis.</p>
<div class="formula">u(x, y, z) = F<sub>τ</sub>(x, z) u<sub>τ</sub>(y),&nbsp;&nbsp; τ = 1 … M&nbsp;&nbsp;(beam)<br>u(x, y, z) = F<sub>τ</sub>(z) u<sub>τ</sub>(x, y)&nbsp;&nbsp;(plate, shell)</div>
<p>F<sub>τ</sub> is the <b>theory</b>: 1, x, z (rigid section) are Euler–Bernoulli / Timoshenko-like; x², xz, z² add the in-plane deformation of the section; higher terms the warping and the distortion; Lagrange functions describe each wall of the section. M can be as large as needed: the 3D problem is approached by enriching F<sub>τ</sub>.</p>`,
    },
    {
      t: 'Finite elements on the axis',
      html: `<p>The unknown functions of the axis are interpolated with the finite element shape functions:</p>
<div class="formula">u<sub>τ</sub>(y) = N<sub>i</sub>(y) u<sub>τi</sub>&nbsp;&nbsp; ⇒ &nbsp;&nbsp; u(x, y, z) = F<sub>τ</sub>(x, z) N<sub>i</sub>(y) u<sub>τi</sub></div>
<p>The unknowns u<sub>τi</sub> are 3 numbers per node and per term. Inserting the field in the 3D virtual work, ∫ δε<sup>T</sup> C ε dV = δL, gives one 3 × 3 block for every (τ, s, i, j): the <b>fundamental nucleus</b>. The same nucleus serves every theory and every element (1D, 2D, 3D); only the loops change.</p>`,
    },
  ];

  function mountStory(root) {
    const st = { step: 0 };
    const view = new SC.View3D('h3d');
    VIEWS.push(view);
    view.yaw = -0.9; view.pitch = 0.35;
    const text = h('div');
    const cmat = h('div');
    const bar = h('div.steps', STORY.map((s, i) => {
      const b = h('button.step', h('b', String(i + 1)), s.t);
      b.addEventListener('click', () => { st.step = i; upd(); });
      return b;
    }));
    root.append(h('div.card', h('h3', 'From 3D elasticity to the unified formulation'), bar,
      h('div.grid.stage', { style: { marginTop: '12px' } }, view.wrap, h('div', text, cmat))));
    view.fit([[-1.2, -0.2, -1.2], [1.2, 6.2, 1.2]], 0.9);
    const SEC = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
    view.build = (v) => {
      const t = view.time, s = st.step;
      const LEN = 6;
      const box = (y0, y1, col, al) => {
        const P = (q, y) => [q[0], y, q[1]];
        for (let i = 0; i < 4; i++) { const a = SEC[i], b = SEC[(i + 1) % 4]; v.poly([P(a, y0), P(b, y0), P(b, y1), P(a, y1)], col, { alpha: al }); }
        [y0, y1].forEach((y) => v.poly(SEC.map((q) => P(q, y)), col, { alpha: al }));
      };
      if (s === 0) {
        box(0, LEN, '#3b528b', 0.55);
        // a 3D displacement arrow field at a few points
        for (let k = 0; k <= 4; k++) for (const [x, z] of [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5]]) {
          const y = LEN * k / 4, a = 0.25 * (k / 4) * (1 + 0.3 * Math.sin(2 * Math.PI * t / 3));
          v.arrow([x, y, z], [x + 0.25 * a * z, y + 0.4 * a * z, z - a], '#facc15', { lw: 1.6 });
        }
        v.text([0, LEN + 0.6, 0.9], 'u(x, y, z): 3 components, 3 coordinates', '#e8ecf4');
      } else {
        // section (x, z) pulled off the axis, axis line with the nodes
        const off = s === 1 ? 0.8 * (0.5 - 0.5 * Math.cos(Math.min(1, t / 1.5) * Math.PI)) : 0.8;
        box(0, LEN, '#3b528b', 0.12);
        v.line([0, -0.3, 0], [0, LEN + 0.3, 0], '#e8ecf4', { lw: 2.5 });
        v.text([0.2, LEN + 0.6, 0], 'y: axis — N_i(y)', '#e8ecf4');
        const ys = [3];
        ys.forEach((y) => {
          const P = (q) => [q[0] - off * 1.4, y, q[1] + off];
          v.poly(SEC.map(P), '#f59e42', { alpha: 0.75 });
          v.text(P([-0.5, 0.75]), 'section (x, z) — F_τ(x, z)', '#f59e42');
          // expansion points of a Taylor TE 2: draw the 6 monomials as small markers
          [[0, 0], [0.3, 0], [0, 0.3], [0.3, 0.3], [-0.3, 0], [0, -0.3]].forEach((q) => v.point(P(q), 3, '#facc15', { stroke: '#0c1222' }));
        });
        if (s === 2) {
          for (let i = 0; i <= 8; i++) v.point([0, LEN * i / 8, 0], i % 2 ? 3.5 : 5, '#638cff', { stroke: '#0c1222', label: i % 2 ? null : 'N' + (i / 2 + 1) });
          for (let i = 0; i < 4; i++) v.line([0.75, LEN * i / 4, -0.75], [0.75, LEN * (i + 1) / 4, -0.75], i % 2 ? '#8b9cc0' : '#638cff', { lw: 4 });
          v.text([0.9, LEN / 2, -0.9], 'B3 elements on the axis', '#638cff');
        }
      }
    };
    function upd() {
      [...bar.children].forEach((b, i) => b.classList.toggle('on', i === st.step));
      text.innerHTML = `<h4>${st.step + 1} · ${STORY[st.step].t}</h4>` + STORY[st.step].html;
      cmat.innerHTML = '';
      if (st.step === 0) {
        const sym = [['C₁₁', 'C₁₂', 'C₁₃', '0', '0', '0'], ['', 'C₂₂', 'C₂₃', '0', '0', '0'], ['', '', 'C₃₃', '0', '0', '0'], ['', '', '', 'C₄₄', '0', '0'], ['', 'sym', '', '', 'C₅₅', '0'], ['', '', '', '', '', 'C₆₆']];
        cmat.append(h('table.t', { style: { maxWidth: '360px' } }, h('tr', h('th', ''), ['xx', 'yy', 'zz', 'xz', 'yz', 'xy'].map((c) => h('th', c))),
          sym.map((r, i) => h('tr', h('th', ['xx', 'yy', 'zz', 'xz', 'yz', 'xy'][i]), r.map((c) => h('td.mono', { style: { color: c === '0' || !c ? 'var(--text-3)' : 'var(--text)' } }, c))))),
        h('div.small.muted', 'The orthotropic 3D law in the material axes (ORT-M: 9 constants), rotated to the element axes by the ply angles: in the nucleus every C_ij appears.'));
      }
      view.time = 0; view.startAnimation(); view.request();
    }
    upd();
  }

  /* ---------------------------------------- enriching: thin-walled C beam */
  const CB_COL = { 'TE 1': '#3b528b', 'TE 2': '#21918c', 'TE 3': '#5ec962', 'TE 4': '#a6d84f', 'TE 6': '#d8e33b', 'TE 8': '#fde725', 'LE 1': '#f59e42' };
  const CB_WHAT = {
    'TE 1': 'rigid section: translations and rotations (Timoshenko-like, with twist) — the walls cannot bend',
    'TE 2': 'adds the linear stretching of the section (x², xz, z²): Poisson effect, no warping yet',
    'TE 3': 'cubic terms: the first warping of the section and the shear distortion of the walls',
    'TE 4': 'the flanges start to bend independently of the web',
    'TE 6': 'distortion and warping of the open section are described well',
    'TE 8': '45 terms: close to the layerwise model on the displacements',
    'LE 1': 'Lagrange on the 30 Q9 cells of the walls: every wall has its own field (reference)',
  };

  function mountCBeam(root) {
    const D = (window.SHOWCASE_DATA || {}).cbeam;
    if (!D) { root.append(h('div.note.bad', 'data/cuf_cbeam.js is missing: run python TOOLS/showcase_data.py cuf')); return; }
    const st = { k: 0, amp: 1, anim: true };
    const view = new SC.View3D('h3d');
    VIEWS.push(view);
    view.yaw = -2.35; view.pitch = 0.32;
    const sec = SC.canvas2d('', drawSec);
    sec.wrap.style.height = '300px';
    const conv = SC.canvas2d('', drawConv);
    conv.wrap.style.height = '220px';
    const n = D.outline.length, ns = D.y.length;
    const ref = D.theories[D.theories.length - 1];
    let umax = 0; ref.u.forEach((q) => { umax = Math.max(umax, Math.hypot(...q)); });
    const SCALE = 0.25 * D.L / umax;
    const info = h('div');
    const chips = h('div.chips', D.theories.map((t, i) => {
      const b = h('button.chip', { style: { borderColor: CB_COL[t.kin] } }, t.kin === 'LE 1' ? 'LE (Q9 walls)' : t.kin);
      b.addEventListener('click', () => { st.k = i; upd(); });
      return b;
    }));
    view.wrap.append(SC.legendSwatches([{ color: '#e8ecf4', text: 'undeformed' }, { color: '#facc15', text: 'deformed, coloured by |u|' }]),
      h('div.hint', 'Clamped at y = 0, vertical load on the end section; same scale for every theory'));
    root.append(h('div.card', { style: { marginTop: '18px' } },
      h('h3', 'Enriching the solution: a thin-walled C beam'),
      h('p', { html: `A cantilever C section (${D.H} × ${D.B}, walls ${D.t}, length ${D.L}) under a vertical load on the end section, computed by MUL2 with increasing Taylor order and with a Lagrange model of the walls. The load passes through the centroid but not through the shear centre: the beam bends, twists and the open section distorts. Only the word of NODES.dat changes from one model to the next (<code>TE 1</code> … <code>TE 8</code>, <code>LE 1</code>).` }),
      chips),
    h('div.grid.stage', { style: { marginTop: '12px' } }, view.wrap,
      h('div.card', h('h3', 'Tip section'), sec.wrap, info,
        SC.control('Amplification', SC.slider(0.2, 3, 0.05, st.amp, (v) => { st.amp = v; view.request(); sec.redraw(); })),
        SC.checkbox('Animate', st.anim, (v) => { st.anim = v; v ? view.startAnimation() : view.stopAnimation(); }))),
    h('div.card', { style: { marginTop: '12px' } }, h('h3', 'Convergence: vertical displacement at the tip'), conv.wrap,
      h('div.small.muted', 'Web (centre of the web) and flange tip (free edge of the lower flange), against the number of degrees of freedom. The rigid-section models (TE 1, TE 2) see the beam bend; the section distortion needs TE ≥ 4; the Taylor models approach the Lagrange (layerwise) one from below.')));
    view.fit([[-0.8, 0, -1.2], [1.2, D.L, 0.9]], 0.95);

    const phase = () => (st.anim ? 0.5 - 0.5 * Math.cos(2 * Math.PI * view.time / 3) : 1);
    view.build = (v) => {
      const T = D.theories[st.k], f = SCALE * st.amp * phase();
      const P = (s, p) => {
        if (s < 0) return [D.outline[p][0], 0, D.outline[p][1]];
        const u = T.u[s * n + p];
        return [D.outline[p][0] + f * u[0], D.y[s] + f * u[1], D.outline[p][1] + f * u[2]];
      };
      // undeformed outline at root and tip
      [-1, ns - 1].forEach((s) => { for (let p = 0; p + 1 < n; p++) v.line([D.outline[p][0], s < 0 ? 0 : D.y[s], D.outline[p][1]], [D.outline[p + 1][0], s < 0 ? 0 : D.y[s], D.outline[p + 1][1]], 'rgba(232,236,244,0.45)', { lw: 1, dash: [3, 3] }); });
      for (let s = -1; s + 1 < ns; s++) for (let p = 0; p + 1 < n; p++) {
        const u = T.u[(s + 1) * n + p], m = Math.hypot(...u) / umax;
        v.poly([P(s, p), P(s, p + 1), P(s + 1, p + 1), P(s + 1, p)], SC.sequential(Math.min(1, m)), { alpha: 0.85 });
      }
      // clamp
      v.poly([[-0.2, -0.02, -0.7], [0.7, -0.02, -0.7], [0.7, -0.02, 0.7], [-0.2, -0.02, 0.7]], '#5d6f94', { alpha: 0.5 });
    };

    function drawSec(ctx, W, H) {
      ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, W, H);
      const s = Math.min(W / 1.6, H / 1.6), ox = W / 2 - 0.25 * s, oy = H / 2;
      const X = (x) => ox + x * s, Y = (z) => oy - z * s;
      ctx.fillStyle = 'rgba(139,156,192,0.18)';
      D.cells.forEach(([x0, x1, z0, z1]) => ctx.fillRect(X(x0), Y(z1), (x1 - x0) * s, (z1 - z0) * s));
      // the section is small: its own scale, the largest tip displacement = 0.35 of the height
      let utip = 0; ref.u.slice((ns - 1) * n).forEach((q) => { utip = Math.max(utip, Math.hypot(q[0], q[2])); });
      const f = 0.35 * D.H / utip * st.amp;
      const draw = (T, col, lw, dash) => {
        const u = T.u.slice((ns - 1) * n);
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.setLineDash(dash || []);
        ctx.beginPath(); D.outline.forEach(([x, z], p) => { const q = [X(x + f * u[p][0]), Y(z + f * u[p][2])]; p ? ctx.lineTo(...q) : ctx.moveTo(...q); }); ctx.stroke(); ctx.setLineDash([]);
      };
      draw(ref, CB_COL['LE 1'], 1.6, [5, 4]);
      draw(D.theories[st.k], CB_COL[D.theories[st.k].kin], 3);
      ctx.fillStyle = '#8b9cc0'; ctx.font = '11.5px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('grey: the section and its Q9 cells · dashed: LE reference', 8, H - 8);
    }

    function drawConv(ctx, W, H) {
      ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, W, H);
      const pad = { l: 60, r: 16, t: 14, b: 30 };
      const dofs = D.theories.map((t) => t.dof);
      const web = (t) => -t.u[(ns - 1) * n + Math.floor(n / 2)][2], fl = (t) => -t.u[(ns - 1) * n + n - 1][2];
      const ymax = Math.max(...D.theories.map(fl)) * 1.1;
      const lx = (d) => Math.log10(d), x0 = lx(Math.min(...dofs)) - 0.1, x1 = lx(Math.max(...dofs)) + 0.1;
      const X = (d) => pad.l + (lx(d) - x0) / (x1 - x0) * (W - pad.l - pad.r), Y = (q) => H - pad.b - q / ymax * (H - pad.t - pad.b);
      ctx.strokeStyle = 'rgba(99,140,255,0.15)'; ctx.fillStyle = '#8b9cc0'; ctx.font = '11px Inter, Segoe UI, sans-serif';
      [0, 0.25, 0.5, 0.75, 1].forEach((k) => { const q = ymax * k; ctx.beginPath(); ctx.moveTo(pad.l, Y(q)); ctx.lineTo(W - pad.r, Y(q)); ctx.stroke(); ctx.textAlign = 'right'; ctx.fillText(SC.fmt(q, 3), pad.l - 6, Y(q) + 4); });
      [['web', web, '#638cff'], ['flange tip', fl, '#f59e42']].forEach(([lab, fn, c], k) => {
        ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath();
        D.theories.forEach((t, i) => (i ? ctx.lineTo(X(t.dof), Y(fn(t))) : ctx.moveTo(X(t.dof), Y(fn(t))))); ctx.stroke();
        D.theories.forEach((t, i) => { ctx.fillStyle = i === st.k ? '#ffffff' : c; ctx.beginPath(); ctx.arc(X(t.dof), Y(fn(t)), i === st.k ? 5 : 3.5, 0, 2 * Math.PI); ctx.fill(); });
        ctx.fillStyle = c; ctx.textAlign = 'left'; ctx.fillText('— ' + lab, pad.l + 8 + 90 * k, pad.t + 10);
      });
      ctx.fillStyle = '#8b9cc0'; ctx.textAlign = 'center';
      D.theories.forEach((t) => ctx.fillText(t.kin === 'LE 1' ? 'LE' : t.kin.replace(' ', ''), X(t.dof), H - pad.b + 14));
      ctx.fillText('DOF (log scale) →', W - 70, H - 4);
    }

    function upd() {
      [...chips.children].forEach((b, i) => { const on = i === st.k; b.classList.toggle('on', on); });
      const T = D.theories[st.k], tip = T.u.slice((ns - 1) * n);
      const w = -tip[Math.floor(n / 2)][2], wf = -tip[n - 1][2], wr = -ref.u[(ns - 1) * n + Math.floor(n / 2)][2], wfr = -ref.u[(ns - 1) * n + n - 1][2];
      info.replaceChildren(h('div.stats', SC.stat(T.dof, 'DOF'), SC.stat(`${(100 * w / wr).toFixed(0)} %`, 'web deflection / LE'), SC.stat(`${(100 * wf / wfr).toFixed(0)} %`, 'flange tip / LE')),
        h('div.note', { html: `<b>${T.kin === 'LE 1' ? 'LE' : T.kin}</b>: ${CB_WHAT[T.kin]}.` }));
      view.request(); sec.redraw(); conv.redraw();
    }
    upd();
    view.startAnimation();
  }
})(window.SC);
