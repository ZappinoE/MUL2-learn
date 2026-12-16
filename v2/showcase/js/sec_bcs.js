/* MUL2 capability showcase - page of Level 4: boundary conditions and loads.

   An editor of BC.dat on a cantilever beam (2 B3 elements, Q9 section of
   0.8 x 1.0). Every record is parsed and applied with the rules of the
   User Guide (Input reference, BC.dat):
     D-PLANE   A B C D ux uy uz : every DOF whose point lies on the plane;
               a Taylor node only if its WHOLE section is on the plane
               (otherwise PARTIAL PLANE CONSTRAINT REQUIRES MPC FOR TE)
     D1PLANE   A B C D n ux uy uz : term n of the Taylor nodes whose axis
               point is on the plane (Lagrange fields: as D-PLANE)
     D-POINT / D-HINGE x y z ux uy uz : a section node, or the axis of a
               Taylor node (term 1)
     F-POINT   x y z Fx Fy Fz : at a section node of a structural node
     F-PRESS / F-TRACT A B C D ... : exposed faces whose centre is on the
               plane (0 0 0 0 = the whole skin)
     G-LOADS g dx dy dz, OMEGA wx wy wz [cx cy cz] : body loads */
'use strict';

(function (SC) {
  const h = SC.h, F = SC.fem;
  const L = 4, BX = 0.4, BZ = 0.5, TOL = 1e-6;
  const ys = [0, 1, 2, 3, 4];
  const sec = []; [-BZ, 0, BZ].forEach((z) => [-BX, 0, BX].forEach((x) => sec.push([x, z])));

  const SCEN = {
    clamp: { t: 'Clamp + tip force', r: ['D-PLANE  1   0 1 0 0    0.0 0.0 0.0', 'F-POINT  2   0.0 4.0 0.0    0.0 0.0 -1000.0'] },
    hinge: { t: 'Simply supported (Taylor)', r: ['D1PLANE  1   0 1 0 0     1   0.0 0.0 0.0', 'D1PLANE  2   0 1 0 -4    1   0.0 N 0.0', 'D1PLANE  3   0 1 0 0     2   N N 0.0', 'F-PRESS  4   0 0 1 -0.5   1.0E4'] },
    sym: { t: 'Symmetry plane z = 0', r: ['D-PLANE  1   0 1 0 0    0.0 0.0 0.0', 'D-PLANE  2   0 0 1 0    N N 0.0'] },
    edge: { t: 'Support on the bottom edge', r: ['D-PLANE  1   0 0 1 0.5   N N 0.0', 'D-PLANE  2   0 1 0 0     0.0 0.0 N', 'G-LOADS  3   9.81  0 0 -1'] },
    spin: { t: 'Clamp + spin', r: ['D-PLANE  1   0 1 0 0    0.0 0.0 0.0', 'OMEGA    2   0 0 100'] },
    bad: { t: 'Typical mistakes', r: ['D-PLANE  1   0 1 0 1    0.0 0.0 0.0', 'F-POINT  2   0.1 4.0 0.0    0.0 0.0 -1000.0'] },
  };

  function parse(line) {
    const w = line.trim().split(/\s+/);
    const num = (s) => (s === 'N' || s === 'n' ? null : parseFloat(String(s).replace(/D/i, 'E')));
    return { type: (w[0] || '').toUpperCase(), w, num };
  }

  SC.sections.push({
    id: 'bcs',
    title: 'Boundary conditions and loads',
    sub: 'Planes, points, pressures and body loads',
    kicker: 'BC.dat',
    lead: 'Constraints are planes and points that select degrees of freedom by their position in space; loads are forces at section nodes, pressures and tractions on the exposed skin, weight and spin. Edit the records: the beam shows what each one selects, with the messages of the program.',
    mount(root) {
      const st = { kin: 'TE', recs: SCEN.clamp.r.slice() };
      const view = new SC.View3D('h3d');
      view.yaw = -0.75; view.pitch = 0.35;
      view.wrap.append(SC.legendSwatches([{ color: '#f87171', text: 'constrained point / node' }, { color: '#22d3ee', text: 'section points', round: true }, { color: '#34d399', text: 'loads' }]));
      const list = h('div');
      const results = h('div');
      const controls = h('div.card', h('h3', 'Model'),
        SC.control('Section expansion', SC.seg([{ v: 'TE', t: 'Taylor TE 2' }, { v: 'LE', t: 'Lagrange Q9' }], st.kin, (v) => { st.kin = v; upd(); })),
        h('h3', { style: { marginTop: '10px' } }, 'Scenarios'),
        h('div.chips', Object.values(SCEN).map((s) => { const b = h('button.chip', s.t); b.addEventListener('click', () => { st.recs = s.r.slice(); upd(true); }); return b; })),
        h('h3', { style: { marginTop: '14px' } }, 'BC.dat records (edit)'), list,
        h('button.btn', { style: { marginTop: '6px' }, onclick: () => { st.recs.push('F-POINT  9   0.0 4.0 0.5    0.0 0.0 -500.0'); upd(true); } }, '+ record'));
      const input = SC.inputCard('How it is written in the input', 'The file built by the editor. The other files of the beam are those of page 3.');
      const ref = h('div.card', { style: { marginTop: '16px' } }, h('h3', 'Records'),
        h('table.t', h('tr', h('th', 'Record'), h('th', 'Effect')),
          [['D-PLANE id A B C D ux uy uz', 'prescribes the components (N = free) on every DOF whose point lies on AX + BY + CZ + D = 0 (note: + D). A Taylor section must lie entirely on the plane'],
            ['D1PLANE id A B C D n ux uy uz', 'only term n of the Taylor nodes whose axis point is on the plane (TERM 1 = hinge); = D-PLANE … TERM n'],
            ['D-POINT / D-HINGE id x y z ux uy uz', 'one point: a Lagrange section node, or the axis of a Taylor node (spherical hinge)'],
            ['F-POINT id x y z Fx Fy Fz [Q]', 'force at a section node of a structural node (Taylor: distributed on the terms by F_τ at the point); optional charge'],
            ['F-PRESS id A B C D p [field] [TOP|BOTTOM]', 'pressure (p > 0 pushes into the body) on the exposed faces whose centre is on the plane; 0 0 0 0 = whole skin'],
            ['F-TRACT id A B C D tx ty tz', 'traction in global components on the same faces'],
            ['G-LOADS id g dx dy dz', 'weight ρ g d/|d|'],
            ['OMEGA id wx wy wz [cx cy cz]', 'centrifugal load of a rotation about the axis through c (no spin softening / gyroscopic matrices)'],
            ['… CURVE k / field', 'time amplitude of 104; spatial field of FIELDS.dat'],
            ['V-PLANE, T-PLANE, Q-SUN, S-PLANE …', 'potential, temperature, heat and mixed-stress records (pages 8 and 9)']]
            .map((r) => h('tr', h('td', h('code', r[0])), h('td', r[1])))));
      root.append(h('div.grid.stage', h('div.grid', view.wrap, h('div.card', h('h3', 'What the records select'), results)), controls), ref, input);
      view.fit([[-0.6, -0.2, -0.8], [0.6, 4.2, 0.8]], 0.85);

      let effects = [];
      function evaluate() {
        effects = st.recs.map((line, ri) => {
          const p = parse(line), w = p.w, n = p.num;
          const eff = { ri, line, type: p.type, cons: [], loads: [], faces: [], msg: '', level: 'ok' };
          const onPlane = (A, B, C, D, pt) => Math.abs(A * pt[0] + B * pt[1] + C * pt[2] + D) < TOL * 10;
          const comps = (a) => ['x', 'y', 'z'].filter((_, i) => a[i] !== null).join('');
          try {
            if (p.type === 'D-PLANE' || p.type === 'D1PLANE') {
              const [A, B, C, D] = w.slice(2, 6).map(Number);
              const term = p.type === 'D1PLANE' ? +w[6] : null;
              const vals = (p.type === 'D1PLANE' ? w.slice(7, 10) : w.slice(6, 9)).map(n);
              let partial = false, count = 0;
              ys.forEach((y, j) => {
                const pts = sec.map(([x, z]) => [x, y, z]);
                const on = pts.map((q) => onPlane(A, B, C, D, q));
                if (st.kin === 'LE') {
                  pts.forEach((q, k) => { if (on[k]) { eff.cons.push({ p: q, c: comps(vals) }); count++; } });
                } else if (term != null) {
                  if (onPlane(A, B, C, D, [0, y, 0])) { eff.cons.push({ p: [0, y, 0], c: comps(vals), node: true, term }); count++; }
                } else if (on.every(Boolean)) { eff.cons.push({ p: [0, y, 0], c: comps(vals), node: true, all: true }); count++; }
                else if (on.some(Boolean)) partial = true;
              });
              if (partial) { eff.level = 'bad'; eff.msg = 'ERROR: PARTIAL PLANE CONSTRAINT REQUIRES MPC FOR TE — the plane cuts a Taylor section.'; }
              else if (!count) { eff.level = 'warn'; eff.msg = 'WARNING: PLANE DID NOT SELECT ANY ACTIVE DOF' + (D !== 0 ? ' (remember: A X + B Y + C Z + D = 0, the plane Y = 1 is 0 1 0 −1)' : ''); }
              else eff.msg = st.kin === 'LE' ? `${count} section points, components ${comps(vals) || 'none'}` :
                term != null ? `term ${term} of ${count} Taylor node(s), components ${comps(vals)}` : `${count} Taylor node(s): all their terms (the constant term to the value, the others to zero)`;
            } else if (p.type === 'D-POINT' || p.type === 'D-HINGE') {
              const q = w.slice(2, 5).map(Number), vals = w.slice(5, 8).map(n);
              const hit = ys.some((y) => (st.kin === 'LE' ? sec.some(([x, z]) => Math.hypot(x - q[0], y - q[1], z - q[2]) < TOL) : Math.hypot(q[0], y - q[1], q[2]) < TOL));
              if (hit) { eff.cons.push({ p: q, c: comps(vals), node: st.kin === 'TE', term: st.kin === 'TE' ? 1 : null }); eff.msg = st.kin === 'TE' ? 'axis point of a Taylor node: term 1 (a spherical hinge)' : 'one section node'; }
              else { eff.level = 'bad'; eff.msg = 'ERROR: D-POINT LOCATION WAS NOT FOUND'; }
            } else if (p.type === 'F-POINT') {
              const q = w.slice(2, 5).map(Number), f = w.slice(5, 8).map(Number);
              const hit = ys.some((y) => sec.some(([x, z]) => Math.hypot(x - q[0], y - q[1], z - q[2]) < TOL));
              if (hit) { eff.loads.push({ p: q, f }); eff.msg = st.kin === 'TE' ? 'section node: the force is projected on the Taylor terms (F_τ at the point)' : 'one section node: the force acts on its DOF'; }
              else { eff.level = 'bad'; eff.msg = 'ERROR: POINT LOAD LOCATION WAS NOT FOUND — the point must be a section node of a structural node.'; }
            } else if (p.type === 'F-PRESS' || p.type === 'F-TRACT') {
              const [A, B, C, D] = w.slice(2, 6).map(Number);
              const all = !A && !B && !C && !D;
              const faces = [];
              for (let e = 0; e < 2; e++) {
                const y0 = 2 * e, y1 = y0 + 2, ym = y0 + 1;
                faces.push({ c: [0, ym, BZ], n: [0, 0, 1], e }, { c: [0, ym, -BZ], n: [0, 0, -1], e }, { c: [BX, ym, 0], n: [1, 0, 0], e }, { c: [-BX, ym, 0], n: [-1, 0, 0], e });
              }
              faces.push({ c: [0, 0, 0], n: [0, -1, 0], end: true }, { c: [0, L, 0], n: [0, 1, 0], end: true });
              eff.faces = faces.filter((fc) => all || onPlane(A, B, C, D, fc.c));
              if (!eff.faces.length) { eff.level = 'warn'; eff.msg = 'WARNING: the record selects no exposed face'; }
              else eff.msg = `${eff.faces.length} exposed face(s)${all ? ' (whole skin)' : ''}; consistent nodal forces`;
              eff.press = p.type === 'F-PRESS';
              eff.t = p.type === 'F-TRACT' ? w.slice(6, 9).map(Number) : null;
            } else if (p.type === 'G-LOADS') {
              const d = w.slice(3, 6).map(Number), nn = Math.hypot(...d) || 1;
              for (let k = 0; k < 8; k++) eff.loads.push({ p: [0, 0.25 + k * 0.5, 0], f: d.map((q) => q / nn * 400) });
              eff.msg = `body force ρ g d/|d| on the whole volume (g = ${w[2]})`;
            } else if (p.type === 'OMEGA') {
              const om = w.slice(2, 5).map(Number), c = w.length > 7 ? w.slice(5, 8).map(Number) : [0, 0, 0];
              for (let k = 0; k <= 8; k++) {
                const q = [0, k * 0.5, 0];
                const r = q.map((v, i) => v - c[i]);
                const wxr = [om[1] * r[2] - om[2] * r[1], om[2] * r[0] - om[0] * r[2], om[0] * r[1] - om[1] * r[0]];
                const b = [-(om[1] * wxr[2] - om[2] * wxr[1]), -(om[2] * wxr[0] - om[0] * wxr[2]), -(om[0] * wxr[1] - om[1] * wxr[0])];
                eff.loads.push({ p: q, f: b.map((x) => -x) });      // drawn as the centrifugal (outward) force
              }
              eff.msg = 'centrifugal body force about the axis through c (here the origin unless given)';
            } else if (!p.type) { eff.level = 'warn'; eff.msg = 'empty line'; }
            else { eff.level = 'warn'; eff.msg = 'record not drawn on this page'; }
          } catch (e) { eff.level = 'bad'; eff.msg = 'cannot read the record'; }
          return eff;
        });
      }

      view.build = (v) => {
        // beam body
        const box = [[-BX, -BZ], [BX, -BZ], [BX, BZ], [-BX, BZ]];
        for (let s = 0; s < 4; s++) {
          const a = box[s], b = box[(s + 1) % 4];
          v.poly([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], L, b[1]], [a[0], L, a[1]]], '#2a3a5e', { alpha: 0.3 });
        }
        [0, 2, 4].forEach((y) => box.forEach((p, i) => v.line([p[0], y, p[1]], [box[(i + 1) % 4][0], y, box[(i + 1) % 4][1]], 'rgba(139,156,192,0.5)', { lw: 1 })));
        v.line([0, -0.3, 0], [0, L + 0.3, 0], 'rgba(139,156,192,0.45)', { dash: [4, 4] });
        ys.forEach((y) => {
          sec.forEach(([x, z]) => v.point([x, y, z], 2.3, st.kin === 'LE' ? '#22d3ee' : 'rgba(34,211,238,0.45)', { bias: -0.03 }));
          v.point([0, y, 0], 3.6, '#a78bfa', { stroke: '#0c1222', bias: -0.04 });
        });
        effects.forEach((eff) => {
          eff.cons.forEach((c) => {
            if (c.node && c.all) {
              sec.forEach(([x, z]) => v.point([x, c.p[1], z], 4, '#f87171', { square: true, stroke: '#0c1222', bias: -0.06 }));
            } else v.point(c.p, c.node ? 6 : 4.5, '#f87171', { square: true, stroke: '#0c1222', bias: -0.07, label: c.term ? `term ${c.term}: ${c.c}` : null });
          });
          eff.loads.forEach((ld) => {
            const n = Math.hypot(...ld.f) || 1, s = 0.6 / n;
            const a = ld.p.map((q, i) => q - ld.f[i] * s);
            v.arrow(a, ld.p, '#34d399', { lw: 2 });
          });
          eff.faces.forEach((fc) => {
            const d = eff.press ? fc.n.map((q) => -q) : (eff.t ? (() => { const m = Math.hypot(...eff.t) || 1; return eff.t.map((q) => q / m); })() : fc.n);
            const start = fc.c.map((q, i) => q - 0.45 * d[i] + (eff.press ? 0.45 * 0 : 0));
            const base = eff.press ? fc.c.map((q, i) => q + 0.5 * fc.n[i]) : fc.c;
            v.arrow(base, base.map((q, i) => q + 0.4 * d[i]), '#34d399', { lw: 2 });
            void start;
          });
        });
      };

      function upd(rebuildList) {
        if (rebuildList || !list.childElementCount) {
          list.innerHTML = '';
          st.recs.forEach((r, i) => {
            const inp = h('input.recin', { type: 'text', value: r, spellcheck: 'false' });
            inp.addEventListener('input', () => { st.recs[i] = inp.value; upd(); });
            const del = h('button.btn', { title: 'remove', onclick: () => { st.recs.splice(i, 1); upd(true); } }, '×');
            list.appendChild(h('div.recrow', inp, del));
          });
        }
        evaluate();
        results.innerHTML = '';
        effects.forEach((e) => results.appendChild(h('div.note.' + e.level, h('code', e.line.trim().split(/\s+/).slice(0, 2).join(' ')), ' — ', h('span', e.msg))));
        input.set([{ name: 'BC.dat', text: [String(st.recs.length), ''].concat(st.recs).join('\n'), hl: effects.map((e, i) => (e.level === 'bad' ? i + 3 : -1)).filter((x) => x > 0), note: 'First line: the number of records. Highlighted: the records that stop the run.' }]);
        view.request();
      }
      upd(true);
    },
  });
})(window.SC);
