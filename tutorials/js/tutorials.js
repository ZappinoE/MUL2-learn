/* MUL2 tutorials - the pages.

   #             the list of the tutorials
   #<id>/<k>     step k of the tutorial of example <id>
   #sp/<id>/<k>  chapter k of the special section <id> (js/special.js)
   The model is rebuilt from the real input files of the example (TM.parse)
   and drawn up to the layers of the step; the last steps show the run and
   the results (packaged by TOOLS/tutorial_data.py, or computed live when
   the page is served by run_interface.ps1). */
'use strict';

(function () {
  const h = SC.h;
  // the list of the examples (data/index.js); every example is a file of its own
  // (data/ex/<id>.js), loaded with a script tag when its tutorial is opened
  const INDEX = window.TUT_INDEX || [];
  const num = (id) => id.slice(0, 2);
  const loading = {};
  function loadEx(id) {
    const have = () => (window.TUT_EX || {})[id];
    if (have()) return Promise.resolve(have());
    if (!loading[id]) {
      loading[id] = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = `data/ex/${id}.js`;
        s.onload = () => (have() ? resolve(have()) : reject(new Error('no data for ' + id)));
        s.onerror = () => { delete loading[id]; reject(new Error('data/ex/' + id + '.js not found')); };
        document.head.appendChild(s);
      });
    }
    return loading[id];
  }
  const TXT = window.TUT_CONTENT;
  const root = document.getElementById('tut-body');
  const live = {};                     // results of live runs, per example
  let cleanup = null;

  const STEPS = [
    { key: 'problem', title: 'The problem' },
    { key: 'analysis', title: 'ANALYSIS.dat — what to solve' },
    { key: 'material', title: 'MATERIAL.dat, LAMINATION.dat — what it is made of' },
    { key: 'nodes', title: 'NODES.dat — the structural nodes' },
    { key: 'conn', title: 'CONNECTIVITY.dat, VERSORS.dat — the elements' },
    { key: 'exp', title: 'EXP_MESH_01, EXP_CONN_01 — the expansion' },
    { key: 'bc', title: 'BC.dat — supports and loads' },
    { key: 'post', title: 'POSTPROCESSING.dat — what to write' },
    { key: 'run', title: 'Run MUL2' },
    { key: 'results', title: 'Results' },
  ];

  const GENERIC = {
    analysis: 'Record 1 is the analysis: <b>101</b> linear static (103 free vibration, 104 transient, 105 buckling, 106 frequency response, 108 nonlinear). Record 2 is the number of modes (read by the modal analyses only). Records 3, 4, 5: the treatment of shear locking for beams, plates and solids — <code>MITC</code> uses assumed strains, locking-free.',
    material: 'The header <code>1 1</code> says: one material, one record. <code>ISO-M id E ν ρ</code> is an isotropic material (Pa, –, kg/m³). <code>LAM2 1 1 0.0 0.0</code> defines lamination 1 = material 1 with zero angles: the sub-elements of the section (or thickness) refer to laminations, not to materials directly.',
    post: 'Field output and points: see the records on the right.',
  };

  function ex(id) { return (window.TUT_EX || {})[id]; }
  function txt(id, key) {
    const t = TXT[id] || {};
    if (t[key]) return t[key];
    // same file as tutorial 1: same explanation
    const base = TXT['01_beam_te2_static'];
    if (base[key] && sameFiles(id, '01_beam_te2_static', key)) return 'As in tutorial 1. ' + base[key];
    return GENERIC[key] || '';
  }
  function sameFiles(a, b, key) {
    const names = { conn: ['CONNECTIVITY.dat', 'VERSORS.dat'], exp: ['EXP_MESH_01.dat', 'EXP_CONN_01.dat'], post: ['POSTPROCESSING.dat'] }[key] || [];
    return names.length && ex(a) && ex(b) && names.every((n) => ex(a).files[n] === ex(b).files[n]);
  }

  /* ------------------------------------------------------------ list */
  function showList() {
    root.innerHTML = '';
    const SP = window.TUT_SPECIAL;
    root.append(
      h('div.tut-hero', h('h1', 'Tutorials'),
        h('p.lead', 'Special sections on one theme, then one tutorial for every example of the distribution.')),
      SP ? SP.list() : '',
      h('div.kicker', { style: { margin: '4px 0 10px' } }, 'Tutorials on the examples'),
      h('div.tut-hero.sp-sub',
        h('p.lead', 'Each tutorial builds one example of the distribution file by file, in the order a model is written: what every record means, the model growing in 3D, then the run and the results compared with the theory. The files are the real ones (examples folder of the distribution).')),
      h('div.cards', INDEX.map((e) => {
        const t = TXT[e.id] || {};
        return h('a.card.pick.tut-card', { href: `#${e.id}/0` },
          h('div.row', h('span.code', num(e.id)), h('span.tag.' + (t.level === 'Beginner' ? 'g' : 'b'), t.level || '')),
          h('h2', t.title || e.id), h('p.muted', t.short || ''),
          h('table.t', h('tr', h('th', 'Analysis'), h('td', t.kind || String(e.sol))), h('tr', h('th', 'Model'), h('td', t.model || '')), h('tr', h('th', 'Unknowns'), h('td', String(e.dof)))),
          h('div.small.muted', { style: { marginTop: '8px' } }, 'You will learn: ' + (t.learn || []).join(' · ')));
      })),
      h('div.note', { style: { marginTop: '18px' } }, 'Every example of the distribution folder has a tutorial, from the first beam to the nonlinear, thermal and piezoelectric analyses, the fuselage section and the sandwich plate; the Introduction to MUL2 explains every feature.'));
  }

  /* ------------------------------------------------------------ tutorial */
  function showTutorial(id, k) {
    const E = ex(id);
    if (!E) { showList(); return; }
    const T = TXT[id] || {};
    const model = TM.parse(E.files);
    const step = STEPS[k];
    root.innerHTML = '';

    const view = new SC.View3D('tut3d');
    view.yaw = -0.75; view.pitch = 0.35;
    const lo = model.bbox.lo, hi = model.bbox.hi, pad = 0.12 * model.bbox.size;
    view.fit([[lo[0] - pad, lo[1] - pad, lo[2] - pad], [hi[0] + pad, hi[1] + pad, hi[2] + pad]], 0.72);
    const legend = h('div');
    view.wrap.append(legend, h('div.hint', 'Drag to rotate · wheel to zoom · double-click to reset'));
    const explain = h('div.card');
    const input = SC.inputCard('The input file of this step', null);
    const extra = h('div');

    const top = h('div.tut-top',
      h('a.btn', { href: '#' }, '← All tutorials'),
      h('div.tut-title', h('div.kicker', `Tutorial ${num(id)} · ${T.kind || ''}`), h('h1', T.title || id)));
    const nav = h('div.pager',
      k > 0 ? h('a.btn', { href: `#${id}/${k - 1}` }, '← ' + STEPS[k - 1].title) : h('span'),
      k < STEPS.length - 1 ? h('a.btn.primary', { href: `#${id}/${k + 1}` }, STEPS[k + 1].title + ' →') : h('a.btn.primary', { href: '#' }, 'All tutorials →'));
    root.append(top, h('div.tut-grid', h('div.tut-main', h('div.tut-stepname', `Step ${k + 1} of ${STEPS.length} · ${step.title}`), view.wrap, extra, explain, input, nav)));

    const res = live[id] || E.results;
    const L = layersOf(step.key, model);
    legend.innerHTML = '';
    legend.appendChild(legendOf(step.key, model));
    let stopAnim = null;
    // the results own the legend: the colour bar of the field drawn
    if (step.key === 'results') stopAnim = setupResults(view, model, res, extra, live[id] ? 'live' : 'packaged', E, legend);
    else view.build = (v) => TM.draw(v, model, L);
    if (step.key === 'run') extra.appendChild(h('div.card.tut-run', h('div.small.muted', 'MUL2 is not run on these public pages: the Results step shows the results packaged with the example.')));

    // explanation
    explain.innerHTML = '';
    const html = step.key === 'problem' ? T.problem : step.key === 'results' ? '' : step.key === 'run' ? runText(E) : txt(id, step.key);
    explain.append(h('h3', step.title));
    if (html) explain.append(h('p', { html }));
    if (step.key === 'problem') explain.append(h('h4', 'You will learn'), h('ul', (T.learn || []).map((l) => h('li', l))),
      h('div.small.muted', T.model || ''));
    if (step.key === 'results') {
      const R = T.results ? T.results(res) : { rows: [], text: '' };
      explain.append(resultTable(R.rows), h('p', R.text || ''));
      // curves along lines of PNT points: right below the 3D view
      (R.charts || []).filter((c) => c.series.some((s) => s.pts.length > 1)).forEach((c) => {
        const ch = chart(c.series, c);
        extra.append(h('div.card', h('h4', { style: { margin: '0 0 8px' } }, c.title), ch.wrap, c.note ? h('div.small.muted', { style: { marginTop: '6px' } }, c.note) : ''));
      });
    }
    // files of the step
    input.set(filesOf(step.key, E, res));
    view.request();
    cleanup = () => { if (stopAnim) stopAnim(); view.stopAnimation(); };
  }

  // a laminate: a plate whose thickness mesh has sub-elements with different laminations
  const laminate = (m) => m.elems.some((e) => e.fam === 'plate' && m.exp[e.section] && new Set(m.exp[e.section].cells.map((c) => c.lam)).size > 1);
  function layersOf(key, m) {
    const few = m.nodes.size <= 20;
    switch (key) {
      case 'problem': return { body: 0.55, bc: true, loads: true };
      case 'analysis': return { body: 0.55 };
      case 'material': return laminate(m) ? { plies: 0.8 } : { body: 0.55 };
      case 'nodes': return { body: 0.1, nodes: true, nodeLabels: few, nodeSize: 4 };
      case 'conn': return { body: 0.08, elems: true, nodes: m.nodes.size <= 200, nodeSize: 2.6, frames: m.elems.length <= 40, frameEvery: m.elems.length > 4 ? 3 : 1, hlElem: m.elems.some((e) => e.rmvt) ? (e) => e.rmvt : (e) => e === m.elems[0] };
      case 'exp': return { body: 0.12, elems: true, kin: true };
      case 'bc': return { body: 0.12, elems: true, bc: true, loads: true };
      case 'post': return { body: 0.15, elems: true, pnts: true };
      default: return { body: 0.35, elems: true };
    }
  }
  function legendOf(key, m) {
    const fam = [...new Set(m.elems.map((e) => e.fam))];
    const items = fam.map((f) => ({ color: TM.COL[f], text: f + ' elements' }));
    if (key === 'nodes' || key === 'conn') items.push({ color: TM.COL.node, text: 'structural nodes', round: true });
    if (key === 'conn') items.push({ color: '#f87171', text: 'local x' }, { color: '#34d399', text: 'local y' }, { color: '#638cff', text: 'local z' });
    if (key === 'exp') items.push({ color: TM.COL.kin, text: 'expansion nodes placed in space', round: true });
    if (key === 'bc' || key === 'problem') {
      items.push({ color: TM.COL.bc, text: 'constrained points' });
      if (m.bc.some((b) => b.type === 'T-PLANE')) items.push({ color: TM.COL.temp, text: 'prescribed temperature' });
      if (m.bc.some((b) => b.type === 'V-PLANE')) items.push({ color: TM.COL.volt, text: 'prescribed potential' });
      if (m.bc.some((b) => b.type === 'F-POINT')) items.push({ color: TM.COL.load, text: 'loads' });
    }
    if (key === 'material' && laminate(m)) {
      return SC.legendSwatches(m.laminations.map((w) => ({ color: TM.PLY[(+w[1] - 1) % TM.PLY.length], text: `lamination ${w[1]}: material ${w[2]}, angle_z ${(+String(w[4]).replace(/d/i, 'e')).toFixed(0)}°` })));
    }
    if (key === 'post') items.push({ color: TM.COL.pnt, text: 'PNT points', round: true });
    return SC.legendSwatches(items);
  }

  function filesOf(key, E, res) {
    const f = E.files;
    const all = (name, note) => ({ name, text: f[name] || '', hl: /\S/, note });
    const extraAnalysis = { 'TIME_RESP.dat': 'Time window, number of steps, output every n, then the time loads (amplitudes) and options.', 'FREQ_RESP.dat': 'First and last frequency [Hz], number of steps, output every n, options (damping).', 'NL_INFO.dat': 'Technique (1 load control, 2 arc length), load steps, iterations per step, tolerance, output every n.' };
    switch (key) {
      case 'problem': return [{ name: 'README.md', text: E.readme, hl: [], note: 'The README of the example in the distribution.' }];
      case 'analysis': return [{ name: 'ANALYSIS.dat', text: f['ANALYSIS.dat'], hl: [1, 3, 5, 6, 7], note: 'Records: analysis, number of modes, shear treatment of beams, plates, solids.' }]
        .concat(Object.keys(extraAnalysis).filter((n) => f[n]).map((n) => all(n, extraAnalysis[n])));
      case 'material': return [all('MATERIAL.dat', 'Header: number of materials, number of records.'), all('LAMINATION.dat', '<code>LAM2 id material angle_y angle_z</code>.')];
      case 'nodes': return (f['KINEMATICS.dat']
        ? [{ name: 'NODES.dat', text: f['NODES.dat'], hl: /\s\d+\s*$/, note: 'First line: the number of nodes. Then <code>id X Y Z kinematic</code>: the last number points to a record of KINEMATICS.dat.' },
          all('KINEMATICS.dat', '<code>KINEMATIC id u v w T P B σzz σxz σyz</code>: the expansion of every field (TE n, LE, HLE, NONE).')]
        : [{ name: 'NODES.dat', text: f['NODES.dat'], hl: /(TE|LE)\s+\d+\s*$/, note: 'First line: the number of nodes. Then <code>id X Y Z expansion</code>.' }])
        .concat(f['DIRECTORS.dat'] ? [{ name: 'DIRECTORS.dat', text: f['DIRECTORS.dat'], hl: [], note: 'Optional: <code>node dx dy dz</code>, the exact director (normal) of shell nodes; without it the program averages the normals of the elements at the node.' }] : []);
      case 'conn': return [/RMVT/.test(f['CONNECTIVITY.dat'])
        ? { name: 'CONNECTIVITY.dat', text: f['CONNECTIVITY.dat'], hl: /RMVT/, note: 'Highlighted: the elements with the word RMVT (yellow in 3D), the mixed elements.' }
        : { name: 'CONNECTIVITY.dat', text: f['CONNECTIVITY.dat'], hl: [3], note: 'Highlighted: element 1 (yellow in 3D).' }, all('VERSORS.dat', '<code>VERSOR id vx vy vz</code>.')];
      case 'exp': return Object.keys(f).filter((n) => /^EXP_(MESH|CONN)_\d+\.dat$/i.test(n)).sort((a, b) => a.slice(-6).localeCompare(b.slice(-6)) || a.localeCompare(b))
        .map((n) => all(n, /MESH/i.test(n) ? 'Local coordinates x, y, z of the expansion nodes, measured from the structural node in the element frame.' : '<code>TYPE id lamination nodes…</code>'));
      case 'bc': return [all('BC.dat', 'First line: the number of records.')];
      case 'post': return [all('POSTPROCESSING.dat', 'First line: the number of records.')];
      case 'run': return [{ name: 'REPORT/MUL2_run.log', text: res.log || '', hl: /DOF|ARPACK|SOLUTION|WRITTEN/, note: 'The log of the run (the console shows the same stages).' }];
      default: {
        const out = [];
        if (res.points && res.points.length) {
          const tv = res.points.some((p) => p.T != null && (p.T || p.V));
          out.push({ name: 'POST_POINT.dat (extract)', text: ['  ID        X          Y          Z            U_X            U_Y            U_Z        SIG_YY(GLB)' + (tv ? '           DT          VOLT' : '')]
            .concat(res.points.map((p) => `  ${p.id}  ${p.x.map((q) => q.toFixed(6).padStart(10)).join(' ')}  ${p.u.map((q) => q.toExponential(4).padStart(13)).join(' ')}  ${p.sig_glb[1].toExponential(4).padStart(13)}` + (tv ? `  ${(p.T || 0).toExponential(4).padStart(12)}  ${(p.V || 0).toExponential(4).padStart(12)}` : ''))).join('\n'), hl: [2], note: 'Columns 1, 5–7, 11–13 and 33' + (tv ? ', 38 (temperature) and 39 (potential)' : '') + ' of STATIC/POST_POINT.dat (42 columns in all: see the Introduction, appendix on post-processing).' });
        }
        if (res.freq) out.push({ name: 'DYNAMIC/FREQUENCIES.dat', text: res.freq.map((q, i) => `  Frequency  ${i + 1}:   ${q.toExponential(9)}`).join('\n'), hl: [1], note: 'Frequencies in Hz.' });
        if (res.factors) out.push({ name: 'DYNAMIC/BUCKLING_FACTORS.dat', text: res.factors.map((q, i) => `  LoadFactor  ${i + 1}:   ${q.toExponential(9)}`).join('\n'), hl: [1], note: 'Load factors λ in ascending order: the critical load is λ times the load of BC.dat.' });
        if (res.hist) {
          const [pid, rows] = Object.entries(res.hist)[0];
          const sol = TM.parse(E.files).analysis.sol;
          const pick = rows.length > 24 ? rows.filter((_, i) => i % Math.ceil(rows.length / 24) === 0 || i === rows.length - 1) : rows;
          out.push({ name: 'DYNAMIC/TIME_HISTORY.dat (extract)', text: [`  ${sol === 108 ? 'LOAD FACTOR' : '       TIME'}   ID            U_X            U_Y            U_Z`]
            .concat(pick.map((r) => `  ${r[0].toExponential(4).padStart(11)}  ${pid.padStart(3)}  ${r.slice(1, 4).map((q) => q.toExponential(4).padStart(13)).join(' ')}`)).join('\n'), hl: [], note: `One row per saved step and point: ${sol === 108 ? 'the first column is the load factor λ' : 'the time'}, then the columns of POST_POINT.dat (displacements shown here).${pick.length < rows.length ? ` ${pick.length} of ${rows.length} rows.` : ''}` });
        }
        if (res.fresp) {
          const [pid, rows] = Object.entries(res.fresp)[0];
          const pick = rows.filter((_, i) => i % Math.ceil(rows.length / 24) === 0 || i === rows.length - 1);
          out.push({ name: 'DYNAMIC/FREQ_HISTORY.dat (extract)', text: ['   FREQ[HZ]   ID         RE(UZ)         IM(UZ)          |UZ|']
            .concat(pick.map((r) => `  ${r[0].toExponential(4).padStart(10)}  ${pid.padStart(3)}  ${r[5].toExponential(4).padStart(13)}  ${r[6].toExponential(4).padStart(13)}  ${Math.hypot(r[5], r[6]).toExponential(4).padStart(12)}`)).join('\n'), hl: [], note: `Real and imaginary parts of u_x, u_y, u_z, T, V for every frequency and point (u_z and its modulus shown). ${pick.length} of ${rows.length} rows.` });
        }
        return out;
      }
    }
  }

  function runText(E) {
    return `In a command prompt, in the folder of the distribution: <code>mul2 examples\\${E.id}</code>. MUL2 reads the INPUT folder, numbers the unknowns (<b>${E.results.dof} DOF</b>), assembles, applies constraints and loads, solves and writes STATIC/, DYNAMIC/ and REPORT/ next to INPUT. The log below is the one of this example.`;
  }

  // rows: [quantity, MUL2, reference value, label, reference key(s) of SC.REFS]
  function resultTable(rows) {
    if (!rows || !rows.length) return h('span');
    const num = SC.refNumbers(rows.map((r) => r[4]));
    return h('div', h('table.t.res', h('tr', h('th', 'Quantity'), h('th', 'MUL2'), h('th', 'Reference'), h('th', ''), h('th', 'Difference')),
      rows.map(([q, a, b, lab, refs]) => h('tr', h('td', q), h('td.mono', fmtv(a)), h('td.mono', fmtv(b)), h('td.small', lab, SC.refMark(num, refs)),
        h('td.mono', a != null && b ? ((a - b) / b * 100 >= 0 ? '+' : '') + ((a - b) / b * 100).toFixed(2) + ' %' : '–')))),
    SC.refList(num));
  }
  const fmtv = (v) => (v == null || !isFinite(v) ? '–' : Math.abs(v) < 0.01 || Math.abs(v) >= 1e5 ? v.toExponential(4) : String(+v.toPrecision(5)));

  /* ------------------------------------------------------------ results 3D */
  /* a small x-y chart on a canvas: series [{pts: [[x, y]], color, label, dash}] */
  function chart(series, o) {
    const c = SC.canvas2d('', draw);
    c.wrap.style.height = (o.height || 260) + 'px';
    function draw(ctx, W, H) {
      ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, W, H);
      const pad = { l: 64, r: 16, t: 14, b: 34 };
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      series.forEach((s) => s.pts.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }));
      if (o.y0 != null) y0 = Math.min(y0, o.y0);
      const sy = (y1 - y0) || 1; y0 -= 0.05 * sy; y1 += 0.05 * sy;
      const X = (x) => pad.l + (x - x0) / ((x1 - x0) || 1) * (W - pad.l - pad.r), Y = (y) => H - pad.b - (y - y0) / (y1 - y0) * (H - pad.t - pad.b);
      ctx.strokeStyle = 'rgba(99,140,255,0.13)'; ctx.fillStyle = '#8b9cc0'; ctx.font = '11px Inter, Segoe UI, sans-serif';
      for (let k = 0; k <= 4; k++) {
        const y = y0 + (y1 - y0) * k / 4, x = x0 + (x1 - x0) * k / 4;
        ctx.beginPath(); ctx.moveTo(pad.l, Y(y)); ctx.lineTo(W - pad.r, Y(y)); ctx.stroke();
        ctx.textAlign = 'right'; ctx.fillText(SC.fmt(y, 3), pad.l - 6, Y(y) + 4);
        ctx.textAlign = 'center'; ctx.fillText(SC.fmt(x, 3), X(x), H - pad.b + 15);
      }
      ctx.fillText(o.xlab || '', (pad.l + W - pad.r) / 2, H - 4);
      ctx.save(); ctx.translate(13, (pad.t + H - pad.b) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(o.ylab || '', 0, 0); ctx.restore();
      series.forEach((s, k) => {
        ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.setLineDash(s.dash || []);
        ctx.beginPath(); s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.stroke(); ctx.setLineDash([]);
        if (s.dots) { ctx.fillStyle = s.color; s.pts.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(X(x), Y(y), 2.6, 0, 2 * Math.PI); ctx.fill(); }); }
        if (s.label) { ctx.fillStyle = s.color; ctx.textAlign = 'left'; ctx.fillText('— ' + s.label, pad.l + 8 + 150 * k, pad.t + 10); }
      });
      const mk = o.marker && o.marker();
      if (mk) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(mk[0]), Y(mk[1]), 6, 0, 2 * Math.PI); ctx.stroke(); }
    }
    return c;
  }

  /* the colour bar of the results: sequential lo … hi, or diverging −m … 0 … m */
  function colourBar(title, lo, hi, pal, clipped) {
    const bar = h('div.bar'), stops = [];
    for (let i = 0; i <= 10; i++) stops.push(SC.rgb(pal === 'div' ? SC.diverging(-1 + i / 5) : SC.sequential(i / 10)) + ` ${i * 10}%`);
    bar.style.background = `linear-gradient(90deg, ${stops.join(',')})`;
    const ends = pal === 'div' ? [SC.fmt(-hi, 3), '0', SC.fmt(hi, 3)] : [SC.fmt(lo, 3), SC.fmt(hi, 3)];
    if (clipped) { ends[ends.length - 1] = '≥ ' + ends[ends.length - 1]; if (pal === 'div') ends[0] = '≤ ' + ends[0]; }
    return h('div.legend', h('div', h('b', title)), bar, h('div.ends', ends.map((t) => h('span', t))));
  }

  function setupResults(view, model, res, extra, origin, E, legend) {
    const sol = model.analysis.sol;
    const setLegend = (el) => { legend.innerHTML = ''; legend.appendChild(el); };
    const pk = E.results;
    // a live run of an example without PARA has no field: the shapes of the packaged run are used
    const g = res.grid || pk.grid, frames = res.frames || pk.frames;
    const ctl = h('div.card.tut-resctl');
    extra.appendChild(ctl);
    ctl.append(h('span.tag.' + (origin === 'live' ? 'g' : 'a'), origin === 'live' ? 'results of your run' : 'results of MUL2 (packaged)'));
    if (pk.para_added) extra.appendChild(h('div.small.muted', { style: { margin: '-6px 0 6px' } }, 'The field drawn here comes from the same run with a PARA record (legacy VTK file) added to POSTPROCESSING.dat; the point results do not change.'));
    const size = model.bbox.size;
    const maxU = (vec) => vec.reduce((m, u) => Math.max(m, Math.hypot(...u)), 0) || 1;
    const stops = [];

    // frequency response (106): no field, the curves
    if (sol === 106 && res.fresp) {
      const [pid, rows] = Object.entries(res.fresp)[0];
      const st = { k: rows.reduce((b, r, i, a) => (Math.hypot(r[5], r[6]) > Math.hypot(a[b][5], a[b][6]) ? i : b), 0) };
      const amp = chart([{ pts: rows.map((r) => [r[0], Math.hypot(r[5], r[6])]), color: '#facc15', label: `|u_z| at PNT ${pid} [m]` }], { xlab: 'frequency [Hz]', ylab: '|u_z| [m]', marker: () => [rows[st.k][0], Math.hypot(rows[st.k][5], rows[st.k][6])] });
      const ph = chart([{ pts: rows.map((r) => [r[0], Math.atan2(r[6], r[5]) * 180 / Math.PI]), color: '#638cff', label: 'phase of u_z [deg]' }], { xlab: 'frequency [Hz]', ylab: 'phase [deg]', height: 180, marker: () => [rows[st.k][0], Math.atan2(rows[st.k][6], rows[st.k][5]) * 180 / Math.PI] });
      const lab = h('span.mono');
      ctl.append(h('span.small.muted', 'Frequency'), SC.slider(0, rows.length - 1, 1, st.k, (v) => { st.k = v; upd(); }), lab);
      extra.append(h('div.card', amp.wrap, h('div', { style: { height: '8px' } }), ph.wrap));
      // the 3D view: the model with the tip moving with the amplitude and phase of the selected frequency
      view.build = (v) => TM.draw(v, model, { body: 0.45, loads: true, bc: true });
      function upd() { const r = rows[st.k]; lab.textContent = `${r[0].toFixed(3)} Hz: |u_z| = ${Math.hypot(r[5], r[6]).toExponential(3)} m, phase ${(Math.atan2(r[6], r[5]) * 180 / Math.PI).toFixed(1)}°`; amp.redraw(); ph.redraw(); }
      upd();
      return null;
    }
    if (!g) { extra.appendChild(h('div.note.warn', 'No field file in the results.')); return null; }

    // a sequence of deformed shapes (104 transient, 108 nonlinear path)
    if (frames && frames.length) {
      const nl = sol === 108;
      // the nonlinear path opens on its last step, a transient on its largest displacement
      const um = Math.max(...frames.map((f) => maxU(f.u)));
      const st = { k: nl ? frames.length - 1 : frames.findIndex((f) => maxU(f.u) === um), scale: 1, play: false };
      if (nl) {
        // true-scale shapes: frame the undeformed and the last deformed shape
        const fin = frames[frames.length - 1].u, pts = g.points.concat(g.points.map((p, i) => p.map((q, c) => q + fin[i][c])));
        const b = TM.bbox(pts), pad = 0.08 * b.size;
        view.fit([b.lo.map((q) => q - pad), b.hi.map((q) => q + pad)], 0.8);
      }
      const hist = res.hist && Object.values(res.hist)[0];
      const lab = h('span.mono');
      const slider = SC.slider(0, frames.length - 1, 1, st.k, (v) => { st.k = v; st.play = false; playBtn.textContent = '▶'; upd(); });
      const playBtn = h('button.btn', '▶');
      playBtn.addEventListener('click', () => { st.play = !st.play; playBtn.textContent = st.play ? '❚❚' : '▶'; if (st.play) view.startAnimation(); });
      ctl.append(h('span.small.muted', nl ? 'Load step' : 'Time'), playBtn, slider, lab,
        h('span.small.muted', 'Amplification'), SC.slider(0, nl ? 2 : 3, 0.05, st.scale, (v) => { st.scale = v; view.request(); }));
      let ch = null;
      if (hist) {
        const series = nl
          ? [{ pts: hist.map((r) => [r[3], r[0]]), color: '#facc15', label: 'λ – u_z', dots: true }, { pts: hist.map((r) => [r[2], r[0]]), color: '#638cff', label: 'λ – u_y', dots: true }, { pts: hist.map((r) => [r[1], r[0]]), color: '#34d399', label: 'λ – u_x', dots: true }]
          : [{ pts: hist.map((r) => [r[0], r[3]]), color: '#facc15', label: 'u_z(t) at the tip' }];
        // nonlinear: λ against every displacement component that moves; the marker on the largest
        const endRow = hist[hist.length - 1], main = [1, 2, 3].reduce((b, c) => (Math.abs(endRow[c]) > Math.abs(endRow[b]) ? c : b), 1);
        if (nl) series.splice(0, 3, ...series.filter((s) => s.pts.some(([x]) => Math.abs(x) > 1e-6 * size)));
        ch = chart(series, nl ? { xlab: 'displacement at the point [m]', ylab: 'load factor λ', marker: () => { const f = frames[st.k]; const r = hist.reduce((b, q) => (Math.abs(q[0] - f.t) < Math.abs(b[0] - f.t) ? q : b), hist[0]); return [r[main], r[0]]; } }
          : { xlab: 'time [s]', ylab: 'u_z [m]', marker: () => { const f = frames[st.k]; const r = hist.reduce((b, q) => (Math.abs(q[0] - f.t) < Math.abs(b[0] - f.t) ? q : b), hist[0]); return [r[0], r[3]]; } });
        extra.append(h('div.card', ch.wrap));
      }
      setLegend(colourBar('|u| [m]', 0, um, 'seq'));
      let last = 0;
      view.build = (v) => {
        if (st.play && view.time - last > 0.35) { last = view.time; st.k = (st.k + 1) % frames.length; slider.value = st.k; upd(false); }
        const f = frames[st.k];
        // 108: the true deformed shape (scale 1); 104: amplified as a static result
        const amp = nl ? st.scale : (0.12 * size / um) * st.scale;
        TM.drawResults(v, g, f.u, amp, (i) => Math.hypot(...f.u[i]) / um, { ghost: true, palette: 'seq' });
      };
      function upd(redraw = true) {
        const f = frames[st.k];
        lab.textContent = nl ? `λ = ${f.t.toFixed(3)}` : `t = ${f.t.toFixed(4)} s`;
        if (ch) ch.redraw();
        if (redraw) view.request();
      }
      upd();
      stops.push(() => view.stopAnimation());
      return () => stops.forEach((s) => s());
    }

    // modes (103) and buckled shapes (105)
    const modes = Object.keys(g.fields).filter((k) => k.startsWith('Mode:'));
    // static fields: the colours available in the file
    const FIELDS = [['VonMises', 'von Mises'], ['Sigma_YY', 'σ_yy'], ['U', '|u|'], ['T', 'temperature'], ['V', 'potential'], ['ID_LAM', 'ply']].filter(([k]) => k === 'U' || g.fields[k]);
    const st = { mode: 0, scale: 1, field: g.fields.T ? 'T' : g.fields.V ? 'V' : 'VonMises' };
    if (modes.length) {
      const lab = (i) => (sol === 105 ? `λ${i + 1} = ${res.factors && res.factors[i] ? res.factors[i].toFixed(2) : '?'}` : `${i + 1}: ${(res.freq && res.freq[i]) ? res.freq[i].toFixed(2) + ' Hz' : modes[i]}`);
      ctl.append(h('span.small.muted', sol === 105 ? 'Buckled shape' : 'Mode'), SC.seg(modes.map((m, i) => ({ v: i, t: lab(i) })), st.mode, (v) => { st.mode = v; view.request(); }));
    } else {
      ctl.append(h('span.small.muted', 'Colour'), SC.seg(FIELDS.map(([v, t]) => ({ v, t })), st.field, (v) => { st.field = v; view.request(); }));
    }
    // stresses peak at point loads and joints: the colour scale can stop at the 95th percentile
    // of |value| so the rest of the structure is not drawn in a single colour
    const p95 = {};
    const peak = (k) => {
      if (p95[k] == null) { const a = g.fields[k].map(Math.abs).sort((x, y) => x - y); p95[k] = { q: a[Math.floor(0.95 * (a.length - 1))], max: a[a.length - 1] }; }
      return p95[k];
    };
    const clippable = (k) => k !== 'U' && k !== 'T' && k !== 'V' && k !== 'ID_LAM' && g.fields[k] && peak(k).max > 2 * peak(k).q;
    st.clip = true;
    const clipBox = h('label.small.muted', { style: { display: 'none', alignItems: 'center', gap: '4px' } },
      h('input', { type: 'checkbox', checked: true, onchange: (e) => { st.clip = e.target.checked; view.request(); } }), 'clip the peaks');
    ctl.append(h('span.small.muted', 'Amplification'), SC.slider(0, 3, 0.05, st.scale, (v) => { st.scale = v; view.request(); }), clipBox);
    const scale = h('div.small.muted');
    extra.appendChild(scale);
    const UNIT = { VonMises: 'von Mises [Pa]', Sigma_YY: 'σ_yy [Pa]', U: '|u| [m]', T: 'temperature', V: 'potential [V]', ID_LAM: 'ply' };
    let shown = '';
    view.build = (v) => {
      const vec = modes.length ? g.fields[modes[st.mode]] : g.fields.Displacements;
      const amp = (0.12 * size / maxU(vec)) * st.scale * (modes.length ? Math.sin(2 * Math.PI * view.time / 1.8) : 1);
      let col, pal = 'seq', lo, hi, cut = false;
      if (modes.length || st.field === 'U') { const m = maxU(vec); col = (i) => Math.hypot(...vec[i]) / m; lo = 0; hi = m; }
      else {
        const f = g.fields[st.field];
        lo = Math.min(...f); hi = Math.max(...f);
        const can = clippable(st.field);
        clipBox.style.display = can ? 'inline-flex' : 'none';
        cut = can && st.clip;
        if (st.field === 'Sigma_YY' || (lo < 0 && hi > 0 && st.field !== 'T')) {
          const m = (cut ? peak(st.field).q : Math.max(Math.abs(lo), Math.abs(hi))) || 1;
          col = (i) => f[i] / m; pal = 'div'; hi = m;
        } else {
          if (cut) hi = Math.min(hi, peak(st.field).q);
          col = (i) => (hi > lo ? (f[i] - lo) / (hi - lo) : 0.5);
        }
      }
      if (modes.length) clipBox.style.display = 'none';
      const key = [modes.length ? 'mode' : st.field, lo, hi, pal, cut].join('|');
      if (key !== shown) {
        shown = key;
        setLegend(colourBar(modes.length ? (sol === 105 ? 'buckled shape, |u|' : 'mode shape, |u|') + ' (normalised)' : UNIT[st.field] || st.field, modes.length ? 0 : lo, modes.length ? 1 : hi, pal, cut));
        scale.textContent = modes.length ? '' : `Colour scale: ${pal === 'div' ? SC.fmt(-hi, 4) : SC.fmt(lo, 4)} … ${SC.fmt(hi, 4)}${({ T: ' (temperature)', V: ' V', U: ' m' })[st.field] || ' (SI units)'}${cut ? `; the peaks up to ${SC.fmt(peak(st.field).max, 4)} (5 % of the points, at the loads and the joints) are drawn with the end colour` : ''}; displacements amplified for the drawing.`;
      }
      TM.drawResults(v, g, vec, amp, col, { ghost: true, palette: pal });
    };
    if (modes.length) view.startAnimation();
    return () => view.stopAnimation();
  }


  const toNum = (x) => parseFloat(x.replace(/D/i, 'E'));
  function parsePostPoint(text) {
    return text.split(/\r?\n/).map((l) => l.trim().split(/\s+/)).filter((t) => t.length >= 13 && /^\d+$/.test(t[0])).map((t) => {
      const v = t.map(toNum);
      const p = { id: v[0], x: v.slice(4, 7), u: v.slice(10, 13), sig_glb: v.slice(31, 37) };
      if (v.length > 38) { p.T = v[37]; p.V = v[38]; }
      return p;
    });
  }
  // TIME_HISTORY.dat: per point id, rows [time or load factor, ux, uy, uz]
  function parseHistory(text) {
    const out = {};
    text.split(/\r?\n/).map((l) => l.trim().split(/\s+/)).filter((t) => t.length >= 14 && /^\d+$/.test(t[1])).forEach((t) => {
      const v = t.map(toNum);
      (out[t[1]] = out[t[1]] || []).push([v[0], v[11], v[12], v[13]]);
    });
    return out;
  }
  // FREQ_HISTORY.dat: per point id, rows [f, Re ux, Im ux, Re uy, Im uy, Re uz, Im uz]
  function parseFreqHistory(text) {
    const out = {};
    text.split(/\r?\n/).map((l) => l.trim().split(/\s+/)).filter((t) => t.length >= 8 && /^\d+$/.test(t[1])).forEach((t) => {
      const v = t.map(toNum);
      (out[t[1]] = out[t[1]] || []).push([v[0], ...v.slice(2, 8)]);
    });
    return out;
  }
  function parseVtk(text) {
    const lines = text.split(/\r?\n/), g = { points: [], cells: [], types: [], fields: {} };
    for (let i = 0; i < lines.length; i++) {
      const t = lines[i].trim().split(/\s+/);
      if (t[0] === 'POINTS') {
        const n = +t[1], vals = [];
        while (vals.length < 3 * n) { i++; vals.push(...lines[i].trim().split(/\s+/).map(Number)); }
        for (let k = 0; k < n; k++) g.points.push(vals.slice(3 * k, 3 * k + 3));
      } else if (t[0] === 'CELLS') {
        const n = +t[1];
        for (let k = 0; k < n; k++) g.cells.push(lines[i + 1 + k].trim().split(/\s+/).map(Number).slice(1));
        i += n;
      } else if (t[0] === 'CELL_TYPES') {
        const n = +t[1];
        for (let k = 0; k < n; k++) g.types.push(+lines[i + 1 + k]);
        i += n;
      } else if (t[0] === 'VECTORS' || t[0] === 'SCALARS') {
        const name = t[1], comp = t[0] === 'VECTORS' ? 3 : 1, n = g.points.length, vals = [];
        if (t[0] === 'SCALARS') i++;
        while (vals.length < comp * n) { i++; vals.push(...lines[i].trim().split(/\s+/).map(Number)); }
        const SCAL = { VonMises: 'VonMises', Sigma_YY: 'Sigma_YY', 'TEMPERATURE_[C]': 'T', 'VOLTAGE[V]': 'V', ID_LAM: 'ID_LAM' };
        if (name === 'Displacements' || name.startsWith('Mode:')) g.fields[name] = Array.from({ length: n }, (_, k) => vals.slice(3 * k, 3 * k + 3));
        else if (SCAL[name] && Math.max(...vals) - Math.min(...vals) > 1e-9 * Math.max(1, Math.abs(Math.max(...vals)))) g.fields[SCAL[name]] = vals;
      }
    }
    return g;
  }


  /* ------------------------------------------------------------ left menu */
  const navEl = document.getElementById('nav'), navList = document.getElementById('nav-list');
  SC.resizableNav(navEl, 'mul2.tutNavW');
  document.getElementById('nav-toggle').addEventListener('click', () => navEl.classList.toggle('open'));
  function drawMenu(id, k, spId) {
    navList.innerHTML = '';
    const all = h('a.nav-item' + (id || spId ? '' : '.active'), { href: '#' }, h('span.nav-ico', '☰'), h('span.nav-txt', h('b', 'All tutorials'), h('span', 'The special sections and the examples')));
    navList.append(all);
    if (window.TUT_SPECIAL) window.TUT_SPECIAL.menu(navList, spId, k);
    navList.append(h('div.nav-group', 'Examples'));
    INDEX.forEach((e) => {
      const t = TXT[e.id] || {}, on = e.id === id;
      navList.appendChild(h('a.nav-item' + (on ? '.active' : ''), { href: `#${e.id}/${on ? k : 0}` },
        h('span.nav-ico', num(e.id)), h('span.nav-txt', h('b', t.title || e.id), h('span', `${t.kind || ''}${t.level ? ' · ' + t.level : ''}`))));
      if (on) {
        navList.appendChild(h('div.tut-substeps', STEPS.map((s, q) => h('a.tut-step' + (q === k ? '.on' : q < k ? '.done' : ''), { href: `#${e.id}/${q}` }, h('b', String(q + 1)), s.title))));
      }
    });
  }

  /* ------------------------------------------------------------ routing */
  let routeId = 0;
  function route() {
    if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; }
    const m = /^#([\w]+)\/(\d+)$/.exec(location.hash);
    const sp = /^#sp\/([\w-]+)\/(\d+)$/.exec(location.hash), SP = window.TUT_SPECIAL;
    if (sp && SP && SP.has(sp[1])) {
      const k = Math.min(SP.chapters(sp[1]) - 1, +sp[2]), mine = ++routeId;
      drawMenu(null, k, sp[1]);
      if (!SP.loaded(sp[1])) { root.innerHTML = ''; root.append(h('div.note', 'Loading the section…')); }
      SP.load(sp[1]).then(() => {
        if (mine === routeId) cleanup = SP.show(root, sp[1], k);
      }).catch((err) => { root.innerHTML = ''; root.append(h('div.note.bad', 'The section could not be loaded: ' + err.message)); });
    } else if (m && INDEX.some((e) => e.id === m[1])) {
      const k = Math.min(STEPS.length - 1, +m[2]), mine = ++routeId;
      drawMenu(m[1], k);
      if (!ex(m[1])) { root.innerHTML = ''; root.append(h('div.note', 'Loading the example…')); }
      // tutorial 1 too: the texts of the other tutorials refer to its files
      Promise.all([loadEx(m[1]), loadEx('01_beam_te2_static').catch(() => null)]).then(() => {
        if (mine === routeId) showTutorial(m[1], k);
      }).catch((err) => { root.innerHTML = ''; root.append(h('div.note.bad', 'The data of this example could not be loaded: ' + err.message)); });
    } else {
      drawMenu(null, 0);
      showList();
    }
    navEl.classList.remove('open');
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  route();
})();
