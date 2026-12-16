/* MUL2 capability showcase - the structural elements of the program.

   Every element is drawn on its reference domain with the node numbers of
   MUL2; clicking a node shows its shape function N_i (height and colour
   of the surface for 1D/2D elements, colour of the faces for solids).
   Gauss points of the full and of the reduced rule (REDI) and the MITC
   tying points can be overlaid. */
'use strict';

(function (SC) {
  const h = SC.h, F = SC.fem;

  const INFO = {
    B2: { dim: 1, n: 2, order: 'along the axis, 1 … N, equally spaced', note: 'Use only with MITC and 10 or more elements per beam.' },
    B3: { dim: 1, n: 3, order: 'along the axis, 1 … N, equally spaced', note: 'Quadratic: 4 to 5 elements per beam give a sound global response.' },
    B4: { dim: 1, n: 4, order: 'along the axis, 1 … N, equally spaced', note: 'Cubic: the best choice for concentrated or high loads.' },
    Q4: { dim: 2, n: 2, order: 'counter-clockwise from the corner (−1,−1): 1 2 3 4', note: 'Bilinear: MITC4 ties the transverse shears; REDI leaves hourglass modes.' },
    Q9: { dim: 2, n: 3, order: 'corners and mid-sides alternate counter-clockwise from (−1,−1); 9 = centre', note: 'The workhorse of plates and shells: use MITC and at least 4 × 4 elements per panel; keep the mid-side nodes at the midpoints.' },
    Q16: { dim: 2, n: 4, order: '12 boundary nodes counter-clockwise from (−1,−1) (corners 1, 4, 7, 10), then interior 13–16', note: 'Cubic: MITC16 ties membrane and shear strains.' },
    T3: { dim: 2, tri: true, order: 'corners 1 2 3', note: 'Linear triangle: MITC3 ties the transverse shears at the mid-points of the edges.' },
    T6: { dim: 2, tri: true, order: 'corners 1 2 3; 4 = mid 1–2, 5 = mid 2–3, 6 = mid 3–1', note: 'MITC6: tangential shear at two Gauss points per edge; no reduced rule (REDI/SELI leave it fully integrated).' },
    H8: { dim: 3, n: 2, order: 'bottom face 1–4 counter-clockwise, top face 5–8 above them', note: 'Trilinear solid: shear locking in bending, use SELI; REDI leaves hourglass modes.' },
    H27: { dim: 3, n: 3, order: 'corners 1–8 as H8, then edges 9–20, faces 21–26, centre 27', note: 'Triquadratic: no kinematic assumption, the reference for every CUF model.' },
  };

  SC.sections.push({
    id: 'elements',
    title: 'Finite elements',
    sub: '1D, 2D and 3D: nodes, N_i, Gauss and tying points',
    kicker: 'Structural elements',
    lead: 'The structural elements of MUL2 on their reference domain, with the node numbering of the input files. Click a node to see its shape function N_i; overlay the Gauss points of the full and reduced rules and the MITC tying points. Curved beams (CB2–CB4) and shells (S4, S9, S16) use the same numbering on a curved geometry.',
    mount(root) {
      const st = { el: 'Q9', node: 0, gauss: true, redi: false, tying: true, family: 0 };
      const view = new SC.View3D('h3d');
      view.yaw = -0.7; view.pitch = 0.62;
      const legendBox = h('div');
      view.wrap.append(legendBox, h('div.hint', 'Click a node · drag to rotate'));
      const groups = [['1D', ['B2', 'B3', 'B4']], ['2D', ['Q4', 'Q9', 'Q16', 'T3', 'T6']], ['3D', ['H8', 'H27']]];
      const segs = groups.map(([g, list]) => SC.control(g === '1D' ? 'Beams (1D)' : g === '2D' ? 'Plates, shells, sections (2D)' : 'Solids (3D)',
        SC.seg(list.map((v) => ({ v, t: v })), st.el, (v) => { st.el = v; st.node = 0; st.family = 0; rebuild(); })));
      const famBox = h('div');
      const info = h('div');
      const controls = h('div.card', h('h3', 'Element'), ...segs,
        h('h3', { style: { marginTop: '14px' } }, 'Overlays'),
        SC.checkbox('Gauss points, full rule', st.gauss, (v) => { st.gauss = v; view.request(); }),
        SC.checkbox('Gauss points, reduced rule (REDI)', st.redi, (v) => { st.redi = v; view.request(); }),
        SC.checkbox('MITC tying points', st.tying, (v) => { st.tying = v; rebuild(); }),
        famBox);
      const input = SC.inputCard('How it is written in the input',
        'One element of the selected type, with its nodes placed on the reference domain (coordinates ×1). The order of the node ids in CONNECTIVITY.dat is the order drawn in 3D.');
      root.append(h('div.grid.stage', view.wrap, controls), h('div.card', { style: { marginTop: '16px' } }, info), input);

      function updateInput() {
        const e = st.el, I = INFO[e];
        const nodes = nodesRef();
        // the element in global coordinates: beam along Y, plate in XY, solid as is
        const glob = nodes.map((p) => (I.dim === 1 ? [0, p[0] + 1, 0] : I.dim === 2 ? [p[0] + 1, p[1] + 1, 0] : [p[0] + 1, p[1] + 1, p[2] + 1]));
        const tok = I.dim === 3 ? 'LE' : 'TE 2';
        const nt = [String(nodes.length), ''].concat(glob.map((p, k) => `${k + 1}  ${p.map(SC.num).join('  ')}  ${tok}`));
        const conn = ['1', '', `${e} 1   ${nodes.map((_, k) => k + 1).join(' ')}   1  1`];
        const shearLine = I.dim + 2;
        const an = ['101', '', '1 modes', '', 'MITC     beam', 'MITC     plate', 'NONE     solid'];
        input.set([
          { name: 'CONNECTIVITY.dat', text: conn.join('\n'), hl: [3], note: `<code>${e} id node_1 … node_${nodes.length} versor section</code>; the node ids follow the order of the figure: ${I.order}.` },
          { name: 'NODES.dat', text: nt.join('\n'), hl: [st.node + 3], note: `Highlighted: node ${st.node + 1}, the one whose N<sub>i</sub> is drawn. ${I.dim === 3 ? 'Solid nodes use the trivial expansion (EXP_CONN: <code>S1 1 1 1</code>).' : 'The token after the coordinates is the expansion of the node (pages 3 and 4).'}` },
          { name: 'ANALYSIS.dat', text: an.join('\n'), hl: [shearLine + 2], note: 'Records 3, 4, 5: the treatment of the shear locking of beams, plates and solids (NONE, REDI, SELI, MITC; Level 1, Locking of thin structures).' },
        ]);
      }

      function nodesRef() {
        const e = st.el, I = INFO[e];
        if (I.dim === 1) return F.lineNodes(I.n).map((x) => [x, 0, 0]);
        if (I.tri) return F.triNodes(e).map(([a, b]) => [2 * a - 1, 2 * b - 1, 0]);
        if (I.dim === 2) return F.quadNodes(e).map(([a, b]) => [a, b, 0]);
        return F.hexNodes(e);
      }
      function shape(r, s, t) {
        const e = st.el, I = INFO[e];
        if (I.dim === 1) return F.line(I.n, r)[st.node];
        if (I.tri) return F.tri(e, (r + 1) / 2, (s + 1) / 2)[st.node];
        if (I.dim === 2) return F.quad(e, r, s)[st.node];
        return F.hex(e, r, s, t)[st.node];
      }
      function tyingFamilies() {
        if (st.el === 'T3' || st.el === 'T6') {
          const g = st.el === 'T3' ? [0.5] : [0.5 - Math.sqrt(3) / 6, 0.5 + Math.sqrt(3) / 6];
          const edges = [[[0, 0], [1, 0]], [[1, 0], [0, 1]], [[0, 1], [0, 0]]];
          const pts = [];
          edges.forEach(([a, b]) => g.forEach((t) => pts.push([2 * (a[0] + t * (b[0] - a[0])) - 1, 2 * (a[1] + t * (b[1] - a[1])) - 1])));
          return [{ rows: 'γxz, γyz (4, 5), tangential to the edges', pts,
            field: st.el === 'T3' ? 'lowest-order Nédélec field (MITC3)' : 'complete linear vector field (MITC6)' }];
        }
        return F.TYING[st.el] || [];
      }

      function rebuild() {
        const fams = st.tying ? tyingFamilies() : [];
        famBox.innerHTML = '';
        if (fams.length > 1) {
          famBox.appendChild(SC.control('Tied rows', SC.seg(fams.map((f, i) => ({ v: i, t: f.rows })), st.family,
            (v) => { st.family = v; updateInfo(); view.request(); })));
        }
        if (st.family >= fams.length) st.family = 0;
        const I = INFO[st.el];
        legendBox.innerHTML = '';
        legendBox.appendChild(SC.legendSwatches([
          { color: '#facc15', text: 'selected node', round: true }, { color: '#22d3ee', text: 'nodes', round: true },
          { color: '#e8ecf4', text: 'Gauss points (full)' }, { color: '#f87171', text: 'Gauss points (REDI)' },
          { color: '#34d399', text: 'MITC tying points' }]));
        const pts = nodesRef().map((p) => (I.dim === 3 ? p : [p[0], p[1], 0]));
        pts.push([0, 0, I.dim === 3 ? 1 : 1.1], [0, 0, -1]);
        view.fit(pts, 1.25);
        updateInfo();
        view.request();
      }

      view.build = (v) => {
        const e = st.el, I = INFO[e];
        const nodes = nodesRef();
        const Hs = 1.0;                               // height of N_i = 1
        if (I.dim === 1) {
          // all the shape functions, the selected one in yellow
          for (let k = 0; k < I.n; k++) {
            const pl = [];
            for (let q = 0; q <= 60; q++) { const x = -1 + q / 30; pl.push([x, 0, Hs * F.line(I.n, x)[k]]); }
            v.polyline(pl, k === st.node ? '#facc15' : 'rgba(139,156,192,0.45)', { lw: k === st.node ? 3 : 1.4 });
          }
          v.line([-1, 0, 0], [1, 0, 0], '#638cff', { lw: 4 });
          v.line([-1.2, 0, Hs], [1.2, 0, Hs], 'rgba(139,156,192,0.25)', { dash: [4, 4] });
          v.text([-1.3, 0, Hs], '1', '#8b9cc0');
        } else if (I.dim === 2) {
          const N = 26;
          const inside = (r, s) => !I.tri || (r + 1) / 2 + (s + 1) / 2 <= 1 + 1e-9;
          for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
            const r0 = -1 + 2 * i / N, r1 = r0 + 2 / N, s0 = -1 + 2 * j / N, s1 = s0 + 2 / N;
            let q = [[r0, s0], [r1, s0], [r1, s1], [r0, s1]];
            if (I.tri) {
              if (!inside(r0, s0)) continue;
              q = q.filter(([r, s]) => inside(r, s));
              if (q.length < 3) continue;
            }
            const P = q.map(([r, s]) => [r, s, Hs * shape(r, s)]);
            const val = P.reduce((a, p) => a + p[2], 0) / P.length;
            v.poly(P, SC.diverging(val), { alpha: 0.92 });
          }
          // the element outline on the plane z = 0
          const outline = I.tri ? [[-1, -1], [1, -1], [-1, 1]] : [[-1, -1], [1, -1], [1, 1], [-1, 1]];
          outline.forEach((p, k) => {
            const q = outline[(k + 1) % outline.length];
            v.line([p[0], p[1], 0], [q[0], q[1], 0], '#638cff', { lw: 2.2 });
          });
        } else {
          // solid: colour the six faces by N_i
          const N = 10;
          const faces = [
            (a, b) => [a, b, -1], (a, b) => [a, b, 1], (a, b) => [a, -1, b],
            (a, b) => [a, 1, b], (a, b) => [-1, a, b], (a, b) => [1, a, b]];
          faces.forEach((f) => {
            for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
              const a0 = -1 + 2 * i / N, a1 = a0 + 2 / N, b0 = -1 + 2 * j / N, b1 = b0 + 2 / N;
              const P = [f(a0, b0), f(a1, b0), f(a1, b1), f(a0, b1)];
              const val = P.reduce((s, p) => s + shape(p[0], p[1], p[2]), 0) / 4;
              v.poly(P, SC.diverging(val), { alpha: 0.38, shade: false });
            }
          });
          const C = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
          [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]
            .forEach(([a, b]) => v.line(C[a], C[b], '#638cff', { lw: 1.8 }));
        }
        // nodes with the MUL2 numbering
        nodes.forEach((p, k) => {
          const on = k === st.node;
          const z = I.dim === 3 ? p[2] : (I.dim === 1 ? 0 : 0);
          v.point([p[0], p[1], z], on ? 6 : 4.5, on ? '#facc15' : '#22d3ee',
            { id: 'n:' + k, stroke: '#0c1222', label: String(k + 1), labelColor: on ? '#facc15' : '#e8ecf4', bias: -0.1 });
          if (on && I.dim < 3) v.line([p[0], p[1], 0], [p[0], p[1], Hs], 'rgba(250,204,21,0.6)', { dash: [3, 3] });
        });
        // Gauss points
        const n = I.n;
        const rules = [];
        if (st.gauss && n) rules.push([n, '#e8ecf4', 2.6]);
        if (st.redi && n) rules.push([n - 1, '#f87171', 4]);
        rules.forEach(([m, col, r]) => {
          const g = F.gauss(m);
          if (I.dim === 1) g.forEach((x) => v.point([x, 0, 0], r, col, { cross: true, bias: -0.12 }));
          else if (I.dim === 2) g.forEach((x) => g.forEach((y) => v.point([x, y, 0], r, col, { cross: true, bias: -0.12 })));
          else g.forEach((x) => g.forEach((y) => g.forEach((z) => v.point([x, y, z], r, col, { cross: true, bias: -0.12 }))));
        });
        // tying points
        if (st.tying) {
          const fam = tyingFamilies()[st.family];
          if (fam) fam.pts.forEach((p) => v.point(I.dim === 1 ? [p[0], 0, 0] : [p[0], p[1], 0], 4.5, '#34d399',
            { square: true, stroke: '#0c1222', bias: -0.15 }));
        }
      };
      view.onPick = (id) => { if (id.startsWith('n:')) { st.node = +id.slice(2); updateInfo(); view.request(); } };

      function updateInfo() {
        const e = st.el, I = INFO[e];
        const nn = nodesRef().length;
        const fams = st.tying ? tyingFamilies() : [];
        const fam = fams[st.family];
        const full = I.n ? `${I.n}${I.dim > 1 ? (I.dim === 2 ? ' × ' + I.n : ' × ' + I.n + ' × ' + I.n) : ''}` : 'triangle rule';
        const red = I.n ? `${I.n - 1}${I.dim > 1 ? (I.dim === 2 ? ' × ' + (I.n - 1) : ' × ' + (I.n - 1) + ' × ' + (I.n - 1)) : ''}` : 'none';
        const p = nodesRef()[st.node];
        updateInput();
        info.innerHTML = '';
        info.append(
          h('div.grid.two',
            h('div',
              h('h3', `${e} · ${nn} nodes`),
              h('p', { html: `<b>Node order:</b> ${I.order}.` }),
              h('div.formula', { html: `N<sub>${st.node + 1}</sub> = 1 at node ${st.node + 1} (${['ξ', 'ξ, η', 'ξ, η, ζ'][I.dim - 1]} = ${p.slice(0, I.dim).map((x) => SC.fmt(x, 2)).join(', ')}${I.tri ? ' on the reference square' : ''}), 0 at the other nodes` }),
              h('div.note', I.note)),
            h('div',
              h('table.t',
                h('tr', h('th', 'Rule'), h('th', 'Points'), h('th', 'Used for')),
                h('tr', h('td', 'Full (NONE, MITC)'), h('td', full), h('td', 'stiffness and mass')),
                h('tr', h('td', 'Reduced (REDI)'), h('td', red), h('td', 'K and M: all the strains')),
                h('tr', h('td', 'Selective (SELI)'), h('td', red + ' / ' + full), h('td', 'reduced only for the transverse shear rows'))),
              fam ? h('div.note.ok', { html: `<b>MITC tying</b> — rows ${fam.rows}: assumed field ${fam.field}, interpolated from the ${fam.pts.length} green points. The tying points are Gauss points of the lower order, so the interpolation is the L² projection that removes the spurious constraints.` })
                : h('div.note', 'No MITC tying for this element (solids are never tied: use SELI for H8).'))));
      }

      rebuild();
    },
  });
})(window.SC);
