/* MUL2 capability showcase - page of Level 2: curved beams and shells.

   Two shells share an edge: S4 flat facets or S9 curved (cylindrical)
   panels. The geometry of an element
   is x = sum_i N_i (X_i + zeta t/2 V_i) with the NODAL directors V_i, the
   displacement u = sum_i N_i (q0_i + zeta t/2 q1_i). At the shared edge:
     - MUL2: normals within 40 deg -> one averaged director per node (the
       fibre is the same for both elements); beyond 40 deg (a kink) every
       element keeps its own normal and q1^e = omega x V^e (edge rule);
     - illustration of what the program avoids: element normals without
       averaging on a smooth surface (gap / overlap through the thickness). */
'use strict';

(function (SC) {
  const h = SC.h;
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const add = (a, b, s = 1) => a.map((q, i) => q + s * b[i]);
  const unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const LEN = 2, TH = 0.36;
  const BENCH = SC.refNumbers(['macneal1985', 'bathe1979', 'simo1986']);    // the benchmarks of the table

  SC.sections.push({
    id: 'curved',
    title: 'Curved beams and shells',
    sub: 'Directors, edges, continuity through the thickness',
    kicker: 'General (curved) elements',
    lead: 'Shells measure the thickness along the nodal director. Two shells that share a node share its director (smooth surface) or its rotation (kink): the displacement is then continuous through the whole thickness. Change the angle between the two elements and the joint, and rotate the shared edge.',
    mount(root) {
      const st = { kink: 24, joint: 'mul2', omega: 0.35, anim: true, geom: 'S9', curv: 0.4 };
      const view = new SC.View3D('h3d');
      view.yaw = -1.05; view.pitch = 0.25;
      const legend = h('div');
      view.wrap.append(legend, h('div.hint', 'The far edges are fixed; the shared edge rotates by ω about x'));
      const info = h('div');
      const kinkLbl = h('span.mono');
      const jointSeg = SC.seg([{ v: 'mul2', t: 'MUL2 (automatic)' }, { v: 'elem', t: 'Element normals, no averaging' }], st.joint, (v) => { st.joint = v; upd(); });
      const geomSeg = SC.seg([{ v: 'S9', t: 'S9, curved panels' }, { v: 'S4', t: 'S4, flat facets' }], st.geom, (v) => { st.geom = v; upd(); });
      const curvCtl = SC.control('Curvature 1/R of the panels', SC.slider(0, 0.7, 0.01, st.curv, (v) => { st.curv = v; upd(); }));
      const controls = h('div.card', h('h3', 'The elements'), SC.control('Geometry', geomSeg), curvCtl,
        h('h3', { style: { marginTop: '6px' } }, 'The joint'),
        h('div.ctl', h('div.lbl', 'Angle between the normals at the edge ', kinkLbl), SC.slider(0, 90, 2, st.kink, (v) => { st.kink = v; upd(); })),
        SC.control('Rule at the shared nodes', jointSeg),
        SC.control('Rotation ω of the edge', SC.slider(0, 0.8, 0.01, st.omega, (v) => { st.omega = v; view.request(); })),
        SC.checkbox('Animate', st.anim, (v) => { st.anim = v; v ? view.startAnimation() : view.stopAnimation(); }),
        info);
      const input = SC.inputCard('How it is written in the input', 'The two shells: nothing in the input says "edge" or "director": the program finds them from the shared nodes and the angle between the normals.');
      root.append(h('div.grid.stage', view.wrap, controls),
        h('div.grid.two', { style: { marginTop: '16px' } },
          h('div.card', h('h3', 'What you write'),
            h('table.t', h('tr', h('th', 'You write'), h('th', 'The program does')),
              h('tr', h('td', 'B3, B4 with the nodes on a curve'), h('td', 'curved beam: the axis is the polynomial through the nodes')),
              h('tr', h('td', 'Q4, Q9, Q16 with the nodes out of a plane'), h('td', 'shell: the polynomial surface through the nodes')),
              h('tr', h('td', 'CB2 CB3 CB4, S4 S9 S16'), h('td', 'the same, curved geometry forced (use S9 also for the flat panels of a curved model)'))),
            h('ul',
              h('li', { html: 'The <b>thickness</b> is the extent of the 1D expansion mesh, along the director: TE, LE or HLE as for plates (page 4).' }),
              h('li', { html: 'The <b>director</b> of a node is the average of the normals of the elements within 40°; <code>DIRECTORS.dat</code> gives exact ones (CAD, analytic surface).' }),
              h('li', { html: 'The <b>versor</b> is projected on the tangent plane: the 0° fibre direction (must not be normal to the surface).' }),
              h('li', { html: 'Number the nodes so that the normals of a surface point to the same side (<code>SHELL NORMALS ARE OPPOSITE AT A SHARED NODE</code>).' }))),
          h('div.card', h('h3', 'Locking and tests'),
            h('table.t', h('tr', h('th', ''), h('th', 'Curved beam'), h('th', 'Shell')),
              h('tr', h('td', 'MITC'), h('td', 'ε₁₁ and the two shears tied at the n−1 Gauss points'), h('td', 'S4 MITC4, S9 MITC9, S16 MITC16')),
              h('tr', h('td', 'NONE'), h('td', 'compatible strains'), h('td', 'locks: do not use for thin shells'))),
            h('table.t', { style: { marginTop: '10px' } }, h('tr', h('th', 'Benchmark'), h('th', 'Result')),
              h('tr', h('td', 'pinched cylinder, S9, MITC9', SC.refMark(BENCH, 'macneal1985')), h('td', '0.98 (8×8), 1.00 (12×12)')),
              h('tr', h('td', 'square tube, kinked shells (edge rule)'), h('td', '0.995 – 1.03 of beam theory')),
              h('tr', h('td', 'quarter ring, CB4'), h('td', '0.9999 with 4 elements (Castigliano)')),
              h('tr', h('td', '45° bend, 108', SC.refMark(BENCH, ['bathe1979', 'simo1986'])), h('td', '0.3 – 1.2 % from Simo & Vu-Quoc'))),
            SC.refList(BENCH))),
        input);
      view.fit([[-1.2, -2.0, -0.4], [1.2, 2.0, 1.8]], 0.95);

      // geometry: A for the arc length s in [-LEN, 0], B for s in [0, LEN] rotated by the kink about
      // the x axis; S4: flat facets, S9: cylindrical panels of curvature st.curv (the same at the edge)
      function frame() {
        const k = st.kink * Math.PI / 180, ck = Math.cos(k), sk = Math.sin(k);
        const S9 = st.geom === 'S9', R = 1 / Math.max(1e-6, st.curv);
        const arc = (s) => (S9 ? [R * Math.sin(s / R), R * (1 - Math.cos(s / R))] : [s, 0]);
        const arcN = (s) => (S9 ? [-Math.sin(s / R), Math.cos(s / R)] : [0, 1]);
        const rot = (q) => [q[0] * ck - q[1] * sk, q[0] * sk + q[1] * ck];
        const yz = (s) => (s <= 0 ? arc(s) : rot(arc(s)));
        const normal = (s, el) => { const n = el === 'A' ? arcN(s) : rot(arcN(s)); return [0, n[0], n[1]]; };
        const xs = S9 ? [-1, 0, 1] : [-1, 1];
        const rows = S9 ? [-LEN, -LEN / 2, 0, LEN / 2, LEN] : [-LEN, 0, LEN];
        const nr = rows.length, mid = (nr - 1) / 2;
        const id = (ci, ri) => ci * nr + ri + 1;                  // column by column, as the input
        const nodes = {}, info = {};
        xs.forEach((x, ci) => rows.forEach((s, ri) => {
          const q = yz(s);
          nodes[id(ci, ri)] = [x, q[0], q[1]];
          info[id(ci, ri)] = { s, shared: ri === mid };
        }));
        const nA = normal(0, 'A'), nB = normal(0, 'B');
        const kink = st.kink > 40;
        const avg = unit(add(nA, nB));
        // directors used by each element at each of its nodes (the normal of the element elsewhere)
        const dirOf = (el) => (i) => (info[i].shared && st.joint !== 'elem' && !kink ? avg : normal(info[i].s, el));
        const shared = xs.map((_, ci) => id(ci, mid));
        // elements: grid of nodes (along s) x (along x); a along s, b along x
        const grid = (r0) => rows.slice(0, mid + 1).map((_, r) => xs.map((__, ci) => id(ci, r0 + r)));
        const elems = [{ id: 'A', g: grid(0), col: '#638cff', dir: dirOf('A') }, { id: 'B', g: grid(mid), col: '#f59e42', dir: dirOf('B') }];
        return { nodes, nA, nB, avg, kink, dirA: dirOf('A'), dirB: dirOf('B'), shared, elems, S9, xs, rows, id, mid };
      }
      // 1D Lagrange basis on equally spaced points of [0, 1]
      const lag = (n, t) => {
        const pts = Array.from({ length: n }, (_, i) => i / (n - 1));
        return pts.map((pi, i) => pts.reduce((w, pj, j) => (j === i ? w : w * (t - pj) / (pi - pj)), 1));
      };

      view.build = (v) => {
        const G = frame();
        const w = st.anim ? st.omega * Math.sin(2 * Math.PI * view.time / 3) : st.omega;
        const om = [w, 0, 0];
        // q1 of the shared nodes for each element
        const q1 = (el, id) => {
          if (!G.shared.includes(id)) return [0, 0, 0];
          const V = el === 'A' ? G.dirA(id) : G.dirB(id);
          return cross(om, V);                                       // q1 = omega x V (shared omega)
        };
        G.elems.forEach((E) => {
          // isoparametric map of the element: x = sum N_i (X_i + zeta t/2 V_i), u = sum N_i zeta t/2 q1_i
          const na = E.g.length, nb = E.g[0].length;
          const pos = (a, b, zeta) => {
            const La = lag(na, a), Lb = lag(nb, b); let p = [0, 0, 0];
            E.g.forEach((row, r) => row.forEach((id, c) => {
              const X = G.nodes[id], V = E.dir(id), q = q1(E.id, id);
              p = add(p, add(add(X, V, zeta * TH / 2), q, zeta * TH / 2), La[r] * Lb[c]);
            }));
            return p;
          };
          // element edges and node lines on the top face
          const curve = (f, dash, al) => { const pts = []; for (let i = 0; i <= 16; i++) pts.push(f(i / 16)); v.polyline(pts, SC.rgb(SC.hex(E.col), al), { lw: 1.2, dash, bias: -0.03 }); };
          for (let r = 0; r < na; r++) { const a = r / (na - 1); curve((t) => pos(a, t, 1), r % (na - 1) ? [3, 3] : null, r % (na - 1) ? 0.45 : 0.95); }
          for (let c = 0; c < nb; c++) { const b = c / (nb - 1); curve((t) => pos(t, b, 1), c % (nb - 1) ? [3, 3] : null, c % (nb - 1) ? 0.45 : 0.95); }
          const NS = G.S9 ? 10 : 8;
          for (const z of [-1, 1]) {
            for (let i = 0; i < NS; i++) for (let j = 0; j < NS; j++) {
              const a0 = i / NS, a1 = (i + 1) / NS, b0 = j / NS, b1 = (j + 1) / NS;
              v.poly([pos(a0, b0, z), pos(a1, b0, z), pos(a1, b1, z), pos(a0, b1, z)], E.col, { alpha: z > 0 ? 0.55 : 0.4 });
            }
          }
          // side faces
          // side faces (not the one on the shared edge: the fibres are drawn there)
          for (const [a, bb] of (E.id === 'A' ? [[0, null], [null, 0], [null, 1]] : [[1, null], [null, 0], [null, 1]])) {
            for (let i = 0; i < NS; i++) {
              const s0 = i / NS, s1 = (i + 1) / NS;
              const P = (s, z) => (a != null ? pos(a, s, z) : pos(s, bb, z));
              v.poly([P(s0, -1), P(s1, -1), P(s1, 1), P(s0, 1)], E.col, { alpha: 0.7 });
            }
          }
          // fibres at the shared nodes
          E.g.forEach((row, r) => row.forEach((id, c) => {
            if (!G.shared.includes(id)) return;
            const a = r / (na - 1), b = c / (nb - 1);
            v.line(pos(a, b, -1), pos(a, b, 1), '#facc15', { lw: 3, bias: -0.05 });
          }));
        });
        Object.entries(G.nodes).forEach(([id, p]) => v.point(p, G.S9 ? 3.5 : 4, '#e8ecf4', { label: id, stroke: '#0c1222', bias: -0.08 }));
        v.arrow([-1.3, 0, 0], [1.4, 0, 0], 'rgba(232,236,244,0.5)', { lw: 1 });
        v.text([1.55, 0, 0], 'ω', '#e8ecf4');
      };

      function upd() {
        kinkLbl.textContent = st.kink + '°';
        const G = frame();
        const n0 = G.shared[0];
        curvCtl.style.display = G.S9 ? '' : 'none';
        legend.replaceChildren(SC.legendSwatches([{ color: '#638cff', text: `element A (${st.geom})` }, { color: '#f59e42', text: `element B (${st.geom})` }, { color: '#facc15', text: 'thickness fibres at the shared edge' }]));
        const angleDirs = Math.acos(Math.min(1, dot(G.dirA(n0), G.dirB(n0)))) * 180 / Math.PI;
        let level = 'ok', msg;
        if (st.joint === 'mul2') {
          msg = G.kink
            ? `<b>Kink (${st.kink}° > 40°).</b> Each element keeps its own normal at the shared nodes; the first-order term is q₁ᵉ = ω × Vᵉ with ω shared: both fibres rotate rigidly together — displacements and rotations continuous through the thickness, without multipliers.`
            : `<b>Smooth (${st.kink}° ≤ 40°).</b> The shared nodes have one averaged director: the two elements use the same fibre, so u = q₀ + ζ q₁ (+ ζ² q₂ …) is the same line for both — the displacement is continuous through the whole thickness.`;
        } else {
          level = st.kink > 0 ? 'bad' : 'ok';
          msg = `<b>Element normals without averaging</b> (what the program avoids): the fibres of A and B at the same node are ${SC.fmt(angleDirs, 1)}° apart, the faces open on one side and overlap on the other: the thickness points of the two elements are different points.`;
        }
        info.innerHTML = '';
        info.append(h('div', h('div.note.' + level, { html: msg }),
          h('div.stats', SC.stat(SC.fmt(st.kink, 0) + '°', 'angle between normals'), SC.stat(angleDirs.toFixed(1) + '°', `between the fibres at node ${n0}`), SC.stat(G.kink ? 'edge' : 'smooth', 'MUL2 classification')),
          G.S9 ? h('div.small.muted', { html: `The panels are curved (R = ${SC.fmt(1 / Math.max(1e-6, st.curv), 2)}): the S9 geometry is the quadratic surface through the 9 nodes, every node has its own director (the normal of the element there, averaged at the shared nodes). Set the angle to 0: the two panels are one smooth cylinder.` }) : null,
          h('div.small.muted', 'The edge rule needs a Taylor thickness of order 1 or 2 and every shell at the node written as S4/S9/S16.')));
        // input files from the geometry of the page
        const ids = Object.keys(G.nodes).map(Number).sort((a, b) => a - b);
        const nodes = [String(ids.length), ''];
        const hlN = [];
        ids.forEach((i) => { nodes.push(`${i}  ${G.nodes[i].map(SC.num).join('  ')}  TE 2`); if (G.shared.includes(i)) hlN.push(nodes.length); });
        let conn;
        if (G.S9) {
          // Q9 node order on the (x index, row) grid of each element, as the plate Q9
          const el = (r0) => SC.fem.Q_PATTERN.Q9[1].map(([a, b]) => G.id(a - 1, r0 + b - 1)).join(' ');
          conn = ['2', '', `S9 1   ${el(0)}   1  1`, `S9 2   ${el(G.mid)}   1  1`];
        } else {
          conn = ['2', '', `S4 1   ${G.id(0, 0)} ${G.id(1, 0)} ${G.id(1, 1)} ${G.id(0, 1)}   1  1`, `S4 2   ${G.id(0, 1)} ${G.id(1, 1)} ${G.id(1, 2)} ${G.id(0, 2)}   1  1`];
        }
        const sh = G.shared.join(', ');
        input.set([
          { name: 'CONNECTIVITY.dat', text: conn.join('\n'), hl: [3, 4], note: `Nodes ${sh} are shared: the joint. The node order gives the normals (a₁ × a₂): number both elements so that they point to the same side.${G.S9 ? ' S9 forces the general (curved) element; Q9 with the nodes out of a plane is the same.' : ''}` },
          { name: 'NODES.dat', text: nodes.join('\n'), hl: hlN, note: `TE 2 through the thickness: q₀, q₁, q₂ at every node (the edge rule works with TE 1 and TE 2).${G.S9 ? ' The nodes lie on the arcs: the mid-side nodes make the curvature.' : ''}` },
          { name: 'EXP_MESH_01.dat', text: ['2', '', `1  0.0 0.0 ${SC.num(-TH / 2)}`, `2  0.0 0.0 ${SC.num(TH / 2)}`].join('\n'), hl: [], note: 'The thickness of the shell = the extent of the thickness mesh, measured along the director.' },
          { name: 'EXP_CONN_01.dat', text: ['1', '', 'B2 1  1   1 2'].join('\n'), hl: [], note: 'One B2 line: the integration domain of the Taylor thickness.' },
          { name: 'DIRECTORS.dat', text: [String(G.shared.length), '', ...G.shared.map((i) => `${i}   ${G.avg.map(SC.num).join(' ')}`)].join('\n'), hl: G.shared.map((_, i) => i + 3), note: 'Optional: exact directors of nodes (any length). They replace the average for the elements within 40° of them; here the average itself is written (on a real cylinder: the radial direction of every node).' },
          { name: 'VERSORS.dat', text: '1\n\nVERSOR 1   1 0 0', hl: [3], note: 'Projected on the tangent plane: the 0° fibres along x.' },
          { name: 'ANALYSIS.dat', text: ['101', '', '1 modes', '', 'MITC', 'MITC', 'NONE'].join('\n'), hl: [6], note: `Record 4 (plates and shells): ${G.S9 ? 'MITC9 for S9' : 'MITC4 for S4'}.` },
        ]);
        view.request();
      }
      upd();
      if (st.anim) view.startAnimation();
      return () => view.stopAnimation();
    },
  });
})(window.SC);
