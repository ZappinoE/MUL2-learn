/* MUL2 capability showcase - page 5: field-dependent kinematics.

   Every field (u, v, w, temperature T, potential P) has its own expansion
   in KINEMATICS.dat.  Shown on a plate thickness made of three plies: the
   functions of every field, the unknowns, and the record that writes it. */
'use strict';

(function (SC) {
  const h = SC.h, F = SC.fem;
  const FIELDS = [
    { k: 'u', name: 'u (x)', mech: true }, { k: 'v', name: 'v (y)', mech: true }, { k: 'w', name: 'w (z)', mech: true },
    { k: 'T', name: 'T', mech: false }, { k: 'P', name: 'φ (P)', mech: false }];
  const OPTIONS = ['NONE', 'TE0', 'TE1', 'TE2', 'TE3', 'TE4', 'LE'];
  const PLIES = 3, ZN = Array.from({ length: 2 * PLIES + 1 }, (_, g) => -1 + 2 * g / (2 * PLIES));   // B3 per ply: 7 nodes

  const PRESETS = [
    { t: 'Same expansion for u, v, w', k: ['TE2', 'TE2', 'TE2', 'NONE', 'NONE'] },
    { t: 'Richer in-plane than transverse', k: ['TE3', 'TE3', 'TE2', 'NONE', 'NONE'] },
    { t: 'Quadratic T in a cubic plate', k: ['TE3', 'TE3', 'TE3', 'TE2', 'NONE'] },
    { t: 'Layer-wise mechanics, ESL temperature', k: ['LE', 'LE', 'LE', 'TE2', 'NONE'] },
    { t: 'Piezo laminate: LE potential', k: ['LE', 'LE', 'LE', 'NONE', 'LE'] },
  ];

  function funcs(tok) {
    if (tok === 'NONE') return [];
    if (tok === 'LE') {
      return ZN.map((zn, g) => (z) => {
        const ply = Math.min(PLIES - 1, Math.floor((z + 1) / 2 * PLIES));
        const z0 = -1 + 2 * ply / PLIES, z1 = z0 + 2 / PLIES;
        const ids = [2 * ply, 2 * ply + 1, 2 * ply + 2];
        const k = ids.indexOf(g);
        return k < 0 ? 0 : F.lag(F.grid(2), k, 2 * (z - z0) / (z1 - z0) - 1);
      });
    }
    const n = +tok.slice(2);
    return Array.from({ length: n + 1 }, (_, q) => (z) => Math.pow(z, q));
  }

  SC.sections.push({
    id: 'fdk',
    title: 'Field-dependent kinematics',
    sub: 'A different expansion for every field',
    kicker: 'Kinematics per field',
    lead: 'The expansion is not a property of the element but of each field at each node: u, v, w, the temperature and the potential may use different families and orders. The strain column of an unknown is always built from the basis of its own field, so the kernels need no change.',
    mount(root) {
      const st = { kin: PRESETS[2].k.slice() };
      const cv = SC.canvas2d('', draw);
      cv.wrap.style.height = '360px';
      const sels = h('div');
      const presets = h('div.chips', PRESETS.map((p) => {
        const b = h('button.chip', p.t);
        b.addEventListener('click', () => { st.kin = p.k.slice(); render(); });
        return b;
      }));
      const info = h('div');
      const input = SC.inputCard('How it is written in the input', 'Field-dependent kinematics need KINEMATICS.dat: one record per kinematic with nine tokens (u v w T P B σzz σxz σyz); the nodes refer to it by number.');
      root.append(h('div.grid.stage', h('div.grid', h('div.card', h('h3', 'Functions of every field through the thickness (3 plies)'), cv.wrap), h('div.card', info)),
        h('div.card', h('h3', 'Scenarios'), presets, h('h3', { style: { marginTop: '14px' } }, 'Expansion of each field'), sels)), input);

      function render() {
        sels.innerHTML = '';
        FIELDS.forEach((f, i) => {
          const opts = OPTIONS.filter((o) => f.mech ? o !== 'NONE' : true);
          sels.appendChild(SC.control(f.name, SC.seg(opts.map((o) => ({ v: o, t: o })), st.kin[i], (v) => { st.kin[i] = v; render(); })));
        });
        const counts = st.kin.map((k) => funcs(k).length);
        const tot = counts.reduce((a, b) => a + b, 0);
        const uniform = 5 * Math.max(...counts);
        info.innerHTML = '';
        info.append(h('h3', 'Unknowns of one node'),
          h('table.t', h('tr', h('th', 'Field'), h('th', 'Expansion'), h('th', 'Terms')),
            FIELDS.map((f, i) => h('tr', h('td', f.name), h('td', h('code', st.kin[i])), h('td.mono', String(counts[i]))))),
          h('div.stats', SC.stat(tot, 'DOF per node'), SC.stat(uniform, 'if all used the richest'), SC.stat(Math.round(100 * (1 - tot / uniform)) + ' %', 'saved')),
          h('div.note', { html: 'Each column of the strain is built from the scalar basis of its own field: ∂u/∂z uses the functions of u, ∂w/∂z those of w, ∇T those of T. The fundamental nucleus is evaluated field by field (page 1).' }),
          h('div.note.warn', { html: 'Rules: every element at a node sees, for every field, the same number of terms; a field listed in FIELDS must be expanded in at least one kinematic; the Poisson correction acts on the displacement fields of order ≤ 1. The transverse stresses σ<sub>zz</sub>, σ<sub>xz</sub>, σ<sub>yz</sub> (fields 7–9) are the unknowns of the RMVT elements (page 8).' }));
        updateInput();
        cv.redraw();
      }

      function draw(ctx, W, H) {
        const n = FIELDS.length, gap = 10, pw = (W - gap * (n + 1)) / n;
        const top = 28, bot = 26;
        const Z = (z) => top + (1 - z) / 2 * (H - top - bot);
        FIELDS.forEach((f, i) => {
          const x0 = gap + i * (pw + gap);
          ctx.fillStyle = 'rgba(17,26,46,0.9)'; ctx.fillRect(x0, top, pw, H - top - bot);
          for (let p = 0; p < PLIES; p++) {
            ctx.fillStyle = p % 2 ? 'rgba(250,204,21,0.06)' : 'rgba(99,140,255,0.05)';
            ctx.fillRect(x0, Z(-1 + 2 * (p + 1) / PLIES), pw, (H - top - bot) / PLIES);
          }
          ctx.fillStyle = '#e8ecf4'; ctx.font = '600 12px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(f.name, x0 + pw / 2, 16);
          ctx.fillStyle = '#8b9cc0'; ctx.font = '11px JetBrains Mono, Consolas, monospace';
          ctx.fillText(st.kin[i], x0 + pw / 2, H - 8);
          const fs = funcs(st.kin[i]);
          const X = (v) => x0 + pw / 2 + v * pw * 0.42;
          ctx.strokeStyle = 'rgba(139,156,192,0.35)'; ctx.beginPath(); ctx.moveTo(X(0), top); ctx.lineTo(X(0), H - bot); ctx.stroke();
          fs.forEach((fn, q) => {
            ctx.strokeStyle = SC.rgb(SC.sequential(0.25 + 0.7 * q / Math.max(1, fs.length - 1)));
            ctx.lineWidth = 1.6; ctx.beginPath();
            for (let s = 0; s <= 120; s++) { const z = -1 + 2 * s / 120, v = fn(z); s ? ctx.lineTo(X(v), Z(z)) : ctx.moveTo(X(v), Z(z)); }
            ctx.stroke();
          });
          if (!fs.length) { ctx.fillStyle = '#5d6f94'; ctx.fillText('not solved', x0 + pw / 2, (top + H - bot) / 2); }
        });
      }

      function updateInput() {
        const k = st.kin;
        const rec = `KINEMATIC 1   ${k[0]} ${k[1]} ${k[2]}   ${k[3]} ${k[4]}   NONE   NONE NONE NONE`;
        const fields = 'FIELDS MECH' + (k[3] !== 'NONE' ? ' THERMO' : '') + (k[4] !== 'NONE' ? ' PIEZO' : '');
        const mesh = [String(ZN.length), ''].concat(ZN.map((z, g) => `${g + 1}  0.0  0.0  ${SC.num(0.005 * z)}`));
        const conn = [String(PLIES), ''].concat(Array.from({ length: PLIES }, (_, p) => `B3 ${p + 1}  ${p % 2 ? 2 : 1}   ${2 * p + 1} ${2 * p + 2} ${2 * p + 3}`));
        input.set([
          { name: 'KINEMATICS.dat', text: ['1', '', rec, '', '!            u   v   w      T   P      B      σzz σxz σyz'].join('\n'), hl: [3], note: 'Tokens: <code>TEn</code>, <code>LE</code>, <code>HLE</code>, <code>NONE</code>. LE and HLE fields use the thickness (or section) mesh of the element, TE fields use it as integration domain.' },
          { name: 'NODES.dat', text: ['9', '', '1  0.0  0.0  0.0  1', '2  0.5  0.0  0.0  1', '3  1.0  0.0  0.0  1', '…'].join('\n'), hl: [3, 4, 5], note: 'The last number is the kinematic id (instead of TE n / LE).' },
          { name: 'ANALYSIS.dat', text: ['101', '', '1 modes', '', 'MITC', 'MITC', 'NONE', fields].join('\n'), hl: [8], note: 'FIELDS chooses which of the expanded fields are solved (page 9).' },
          { name: 'EXP_MESH_01.dat', text: mesh.join('\n'), hl: [], note: 'Thickness mesh (3 plies × B3): the nodes of the LE fields, the domain of the TE fields.' },
          { name: 'EXP_CONN_01.dat', text: conn.join('\n'), hl: [], note: 'One B3 per ply with its lamination.' },
        ]);
      }
      render();
    },
  });
})(window.SC);
