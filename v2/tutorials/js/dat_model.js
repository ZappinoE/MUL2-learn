/* MUL2 tutorials - read the input files of a model and draw it.

   TM.parse(files) builds a light model from the .dat texts (NODES,
   CONNECTIVITY, VERSORS, EXP_MESH_nn, EXP_CONN_nn, BC, POSTPROCESSING,
   ANALYSIS, MATERIAL, LAMINATION); TM.draw(view, model, layers) draws the
   layers reached by a tutorial step; TM.drawResults(view, grid, ...) draws
   the field grid of a VTK file (quadratic hexahedra) deformed and coloured.
   Element frames follow the User Guide (Reference systems): beam y = first
   -> last node, z = versor made orthogonal; plate z = normal of the corner
   nodes (Q4 1,2,4; Q9 1,3,7; Q16 1,4,10), x = versor projected. */
'use strict';

(function (global) {
  const SC = global.SC;
  const NN = { B2: 2, B3: 3, B4: 4, CB2: 2, CB3: 3, CB4: 4, Q4: 4, Q9: 9, Q16: 16, S4: 4, S9: 9, S16: 16, T3: 3, T6: 6, Q3: 3, Q6: 6, H8: 8, H27: 27 };
  const FAM = (t) => (/^C?B\d/.test(t) ? 'beam' : /^H/.test(t) ? 'solid' : 'plate');
  const num = (s) => parseFloat(String(s).replace(/[dD]/, 'E'));
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b, s = 1) => [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const n = Math.hypot(...a) || 1; return a.map((c) => c / n); };

  // the records of a file: non-empty lines after the count line, comments removed
  function records(text) {
    const lines = String(text || '').split(/\r?\n/).map((l) => l.replace(/!.*$/, '').trim()).filter(Boolean);
    return lines.slice(1).map((l) => l.split(/\s+/));
  }

  function parse(files) {
    const m = { nodes: new Map(), elems: [], versors: new Map(), exp: {}, bc: [], pnts: [], analysis: {}, materials: [], laminations: [], kins: new Map() };
    // KINEMATICS.dat: KINEMATIC id u v w T P B szz sxz syz
    records(files['KINEMATICS.dat']).forEach((w) => { if (/^KINEMATIC$/i.test(w[0])) m.kins.set(+w[1], w.slice(2, 11)); });
    records(files['NODES.dat']).forEach((w) => {
      if (w.length < 4) return;
      const tok = w.slice(4).join(' ');
      m.nodes.set(+w[0], { id: +w[0], p: [num(w[1]), num(w[2]), num(w[3])], tok, kin: m.kins.size && /^\d+$/.test(tok) ? +tok : null });
    });
    records(files['CONNECTIVITY.dat']).forEach((w) => {
      const type = w[0].toUpperCase(), n = NN[type];
      if (!n) return;
      const ids = w.slice(2, 2 + n).map(Number);
      const rest = w.slice(2 + n).filter((x) => /^\d+$/.test(x)).map(Number);
      const versor = rest.length >= 2 ? rest[0] : 0, section = rest.length >= 2 ? rest[1] : rest[0];
      m.elems.push({ type, id: +w[1], nodes: ids, versor, section, rmvt: /RMVT/i.test(w.join(' ')), fam: FAM(type) });
    });
    records(files['VERSORS.dat']).forEach((w) => { if (/VERSOR/i.test(w[0])) m.versors.set(+w[1], [num(w[2]), num(w[3]), num(w[4])]); });
    Object.keys(files).forEach((fn) => {
      const mm = /^EXP_MESH_(\d+)\.dat$/i.exec(fn);
      if (!mm) return;
      const k = +mm[1];
      const nodes = new Map();
      records(files[fn]).forEach((w) => { if (w.length >= 4) nodes.set(+w[0], [num(w[1]), num(w[2]), num(w[3])]); });
      const cells = records(files[`EXP_CONN_${mm[1]}.dat`]).map((w) => ({ type: w[0].toUpperCase(), id: +w[1], lam: +w[2], nodes: w.slice(3).filter((x) => /^\d+$/.test(x)).map(Number) }));
      m.exp[k] = { nodes, cells };
    });
    records(files['BC.dat']).forEach((w) => {
      const t = w[0].toUpperCase();
      if (t === 'D-PLANE') m.bc.push({ type: t, plane: w.slice(2, 6).map(num), vals: w.slice(6, 9).map((s) => (/^N$/i.test(s) ? null : num(s))), line: w.join(' ') });
      else if (t === 'T-PLANE' || t === 'V-PLANE') m.bc.push({ type: t, plane: w.slice(2, 6).map(num), val: num(w[6]), line: w.join(' ') });
      else if (t === 'F-POINT') m.bc.push({ type: t, p: w.slice(2, 5).map(num), f: w.slice(5, 8).map(num), line: w.join(' ') });
      else m.bc.push({ type: t, line: w.join(' ') });
    });
    records(files['POSTPROCESSING.dat']).forEach((w) => { if (/^PNT$/i.test(w[0])) m.pnts.push({ id: +w[1], p: w.slice(2, 5).map(num) }); });
    const an = String(files['ANALYSIS.dat'] || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    m.analysis = { sol: parseInt(an[0], 10), modes: parseInt(an[1], 10), shear: an.slice(2, 5).map((s) => s.split(/\s+/)[0]) };
    records(files['MATERIAL.dat']).forEach((w) => m.materials.push(w));
    records(files['LAMINATION.dat']).forEach((w) => m.laminations.push(w));
    m.bbox = bbox([...m.nodes.values()].map((n) => n.p));
    return m;
  }

  function bbox(pts) {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    pts.forEach((p) => { for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } });
    return { lo, hi, size: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1 };
  }

  // local frame (rows: element axes in global components)
  function frame(m, e) {
    const P = e.nodes.map((id) => m.nodes.get(id).p);
    const v = m.versors.get(e.versor) || [0, 0, 1];
    if (e.fam === 'beam') {
      const y = unit(sub(P[P.length - 1], P[0]));
      const z = unit(sub(v, y.map((c) => c * dot(v, y))));
      return { x: cross(y, z), y, z };
    }
    if (e.fam === 'plate') {
      const idx = { 4: [0, 1, 3], 9: [0, 2, 6], 16: [0, 3, 9], 3: [0, 1, 2], 6: [0, 1, 2] }[e.nodes.length];
      const z = unit(cross(sub(P[idx[1]], P[idx[0]]), sub(P[idx[2]], P[idx[0]])));
      const x = unit(sub(v, z.map((c) => c * dot(v, z))));
      return { x, y: cross(z, x), z };
    }
    return { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  }

  // points in space of the expansion nodes of every structural node
  function kinematicPoints(m) {
    const out = new Map();
    m.elems.forEach((e) => {
      const F = frame(m, e), ex = m.exp[e.section];
      if (!ex) return;
      e.nodes.forEach((id) => {
        const n = m.nodes.get(id);
        ex.nodes.forEach((c, k) => {
          const p = add(add(add(n.p, F.x, c[0]), F.y, c[1]), F.z, c[2]);
          const key = p.map((q) => Math.round(q * 1e7)).join(',');
          if (!out.has(key)) out.set(key, { p, node: id, sec: k, fam: e.fam });
        });
      });
    });
    return [...out.values()];
  }

  // section extents of an expansion mesh in the element frame
  function extents(m, e) {
    const ex = m.exp[e.section];
    if (!ex) return null;
    const c = [...ex.nodes.values()];
    const r = (k) => [Math.min(...c.map((q) => q[k])), Math.max(...c.map((q) => q[k]))];
    return { x: r(0), y: r(1), z: r(2) };
  }

  /* ------------------------------------------------------------ drawing */
  const COL = { beam: '#638cff', plate: '#22d3ee', solid: '#a78bfa', node: '#e8ecf4', kin: '#facc15', bc: '#f87171', load: '#34d399', pnt: '#f59e42', temp: '#fb923c', volt: '#c084fc' };
  const PLY = ['#638cff', '#f59e42', '#34d399', '#c084fc', '#facc15', '#f87171'];

  // plies of a plate: one slab per line sub-element of the thickness mesh, coloured by lamination
  function drawPlies(v, m, alpha) {
    m.elems.forEach((e) => {
      const ex = m.exp[e.section];
      if (e.fam !== 'plate' || !ex) return;
      const F = frame(m, e), P = e.nodes.map((id) => m.nodes.get(id).p);
      const corners = { 4: [0, 1, 2, 3], 9: [0, 2, 4, 6], 16: [0, 3, 6, 9], 3: [0, 1, 2], 6: [0, 1, 2] }[P.length].map((i) => P[i]);
      ex.cells.forEach((c) => {
        const zs = c.nodes.map((n) => ex.nodes.get(n)[2]), z0 = Math.min(...zs), z1 = Math.max(...zs);
        const col = SC.hex(PLY[(c.lam - 1) % PLY.length]);
        const lo = corners.map((p) => add(p, F.z, z0)), hi = corners.map((p) => add(p, F.z, z1));
        v.poly(lo, col, { alpha }); v.poly(hi, col, { alpha });
        for (let k = 0; k < corners.length; k++) v.poly([lo[k], lo[(k + 1) % corners.length], hi[(k + 1) % corners.length], hi[k]], col, { alpha });
      });
    });
  }

  function drawBody(v, m, alpha) {
    m.elems.forEach((e) => {
      const F = frame(m, e), X = extents(m, e), P = e.nodes.map((id) => m.nodes.get(id).p);
      const col = SC.hex(COL[e.fam]);
      const quad = (q) => v.poly(q, col, { alpha, bias: 0.01 });
      if (e.fam === 'beam' && X) {
        const ring = (p) => [[X.x[0], X.z[0]], [X.x[1], X.z[0]], [X.x[1], X.z[1]], [X.x[0], X.z[1]]].map(([a, b]) => add(add(p, F.x, a), F.z, b));
        const r0 = ring(P[0]), r1 = ring(P[P.length - 1]);
        for (let k = 0; k < 4; k++) quad([r0[k], r0[(k + 1) % 4], r1[(k + 1) % 4], r1[k]]);
        quad(r0); quad(r1);
      } else if (e.fam === 'plate' && X) {
        const corners = { 4: [0, 1, 2, 3], 9: [0, 2, 4, 6], 16: [0, 3, 6, 9], 3: [0, 1, 2], 6: [0, 1, 2] }[P.length].map((i) => P[i]);
        const lo = corners.map((p) => add(p, F.z, X.z[0])), hi = corners.map((p) => add(p, F.z, X.z[1]));
        quad(lo); quad(hi);
        for (let k = 0; k < corners.length; k++) quad([lo[k], lo[(k + 1) % corners.length], hi[(k + 1) % corners.length], hi[k]]);
      } else if (e.fam === 'solid') {
        const C = P.slice(0, 8);
        [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4]].forEach((f) => quad(f.map((i) => C[i])));
      }
    });
  }

  function drawElements(v, m, highlight) {
    m.elems.forEach((e) => {
      const P = e.nodes.map((id) => m.nodes.get(id).p), col = COL[e.fam];
      const hl = highlight && highlight(e);
      const lw = hl ? 3.4 : 2;
      if (e.fam === 'beam') v.polyline(P, hl ? '#facc15' : col, { lw: lw + 1 });
      else if (e.fam === 'plate') {
        const ring = { 4: [0, 1, 2, 3], 9: [0, 1, 2, 3, 4, 5, 6, 7], 16: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 3: [0, 1, 2], 6: [0, 3, 1, 4, 2, 5] }[P.length].map((i) => P[i]);
        v.polyline(ring.concat([ring[0]]), hl ? '#facc15' : col, { lw });
      } else {
        const C = P.slice(0, 8);
        [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([a, b]) => v.line(C[a], C[b], hl ? '#facc15' : col, { lw }));
      }
    });
  }

  function draw(v, m, L) {
    const size = m.bbox.size;
    if (L.plies) drawPlies(v, m, L.plies);
    else if (L.body) drawBody(v, m, L.body);
    if (L.elems) drawElements(v, m, L.hlElem);
    if (L.nodes) {
      m.nodes.forEach((n) => v.point(n.p, L.nodeSize || 3.4, L.hlNode && L.hlNode(n) ? '#facc15' : COL.node,
        { stroke: '#0c1222', bias: -0.04, label: L.nodeLabels ? String(n.id) : null }));
    }
    if (L.kin) {
      // very large models: every n-th expansion point, so that the view stays fluid
      const kp = kinematicPoints(m), every = Math.max(1, Math.ceil(kp.length / 6000));
      kp.forEach((k, i) => { if (i % every === 0) v.point(k.p, kp.length > 6000 ? 1.6 : 2.2, COL.kin, { bias: -0.05 }); });
    }
    if (L.frames) {
      m.elems.forEach((e, i) => {
        if (i % (L.frameEvery || 1)) return;
        const F = frame(m, e), P = e.nodes.map((id) => m.nodes.get(id).p);
        const c = P.reduce((a, p) => add(a, p, 1 / P.length), [0, 0, 0]), s = 0.08 * size;
        v.arrow(c, add(c, F.x, s), '#f87171', { lw: 1.8 }); v.arrow(c, add(c, F.y, s), '#34d399', { lw: 1.8 }); v.arrow(c, add(c, F.z, s), '#638cff', { lw: 1.8 });
      });
    }
    if (L.bc) {
      const kp = kinematicPoints(m);
      m.bc.forEach((b) => {
        if (b.type === 'D-PLANE' || b.type === 'T-PLANE' || b.type === 'V-PLANE') {
          const [A, B, C, D] = b.plane, nrm = Math.hypot(A, B, C) || 1;
          const col = b.type === 'T-PLANE' ? COL.temp : b.type === 'V-PLANE' ? COL.volt : COL.bc;
          // a D-PLANE that fixes only some components (N for the others) is drawn smaller
          const part = b.type === 'D-PLANE' && b.vals.some((q) => q == null);
          kp.forEach((k) => { if (Math.abs(A * k.p[0] + B * k.p[1] + C * k.p[2] + D) / nrm < 1e-6 * size + 1e-9) v.point(k.p, part ? 2.8 : 4, col, { square: true, stroke: '#0c1222', bias: -0.06 }); });
        }
      });
    }
    if (L.loads) {
      m.bc.forEach((b) => {
        if (b.type !== 'F-POINT') return;
        const f = b.f, n = Math.hypot(...f) || 1;
        const maxF = Math.max(...m.bc.filter((q) => q.type === 'F-POINT').map((q) => Math.hypot(...q.f))) || 1;
        const len = 0.18 * size * Math.max(0.25, n / maxF);
        v.arrow(sub(b.p, f.map((c) => c / n * len)), b.p, COL.load, { lw: 2.6 });
      });
    }
    if (L.pnts) m.pnts.forEach((q) => v.point(q.p, 5, COL.pnt, { stroke: '#0c1222', label: 'PNT ' + q.id, labelColor: '#fde68a', bias: -0.08 }));
  }

  /* ------------------------------------------------------------ results */
  const HEX20_FACES = [[[0, 1, 2, 3], [8, 9, 10, 11]], [[4, 5, 6, 7], [12, 13, 14, 15]], [[0, 1, 5, 4], [8, 17, 12, 16]],
    [[1, 2, 6, 5], [9, 18, 13, 17]], [[2, 3, 7, 6], [10, 19, 14, 18]], [[3, 0, 4, 7], [11, 16, 15, 19]]];
  const RC = [[-1, -1], [1, -1], [1, 1], [-1, 1]], RM = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  function seren(r, s) {
    const N = [];
    RC.forEach(([a, b]) => N.push(0.25 * (1 + a * r) * (1 + b * s) * (a * r + b * s - 1)));
    RM.forEach(([a, b]) => N.push(a === 0 ? 0.5 * (1 - r * r) * (1 + b * s) : 0.5 * (1 + a * r) * (1 - s * s)));
    return N;
  }

  /** grid: {points, cells, types, fields}; disp: [[ux,uy,uz]] or null;
      value(i) -> scalar in [-1, 1] or [0, 1] for the colour; scale of the displacement */
  const HEX8_FACES = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  function drawResults(v, grid, disp, scale, colorOf, opts = {}) {
    const P = grid.points;
    const pos = (i) => (disp ? add(P[i], disp[i], scale) : P[i]);
    // large grids: one quadrilateral per face, no curved edges (the painter stays fast)
    const big = grid.cells.length > 300;
    const NS = opts.sub || (big ? 1 : 3);
    const pal = (q) => (opts.palette === 'div' ? SC.diverging(q) : SC.sequential(q));
    grid.cells.forEach((c, ci) => {
      if (grid.types && grid.types[ci] === 12) {                     // 8-node hexahedra (PARA 8)
        HEX8_FACES.forEach((f) => {
          const ids = f.map((k) => c[k]);
          v.poly(ids.map(pos), pal(ids.reduce((s, i) => s + colorOf(i), 0) / 4), { alpha: 1 });
        });
        return;
      }
      if (grid.types && grid.types[ci] !== 25) return;
      HEX20_FACES.forEach(([cor, mid]) => {
        const ids = cor.map((k) => c[k]).concat(mid.map((k) => c[k]));
        const X = ids.map(pos), val = ids.map((i) => colorOf(i));
        const at = (r, s) => { const N = seren(r, s); let p = [0, 0, 0], q = 0; N.forEach((w, k) => { p = add(p, X[k], w); q += w * val[k]; }); return [p, q]; };
        for (let a = 0; a < NS; a++) for (let b = 0; b < NS; b++) {
          const r0 = -1 + 2 * a / NS, r1 = r0 + 2 / NS, s0 = -1 + 2 * b / NS, s1 = s0 + 2 / NS;
          const q = [at(r0, s0), at(r1, s0), at(r1, s1), at(r0, s1)];
          const c4 = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
          v.poly(q.map((x) => x[0]), opts.palette === 'div' ? SC.diverging(c4) : SC.sequential(c4), { alpha: 1 });
        }
      });
      if (opts.edges !== false && !big) {
        // edges of the cell (curved)
        [[0, 1, 8], [1, 2, 9], [2, 3, 10], [3, 0, 11], [4, 5, 12], [5, 6, 13], [6, 7, 14], [7, 4, 15], [0, 4, 16], [1, 5, 17], [2, 6, 18], [3, 7, 19]].forEach(([a, b, mm]) => {
          const pa = pos(c[a]), pb = pos(c[b]), pm = pos(c[mm]), pts = [];
          for (let t = 0; t <= 6; t++) {
            const s = -1 + t / 3;
            const w = [0.5 * s * (s - 1), 0.5 * s * (s + 1), 1 - s * s];
            pts.push([0, 1, 2].map((k) => w[0] * pa[k] + w[1] * pb[k] + w[2] * pm[k]));
          }
          v.polyline(pts, 'rgba(10,16,30,0.55)', { lw: 1, bias: -0.002 });
        });
      }
    });
    if (opts.ghost && !big) {
      grid.cells.forEach((c, ci) => {
        if (grid.types && grid.types[ci] !== 25 && grid.types[ci] !== 12) return;
        [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([a, b]) => v.line(P[c[a]], P[c[b]], 'rgba(139,156,192,0.35)', { lw: 1, dash: [3, 3] }));
      });
    }
  }

  global.TM = { parse, draw, drawResults, kinematicPoints, frame, bbox, COL, PLY };
})(window);
