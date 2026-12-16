/* MUL2 capability showcase - appendix A2: the versor and the element frame.

   User Guide, "Reference systems in practice":
     beam:  y = axis (first -> last node), z = versor without its component
            along the axis, x = y x z;
     plate: z = normal from the corner nodes (Q4: 1, 2, 4), x = projection
            of the versor on the plane, y = z x x;
     shell (general element): the same at every point with the local
            normal (the director);
     solid: the element frame is the global frame, the versor is ignored.
   With zero lamination angles the fibres (L) run along the local y. */
'use strict';

(function (SC) {
  const h = SC.h;
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const add = (a, b, s = 1) => a.map((q, i) => q + s * b[i]);
  const len = (a) => Math.hypot(...a);
  const unit = (a) => { const n = len(a); return n > 1e-12 ? a.map((q) => q / n) : null; };
  const lab = (v) => { const n = ['X', 'Y', 'Z']; const k = v.findIndex((q) => Math.abs(Math.abs(q) - 1) < 1e-6); return k >= 0 && v.every((q, i) => i === k || Math.abs(q) < 1e-6) ? (v[k] > 0 ? '+' : '−') + n[k] : '(' + v.map((q) => SC.fmt(q, 2)).join(', ') + ')'; };
  const COL = { x: '#f87171', y: '#34d399', z: '#638cff', v: '#facc15' };

  // L-shaped (unsymmetric) section in the local (x, z) plane: its orientation shows
  const SECTION = [[-0.4, -0.6], [0.4, -0.6], [0.4, -0.4], [-0.2, -0.4], [-0.2, 0.6], [-0.4, 0.6]];
  const AXES = { '+X': [1, 0, 0], '+Y': [0, 1, 0], '+Z': [0, 0, 1], 'tilted': [0.6, 0.8, 0.0] };

  SC.sections.push({
    id: 'versor',
    title: 'Versors and element frames',
    sub: 'VERSORS.dat: how a beam section and a plate are oriented',
    kicker: 'Reference systems',
    lead: 'Every element record names a versor of VERSORS.dat. It orients the element frame (x, y, z) in which the section or the thickness is written and the material angles are measured. Change the family, the axis or the node order and the versor, and watch the local axes.',
    mount(root) {
      const st = { fam: 'beam', axis: '+Y', v: [0, 0, 1], order: 'ccw', plane: 'XY', curv: 0.5 };
      const view = new SC.View3D('h3d');
      view.yaw = -0.75; view.pitch = 0.42;
      view.wrap.append(SC.legendSwatches([{ color: COL.x, text: 'local x' }, { color: COL.y, text: 'local y' }, { color: COL.z, text: 'local z' }, { color: COL.v, text: 'versor v' }, { color: '#8b9cc0', text: 'global X, Y, Z' }]));
      const famSeg = SC.seg([{ v: 'beam', t: 'Beam' }, { v: 'plate', t: 'Plate' }, { v: 'shell', t: 'Shell (curved)' }, { v: 'solid', t: 'Solid' }], st.fam, (v) => { st.fam = v; refit(); upd(); });
      const axisSeg = SC.seg(Object.keys(AXES).map((k) => ({ v: k, t: k === 'tilted' ? 'tilted' : 'axis ' + k })), st.axis, (v) => { st.axis = v; upd(); });
      const planeSeg = SC.seg(['XY', 'XZ', 'YZ'].map((p) => ({ v: p, t: 'plane ' + p })), st.plane, (v) => { st.plane = v; upd(); });
      const orderSeg = SC.seg([{ v: 'ccw', t: 'nodes 1-2-3-4 counter-clockwise' }, { v: 'cw', t: 'clockwise' }], st.order, (v) => { st.order = v; upd(); });
      const vIn = [0, 1, 2].map((i) => {
        const inp = h('input', { type: 'number', step: '0.1', style: { width: '62px' } });
        inp.addEventListener('change', () => { const q = parseFloat(inp.value); if (isFinite(q)) { st.v[i] = q; upd(); } });
        return inp;
      });
      const vChips = h('div.chips', [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1], [1, 0, 1]].map((q) => {
        const b = h('button.chip', lab(q));
        b.addEventListener('click', () => { st.v = q.slice(); upd(); });
        return b;
      }));
      const beamBox = h('div', SC.control('Beam axis (first → last node)', axisSeg));
      const plateBox = h('div', SC.control('Plane of the element', planeSeg), SC.control('Node order', orderSeg));
      const shellBox = h('div', SC.control('Curvature of the panel', SC.slider(0, 0.9, 0.05, st.curv, (v) => { st.curv = v; upd(); })));
      const vBox = h('div', h('h3', { style: { marginTop: '10px' } }, 'Versor (VERSORS.dat)'), vChips,
        h('div.small', { style: { display: 'flex', gap: '6px', alignItems: 'center', marginTop: '6px' } }, 'v =', ...vIn));
      const info = h('div');
      const input = SC.inputCard('How it is written in the input', 'The versor record, the element that uses it (second-last word) and what the frame orients.');
      root.append(
        h('div.grid.stage', view.wrap, h('div.card', h('h3', 'Element'), SC.control('Family', famSeg), beamBox, plateBox, shellBox, vBox, info)),
        h('div.grid.two', { style: { marginTop: '16px' } },
          h('div.card', h('h3', 'The rules'),
            h('table.t', h('tr', h('th', 'Family'), h('th', 'Local y'), h('th', 'Local z'), h('th', 'Local x')),
              h('tr', h('td', 'beam'), h('td', 'the axis, first → last node'), h('td', 'the versor without its part along the axis'), h('td', 'y × z')),
              h('tr', h('td', 'plate'), h('td', 'z × x'), h('td', 'normal from the corner nodes (Q4: 1, 2, 4; Q9: 1, 3, 7; Q16: 1, 4, 10)'), h('td', 'the versor projected on the plane')),
              h('tr', h('td', 'shell, curved beam'), h('td', 'as plate / beam'), h('td', 'the director (shell) / the versor (beam) at every point'), h('td', 'the versor projected on the tangent plane')),
              h('tr', h('td', 'solid'), h('td', 'Y'), h('td', 'Z'), h('td', 'X (the versor is ignored)'))),
            h('ul', h('li', { html: 'Beam: the <b>section</b> of EXP_MESH is written in (x, z): put the height along z, choose the versor along the height.' }),
              h('li', { html: 'Plate: the <b>thickness</b> coordinate is z, positive on the side of the normal (top); the last ply of EXP_CONN is the top one.' }),
              h('li', { html: 'Material: with zero angles L (fibre) = local y, T = x, Z = z: the versor also fixes the 0° fibre direction (Appendix A1, Materials and laminations).' }),
              h('li', { html: 'Outputs: <code>LOC</code> stresses are in this frame; displacements are always global.' }))),
          h('div.card', h('h3', 'Beam recipes (User Guide, Table 4.2)'),
            h('table.t', h('tr', h('th', 'Axis'), h('th', 'Versor'), h('th', 'x'), h('th', 'y'), h('th', 'z')),
              [['+Y', '(0,0,1)', '+X', '+Y', '+Z'], ['+Y', '(1,0,0)', '−Z', '+Y', '+X'], ['+X', '(0,0,1)', '−Y', '+X', '+Z'],
                ['+X', '(0,1,0)', '+Z', '+X', '+Y'], ['+Z', '(1,0,0)', '+Y', '+Z', '+X'], ['+Z', '(0,1,0)', '−X', '+Z', '+Y']].map((r) => h('tr', r.map((c) => h('td', c))))),
            h('div.note.warn', 'Reversing the versor turns the section by 180° about the axis: it matters for an unsymmetric section (the L of the view). A versor parallel to the axis (beam) or normal to the plane (plate) has no direction left: the run stops.'))),
        input);

      function refit() {
        view.fit(st.fam === 'beam' ? [[-1.6, -1.6, -1.6], [1.6, 1.6, 1.6]] : [[-1.4, -1.4, -1.0], [1.4, 1.4, 1.0]], 0.95);
      }

      // the frame of the current element (or null with the reason)
      function frame() {
        const v = st.v;
        if (st.fam === 'solid') return { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], o: [0, 0, 0] };
        if (st.fam === 'beam') {
          const a = unit(AXES[st.axis]);
          const z = unit(add(v, a, -dot(v, a)));
          if (!z) return { err: 'The versor is parallel to the beam axis: it has no part normal to the axis and the run stops with an error.' };
          return { x: cross(a, z), y: a, z, o: [0, 0, 0] };
        }
        const P = plateNodes();
        const n = unit(cross(add(P[1], P[0], -1), add(P[3], P[0], -1)));
        const x = unit(add(v, n, -dot(v, n)));
        if (!x) return { err: 'The versor is along the normal: its projection on the plane vanishes and the run stops with an error.', z: n };
        return { x, y: cross(n, x), z: n, o: [0, 0, 0] };
      }
      function plateNodes() {
        // corners of a 2 x 2 square in the chosen plane; order 1-2-3-4 ccw (or cw) seen from the + axis
        const sq = st.order === 'ccw' ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [[-1, -1], [-1, 1], [1, 1], [1, -1]];
        return sq.map(([a, b]) => (st.plane === 'XY' ? [a, b, 0] : st.plane === 'XZ' ? [a, 0, b] : [0, a, b]));
      }
      // cylindrical panel for the shell: axis along Y, curvature in X-Z
      const R = () => 1 / Math.max(0.05, st.curv);
      const shellPt = (s, t) => { const r = R(), th = s / r; return [r * Math.sin(th), t, -r * (1 - Math.cos(th))]; };
      const shellN = (s) => { const th = s / R(); return [Math.sin(th), 0, Math.cos(th)]; };

      view.build = (v) => {
        // global axes
        const go = [-1.5, -1.5, -1.1];
        [['X', [1, 0, 0]], ['Y', [0, 1, 0]], ['Z', [0, 0, 1]]].forEach(([t, d]) => { const e = add(go, d, 0.6); v.arrow(go, e, '#8b9cc0', { lw: 1.2 }); v.text(add(e, d, 0.12), t, '#8b9cc0'); });
        const F = frame();
        const tri = (o, sc = 1) => {
          if (F.err) return;
          [['x', F.x], ['y', F.y], ['z', F.z]].forEach(([t, d]) => { const e = add(o, d, sc); v.arrow(o, e, COL[t], { lw: 2.6 }); v.text(add(e, d, 0.14), t, COL[t]); });
        };
        const vers = (o) => { const u = unit(st.v); if (!u) return; const e = add(o, u, 1.0); v.arrow(o, e, COL.v, { lw: 2, dash: [5, 4] }); v.text(add(e, u, 0.14), 'v', COL.v); };
        if (st.fam === 'beam') {
          const a = unit(AXES[st.axis]);
          const p0 = add([0, 0, 0], a, -1.4), p1 = add([0, 0, 0], a, 1.4);
          v.line(p0, p1, 'rgba(232,236,244,0.5)', { lw: 1, dash: [4, 4] });
          v.point(p0, 4.5, '#e8ecf4', { label: '1', stroke: '#0c1222' }); v.point(p1, 4.5, '#e8ecf4', { label: '2', stroke: '#0c1222' });
          if (!F.err) {
            const S = (q, y) => add(add(add([0, 0, 0], F.x, q[0] * 0.8), F.z, q[1] * 0.8), F.y, y);
            const ends = [-1.2, 1.2];
            for (let i = 0; i < SECTION.length; i++) {
              const q0 = SECTION[i], q1 = SECTION[(i + 1) % SECTION.length];
              v.poly([S(q0, ends[0]), S(q1, ends[0]), S(q1, ends[1]), S(q0, ends[1])], '#2a3a5e', { alpha: 0.55 });
            }
            ends.forEach((y) => v.poly(SECTION.map((q) => S(q, y)), '#3b528b', { alpha: 0.6 }));
          }
          tri(add([0, 0, 0], a, 1.25), 0.9);
          vers(add([0, 0, 0], a, 1.25));
        } else if (st.fam === 'plate') {
          const P = plateNodes();
          v.poly(P, '#2a3a5e', { alpha: 0.55 });
          P.forEach((p, i) => { v.line(p, P[(i + 1) % 4], '#8b9cc0', { lw: 1.2 }); v.point(p, 4.5, '#e8ecf4', { label: String(i + 1), stroke: '#0c1222' }); });
          // fibres for zero angles: along the local y
          if (!F.err) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
            const c = add(add([0, 0, 0], F.x, i * 0.36), F.y, j * 0.36), d = F.y.map((q) => q * 0.13);
            v.line(add(c, d, -1), add(c, d), 'rgba(52,211,153,0.7)', { lw: 1.4 });
          }
          tri([0, 0, 0], 0.9); vers([0, 0, 0]);
          if (F.err) v.arrow([0, 0, 0], F.z, COL.z, { lw: 2.6 });
        } else if (st.fam === 'shell') {
          const S0 = -1.3, S1 = 1.3, T0 = -1, T1 = 1, NS = 14, NT = 6;
          for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) {
            const s0 = S0 + (S1 - S0) * i / NS, s1 = s0 + (S1 - S0) / NS, t0 = T0 + (T1 - T0) * j / NT, t1 = t0 + (T1 - T0) / NT;
            v.poly([shellPt(s0, t0), shellPt(s1, t0), shellPt(s1, t1), shellPt(s0, t1)], '#2a3a5e', { alpha: 0.55 });
          }
          // local frames at five points: x = versor projected on the tangent plane
          [-1.1, -0.55, 0, 0.55, 1.1].forEach((s) => {
            const p = shellPt(s, 0), n = shellN(s), x = unit(add(st.v, n, -dot(st.v, n)));
            if (!x) { v.point(p, 6, '#f87171', { stroke: '#0c1222' }); return; }
            const y = cross(n, x);
            [['x', x], ['y', y], ['z', n]].forEach(([t, d]) => v.arrow(p, add(p, d, 0.45), COL[t], { lw: 2.2 }));
          });
          vers([0, -1.3, 0.2]);
        } else {
          const P = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map((p) => p.map((q) => q * 0.8));
          [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4]].forEach((f) => v.poly(f.map((i) => P[i]), '#2a3a5e', { alpha: 0.3 }));
          tri([0, 0, 0], 1.1);
        }
      };

      function upd() {
        beamBox.style.display = st.fam === 'beam' ? '' : 'none';
        plateBox.style.display = st.fam === 'plate' ? '' : 'none';
        shellBox.style.display = st.fam === 'shell' ? '' : 'none';
        vBox.style.display = st.fam === 'solid' ? 'none' : '';
        vIn.forEach((inp, i) => { inp.value = st.v[i]; });
        const F = frame();
        info.innerHTML = '';
        if (F.err) info.append(h('div.note.bad', F.err));
        else {
          info.append(h('table.t', { style: { marginTop: '10px' } }, h('tr', h('th', 'Local'), h('th', 'in global components')),
            [['x', F.x], ['y', F.y], ['z', F.z]].map(([t, d]) => h('tr', h('td', h('b', { style: { color: COL[t] } }, t)), h('td.mono', lab(d))))));
          if (st.fam === 'beam') info.append(h('div.small.muted', 'The L section is drawn in (x, z) as in EXP_MESH: its long leg along z, its foot along x.'));
          if (st.fam === 'plate') info.append(h('div.small.muted', `Normal z from nodes 1, 2, 4 (${st.order === 'ccw' ? 'counter-clockwise' : 'clockwise'}): ${lab(F.z)}. Green: the 0° fibres (local y).`));
          if (st.fam === 'shell') info.append(h('div.small.muted', 'Every point has its own frame: z is the director, x follows the versor on the tangent plane. Try v = +Z: on the crown it is normal to the surface.'));
          if (st.fam === 'solid') info.append(h('div.small.muted', 'Solids use the global frame; the versor column of the record is still written but ignored.'));
        }
        const vid = 1;
        const conn = st.fam === 'beam' ? `B2 1   1 2   ${vid}  1`
          : st.fam === 'plate' ? `Q4 1   1 2 3 4   ${vid}  1` : st.fam === 'shell' ? `S9 1   1 2 3 4 5 6 7 8 9   ${vid}  1` : `H8 1   1 2 3 4 5 6 7 8   ${vid}  1`;
        const files = [
          { name: 'VERSORS.dat', text: ['1', '', `VERSOR ${vid}   ${st.v.map(SC.num).join(' ')}`].join('\n'), hl: [3], note: '<code>VERSOR id vx vy vz</code> in global components; the length does not matter. Several versors may be defined: one per straight part of a frame, one per plane of a box.' },
          { name: 'CONNECTIVITY.dat', text: ['1', '', conn].join('\n'), hl: [3], note: '<code>TYPE id nodes… versor expansion</code>: the second-last word is the versor id.' },
        ];
        if (st.fam === 'beam') files.push({ name: 'EXP_MESH_01.dat', text: ['6', '', ...SECTION.map((q, i) => `${i + 1}   ${SC.num(q[0])}  0.0  ${SC.num(q[1])}`)].join('\n'), hl: [], note: 'The section nodes in the local (x, z) of the beam; y is always 0.' });
        if (st.fam === 'plate' || st.fam === 'shell') files.push({ name: 'LAMINATION.dat', text: ['1', '', 'LAM2  1   1   0.0   0.0'].join('\n'), hl: [3], note: 'With zero angles the fibres run along the local y = z × x: the versor fixes the 0° direction of every ply.' });
        input.set(files);
        view.request();
      }
      refit();
      upd();
    },
  });
})(window.SC);
