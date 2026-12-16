/* MUL2 capability showcase - page 8: PVD, RMVT and mixed models.

   Profiles through the thickness of Pagano's [0/90/0] plate (a/h = 4, one
   B3 per ply, 4 x 4 Q9 on a quarter) computed by MUL2 for the displacement
   (PVD) and the mixed (RMVT) elements, with the exact solution
   (TOOLS/showcase_data.py rmvt -> data/rmvt_pagano.js). */
'use strict';

(function (SC) {
  const h = SC.h, F = SC.fem;
  const QTY = {
    txz: { t: 'σ_xz / q₀', where: 'at (0, a/2)', note: 'transverse shear: continuous at the interfaces in the exact solution' },
    tyz: { t: 'σ_yz / q₀', where: 'at (a/2, 0)', note: 'the shear carried mostly by the 90° ply' },
    szz: { t: 'σ_zz / q₀', where: 'at (a/2, a/2)', note: 'transverse normal stress: from −1 (loaded face) to 0' },
    sxx: { t: 'σ_xx / q₀', where: 'at (a/2, a/2)', note: 'in-plane stress: discontinuous at the interfaces, also in the exact solution' },
    ux: { t: 'u_x · E_T / q₀', where: 'at (0, a/2)', note: 'zig-zag displacement of a laminate' },
  };
  const NE = 4;                                     // mixed-model grid: 4 x 4 Q9 on the quarter plate

  SC.sections.push({
    id: 'rmvt',
    title: 'PVD, RMVT and mixed models',
    sub: 'Displacement and mixed elements, element by element',
    kicker: 'Variational statements',
    lead: 'A displacement-based element (PVD) gets the transverse stresses from the ply law: they jump at the interfaces of a laminate. A mixed element (Reissner’s Mixed Variational Theorem, RMVT) has σzz, σxz, σyz as unknowns, continuous through the thickness. The choice is made element by element.',
    mount(root) {
      const D = (window.SHOWCASE_DATA || {}).rmvt;
      if (!D) { root.appendChild(h('div.note.bad', 'data/rmvt_pagano.js is missing: run python TOOLS/showcase_data.py rmvt')); return; }
      const st = { q: 'txz', show: { exact: true, PVD: true, RMVT: true }, mixed: new Set([0, 1, 4, 5]) };
      const plot = SC.canvas2d('', drawPlot);
      plot.wrap.style.height = '460px';
      const grid = SC.canvas2d('', drawGrid);
      grid.wrap.style.height = '300px';
      const qSeg = SC.seg(Object.keys(QTY).map((k) => ({ v: k, t: QTY[k].t.split(' ')[0] })), st.q, (v) => { st.q = v; plot.redraw(); upd(); });
      const qNote = h('div.small.muted');
      const leg = h('div.chips', [['exact', '#e8ecf4', 'exact (Pagano)'], ['PVD', '#f87171', 'PVD'], ['RMVT', '#34d399', 'RMVT']].map(([k, c, t]) => {
        const b = h('button.chip', { style: { background: c, color: '#0c1222', borderColor: c } }, t);
        b.addEventListener('click', () => { st.show[k] = !st.show[k]; b.style.background = st.show[k] ? c : 'transparent'; b.style.color = st.show[k] ? '#0c1222' : c; plot.redraw(); });
        return b;
      }));
      const gridInfo = h('div.small.muted');
      const input = SC.inputCard('How it is written in the input', 'The quarter plate of the right panel: 4 × 4 Q9 elements, three B3 plies. Highlighted: what makes an element mixed.');
      root.append(
        h('div.grid.stage', h('div.card', h('h3', 'Through the thickness — Pagano [0/90/0], a/h = 4, one B3 per ply'), plot.wrap,
          h('div.small.muted', { style: { marginTop: '6px' } }, 'Computed by MUL2 (TOOLS/showcase_data.py rmvt); exact solution of Pagano', SC.refMark(SC.refNumbers(['pagano1970']), 'pagano1970'), ' (TESTS/RMVT/pagano_exact.py).'),
          SC.refList(SC.refNumbers(['pagano1970']))),
        h('div.card', h('h3', 'Quantity'), qSeg, qNote, h('h3', { style: { marginTop: '12px' } }, 'Curves'), leg,
          h('h3', { style: { marginTop: '14px' } }, 'Errors on Pagano’s plate (User Guide)'),
          h('table.t', h('tr', h('th', 'Ply'), h('th', ''), h('th', 'w'), h('th', 'σxx'), h('th', 'τxz'), h('th', 'τyz')),
            [['B2', 'PVD', '−3.4 %', '−11 %', '+1.5 %', '−19 %'], ['B2', 'RMVT', '+0.6 %', '−5.2 %', '+3.3 %', '−34 %'],
              ['B3', 'PVD', '−1.0 %', '−0.5 %', '−0.3 %', '−18 %'], ['B3', 'RMVT', '−0.4 %', '+0.3 %', '−6.4 %', '−3.2 %'],
              ['B4', 'both', '0.0 %', '+1.2 %', '+1.1 %', '+1.4 %']].map((r) => h('tr', r.map((c) => h('td', c))))),
          h('div.small.muted', 'Errors at the reference points; with quadratic plies the transverse shear of RMVT is good where PVD is not.'))),
      h('div.grid.two', { style: { marginTop: '16px' } },
        h('div.card', h('h3', 'The two principles'),
          h('h4', 'PVD — principle of virtual displacements'),
          h('div.formula', { html: '∫<sub>V</sub> δε<sup>T</sup> σ<sub>H</sub> dV = δL<sub>e</sub>,&nbsp;&nbsp; σ<sub>H</sub> = C ε(u)' }),
          h('p', 'Unknowns: the displacements. All stresses from Hooke’s law: the transverse ones jump where the material jumps.'),
          h('h4', 'RMVT — Reissner’s mixed variational theorem'),
          h('div.formula', { html: '∫<sub>V</sub> ( δε<sub>p</sub><sup>T</sup> σ<sub>pH</sub> + δε<sub>n</sub><sup>T</sup> σ<sub>nM</sub> + δσ<sub>nM</sub><sup>T</sup> (ε<sub>n</sub>(u) − ε<sub>nH</sub>) ) dV = δL<sub>e</sub>' }),
          h('p', { html: 'Unknowns: the displacements and σ<sub>n</sub> = (σ<sub>zz</sub>, σ<sub>xz</sub>, σ<sub>yz</sub>), expanded through the thickness like u and continuous at the interfaces; the transverse compatibility ε<sub>n</sub>(u) = ε<sub>nH</sub>(σ) is imposed in weak form; the in-plane stresses σ<sub>p</sub> come from the partially inverted law.' }),
          h('div.note.warn', { html: 'Rules: plates and shells only; NONE or MITC (not REDI/SELI); no temperature or potential; no Poisson correction. The stress expansion must see every transverse strain of u: LE stresses with LE displacements on the same mesh, or TE stresses of order ≥ displacement order − 1 (otherwise <code>RMVT ELEMENT n: k ZERO-ENERGY MODES</code>). Do not prescribe σ on both faces of a ply (S-PLANE): load the faces with F-PRESS.' })),
        h('div.card', h('h3', 'Mixed models: click the elements'), grid.wrap, gridInfo,
          h('div.note', 'PVD and RMVT elements can share nodes: a node of an RMVT element carries the stress unknowns, the PVD elements at that node simply do not use them. Typical use: RMVT where the transverse stresses matter (free edges, load introduction), PVD elsewhere.'))),
      input);

      const zs = D.z;
      function drawPlot(ctx, W, H) {
        const pad = { l: 56, r: 18, t: 16, b: 40 };
        const ser = ['exact', 'PVD', 'RMVT'].filter((k) => st.show[k]).map((k) => D[k][st.q]);
        let lo = Infinity, hi = -Infinity;
        ['exact', 'PVD', 'RMVT'].forEach((k) => D[k][st.q].forEach((v) => { lo = Math.min(lo, v); hi = Math.max(hi, v); }));
        if (lo > 0) lo = 0; if (hi < 0) hi = 0;
        const span = hi - lo || 1; lo -= 0.06 * span; hi += 0.06 * span;
        const X = (v) => pad.l + (v - lo) / (hi - lo) * (W - pad.l - pad.r);
        const Z = (z) => pad.t + (0.5 - z) * (H - pad.t - pad.b);
        ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, W, H);
        D.plies.forEach((a, p) => {
          const z0 = -0.5 + p / 3, z1 = z0 + 1 / 3;
          ctx.fillStyle = a === 90 ? 'rgba(250,204,21,0.07)' : 'rgba(99,140,255,0.06)';
          ctx.fillRect(pad.l, Z(z1), W - pad.l - pad.r, Z(z0) - Z(z1));
          ctx.fillStyle = '#5d6f94'; ctx.font = '12px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'left';
          ctx.fillText(a + '°', pad.l + 6, (Z(z0) + Z(z1)) / 2 + 4);
        });
        ctx.strokeStyle = 'rgba(232,236,244,0.35)'; ctx.beginPath(); ctx.moveTo(X(0), pad.t); ctx.lineTo(X(0), H - pad.b); ctx.stroke();
        ctx.fillStyle = '#8b9cc0'; ctx.textAlign = 'center';
        for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4; ctx.fillText(SC.fmt(v, 3), X(v), H - pad.b + 16); }
        ctx.fillText(`${QTY[st.q].t} ${QTY[st.q].where}`, (pad.l + W - pad.r) / 2, H - 6);
        ctx.textAlign = 'right';
        [-0.5, -1 / 6, 1 / 6, 0.5].forEach((z) => ctx.fillText((z === 0.5 ? '+' : '') + (Math.abs(z) === 0.5 ? (z > 0 ? 'h/2' : '−h/2') : (z > 0 ? 'h/6' : '−h/6')), pad.l - 6, Z(z) + 4));
        const style = { exact: ['#e8ecf4', 2.2, null], PVD: ['#f87171', 2.2, null], RMVT: ['#34d399', 2.2, [6, 4]] };
        ['exact', 'PVD', 'RMVT'].forEach((k) => {
          if (!st.show[k]) return;
          const [c, lw, dash] = style[k];
          const v = D[k][st.q];
          ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.setLineDash(dash || []);
          // one polyline per ply: the discontinuities stay visible
          for (let p = 0; p < 3; p++) {
            ctx.beginPath();
            for (let q = 0; q < 11; q++) { const i = p * 11 + q; q ? ctx.lineTo(X(v[i]), Z(zs[i])) : ctx.moveTo(X(v[i]), Z(zs[i])); }
            ctx.stroke();
          }
          ctx.setLineDash([]);
          if (k !== 'exact') { ctx.fillStyle = c; for (let i = 0; i < v.length; i += 5) { ctx.beginPath(); ctx.arc(X(v[i]), Z(zs[i]), 2.5, 0, 2 * Math.PI); ctx.fill(); } }
        });
        void ser;
      }

      // mixed-model grid
      let cells = [];
      function drawGrid(ctx, W, H) {
        const S = Math.min(W, H) - 30, ox = (W - S) / 2, oy = 14, c = S / NE;
        cells = [];
        for (let j = 0; j < NE; j++) for (let i = 0; i < NE; i++) {
          const e = j * NE + i, m = st.mixed.has(e);
          const x = ox + i * c, y = oy + (NE - 1 - j) * c;
          ctx.fillStyle = m ? 'rgba(52,211,153,0.55)' : 'rgba(248,113,113,0.35)';
          ctx.fillRect(x + 1, y + 1, c - 2, c - 2);
          ctx.fillStyle = '#0c1222'; ctx.font = '600 12px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(m ? 'RMVT' : 'PVD', x + c / 2, y + c / 2 + 4);
          cells.push({ x, y, c, e });
        }
        // nodes with stress unknowns
        for (let b = 0; b <= 2 * NE; b++) for (let a = 0; a <= 2 * NE; a++) {
          const withS = [...st.mixed].some((e) => { const i = e % NE, j = Math.floor(e / NE); return a >= 2 * i && a <= 2 * i + 2 && b >= 2 * j && b <= 2 * j + 2; });
          ctx.fillStyle = withS ? '#34d399' : '#8b9cc0';
          ctx.beginPath(); ctx.arc(ox + a * c / 2, oy + S - b * c / 2, withS ? 3.2 : 2, 0, 2 * Math.PI); ctx.fill();
        }
        ctx.fillStyle = '#8b9cc0'; ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('x = 0 (simply supported)', ox, oy + S + 13);
      }
      grid.canvas.addEventListener('click', (e) => {
        const r = grid.canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
        const hit = cells.find((q) => mx >= q.x && mx < q.x + q.c && my >= q.y && my < q.y + q.c);
        if (!hit) return;
        st.mixed.has(hit.e) ? st.mixed.delete(hit.e) : st.mixed.add(hit.e);
        grid.redraw(); upd();
      });

      function upd() {
        qNote.textContent = QTY[st.q].note;
        // nodes of the 9 x 9 grid, numbered row by row
        const nn = 2 * NE + 1, id = (a, b) => b * nn + a + 1;
        const withS = new Set();
        st.mixed.forEach((e) => { const i = e % NE, j = Math.floor(e / NE); for (let b = 0; b <= 2; b++) for (let a = 0; a <= 2; a++) withS.add(id(2 * i + a, 2 * j + b)); });
        const nodes = [String(nn * nn), ''];
        const hlN = [];
        for (let b = 0; b < nn; b++) for (let a = 0; a < nn; a++) {
          const k = id(a, b), m = withS.has(k);
          nodes.push(`${k}  ${SC.num(0.5 * a / (nn - 1))}  ${SC.num(0.5 * b / (nn - 1))}  0.0  ${m ? 1 : 2}`);
          if (m) hlN.push(nodes.length);
        }
        const conn = [String(NE * NE), ''], hlC = [];
        const pat = F.Q_PATTERN.Q9[1];
        for (let j = 0; j < NE; j++) for (let i = 0; i < NE; i++) {
          const e = j * NE + i;
          conn.push(`Q9 ${e + 1}   ${pat.map(([a, b]) => id(2 * i + a - 1, 2 * j + b - 1)).join(' ')}   1  1${st.mixed.has(e) ? '  RMVT' : ''}`);
          if (st.mixed.has(e)) hlC.push(conn.length);
        }
        const nS = withS.size, n = nn * nn;
        gridInfo.textContent = `${st.mixed.size} RMVT elements, ${nS} nodes with stress unknowns: ${3 * 7 * n + 3 * 7 * nS} DOF (B3 plies: 7 thickness nodes per field) instead of ${3 * 7 * n} with PVD only.`;
        input.set([
          { name: 'CONNECTIVITY.dat', text: conn.join('\n'), hl: hlC, note: 'The last word <code>RMVT</code> makes the element mixed (<code>PVD</code>, the default, may be written too).' },
          { name: 'KINEMATICS.dat', text: ['2', '', 'KINEMATIC 1  LE LE LE  NONE NONE NONE  LE LE LE      ! RMVT nodes', 'KINEMATIC 2  LE LE LE  NONE NONE NONE  NONE NONE NONE  ! PVD nodes'].join('\n'), hl: [3], note: 'Fields 7, 8, 9 = σzz, σxz, σyz, expanded like the displacements (LE on the same thickness mesh).' },
          { name: 'NODES.dat', text: nodes.join('\n'), hl: hlN, note: 'Nodes of RMVT elements use kinematic 1 (with stresses), the others kinematic 2.' },
          { name: 'ANALYSIS.dat', text: ['101', '', '4 modes', '', 'MITC', 'MITC', 'NONE', 'FIELDS MECH STRESS'].join('\n'), hl: [8], note: '<code>STRESS</code> solves the stress fields of the mixed elements.' },
          { name: 'EXP_CONN_01.dat', text: ['3', '', 'B3 1  1   1 2 3', 'B3 2  2   3 4 5', 'B3 3  1   5 6 7'].join('\n'), hl: [], note: 'One B3 per ply; laminations 1 (0°) and 2 (90°).' },
          { name: 'BC.dat', text: ['5', '', 'D-PLANE 1   1 0 0 0      N 0.0 0.0', 'D-PLANE 2   0 1 0 0      0.0 N 0.0', 'D-PLANE 3   1 0 0 -0.5   0.0 N N', 'D-PLANE 4   0 1 0 -0.5   N 0.0 N', 'F-PRESS 5   0 0 0 0   1.0E3  1  TOP'].join('\n'), hl: [7], note: 'Simple supports, symmetry, bisinusoidal pressure on the top face (FIELD 1 of FIELDS.dat = B-SIN). The stresses are left free on the faces.' },
        ]);
      }
      upd();
      mountMeyer(root);
    },
  });

  /* ---------------------------------------------------------------- Meyer-Piening
     Sandwich plate under a localized load (Meyer-Piening, J. Sandwich Struct.
     Mater. 6 (2004) 295-312): five kinematic choices computed by MUL2
     (TOOLS/showcase_data.py meyer -> data/meyer.js). */
  const MP_COL = { esl: '#f87171', lw: '#638cff', lwrm: '#34d399', ndk: '#c084fc', fdk: '#f59e42' };
  const MP_CLS = {
    G: ['#f87171', 'ESL Taylor TE 4, PVD'], L: ['#638cff', 'layerwise LE, PVD'], R: ['#34d399', 'layerwise LE, RMVT'],
    T: ['#a78bfa', 'NDK transition (TE and LE nodes)'], F: ['#f59e42', 'FDK (u, v TE 4; w LE), PVD'], M: ['#2dd4bf', 'FDK, RMVT'],
  };
  const MP_Q = {
    w: { t: 'w [mm]', col: 'w', note: 'at the centre of the plate: the soft core is indented under the load (upper face) while the lower face follows the global bending' },
    sx: { t: 'σxx [MPa]', col: 'sx', note: 'in-plane stress at the centre: the thin upper face bends locally under the load' },
    sy: { t: 'σyy [MPa]', col: 'sy', note: 'in-plane stress along the long side at the centre' },
    sz: { t: 'σzz [MPa]', col: 'sz', note: 'transverse normal stress at the centre: −1 MPa (the load) on the top, 0 on the bottom face' },
    txz: { t: 'σxz [MPa]', col: 'txz', note: 'transverse shear at x = 3 mm (0.5 mm beyond the loaded edge), y = 0' },
  };
  // indices of the face points in the profiles (6 + 25 + 6 points)
  const MPI = { loB: 0, loT: 5, upB: 31, upT: 36 };

  function mountMeyer(root) {
    const D = (window.SHOWCASE_DATA || {}).meyer;
    if (!D) { root.appendChild(h('div.note.bad', 'data/meyer.js is missing: run python TOOLS/showcase_data.py meyer')); return; }
    const st = { q: 'w', sel: 'lwrm', show: new Set(D.cases.map((c) => c.key)), stretch: true };
    const plot = SC.canvas2d('', drawProfile);
    plot.wrap.style.height = '470px';
    const plan = SC.canvas2d('', drawPlan);
    plan.wrap.style.height = '220px';
    const qSeg = SC.seg(Object.keys(MP_Q).map((k) => ({ v: k, t: MP_Q[k].t.split(' ')[0] })), st.q, (v) => { st.q = v; plot.redraw(); qNote.textContent = MP_Q[v].note; });
    const qNote = h('div.small.muted', MP_Q[st.q].note);
    const picks = D.cases.map((c) => {
      const eye = h('input', { type: 'checkbox', checked: true, title: 'show the curve' });
      eye.addEventListener('click', (e) => { e.stopPropagation(); eye.checked ? st.show.add(c.key) : st.show.delete(c.key); plot.redraw(); });
      const card = h('div.card.pick', { style: { padding: '8px 10px', margin: '0 0 6px', cursor: 'pointer' } },
        h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, eye,
          h('span', { style: { width: '14px', height: '4px', background: MP_COL[c.key], borderRadius: '2px', flex: 'none' } }),
          h('span', { style: { fontSize: '13px' } }, c.title)));
      card.addEventListener('click', () => { st.sel = c.key; refresh(); });
      return card;
    });
    const stretch = SC.checkbox('Layers drawn with equal height (the faces are 0.5 and 0.1 mm)', st.stretch, (v) => { st.stretch = v; plot.redraw(); });
    const table = h('div', { style: { overflowX: 'auto' } });
    const verdict = h('div');
    const planLeg = h('div.small', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px 12px', marginTop: '6px' } });
    const input = SC.inputCard('How it is written in the input', 'The files of the selected model (long files shortened). Highlighted: what changes from one model to the other.');
    const t = D.t;
    root.append(
      h('div.card', { style: { marginTop: '22px' } },
        h('h3', 'Sandwich under a localized load — Meyer-Piening plate'),
        h('p', { html: `A ${100} × ${200} mm plate with a soft foam core (${t[1]} mm, E = 3 MPa) between two aluminium-like faces of ${t[0]} mm (bottom) and ${t[2]} mm (top), simply supported, with 1 MPa on 5 × 20 mm at the centre of the top face. The thin upper face is indented into the core: the deflection changes through the core and the upper face bends locally. Reference: the elasticity solution of Meyer-Piening (J. Sandwich Struct. Mater. 6, 2004, Table 2). Five models of the same quarter plate (11 × 15 Q9, one cubic B4 per layer for the displacements and the stresses), computed by MUL2.` })),
      h('div.grid.stage', { style: { marginTop: '14px' } },
        h('div.card', h('h3', 'Through the thickness at the centre'), qSeg, plot.wrap, qNote, stretch),
        h('div.card', h('h3', 'Models'), ...picks,
          h('h3', { style: { marginTop: '10px' } }, 'Quarter plate (plan view)'), plan.wrap, planLeg)),
      h('div.card', { style: { marginTop: '16px' } }, h('h3', 'Results against the elasticity solution'), table, verdict),
      input);

    // thickness coordinate: true or one third of the height per layer
    const zi = D.zi;
    const sOf = (z) => {
      if (!st.stretch) return (z - zi[0]) / (zi[3] - zi[0]);
      const k = z < zi[1] ? 0 : z < zi[2] ? 1 : 2;
      return (k + (z - zi[k]) / (zi[k + 1] - zi[k])) / 3;
    };
    function refVals(q) {
      // [z, value] of the reference (Meyer-Piening Table 2) and of the load
      const R = D.ref;
      if (q === 'w') return [[zi[3], R.w_up], [zi[0], R.w_lo]];
      if (q === 'sx' || q === 'sy') return [zi[3], zi[2], zi[1], zi[0]].map((z, i) => [z, R[q][i]]);
      if (q === 'sz') return [[zi[3], -1], [zi[0], 0]];
      return [[zi[3], 0], [zi[0], 0]];
    }
    function drawProfile(ctx, W, H) {
      const pad = { l: 64, r: 18, t: 14, b: 40 };
      const cases = D.cases.filter((c) => st.show.has(c.key));
      let lo = Infinity, hi = -Infinity;
      cases.forEach((c) => c[st.q].forEach((v) => { lo = Math.min(lo, v); hi = Math.max(hi, v); }));
      refVals(st.q).forEach(([, v]) => { lo = Math.min(lo, v); hi = Math.max(hi, v); });
      if (!isFinite(lo)) { lo = -1; hi = 1; }
      if (lo > 0) lo = 0; if (hi < 0) hi = 0;
      const span = hi - lo || 1; lo -= 0.06 * span; hi += 0.06 * span;
      // sigma_zz of the ESL is hundreds of MPa: a fixed scale, the curves are clipped
      const off = st.q === 'sz' && (lo < -3 || hi > 1);
      if (st.q === 'sz') { lo = -2.6; hi = 0.6; }
      const X = (v) => pad.l + (v - lo) / (hi - lo) * (W - pad.l - pad.r);
      const Y = (z) => H - pad.b - sOf(z) * (H - pad.t - pad.b);
      ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, W, H);
      [['lower face', 'rgba(232,236,244,0.10)'], ['core', 'rgba(250,204,21,0.05)'], ['upper face', 'rgba(232,236,244,0.10)']].forEach(([lab, c], k) => {
        ctx.fillStyle = c; ctx.fillRect(pad.l, Y(zi[k + 1]), W - pad.l - pad.r, Y(zi[k]) - Y(zi[k + 1]));
        if (st.stretch || k === 1) { ctx.fillStyle = '#5d6f94'; ctx.font = '12px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(lab, W - pad.r - 6, (Y(zi[k]) + Y(zi[k + 1])) / 2 + 4); }
      });
      ctx.strokeStyle = 'rgba(232,236,244,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(0), pad.t); ctx.lineTo(X(0), H - pad.b); ctx.stroke();
      ctx.fillStyle = '#8b9cc0'; ctx.font = '12px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'center';
      for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4; ctx.fillText(SC.fmt(v, 3), X(v), H - pad.b + 16); }
      ctx.fillText(MP_Q[st.q].t, (pad.l + W - pad.r) / 2, H - 6);
      ctx.textAlign = 'right';
      zi.forEach((z) => ctx.fillText(SC.fmt(z, 2), pad.l - 6, Y(z) + 4));
      ctx.save(); ctx.translate(14, (pad.t + H - pad.b) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText('z [mm]', 0, 0); ctx.restore();
      const zs = D.z, n = zs.length, seg = [[0, 6], [6, 31], [31, 37]];
      ctx.save(); ctx.beginPath(); ctx.rect(pad.l, pad.t, W - pad.l - pad.r, H - pad.t - pad.b); ctx.clip();
      // the selected model last (on top)
      [...cases].sort((a, b) => (a.key === st.sel) - (b.key === st.sel)).forEach((c) => {
        const v = c[st.q], sel = c.key === st.sel;
        ctx.strokeStyle = MP_COL[c.key]; ctx.lineWidth = sel ? 3 : 1.6; ctx.globalAlpha = sel ? 1 : 0.75;
        seg.forEach(([a, b]) => { ctx.beginPath(); for (let i = a; i < Math.min(b, n); i++) { i > a ? ctx.lineTo(X(v[i]), Y(zs[i])) : ctx.moveTo(X(v[i]), Y(zs[i])); } ctx.stroke(); });
        ctx.globalAlpha = 1;
      });
      ctx.restore();
      if (off) { ctx.fillStyle = '#f87171'; ctx.textAlign = 'right'; ctx.font = '11.5px Inter, Segoe UI, sans-serif'; ctx.fillText('ESL off scale (hundreds of MPa)', W - pad.r - 6, pad.t + 12); }
      // reference values: white diamonds
      refVals(st.q).forEach(([z, v]) => {
        const x = X(v), y = Y(z);
        ctx.fillStyle = '#e8ecf4'; ctx.strokeStyle = '#070b16'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 6, y); ctx.lineTo(x, y + 6); ctx.lineTo(x - 6, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      });
      ctx.fillStyle = '#e8ecf4'; ctx.textAlign = 'left'; ctx.font = '11.5px Inter, Segoe UI, sans-serif';
      ctx.fillText(st.q === 'sz' ? '◆ load on the top face, free bottom face' : st.q === 'txz' ? '◆ free faces' : '◆ elasticity solution (Meyer-Piening)', pad.l + 8, pad.t + 12);
    }

    function drawPlan(ctx, W, H) {
      // y along the canvas width (0..100 mm), x upwards (0..50 mm)
      const c = D.cases.find((q) => q.key === st.sel);
      const pad = 18, S = Math.min((W - 2 * pad) / 100, (H - 2 * pad - 10) / 50);
      const ox = (W - 100 * S) / 2, oy = pad + 50 * S;
      const P = (x, y) => [ox + y * S, oy - x * S];
      ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, W, H);
      const nx = D.xl.length - 1;
      for (let j = 0; j < D.yl.length - 1; j++) for (let i = 0; i < nx; i++) {
        const k = c.plan[j * nx + i];
        const [x0, y0] = P(D.xl[i], D.yl[j]), [x1, y1] = P(D.xl[i + 1], D.yl[j + 1]);
        ctx.fillStyle = MP_CLS[k][0]; ctx.globalAlpha = 0.55; ctx.fillRect(x0, y1, x1 - x0, y0 - y1); ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(7,11,22,0.9)'; ctx.lineWidth = 1; ctx.strokeRect(x0, y1, x1 - x0, y0 - y1);
      }
      const [lx0, ly0] = P(0, 0), [lx1, ly1] = P(D.load[0], D.load[1]);
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2; ctx.strokeRect(lx0, ly1, lx1 - lx0, ly0 - ly1);
      ctx.fillStyle = '#8b9cc0'; ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('centre (symmetry)', ox, oy + 13);
      ctx.textAlign = 'right'; ctx.fillText('y = b/2 = 100 mm (support)', ox + 100 * S, oy + 13);
    }

    function face(c, q, i) { return c[q][MPI[i]]; }
    function refresh() {
      picks.forEach((p, i) => p.classList.toggle('sel', D.cases[i].key === st.sel));
      const c = D.cases.find((q) => q.key === st.sel);
      const used = [...new Set(c.plan)];
      planLeg.replaceChildren(...used.map((k) => h('span', h('span', { style: { display: 'inline-block', width: '10px', height: '10px', background: MP_CLS[k][0], opacity: 0.8, marginRight: '4px', borderRadius: '2px' } }), MP_CLS[k][1])),
        h('span', h('span', { style: { display: 'inline-block', width: '10px', height: '10px', border: '2px solid #facc15', marginRight: '4px' } }), 'loaded area'));
      // results table
      const R = D.ref, N = R.nastran;
      const colOf = (e) => (Math.abs(e) < 3 ? 'var(--green)' : Math.abs(e) < 10 ? 'var(--yellow)' : 'var(--red)');
      // error of the magnitude: negative = too small (too stiff for w)
      const err = (v, r) => { const e = 100 * (v / r - 1); return h('span', { style: { color: colOf(e) } }, ` (${e > 0 ? '+' : '−'}${Math.abs(e).toFixed(0)} %)`); };
      const num = (v, d) => SC.fmt(v, d).replace(/^-/, '−');
      const cell = (v, r, d = 1) => h('td', { style: { whiteSpace: 'nowrap' } }, num(v, d), r == null ? null : err(v, r));
      const szCell = (v) => h('td', { style: { whiteSpace: 'nowrap', color: colOf(100 * (v + 1)) } }, num(v, 2));
      const head = h('tr', ['Model', 'w upper [mm]', 'w lower [mm]', 'σxx upper face, top / bottom', 'σyy upper, top', 'σxx lower face, top / bottom', 'σzz top', 'DOF'].map((s) => h('th', s)));
      const rn = SC.refNumbers(['meyer2004']);
      const refRow = (lab, X) => h('tr', { style: { color: 'var(--text)', fontWeight: '600' } }, h('td', lab, SC.refMark(rn, 'meyer2004')), h('td', num(X.w_up, 2)), h('td', num(X.w_lo, 2)),
        h('td', `${num(X.sx[0], 0)} / ${num(X.sx[1], 0)}`), h('td', num(X.sy[0], 0)), h('td', `${num(X.sx[2], 0)} / ${num(X.sx[3], 0)}`), h('td', '−1 (load)'), h('td', '—'));
      const rows = D.cases.map((m) => h('tr', { style: { background: m.key === st.sel ? 'rgba(99,140,255,0.10)' : null } },
        h('td', h('span', { style: { display: 'inline-block', width: '12px', height: '4px', background: MP_COL[m.key], marginRight: '6px', verticalAlign: 'middle' } }), m.title),
        cell(face(m, 'w', 'upT'), R.w_up, 3), cell(face(m, 'w', 'loB'), R.w_lo, 3),
        h('td', { style: { whiteSpace: 'nowrap' } }, num(face(m, 'sx', 'upT'), 0), err(face(m, 'sx', 'upT'), R.sx[0]), ' / ', num(face(m, 'sx', 'upB'), 0)),
        cell(face(m, 'sy', 'upT'), R.sy[0], 0),
        h('td', { style: { whiteSpace: 'nowrap' } }, num(face(m, 'sx', 'loT'), 0), ' / ', num(face(m, 'sx', 'loB'), 0), err(face(m, 'sx', 'loB'), R.sx[3])),
        szCell(face(m, 'sz', 'upT')), h('td', String(m.dof))));
      table.replaceChildren(h('table.t', head, refRow('Elasticity (Meyer-Piening)', R), refRow('NASTRAN 3D (Meyer-Piening)', N), ...rows), SC.refList(rn));
      const by = Object.fromEntries(D.cases.map((m) => [m.key, m]));
      const pc = (m, q, i, r) => { const e = 100 * (face(m, q, i) / r - 1); return `${e > 0 ? '+' : '−'}${Math.abs(e).toFixed(0)} %`; };
      verdict.replaceChildren(
        h('div.note.bad', { html: `<b>ESL (TE 4, PVD).</b> One Taylor expansion for the whole thickness cannot follow the stiff–soft–stiff zig-zag: the plate is far too stiff (w ${pc(by.esl, 'w', 'upT', R.w_up)}, σxx of the upper face ${pc(by.esl, 'sx', 'upT', R.sx[0])}) and σzz at the loaded face is meaningless.` }),
        h('div.note.ok', { html: `<b>Layerwise (LE, PVD).</b> One cubic B4 per layer: w ${pc(by.lw, 'w', 'upT', R.w_up)} and the face stresses within a few per cent of the elasticity solution. But σzz on the loaded face is ${SC.fmt(face(by.lw, 'sz', 'upT'), 2)} MPa instead of −1: PVD gets σzz from Hooke’s law.` }),
        h('div.note.ok', { html: `<b>RMVT in the loaded zone.</b> The same displacements, and σzz, σxz, σyz become unknowns of the mixed elements: σzz on the loaded face is ${SC.fmt(face(by.lwrm, 'sz', 'upT'), 2)} MPa (the load is −1) and the transverse stresses are continuous at the interfaces, for ${by.lwrm.dof - by.lw.dof} extra DOF only.` }),
        h('div.note.warn', { html: `<b>NDK: TE 4 outside, LE + RMVT inside.</b> The local stresses of the upper face are right (σxx ${pc(by.ndk, 'sx', 'upT', R.sx[0])}), but the global deflection follows the outer ESL zone (lower face ${pc(by.ndk, 'w', 'loB', R.w_lo)}): for a soft-core sandwich the global model must be layerwise too (or zig-zag); the local refinement cannot fix a global theory that is too stiff.` }),
        h('div.note.warn', { html: `<b>FDK: u, v Taylor, w Lagrange.</b> The Lagrange w follows the indentation of the core, the Taylor in-plane displacements still miss the zig-zag of the faces: better than the ESL (w ${pc(by.fdk, 'w', 'upT', R.w_up)} against ${pc(by.esl, 'w', 'upT', R.w_up)}) but not enough for this sandwich. The mixed stresses (LE) do not match the Taylor in-plane displacements: σzz on the loaded face is ${SC.fmt(face(by.fdk, 'sz', 'upT'), 2)} MPa. RMVT works best with stresses and displacements on the same expansion (the rule of the box above).` }),
        h('div.small.muted', 'Errors against the elasticity solution of Meyer-Piening (Table 2): green < 3 %, yellow < 10 %, red ≥ 10 %. The NASTRAN 3D model of the same paper differs from the elasticity solution by 1–2 %.'));
      // input files of the selected model
      const hlOf = { 'KINEMATICS.dat': /LE LE LE\s*$/,'CONNECTIVITY.dat': /RMVT/, 'ANALYSIS.dat': /FIELDS/, 'BC.dat': /F-PRESS/, 'EXP_CONN_01.dat': /^B4/ };
      const notes = {
        'KINEMATICS.dat': 'Fields u v w T P B σzz σxz σyz. TE 4 = Taylor of order 4 through the whole thickness, LE = Lagrange on the thickness mesh (layerwise); LE in the last three columns: the stress unknowns of the RMVT elements.',
        'NODES.dat': 'x y z and the kinematic id of every node (centre of the plate at the origin).',
        'CONNECTIVITY.dat': 'The word RMVT at the end makes an element mixed; the others are PVD.',
        'EXP_MESH_01.dat': 'The thickness mesh: z of the 10 nodes (faces 0.5 and 0.1 mm, core 11.4 mm).',
        'EXP_CONN_01.dat': 'One cubic B4 per layer: laminations 1 (face) and 2 (core). The stress unknowns of the RMVT elements use the same functions. For a TE node it is the integration domain.',
        'MATERIAL.dat': 'MPa: ORT-M id EL ET EZ νLT νLZ νTZ GLT GLZ GTZ ρ (L = y, T = x).',
        'LAMINATION.dat': 'Lamination 1 = face material, 2 = core.',
        'ANALYSIS.dat': 'FIELDS MECH STRESS solves the stress fields of the mixed elements.',
        'BC.dat': 'Symmetry at x = 0 and y = 0, simple supports at x = 50 and y = 100; F-PRESS ELE SUB EDGE p: 1 MPa on the top (2) of the upper face (sub-element 3) of the loaded elements.',
      };
      input.set(c.files.map(([name, text]) => ({ name, text, hl: hlOf[name] || [], note: notes[name] })));
      plot.redraw(); plan.redraw();
    }
    refresh();
  }
})(window.SC);
