/* MUL2 capability showcase - multi-dimensional models and NDK assembly.

   Two parts meet at the plane y = 0.  Their unknowns are placed at the
   kinematic nodes (the expansion nodes placed at the structural nodes) and
   joined by the rules of the program (Theoretical Guide, chapters "Node-
   and field-dependent kinematics" and "Multi-dimensional models"):
     - a Lagrange term, a Taylor term 1 and a solid node are VALUES at a
       point: joined with any value at the same point;
     - Taylor terms of order >= 1 are derivatives along the element axes:
       joined only with the same term of an expansion of the same
       dimension and orientation;
     - the first-order term of a shell is the rotation of the node, shared
       by the shells that meet at an edge.
   The joined unknowns become one unknown (an alias of the numbering):
   no multipliers, no constraint equations. */
'use strict';

(function (SC) {
  const h = SC.h, F = SC.fem;
  const A_HALF = 1, C_HALF = 0.25, LEN = 2.4, NEL = 2;
  const COL = { A: '#638cff', B: '#f59e42', J: '#facc15' };
  const KAP = 0.08, T_SHELL = 0.1;              // curvature and drawn thickness of the shells
  const unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); };
  const rk = (p) => p.map((v) => Math.round(v * 1e6)).join(',');

  /* ---------------------------------------------------------- parts */
  function teTerms(N, dim, axisKey) {
    // dim: 'beam' -> monomials of the section; 'plate'/'shell' -> powers of z
    const out = [];
    if (dim === 'beam') {
      F.taylorTerms(N).forEach(([a, b], t) => out.push({ order: a + b, label: F.monoLabel(a, b), dkey: `beam|${axisKey}|${a},${b}` }));
    } else {
      for (let n = 0; n <= N; n++) out.push({ order: n, label: n === 0 ? '1' : F.monoLabel(0, n, 'x', 'ζ'), dkey: `${dim}|${axisKey}|${n}` });
    }
    return out;
  }

  // structural nodes of a strip along y (beam or plate) on one side of the junction
  function stripNodes(side, nx) {
    const ny = 2 * NEL + 1, nodes = [];
    for (let j = 0; j < ny; j++) {
      const y = side * LEN * (side < 0 ? (ny - 1 - j) : j) / (ny - 1);
      if (nx === 1) nodes.push([0, y, 0]);
      else for (let i = 0; i < 3; i++) nodes.push([-A_HALF + i * A_HALF, y, 0]);
    }
    return nodes;
  }

  function makeBeam(side, kin, N, narrow) {
    const nodes = stripNodes(side, 1);
    const elems = [];
    for (let e = 0; e < NEL; e++) elems.push([2 * e, 2 * e + 1, 2 * e + 2]);
    const w = narrow ? A_HALF / 2 : A_HALF;
    const part = { family: 'beam', dim: 1, nodes, elems, w, kin, N,
      name: kin === 'TE' ? `Beam B3, TE ${N}` : `Beam B3, LE Q9 section${narrow ? ' (narrow)' : ''}` };
    part.terms = (j) => {
      const p = nodes[j];
      if (kin === 'TE') {
        return teTerms(N, 'beam', 'y').map((t) => (t.order === 0
          ? { type: 'V', pos: p, label: 'F=1' }
          : { type: 'D', pos: p, key: t.dkey, label: 'F=' + t.label }));
      }
      const out = [];
      [-C_HALF, 0, C_HALF].forEach((z) => [-w, 0, w].forEach((x) => out.push({ type: 'V', pos: [p[0] + x, p[1], p[2] + z], label: `LE (${x},${z})` })));
      return out;
    };
    part.onInterface = (p) => Math.abs(p[1]) < 1e-9;
    part.draw = (v, col, alpha) => drawBox(v, [-w, w], side < 0 ? [-LEN, 0] : [0, LEN], [-C_HALF, C_HALF], col, alpha,
      nodes.filter((_, j) => j % 2 === 0).map((p) => p[1]));
    return part;
  }

  function makePlate(side, kin, N, family) {
    const shellCurve = family === 'shell';
    const nodes = stripNodes(side, 3).map((p) => (shellCurve ? [p[0], p[1], KAP * p[1] * p[1]] : p));
    const elems = [];
    for (let e = 0; e < NEL; e++) {
      const r0 = 2 * e;
      const id = (i, j) => 3 * (r0 + j) + i;
      // Q9 pattern (corner, mid, corner ... centre) on the 3 x 3 grid
      elems.push(F.Q_PATTERN.Q9[1].map(([a, b]) => id(a - 1, b - 1)));
    }
    const shell = family === 'shell';
    const part = { family: shell ? 'shell' : 'plate', dim: 2, nodes, elems, kin, N,
      name: kin === 'TE' ? `${shell ? 'Shell S9' : 'Plate Q9'}, TE ${N} thickness`
        : `${shell ? 'Shell S9 (curved)' : 'Plate Q9'}, LE B3 thickness` };
    part.director = (p) => (shell ? unit([0, -2 * KAP * p[1], 1]) : [0, 0, 1]);
    part.terms = (j) => {
      const p = nodes[j];
      if (kin === 'TE') {
        return teTerms(N, shell ? 'shell' : 'plate', 'z').map((t) => {
          if (t.order === 0) return { type: 'V', pos: p, label: 'F=1' };
          if (shell) return { type: 'SH', n: t.order, pos: p, dir: part.director(p), label: 'q' + t.order };
          return { type: 'D', pos: p, key: t.dkey, label: 'F=' + t.label };
        });
      }
      // Lagrange thickness: values at X + zeta t/2 V (V = nodal director)
      const d = part.director(p);
      return [-1, 0, 1].map((z) => ({ type: 'V', pos: p.map((q, i) => q + z * C_HALF * d[i]), label: `LE ζ=${z}` }));
    };
    part.onInterface = (p) => Math.abs(p[1]) < 1e-9;
    const th = kin === 'LE' ? 2 * C_HALF : T_SHELL;
    part.draw = shell
      ? (v, col, alpha) => drawSheet(v, (a, b) => [a * A_HALF, side * b * LEN, KAP * LEN * LEN * b * b], col, alpha, nodes, part.elems, th)
      : (v, col, alpha) => drawBox(v, [-A_HALF, A_HALF], side < 0 ? [-LEN, 0] : [0, LEN], [-C_HALF, C_HALF], col, alpha, null, nodes);
    if (!shell) part.director = null;
    return part;
  }

  function makeVerticalShell(N, kin = 'TE') {
    // shell in the plane y = 0, above the edge z = 0 (a rib on the edge of the first part)
    const nodes = [];
    for (let j = 0; j <= 2 * NEL; j++) {
      for (let i = 0; i < 3; i++) { const z = LEN * j / (2 * NEL); nodes.push([-A_HALF + i * A_HALF, KAP * z * z, z]); }
    }
    const elems = [];
    for (let e = 0; e < NEL; e++) {
      const id = (i, j) => 3 * (2 * e + j) + i;
      elems.push(F.Q_PATTERN.Q9[1].map(([a, b]) => id(a - 1, b - 1)));
    }
    const part = { family: 'shell', dim: 2, nodes, elems, kin, N, vertical: true,
      name: kin === 'TE' ? `Shell S9, TE ${N}, vertical (edge)` : 'Shell S9, LE B3 thickness, vertical (edge)' };
    part.director = (p) => unit([0, 1, -2 * KAP * p[2]]);
    part.terms = (j) => {
      const p = nodes[j];
      if (kin === 'LE') {
        const d = part.director(p);
        return [-1, 0, 1].map((z) => ({ type: 'V', pos: p.map((q, i) => q + z * C_HALF * d[i]), label: `LE ζ=${z}` }));
      }
      return teTerms(N, 'shell', 'y').map((t) => {
        if (t.order === 0) return { type: 'V', pos: p, label: 'F=1' };
        return { type: 'SH', n: t.order, pos: p, dir: part.director(p), label: 'q' + t.order };
      });
    };
    part.onInterface = (p) => Math.abs(p[2]) < 1e-9;
    part.draw = (v, col, alpha) => drawSheet(v, (a, b) => [a * A_HALF, KAP * LEN * LEN * b * b, b * LEN], col, alpha, nodes, elems,
      kin === 'LE' ? 2 * C_HALF : T_SHELL);
    return part;
  }

  // the nodes are shared (same numbers) only by shells with the same kinematics;
  // Lagrange shells at an edge keep their own nodes (no edge rule for LE)
  const shareNodes = (parts) => parts.every((p) => p.family === 'shell') && parts[0].kin === parts[1].kin
    && !(parts[0].kin === 'LE' && parts.some((p) => p.vertical));

  function makeSolid(side, topo) {
    const ref = F.hexNodes(topo);
    const map = ([r, s, t]) => [r * A_HALF, side * (s + 1) / 2 * LEN / 2, t * C_HALF];
    const nodes = ref.map(map);
    const part = { family: 'solid', dim: 3, nodes, elems: [nodes.map((_, i) => i)], kin: 'S', N: 0, name: `Solid ${topo}` };
    part.terms = (j) => [{ type: 'V', pos: nodes[j], label: 'node' }];
    part.onInterface = (p) => Math.abs(p[1]) < 1e-9;
    part.draw = (v, col, alpha) => drawBox(v, [-A_HALF, A_HALF], side < 0 ? [-LEN / 2, 0] : [0, LEN / 2], [-C_HALF, C_HALF], col, alpha, null, null);
    return part;
  }

  // a curved shell: mid-surface S(a, b), a in [-1, 1], b in [0, 1]; faces at +-T/2 along the normal
  function drawSheet(v, S, col, alpha, nodes, elems, th = T_SHELL) {
    const c = SC.hex(col), NA = 8, NB = 12;
    const nrm = (a, b) => {
      const e = 1e-4, p = S(a, b);
      const da = S(a + e, b).map((q, i) => (q - p[i]) / e), db = S(a, b + e).map((q, i) => (q - p[i]) / e);
      return unit([da[1] * db[2] - da[2] * db[1], da[2] * db[0] - da[0] * db[2], da[0] * db[1] - da[1] * db[0]]);
    };
    const off = (a, b, s) => { const p = S(a, b), n = nrm(a, b); return p.map((q, i) => q + s * th / 2 * n[i]); };
    for (const s of [-1, 1]) {
      for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) {
        const a0 = -1 + 2 * i / NA, a1 = a0 + 2 / NA, b0 = j / NB, b1 = (j + 1) / NB;
        v.poly([off(a0, b0, s), off(a1, b0, s), off(a1, b1, s), off(a0, b1, s)], c, { alpha, bias: 0.02 });
      }
    }
    // rims of the thickness
    [[-1, 0], [1, 0]].forEach(([a]) => {
      for (let j = 0; j < NB; j++) {
        const b0 = j / NB, b1 = (j + 1) / NB;
        v.poly([off(a, b0, -1), off(a, b1, -1), off(a, b1, 1), off(a, b0, 1)], c, { alpha: alpha * 1.4, bias: 0.02 });
      }
    });
    // element edges on the mid-surface (corner rows and columns) and nodal directors
    const lineB = (a, w, dash) => { const pts = []; for (let j = 0; j <= 24; j++) pts.push(S(a, j / 24)); v.polyline(pts, SC.rgb(c, w), { lw: 1, dash }); };
    const lineA = (b, w, dash) => { const pts = []; for (let i = 0; i <= 16; i++) pts.push(S(-1 + i / 8, b)); v.polyline(pts, SC.rgb(c, w), { lw: 1, dash }); };
    [-1, 1].forEach((a) => lineB(a, 0.8)); lineB(0, 0.3, [3, 3]);
    for (let k = 0; k <= 2 * NEL; k++) lineA(k / (2 * NEL), k % 2 ? 0.3 : 0.8, k % 2 ? [3, 3] : null);
    nodes.forEach((p) => {
      // director of the node: the normal of the surface at the node
      let best = null;
      for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2 * NEL; j++) {
        const q = S(-1 + i, j / (2 * NEL)); const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
        if (!best || d < best.d) best = { d, a: -1 + i, b: j / (2 * NEL) };
      }
      const n = nrm(best.a, best.b);
      const L = Math.max(0.32, th / 2 + 0.08);
      v.line(p.map((q, i) => q - L * n[i]), p.map((q, i) => q + L * n[i]), SC.rgb(c, 0.55), { lw: 1 });
    });
  }

  function drawBox(v, X, Y, Z, col, alpha, rings, grid, vertical) {
    const c = SC.hex(col);
    const P = [[X[0], Y[0], Z[0]], [X[1], Y[0], Z[0]], [X[1], Y[1], Z[0]], [X[0], Y[1], Z[0]],
      [X[0], Y[0], Z[1]], [X[1], Y[0], Z[1]], [X[1], Y[1], Z[1]], [X[0], Y[1], Z[1]]];
    [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4]]
      .forEach((f) => v.poly(f.map((i) => P[i]), c, { alpha, bias: 0.02 }));
    [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]
      .forEach(([a, b]) => v.line(P[a], P[b], SC.rgb(c, 0.9), { lw: 1.2 }));
    (rings || []).forEach((y) => {
      const R = [[X[0], y, Z[0]], [X[1], y, Z[0]], [X[1], y, Z[1]], [X[0], y, Z[1]]];
      R.forEach((p, i) => v.line(p, R[(i + 1) % 4], SC.rgb(c, 0.55), { lw: 1 }));
    });
    if (grid) {   // mid-surface element grid of a plate/shell (corner rows/columns)
      const xs = [-A_HALF, 0, A_HALF];
      const along = [...new Set(grid.map((p) => (vertical ? p[2] : p[1])))].sort((a, b) => a - b);
      along.forEach((t, k) => {
        const a = vertical ? [X[0], 0, t] : [X[0], t, 0], b = vertical ? [X[1], 0, t] : [X[1], t, 0];
        v.line(a, b, SC.rgb(c, k % 2 ? 0.25 : 0.6), { lw: 1, dash: k % 2 ? [3, 3] : null });
      });
      xs.forEach((x, k) => {
        const a = vertical ? [x, 0, along[0]] : [x, along[0], 0], b = vertical ? [x, 0, along[along.length - 1]] : [x, along[along.length - 1], 0];
        v.line(a, b, SC.rgb(c, k === 1 ? 0.25 : 0.6), { lw: 1, dash: k === 1 ? [3, 3] : null });
      });
    }
  }

  const A_OPTIONS = [
    { v: 'beamTE', t: 'Beam, Taylor (TE N)' },
    { v: 'beamLE', t: 'Beam, Lagrange Q9 section' },
    { v: 'plateTE', t: 'Plate Q9, Taylor thickness' },
    { v: 'plateLE', t: 'Plate Q9, Lagrange B3 thickness' },
    { v: 'shellTE', t: 'Shell S9, Taylor thickness' },
    { v: 'shellLE', t: 'Shell S9, Lagrange B3 thickness' },
    { v: 'solid27', t: 'Solid H27' },
    { v: 'solid8', t: 'Solid H8' },
  ];
  const B_OPTIONS = [
    { v: 'beamTE', t: 'Beam, Taylor (TE N)' },
    { v: 'beamLE', t: 'Beam, Lagrange Q9 section' },
    { v: 'beamLEn', t: 'Beam, Lagrange Q9, narrow section' },
    { v: 'plateTE', t: 'Plate Q9, Taylor thickness' },
    { v: 'plateLE', t: 'Plate Q9, Lagrange B3 thickness' },
    { v: 'shellTE', t: 'Shell S9, Taylor, coplanar' },
    { v: 'shellV', t: 'Shell S9, Taylor, vertical (edge)' },
    { v: 'shellLE', t: 'Shell S9, Lagrange, smooth continuation' },
    { v: 'shellLEV', t: 'Shell S9, Lagrange, vertical (edge)' },
    { v: 'solid27', t: 'Solid H27' },
  ];
  function make(kind, side, N) {
    switch (kind) {
      case 'shellLE': return makePlate(side, 'LE', 0, 'shell');
      case 'shellLEV': return makeVerticalShell(0, 'LE');
      case 'beamTE': return makeBeam(side, 'TE', N);
      case 'beamLE': return makeBeam(side, 'LE', 0);
      case 'beamLEn': return makeBeam(side, 'LE', 0, true);
      case 'plateTE': return makePlate(side, 'TE', N, 'plate');
      case 'plateLE': return makePlate(side, 'LE', 0, 'plate');
      case 'shellTE': return makePlate(side, 'TE', N, 'shell');
      case 'shellV': return makeVerticalShell(N);
      case 'solid27': return makeSolid(side, 'H27');
      default: return makeSolid(side, 'H8');
    }
  }

  const PRESETS = [
    { t: 'TE 2 ↔ TE 4 beams (NDK)', a: 'beamTE', b: 'beamTE', na: 2, nb: 4 },
    { t: 'LE beam on a solid face', a: 'solid27', b: 'beamLE', na: 2, nb: 2 },
    { t: 'TE beam on a solid', a: 'solid27', b: 'beamTE', na: 2, nb: 2 },
    { t: 'Narrow LE beam on a solid', a: 'solid27', b: 'beamLEn', na: 2, nb: 2 },
    { t: 'Plate LE → beam LE', a: 'plateLE', b: 'beamLE', na: 2, nb: 2 },
    { t: 'Shell edge (rib)', a: 'shellTE', b: 'shellV', na: 1, nb: 1 },
    { t: 'Smooth curved shells', a: 'shellTE', b: 'shellTE', na: 2, nb: 2 },
    { t: 'Beam TE on a shell node', a: 'shellTE', b: 'beamTE', na: 1, nb: 2 },
    { t: 'TE beam on an H8 block', a: 'solid8', b: 'beamTE', na: 2, nb: 2 },
    { t: 'LE shell on a solid', a: 'shellLE', b: 'solid27', na: 2, nb: 2 },
    { t: 'LE shell → LE beam', a: 'shellLE', b: 'beamLE', na: 2, nb: 2 },
    { t: 'Smooth LE shells', a: 'shellLE', b: 'shellLE', na: 2, nb: 2 },
    { t: 'LE shells at an edge', a: 'shellLE', b: 'shellLEV', na: 2, nb: 2 },
    { t: 'LE shell ↔ TE shell', a: 'shellLE', b: 'shellTE', na: 2, nb: 2 },
  ];

  /* ---------------------------------------------------------- assembly */
  function assemble(parts) {
    const gkey = new Map(), gterms = [];
    const local = parts.map((p, pi) => p.nodes.map((pos, j) => p.terms(j).map((t) => {
      // shells share their node (same number): all the thickness terms are common
      const k = t.type === 'V' ? 'V@' + rk(t.pos) : t.type === 'SH' ? `S${t.n}@` + rk(t.pos) : 'D@' + t.key + '@' + rk(t.pos);
      let g = gkey.get(k);
      if (g == null) { g = gterms.length; gkey.set(k, g); gterms.push({ key: k, type: t.type, n: t.n, pos: t.pos, dirs: [], owners: [], labels: [] }); }
      const gt = gterms[g];
      if (t.dir) gt.dirs.push(t.dir);
      if (!gt.owners.some((o) => o.part === pi)) gt.owners.push({ part: pi, node: j });
      gt.labels.push(`${'AB'[pi]}: node ${j + 1}, ${t.label}`);
      return g;
    })));
    // first-order term of shells at an edge (different directors): the rotation of the node
    gterms.forEach((g) => {
      if (g.type !== 'SH') return;
      const kink = g.dirs.some((d) => Math.abs(d[0] * g.dirs[0][0] + d[1] * g.dirs[0][1] + d[2] * g.dirs[0][2]) < Math.cos(40 * Math.PI / 180));
      g.type = g.n === 1 && kink ? 'R' : 'D';
      if (g.type === 'R') g.labels = g.labels.map((s) => s.replace(/q1$/, 'ω (rotation, q1 = ω × V)'));
    });
    const n = 3 * gterms.length;
    const pattern = new Uint8Array(n * n);
    const steps = [];
    parts.forEach((p, pi) => p.elems.forEach((el, ei) => {
      const gs = [...new Set(el.flatMap((j) => local[pi][j]))];
      steps.push({ part: pi, elem: ei, terms: gs });
    }));
    return { gterms, local, n, pattern, steps };
  }

  function fillPattern(asm, upto) {
    asm.pattern.fill(0);
    asm.steps.slice(0, upto).forEach((s) => {
      const bit = s.part === 0 ? 1 : 2;
      for (const a of s.terms) for (const b of s.terms) {
        for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) asm.pattern[(3 * a + i) * asm.n + 3 * b + k] |= bit;
      }
    });
  }

  function verdict(parts, asm) {
    const joined = asm.gterms.filter((g) => g.owners.length > 1);
    const jV = joined.filter((g) => g.type === 'V'), jD = joined.filter((g) => g.type === 'D'), jR = joined.filter((g) => g.type === 'R');
    const free = parts.map((p, pi) => asm.gterms.filter((g) => g.type === 'V' && g.owners.length === 1 && g.owners[0].part === pi && p.onInterface(p.nodes[g.owners[0].node])).length);
    const notes = [];
    let level;
    if (!joined.length) {
      level = 'bad';
      notes.push('<b>Not connected.</b> No unknown of the two parts is the same field at the same point: the model has two independent regions (a static analysis would find rigid-body motions).');
    } else if (jR.length) {
      level = 'ok';
      notes.push(`<b>Rigid edge.</b> The two shells share the ${jV.length} edge nodes. At a kink (normals more than 40° apart) the first-order term of every element is written as the rotation of the node acting on its own director, q<sub>1</sub> = ω × V<sup>e</sup>: displacements and rotations are continuous, without multipliers.`);
    } else if (parts.every((p) => p.family === 'shell' && p.kin === 'TE')) {
      level = 'ok';
      notes.push(`<b>Smooth shell.</b> The shells share the ${jV.length} edge nodes and, the surface being smooth, the same nodal director: all the thickness terms of the node are common, the displacement is continuous through the whole thickness.`);
    } else if (jD.length) {
      level = 'ok';
      notes.push(`<b>Node-dependent kinematics.</b> The ${jV.length + jD.length} common Taylor terms are shared; the terms that exist on one side only stay free. The displacement is continuous when the lower expansion is a subset of the higher one (TE ${Math.min(parts[0].N, parts[1].N)} ⊂ TE ${Math.max(parts[0].N, parts[1].N)}).`);
    } else {
      const pts = jV.map((g) => g.pos);
      let rank = pts.length > 1 ? 1 : 0;
      if (pts.length > 2) {
        const d1 = pts[1].map((v, i) => v - pts[0][i]);
        for (let k = 2; k < pts.length; k++) {
          const d2 = pts[k].map((v, i) => v - pts[0][i]);
          const c = [d1[1] * d2[2] - d1[2] * d2[1], d1[2] * d2[0] - d1[0] * d2[2], d1[0] * d2[1] - d1[1] * d2[0]];
          if (Math.hypot(...c) > 1e-9) { rank = 2; break; }
        }
      }
      if (rank === 0) { level = 'warn'; notes.push('<b>Spherical hinge.</b> Only one point is common: the parts exchange forces, not moments.'); }
      else if (rank === 1) { level = 'warn'; notes.push(`<b>Line of ${pts.length} common points.</b> Forces and the moments about the other axes are transmitted; the rotation about the line is free.`); }
      else { level = 'ok'; notes.push(`<b>${pts.length} common points on a face.</b> Forces and moments are transmitted; the connection is as rich as the common points.`); }
    }
    // partial joint: two meshes of values (Lagrange or solid) that only partly coincide
    if (joined.length && (free[0] || free[1]) && parts.every((p) => p.kin !== 'TE')) {
      notes.push(`<b>Partial joint.</b> ${free[0] ? free[0] + ' interface values of A' : ''}${free[0] && free[1] ? ' and ' : ''}${free[1] ? free[1] + ' interface values of B' : ''} have no partner: those points are free (softer than a conforming mesh).`);
      if (level === 'ok') level = 'warn';
    }
    const fam = parts.map((p) => p.family + ':' + p.kin).join(' ');
    if (/beam:TE/.test(fam) && /(solid|LE)/.test(fam.replace('beam:TE', '')) && jV.length === 1 && !jD.length) {
      notes.push('A Taylor beam on a Lagrange part (or a solid) is connected through the value at its axis node: a hinge, as the program documents.');
    }
    if (parts.every((p) => p.family === 'shell' && p.kin === 'TE')) {
      notes.push('Shells (general, curved elements) are joined by <b>sharing the node numbers</b>: the program does not join their derivative terms by coincidence of positions, so a shared node is required for a rigid joint.');
    }
    const leShell = parts.some((p) => p.family === 'shell' && p.kin === 'LE');
    if (leShell) {
      notes.push('A <b>Lagrange shell</b> has its thickness nodes at X + ζ t/2 V, along the nodal director: they are values of the field, so they join any value at the same point — the nodes of a solid face, the section nodes of a Lagrange beam, the thickness nodes of another Lagrange shell or plate — also without shared node numbers (example 16, fuselage: LE skin, CB3 frames on its inner face, an H27 fitting on its outer face).');
    }
    if (leShell && parts.some((p) => p.vertical)) {
      notes.push('<b>Lagrange shells at an edge.</b> The edge rule (q<sub>1</sub> = ω × V) is a Taylor rule (TE 1–2): with a Lagrange thickness the two walls are joined only at the points they have in common, here the mid-surface line — a hinge about the edge. Do not share the node numbers at a kink: the same thickness values would be placed along two different directors. For a rigid corner use Taylor shells (TE 1–2) at the edge or a solid corner block.');
    } else if (leShell && parts.some((p) => p.kin === 'TE')) {
      notes.push('A Lagrange shell and a Taylor part share only the value at the Taylor node (term 1, the mid-surface): a hinge along the common line, as for beams. Use the same family on both sides, or a Lagrange or solid transition.');
    }
    if (/shell:TE/.test(fam) && /beam:TE/.test(fam)) {
      notes.push('A Taylor beam on a Taylor shell node shares the translation only; the rotations stay independent (the slope of the skin is not suppressed, unlike an order-0 node).');
    }
    if (parts.some((p) => p.kin === 'TE' && p.N === 0) && parts.some((p) => p.dim === 2)) {
      notes.push('Order-0 nodes are junctions between families at <b>isolated</b> nodes only: a row of TE 0 nodes along a skin locks its bending.');
    }
    return { level, notes, joined, jV, jD, jR, free };
  }

  /* ---------------------------------------------------------- section */
  SC.sections.push({
    id: 'multidim',
    title: 'Multi-dimensional models and joints',
    sub: 'Beams, plates, shells and solids in one model',
    kicker: 'Joining strategies',
    lead: 'Choose two models that meet at a plane. MUL2 assembles them on the kinematic nodes: unknowns that are the same field at the same point become one unknown, shells share their nodes. Follow the four steps, play the assembly of the stiffness pattern element by element, and read the input files of the model below.',
    mount(root) {
      const st = { a: 'solid27', b: 'beamLE', na: 2, nb: 2, step: 2, upto: 0, hover: null };
      let parts, asm, ver;
      const view = new SC.View3D('h3d');
      view.yaw = -0.85; view.pitch = 0.38;
      const ov = h('div.overlay', h('span.pill#asm-a', ''), h('span.pill#asm-b', ''));
      const legend = SC.legendSwatches([
        { color: COL.A, text: 'part A' }, { color: COL.B, text: 'part B' },
        { color: COL.J, text: 'joined unknown (one DOF set)', round: true }]);
      view.wrap.append(ov, legend, h('div.hint', 'Drag to rotate · hover the matrix to locate a DOF'));

      const selA = SC.select(A_OPTIONS, st.a, (v) => { st.a = v; rebuild(); });
      const selB = SC.select(B_OPTIONS, st.b, (v) => { st.b = v; rebuild(); });
      const nA = SC.seg([0, 1, 2, 3, 4].map((n) => ({ v: n, t: String(n) })), st.na, (v) => { st.na = v; rebuild(); });
      const nB = SC.seg([0, 1, 2, 3, 4].map((n) => ({ v: n, t: String(n) })), st.nb, (v) => { st.nb = v; rebuild(); });
      const nACtl = SC.control('Taylor order of A', nA), nBCtl = SC.control('Taylor order of B', nB);
      const presets = h('div.chips', PRESETS.map((p) => {
        const b = h('button.chip', p.t);
        b.addEventListener('click', () => {
          Object.assign(st, { a: p.a, b: p.b, na: p.na, nb: p.nb });
          selA.value = p.a; selB.value = p.b; nA.setValue(p.na); nB.setValue(p.nb);
          rebuild();
        });
        return b;
      }));
      const controls = h('div.card',
        h('h3', 'Scenarios'), presets,
        h('h3', { style: { marginTop: '14px' } }, 'Part A (y ≤ 0)'), SC.control('Model', selA), nACtl,
        h('h3', { style: { marginTop: '6px' } }, 'Part B (y ≥ 0)'), SC.control('Model', selB), nBCtl);

      const stepNames = ['Model', 'Kinematic nodes', 'Join', 'Assemble'];
      const stepBar = h('div.steps', stepNames.map((s, i) => {
        const b = h('button.step', h('b', String(i + 1)), s);
        b.addEventListener('click', () => { st.step = i; if (i === 3) play(); else { stopPlay(); st.upto = asm.steps.length; } refresh(); });
        return b;
      }));
      const explain = h('div.card');
      const matrix = SC.canvas2d('', drawMatrix);
      matrix.wrap.style.height = '440px';
      const mInfo = h('div.small.muted', { style: { marginTop: '8px', minHeight: '36px' } });
      const playBtn = h('button.btn', '▶ Play assembly');
      playBtn.addEventListener('click', () => { st.step = 3; play(); refresh(); });
      const matCard = h('div.card', h('div.row', h('h3', { style: { margin: 0 } }, 'Stiffness pattern'), h('div', { style: { textAlign: 'right' } }, playBtn)),
        h('div', { style: { height: '8px' } }), matrix.wrap, mInfo);

      const input = SC.inputCard('How it is written in the input',
        'The two parts written as one input. Node numbers of B follow those of A; parts that only touch are joined by coincidence (default JOIN COINCIDENT), shells share the node numbers of the common edge. Highlighted: the interface.');
      const joints = h('div.card', { style: { marginTop: '16px' } }, h('h3', 'Joining strategies at a glance'),
        h('table.t', h('tr', h('th', 'Joint'), h('th', 'How'), h('th', 'Continuity')),
          [['same family, same expansion', 'shared node', 'full'],
            ['same family, different Taylor orders', 'shared nodes, NDK (page 6)', 'the common terms'],
            ['shells meeting at an edge (box, rib, spar, frame)', 'shared nodes, Taylor order 1–2 (S4/S9/S16)', 'displacement and rotation (ω)'],
            ['beam / plate / solid', 'shared order-0 nodes, isolated', 'translations'],
            ['Lagrange parts of any dimension (section, thickness, solid)', 'kinematic nodes at the same points', 'the field at the common points'],
            ['Taylor and Lagrange', 'kinematic nodes', 'value at the Taylor node (hinge)'],
            ['Taylor parts of different dimension (beam on a shell node)', 'kinematic nodes', 'translations'],
            ['Lagrange shell with a solid, a Lagrange beam, another Lagrange shell', 'thickness nodes (along the director) at the same points', 'the field at the common points'],
            ['Lagrange shells at an edge (kink)', 'no edge rule for LE: only the common points', 'hinge: use TE 1–2 at the edge or a solid corner'],
            ['hierarchical and Lagrange', 'kinematic nodes', 'the vertex values'],
            ['parts with coincident nodes but different numbers', 'kinematic nodes (not for derivative terms of curved shells)', 'as if the nodes were shared']]
            .map((r) => h('tr', r.map((c) => h('td', c))))),
        h('div.note.warn', 'Stringers on a skin: a beam joined at TE 0 nodes along a whole line forces the slope of the skin to zero (several times too stiff): use isolated TE 0 nodes, or model the stringer web as a shell.'),
        h('div.small.muted', 'JOIN NONE in ANALYSIS.dat switches off the split and the joint (only shared node numbers connect, with the historical errors for incompatible expansions).'));
      root.append(h('div.grid.stage', view.wrap, controls), h('div', { style: { height: '14px' } }), stepBar,
        h('div.grid.two', explain, matCard), input, joints);

      function updateInput() {
        const both = shareNodes(parts);
        const ids = [parts[0].nodes.map((_, j) => j + 1), []];
        const nodeLines = [];
        const hlNodes = [];
        parts[0].nodes.forEach((p, j) => nodeLines.push({ id: j + 1, p, part: 0 }));
        let next = parts[0].nodes.length + 1;
        parts[1].nodes.forEach((p, j) => {
          const shared = both ? parts[0].nodes.findIndex((q) => rk(q) === rk(p)) : -1;
          if (shared >= 0) { ids[1].push(shared + 1); return; }
          ids[1].push(next);
          nodeLines.push({ id: next, p, part: 1 });
          next++;
        });
        const tok = (pt) => (pt.kin === 'TE' ? 'TE ' + pt.N : 'LE');
        const nt = [String(nodeLines.length), ''];
        nodeLines.forEach((q) => {
          const pt = parts[q.part];
          nt.push(`${q.id}  ${q.p.map(SC.num).join('  ')}  ${tok(pt)}`);
          if (pt.onInterface(q.p)) hlNodes.push(nt.length);
        });
        const type = (pt) => (pt.family === 'beam' ? 'B3' : pt.family === 'plate' ? 'Q9' : pt.family === 'shell' ? 'S9' : pt.name.split(' ')[1]);
        const vers = (pt) => (pt.family === 'beam' || pt.family === 'solid' ? 1 : 2);
        const ct = ['', ''];
        const hlConn = [];
        let e = 0;
        parts.forEach((pt, pi) => pt.elems.forEach((el) => {
          e++;
          const nn = el.map((j) => ids[pi][j]);
          ct.push(`${type(pt)} ${e}   ${nn.join(' ')}   ${vers(pt)}  ${pi + 1}`);
          if (pi === 1 && both && nn.some((n) => n <= parts[0].nodes.length)) hlConn.push(ct.length);
        }));
        ct[0] = String(e);
        const expFiles = [];
        parts.forEach((pt, pi) => {
          const nn = String(pi + 1).padStart(2, '0');
          let mesh, conn, note;
          const C = pt.family === 'shell' && pt.kin === 'TE' ? T_SHELL / 2 : C_HALF;
          if (pt.family === 'solid') { mesh = ['1', '', '1  0.0  0.0  0.0']; conn = ['1', '', 'S1 1  1  1']; note = 'a solid has the trivial expansion: one node at the origin'; }
          else if (pt.family === 'beam' && pt.kin === 'TE') { mesh = ['4', '', `1  ${SC.num(-pt.w)} 0.0 ${SC.num(-C)}`, `2  ${SC.num(pt.w)} 0.0 ${SC.num(-C)}`, `3  ${SC.num(pt.w)} 0.0 ${SC.num(C)}`, `4  ${SC.num(-pt.w)} 0.0 ${SC.num(C)}`]; conn = ['1', '', 'Q4 1  1   1 2 3 4']; note = 'Taylor section: the mesh is the integration domain'; }
          else if (pt.family === 'beam') {
            mesh = ['9', '']; let k = 0;
            [-C, 0, C].forEach((z) => [-pt.w, 0, pt.w].forEach((x) => mesh.push(`${++k}  ${SC.num(x)} 0.0 ${SC.num(z)}`)));
            conn = ['1', '', 'Q9 1  1   1 2 3 6 9 8 7 4 5']; note = 'Lagrange section: 9 section nodes, each a value of the field';
          } else if (pt.kin === 'TE') { mesh = ['2', '', `1  0.0 0.0 ${SC.num(-C)}`, `2  0.0 0.0 ${SC.num(C)}`]; conn = ['1', '', 'B2 1  1   1 2']; note = 'Taylor thickness: the line is the integration domain (and the thickness of the shell)'; }
          else {
            mesh = ['3', '', `1  0.0 0.0 ${SC.num(-C)}`, '2  0.0 0.0 0.0', `3  0.0 0.0 ${SC.num(C)}`]; conn = ['1', '', 'B3 1  1   1 2 3'];
            note = pt.family === 'shell' ? 'Lagrange thickness: 3 thickness nodes, placed along the director of each shell node (ζ = −1, 0, 1)' : 'Lagrange thickness: 3 thickness nodes';
          }
          expFiles.push({ name: `EXP_MESH_${nn}.dat`, text: mesh.join('\n'), note: `Part ${'AB'[pi]}: ${note}.` });
          expFiles.push({ name: `EXP_CONN_${nn}.dat`, text: conn.join('\n'), note: `Part ${'AB'[pi]}: the sub-element(s) of the expansion mesh.` });
        });
        input.set([
          { name: 'NODES.dat', text: nt.join('\n'), hl: hlNodes, note: both ? 'The edge nodes of B are the nodes of A (same numbers): they are not repeated.' : 'Highlighted: the nodes on the interface. Coincident nodes of A and B keep their own numbers: the program joins their common unknowns.' },
          { name: 'CONNECTIVITY.dat', text: ct.join('\n'), hl: hlConn.length ? hlConn : [], note: '<code>TYPE id nodes… versor section</code>: part A uses the expansion mesh 01, part B the mesh 02. Shells are written S9 (general element: the edge rule needs it).' },
          { name: 'VERSORS.dat', text: '2\n\nVERSOR 1   0 0 1\nVERSOR 2   1 0 0', hl: [], note: 'Beams: the up direction of the section; plates and shells: the 0° direction in the surface.' },
          ...expFiles,
          { name: 'ANALYSIS.dat', text: ['101', '', '10 modes', '', 'MITC', 'MITC', 'NONE', 'JOIN COINCIDENT 1.0E-6'].join('\n'), hl: [8], note: 'Optional: the default joint by coincidence, with the tolerance as a fraction of the model size and a report of the joined DOFs in the log.' },
        ]);
      }

      let timer = null;
      function play() {
        stopPlay();
        st.upto = 0;
        timer = setInterval(() => {
          st.upto++;
          if (st.upto >= asm.steps.length) { st.upto = asm.steps.length; stopPlay(); }
          matrix.redraw(); view.request(); updateExplain();
        }, 750);
      }
      function stopPlay() { if (timer) clearInterval(timer); timer = null; }

      function rebuild() {
        stopPlay();
        const shells = st.a === 'shellTE' && (st.b === 'shellTE' || st.b === 'shellV');
        if (shells) { st.nb = st.na; nB.setValue(st.na); }      // a shared node has one kinematic
        nACtl.style.display = /TE/.test(st.a) ? '' : 'none';
        nBCtl.style.display = /TE|shellV/.test(st.b) && !shells ? '' : 'none';
        parts = [make(st.a, -1, st.na), make(st.b, 1, st.nb)];
        asm = assemble(parts);
        ver = verdict(parts, asm);
        st.upto = asm.steps.length;
        if (st.step === 3) st.step = 2;
        const all = [];
        parts.forEach((p) => p.nodes.forEach((q) => all.push(q)));
        all.push([-1.2, 0, -0.5], [1.2, 0, 0.5]);
        view.fit(all, 1.0);
        refresh();
      }

      function refresh() {
        [...stepBar.children].forEach((b, i) => b.classList.toggle('on', i === st.step));
        ov.querySelector('#asm-a').innerHTML = `<span style="color:${COL.A}">A</span> ${parts[0].name}`;
        ov.querySelector('#asm-b').innerHTML = `<span style="color:${COL.B}">B</span> ${parts[1].name}`;
        updateExplain();
        updateInput();
        matrix.redraw();
        view.request();
      }

      /* -------- 3D */
      view.build = (v) => {
        if (!parts) return;
        const alpha = st.step === 0 ? 0.42 : 0.16;
        parts.forEach((p, pi) => p.draw(v, pi ? COL.B : COL.A, alpha));
        const activeStep = st.step === 3 && st.upto > 0 && st.upto <= asm.steps.length ? asm.steps[st.upto - 1] : null;
        // structural nodes
        parts.forEach((p, pi) => p.nodes.forEach((q, j) => {
          if (st.step >= 1 && p.family === 'solid') return;
          const inEl = activeStep && activeStep.part === pi && p.elems[activeStep.elem].includes(j);
          v.point(q, st.step === 0 ? 4.5 : 3, inEl ? '#ffffff' : (pi ? COL.B : COL.A), { stroke: '#0c1222', bias: -0.02 });
        }));
        if (st.step === 0) return;
        // kinematic nodes
        const hoverG = st.hover;
        asm.gterms.forEach((g, gi) => {
          const joinedT = g.owners.length > 1;
          const pi = g.owners[0].part;
          const col = joinedT && st.step >= 2 ? COL.J : (pi ? COL.B : COL.A);
          const isHover = hoverG === gi;
          const inStep = activeStep && activeStep.terms.includes(gi);
          if (g.type === 'V') {
            v.point(g.pos, joinedT && st.step >= 2 ? 5 : 3.2, col,
              { stroke: '#0c1222', ring: isHover ? '#ffffff' : (inStep ? 'rgba(255,255,255,0.7)' : (joinedT && st.step >= 2 ? 'rgba(250,204,21,0.45)' : null)), bias: -0.05 });
          } else {
            // derivative / rotation terms: small squares stacked above the node
            const k = asm.gterms.filter((q, qi) => qi < gi && q.type !== 'V' && rk(q.pos) === rk(g.pos)).length;
            const p = [g.pos[0], g.pos[1], g.pos[2] + C_HALF + 0.12 + 0.11 * k];
            v.point(p, g.type === 'R' ? 4 : 3, col, { square: true, stroke: '#0c1222', ring: isHover ? '#ffffff' : null, bias: -0.05 });
            if (k === 0) v.line(g.pos, p, 'rgba(139,156,192,0.35)', { lw: 1 });
          }
        });
      };

      /* -------- matrix */
      function drawMatrix(ctx, W, H) {
        if (!asm) return;
        fillPattern(asm, st.step === 3 ? st.upto : asm.steps.length);
        const n = asm.n, S = Math.min(W - 10, H - 10), c = S / n;
        const ox = (W - S) / 2, oy = 5;
        const img = ctx.createImageData(Math.max(1, Math.round(S)), Math.max(1, Math.round(S)));
        const colA = SC.hex(COL.A), colB = SC.hex(COL.B), colJ = SC.hex(COL.J);
        const joinedRow = new Uint8Array(n);
        asm.gterms.forEach((g, gi) => { if (g.owners.length > 1) for (let i = 0; i < 3; i++) joinedRow[3 * gi + i] = 1; });
        const S2 = img.width;
        for (let py = 0; py < S2; py++) {
          const i = Math.min(n - 1, Math.floor(py / S2 * n));
          for (let px = 0; px < S2; px++) {
            const j = Math.min(n - 1, Math.floor(px / S2 * n));
            const v = asm.pattern[i * n + j];
            let col = null;
            if (v === 3) col = colJ; else if (v === 1) col = colA; else if (v === 2) col = colB;
            const o = 4 * (py * S2 + px);
            if (col) { img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255; }
            else if (st.step >= 2 && (joinedRow[i] || joinedRow[j])) { img.data[o] = 60; img.data[o + 1] = 55; img.data[o + 2] = 20; img.data[o + 3] = 255; }
            else { img.data[o] = 12; img.data[o + 1] = 18; img.data[o + 2] = 34; img.data[o + 3] = 255; }
          }
        }
        // putImageData ignores the canvas transform: go through an offscreen canvas
        const tmp = document.createElement('canvas'); tmp.width = img.width; tmp.height = img.height;
        tmp.getContext('2d').putImageData(img, 0, 0);
        ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, W, H);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tmp, ox, oy, S, S);
        ctx.strokeStyle = 'rgba(99,140,255,0.35)'; ctx.strokeRect(ox, oy, S, S);
        if (st.hover != null) {
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
          ctx.strokeRect(ox, oy + 3 * st.hover * c, S, 3 * c); ctx.strokeRect(ox + 3 * st.hover * c, oy, 3 * c, S);
        }
        matrix.geom = { ox, oy, S, c };
      }
      matrix.canvas.addEventListener('mousemove', (e) => {
        if (!matrix.geom) return;
        const r = matrix.canvas.getBoundingClientRect();
        const { ox, oy, S, c } = matrix.geom;
        const x = e.clientX - r.left - ox, y = e.clientY - r.top - oy;
        if (x < 0 || y < 0 || x > S || y > S) { setHover(null); return; }
        setHover(Math.floor(y / c / 3));
      });
      matrix.canvas.addEventListener('mouseleave', () => setHover(null));
      function setHover(g) {
        if (g === st.hover) return;
        st.hover = g;
        if (g == null) mInfo.textContent = 'Hover a row: the unknown is highlighted in 3D.';
        else {
          const t = asm.gterms[g];
          mInfo.innerHTML = `<b>DOF ${3 * g + 1}-${3 * g + 3}</b> (u, v, w) · ${t.type === 'V' ? 'value at a point' : t.type === 'R' ? 'rotation ω of a shell node' : 'Taylor derivative term'}<br>${t.labels.join(' &nbsp;=&nbsp; ')}`;
        }
        matrix.redraw(); view.request();
      }

      /* -------- explanation per step */
      function updateExplain() {
        const nA = 3 * new Set(asm.local[0].flat()).size, nB = 3 * new Set(asm.local[1].flat()).size;
        const nj = 3 * ver.joined.length;
        const out = [];
        if (st.step === 0) {
          out.push(h('h3', '1 · The structural model'));
          out.push(h('p', 'Each part is meshed with its own structural elements and carries its own expansion. In the input they may share node numbers at the junction or simply have nodes at the same points: the result is the same.'));
          out.push(h('table.t', h('tr', h('th', ''), h('th', 'Model'), h('th', 'Nodes'), h('th', 'Elements'), h('th', 'DOF')),
            parts.map((p, i) => h('tr', h('td', h('span.tag.' + 'ab'[i], 'AB'[i])), h('td', p.name), h('td', String(p.nodes.length)),
              h('td', String(p.elems.length)), h('td', String(i ? nB : nA))))));
        } else if (st.step === 1) {
          out.push(h('h3', '2 · Split into kinematic nodes'));
          out.push(h('p', { html: 'The unknowns do not live at the structural nodes but at the <b>kinematic nodes</b>: the expansion nodes placed at each structural node. A structural node used by elements with different expansions is <b>split</b> into one kinematic node per expansion.' }));
          out.push(h('table.t', h('tr', h('th', 'Unknown'), h('th', 'Meaning'), h('th', 'Drawn as')),
            h('tr', h('td', 'Lagrange term, Taylor term 1, solid node'), h('td', 'value of the field at a point'), h('td', '● dot at the point')),
            h('tr', h('td', 'Taylor term of order ≥ 1'), h('td', 'derivative along the element axes'), h('td', '■ square above the node')),
            h('tr', h('td', 'Shell first-order term'), h('td', 'rotation ω of the node'), h('td', '■ larger square'))));
        } else if (st.step === 2) {
          out.push(h('h3', '3 · Join: same field, same point'));
          out.push(h('div.note.' + ver.level, { html: ver.notes[0] }));
          ver.notes.slice(1).forEach((n) => out.push(h('div.note', { html: n })));
          out.push(h('div.stats', SC.stat(ver.jV.length, 'joined values'), SC.stat(ver.jD.length, 'joined derivative terms'), SC.stat(ver.jR.length, 'joined rotations')));
          out.push(h('table.t', h('tr', h('th', 'Unknown'), h('th', 'Joined with')),
            h('tr', h('td', 'Lagrange term / Taylor term 1 / solid'), h('td', 'any value at the same point (1D, 2D, 3D alike)')),
            h('tr', h('td', 'Taylor order ≥ 1'), h('td', 'the same term, same dimension and orientation')),
            h('tr', h('td', 'Shell rotation ω'), h('td', 'the shells meeting at the edge')),
            h('tr', h('td', 'HLE side / internal modes'), h('td', 'the same mode of the same mesh'))));
        } else {
          out.push(h('h3', '4 · Assemble on the joined numbering'));
          const s = st.upto > 0 ? asm.steps[st.upto - 1] : null;
          out.push(h('p', s ? `Adding element ${s.elem + 1} of part ${'AB'[s.part]} (${3 * s.terms.length} DOF): its matrix is scattered into the rows of its unknowns.` : 'Press play: the element matrices are added one by one.'));
          out.push(h('p', { html: 'The joined unknowns are <b>one</b> set of rows: where the blocks of A and B overlap (yellow) the stiffnesses add up. No multipliers and no constraint equations are needed.' }));
        }
        out.push(h('div.stats', SC.stat(nA, 'DOF of A alone'), SC.stat(nB, 'DOF of B alone'), SC.stat(asm.n, `system DOF (−${nj} joined)`)));
        out.push(h('div.small.muted', 'Rows are numbered part by part and node by node for readability; the program uses its own (field-major) numbering, the pattern is a permutation of this one.'));
        explain.innerHTML = '';
        explain.append(...out);
      }

      rebuild();
      return () => stopPlay();
    },
  });
})(window.SC);
