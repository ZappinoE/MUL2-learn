/* MUL2 capability showcase - shear locking and its corrections.

   The curves are MUL2 results (TOOLS/showcase_data.py -> data/
   shear_locking.js): cantilever beam / plane-strain plate strip, TE 2,
   tip shear, tip deflection divided by the one of a fine cubic MITC mesh
   of the same theory, at L/h = 2 ... 1000. */
'use strict';

(function (SC) {
  const h = SC.h;
  const METHOD = {
    NONE: { color: '#f87171', name: 'NONE — full integration', txt: 'Compatible strains, full Gauss rule. Low-order elements cannot bend without spurious transverse shear: the stiffness grows like (L/h)² and the deflection tends to zero.' },
    REDI: { color: '#a78bfa', name: 'REDI — reduced integration', txt: 'One Gauss point less per direction for K and M. Removes locking but leaves zero-energy (hourglass) modes in Q4, H8 and H27 (the program warns).' },
    SELI: { color: '#22d3ee', name: 'SELI — selective integration', txt: 'The constitutive matrix is split: the transverse shear rows (beam yz, xy; plate xz, yz; solid xz, yz, xy) use the reduced rule, the rest the full one. The mass stays fully integrated.' },
    MITC: { color: '#34d399', name: 'MITC — assumed strains', txt: 'The locking strain rows are interpolated from their values at tying points (Gauss points of lower order, i.e. an L² projection). Variationally consistent (Hellinger–Reissner), no hourglass, works for curved shells.' },
  };

  SC.sections.push({
    id: 'shear',
    title: 'Shear correction',
    sub: 'Locking of thin beams and plates: NONE, REDI, SELI, MITC',
    kicker: 'Locking-free elements',
    lead: 'A thin structure must bend without transverse shear; low-order elements cannot, and lock. The curves below are computed by MUL2: a cantilever with a tip shear, TE 2 kinematics, the deflection divided by a converged reference of the same theory, as the slenderness L/h grows.',
    mount(root) {
      const D = (window.SHOWCASE_DATA || {}).shear;
      if (!D) { root.appendChild(h('div.note.bad', 'data/shear_locking.js is missing: run python TOOLS/showcase_data.py')); return; }
      const st = { el: 'B2', show: { NONE: true, REDI: true, SELI: true, MITC: true }, hover: null };
      const plot = SC.canvas2d('', draw);
      plot.wrap.style.height = '440px';
      const legend = h('div.chips');
      const info = h('div');
      Object.keys(METHOD).forEach((m) => {
        const b = h('button.chip.on', { style: { background: METHOD[m].color, borderColor: METHOD[m].color, color: '#0c1222' } }, m);
        b.addEventListener('click', () => {
          st.show[m] = !st.show[m];
          b.style.background = st.show[m] ? METHOD[m].color : 'transparent';
          b.style.color = st.show[m] ? '#0c1222' : METHOD[m].color;
          plot.redraw();
        });
        legend.appendChild(b);
      });
      const beams = Object.keys(D.elements).filter((e) => D.elements[e].family === 'beam');
      const plates = Object.keys(D.elements).filter((e) => D.elements[e].family === 'plate');
      const elSeg = SC.seg([...beams, ...plates].map((v) => ({ v, t: v })), st.el, (v) => { st.el = v; plot.redraw(); updateInfo(); });
      const controls = h('div.card', h('h3', 'Element'), SC.control('Beam B2–B4 · plate Q4–Q16', elSeg),
        SC.control('Shear treatment (click to hide)', legend), info);
      root.append(h('div.grid.stage', h('div.card', plot.wrap, h('div.small.muted', { style: { marginTop: '6px' } },
        `Source: MUL2 runs (TOOLS/showcase_data.py). ${D.elements[st.el] ? '' : ''}Beam: ${beams.map((b) => b + ' × ' + D.elements[b].count).join(', ')} elements; plate strip: ${plates.map((b) => b + ' × ' + D.elements[b].count).join(', ')} elements; reference: ${D.note}.`)), controls),
      h('div.grid.two', { style: { marginTop: '16px' } },
        h('div.card', h('h3', 'Why it locks'),
          h('p', { html: 'In a thin beam the curvature must be produced with γ<sub>yz</sub> = w<sub>,y</sub> + θ ≈ 0. With linear B2 interpolation w<sub>,y</sub> is constant and θ linear: the constraint forces the curvature to vanish. The shear energy, which scales with (L/h)² relative to bending, then dominates and the element stops bending.' }),
          h('p', 'The same happens with the transverse shear of Q4 plates, and with membrane strains in curved shells (membrane locking).'),
          h('div.note', 'Quadratic and cubic elements lock much less (B3, Q9 show a few % at L/h = 1000 with NONE), but stresses are polluted: MITC is the default choice in MUL2.')),
        h('div.card', h('h3', 'The four options of ANALYSIS.dat'),
          h('table.t', h('tr', h('th', 'Word'), h('th', 'What it does')),
            Object.keys(METHOD).map((m) => h('tr', h('td', h('b', { style: { color: METHOD[m].color } }, m)), h('td', METHOD[m].txt)))),
          h('div.small.muted', { style: { marginTop: '6px' } }, 'Three words in ANALYSIS.dat choose the treatment for beams, plates and solids separately. See page 2 for the tying points.'))));
      const input = SC.inputCard('How it is written in the input', 'The treatment is chosen per family, not per element: records 3, 4 and 5 of ANALYSIS.dat (or the SHEAR record of the keyword format).');
      root.appendChild(input);
      const setInput = () => {
        const fam = D.elements[st.el].family;
        input.set([
          { name: 'ANALYSIS.dat', text: ['101', '', '1 modes', '', 'MITC     beam', 'MITC     plate', 'SELI     solid'].join('\n'), hl: [fam === 'beam' ? 5 : 6], note: `Highlighted: the record that acts on the ${st.el} elements of this page.` },
          { name: 'ANALYSIS.dat (keywords)', text: ['ANALYSIS STATIC', 'MODES 1', 'SHEAR BEAM MITC PLATE MITC SOLID SELI'].join('\n'), hl: [3], note: 'The same choice in the keyword format; default <code>MITC MITC NONE</code>. H8 solids: use SELI (REDI leaves hourglass modes).' },
        ]);
      };
      setInput();
      elSeg.addEventListener('click', setInput);

      function draw(ctx, W, H) {
        const el = D.elements[st.el];
        const pad = { l: 64, r: 18, t: 18, b: 44 };
        const x0 = Math.log10(D.ratios[0]), x1 = Math.log10(D.ratios[D.ratios.length - 1]);
        const X = (r) => pad.l + (Math.log10(r) - x0) / (x1 - x0) * (W - pad.l - pad.r);
        const Y = (v) => H - pad.b - v / 1.1 * (H - pad.t - pad.b);
        ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, W, H);
        ctx.font = '12px Inter, Segoe UI, sans-serif'; ctx.fillStyle = '#8b9cc0';
        ctx.strokeStyle = 'rgba(99,140,255,0.12)'; ctx.lineWidth = 1;
        for (let k = 0; k <= 11; k++) {
          const v = k / 10;
          ctx.beginPath(); ctx.moveTo(pad.l, Y(v)); ctx.lineTo(W - pad.r, Y(v)); ctx.stroke();
          if (k % 2 === 0) { ctx.textAlign = 'right'; ctx.fillText(v.toFixed(1), pad.l - 8, Y(v) + 4); }
        }
        D.ratios.forEach((r) => {
          ctx.beginPath(); ctx.moveTo(X(r), pad.t); ctx.lineTo(X(r), H - pad.b); ctx.stroke();
          ctx.textAlign = 'center'; ctx.fillText(String(r), X(r), H - pad.b + 16);
        });
        ctx.fillStyle = '#e8ecf4'; ctx.textAlign = 'center';
        ctx.fillText('slenderness L / h (log)', (pad.l + W - pad.r) / 2, H - 8);
        ctx.save(); ctx.translate(16, (pad.t + H - pad.b) / 2); ctx.rotate(-Math.PI / 2);
        ctx.fillText('tip deflection / reference', 0, 0); ctx.restore();
        ctx.strokeStyle = 'rgba(232,236,244,0.5)'; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(pad.l, Y(1)); ctx.lineTo(W - pad.r, Y(1)); ctx.stroke(); ctx.setLineDash([]);
        Object.keys(METHOD).forEach((m, mi) => {
          if (!st.show[m]) return;
          const vals = el.curves[m];
          ctx.strokeStyle = METHOD[m].color; ctx.fillStyle = METHOD[m].color;
          ctx.lineWidth = m === 'MITC' ? 3 : 2.2;
          ctx.setLineDash(m === 'SELI' ? [7, 5] : []);
          ctx.beginPath();
          let started = false;
          vals.forEach((v, k) => {
            if (v == null) { started = false; return; }
            const px = X(D.ratios[k]), py = Y(Math.min(v, 1.1));
            if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
          });
          ctx.stroke(); ctx.setLineDash([]);
          vals.forEach((v, k) => {
            if (v == null) return;
            ctx.beginPath(); ctx.arc(X(D.ratios[k]), Y(Math.min(v, 1.1)), m === 'MITC' ? 4 : 3, 0, 2 * Math.PI); ctx.fill();
          });
        });
        // end labels, spread vertically so that they do not overlap
        const labels = Object.keys(METHOD).filter((m) => st.show[m] && el.curves[m][el.curves[m].length - 1] != null)
          .map((m) => ({ m, v: el.curves[m][el.curves[m].length - 1] }))
          .map((o) => ({ ...o, y: Y(Math.min(o.v, 1.1)) - 10 })).sort((a, b) => a.y - b.y);
        for (let k = 1; k < labels.length; k++) labels[k].y = Math.max(labels[k].y, labels[k - 1].y + 14);
        ctx.textAlign = 'right'; ctx.font = '600 12px Inter, Segoe UI, sans-serif';
        labels.forEach((o) => {
          ctx.fillStyle = 'rgba(7,11,22,0.8)'; ctx.fillRect(W - pad.r - 96, o.y - 11, 94, 14);
          ctx.fillStyle = METHOD[o.m].color; ctx.fillText(`${o.m} ${SC.fmt(o.v, 4)}`, W - pad.r - 4, o.y);
        });
        ctx.font = '12px Inter, Segoe UI, sans-serif';
      }

      function updateInfo() {
        const el = D.elements[st.el];
        const k = D.ratios.indexOf(100);
        info.innerHTML = '';
        info.append(h('h3', { style: { marginTop: '14px' } }, `${st.el} at L/h = 100`),
          h('table.t', h('tr', h('th', 'Method'), h('th', 'w / w_ref')),
            Object.keys(METHOD).map((m) => h('tr', h('td', m), h('td.mono', SC.fmt(el.curves[m][k], 4))))));
        const none = el.curves.NONE[D.ratios.length - 1];
        if (none != null && none < 0.5) info.appendChild(h('div.note.bad', { html: `<b>Locking:</b> without correction the ${st.el} model is ${SC.fmt(1 / none, 0)} times too stiff at L/h = 1000.` }));
      }
      updateInfo();
    },
  });
})(window.SC);
