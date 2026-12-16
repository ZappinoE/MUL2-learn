/* MUL2 capability showcase - kinematics: TE / LE / HLE on a beam.

   u_k(x, y, z) = sum_i sum_tau N_i(y) F_tau(x, z) u_k,tau,i
   The user picks the family, the section, one expansion function F_tau and
   one displacement component; the beam shows F_tau on the section, either
   alone (extruded along the beam) or multiplied by the structural function
   N_i(y) of one node. */
'use strict';

(function (SC) {
  const h = SC.h, F = SC.fem;
  const L = 5;                                    // beam length (drawing units)

  /* ---------------------------------------------------------- sections */
  const SECTIONS = {
    rect: { name: 'Rectangle', patches: [[-0.5, 0.5, -0.8, 0.8, 1]] },
    I: {
      name: 'I-section',
      patches: [[-0.8, -0.1, 0.6, 0.8, 1], [-0.1, 0.1, 0.6, 0.8, 1], [0.1, 0.8, 0.6, 0.8, 1],
        [-0.1, 0.1, -0.6, 0.6, 1],
        [-0.8, -0.1, -0.8, -0.6, 1], [-0.1, 0.1, -0.8, -0.6, 1], [0.1, 0.8, -0.8, -0.6, 1]],
    },
    box: {
      name: 'Box (thin-walled)',
      patches: [[-0.8, -0.64, -0.8, -0.64, 1], [-0.64, 0.64, -0.8, -0.64, 1], [0.64, 0.8, -0.8, -0.64, 1],
        [-0.8, -0.64, -0.64, 0.64, 1], [0.64, 0.8, -0.64, 0.64, 1],
        [-0.8, -0.64, 0.64, 0.8, 1], [-0.64, 0.64, 0.64, 0.8, 1], [0.64, 0.8, 0.64, 0.8, 1]],
    },
    lam: {
      name: 'Laminate 0/90/0',
      patches: [[-0.8, 0.8, -0.36, -0.12, 1], [-0.8, 0.8, -0.12, 0.12, 2], [-0.8, 0.8, 0.12, 0.36, 1]],
    },
  };

  const key = (x, z) => Math.round(x * 1e6) + ':' + Math.round(z * 1e6);

  /** sub-element mesh of a section: axis-aligned cells with MUL2 node order */
  function buildMesh(sec, topo, ref) {
    const p = topo === 'Q4' || topo === 'HQ4' ? 1 : topo === 'Q9' ? 2 : 3;
    const nodes = [], index = new Map(), cells = [];
    const nodeId = (x, z) => {
      const k = key(x, z);
      if (!index.has(k)) { index.set(k, nodes.length); nodes.push([x, z]); }
      return index.get(k);
    };
    const local = topo === 'HQ4' ? F.quadNodes('Q4') : F.quadNodes(topo);
    for (const [x0, x1, z0, z1, lam] of SECTIONS[sec].patches) {
      for (let j = 0; j < ref; j++) {
        for (let i = 0; i < ref; i++) {
          const cx0 = x0 + (x1 - x0) * i / ref, cx1 = x0 + (x1 - x0) * (i + 1) / ref;
          const cz0 = z0 + (z1 - z0) * j / ref, cz1 = z0 + (z1 - z0) * (j + 1) / ref;
          const ids = local.map(([r, s]) => nodeId(cx0 + (r + 1) / 2 * (cx1 - cx0), cz0 + (s + 1) / 2 * (cz1 - cz0)));
          cells.push({ x0: cx0, x1: cx1, z0: cz0, z1: cz1, lam, ids, p });
        }
      }
    }
    return { nodes, cells, topo, p };
  }

  /* ---------------------------------------------------------- terms */
  function teTerms(N) {
    return F.taylorTerms(N).map(([a, b], t) => ({
      label: F.monoLabel(a, b), tau: t + 1, group: 'Degree ' + (a + b),
      f: (x, z) => Math.pow(x, a) * Math.pow(z, b), a, b,
    }));
  }

  function leTerms(mesh) {
    // node -> list of (cell, local index)
    const owners = mesh.nodes.map(() => []);
    mesh.cells.forEach((c, ci) => c.ids.forEach((g, k) => owners[g].push([ci, k])));
    return mesh.nodes.map((xz, g) => ({
      label: String(g + 1), tau: g + 1, node: g, group: 'Section nodes',
      cellValue: (ci, r, s) => {
        const c = mesh.cells[ci]; const k = c.ids.indexOf(g);
        return k < 0 ? 0 : F.quad(mesh.topo, r, s)[k];
      },
    }));
  }

  function hleTerms(mesh, p) {
    const terms = [];
    const vIds = new Set();
    mesh.cells.forEach((c) => c.ids.forEach((g) => vIds.add(g)));
    [...vIds].sort((a, b) => a - b).forEach((g) => terms.push({
      kind: 'vertex', node: g, label: 'v' + (g + 1), group: 'Vertex modes (values at the vertices)',
      cellValue: (ci, r, s) => {
        const k = mesh.cells[ci].ids.indexOf(g);
        return k < 0 ? 0 : F.hleEval({ kind: 'vertex', v: k }, r, s);
      },
    }));
    // unique sides, global direction from the lower to the higher vertex id
    const sides = new Map();
    mesh.cells.forEach((c, ci) => F.HLE_SIDE.forEach(([va, vb], s) => {
      const ga = c.ids[va], gb = c.ids[vb];
      const k = Math.min(ga, gb) + '-' + Math.max(ga, gb);
      if (!sides.has(k)) sides.set(k, { a: Math.min(ga, gb), b: Math.max(ga, gb), uses: [] });
      sides.get(k).uses.push({ ci, s, sign: ga < gb ? 1 : -1 });
    }));
    const sideList = [...sides.values()];
    mesh.sideList = sideList;
    for (let k = 2; k <= p; k++) {
      sideList.forEach((sd, si) => terms.push({
        kind: 'side', side: si, k, label: `s${si + 1}·${k}`,
        group: 'Side modes (amplitudes, shared by the two cells of a side)',
        cellValue: (ci, r, s) => {
          const u = sd.uses.find((q) => q.ci === ci);
          if (!u) return 0;
          const sign = u.sign > 0 ? 1 : (k % 2 === 0 ? 1 : -1);   // (-1)^k for a reversed side
          return sign * F.hleEval({ kind: 'side', side: u.s, k }, r, s);
        },
      }));
      if (k >= 4) {
        mesh.cells.forEach((c, cj) => {
          for (let i = 2; i <= k - 2; i++) {
            const j = k - i;
            terms.push({
              kind: 'internal', cell: cj, k, label: `c${cj + 1}·φ${SC.sub(i)}φ${SC.sub(j)}`,
              group: 'Internal modes (bubbles of one cell)',
              cellValue: (ci, r, s) => (ci === cj ? F.hleEval({ kind: 'internal', i, j }, r, s) : 0),
            });
          }
        });
      }
    }
    return terms;
  }

  /* ---------------------------------------------------------- meaning */
  function teMeaning(t, comp) {
    const { a, b } = t;
    const c = { x: 'u<sub>x</sub>', y: 'u<sub>y</sub> (axial)', z: 'u<sub>z</sub>' }[comp];
    if (a + b === 0) return comp === 'y' ? `${c} = const: uniform <b>axial extension</b> of the section.` : `${c} = const: rigid <b>translation</b> of the section.`;
    if (a + b === 1) {
      if (comp === 'y') return a ? 'u<sub>y</sub> = x: the section <b>rotates about z</b> (bending in the x-y plane).' : 'u<sub>y</sub> = z: the section <b>rotates about x</b> (bending in the y-z plane, the Timoshenko rotation).';
      if (comp === 'x' && a) return 'u<sub>x</sub> = x: in-plane <b>stretch ε<sub>xx</sub></b> of the section (Poisson contraction).';
      if (comp === 'z' && b) return 'u<sub>z</sub> = z: in-plane <b>stretch ε<sub>zz</sub></b> of the section (Poisson contraction).';
      return `${c} = ${a ? 'x' : 'z'}: in-plane <b>shear γ<sub>xz</sub></b> of the section; u<sub>x</sub> = z with u<sub>z</sub> = -x is a rigid <b>twist</b>.`;
    }
    if (comp === 'y') return `u<sub>y</sub> = ${t.label}: <b>warping</b> of the section out of its plane (degree ${a + b}).`;
    return `${c} = ${t.label}: in-plane <b>distortion</b> of the section (degree ${a + b}), beyond the classical rigid-section theories.`;
  }

  const TE_CLASSIC = [
    ['TE 0', '1', 'rigid translation: bar (axial) model, junction between families'],
    ['TE 1', '3', 'linear: Timoshenko-type beam (with the Poisson correction)'],
    ['TE 2', '6', 'quadratic: in-plane deformation and Poisson effect'],
    ['TE 3+', '10, 15, ...', 'cubic, quartic...: thick, short or non-symmetric sections'],
  ];

  /* ---------------------------------------------------------- section */
  SC.sections.push({
    id: 'beam',
    title: 'Expansions on beams',
    sub: 'Taylor, Lagrange and hierarchical sections',
    kicker: 'Beam kinematics',
    lead: 'The displacement is a sum of products of a structural function N_i(y) and an expansion function F_τ(x, z) of the section. Pick a family, a section and one function F_τ: the beam shows it. Click the section nodes in 3D or in the section view to pick a Lagrange or hierarchical term, and the axis nodes to pick N_i.',
    mount(root) {
      const st = {
        family: 'TE', sec: 'rect', teN: 2, leTopo: 'Q9', leRef: 1, hleP: 4,
        beamEl: 'B3', nel: 2, comp: 'z', term: 2, mode: 'expansion', node: -1,
        amp: 0.45, anim: true,
      };
      let mesh, terms, teCache = {};

      const view = new SC.View3D('h3d');
      const sectionView = SC.canvas2d('h2d', drawSection);
      const legendBox = h('div');
      const overlay = h('div.overlay', h('span.pill#kin-title', ''), h('span.pill#kin-dof', ''));
      view.wrap.append(overlay, legendBox, h('div.hint', 'Click a section node or an axis node · double-click: reset view'));

      /* -------- controls */
      const termBox = h('div.chips');
      const famSeg = SC.seg([{ v: 'TE', t: 'Taylor TE' }, { v: 'LE', t: 'Lagrange LE' }, { v: 'HLE', t: 'Hierarchical HLE' }],
        st.family, (v) => { st.family = v; st.term = v === 'TE' ? 2 : 0; rebuild(true); });
      const secSel = SC.select(Object.entries(SECTIONS).map(([v, s]) => ({ v, t: s.name })), st.sec,
        (v) => { st.sec = v; st.term = st.family === 'TE' ? st.term : 0; rebuild(true); });
      const teSeg = SC.seg([0, 1, 2, 3, 4, 5, 6].map((n) => ({ v: n, t: String(n) })), st.teN,
        (v) => { st.teN = v; st.term = Math.min(st.term, (v + 1) * (v + 2) / 2 - 1); rebuild(); });
      const leSeg = SC.seg(['Q4', 'Q9', 'Q16'].map((v) => ({ v, t: v })), st.leTopo, (v) => { st.leTopo = v; st.term = 0; rebuild(true); });
      const refSeg = SC.seg([1, 2].map((v) => ({ v, t: v === 1 ? '1 per part' : '2×2 per part' })), st.leRef, (v) => { st.leRef = v; st.term = 0; rebuild(true); });
      const hleSeg = SC.seg([1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ v: n, t: String(n) })), st.hleP,
        (v) => { st.hleP = v; st.term = Math.min(st.term, 0); rebuild(); });
      const teCtl = SC.control('Taylor order N', teSeg);
      const leCtl = h('div', SC.control('Sub-element', leSeg), SC.control('Section mesh', refSeg));
      const hleCtl = SC.control('Order p of the HQ4 cells', hleSeg);
      const compSeg = SC.seg([{ v: 'x', t: 'u_x' }, { v: 'y', t: 'u_y (axial)' }, { v: 'z', t: 'u_z' }], st.comp,
        (v) => { st.comp = v; refresh(); });
      const modeSeg = SC.seg([{ v: 'expansion', t: 'F_τ only' }, { v: 'basis', t: 'N_i · F_τ' }], st.mode,
        (v) => { st.mode = v; if (v === 'basis' && st.node < 0) st.node = 0; refresh(); });
      const elSeg = SC.seg(['B2', 'B3', 'B4'].map((v) => ({ v, t: v })), st.beamEl, (v) => { st.beamEl = v; st.node = 0; refresh(true); });
      const nelSeg = SC.seg([1, 2, 3, 4].map((v) => ({ v, t: String(v) })), st.nel, (v) => { st.nel = v; st.node = 0; refresh(true); });
      const ampSl = SC.slider(0, 1, 0.01, st.amp, (v) => { st.amp = v; view.request(); });

      const info = h('div');
      const controls = h('div.card',
        h('h3', 'Expansion'),
        SC.control('Family', famSeg),
        SC.control('Section', secSel),
        teCtl, leCtl, hleCtl,
        SC.control('Expansion function F_τ', termBox),
        h('h3', { style: { marginTop: '14px' } }, 'Display'),
        SC.control('Displacement component', compSeg),
        SC.control('Show', modeSeg),
        SC.control('Beam element', elSeg), SC.control('Number of beam elements', nelSeg),
        SC.control('Amplitude', ampSl),
        SC.checkbox('Animate', st.anim, (v) => { st.anim = v; v ? view.startAnimation() : view.stopAnimation(); }));

      const input = SC.inputCard('How it is written in the input',
        'The files of this beam, generated from the choices above. Highlighted: the lines that select the expansion and, for LE/HLE, the node or sub-element of the selected term.');
      root.append(
        h('div.grid.stage', view.wrap, controls),
        h('div.grid.two', { style: { marginTop: '16px' } }, sectionView.wrap, h('div.card', info)),
        input);

      function updateInput() {
        const ys = nodesY(), p = +st.beamEl[1] - 1, t = terms[st.term];
        const tok = st.family === 'TE' ? 'TE ' + st.teN : st.family;
        const nodes = [String(ys.length), ''].concat(ys.map((y, j) => `${j + 1}  0.0  ${SC.num(y)}  0.0  ${tok}`));
        const conn = [String(st.nel), ''];
        for (let e = 0; e < st.nel; e++) {
          conn.push(`${st.beamEl} ${e + 1}  ${Array.from({ length: p + 1 }, (_, a) => p * e + a + 1).join(' ')}  1  1`);
        }
        const mnodes = [String(mesh.nodes.length), ''].concat(mesh.nodes.map(([x, z], g) => `${g + 1}  ${SC.num(x)}  0.0  ${SC.num(z)}`));
        const topo = st.family === 'TE' ? 'Q4' : st.family === 'LE' ? st.leTopo : 'HQ4';
        const cells = [String(mesh.cells.length), ''].concat(mesh.cells.map((c, ci) =>
          `${topo} ${ci + 1}  ${c.lam}   ${c.ids.map((g) => g + 1).join(' ')}${st.family === 'HLE' ? '   ' + st.hleP : ''}`));
        let meshHl = [], connHl = [];
        if (t.node != null && t.kind !== 'side') meshHl = [t.node + 3];
        if (t.kind === 'side') {
          const sd = mesh.sideList[t.side];
          meshHl = [sd.a + 3, sd.b + 3];
          connHl = sd.uses.map((u) => u.ci + 3);
        } else if (t.kind === 'internal') connHl = [t.cell + 3];
        else if (t.node != null) connHl = mesh.cells.map((c, ci) => (c.ids.includes(t.node) ? ci + 3 : -1)).filter((k) => k > 0);
        const lam = st.sec === 'lam' ? '2\n\nLAM2  1  1  0.0   0.0\nLAM2  2  1  0.0  90.0\n' : '1\n\nLAM2  1  1  0.0  0.0\n';
        input.set([
          { name: 'NODES.dat', text: nodes.join('\n'), hl: /(TE \d|LE|HLE)$/, note: `<code>${tok}</code> after the coordinates selects the expansion of the node (u, v, w). For different kinematics per node or per field use <code>KINEMATICS.dat</code> (pages 5 and 6).` },
          { name: 'CONNECTIVITY.dat', text: conn.join('\n'), hl: /^B/, note: `<code>${st.beamEl} id nodes… versor section</code>: the structural functions N<sub>i</sub>(y); the last number is the expansion mesh <code>EXP_*_01</code>.` },
          { name: 'VERSORS.dat', text: '1\n\nVERSOR 1   0 0 1', hl: [3], note: 'The versor gives the local z of the section (up); x = y × z.' },
          { name: 'EXP_MESH_01.dat', text: mnodes.join('\n'), hl: meshHl, note: st.family === 'TE' ? 'For a Taylor expansion the section mesh is only the integration domain (and the points for loads and constraints): F<sub>τ</sub> are the monomials.' : 'Section nodes, local coordinates x, 0, z measured from the axis. Highlighted: the node of the selected term.' },
          { name: 'EXP_CONN_01.dat', text: cells.join('\n'), hl: connHl, note: st.family === 'HLE' ? '<code>HQ4 id lamination v1 v2 v3 v4 p</code>: the last number is the order of the cell; side and internal modes have no nodes.' : `<code>${topo} id lamination nodes…</code> in the node order of the element (page 2).` },
          { name: 'LAMINATION.dat', text: lam, hl: st.sec === 'lam' ? [4] : [], note: 'The lamination of every sub-element: material and two angles (Appendix A1, Materials and laminations).' },
        ]);
      }

      /* -------- model */
      function nodesY() {
        const p = +st.beamEl[1] - 1, n = p * st.nel + 1;
        return Array.from({ length: n }, (_, j) => L * j / (n - 1));
      }
      function Ny(i, y) {
        const p = +st.beamEl[1] - 1, le = L / st.nel;
        const e = Math.max(0, Math.min(st.nel - 1, Math.floor(y / le + 1e-9)));
        const f0 = e * p;
        if (i < f0 || i > f0 + p) return 0;
        const xi = 2 * (y - e * le) / le - 1;
        return F.lag(F.grid(p), i - f0, xi);
      }

      function rebuild(fit) {
        teCtl.style.display = st.family === 'TE' ? '' : 'none';
        leCtl.style.display = st.family === 'LE' ? '' : 'none';
        hleCtl.style.display = st.family === 'HLE' ? '' : 'none';
        if (st.family === 'TE') { mesh = buildMesh(st.sec, 'Q4', 1); terms = teTerms(st.teN); }
        else if (st.family === 'LE') { mesh = buildMesh(st.sec, st.leTopo, st.leRef); terms = leTerms(mesh); }
        else { mesh = buildMesh(st.sec, 'HQ4', 1); terms = hleTerms(mesh, st.hleP); }
        st.term = Math.max(0, Math.min(st.term, terms.length - 1));
        teCache = {};
        termBox.innerHTML = '';
        let group = null;
        terms.forEach((t, k) => {
          if (t.group !== group) { group = t.group; termBox.appendChild(h('div.chip-group', group)); }
          const chip = h('button.chip' + (k === st.term ? '.on' : ''), h('span.k', 'τ' + (k + 1)), t.label);
          chip.addEventListener('click', () => { st.term = k; refresh(); });
          termBox.appendChild(chip);
        });
        refresh(fit);
      }

      // value of F_tau in cell ci at (r, s), normalised to max |F| = 1
      function cellValue(ci, r, s) {
        const t = terms[st.term], c = mesh.cells[ci];
        if (t.f) {
          const x = c.x0 + (r + 1) / 2 * (c.x1 - c.x0), z = c.z0 + (s + 1) / 2 * (c.z1 - c.z0);
          return t.f(x, z) / fmax();
        }
        return t.cellValue(ci, r, s) / fmax();
      }
      function fmax() {
        if (teCache.max != null && teCache.term === st.term) return teCache.max;
        const t = terms[st.term]; let m = 0;
        mesh.cells.forEach((c, ci) => {
          for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
            const r = -1 + i / 4, s = -1 + j / 4;
            const v = t.f ? t.f(c.x0 + (r + 1) / 2 * (c.x1 - c.x0), c.z0 + (s + 1) / 2 * (c.z1 - c.z0)) : t.cellValue(ci, r, s);
            m = Math.max(m, Math.abs(v));
          }
        });
        teCache = { term: st.term, max: m || 1 };
        return teCache.max;
      }

      function refresh(fit) {
        [...termBox.querySelectorAll('.chip')].forEach((c, k) => c.classList.toggle('on', k === st.term));
        const ny = nodesY().length;
        if (st.node >= ny) st.node = ny - 1;
        modeSeg.setValue(st.mode);
        updateInfo();
        updateInput();
        sectionView.redraw();
        if (fit) view.fit([[-1, 0, -1], [1, L, 1]], 1.0);
        view.request();
      }

      /* -------- 3D scene */
      function disp(x, y, z, val) {
        const ph = st.anim ? Math.sin(2 * Math.PI * view.time / 2.4) : 1;
        const a = st.amp * 0.6 * ph * val;
        return st.comp === 'x' ? [x + a, y, z] : st.comp === 'y' ? [x, y + 2.2 * a, z] : [x, y, z + a];
      }
      function yFactor(y) { return st.mode === 'expansion' ? 1 : Ny(st.node, y); }

      view.build = (v) => {
        if (!mesh) return;
        const ys = [];
        const nY = st.mode === 'expansion' ? 12 : 10 * st.nel * (+st.beamEl[1] - 1);
        for (let j = 0; j <= nY; j++) ys.push(L * j / nY);
        const colorOf = (val) => SC.diverging(val);
        // lateral surface: the sides of the cells not shared by two cells
        const count = new Map();
        const sideKey = (ci, s) => {
          const c = mesh.cells[ci];
          const pts = [[c.x0, c.z0, c.x1, c.z0], [c.x1, c.z0, c.x1, c.z1], [c.x0, c.z1, c.x1, c.z1], [c.x0, c.z0, c.x0, c.z1]][s];
          const a = key(pts[0], pts[1]), b = key(pts[2], pts[3]);
          return a < b ? a + '|' + b : b + '|' + a;
        };
        mesh.cells.forEach((c, ci) => { for (let s = 0; s < 4; s++) { const k = sideKey(ci, s); count.set(k, (count.get(k) || 0) + 1); } });
        const NS = 6;
        mesh.cells.forEach((c, ci) => {
          for (let s = 0; s < 4; s++) {
            if (count.get(sideKey(ci, s)) > 1) continue;
            const rs = (t) => [[-1 + 2 * t, -1], [1, -1 + 2 * t], [-1 + 2 * t, 1], [-1, -1 + 2 * t]][s];
            for (let q = 0; q < NS; q++) {
              const A = rs(q / NS), B = rs((q + 1) / NS);
              const fa = cellValue(ci, A[0], A[1]), fb = cellValue(ci, B[0], B[1]);
              const xa = c.x0 + (A[0] + 1) / 2 * (c.x1 - c.x0), za = c.z0 + (A[1] + 1) / 2 * (c.z1 - c.z0);
              const xb = c.x0 + (B[0] + 1) / 2 * (c.x1 - c.x0), zb = c.z0 + (B[1] + 1) / 2 * (c.z1 - c.z0);
              for (let j = 0; j < nY; j++) {
                const g0 = yFactor(ys[j]), g1 = yFactor(ys[j + 1]);
                const val = 0.25 * (fa + fb) * (g0 + g1);
                v.poly([disp(xa, ys[j], za, fa * g0), disp(xb, ys[j], zb, fb * g0),
                  disp(xb, ys[j + 1], zb, fb * g1), disp(xa, ys[j + 1], za, fa * g1)], colorOf(val));
              }
            }
          }
        });
        // end sections, coloured, with the sub-element edges
        const NC = 8;
        for (const y of [0, L]) {
          const g = yFactor(y);
          mesh.cells.forEach((c, ci) => {
            const P = (r, s) => [c.x0 + (r + 1) / 2 * (c.x1 - c.x0), c.z0 + (s + 1) / 2 * (c.z1 - c.z0)];
            for (let i = 0; i < NC; i++) for (let j = 0; j < NC; j++) {
              const r0 = -1 + 2 * i / NC, r1 = r0 + 2 / NC, s0 = -1 + 2 * j / NC, s1 = s0 + 2 / NC;
              const q = [[r0, s0], [r1, s0], [r1, s1], [r0, s1]].map(([r, s]) => {
                const f = cellValue(ci, r, s), [x, z] = P(r, s);
                return { p: disp(x, y, z, f * g), f };
              });
              v.poly(q.map((o) => o.p), colorOf(g * (q[0].f + q[1].f + q[2].f + q[3].f) / 4));
            }
            const edge = [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]];
            edge.forEach(([ra, sa, rb, sb]) => {
              const pts = [];
              for (let t = 0; t <= 6; t++) {
                const r = ra + (rb - ra) * t / 6, s = sa + (sb - sa) * t / 6;
                const [x, z] = P(r, s); pts.push(disp(x, y, z, cellValue(ci, r, s) * g));
              }
              v.polyline(pts, c.lam === 2 ? 'rgba(250,204,21,0.9)' : 'rgba(10,16,30,0.65)', { lw: c.lam === 2 ? 1.6 : 1 });
            });
          });
        }
        // outlines of the section at the boundaries of the beam elements
        const p = +st.beamEl[1] - 1;
        nodesY().forEach((y, j) => {
          if (j % p !== 0 || j === 0 || j === nodesY().length - 1) return;
          const g = yFactor(y);
          mesh.cells.forEach((c, ci) => {
            for (let s = 0; s < 4; s++) {
              if (count.get(sideKey(ci, s)) > 1) continue;
              const rs = (t) => [[-1 + 2 * t, -1], [1, -1 + 2 * t], [-1 + 2 * t, 1], [-1, -1 + 2 * t]][s];
              const pts = [];
              for (let t = 0; t <= 4; t++) {
                const [r, q] = rs(t / 4);
                pts.push(disp(c.x0 + (r + 1) / 2 * (c.x1 - c.x0), y, c.z0 + (q + 1) / 2 * (c.z1 - c.z0), cellValue(ci, r, q) * g));
              }
              v.polyline(pts, 'rgba(10,16,30,0.5)', { lw: 1 });
            }
          });
        });
        // beam axis and structural nodes
        v.line([0, -0.4, 0], [0, L + 0.6, 0], 'rgba(139,156,192,0.55)', { dash: [5, 4], bias: -0.05 });
        nodesY().forEach((y, j) => {
          const on = st.mode === 'basis' && j === st.node;
          v.point([0, y, 0], on ? 6 : 4.5, on ? '#facc15' : '#a78bfa',
            { id: 'n:' + j, stroke: '#0c1222', label: on ? 'N' + SC.sub(j + 1) : null, bias: -0.08 });
        });
        // section nodes on the near end, y = 0 (pickable)
        const yTip = 0, gT = yFactor(yTip);
        if (st.family !== 'TE') {
          const t = terms[st.term];
          mesh.nodes.forEach(([x, z], g) => {
            const ti = terms.findIndex((q) => q.node === g && q.kind !== 'side');
            if (ti < 0) return;
            const ci = mesh.cells.findIndex((c) => c.ids.includes(g));
            const c = mesh.cells[ci];
            const r = 2 * (x - c.x0) / (c.x1 - c.x0) - 1, s = 2 * (z - c.z0) / (c.z1 - c.z0) - 1;
            const on = t.node === g;
            v.point(disp(x, yTip, z, cellValue(ci, r, s) * gT), on ? 5.5 : 3.5, on ? '#facc15' : '#22d3ee',
              { id: 't:' + ti, stroke: '#0c1222', label: on ? 'τ' + (ti + 1) : null, bias: -0.06 });
          });
        }
        if (st.family === 'HLE' && mesh.sideList) {
          mesh.sideList.forEach((sd, si) => {
            const [xa, za] = mesh.nodes[sd.a], [xb, zb] = mesh.nodes[sd.b];
            const ti = terms.findIndex((q) => q.kind === 'side' && q.side === si);
            if (ti < 0) return;
            const on = terms[st.term].kind === 'side' && terms[st.term].side === si;
            v.point([(xa + xb) / 2, yTip - 0.002, (za + zb) / 2], on ? 5 : 3.2, on ? '#facc15' : '#f59e42',
              { id: 't:' + ti, square: true, stroke: '#0c1222', bias: -0.06 });
          });
        }
        // frame
        v.arrow([1.25, 0, -0.95], [1.95, 0, -0.95], '#f87171', { lw: 2 });
        v.text([2.1, 0, -0.95], 'x', '#f87171');
        v.arrow([1.25, 0, -0.95], [1.25, 0.9, -0.95], '#34d399', { lw: 2 });
        v.text([1.25, 1.05, -0.95], 'y', '#34d399');
        v.arrow([1.25, 0, -0.95], [1.25, 0, -0.25], '#638cff', { lw: 2 });
        v.text([1.25, 0, -0.1], 'z', '#638cff');
      };

      view.onPick = (id) => {
        if (id.startsWith('t:')) { st.term = +id.slice(2); refresh(); }
        else if (id.startsWith('n:')) { st.node = +id.slice(2); st.mode = 'basis'; refresh(); }
      };

      /* -------- 2D section view */
      let hitList = [];
      function drawSection(ctx, W, H) {
        if (!mesh) return;
        const pad = 26;
        const xs = mesh.nodes.map((n) => n[0]), zs = mesh.nodes.map((n) => n[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
        const sc = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad - 14) / (z1 - z0));
        const cx = W / 2 - sc * (x0 + x1) / 2, cz = H / 2 + 7 + sc * (z0 + z1) / 2;
        const P = (x, z) => [cx + sc * x, cz - sc * z];
        const NC = 14;
        mesh.cells.forEach((c, ci) => {
          for (let i = 0; i < NC; i++) for (let j = 0; j < NC; j++) {
            const r = -1 + (2 * i + 1) / NC, s = -1 + (2 * j + 1) / NC;
            const [ax, az] = P(c.x0 + i / NC * (c.x1 - c.x0), c.z0 + (j + 1) / NC * (c.z1 - c.z0));
            const [bx, bz] = P(c.x0 + (i + 1) / NC * (c.x1 - c.x0), c.z0 + j / NC * (c.z1 - c.z0));
            ctx.fillStyle = SC.rgb(SC.diverging(cellValue(ci, r, s)));
            ctx.fillRect(ax, az, bx - ax + 0.6, bz - az + 0.6);
          }
        });
        mesh.cells.forEach((c) => {
          const [ax, az] = P(c.x0, c.z1), [bx, bz] = P(c.x1, c.z0);
          ctx.strokeStyle = c.lam === 2 ? 'rgba(250,204,21,0.9)' : 'rgba(10,16,30,0.7)';
          ctx.lineWidth = 1; ctx.strokeRect(ax, az, bx - ax, bz - az);
        });
        // deformed outline for the in-plane components
        if (st.comp !== 'y') {
          ctx.strokeStyle = '#e8ecf4'; ctx.lineWidth = 1.6; ctx.setLineDash([]);
          const a = st.amp * 0.6;
          mesh.cells.forEach((c, ci) => {
            ctx.beginPath();
            const per = [];
            for (let t = 0; t <= 8; t++) per.push([-1 + t / 4, -1]);
            for (let t = 1; t <= 8; t++) per.push([1, -1 + t / 4]);
            for (let t = 1; t <= 8; t++) per.push([1 - t / 4, 1]);
            for (let t = 1; t <= 8; t++) per.push([-1, 1 - t / 4]);
            per.forEach(([r, s], k) => {
              const f = cellValue(ci, r, s);
              let x = c.x0 + (r + 1) / 2 * (c.x1 - c.x0), z = c.z0 + (s + 1) / 2 * (c.z1 - c.z0);
              if (st.comp === 'x') x += a * f; else z += a * f;
              const [px, pz] = P(x, z);
              k ? ctx.lineTo(px, pz) : ctx.moveTo(px, pz);
            });
            ctx.stroke();
          });
        }
        hitList = [];
        if (st.family !== 'TE') {
          const t = terms[st.term];
          mesh.nodes.forEach(([x, z], g) => {
            const ti = terms.findIndex((q) => q.node === g && q.kind !== 'side');
            if (ti < 0) return;
            const [px, pz] = P(x, z), on = t.node === g;
            ctx.fillStyle = on ? '#facc15' : '#22d3ee';
            ctx.beginPath(); ctx.arc(px, pz, on ? 5 : 3.5, 0, 2 * Math.PI); ctx.fill();
            ctx.strokeStyle = '#0c1222'; ctx.lineWidth = 1; ctx.stroke();
            hitList.push({ x: px, y: pz, ti });
          });
          if (st.family === 'HLE') mesh.sideList.forEach((sd, si) => {
            const ti = terms.findIndex((q) => q.kind === 'side' && q.side === si);
            if (ti < 0) return;
            const [px, pz] = P((mesh.nodes[sd.a][0] + mesh.nodes[sd.b][0]) / 2, (mesh.nodes[sd.a][1] + mesh.nodes[sd.b][1]) / 2);
            const on = t.kind === 'side' && t.side === si;
            ctx.fillStyle = on ? '#facc15' : '#f59e42';
            ctx.fillRect(px - 4, pz - 4, 8, 8);
            hitList.push({ x: px, y: pz, ti });
          });
        } else {
          const [px, pz] = P(0, 0);
          ctx.fillStyle = '#a78bfa'; ctx.beginPath(); ctx.arc(px, pz, 4, 0, 2 * Math.PI); ctx.fill();
        }
        ctx.fillStyle = '#8b9cc0'; ctx.font = '12px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'left';
        const t = terms[st.term];
        ctx.fillText(`Section (x right, z up): F${SC.sub(st.term + 1)} = ${t.label}` +
          (st.comp === 'y' ? '   ·   u_y is out of plane (colour)' : '   ·   white: deformed shape'), 10, 16);
      }
      sectionView.canvas.addEventListener('click', (e) => {
        const r = sectionView.canvas.getBoundingClientRect();
        const mx = e.clientX - r.left, my = e.clientY - r.top;
        let best = null;
        hitList.forEach((q) => { const d = Math.hypot(q.x - mx, q.y - my); if (d < 9 && (!best || d < best.d)) best = { ...q, d }; });
        if (best) { st.term = best.ti; refresh(); }
      });

      /* -------- info */
      function updateInfo() {
        const t = terms[st.term], T = terms.length;
        const nn = nodesY().length;
        overlay.querySelector('#kin-title').textContent =
          `${st.family}${st.family === 'TE' ? ' ' + st.teN : st.family === 'HLE' ? ' p = ' + st.hleP : ' ' + st.leTopo} · ${SECTIONS[st.sec].name}`;
        overlay.querySelector('#kin-dof').textContent = `${T} terms · ${3 * T} DOF per node · ${3 * T * nn} DOF`;
        legendBox.innerHTML = '';
        legendBox.appendChild(SC.legendDiverging(st.mode === 'basis' ? 'N_i(y) · F_τ(x,z) / max' : 'F_τ(x,z) / max', '-1', '+1'));
        const comp = { x: 'x', y: 'y', z: 'z' }[st.comp];
        const nodeTxt = st.mode === 'basis' ? `<span class="hl2">N${SC.sub(st.node + 1)}(y)</span> · ` : '';
        const parts = [
          h('h3', 'What you see'),
          h('div.formula', { html: `u<sub>k</sub>(x,y,z) = Σ<sub>i</sub> Σ<sub>τ</sub> N<sub>i</sub>(y) F<sub>τ</sub>(x,z) u<sub>kτi</sub>` }),
          h('div.formula', { html: `shown: u<sub>${comp}</sub> = ${nodeTxt}<span class="hl">F${SC.sub(st.term + 1)}</span> = ${nodeTxt}<span class="hl">${t.label}</span>` }),
          h('div.stats', SC.stat(T, 'terms T per field'), SC.stat(3 * T, 'DOF per node (3T)'), SC.stat(3 * T * nn, `DOF (${nn} nodes)`)),
        ];
        if (st.family === 'TE') {
          parts.push(h('p', { html: teMeaning(t, st.comp) }));
          parts.push(h('table.t', h('tr', h('th', 'Order'), h('th', 'T'), h('th', 'Model')),
            TE_CLASSIC.map((r, k) => h('tr' + ((k === Math.min(st.teN, 3)) ? '.hl' : ''), r.map((c) => h('td', c))))));
          parts.push(h('div.note', 'Monomials x^a z^b with a + b ≤ N, ordered by degree and, inside a degree, by the power of z. The program applies the Poisson correction to TE 0 and TE 1 (condensed law).'));
        } else if (st.family === 'LE') {
          parts.push(h('p', { html: `F<sub>τ</sub> is the Lagrange function of section node <b>${t.label}</b>: one at that node, zero at the others. The unknown u<sub>kτi</sub> is the <b>physical displacement</b> of that point of the section — no rotations.` }));
          parts.push(h('div.note', 'Local support: terms of nodes that share no sub-element never couple (structural zeros of the stiffness). One sub-element per ply gives a layer-wise model with interlaminar displacement continuity.'));
          if (st.sec === 'lam') parts.push(h('div.note.ok', 'Yellow edges: the 90° ply. The material jumps between plies, the displacement stays continuous.'));
        } else {
          const kindTxt = { vertex: 'vertex mode: a value at a vertex (like a Q4 node)', side: `side mode of order ${t.k}: an amplitude shared by the cells of that side, zero at the vertices`, internal: `internal mode of order ${t.k}: a bubble of one cell` }[t.kind];
          parts.push(h('p', { html: `<b>${t.label}</b> — ${kindTxt}.` }));
          parts.push(h('div.formula', { html: `n(p) = 4 + 4(p−1) + (p−2)(p−3)/2 = <b>${F.hleCount(st.hleP)}</b> per cell (trunk space)` }));
          parts.push(h('div.note', 'φ_k = (L_k − L_{k−2}) / √(2(2k−1)) vanishes at the ends, so the order is raised without remeshing. Order 1 is the Q4 Lagrange mesh, order 2 the serendipity space (not Q9). On a side shared by cells of different order only the modes k ≤ min(p) are kept.'));
        }
        info.innerHTML = '';
        info.append(...parts);
      }

      rebuild(true);
      if (st.anim) view.startAnimation();
      return () => view.stopAnimation();
    },
  });
})(window.SC);
