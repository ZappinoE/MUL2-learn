/* MUL2 capability showcase - multiphysics: which fields, which blocks.

   Content from the User Guide chapter "Multiphysics" and the Theoretical
   Guide chapter "Multiphysics: the generalised strain". */
'use strict';

(function (SC) {
  const h = SC.h;

  const SUPPORT = {
    // analyses: 101 103 104 105 106 108
    '': ['yes', 'yes', 'yes', 'yes', 'yes', 'yes'],
    P: ['yes', 'yes (short / open circuit)', 'yes', 'yes (condensed)', 'yes', 'yes'],
    T: ['yes (monolithic)', 'prestress only', 'yes (transient)', 'yes (pre-stress)', 'yes', 'yes'],
    TP: ['yes', 'no', 'yes', 'yes', 'yes', 'yes'],
  };
  const ANALYSES = ['101 static', '103 modes', '104 time', '105 buckling', '106 frequency', '108 nonlinear'];

  SC.sections.push({
    id: 'multifield',
    title: 'Multi-field',
    sub: 'Piezoelectric, thermal, pyroelectric, coupled',
    kicker: 'Coupled fields, one formulation',
    lead: 'Temperature and electric potential are fields like the displacements: they have their own expansion at every node (TE, LE or HLE) and enter the same kernels. One line of ANALYSIS.dat chooses which physics are solved; the coupled system is assembled and solved monolithically.',
    mount(root) {
      const st = { T: true, P: true, S: false, terms: 3 };
      const panel = h('div');
      const toggles = h('div.card', h('h3', 'FIELDS record of ANALYSIS.dat'),
        h('label.check', h('input', { type: 'checkbox', checked: true, disabled: true }), 'MECH — displacements u, v, w (always)'),
        SC.checkbox('THERMO — temperature T', st.T, (v) => { st.T = v; render(); }),
        SC.checkbox('PIEZO — electric potential φ', st.P, (v) => { st.P = v; render(); }),
        SC.checkbox('STRESS — transverse stresses of RMVT plates/shells', st.S, (v) => { st.S = v; render(); }),
        SC.control('Terms of each field at a node (e.g. LE thickness with 3 nodes)',
          SC.seg([1, 2, 3, 4, 5].map((n) => ({ v: n, t: String(n) })), st.terms, (v) => { st.terms = v; render(); })),
        h('div#mp-record.formula'),
        h('div.small.muted', 'KINEMATICS.dat gives an expansion to each of the nine fields u v w T P B σzz σxz σyz; FIELDS only switches them on and off.'));
      const input = SC.inputCard('How it is written in the input',
        'A plate with a Lagrange thickness (one B3 sub-element per layer), for the fields switched on above. Highlighted: what the multi-field model adds to a mechanical input.');
      root.append(h('div.grid.stage', panel, toggles), input);

      function updateInput() {
        const fieldsRec = 'FIELDS MECH' + (st.T ? ' THERMO' : '') + (st.P ? ' PIEZO' : '') + (st.S ? ' STRESS' : '');
        const tok = (on) => (on ? 'LE' : 'NONE');
        const kin = `KINEMATIC 1   LE LE LE   ${tok(st.T)} ${tok(st.P)}   NONE   ${tok(st.S)} ${tok(st.S)} ${tok(st.S)}`;
        const mat = ['1  ' + (2 + (st.P ? 2 : 0) + (st.T ? 2 : 0) + (st.T && st.P ? 1 : 0)), ''];
        const matHl = [];
        if (st.P) {
          mat.push('MAT-C  1   127.2D9 80.2D9 84.7D9 0 0 0   80.2D9 127.2D9 84.7D9 0 0 0   84.7D9 84.7D9 117.4D9 0 0 0   0 0 0 23.0D9 0 0   0 0 0 0 23.0D9 0   0 0 0 0 0 23.5D9   7500.0');
          mat.push('Z-EXP  1   0 0 0 0 17.03 0   0 0 0 17.03 0 0   -6.62 -6.62 23.24 0 0 0'); matHl.push(mat.length);
          mat.push('Z-PRM  1   1.503D-8 0 0   0 1.503D-8 0   0 0 1.300D-8'); matHl.push(mat.length);
        } else mat.push('ISO-M  1   7.0D10  0.3  2700.0');
        if (st.T) {
          mat.push('T-EXP  1   2.3D-5'); matHl.push(mat.length);
          mat.push('T-CON  1   237.0'); matHl.push(mat.length);
          mat.push('T-SPC  1   900.0'); matHl.push(mat.length);
        }
        if (st.T && st.P) { mat.push('PIROE  1   0 0 -5.4D-4'); matHl.push(mat.length); }
        mat[0] = `1  ${mat.length - 2}`;
        const bc = ['D-PLANE  1   0 1 0 0    0.0 0.0 0.0'];
        const bcHl = [];
        if (st.P) {
          bc.push('V-PLANE  2   0 0 1 -0.005   100.0'); bcHl.push(bc.length + 2);
          bc.push('V-PLANE  3   0 0 1  0.005     0.0'); bcHl.push(bc.length + 2);
        }
        if (st.T) {
          bc.push('Q-SUN    4   0 0 1   1361.0  0.3'); bcHl.push(bc.length + 2);
          bc.push('Q-CONV   5   0 0 0 0   10.0  0.0'); bcHl.push(bc.length + 2);
        }
        if (st.S) { bc.push('F-PRESS  6   0 0 0 0   1.0E3  TOP'); bcHl.push(bc.length + 2); }
        const conn = ['1', '', 'Q9 1   1 2 3 6 9 8 7 4 5   1  1' + (st.S ? '  RMVT' : '')];
        input.set([
          { name: 'ANALYSIS.dat', text: ['101', '', '1 modes', '', 'MITC', 'MITC', 'NONE', fieldsRec].join('\n'), hl: [8], note: 'The last record chooses the physics that are solved; without it every field expanded in KINEMATICS.dat is solved.' },
          { name: 'KINEMATICS.dat', text: ['1', '', kin, '', '!          u  v  w    T  P    B      σzz σxz σyz'].join('\n'), hl: [3], note: 'Nine tokens per kinematic: u v w T P B σzz σxz σyz. Each field may have its own expansion (page 5).' },
          { name: 'NODES.dat', text: ['9', '', '1  0.0 0.0 0.0  1', '2  0.5 0.0 0.0  1', '…'].join('\n'), hl: [3, 4], note: 'With KINEMATICS.dat the nodes carry the kinematic id instead of the TE/LE token.' },
          { name: 'MATERIAL.dat', text: mat.join('\n'), hl: matHl, note: 'Header: number of materials, number of records. The coupling records refer to the material id (PZT-5H-like data in the piezoelectric case).' },
          { name: 'BC.dat', text: [String(bc.length), ''].concat(bc).join('\n'), hl: bcHl, note: 'Electrodes are planes of prescribed potential; heat loads act on the exposed skin (Level 4, Constraints and loads).' },
          ...(st.S ? [{ name: 'CONNECTIVITY.dat', text: conn.join('\n'), hl: [3], note: 'RMVT elements are marked in the connectivity (page 8).' }] : []),
        ]);
      }

      function render() {
        updateInput();
        const f = [{ k: 'u', name: 'u, v, w', n: 3, cls: 'on-u' }];
        if (st.P) f.push({ k: 'p', name: 'φ', n: 1, cls: 'on-p' });
        if (st.T) f.push({ k: 't', name: 'T', n: 1, cls: 'on-t' });
        if (st.S) f.push({ k: 's', name: 'σzz σxz σyz', n: 3, cls: 'on-c' });
        toggles.querySelector('#mp-record').textContent = 'FIELDS MECH' + (st.T ? ' THERMO' : '') + (st.P ? ' PIEZO' : '') + (st.S ? ' STRESS' : '');
        const dofNode = f.reduce((s, q) => s + q.n * st.terms, 0);

        // block matrix
        const label = (r, c) => {
          const R = f[r].k, C = f[c].k;
          const tab = {
            uu: 'K<sub>uu</sub>', up: 'K<sub>uφ</sub>', ut: 'K<sub>uT</sub>', us: 'K<sub>uσ</sub>',
            pu: 'K<sub>φu</sub>', pp: '−K<sub>φφ</sub>', pt: 'K<sub>φT</sub>', ps: '0',
            tu: '0', tp: '0', tt: 'K<sub>TT</sub>', ts: '0',
            su: 'K<sub>σu</sub>', sp: '0', st: '0', ss: 'K<sub>σσ</sub>',
          };
          return tab[R + C];
        };
        const grid = h('div.bm', { style: { gridTemplateColumns: `70px repeat(${f.length}, minmax(70px, 1fr))` } });
        grid.appendChild(h('div.hdr', ''));
        f.forEach((q) => grid.appendChild(h('div.hdr', q.name)));
        f.forEach((q, r) => {
          grid.appendChild(h('div.hdr', q.name));
          f.forEach((p, c) => {
            const t = label(r, c);
            const cls = t === '0' ? 'off' : r === c ? q.cls : 'on-c';
            grid.appendChild(h('div.' + cls, { html: t }));
          });
        });
        const sym = st.T ? 'non-symmetric (block triangular: the heat problem does not see the strain in a stationary analysis) — one non-symmetric PARDISO factorization'
          : st.P ? 'symmetric and indefinite (−K<sub>φφ</sub>)' : 'symmetric positive definite';
        const key = (st.T ? 'T' : '') + (st.P ? 'P' : '');
        const sup = SUPPORT[key];

        const strainRows = [h('tr', h('td', '1–6'), h('td', 'ε = (εxx, εyy, εzz, γxz, γyz, γxy)'), h('td', 'displacement columns'))];
        if (st.P) strainRows.push(h('tr', h('td', '7–9'), h('td', 'E = −∇φ'), h('td', 'gradient of the potential terms')));
        if (st.T) strainRows.push(h('tr', h('td', '10–12'), h('td', '∇T'), h('td', 'gradient of the temperature terms')));

        const mats = [h('tr', h('td', h('code', 'ISO-M / ORT-M / MAT-C')), h('td', 'elastic stiffness, density'))];
        if (st.P) mats.push(h('tr', h('td', h('code', 'Z-EXP, Z-PRM')), h('td', 'piezoelectric e [C/m²] (3 × 6), permittivity at constant strain')));
        if (st.T) mats.push(h('tr', h('td', h('code', 'T-EXP, T-CON, T-SPC')), h('td', 'expansion α, conductivity k, specific heat (104, 106)')));
        if (st.T && st.P) mats.push(h('tr', h('td', h('code', 'PIROE')), h('td', 'pyroelectric coefficient at zero stress (p_ε = p_σ − e α internally)')));
        const bcs = [h('tr', h('td', h('code', 'D-PLANE, F-POINT, F-PRESS, F-TRACT, G-LOADS, OMEGA')), h('td', 'mechanical constraints and loads'))];
        if (st.P) bcs.push(h('tr', h('td', h('code', 'V-PLANE, V-POINT, V-FLOAT')), h('td', 'electrodes: prescribed, or floating (one unknown potential: open circuit, sensor); charge = last value of F-POINT')));
        if (st.T) bcs.push(h('tr', h('td', h('code', 'T-PLANE, T-POINT, T-CONST, Q-POINT')), h('td', 'prescribed temperature, uniform temperature, heat power')));
        if (st.T) bcs.push(h('tr', h('td', h('code', 'Q-PLANE, Q-SUN, Q-CONV')), h('td', 'heat flux, solar load on the exposed skin (no shadowing), convection')));

        panel.innerHTML = '';
        panel.append(
          h('div.card',
            h('h3', 'Unknowns of one node'),
            h('div.stats', SC.stat(f.reduce((s, q) => s + q.n, 0), 'fields solved'), SC.stat(st.terms, 'terms per field'), SC.stat(dofNode, 'DOF per node')),
            h('div.chips', f.map((q) => Array.from({ length: q.n * st.terms }, (_, i) => h('span.chip', { style: { cursor: 'default' } },
              h('span.k', q.k === 'u' ? ['u', 'v', 'w'][Math.floor(i / st.terms)] : q.k === 's' ? ['σzz', 'σxz', 'σyz'][Math.floor(i / st.terms)] : q.name),
              'τ' + (i % st.terms + 1)))).flat())),
          h('div.grid.two', { style: { marginTop: '16px' } },
            h('div.card', h('h3', 'Coupled system'), grid,
              h('p', { html: `The element matrix is B<sub>Γ</sub><sup>T</sup> M B<sub>Γ</sub> with the blocks of the generalised law side by side: the kernel is the same as for the displacements. The system is <b>${sym}</b>.` }),
              st.P ? h('div.note', { html: 'Modal analysis: the potential has no inertia and is condensed, K* = K<sub>uu</sub> − K<sub>uφ</sub> K<sub>φφ</sub><sup>−1</sup> K<sub>φu</sub>. Grounded electrodes give the short-circuit frequencies, floating ones the open-circuit frequencies (piezoelectric stiffening).' }) : null,
              st.S ? h('div.note.warn', 'RMVT elements (label RMVT in CONNECTIVITY.dat): plates and shells only, NONE or MITC, no temperature or potential, no Poisson correction.') : null),
            h('div.card', h('h3', 'Generalised strain'),
              h('table.t', h('tr', h('th', 'Rows'), h('th', 'Quantity'), h('th', 'From')), strainRows),
              h('h4', 'Materials (MATERIAL.dat)'), h('table.t', mats))),
          h('div.grid.two', { style: { marginTop: '16px' } },
            h('div.card', h('h3', 'Boundary conditions (BC.dat)'), h('table.t', bcs)),
            h('div.card', h('h3', 'Analyses that solve this combination'),
              h('table.t', ANALYSES.map((a, i) => h('tr', h('td', a), h('td', h('span.tag.' + (sup[i] === 'no' ? 'r' : sup[i] === 'yes' ? 'g' : 'b'), sup[i]))))),
              st.T ? h('div.small.muted', { style: { marginTop: '6px' } }, 'In 103 the temperature is a prestress: the static thermal state gives the geometric stiffness of the modes.') : null)));
      }
      render();
    },
  });
})(window.SC);
