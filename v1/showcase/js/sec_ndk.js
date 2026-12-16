/* MUL2 capability showcase - page 6: node-dependent kinematics (NDK).

   A cantilever beam of four B3 elements (9 nodes). Every node has its own
   kinematic: a Taylor order or the Lagrange section (2 x 2 Q9, 25 nodes).
   Rules (Theoretical Guide, "Node- and field-dependent kinematics"): term
   count per node; conformity: a lower Taylor expansion is a subset of a
   higher one (TE 2 next to TE 4), a mixed LE / TE interface is not
   conforming in general. */
'use strict';

(function (SC) {
  const h = SC.h, F = SC.fem;
  const NEL = 4, NN = 2 * NEL + 1, L = 8, HB = 0.6;
  const OPTS = ['TE0', 'TE1', 'TE2', 'TE3', 'TE4', 'TE5', 'TE6', 'LE'];
  const terms = (k) => (k === 'LE' ? 25 : (+k[2] + 1) * (+k[2] + 2) / 2);
  const COLORS = { TE0: '#5d6f94', TE1: '#3b528b', TE2: '#21918c', TE3: '#5ec962', TE4: '#a6d84f', TE5: '#d8e33b', TE6: '#fde725', LE: '#f59e42' };

  const PRESETS = [
    { t: 'Uniform TE 2', k: Array(NN).fill('TE2') },
    { t: 'Refined towards the clamp', k: ['TE6', 'TE5', 'TE4', 'TE3', 'TE2', 'TE2', 'TE2', 'TE2', 'TE2'] },
    { t: 'Lagrange at the clamp (global-local)', k: ['LE', 'LE', 'LE', 'TE2', 'TE2', 'TE2', 'TE2', 'TE2', 'TE2'] },
    { t: 'Refined under a mid-span load', k: ['TE2', 'TE2', 'TE2', 'TE4', 'TE6', 'TE4', 'TE2', 'TE2', 'TE2'] },
    { t: 'Uniform LE', k: Array(NN).fill('LE') },
  ];

  SC.sections.push({
    id: 'ndk',
    title: 'Node-dependent kinematics',
    sub: 'A different expansion at every node',
    kicker: 'Kinematics per node',
    lead: 'With KINEMATICS.dat every node carries its own expansion: rich where the stress is three-dimensional (a clamp, a load, a joint), cheap elsewhere. Click a node of the beam (or use the selector) to change its kinematic; the unknowns and the input follow.',
    mount(root) {
      const st = { kin: PRESETS[1].k.slice(), sel: 0 };
      const view = new SC.View3D('h3d');
      view.yaw = -0.95; view.pitch = 0.42;
      view.wrap.append(SC.legendSwatches(OPTS.map((o) => ({ color: COLORS[o], text: o === 'LE' ? 'LE (2×2 Q9 section)' : o }))),
        h('div.hint', 'Click a node to select it'));
      const bars = SC.canvas2d('', drawBars);
      bars.wrap.style.height = '220px';
      const selBox = h('div'), checks = h('div'), stats = h('div');
      const presets = h('div.chips', PRESETS.map((p) => {
        const b = h('button.chip', p.t);
        b.addEventListener('click', () => { st.kin = p.k.slice(); refresh(); });
        return b;
      }));
      const input = SC.inputCard('How it is written in the input', 'NDK needs KINEMATICS.dat: one record per distinct kinematic; every node refers to one of them. One expansion mesh serves all the elements: the Lagrange nodes use its 25 nodes, the Taylor nodes use it as integration domain.');
      root.append(h('div.grid.stage', h('div.grid', view.wrap, h('div.card', h('h3', 'Unknowns per node'), bars.wrap, stats)),
        h('div.card', h('h3', 'Scenarios'), presets, h('h3', { style: { marginTop: '14px' } }, 'Selected node'), selBox, h('h3', { style: { marginTop: '14px' } }, 'Element by element'), checks)));
      mountInside(root);
      root.append(input);

      const ys = Array.from({ length: NN }, (_, j) => L * j / (NN - 1));
      view.fit([[-1, 0, -1], [1, L, 1]], 1.0);

      function refresh() {
        selBox.innerHTML = '';
        selBox.append(h('div.small.muted', `Node ${st.sel + 1} (y = ${SC.fmt(ys[st.sel], 2)})`),
          SC.seg(OPTS.map((o) => ({ v: o, t: o })), st.kin[st.sel], (v) => { st.kin[st.sel] = v; refresh(); }),
          h('div.row', { style: { marginTop: '8px' } },
            h('button.btn', { onclick: () => { st.sel = Math.max(0, st.sel - 1); refresh(); } }, '← previous'),
            h('button.btn', { onclick: () => { st.sel = Math.min(NN - 1, st.sel + 1); refresh(); } }, 'next →')));
        checks.innerHTML = '';
        for (let e = 0; e < NEL; e++) {
          const ks = [st.kin[2 * e], st.kin[2 * e + 1], st.kin[2 * e + 2]];
          const le = ks.filter((k) => k === 'LE').length;
          let tag, txt;
          if (le === 0 || le === 3) {
            const same = ks.every((k) => k === ks[0]);
            tag = 'g'; txt = same ? 'uniform' : 'Taylor orders differ: conforming (the lower expansion is a subset of the higher one)';
          } else { tag = 'b'; txt = 'Lagrange and Taylor nodes in one element: allowed, not conforming in general'; }
          checks.appendChild(h('div', { style: { margin: '4px 0' } }, h('span.tag.' + tag, `B3 #${e + 1}`), ' ', h('span.small', `${ks.join(' · ')} — ${txt}`)));
        }
        const tot = st.kin.reduce((s, k) => s + 3 * terms(k), 0);
        const maxK = st.kin.reduce((m, k) => Math.max(m, terms(k)), 0);
        stats.innerHTML = '';
        stats.append(h('div.stats', SC.stat(tot, 'DOF of the beam'), SC.stat(3 * maxK * NN, 'uniform richest'), SC.stat(Math.round(100 * (1 - tot / (3 * maxK * NN))) + ' %', 'saved')),
          h('div.note', 'The element matrix of an NDK element is built with the same nucleus: the loops over τ and s simply run over the terms of each node (page 1). A node shared by two elements has one kinematic, so the term-count rule holds by construction.'));
        updateInput();
        bars.redraw(); view.request();
      }

      view.build = (v) => {
        // beam surface coloured by the kinematic of the nearest node
        const NS = 16 * NEL;
        const corners = [[-1, -HB], [1, -HB], [1, HB], [-1, HB]];
        for (let q = 0; q < NS; q++) {
          const y0 = L * q / NS, y1 = L * (q + 1) / NS, jn = Math.round((y0 + y1) / 2 / L * (NN - 1));
          const col = SC.hex(COLORS[st.kin[jn]]);
          for (let s = 0; s < 4; s++) {
            const a = corners[s], b = corners[(s + 1) % 4];
            v.poly([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], col, { alpha: 0.55 });
          }
        }
        // clamp
        v.poly(corners.map(([x, z]) => [x * 1.25, -0.02, z * 1.25]), '#5d6f94', { alpha: 0.6 });
        // nodes: section points of the expansion
        ys.forEach((y, j) => {
          const k = st.kin[j], on = j === st.sel;
          const ring = corners.map(([x, z]) => [x * 1.02, y, z * 1.02]);
          ring.forEach((p, i) => v.line(p, ring[(i + 1) % 4], on ? '#facc15' : 'rgba(10,16,30,0.6)', { lw: on ? 2.2 : 1 }));
          if (k === 'LE') {
            for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) v.point([-1 + a / 2, y - 0.002, -HB + b * HB / 2], 2.4, '#f59e42', { bias: -0.05 });
          } else {
            // one dot per Taylor order on the axis, stacked
            const n = +k[2];
            for (let q = 0; q <= n; q++) v.point([0, y, -HB + (q + 0.5) * 2 * HB / 7], 2.4, COLORS[k], { stroke: '#0c1222', bias: -0.05 });
          }
          v.point([0, y, HB + 0.25], on ? 6 : 4.5, on ? '#facc15' : COLORS[k], { id: 'n:' + j, stroke: '#0c1222', label: `${j + 1}: ${k}`, labelColor: on ? '#facc15' : '#e8ecf4', bias: -0.1 });
        });
      };
      view.onPick = (id) => { st.sel = +id.slice(2); refresh(); };

      function drawBars(ctx, W, H) {
        const pad = { l: 40, r: 10, t: 12, b: 24 };
        const max = 90, bw = (W - pad.l - pad.r) / NN;
        ctx.fillStyle = '#8b9cc0'; ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'right';
        [0, 30, 60, 90].forEach((v) => {
          const y = H - pad.b - v / max * (H - pad.t - pad.b);
          ctx.fillText(String(v), pad.l - 6, y + 4);
          ctx.strokeStyle = 'rgba(99,140,255,0.12)'; ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
        });
        st.kin.forEach((k, j) => {
          const d = 3 * terms(k), hgt = d / max * (H - pad.t - pad.b);
          ctx.fillStyle = COLORS[k];
          ctx.fillRect(pad.l + j * bw + 4, H - pad.b - hgt, bw - 8, hgt);
          if (j === st.sel) { ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2; ctx.strokeRect(pad.l + j * bw + 3, H - pad.b - hgt - 1, bw - 6, hgt + 2); }
          ctx.fillStyle = '#e8ecf4'; ctx.textAlign = 'center';
          ctx.fillText(String(d), pad.l + (j + 0.5) * bw, H - pad.b - hgt - 4);
          ctx.fillStyle = '#8b9cc0'; ctx.fillText(String(j + 1), pad.l + (j + 0.5) * bw, H - 8);
        });
      }

      function updateInput() {
        const uniq = [...new Set(st.kin)];
        const kin = [String(uniq.length), ''].concat(uniq.map((k, i) => `KINEMATIC ${i + 1}   ${k} ${k} ${k}   NONE NONE NONE NONE NONE NONE`));
        const nodes = [String(NN), ''].concat(ys.map((y, j) => `${j + 1}  0.0  ${SC.num(y)}  0.0   ${uniq.indexOf(st.kin[j]) + 1}`));
        const conn = [String(NEL), ''];
        for (let e = 0; e < NEL; e++) conn.push(`B3 ${e + 1}   ${2 * e + 1} ${2 * e + 2} ${2 * e + 3}   1  1`);
        const mesh = ['25', ''];
        for (let b = 0; b < 5; b++) for (let a = 0; a < 5; a++) mesh.push(`${b * 5 + a + 1}  ${SC.num(-1 + a / 2)}  0.0  ${SC.num(-HB + b * HB / 2)}`);
        const pat = F.Q_PATTERN.Q9[1];
        const cells = ['4', ''];
        let c = 0;
        for (let cy = 0; cy < 2; cy++) for (let cx = 0; cx < 2; cx++) {
          cells.push(`Q9 ${++c}  1   ${pat.map(([a, b]) => (2 * cy + b - 1) * 5 + 2 * cx + a).join(' ')}`);
        }
        input.set([
          { name: 'KINEMATICS.dat', text: kin.join('\n'), hl: [uniq.indexOf(st.kin[st.sel]) + 3], note: 'Highlighted: the kinematic of the selected node.' },
          { name: 'NODES.dat', text: nodes.join('\n'), hl: [st.sel + 3], note: '<code>id X Y Z kinematic_id</code>.' },
          { name: 'CONNECTIVITY.dat', text: conn.join('\n'), hl: [], note: 'Nothing changes in the elements: NDK is a property of the nodes.' },
          { name: 'EXP_MESH_01.dat', text: mesh.join('\n'), hl: [], note: 'The 2 × 2 Q9 section: 25 nodes, the terms of the LE nodes.' },
          { name: 'EXP_CONN_01.dat', text: cells.join('\n'), hl: [], note: 'Four Q9 sub-elements in the MUL2 node order.' },
        ]);
      }
      refresh();
    },
  });

  /* ------------------------------------------------ inside one element
     A B2 element whose nodes have different kinematics. Through the depth
     every node carries its own approximation of the same section field
     (the axial displacement of a beam with a local through-the-depth
     feature); along the axis the shape functions blend them:
       u(y, z) = N1(y) sum_tau F1_tau(z) u_1tau + N2(y) sum_s F2_s(z) u_2s */
  const IN_KIN = [
    { v: 'TE0', t: 'TE 0', n: 0 }, { v: 'TE1', t: 'TE 1', n: 1 }, { v: 'TE2', t: 'TE 2', n: 2 },
    { v: 'TE3', t: 'TE 3', n: 3 }, { v: 'TE5', t: 'TE 5', n: 5 }, { v: 'LE4', t: 'LE, 4 lines', le: 4 }, { v: 'LE8', t: 'LE, 8 lines', le: 8 },
  ];
  const target = (z) => 0.25 * z + 0.32 * Math.tanh(5 * (z - 0.35)) - 0.06 * z * z;   // the 'exact' section field
  const ZS = Array.from({ length: 81 }, (_, i) => -1 + 2 * i / 80);
  function nodeField(k) {
    // the approximation of the target by the expansion of the node (least squares
    // for Taylor, interpolation at the expansion nodes for Lagrange)
    const o = IN_KIN.find((q) => q.v === k);
    if (o.le) {
      const zn = Array.from({ length: o.le + 1 }, (_, i) => -1 + 2 * i / o.le), vn = zn.map(target);
      return { terms: zn.length, nodes: zn, f: (z) => { const s = Math.min(o.le - 1e-9, (z + 1) / 2 * o.le), i = Math.floor(s), t = s - i; return vn[i] * (1 - t) + vn[i + 1] * t; } };
    }
    const n = o.n + 1, A = Array.from({ length: n }, () => Array(n).fill(0)), b = Array(n).fill(0);
    ZS.forEach((z) => { for (let i = 0; i < n; i++) { b[i] += z ** i * target(z); for (let j = 0; j < n; j++) A[i][j] += z ** (i + j); } });
    for (let c = 0; c < n; c++) {                               // Gauss elimination
      for (let r = c + 1; r < n; r++) { const m = A[r][c] / A[c][c]; for (let q = c; q < n; q++) A[r][q] -= m * A[c][q]; b[r] -= m * b[c]; }
    }
    const a = Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) { let s = b[r]; for (let q = r + 1; q < n; q++) s -= A[r][q] * a[q]; a[r] = s / A[r][r]; }
    return { terms: n, coef: a, f: (z) => a.reduce((s, c, i) => s + c * z ** i, 0) };
  }

  function mountInside(root) {
    const st = { k1: 'TE1', k2: 'LE8', xi: 0.5, anim: false };
    const view = new SC.View3D('h3d');
    view.yaw = -0.35; view.pitch = 0.18;
    const plot = SC.canvas2d('', drawProfiles);
    plot.wrap.style.height = '300px';
    const blocks = h('div');
    const seg1 = SC.seg(IN_KIN.map((o) => ({ v: o.v, t: o.t })), st.k1, (v) => { st.k1 = v; upd(); });
    const seg2 = SC.seg(IN_KIN.map((o) => ({ v: o.v, t: o.t })), st.k2, (v) => { st.k2 = v; upd(); });
    const xiLbl = h('span.mono');
    view.wrap.append(SC.legendSwatches([{ color: '#638cff', text: 'node 1 field' }, { color: '#f59e42', text: 'node 2 field' }, { color: '#facc15', text: 'section at the slider' }]),
      h('div.hint', 'Axial displacement through the depth, amplified; drag to rotate'));
    root.append(h('div.card', { style: { marginTop: '18px' } },
      h('h3', 'Inside one element: the shape functions join the two kinematics'),
      h('p', { html: 'A B2 element whose two nodes have different expansions. Each node describes the section with its own functions F<sub>τ</sub>; along the axis the Lagrange shape functions N<sub>1</sub>, N<sub>2</sub> blend the two descriptions, so the section field changes continuously from one kinematic to the other. Nothing else is needed: no transition element, no constraint.' }),
      h('div.formula', { html: 'u(x, y, z) = N<sub>1</sub>(y) Σ<sub>τ</sub> F<sup>1</sup><sub>τ</sub>(x, z) u<sub>1τ</sub> + N<sub>2</sub>(y) Σ<sub>s</sub> F<sup>2</sup><sub>s</sub>(x, z) u<sub>2s</sub>' })),
    h('div.grid.stage', { style: { marginTop: '12px' } }, view.wrap,
      h('div.card', SC.control('Kinematic of node 1', seg1), SC.control('Kinematic of node 2', seg2),
        h('div.ctl', h('div.lbl', 'Position along the element ', xiLbl), SC.slider(0, 1, 0.01, st.xi, (v) => { st.xi = v; upd(); })),
        SC.checkbox('Sweep the element', st.anim, (v) => { st.anim = v; v ? view.startAnimation() : view.stopAnimation(); }),
        plot.wrap, blocks)));
    view.fit([[-0.6, 0, -1.2], [0.6, 4, 1.2]], 0.95);
    const LEN = 4, AMP = 1.1;
    let f1, f2;

    view.build = (v) => {
      if (st.anim) { st.xi = 0.5 - 0.5 * Math.cos(2 * Math.PI * view.time / 5); xiLbl.textContent = st.xi.toFixed(2); plot.redraw(); }
      const u = (s, z) => (1 - s) * f1.f(z) + s * f2.f(z);
      // undeformed block
      const box = [[-0.5, 0, -1], [0.5, 0, -1], [0.5, LEN, -1], [-0.5, LEN, -1], [-0.5, 0, 1], [0.5, 0, 1], [0.5, LEN, 1], [-0.5, LEN, 1]];
      [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([a, b]) => v.line(box[a], box[b], 'rgba(139,156,192,0.35)', { lw: 1, dash: [3, 3] }));
      // deformed side face x = 0.5: stations along the axis
      const NS = 16, NZ = 40;
      for (let i = 0; i < NS; i++) for (let j = 0; j < NZ; j++) {
        const s0 = i / NS, s1 = (i + 1) / NS, z0 = -1 + 2 * j / NZ, z1 = z0 + 2 / NZ;
        const P = (s, z) => [0.5, s * LEN + AMP * u(s, z), z];
        const t = (s0 + s1) / 2, c = [99 + (245 - 99) * t, 140 + (158 - 140) * t, 255 + (66 - 255) * t];
        v.poly([P(s0, z0), P(s1, z0), P(s1, z1), P(s0, z1)], c, { alpha: 0.5 });
      }
      const line = (s, col, lw) => v.polyline(ZS.map((z) => [0.52, s * LEN + AMP * u(s, z), z]), col, { lw, bias: -0.05 });
      line(0, '#638cff', 2.5); line(1, '#f59e42', 2.5); line(st.xi, '#facc15', 3);
      v.point([0, 0, 1.25], 5, '#638cff', { label: `node 1: ${IN_KIN.find((o) => o.v === st.k1).t}`, stroke: '#0c1222' });
      v.point([0, LEN, 1.25], 5, '#f59e42', { label: `node 2: ${IN_KIN.find((o) => o.v === st.k2).t}`, stroke: '#0c1222' });
    };

    function drawProfiles(ctx, W, H) {
      const pad = { l: 50, r: 12, t: 12, b: 26 };
      ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, W, H);
      let lo = Infinity, hi = -Infinity;
      ZS.forEach((z) => [target(z), f1.f(z), f2.f(z)].forEach((q) => { lo = Math.min(lo, q); hi = Math.max(hi, q); }));
      const sp = hi - lo; lo -= 0.08 * sp; hi += 0.08 * sp;
      const X = (q) => pad.l + (q - lo) / (hi - lo) * (W - pad.l - pad.r), Y = (z) => pad.t + (1 - z) / 2 * (H - pad.t - pad.b);
      const curve = (fn, col, lw, dash) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.setLineDash(dash || []); ctx.beginPath(); ZS.forEach((z, i) => (i ? ctx.lineTo(X(fn(z)), Y(z)) : ctx.moveTo(X(fn(z)), Y(z)))); ctx.stroke(); ctx.setLineDash([]); };
      curve(target, 'rgba(232,236,244,0.6)', 1.5, [5, 4]);
      curve(f1.f, '#638cff', 2); curve(f2.f, '#f59e42', 2);
      curve((z) => (1 - st.xi) * f1.f(z) + st.xi * f2.f(z), '#facc15', 3);
      [[f1, '#638cff'], [f2, '#f59e42']].forEach(([f, c]) => (f.nodes || []).forEach((z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X(f.f(z)), Y(z), 3, 0, 2 * Math.PI); ctx.fill(); }));
      ctx.fillStyle = '#8b9cc0'; ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'right';
      [-1, 0, 1].forEach((z) => ctx.fillText(z ? (z > 0 ? 'top' : 'bottom') : 'z', pad.l - 4, Y(z) + 4));
      ctx.textAlign = 'left';
      ctx.fillText(`N₁ = ${(1 - st.xi).toFixed(2)}   N₂ = ${st.xi.toFixed(2)}   — – exact field`, pad.l + 4, H - 8);
    }

    function upd() {
      f1 = nodeField(st.k1); f2 = nodeField(st.k2);
      xiLbl.textContent = st.xi.toFixed(2);
      const m1 = f1.terms, m2 = f2.terms;
      const cell = (txt, col) => h('td', { style: { textAlign: 'center', background: col, color: '#0c1222', fontWeight: '600', padding: '6px' } }, txt);
      blocks.replaceChildren(
        h('div.small', { style: { margin: '10px 0 4px' } }, 'The element matrix: blocks K', h('sup', 'τsij'), ' for the node pairs (i, j), sizes in terms × terms (×3 for u, v, w):'),
        h('table.t', { style: { maxWidth: '320px' } },
          h('tr', h('th', ''), h('th', `node 1 (${m1})`), h('th', `node 2 (${m2})`)),
          h('tr', h('th', `node 1 (${m1})`), cell(`${m1} × ${m1}`, 'rgba(99,140,255,0.75)'), cell(`${m1} × ${m2}`, 'rgba(250,204,21,0.75)')),
          h('tr', h('th', `node 2 (${m2})`), cell(`${m2} × ${m1}`, 'rgba(250,204,21,0.75)'), cell(`${m2} × ${m2}`, 'rgba(245,158,66,0.75)'))),
        h('div.small.muted', { style: { marginTop: '6px' } }, `The coupling blocks are rectangular: the nucleus loops over the ${m1} terms of node 1 and the ${m2} of node 2. The integrals E^{τs} = ∫ F_τ F_s dΩ mix the two expansions; with TE and LE both are defined on the same section mesh, so nothing else changes.`));
      plot.redraw(); view.request();
    }
    upd();
  }
})(window.SC);
