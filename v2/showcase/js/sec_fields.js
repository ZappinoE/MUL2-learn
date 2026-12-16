/* MUL2 capability showcase - appendix A3: spatial fields (FIELDS.dat).

   A field is F(x, y, z) = sum of terms (SRC/MODEL/mul2_fields.for,
   EVALUATE_FIELD; the words are read by SRC/IO/read_fields.for). A record
   that ends with a field number multiplies its value by F at the point:
   prescribed values (D-PLANE, D1PLANE, V-PLANE, T-PLANE, the POINT
   records) at the node / expansion point, surface loads (F-PRESS, F-TRACT,
   Q-PLANE) at the integration points of the faces, the angles of a VAT2
   lamination at the integration points. Field 0 or a missing field = 1. */
'use strict';

(function (SC) {
  const h = SC.h;
  const D2R = Math.PI / 180;
  // the implemented terms: constants and value (read_fields.for, EVALUATE_FIELD)
  const TERMS = {
    'CONST': { n: 1, f: (c) => c[0], tex: (c) => `${c[0]}` },
    'X-EXP': { n: 2, f: (c, x) => c[0] * Math.pow(x, c[1]), tex: (c) => `${c[0]}·x^${c[1]}` },
    'Y-EXP': { n: 2, f: (c, x, y) => c[0] * Math.pow(y, c[1]), tex: (c) => `${c[0]}·y^${c[1]}` },
    'Z-EXP': { n: 2, f: (c, x, y, z) => c[0] * Math.pow(z, c[1]), tex: (c) => `${c[0]}·z^${c[1]}` },
    'COS-X': { n: 3, f: (c, x) => c[0] * Math.cos(c[1] * x + c[2]), tex: (c) => `${c[0]}·cos(${c[1]}x + ${c[2]})` },
    'COS-Y': { n: 3, f: (c, x, y) => c[0] * Math.cos(c[1] * y + c[2]), tex: (c) => `${c[0]}·cos(${c[1]}y + ${c[2]})` },
    'COS-Z': { n: 3, f: (c, x, y, z) => c[0] * Math.cos(c[1] * z + c[2]), tex: (c) => `${c[0]}·cos(${c[1]}z + ${c[2]})` },
    'SIN-X': { n: 3, f: (c, x) => c[0] * Math.sin(c[1] * x + c[2]), tex: (c) => `${c[0]}·sin(${c[1]}x + ${c[2]})` },
    'SIN-Y': { n: 3, f: (c, x, y) => c[0] * Math.sin(c[1] * y + c[2]), tex: (c) => `${c[0]}·sin(${c[1]}y + ${c[2]})` },
    'SIN-Z': { n: 3, f: (c, x, y, z) => c[0] * Math.sin(c[1] * z + c[2]), tex: (c) => `${c[0]}·sin(${c[1]}z + ${c[2]})` },
    'ATNZX': { n: 3, f: (c, x, y, z) => c[0] * Math.atan2(z - c[1], x - c[2]) / D2R, tex: (c) => `${c[0]}·atan2(z − ${c[1]}, x − ${c[2]}) [deg]` },
    'B-SIN': { n: 5, f: (c, x, y) => c[0] * Math.sin(c[1] * x * Math.PI / c[2]) * Math.sin(c[3] * y * Math.PI / c[4]), tex: (c) => `${c[0]}·sin(${c[1]}πx/${c[2]})·sin(${c[3]}πy/${c[4]})` },
  };
  const DEF = { 'CONST': [1], 'X-EXP': [1, 1], 'Y-EXP': [1, 1], 'Z-EXP': [1, 1], 'COS-X': [1, 6.2832, 0], 'COS-Y': [1, 6.2832, 0], 'COS-Z': [1, 6.2832, 0], 'SIN-X': [1, 6.2832, 0], 'SIN-Y': [1, 6.2832, 0], 'SIN-Z': [1, 6.2832, 0], 'ATNZX': [1, 0, 0], 'B-SIN': [1, 1, 1, 1, 1] };

  // what the field multiplies: the record that uses it and how it is drawn
  const USES = {
    press: { t: 'Pressure (F-PRESS)', unit: 'Pa', file: 'BC.dat', rec: (k) => `F-PRESS 1   0 0 0 0   1.0E3  ${k}  TOP`, note: 'p = 1000 Pa × F at the integration points of the top faces of the plates and shells: the Pagano load is exactly this.' },
    tract: { t: 'Traction (F-TRACT)', unit: 'Pa', file: 'BC.dat', rec: (k) => `F-TRACT 1   0 1 0 -1.0   0.0 0.0 1.0E3  ${k}`, note: 'Shear traction t_z = 1000 Pa × F on the exposed faces of the plane y = 1.' },
    disp: { t: 'Prescribed displacement (D-PLANE)', unit: 'm', file: 'BC.dat', rec: (k) => `D-PLANE 1   0 0 1 0   N N -1.0E-3  ${k}`, note: 'w = −1 mm × F at every degree of freedom on the plane z = 0 (a settlement, a measured shape): the value is evaluated at the position of the node or of the expansion point.' },
    temp: { t: 'Temperature (T-PLANE)', unit: '°C', file: 'BC.dat', rec: (k) => `T-PLANE 1   0 0 1 -0.01   1.0  ${k}`, note: 'T = 1 × F on the top face z = 0.01: with the field the gradient is prescribed in one record.' },
    volt: { t: 'Voltage (V-PLANE)', unit: 'V', file: 'BC.dat', rec: (k) => `V-PLANE 1   0 0 1 -0.001   1.0  ${k}`, note: 'V = 1 × F on the electrode z = 0.001: a travelling wave or a segmented electrode with one record.' },
    vat: { t: 'Fibre angle (VAT2)', unit: '°', file: 'LAMINATION.dat', rec: (k) => `VAT2  1   1   0   ${k}`, note: '<code>VAT2 id material field_y field_z</code>: the angles are the values of the fields (degrees) at every integration point (0 = angle zero). Here angle_z = F: the fibres turn in the plane.' },
  };

  const PRESETS = [
    { t: 'Bi-sinusoidal load (Pagano)', use: 'press', dom: [0, 1, 0, 1], plane: 'xy', terms: [['B-SIN', [1, 1, 1, 1, 1]]] },
    { t: 'Linear temperature', use: 'temp', dom: [0, 1, 0, 1], plane: 'xy', terms: [['CONST', [20]], ['Y-EXP', [80, 1]]] },
    { t: 'Travelling-wave electrode', use: 'volt', dom: [0, 1, 0, 0.3], plane: 'xy', terms: [['SIN-X', [100, 12.566, 0]]] },
    { t: 'Fibres 0° → 90° (VAT)', use: 'vat', dom: [0, 2, 0, 10], plane: 'xy', terms: [['Y-EXP', [9.0, 1]]] },
    { t: 'Wavy settlement', use: 'disp', dom: [0, 2, 0, 1], plane: 'xy', terms: [['CONST', [0.5]], ['COS-X', [0.5, 3.1416, 0]]] },
    { t: 'Angle around a tube (ATNZX)', use: 'vat', dom: [-1, 1, -1, 1], plane: 'xz', terms: [['ATNZX', [1, 0, 0]]] },
    { t: 'Ramp + ripple', use: 'press', dom: [0, 1, 0, 1], plane: 'xy', terms: [['X-EXP', [1, 2]], ['SIN-Y', [0.2, 18.85, 0]]] },
  ];

  SC.sections.push({
    id: 'fields',
    title: 'Spatial fields',
    sub: 'FIELDS.dat: values that vary in space',
    kicker: 'Distributions',
    lead: 'A field is a function F(x, y, z) written as a sum of terms. Any record that prescribes a value can end with a field number: the value is multiplied by F where it is applied. Build a field term by term, choose what it multiplies, and read the two files.',
    mount(root) {
      const st = { use: 'press', dom: [0, 1, 0, 1], plane: 'xy', cut: 0, terms: [], probe: null };
      const map = SC.canvas2d('', drawMap);
      map.wrap.style.height = '430px';
      const termsBox = h('div'), formula = h('div.formula'), useNote = h('div.small.muted', { style: { marginTop: '6px' } });
      const useSel = SC.select(Object.entries(USES).map(([v, u]) => ({ v, t: u.t })), st.use, (v) => { st.use = v; upd(); });
      const planeSeg = SC.seg([{ v: 'xy', t: 'x–y plane' }, { v: 'xz', t: 'x–z plane' }], st.plane, (v) => { st.plane = v; upd(); });
      const domIn = [0, 1, 2, 3].map((i) => {
        const inp = h('input', { type: 'number', step: 'any', style: { width: '64px' } });
        inp.addEventListener('change', () => { const v = parseFloat(inp.value); if (isFinite(v)) { st.dom[i] = v; upd(); } });
        return inp;
      });
      const domBox = h('div.small', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' } });
      const presets = h('div.chips', PRESETS.map((p) => {
        const b = h('button.chip', p.t);
        b.addEventListener('click', () => load(p));
        return b;
      }));
      const addBtn = h('button.btn', '+ term');
      addBtn.addEventListener('click', () => { st.terms.push(['CONST', [1]]); upd(); });
      const input = SC.inputCard('How it is written in the input', 'FIELDS.dat and the record that uses the field (its last number is the field id).');
      root.append(
        h('div.grid.stage',
          h('div.card', h('h3', 'The field'), formula, map.wrap, h('div.small.muted', { style: { marginTop: '6px' } }, 'Hover the map to read F; the colours span the range of F on the window.')),
          h('div.card', h('h3', 'Examples'), presets,
            h('h3', { style: { marginTop: '12px' } }, 'Terms (summed)'), termsBox, addBtn,
            h('h3', { style: { marginTop: '12px' } }, 'Window'), SC.control('Plane', planeSeg), domBox,
            h('h3', { style: { marginTop: '12px' } }, 'The field multiplies'), useSel, useNote)),
        h('div.grid.two', { style: { marginTop: '16px' } },
          h('div.card', h('h3', 'Implemented terms'),
            h('table.t', h('tr', h('th', 'Word'), h('th', 'Constants'), h('th', 'Value')),
              [['CONST', 'c₁', 'c₁'], ['X-EXP  Y-EXP  Z-EXP', 'c₁ c₂', 'c₁ x^c₂ (y, z)'], ['COS-X  COS-Y  COS-Z', 'c₁ c₂ c₃', 'c₁ cos(c₂ x + c₃)'],
                ['SIN-X  SIN-Y  SIN-Z', 'c₁ c₂ c₃', 'c₁ sin(c₂ x + c₃)'], ['ATNZX', 'c₁ c₂ c₃', 'c₁ atan2(z − c₂, x − c₃) in degrees'],
                ['B-SIN', 'c₁ … c₅', 'c₁ sin(c₂ π x / c₃) sin(c₄ π y / c₅)']].map((r) => h('tr', h('td', h('code', r[0])), h('td', r[1]), h('td', r[2])))),
            h('div.small.muted', { style: { marginTop: '6px' } }, 'x, y, z are global coordinates. Angles of SIN/COS in radians; ATNZX returns degrees (a fibre angle or a phase around the y axis).')),
          h('div.card', h('h3', 'Where a field can be used'),
            h('table.t', h('tr', h('th', 'Record'), h('th', 'File'), h('th', 'F evaluated at')),
              [['D-PLANE, D1PLANE … TERM n', 'BC.dat', 'the node / expansion point of each DOF'], ['V-PLANE, T-PLANE', 'BC.dat', 'the node / expansion point'],
                ['V-POINT, T-POINT, D-POINT', 'BC.dat', 'the point'], ['T-CONST', 'BC.dat', 'every node'],
                ['F-PRESS, F-TRACT', 'BC.dat', 'the integration points of the exposed faces'], ['Q-PLANE', 'BC.dat', 'the integration points of the faces'],
                ['S-PLANE (RMVT stresses)', 'BC.dat', 'the expansion point'], ['VAT2 field_y field_z', 'LAMINATION.dat', 'every integration point (angles in degrees)']]
                .map((r) => h('tr', h('td', h('code', r[0])), h('td', r[1]), h('td', r[2])))),
            h('div.note', 'A field id 0, or a field that is not in FIELDS.dat, is read as 1 (no effect). F-POINT does not use fields: a point force is one number.'),
            h('div.note.warn', { html: 'Every record of a field is <b>summed</b>: a product such as x·y needs B-SIN or two records. The header is <code>FIELD id number_of_terms</code>.' }))),
        input);

      function load(p) {
        st.use = p.use; st.dom = p.dom.slice(); st.plane = p.plane;
        st.terms = p.terms.map(([t, c]) => [t, c.slice()]);
        useSel.value = st.use; planeSeg.setValue(st.plane);
        upd();
      }
      const F = (x, y, z) => st.terms.reduce((s, [t, c]) => s + TERMS[t].f(c, x, y, z), 0);
      const pt = (u, v) => (st.plane === 'xy' ? [u, v, st.cut] : [u, st.cut, v]);

      let geom = null;
      function drawMap(ctx, W, H) {
        ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, W, H);
        const [u0, u1, v0, v1] = st.dom;
        const pad = { l: 46, r: 70, t: 12, b: 34 };
        const sw = (W - pad.l - pad.r) / (u1 - u0), sh = (H - pad.t - pad.b) / (v1 - v0), s = Math.min(sw, sh);
        const ox = pad.l + ((W - pad.l - pad.r) - s * (u1 - u0)) / 2, oy = pad.t + ((H - pad.t - pad.b) - s * (v1 - v0)) / 2;
        const NU = 90, NV = Math.max(10, Math.round(90 * (v1 - v0) / (u1 - u0)));
        const vals = [];
        let lo = Infinity, hi = -Infinity;
        for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
          const u = u0 + (i + 0.5) * (u1 - u0) / NU, v = v0 + (j + 0.5) * (v1 - v0) / NV, f = F(...pt(u, v));
          vals.push(f); if (isFinite(f)) { lo = Math.min(lo, f); hi = Math.max(hi, f); }
        }
        if (!isFinite(lo)) { lo = 0; hi = 1; }
        const div = lo < 0 && hi > 0, M = Math.max(Math.abs(lo), Math.abs(hi)) || 1;
        const col = (f) => (div ? SC.diverging(f / M) : SC.sequential(hi > lo ? (f - lo) / (hi - lo) : 0.5));
        const cw = s * (u1 - u0) / NU, ch = s * (v1 - v0) / NV;
        for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
          ctx.fillStyle = SC.rgb(col(vals[j * NU + i]));
          ctx.fillRect(ox + i * cw, oy + (NV - 1 - j) * ch, cw + 0.6, ch + 0.6);
        }
        // fibres of a VAT lamination: segments at the angle F
        if (st.use === 'vat') {
          const n = 9, m = Math.max(4, Math.round(9 * (v1 - v0) / (u1 - u0)));
          ctx.strokeStyle = 'rgba(7,11,22,0.85)'; ctx.lineWidth = 2;
          for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
            const u = u0 + (i + 0.5) * (u1 - u0) / n, v = v0 + (j + 0.5) * (v1 - v0) / m;
            const a = F(...pt(u, v)) * D2R, len = 0.42 * Math.min((u1 - u0) / n, (v1 - v0) / m) * s;
            // angle_z = 0: fibre along the local y (vertical on the map); positive angles turn it from y towards −x
            const dx = -Math.sin(a) * len, dy = Math.cos(a) * len;
            const cx = ox + (u - u0) * s, cy = oy + (v1 - v) * s;
            ctx.beginPath(); ctx.moveTo(cx - dx, cy + dy); ctx.lineTo(cx + dx, cy - dy); ctx.stroke();
          }
        }
        ctx.strokeStyle = 'rgba(232,236,244,0.4)'; ctx.lineWidth = 1; ctx.strokeRect(ox, oy, s * (u1 - u0), s * (v1 - v0));
        ctx.fillStyle = '#8b9cc0'; ctx.font = '11.5px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'center';
        const an = st.plane === 'xy' ? ['x', 'y'] : ['x', 'z'];
        ctx.fillText(`${an[0]} = ${SC.fmt(u0, 3)}`, ox, oy + s * (v1 - v0) + 16); ctx.fillText(`${an[0]} = ${SC.fmt(u1, 3)}`, ox + s * (u1 - u0), oy + s * (v1 - v0) + 16);
        ctx.textAlign = 'right'; ctx.fillText(`${an[1]} = ${SC.fmt(v1, 3)}`, ox - 4, oy + 10); ctx.fillText(`${an[1]} = ${SC.fmt(v0, 3)}`, ox - 4, oy + s * (v1 - v0));
        // colour bar
        const bx = W - pad.r + 22, by = pad.t + 10, bh = H - pad.t - pad.b - 20;
        for (let k = 0; k < 60; k++) { const f = hi - (hi - lo) * k / 59; ctx.fillStyle = SC.rgb(col(f)); ctx.fillRect(bx, by + k * bh / 60, 14, bh / 60 + 1); }
        ctx.textAlign = 'left'; ctx.fillStyle = '#e8ecf4';
        ctx.fillText(SC.fmt(hi, 3), bx - 6, by - 2); ctx.fillText(SC.fmt(lo, 3), bx - 6, by + bh + 12);
        if (st.probe) {
          const [mu, mv] = st.probe;
          if (mu >= u0 && mu <= u1 && mv >= v0 && mv <= v1) {
            const f = F(...pt(mu, mv)), px = ox + (mu - u0) * s, py = oy + (v1 - mv) * s;
            ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(px, py, 4, 0, 2 * Math.PI); ctx.stroke();
            const txt = `F(${SC.fmt(mu, 3)}, ${SC.fmt(mv, 3)}) = ${SC.fmt(f, 4)}`;
            ctx.font = '12px Inter, Segoe UI, sans-serif'; const tw = ctx.measureText(txt).width;
            const tx = Math.min(px + 8, W - tw - 10), ty = Math.max(py - 10, 16);
            ctx.fillStyle = 'rgba(7,11,22,0.85)'; ctx.fillRect(tx - 4, ty - 13, tw + 8, 18);
            ctx.fillStyle = '#facc15'; ctx.textAlign = 'left'; ctx.fillText(txt, tx, ty);
          }
        }
        geom = { ox, oy, s, u0, v1 };
      }
      map.canvas.addEventListener('mousemove', (e) => {
        if (!geom) return;
        const r = map.canvas.getBoundingClientRect();
        st.probe = [geom.u0 + (e.clientX - r.left - geom.ox) / geom.s, geom.v1 - (e.clientY - r.top - geom.oy) / geom.s];
        map.redraw();
      });
      map.canvas.addEventListener('mouseleave', () => { st.probe = null; map.redraw(); });

      function termRow(k) {
        const [t, c] = st.terms[k];
        const sel = SC.select(Object.keys(TERMS).map((w) => ({ v: w, t: w })), t, (v) => { st.terms[k] = [v, DEF[v].slice()]; upd(); });
        sel.style.width = '92px';
        const nums = c.map((q, i) => {
          const inp = h('input', { type: 'number', step: 'any', value: q, style: { width: '64px' } });
          inp.addEventListener('change', () => { const v = parseFloat(inp.value); if (isFinite(v)) { c[i] = v; upd(false); } });
          return inp;
        });
        const del = h('button.btn', { title: 'remove the term' }, '×');
        del.addEventListener('click', () => { st.terms.splice(k, 1); upd(); });
        return h('div', { style: { display: 'flex', gap: '4px', alignItems: 'center', flexWrap: 'wrap', margin: '4px 0' } }, sel, ...nums, del);
      }

      function upd(rebuild = true) {
        if (rebuild) termsBox.replaceChildren(...st.terms.map((_, k) => termRow(k)));
        const an = st.plane === 'xy' ? ['x', 'y', 'z'] : ['x', 'z', 'y'];
        domIn.forEach((inp, i) => { inp.value = st.dom[i]; });
        domBox.replaceChildren(an[0], domIn[0], '…', domIn[1], h('span', { style: { width: '10px' } }), an[1], domIn[2], '…', domIn[3], h('span.muted', `(${an[2]} = 0)`));
        formula.innerHTML = 'F = ' + (st.terms.length ? st.terms.map(([t, c]) => TERMS[t].tex(c)).join(' + ') : '0');
        const u = USES[st.use];
        useNote.innerHTML = u.note;
        const fl = ['1', '', `FIELD 1 ${st.terms.length}`, ...st.terms.map(([t, c]) => `${t.padEnd(6)} ${c.map(SC.num).join(' ')}`)];
        const other = u.file === 'BC.dat' ? ['1', '', u.rec(1)] : ['1', '', u.rec(1)];
        input.set([
          { name: 'FIELDS.dat', text: fl.join('\n'), hl: [3], note: '<code>FIELD id number_of_terms</code>, then one line per term: the word and its constants. Several fields follow one another, each with its header.' },
          { name: u.file, text: other.join('\n'), hl: [3], note: `The last number (1) is the field id. ${u.note}` },
        ]);
        map.redraw();
      }
      load(PRESETS[0]);
    },
  });
})(window.SC);
