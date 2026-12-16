/* MUL2 capability showcase - page of Level 4: post-processing.

   POSTPROCESSING.dat (User Guide, Input reference) and the outputs
   (Output reference): field grids PARA / VTU / GMSH with the subdivision
   of every element and sub-element, points PNT and POST_POINT.dat
   columns, dumps. */
'use strict';

(function (SC) {
  const h = SC.h;
  const COLS = [
    [1, 1, 'ID', 'point id of the request', 'id'],
    [2, 4, 'X_EVAL Y_EVAL Z_EVAL', 'where the field was actually evaluated', 'pos'],
    [5, 7, 'X_REQ Y_REQ Z_REQ', 'position requested', 'pos'],
    [8, 8, 'LAM', 'lamination at the point', 'id'],
    [9, 9, 'ELE', 'element that contains the point', 'id'],
    [10, 10, 'S_ELE', 'sub-element of the expansion mesh', 'id'],
    [11, 13, 'U_X U_Y U_Z', 'displacement, global components', 'u'],
    [14, 19, 'EPS (LOC)', 'strain in the element frame: xx yy zz xz yz xy (engineering shears)', 'e'],
    [20, 25, 'EPS (GLB)', 'strain in the global frame', 'e'],
    [26, 31, 'SIG (LOC)', 'stress in the element frame', 's'],
    [32, 37, 'SIG (GLB)', 'stress in the global frame', 's'],
    [38, 39, 'DT VOLT', 'temperature and electric potential (0 without those fields)', 'f'],
    [40, 42, 'Q_X Q_Y Q_Z', 'heat flux −k∇T, global frame', 'f'],
  ];
  const CC = { id: '#5d6f94', pos: '#8b9cc0', u: '#638cff', e: '#22d3ee', s: '#f59e42', f: '#a78bfa' };

  SC.sections.push({
    id: 'post',
    title: 'Post-processing',
    sub: 'Field grids, points, columns and dumps',
    kicker: 'POSTPROCESSING.dat',
    lead: 'What to write is chosen in POSTPROCESSING.dat: field grids for ParaView or GMSH (with a subdivision of every element and sub-element), results at points, matrix and energy dumps. Build the record and see the output grid inside a beam element with a Q9 section.',
    mount(root) {
      const st = { kind: 'VTU', n: 20, frame: 'GLB', sb: [1, 2, 1], avg: true, ilam: false, kin: true, dumps: { KMAT: false, MMAT: false, FRCE: false, UNKN: false, ENRG: true }, col: 'u' };
      const view = new SC.View3D('h3d');
      view.yaw = -0.8; view.pitch = 0.42;
      view.wrap.append(SC.legendSwatches([{ color: '#638cff', text: 'beam element (B3) with Q9 section' }, { color: '#facc15', text: 'output cells' }, { color: '#f87171', text: 'PNT points', round: true }]));
      const sbCtl = h('div');
      const opts = h('div');
      const controls = h('div.card', h('h3', 'Field output'),
        SC.control('Record', SC.seg(['PARA', 'VTU', 'GMSH'].map((v) => ({ v, t: v })), st.kind, (v) => { st.kind = v; upd(); })),
        SC.control('Nodes per output cell', SC.seg([8, 20, 27].map((v) => ({ v, t: String(v) })), st.n, (v) => { st.n = v; upd(); })),
        SC.control('Frame of the components', SC.seg([{ v: 'GLB', t: 'GLB (global)' }, { v: 'LOC', t: 'LOC (element)' }], st.frame, (v) => { st.frame = v; upd(); })),
        sbCtl, opts);
      const colMap = h('div');
      const files = h('div.card', { style: { marginTop: '16px' } }, h('h3', 'Output files'),
        h('table.t', h('tr', h('th', 'File'), h('th', 'Content')),
          [['STATIC/POST_POINT.dat', 'one row of 42 numbers per PNT (below)'],
            ['STATIC/RESULTS_PARA_nn.vtk / .vtu', 'Displacements, Sigma_XX … , VonMises, Epsilon_…, ID_LAM, ID_MAT on the output grid; with AVG the averaged stresses and Sigma_jump (an estimate of the discretisation error)'],
            ['STATIC/STRUCTURAL_MODEL.vtu', 'the model as built (beams as lines, plates as surfaces, solids as volumes) with the mean displacement and the resultants: Beam_N, Beam_Tx, Beam_Tz, Beam_Mx, Beam_Mz, Beam_Mt; Shell_Nxx … Shell_Qy'],
            ['STATIC/KINEMATIC_NODES.vtu (KIN)', 'structural and expansion nodes, FAMILY, KINEMATICS, MULTIPLICITY (≥ 2 at every joint: 1 where a joint was expected shows a missing connection)'],
            ['DYNAMIC/FREQUENCIES.dat, RESULTS_DYN_PARA.*', 'frequencies [Hz] and mass-normalised modes (103)'],
            ['DYNAMIC/TIME_HISTORY.dat', 'time (or load factor λ in 108) + the POST_POINT columns, one row per step and point'],
            ['WORK/K_MAT.dat, M_MAT.dat, FORCES.dat, UNKNOWN.dat', 'dumps: row column value, numbering field by field, then node, then term'],
            ['STATIC/ENERGY.dat (ENRG)', 'strain energy per element and the shares of beams, plates and solids'],
            ['REPORT/WARNING_file.dat, paraview_labels.py', 'warnings; labels and colours of FAMILY / KINEMATICS in ParaView']]
            .map((r) => h('tr', h('td', h('code', r[0])), h('td', r[1])))));
      const input = SC.inputCard('How it is written in the input', 'POSTPROCESSING.dat built from the choices above.');
      root.append(h('div.grid.stage', view.wrap, controls), h('div.card', { style: { marginTop: '16px' } }, h('h3', 'POST_POINT.dat — the 42 columns of a PNT row'), colMap), files, input);
      view.fit([[-0.8, 0, -0.8], [0.8, 3, 0.8]], 1.1);

      const PNT = [[0.0, 2.999999, 0.0], [0.25, 1.5, 0.249], [0.0, 1.5, -0.5]];

      view.build = (v) => {
        const X = [-0.5, 0.5], Y = [0, 3], Z = [-0.5, 0.5];
        // section sub-element and element outline
        const C = [[X[0], Y[0], Z[0]], [X[1], Y[0], Z[0]], [X[1], Y[1], Z[0]], [X[0], Y[1], Z[0]], [X[0], Y[0], Z[1]], [X[1], Y[0], Z[1]], [X[1], Y[1], Z[1]], [X[0], Y[1], Z[1]]];
        [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4]].forEach((f) => v.poly(f.map((i) => C[i]), '#638cff', { alpha: 0.12 }));
        // output cells: beam (xi, eta, nu) = (section x, axis, section z)
        const [sx, sy, sz] = st.sb;
        const lx = (i) => X[0] + (X[1] - X[0]) * i / sx, ly = (j) => Y[0] + (Y[1] - Y[0]) * j / sy, lz = (k) => Z[0] + (Z[1] - Z[0]) * k / sz;
        for (let i = 0; i <= sx; i++) for (let j = 0; j <= sy; j++) v.line([lx(i), ly(j), Z[0]], [lx(i), ly(j), Z[1]], 'rgba(250,204,21,0.7)', { lw: 1 });
        for (let i = 0; i <= sx; i++) for (let k = 0; k <= sz; k++) v.line([lx(i), Y[0], lz(k)], [lx(i), Y[1], lz(k)], 'rgba(250,204,21,0.7)', { lw: 1 });
        for (let j = 0; j <= sy; j++) for (let k = 0; k <= sz; k++) v.line([X[0], ly(j), lz(k)], [X[1], ly(j), lz(k)], 'rgba(250,204,21,0.7)', { lw: 1 });
        // cell nodes: 8 corners, 20 with mid-edges, 27 with faces and centre
        const per = st.n === 8 ? 1 : 2;
        for (let i = 0; i <= sx * per; i++) for (let j = 0; j <= sy * per; j++) for (let k = 0; k <= sz * per; k++) {
          const mids = (i % per ? 1 : 0) + (j % per ? 1 : 0) + (k % per ? 1 : 0);
          if (st.n === 20 && mids > 1) continue;
          const p = [X[0] + (X[1] - X[0]) * i / (sx * per), Y[0] + (Y[1] - Y[0]) * j / (sy * per), Z[0] + (Z[1] - Z[0]) * k / (sz * per)];
          v.point(p, 2, '#facc15', { bias: -0.02 });
        }
        PNT.forEach((p, k) => v.point(p, 5, '#f87171', { stroke: '#0c1222', label: 'PNT ' + (k + 1), bias: -0.05 }));
        v.text([0, -0.35, -0.6], 'section (ξ, ν)', '#8b9cc0'); v.text([0.75, 1.5, -0.55], 'axis η', '#8b9cc0');
      };

      function upd() {
        sbCtl.innerHTML = '';
        sbCtl.append(h('div.lbl.small.muted', 'Subdivision of a beam element: ξ (section x), η (axis), ν (section z)'),
          h('div.row', ['ξ', 'η', 'ν'].map((nm, q) => SC.control(nm, SC.seg([1, 2, 3, 4].map((x) => ({ v: x, t: String(x) })), st.sb[q], (x) => { st.sb[q] = x; upd(); })))));
        opts.innerHTML = '';
        if (st.kind !== 'GMSH') {
          opts.append(h('h3', { style: { marginTop: '10px' } }, 'Options'),
            SC.checkbox('AVG — stresses averaged at coincident points, von Mises, Sigma_jump', st.avg, (x) => { st.avg = x; upd(); }),
            SC.checkbox('ILAM — transverse stresses averaged across plies (plates, shells)', st.ilam, (x) => { st.ilam = x; upd(); }),
            SC.checkbox('KIN — FAMILY / KINEMATICS, KINEMATIC_NODES.vtu', st.kin, (x) => { st.kin = x; upd(); }));
        }
        opts.append(h('h3', { style: { marginTop: '10px' } }, 'Dumps'),
          h('div.chips', Object.keys(st.dumps).map((k) => {
            const b = h('button.chip' + (st.dumps[k] ? '.on' : ''), k);
            b.addEventListener('click', () => { st.dumps[k] = !st.dumps[k]; upd(); });
            return b;
          })));
        // column map
        colMap.innerHTML = '';
        const bar = h('div.colbar');
        COLS.forEach(([a, b, name, txt, kind]) => {
          const cell = h('div.colseg' + (kind === st.col ? '.on' : ''), { style: { flex: String(b - a + 1), background: CC[kind] }, title: `${a}–${b} ${name}: ${txt}` }, b - a >= 2 ? name.split(' ')[0] : '');
          cell.addEventListener('click', () => { st.col = kind; upd(); });
          bar.appendChild(cell);
        });
        colMap.append(bar, h('table.t', h('tr', h('th', 'Columns'), h('th', 'Name'), h('th', 'Meaning')),
          COLS.map(([a, b, name, txt, kind]) => h('tr' + (kind === st.col ? '.hl' : ''), h('td.mono', a === b ? String(a) : `${a}–${b}`), h('td', h('code', name)), h('td', txt)))),
        h('div.small.muted', 'A point outside the model gives NaN and a warning; at an element or ply boundary one side is chosen: ask for points slightly inside a ply for the ply stresses.'));
        // input
        const sbs = `${st.sb.join(' ')}  ${st.sb.join(' ')}  ${st.sb.join(' ')}`;
        const optsTxt = st.kind === 'GMSH' ? '' : [st.avg ? 'AVG' : '', st.ilam ? 'ILAM' : '', st.kin ? 'KIN' : ''].filter(Boolean).join(' ');
        const recs = [`${st.kind}  ${st.n}  ${st.frame}   ${sbs}${optsTxt ? '   ' + optsTxt : ''}`];
        PNT.forEach((p, k) => recs.push(`PNT   ${k + 1}   ${p.map(SC.num).join('  ')}`));
        Object.keys(st.dumps).forEach((k) => { if (st.dumps[k]) recs.push(k); });
        input.set([{ name: 'POSTPROCESSING.dat', text: [String(recs.length), ''].concat(recs).join('\n'), hl: [3],
          note: `<code>${st.kind} n frame s1…s9 [options]</code>: n nodes per cell (8 linear, 20 or 27 quadratic), GLB or LOC components, then the subdivision (ξ, η, ν) for beams, plates and solids in this order. PNT points must be inside the model (the axis point at the tip is written just inside, y = 2.999999).` }]);
        view.request();
      }
      upd();
    },
  });
})(window.SC);
