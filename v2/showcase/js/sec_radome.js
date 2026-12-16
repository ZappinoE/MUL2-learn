/* MUL2 capability showcase - cure of a sandwich radome (analysis 802).

   A spherical cap of 0.5 m base diameter and 90 degrees of opening: two
   composite skins on a foam core, co-cured on a male mould. The fields
   are the output of MUL2 (EXAMPLES/MANUFACTURING/RADOME_CURE:
   make_radome.py runs the cases, radome_data.py writes data/radome.js):
   displacement after the demoulding (rigid motion removed), residual
   stresses turned to the axes of the dome, history of temperature and
   degree of cure. Here: the drawing with the quadratic shape functions
   of the S9 elements, the profile through the thickness at one node, the
   meridian section and a circle fitted to it. */
'use strict';

(function (SC) {
  const h = SC.h;
  const GROUP = { tool: 0, inner: 1, core: 2, outer: 3 };
  const FIBRE = {
    EGLASS: { t: 'E-glass / 8552', col: [214, 226, 205] },
    AS4: { t: 'carbon AS4 / 8552', col: [70, 74, 82] },
  };
  const TOOL = { STEEL: 'steel tool', INVAR: 'Invar tool' };
  const FIELDS = [
    { v: 'mat', t: 'Layers' },
    { v: 'u', t: '|u|' },
    { v: 'w', t: 'u normal' },
    { v: 0, t: 'σ hoop' },
    { v: 1, t: 'σ meridian' },
    { v: 2, t: 'σ normal' },
    { v: 5, t: 'τ transverse = √(τ_mn² + τ_hn²)' },
  ];
  // node order of the S9 (Q9 pattern of MUL2) and 1D quadratic Lagrange
  const PAT = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1], [1, 1]];
  const L1 = (x) => [0.5 * x * (x - 1), 1 - x * x, 0.5 * x * (x + 1)];
  const N9 = (xi, eta) => { const a = L1(xi), b = L1(eta); return PAT.map(([i, j]) => a[i] * b[j]); };
  const DIV = 3;              // drawing subdivision of every S9

  SC.sections.push({
    id: 'radome',
    title: 'Cure of a sandwich radome',
    sub: 'Analysis 802: co-cured skins and foam core',
    kicker: 'Manufacturing · analysis 802',
    lead: 'A radome cap of 0.5 m base diameter and 90° of opening: two composite skins on a foam core, cured together on a male mould in an autoclave. MUL2 solves the heat transfer with the exothermic reaction, the cure kinetics and the stresses that build up in every layer, then removes the mould: what is left are the residual stresses and the shape of the part.',
    mount(root) {
      const D = (window.SHOWCASE_DATA || {}).radome;
      if (!D || !D.geo || !D.geo.elems) { root.append(h('div.card', 'Data missing: run EXAMPLES/MANUFACTURING/RADOME_CURE/run_all.sh.')); return null; }
      const G = D.geo, keys = Object.keys(D.cases);
      const st = { c: keys[0], field: 'mat', explode: 0.4, tool: true, cut: true, amp: 1, thick: 2, edges: true, prof: 'plane' };
      const C = () => D.cases[st.c];
      const nlay = G.layers.length;
      const zb = [G.zs[0]];
      G.layers.forEach((l) => zb.push(zb[zb.length - 1] + l.t));
      const grp = G.layers.map((l) => GROUP[l.group]);
      const half = G.half || Math.PI / 2;
      const cosH = Math.cos(half);

      // ------------------------------------------------ geometry helpers
      const theta = (n) => Math.acos(Math.max(-1, Math.min(1, G.nodes[n][2])));
      const rimNodes = [], secNodes = [];
      G.nodes.forEach((N, n) => {
        if (Math.abs(N[2] - cosH) < 1e-6) rimNodes.push(n);
        if (Math.abs(N[1]) < 1e-6) secNodes.push(n);
      });
      secNodes.sort((a, b) => G.nodes[a][0] - G.nodes[b][0]);
      const pole = G.nodes.findIndex((N) => N[2] > 1 - 1e-9);
      // the point of the profile: on the section, x > 0, half way between crown and rim
      const profNode = secNodes.filter((n) => G.nodes[n][0] > 0)
        .reduce((b, n) => (Math.abs(theta(n) - half / 2) < Math.abs(theta(b) - half / 2) ? n : b), pole);
      const coreMid = G.layers.findIndex((l, k) => l.group === 'core' && k > 0 && G.layers[k - 1].group === 'core');
      // displacements referred to the crown: radome_data.py has removed the
      // rigid motion left by the 3-2-1 supports (least squares); here the
      // translation of the middle of the core at the pole is subtracted from
      // every point as well, so the crown does not move. A translation does
      // not change the shape, the strains or the stresses.
      keys.forEach((k) => {
        const c = D.cases[k];
        if (c.refCrown) return;
        const u0 = c.u[coreMid][0][pole].slice();
        c.u.forEach((L) => L.forEach((F) => F.forEach((u) => { for (let q = 0; q < 3; q++) u[q] -= u0[q]; })));
        // modulus of the two transverse shears (meridian-normal, hoop-normal)
        c.s.forEach((L) => L.forEach((F) => F.forEach((q) => { if (q) q[5] = Math.hypot(q[3], q[4]); })));
        c.refCrown = true;
      });
      function axesAt(N) {
        const ph = Math.atan2(N[1], N[0]);
        const e1 = [-Math.sin(ph), Math.cos(ph), 0];
        const e2 = [N[1] * e1[2] - N[2] * e1[1], N[2] * e1[0] - N[0] * e1[2], N[0] * e1[1] - N[1] * e1[0]];
        return [e1, e2, N];
      }

      // element boundaries: an edge (3 nodes) on one visible element is drawn as a side face
      const elemCentre = G.elems.map((e) => G.nodes[e[8]]);
      const hidden = (k) => st.cut && elemCentre[k][0] > 0 && elemCentre[k][1] < 0;
      const EDGE = [[0, 1, 2], [2, 3, 4], [4, 5, 6], [6, 7, 0]];
      const EDGE_NAT = [(t) => [t, -1], (t) => [1, t], (t) => [-t, 1], (t) => [-1, -t]];
      const edgeMap = new Map();
      G.elems.forEach((e, k) => EDGE.forEach((ix, s) => {
        const key = [e[ix[0]], e[ix[2]]].sort((a, b) => a - b).join(',') + ',' + e[ix[1]];
        if (!edgeMap.has(key)) edgeMap.set(key, []);
        edgeMap.get(key).push([k, s]);
      }));

      const view = new SC.View3D('h3d');
      view.wrap.style.height = '560px';
      const legend = h('div');
      view.wrap.appendChild(legend);
      const stats = h('div.row', { style: { gap: '10px', flexWrap: 'wrap', marginTop: '8px' } });
      const tChart = SC.canvas2d('', drawT); tChart.wrap.style.height = '440px';
      // cursor of the cure chart: the mouse position in CSS pixels
      let hoverX = null;
      tChart.canvas.addEventListener('mousemove', (ev) => { hoverX = ev.clientX - tChart.canvas.getBoundingClientRect().left; tChart.redraw(); });
      tChart.canvas.addEventListener('mouseleave', () => { hoverX = null; tChart.redraw(); });
      const pChart = SC.canvas2d('', drawProfile); pChart.wrap.style.height = '420px';
      const sChart = SC.canvas2d('', drawSection); sChart.wrap.style.height = '300px';
      const secInfo = h('div');
      const table = h('div');
      const input = SC.inputCard('How it is written in the input', 'The files of the selected case written by make_radome.py. Highlighted: the materials and roles, the cure cycle, the thickness stack.');
      const caseSeg = SC.seg(keys.map((k) => ({ v: k, t: `${FIBRE[D.cases[k].fibre].t}, ${TOOL[D.cases[k].tool]}` })), st.c, (v) => { st.c = v; update(); });

      root.append(
        h('div.grid.stage',
          h('div.card',
            h('h3', 'The dome after the demoulding: pull the layers apart'),
            view.wrap,
            h('div.small.muted', 'Drag to rotate, wheel to zoom. Every S9 is drawn with its quadratic shape functions (geometry and displacement), so the element is curved as in the analysis; the thin lines are the element boundaries. Thickness and displacements magnified; the exploded layers move along the normal. Arrows at the profile point: hoop (circumferential), meridian, normal. Dashed: the meridian section y = 0.'),
            stats),
          h('div.card',
            SC.control('Skins and mould', caseSeg),
            SC.control('Colour', SC.seg(FIELDS, st.field, (v) => { st.field = v; update(); })),
            SC.control('Explode the layers', SC.slider(0, 1, 0.01, st.explode, (v) => { st.explode = v; view.request(); })),
            SC.control('Displacement ×', SC.slider(0, 3, 0.05, st.amp, (v) => { st.amp = v; view.request(); })),
            SC.control('Thickness ×', SC.slider(1, 6, 0.5, st.thick, (v) => { st.thick = v; view.request(); })),
            h('div.row', { style: { gap: '14px', flexWrap: 'wrap', marginTop: '6px' } },
              SC.checkbox('show the mould', st.tool, (v) => { st.tool = v; view.request(); }),
              SC.checkbox('cut-away quarter', st.cut, (v) => { st.cut = v; view.request(); }),
              SC.checkbox('element edges', st.edges, (v) => { st.edges = v; view.request(); })),
            h('div.small.muted', { style: { marginTop: '10px' }, html: 'Stresses in the axes of the dome: <b>hoop</b> (circumferential, along the parallels), <b>meridian</b> (from the crown to the rim), <b>normal</b> (through the thickness), <b>τ transverse</b> = √(τ<sub>mn</sub>² + τ<sub>hn</sub>²), the modulus of the two transverse shears: τ<sub>mn</sub> meridian–normal and τ<sub>hn</sub> hoop–normal (on the faces normal to the meridian and to the hoop direction, along the normal). Displacements after the demoulding referred to the crown: the rigid motion of the part is removed (least-squares fit) and the middle of the core at the crown is held still, so the drawing does not depend on the three points that hold the part.' }))),
        h('div.grid.two', { style: { marginTop: '16px' } },
          h('div.card', h('h3', 'Stresses through the thickness at the profile point'),
            SC.control('Components', SC.seg([{ v: 'plane', t: 'hoop and meridian' }, { v: 'trans', t: 'normal and transverse shear' }], st.prof, (v) => { st.prof = v; pChart.redraw(); })),
            pChart.wrap,
            h('div.small.muted', { id: 'radome-prof-note' })),
          h('div.card', h('h3', 'Meridian section y = 0: shape and change of curvature'), sChart.wrap, secInfo)),
        h('div.grid.two', { style: { marginTop: '16px' } },
          h('div.card', h('h3', 'The cure cycle at the crown'), tChart.wrap,
            h('div.small.muted', 'Temperature of the autoclave (white), of the middle of the inner skin, of the core and of the outer skin at the element nearest to the crown (solid, left axis); degree of cure of the resin in the inner and outer skin (dashed, right axis). The mould and the foam slow the heating of the inner skin; the exotherm of the reaction shows as the bump above the 180 °C hold.')),
          h('div.card', h('h3', 'Results of the three cases'), table)),
        h('div.grid.two', { style: { marginTop: '16px' } },
          h('div.card', h('h3', 'The model'), modelText()),
          h('div.card', h('h3', 'What the analysis gives, and its limits'), limitsText())),
        input);

      function modelText() {
        const rows = [['layer', 'thickness', 'material', 'role']];
        const seen = new Set();
        G.layers.forEach((l) => {
          const k = l.group + (l.group === 'core' ? '' : l.name);
          if (seen.has(k)) return; seen.add(k);
          const t = l.group === 'core' ? G.layers.filter((q) => q.group === 'core').reduce((s, q) => s + q.t, 0) : l.t;
          rows.push([l.name, (t * 1e3).toFixed(2) + ' mm',
            l.group === 'tool' ? (l.name === 'tool' ? 'steel or Invar 36' : 'SLAYER-M') : l.group === 'core' ? 'ROHACELL 71 WF-HT' : 'CURE-M (8552 + fibre)',
            l.group === 'tool' ? (l.name === 'tool' ? 'TOOL' : 'INTERFACE') : 'PART']);
        });
        const Rm = G.R, hgt = Rm * (1 - cosH);
        return h('div',
          h('p', { html: `Spherical cap of the mould: radius ${Rm.toFixed(4)} m, opening ${(2 * half * 180 / Math.PI).toFixed(0)}°, base diameter ${(2 * Rm * Math.sin(half)).toFixed(3)} m, height ${hgt.toFixed(4)} m. ${G.nelem} curved shells S9 on an O-grid, ${G.nnodes} nodes; through the thickness one Lagrange sub-element per layer (layer-wise, <code>LE</code> for u, v, w and T). ${C().log.dof ? C().log.dof + ' degrees of freedom.' : ''}` }),
          h('table.t', rows.map((r, i) => h('tr', r.map((c) => h(i ? 'td' : 'th', c))))),
          h('ul',
            h('li', { html: 'Skins: <code>CURE-M</code> with the 8552 resin of the library (kinetics, modulus, shrinkage of Hubert) and V<sub>f</sub> = 0.55; the fibre is <code>E-GLASS</code> (E 76 GPa, CTE 5.4·10⁻⁶ 1/K, 2580 kg/m³) or <code>AS4</code>. The same resin in both cases, so the comparison isolates the fibre. Stiffness, expansion, shrinkage, conductivity and heat capacity follow from the micromechanics at every point and step.' }),
            h('li', { html: 'Core: ROHACELL 71 WF-HT (Evonik datasheet, May 2026): 75 kg/m³, E 105 MPa, G 34 MPa, CTE 3.1·10⁻⁵ 1/K, the HT grade being the one rated for a 180 °C cure. ν = 1/3 (closed-cell foams, Gibson and Ashby); k = 0.03 W/(m K) and c<sub>p</sub> = 1300 J/(kg K) are typical PMI values, not in the datasheet.' }),
            h('li', { html: 'Cycle: Hexcel 8552, 2 °C/min to 110 °C, 60 min, 2 °C/min to 180 °C, 120 min, 3 °C/min to 20 °C, 60 min; steps of 1 min, convection h = 40 W/(m² K) on every face, <code>MECHANICS ADAPTIVE 0.05</code>, linear demoulding.' }),
            h('li', { html: 'Constraints: during the cure the mould on three points of its rim (0°: u = 0; 180°: v = w = 0; 90°: w = 0), after the demoulding the part on the same three points of its rim. Both are isostatic (3-2-1): they remove the rigid motions and add no force, so they do not change the stresses; the rigid motion they leave in the displacement is removed for the drawings.' })));
      }

      function limitsText() {
        return h('ul',
          h('li', { html: '<b>Computed</b>: temperature and degree of cure through the thickness in time, the build-up of the stresses from the gel point (CHILE resin), the release of the mould, the residual stresses in every ply and in the core, the shape of the part after the demoulding.' }),
          h('li', { html: 'The sandwich is symmetric and the skins quasi-isotropic: the dome keeps its shape well. The residual stresses come from the mismatch of expansion between the skins, the core (3.1·10⁻⁵ 1/K) and the mould, and from the shrinkage of the resin.' }),
          h('li', { html: 'What is not axisymmetric in the result is in the model: the O-grid mesh and the ±45° plies, whose angles are measured from the hoop direction at the centre of each element (constant in the element).' }),
          h('li', { html: '<b>Transverse stresses in the skins</b>: they come from the constitutive law of plies of 0.25 mm, one linear sub-element each, and are not converged on this mesh: τ transverse in the skins goes from about 10 to about 8 MPa from the 4 × 4 to the 6 × 6 O-grid (glass on steel), and it is not continuous at the skin-core interface as equilibrium requires; σ normal in the skins is not converged either (it even changes sign at some points). Read them as an indication. The in-plane stresses of the plies change by 5–10 % and those of the core by about 10 % between the two meshes: this mesh is a demonstrator, not a converged analysis.' }),
          h('li', { html: 'Simplifications: the mould is a 10 mm shell, not a massive block; unidirectional plies at 0/±45/90° (no draping of a fabric); foam properties independent of the temperature; no Tg, elastic (CHILE) resin; coarse mesh (a demonstrator, not a converged design analysis).' }));
      }

      // ------------------------------------------------------ fields
      const colourOf = (lay) => {
        const g = grp[lay];
        if (g === 0) return lay === 0 ? [150, 156, 168] : [112, 118, 132];
        if (g === 2) return [236, 196, 92];
        return FIBRE[C().fibre].col;
      };
      function val(L, f, n) {
        const c = C();
        if (st.field === 'u') return Math.hypot(...c.u[L][f][n]);
        if (st.field === 'w') { const N = G.nodes[n], u = c.u[L][f][n]; return u[0] * N[0] + u[1] * N[1] + u[2] * N[2]; }
        return c.s[L][f][n][st.field];
      }
      let range = null, um = 1;
      function computeRange() {
        if (st.field === 'mat') { range = null; return; }
        let lo = Infinity, hi = -Infinity;
        for (let L = 0; L < nlay; L++) {
          if (grp[L] === 0) continue;
          for (let f = 0; f < 2; f++) for (let n = 0; n < G.nodes.length; n++) { const v = val(L, f, n); if (v < lo) lo = v; if (v > hi) hi = v; }
        }
        range = { lo, hi, div: st.field !== 'u' && lo < 0 && hi > 0 };
      }
      function colourVal(L, v) {
        if (grp[L] === 0 || !range) return colourOf(L);
        if (range.div) { const m = Math.max(-range.lo, range.hi) || 1; return SC.diverging(v / m); }
        return SC.sequential(range.hi > range.lo ? (v - range.lo) / (range.hi - range.lo) : 0.5);
      }
      const umax = () => {
        const c = C(); let m = 0;
        for (let L = 0; L < nlay; L++) if (grp[L]) c.u[L][1].forEach((u) => { m = Math.max(m, Math.hypot(...u)); });
        return m || 1;
      };

      // ------------------------------------------------------ 3D drawing
      // a point of face f of layer L of element k at (xi, eta): the S9 interpolation
      // of the nodal positions (on the sphere) and of the displacements
      function at(k, L, f, xi, eta, withVal) {
        const e = G.elems[k], N = N9(xi, eta), c = C();
        const z = zb[L + f] * st.thick, off = st.explode * 0.05 * [-2.2, -1, 0, 1][grp[L]];
        const a = st.amp * 0.04 * G.R / um;
        const p = [0, 0, 0], nrm = [0, 0, 0];
        let v = 0;
        e.forEach((n, i) => {
          const X = G.nodes[n], u = c.u[L][f][n];
          for (let q = 0; q < 3; q++) { p[q] += N[i] * (X[q] * (G.R + z) + a * u[q]); nrm[q] += N[i] * X[q]; }
          if (withVal && range) v += N[i] * val(L, f, n);
        });
        const nl = Math.hypot(...nrm);
        for (let q = 0; q < 3; q++) p[q] += off * nrm[q] / nl;
        return withVal ? [p, v] : p;
      }
      const grid = [];
      for (let i = 0; i <= DIV; i++) grid.push(-1 + 2 * i / DIV);
      view.build = (v) => {
        for (let L = 0; L < nlay; L++) {
          if (grp[L] === 0 && !st.tool) continue;
          const first = L === 0 || grp[L - 1] !== grp[L], last = L === nlay - 1 || grp[L + 1] !== grp[L];
          G.elems.forEach((e, k) => {
            if (hidden(k)) return;
            for (const f of [first ? 0 : -1, last ? 1 : -1]) {
              if (f < 0) continue;
              for (let i = 0; i < DIV; i++) for (let j = 0; j < DIV; j++) {
                const xc = 0.5 * (grid[i] + grid[i + 1]), yc = 0.5 * (grid[j] + grid[j + 1]);
                const col = range && grp[L] ? colourVal(L, at(k, L, f, xc, yc, true)[1]) : colourOf(L);
                v.poly([at(k, L, f, grid[i], grid[j]), at(k, L, f, grid[i + 1], grid[j]), at(k, L, f, grid[i + 1], grid[j + 1]), at(k, L, f, grid[i], grid[j + 1])], col);
              }
              if (st.edges && f === 1) EDGE_NAT.forEach((fn) => {
                const pts = grid.map((t) => at(k, L, 1, ...fn(t)));
                v.polyline(pts, 'rgba(10,14,24,0.55)', { lw: 0.8 });
              });
            }
          });
          // side faces at the rim and at the cut, every layer
          edgeMap.forEach((list) => {
            const vis = list.filter(([k]) => !hidden(k));
            if (vis.length !== 1) return;
            const [k, s] = vis[0];
            for (let i = 0; i < DIV; i++) {
              const t0 = grid[i], t1 = grid[i + 1], fn = EDGE_NAT[s];
              const col = range && grp[L] ? colourVal(L, at(k, L, 1, ...fn(0.5 * (t0 + t1)), true)[1]) : colourOf(L);
              v.poly([at(k, L, 0, ...fn(t0)), at(k, L, 0, ...fn(t1)), at(k, L, 1, ...fn(t1)), at(k, L, 1, ...fn(t0))], col);
            }
          });
        }
        // directions at the profile point (outer surface) and the meridian section
        const P = G.nodes[profNode], Lo = nlay - 1;
        const r0 = G.R + zb[nlay] * st.thick + st.explode * 0.05;
        const p0 = P.map((q) => q * r0), [e1, e2, en] = axesAt(P), al = 0.07;
        v.arrow(p0, p0.map((q, i) => q + al * e1[i]), '#34d399', { lw: 2.2, head: 0.018 });
        v.arrow(p0, p0.map((q, i) => q + al * e2[i]), '#60a5fa', { lw: 2.2, head: 0.018 });
        v.arrow(p0, p0.map((q, i) => q + al * en[i]), '#f472b6', { lw: 2.2, head: 0.018 });
        v.text(p0.map((q, i) => q + 1.25 * al * e1[i]), 'hoop', '#34d399');
        v.text(p0.map((q, i) => q + 1.25 * al * e2[i]), 'meridian', '#60a5fa');
        v.text(p0.map((q, i) => q + 1.25 * al * en[i]), 'normal', '#f472b6');
        v.point(p0, 4, '#e8ecf4');
        const sec = secNodes.map((n) => G.nodes[n].map((q) => q * (r0 + 0.004)));
        v.polyline(sec, 'rgba(232,236,244,0.8)', { lw: 1.2, dash: [5, 4] });
        void Lo;
      };
      view.fit([[-0.27, -0.27, 0.24], [0.27, 0.27, 0.38]], 0.62);
      view.view(-0.75, 0.55);

      // ------------------------------------------------------ profile through the thickness
      function drawProfile(ctx, W, H) {
        ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
        const c = C(), n = profNode;
        const part = G.layers.map((l, k) => k).filter((k) => grp[k] > 0);
        const comps = st.prof === 'plane' ? [[0, '#34d399', 'σ hoop'], [1, '#60a5fa', 'σ meridian']] : [[2, '#f472b6', 'σ normal'], [5, '#facc15', 'τ transverse √(τmn²+τhn²)']];
        let lo = 0, hi = 0;
        part.forEach((L) => [0, 1].forEach((f) => comps.forEach(([q]) => { const s = c.s[L][f][n][q] / 1e6; lo = Math.min(lo, s); hi = Math.max(hi, s); })));
        const m = 0.08 * (hi - lo || 1); lo -= m; hi += m;
        const pad = { l: 118, r: 16, t: 14, b: 34 };
        // every layer the same height on the drawing (the skins are 1 mm, the core 10 mm)
        const nh = part.length, rowH = (H - pad.t - pad.b) / nh;
        const Y = (k, f) => H - pad.b - (k + f) * rowH;
        const X = (s) => pad.l + (s - lo) / (hi - lo) * (W - pad.l - pad.r);
        ctx.font = '11px Inter, Segoe UI, sans-serif';
        part.forEach((L, k) => {
          ctx.fillStyle = grp[L] === 2 ? 'rgba(236,196,92,0.10)' : 'rgba(214,226,205,0.06)';
          ctx.fillRect(pad.l, Y(k, 1), W - pad.l - pad.r, rowH);
          ctx.strokeStyle = GRID; ctx.beginPath(); ctx.moveTo(pad.l, Y(k, 0)); ctx.lineTo(W - pad.r, Y(k, 0)); ctx.stroke();
          ctx.fillStyle = TXT; ctx.textAlign = 'right';
          ctx.fillText(G.layers[L].name, pad.l - 6, Y(k, 0.5) + 4);
        });
        ctx.strokeStyle = 'rgba(232,236,244,0.4)'; ctx.beginPath(); ctx.moveTo(X(0), pad.t); ctx.lineTo(X(0), H - pad.b); ctx.stroke();
        comps.forEach(([q, col]) => {
          ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.beginPath();
          part.forEach((L, k) => [0, 1].forEach((f, i) => {
            const x = X(c.s[L][f][n][q] / 1e6), y = Y(k, f);
            if (k === 0 && i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }));
          ctx.stroke();
        });
        ctx.fillStyle = TXT; ctx.textAlign = 'center';
        for (let i = 0; i <= 4; i++) { const s = lo + (hi - lo) * i / 4; ctx.fillText(SC.fmt(s, 1), X(s), H - pad.b + 14); }
        ctx.fillText('stress [MPa]', (pad.l + W - pad.r) / 2, H - 4);
        legendRow(ctx, comps.map(([, col, t]) => [col, t]), W - 130, 24);
        const N = G.nodes[n];
        document.getElementById('radome-prof-note').innerHTML = `Node at ${(theta(n) * 180 / Math.PI).toFixed(1)}° from the crown on the section y = 0 (the rim is at ${(half * 180 / Math.PI).toFixed(0)}°), r = ${(G.R * Math.hypot(N[0], N[1])).toFixed(3)} m from the axis. Values at the bottom and at the top of every layer, from the inner skin (bottom) to the outer skin (top); every layer drawn with the same height. The stresses jump at the interfaces between plies of different orientation and between skin and core.`;
      }

      // ------------------------------------------------------ meridian section
      function section() {
        const c = C(), L = coreMid;
        const r0 = G.R + zb[L];
        const pts = secNodes.map((n) => {
          const N = G.nodes[n], u = c.u[L][0][n];
          return { s: Math.sign(N[0]) * theta(n) * r0, x: N[0] * r0, z: N[2] * r0, ux: u[0], uz: u[2], w: u[0] * N[0] + u[2] * N[2] };
        });
        // circle through the deformed section, least squares (Kasa): x² + z² + D x + E z + F = 0
        const fit = (P) => {
          const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
          P.forEach(([x, z]) => {
            const r = [x, z, 1], rhs = -(x * x + z * z);
            for (let i = 0; i < 3; i++) { b[i] += r[i] * rhs; for (let j = 0; j < 3; j++) A[i][j] += r[i] * r[j]; }
          });
          const s = solve3(A, b);
          const xc = -s[0] / 2, zc = -s[1] / 2;
          return { xc, zc, R: Math.sqrt(xc * xc + zc * zc - s[2]) };
        };
        const c0 = fit(pts.map((p) => [p.x, p.z]));
        const c1 = fit(pts.map((p) => [p.x + p.ux, p.z + p.uz]));
        return { pts, r0, R0: c0.R, R1: c1.R, dk: 1 / c1.R - 1 / c0.R };
      }
      function solve3(A, b) {
        const M = A.map((r, i) => [...r, b[i]]);
        for (let c = 0; c < 3; c++) {
          let p = c; for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
          [M[c], M[p]] = [M[p], M[c]];
          for (let r = 0; r < 3; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k < 4; k++) M[r][k] -= f * M[c][k]; }
        }
        return M.map((r, i) => r[3] / r[i]);
      }
      function drawSection(ctx, W, H) {
        ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
        const S = section(), P = S.pts;
        const wm = Math.max(...P.map((p) => Math.hypot(p.ux, p.uz))) || 1;
        const a = 0.06 * S.r0 / wm * st.amp;
        const xs = P.map((p) => p.x), zs = P.map((p) => p.z);
        const xr = [Math.min(...xs) * 1.08, Math.max(...xs) * 1.08], zr = [Math.min(...zs) - 0.03, Math.max(...zs) + 0.03];
        const sc = Math.min((W - 40) / (xr[1] - xr[0]), (H - 40) / (zr[1] - zr[0]));
        const X = (x) => W / 2 + x * sc, Z = (z) => H - 24 - (z - zr[0]) * sc;
        ctx.strokeStyle = 'rgba(232,236,244,0.45)'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
        ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Z(p.z)) : ctx.moveTo(X(p.x), Z(p.z)))); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.4;
        ctx.beginPath(); P.forEach((p, i) => { const x = X(p.x + a * p.ux), z = Z(p.z + a * p.uz); if (i) ctx.lineTo(x, z); else ctx.moveTo(x, z); }); ctx.stroke();
        ctx.fillStyle = '#facc15'; P.forEach((p) => { ctx.beginPath(); ctx.arc(X(p.x + a * p.ux), Z(p.z + a * p.uz), 2.5, 0, 2 * Math.PI); ctx.fill(); });
        ctx.fillStyle = TXT; ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(`middle of the core, undeformed (dashed) and after the demoulding (× ${SC.fmt(a, 0)})`, 10, 16);
        secInfo.replaceChildren(h('div.row', { style: { gap: '10px', flexWrap: 'wrap', marginTop: '8px' } },
          SC.stat(S.R0.toFixed(4) + ' m', 'radius of the section, mould'),
          SC.stat(S.R1.toFixed(5) + ' m', 'after the demoulding'),
          SC.stat(SC.fmt(S.dk, 3) + ' 1/m', 'change of curvature Δκ'),
          SC.stat(SC.fmt(100 * S.dk * S.R0, 3) + ' %', 'Δκ / κ')),
          h('div.small.muted', { style: { marginTop: '6px' }, html: 'The middle surface of the core on the plane y = 0 (nodes of the S9 along the section). Radius of the circle fitted by least squares to the section before and after the demoulding: Δκ = 1/R<sub>after</sub> − 1/R<sub>mould</sub>, positive when the section closes (more curved).' }));
      }

      // ------------------------------------------------------ statistics
      function rimStats(c) {
        const L = G.layers.findIndex((l) => l.group === 'inner');
        const ph = rimNodes.map((n) => Math.atan2(G.nodes[n][1], G.nodes[n][0]));
        const ur = rimNodes.map((n, i) => c.u[L][0][n][0] * Math.cos(ph[i]) + c.u[L][0][n][1] * Math.sin(ph[i]));
        const m = ur.length, a0 = ur.reduce((s, x) => s + x, 0) / m;
        const a1 = 2 * ur.reduce((s, x, i) => s + x * Math.cos(ph[i]), 0) / m;
        const b1 = 2 * ur.reduce((s, x, i) => s + x * Math.sin(ph[i]), 0) / m;
        const rest = ur.map((x, i) => x - a0 - a1 * Math.cos(ph[i]) - b1 * Math.sin(ph[i]));
        const uzRim = rimNodes.reduce((s, n) => s + c.u[L][0][n][2], 0) / m;
        const crown = pole >= 0 ? c.u[nlay - 1][1][pole][2] - uzRim : null;
        return { dD: 2 * a0, round: Math.max(...rest) - Math.min(...rest), crown };
      }
      function peak(c, groups, comp) {
        let m = 0;
        G.layers.forEach((l, L) => {
          if (!groups.includes(l.group)) return;
          for (let f = 0; f < 2; f++) c.s[L][f].forEach((s) => { if (Math.abs(s[comp]) > Math.abs(m)) m = s[comp]; });
        });
        return m;
      }
      function fillTable() {
        const cur = st.c;
        const rows = [['', ...keys.map((k) => `${FIBRE[D.cases[k].fibre].t}, ${TOOL[D.cases[k].tool]}`)]];
        const S = keys.map((k) => rimStats(D.cases[k]));
        const K = keys.map((k) => { st.c = k; return section(); });
        st.c = cur;
        const mm = (x) => (x == null ? '-' : (x * 1e3).toFixed(3) + ' mm');
        const mp = (x) => (x / 1e6).toFixed(1) + ' MPa';
        rows.push(['final degree of cure', ...keys.map((k) => { const a = D.cases[k].log.alpha; return a ? `${a[0].toFixed(3)} – ${a[1].toFixed(3)}` : '-'; })]);
        rows.push(['change of the rim diameter', ...S.map((s) => mm(s.dD))]);
        rows.push(['out-of-roundness of the rim', ...S.map((s) => mm(s.round))]);
        rows.push(['crown height change', ...S.map((s) => mm(s.crown))]);
        rows.push(['change of curvature Δκ, section y = 0', ...K.map((s) => SC.fmt(s.dk, 3) + ' 1/m')]);
        rows.push(['peak hoop stress, skins', ...keys.map((k) => mp(peak(D.cases[k], ['inner', 'outer'], 0)))]);
        rows.push(['peak meridian stress, skins', ...keys.map((k) => mp(peak(D.cases[k], ['inner', 'outer'], 1)))]);
        rows.push(['peak normal stress, core', ...keys.map((k) => mp(peak(D.cases[k], ['core'], 2)))]);
        rows.push(['peak τ transverse √(τmn²+τhn²), core', ...keys.map((k) => mp(peak(D.cases[k], ['core'], 5)))]);
        rows.push(['mechanical / heat steps', ...keys.map((k) => { const s = D.cases[k].log.steps; return s ? `${s[0]} / ${s[1]}` : '-'; })]);
        rows.push(['run time', ...keys.map((k) => (D.cases[k].log.wall ? Math.round(D.cases[k].log.wall) + ' s' : '-'))]);
        table.replaceChildren(h('table.t', rows.map((r, i) => h('tr', r.map((c, j) => h(i === 0 || j === 0 ? 'th' : 'td', c))))),
          h('div.small.muted', { style: { marginTop: '6px' }, html: 'Rim: the bottom of the inner skin at the edge of the cap; the mean radial displacement gives the diameter change, what is left after removing the rigid motion in the plane (first harmonic) the out-of-roundness. Crown: vertical displacement of the outer surface at the pole relative to the mean of the rim. Stresses in the axes of the dome, at the faces of the plies, after the demoulding.' }));
      }

      // ------------------------------------------------------ charts
      const BG = '#070b16', GRID = 'rgba(99,140,255,0.15)', TXT = '#8b9cc0';
      const series = (group) => C().hist.pts.find((p) => p.tag[0] === group && p.tag[1] === 'crown');
      function axes(ctx, W, Hh, xr, yr, ylab, pad) {
        ctx.fillStyle = BG; ctx.fillRect(0, 0, W, Hh);
        ctx.strokeStyle = GRID; ctx.strokeRect(pad.l, pad.t, W - pad.l - pad.r, Hh - pad.t - pad.b);
        const X = (t) => pad.l + (t - xr[0]) / (xr[1] - xr[0]) * (W - pad.l - pad.r);
        const Y = (v) => Hh - pad.b - (v - yr[0]) / (yr[1] - yr[0]) * (Hh - pad.t - pad.b);
        ctx.fillStyle = TXT; ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'center';
        for (let q = 0; q <= 6; q++) { const t = xr[0] + (xr[1] - xr[0]) * q / 6; ctx.fillText(SC.fmt(t, 2), X(t), Hh - pad.b + 14); }
        ctx.textAlign = 'right';
        for (let q = 0; q <= 4; q++) { const v = yr[0] + (yr[1] - yr[0]) * q / 4; ctx.fillText(SC.fmt(v, 2), pad.l - 4, Y(v) + 4); }
        ctx.save(); ctx.translate(12, (pad.t + Hh - pad.b) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText(ylab, 0, 0); ctx.restore();
        return { X, Y };
      }
      function line(ctx, X, Y, t, y, col, w = 2) {
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
        y.forEach((v, i) => (i ? ctx.lineTo(X(t[i]), Y(v)) : ctx.moveTo(X(t[i]), Y(v)))); ctx.stroke();
      }
      function legendRow(ctx, items, x, y) {
        ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'left';
        items.forEach(([c, t], i) => { ctx.fillStyle = c; ctx.fillRect(x, y + i * 15 - 8, 12, 3); ctx.fillStyle = TXT; ctx.fillText(t, x + 16, y + i * 15 - 4); });
      }
      // temperature (left axis, solid) and degree of cure (right axis,
      // dashed) at the crown on one chart
      function drawT(ctx, W, Hh) {
        const Hs = C().hist, t = Hs.t;
        const s = ['inner', 'core', 'outer'].map(series);
        const all = Hs.Ta.concat(...s.map((p) => p.T));
        const pad = { l: 52, r: 48, t: 10, b: 30 };
        const { X, Y } = axes(ctx, W, Hh, [0, t[t.length - 1]], [0, Math.ceil(Math.max(...all) / 20) * 20], 'temperature [°C]', pad);
        const YA = (a) => Hh - pad.b - a * (Hh - pad.t - pad.b);
        ctx.fillStyle = TXT; ctx.textAlign = 'left';
        for (let q = 0; q <= 4; q++) ctx.fillText(SC.fmt(q / 4, 2), W - pad.r + 4, YA(q / 4) + 4);
        ctx.save(); ctx.translate(W - 8, (pad.t + Hh - pad.b) / 2); ctx.rotate(Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText('degree of cure (dashed)', 0, 0); ctx.restore();
        line(ctx, X, Y, t, Hs.Ta, 'rgba(232,236,244,0.8)', 1.5);
        const cols = ['#60a5fa', '#facc15', '#f87171'];
        s.forEach((p, i) => line(ctx, X, Y, t, p.T, cols[i]));
        ctx.setLineDash([6, 4]);
        line(ctx, X, YA, t, series('inner').a, cols[0]);
        line(ctx, X, YA, t, series('outer').a, cols[2]);
        ctx.setLineDash([]);
        ctx.fillStyle = TXT; ctx.textAlign = 'center'; ctx.fillText('time [min]', (pad.l + W - pad.r) / 2, Hh - 2);
        legendRow(ctx, [['rgba(232,236,244,0.8)', 'autoclave'], [cols[0], 'inner skin'], [cols[1], 'core'], [cols[2], 'outer skin']], pad.l + 12, 24);
        if (hoverX == null || hoverX < pad.l || hoverX > W - pad.r) return;
        // nearest stored time to the cursor
        const tt = t[0] + (hoverX - pad.l) / (W - pad.l - pad.r) * (t[t.length - 1] - t[0]);
        let i = 0;
        t.forEach((v, k) => { if (Math.abs(v - tt) < Math.abs(t[i] - tt)) i = k; });
        const x = X(t[i]);
        ctx.strokeStyle = 'rgba(232,236,244,0.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, Hh - pad.b); ctx.stroke();
        const dots = [[Y(Hs.Ta[i]), 'rgba(232,236,244,0.9)']].concat(s.map((p, k) => [Y(p.T[i]), cols[k]]),
          [[YA(series('inner').a[i]), cols[0]], [YA(series('outer').a[i]), cols[2]]]);
        dots.forEach(([y, c]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 2 * Math.PI); ctx.fill(); });
        const rows = [['', `t = ${t[i].toFixed(0)} min`],
          ['rgba(232,236,244,0.9)', `autoclave ${Hs.Ta[i].toFixed(1)} °C`],
          [cols[0], `inner skin ${s[0].T[i].toFixed(1)} °C, α ${series('inner').a[i].toFixed(3)}`],
          [cols[1], `core ${s[1].T[i].toFixed(1)} °C`],
          [cols[2], `outer skin ${s[2].T[i].toFixed(1)} °C, α ${series('outer').a[i].toFixed(3)}`]];
        ctx.font = '12px Inter, Segoe UI, sans-serif';
        const bw = 12 + Math.max(...rows.map((r) => ctx.measureText(r[1]).width)) + 18, bh = rows.length * 17 + 10;
        const bx = x + 12 + bw > W - pad.r ? x - 12 - bw : x + 12, by = pad.t + 8;
        ctx.fillStyle = 'rgba(7,11,22,0.92)'; ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = 'rgba(99,140,255,0.5)'; ctx.strokeRect(bx, by, bw, bh);
        rows.forEach(([c, txt], k) => {
          const y = by + 18 + k * 17;
          if (c) { ctx.fillStyle = c; ctx.fillRect(bx + 8, y - 8, 10, 3); }
          ctx.fillStyle = '#e8ecf4'; ctx.textAlign = 'left'; ctx.fillText(txt, bx + (c ? 24 : 8), y);
        });
      }

      function setLegend() {
        if (st.field === 'mat') {
          legend.replaceChildren(SC.legendSwatches([
            { color: SC.rgb(colourOf(0)), text: 'mould (TOOL), removed at the demoulding' },
            { color: SC.rgb(colourOf(1)), text: 'shear layer (INTERFACE)' },
            { color: SC.rgb(FIBRE[C().fibre].col), text: `skins: ${FIBRE[C().fibre].t}, [0/45/−45/90] and its mirror` },
            { color: SC.rgb([236, 196, 92]), text: 'core: ROHACELL 71 WF-HT, 10 mm' }]));
          return;
        }
        const name = FIELDS.find((f) => f.v === st.field).t;
        const disp = st.field === 'u' || st.field === 'w';
        const sc = disp ? 1e3 : 1e-6, unit = disp ? 'mm' : 'MPa';
        if (range.div) {
          const m = Math.max(-range.lo, range.hi) * sc;
          legend.replaceChildren(SC.legendDiverging(`${name} [${unit}], skins and core`, SC.fmt(-m, 3), SC.fmt(m, 3)));
        } else {
          const bar = h('div.bar'), stops = [];
          for (let i = 0; i <= 10; i++) stops.push(SC.rgb(SC.sequential(i / 10)) + ` ${i * 10}%`);
          bar.style.background = `linear-gradient(90deg, ${stops.join(',')})`;
          legend.replaceChildren(h('div.legend', h('div', `${name} [${unit}], skins and core`), bar,
            h('div.ends', h('span', SC.fmt(range.lo * sc, 3)), h('span', SC.fmt(range.hi * sc, 3)))));
        }
      }

      function update() {
        um = umax();
        computeRange();
        setLegend();
        const c = C(), s = rimStats(c);
        stats.replaceChildren(
          SC.stat(c.log.alpha ? c.log.alpha[1].toFixed(3) : '-', 'final degree of cure'),
          SC.stat((s.dD * 1e3).toFixed(3) + ' mm', 'rim diameter change'),
          SC.stat((s.round * 1e3).toFixed(3) + ' mm', 'out-of-roundness'),
          SC.stat(SC.fmt(um * 1e3, 3) + ' mm', 'max |u| of the part, crown fixed'));
        tChart.redraw(); pChart.redraw(); sChart.redraw();
        const inp = c.input;
        input.set([
          { name: 'MATERIAL.dat', text: inp['MATERIAL.dat'], hl: /CURE-M|ROLE|ORT-M 4|SLAYER/, note: 'CURE-M: the skins from the resin and fibre libraries (the fibre is the only difference between the glass and carbon cases). ORT-M 4: the foam core. ROLE: the mould (TOOL) leaves at the demoulding with the shear layer; skins and core (PART) stay.' },
          { name: 'CURE.dat', text: inp['CURE.dat'], hl: /RAMP|HOLD|MECHANICS|DEMOULD/, note: 'The autoclave cycle of 802; in BC.dat the convection Q-CONV has the autoclave as ambient (multiplier 1).' },
          { name: 'EXP_CONN_01.dat', text: inp['EXP_CONN_01.dat'], hl: /./, note: 'The thickness of the shell: one Lagrange sub-element per layer (B3 mould, B2 shear layer and plies, two B3 for the core); the second number is the lamination of the layer.' },
          { name: 'LAMINATION.dat', text: inp['LAMINATION.dat'], note: 'LAM2 id material angle_y angle: the angles are measured from the versor of every element, here the hoop direction at its centre.' },
          { name: 'BC.dat', text: inp['BC.dat'], hl: /D-POINT|Q-CONV/, note: 'Three points of the rim of the mould during the cure (3-2-1, isostatic); heat exchange with the autoclave on every face.' },
          { name: 'BC_DEMOLD.dat', text: inp['BC_DEMOLD.dat'], note: 'After the demoulding: 3-2-1 on the rim of the part (bottom of the inner skin).' },
          { name: 'ANALYSIS.dat', text: inp['ANALYSIS.dat'], hl: [1] },
          { name: 'KINEMATICS.dat', text: inp['KINEMATICS.dat'], note: 'u, v, w and the temperature (which also carries the degree of cure) with the Lagrange expansion.' },
        ]);
        view.request();
      }
      fillTable();
      update();
      return () => view.stopAnimation();
    },
  });
})(window.SC);
