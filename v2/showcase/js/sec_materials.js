/* MUL2 capability showcase - appendix A1: materials and laminations.

   Material axes (T, L, Z) = rows of R = R_z(angle_z) R_y(angle_y) in the
   element frame (SRC/MATERIALS/mul2_material_rotations.for,
   BUILD_MATERIAL_ROTATION): L is the fibre direction. */
'use strict';

(function (SC) {
  const h = SC.h;
  const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  function rot(ay, az) {
    const y = ay * Math.PI / 180, z = az * Math.PI / 180;
    const Ry = [[Math.cos(y), 0, Math.sin(y)], [0, 1, 0], [-Math.sin(y), 0, Math.cos(y)]];
    const Rz = [[Math.cos(z), Math.sin(z), 0], [-Math.sin(z), Math.cos(z), 0], [0, 0, 1]];
    return mul(Rz, Ry);
  }

  SC.sections.push({
    id: 'materials',
    title: 'Materials and laminations',
    sub: 'ISO-M, ORT-M, MAT-C, plies, hyperelastic',
    kicker: 'Constitutive data',
    lead: 'A material gives the constants in its own axes (T, L, Z), L being the fibre. A lamination is a material with two angles; every sub-element of a section or thickness mesh points to a lamination. Move the angles and see where the fibres go.',
    mount(root) {
      const st = { fam: 'plate', ay: 0, az: 30, mat: 'ORT-M' };
      const view = new SC.View3D('h3d');
      view.yaw = -0.6; view.pitch = 0.55;
      view.wrap.append(SC.legendSwatches([{ color: '#f87171', text: 'T (transverse)' }, { color: '#34d399', text: 'L (fibre)' }, { color: '#638cff', text: 'Z' }, { color: '#8b9cc0', text: 'element axes x, y, z' }]));
      const info = h('div');
      const azSl = SC.slider(-90, 90, 5, st.az, (v) => { st.az = v; upd(); });
      const aySl = SC.slider(-90, 90, 5, st.ay, (v) => { st.ay = v; upd(); });
      const azLbl = h('span.mono'), ayLbl = h('span.mono');
      const controls = h('div.card', h('h3', 'Lamination'),
        SC.control('Element family', SC.seg([{ v: 'plate', t: 'Plate / shell ply' }, { v: 'beam', t: 'Beam' }], st.fam, (v) => { st.fam = v; view.fit(v === 'beam' ? [[-1, -2, -1], [1, 2, 1]] : [[-1.6, -1.6, -0.3], [1.6, 1.6, 0.3]], 1.1); upd(); })),
        h('div.ctl', h('div.lbl', 'angle_z (about the element z) ', azLbl), azSl),
        h('div.ctl', h('div.lbl', 'angle_y (about the element y) ', ayLbl), aySl),
        h('div.chips', [['0°', 0, 0], ['90°', 0, 90], ['+45°', 0, 45], ['−45°', 0, -45]].map(([t, y, z]) => {
          const b = h('button.chip', t);
          b.addEventListener('click', () => { st.ay = y; st.az = z; aySl.value = y; azSl.value = z; upd(); });
          return b;
        })),
        SC.control('Material record', SC.seg(['ISO-M', 'ORT-M', 'MAT-C'].map((v) => ({ v, t: v })), st.mat, (v) => { st.mat = v; upd(); })),
        info);
      const input = SC.inputCard('How it is written in the input', 'The material, the lamination with the angles chosen above, and the sub-element that uses it.');
      const refs = h('div.grid.two', { style: { marginTop: '16px' } },
        h('div.card', h('h3', 'Records of MATERIAL.dat'),
          h('table.t', h('tr', h('th', 'Record'), h('th', 'Fields'), h('th', 'Notes')),
            [['ISO-M', 'id E ν ρ', 'isotropic; −1 < ν < 0.5'],
              ['ORT-M', 'id E_L E_T E_Z ν_LT ν_LZ ν_TZ G_LT G_LZ G_TZ ρ', 'orthotropic in (T, L, Z); L = fibre'],
              ['MAT-C', 'id + 36 numbers (row by row) + ρ', 'full 6×6 in the material axes, Voigt (TT, LL, ZZ, TZ, LZ, TL), symmetric'],
              ['HYPER', 'id NEOHOOKE | id MOONEY C01', 'hyperelastic law of an ISO-M material in 108'],
              ['T-EXP T-CON T-SPC Z-EXP Z-PRM PIROE DAMP', '', 'thermal, piezoelectric and damping data (page 9)']]
              .map((r) => h('tr', h('td', h('code', r[0])), h('td', r[1]), h('td', r[2]))))),
        h('div.card', h('h3', 'A quick check of the convention'),
          h('p', 'A 0.1 × 1.0 m strip, three equal plies of the ORT-M material of the input below, clamped, tip load 1000 N (User Guide, Reference systems):'),
          h('table.t', h('tr', h('th', 'Plies (angle_z)'), h('th', 'tip w [m]'), h('th', 'f₁ [Hz]')),
            h('tr', h('td', '0° / 90° / 0°'), h('td', '3.22 × 10⁻⁴'), h('td', '120.97')),
            h('tr', h('td', '90° / 0° / 90°'), h('td', '2.67 × 10⁻³'), h('td', '49.23'))),
          h('div.note', 'Outer plies with the fibres along the strip ⇒ 8 times stiffer. With zero angles T = x, L = y, Z = z of the element frame: fibres along the beam axis, along the local y of a plate.'),
          h('div.small.muted', { html: 'Variable-angle tows: <code>VAT2 id material field_y field_z</code> takes the angles from FIELDS.dat at every integration point.' })));
      root.append(h('div.grid.stage', view.wrap, controls), refs, input);
      mountHyper(root);
      view.fit([[-1.6, -1.6, -0.3], [1.6, 1.6, 0.3]], 1.1);

      view.build = (v) => {
        const R = rot(st.ay, st.az);
        const plate = st.fam === 'plate';
        const X = plate ? [-1.2, 1.2] : [-0.5, 0.5], Y = plate ? [-1.2, 1.2] : [-2, 2], Z = plate ? [-0.12, 0.12] : [-0.5, 0.5];
        const P = [[X[0], Y[0], Z[0]], [X[1], Y[0], Z[0]], [X[1], Y[1], Z[0]], [X[0], Y[1], Z[0]],
          [X[0], Y[0], Z[1]], [X[1], Y[0], Z[1]], [X[1], Y[1], Z[1]], [X[0], Y[1], Z[1]]];
        [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4]]
          .forEach((f) => v.poly(f.map((i) => P[i]), '#2a3a5e', { alpha: 0.35 }));
        // fibres: segments along L on the top face (or on the beam faces)
        const L = R[1];
        const seg = 0.22;
        if (plate) {
          for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
            const c = [i * 0.27, j * 0.27, Z[1] + 0.002];
            v.line([c[0] - seg * L[0], c[1] - seg * L[1], c[2] - seg * L[2]], [c[0] + seg * L[0], c[1] + seg * L[1], c[2] + seg * L[2]], 'rgba(52,211,153,0.85)', { lw: 1.6 });
          }
        } else {
          for (let j = -6; j <= 6; j++) for (const x of [-0.25, 0.25]) {
            const c = [x, j * 0.3, Z[1] + 0.002];
            v.line([c[0] - seg * L[0], c[1] - seg * L[1], c[2] - seg * L[2]], [c[0] + seg * L[0], c[1] + seg * L[1], c[2] + seg * L[2]], 'rgba(52,211,153,0.85)', { lw: 1.6 });
          }
        }
        // element axes and material axes from a corner
        const o = plate ? [0, 0, 0.5] : [0, 0, 0.9];
        const ax = (d, col, txt, len, lw) => { const e = o.map((q, i) => q + len * d[i]); v.arrow(o, e, col, { lw }); v.text(e.map((q, i) => q + 0.12 * d[i]), txt, col); };
        ax([1, 0, 0], '#8b9cc0', 'x', 0.9, 1.2); ax([0, 1, 0], '#8b9cc0', 'y', 0.9, 1.2); ax([0, 0, 1], '#8b9cc0', 'z', 0.6, 1.2);
        ax(R[0], '#f87171', 'T', 1.1, 2.6); ax(R[1], '#34d399', 'L', 1.1, 2.6); ax(R[2], '#638cff', 'Z', 0.8, 2.6);
        if (!plate) v.text([0, Y[1] + 0.35, 0], 'beam axis = y', '#8b9cc0');
      };

      function upd() {
        azLbl.textContent = st.az + '°'; ayLbl.textContent = st.ay + '°';
        const R = rot(st.ay, st.az);
        info.innerHTML = '';
        info.append(h('h4', 'R = R_z(angle_z) · R_y(angle_y): element → material components'),
          h('table.t', ['T', 'L', 'Z'].map((n, i) => h('tr', h('th', n), R[i].map((q) => h('td.mono', SC.fmt(q, 3)))))),
          h('div.small.muted', 'Rows: the material axes in the element frame (as in BUILD_MATERIAL_ROTATION). angle_z turns the fibres in the plane of a plate; angle_y rotates the material about the element y.'));
        const mat = st.mat === 'ISO-M' ? 'ISO-M  1   7.0D10  0.30  2700.0'
          : st.mat === 'ORT-M' ? 'ORT-M  1   140D9 10D9 10D9   0.3 0.3 0.4   5D9 5D9 3.5D9   1600.0'
            : 'MAT-C  1   143.6D9 4.4D9 4.4D9 0 0 0   4.4D9 10.9D9 4.6D9 0 0 0   4.4D9 4.6D9 10.9D9 0 0 0   0 0 0 3.5D9 0 0   0 0 0 0 5D9 0   0 0 0 0 0 5D9   1600.0';
        input.set([
          { name: 'MATERIAL.dat', text: ['1  1', '', mat].join('\n'), hl: [3], note: st.mat === 'MAT-C' ? 'MAT-C: 36 entries in the material axes, Voigt order (TT, LL, ZZ, TZ, LZ, TL), then the density (illustrative numbers).' : st.mat === 'ORT-M' ? 'E_L E_T E_Z, ν_LT ν_LZ ν_TZ, G_LT G_LZ G_TZ, ρ: L is the fibre.' : 'Isotropic: the angles have no effect.' },
          { name: 'LAMINATION.dat', text: ['1', '', `LAM2  1   1   ${SC.num(st.ay)}   ${SC.num(st.az)}`].join('\n'), hl: [3], note: '<code>LAM2 id material angle_y angle_z</code> in degrees.' },
          { name: st.fam === 'plate' ? 'EXP_CONN_01.dat' : 'EXP_CONN_01.dat (beam)', text: st.fam === 'plate' ? ['1', '', 'B3 1   1   1 2 3'].join('\n') : ['1', '', 'Q9 1   1   1 2 3 6 9 8 7 4 5'].join('\n'), hl: [3], note: 'The third word of every sub-element is its lamination id: one lamination per ply (or group of plies).' },
          { name: 'VERSORS.dat', text: '1\n\nVERSOR 1   ' + (st.fam === 'plate' ? '1 0 0' : '0 0 1'), hl: [3], note: st.fam === 'plate' ? 'Plate: the versor is the local x in the plane; with zero angles the fibres run along the local y.' : 'Beam: the versor is the local z of the section; with zero angles the fibres run along the axis.' },
        ]);
        view.request();
      }
      upd();
    },
  });

  /* ------------------------------------------------ hyperelastic laws (108)
     W = c1 (I1 - 3) + c2 (I2 - 3) - (2 c1 + 4 c2) ln J + lambda/2 (ln J)^2
     (User Guide, "Hyperelastic materials"): c1 = G/2 - C01, c2 = C01,
     lambda = lambda_ISO - 4 C01. Uniaxial stretch l with free lateral
     faces: principal Kirchhoff stresses
       tau_i = 2 c1 l_i^2 + 2 c2 l_i^2 (I1 - l_i^2) - (2 c1 + 4 c2) + lambda ln J
     the lateral stretch m solves tau_2(l, m, m) = 0; nominal stress
     P = tau_1 / l. St. Venant-Kirchhoff: S = lambda tr(E) + 2 G E. */
  function hyperLaw(E, nu, C01) {
    const G = E / (2 * (1 + nu)), lamISO = E * nu / ((1 + nu) * (1 - 2 * nu));
    const c1 = G / 2 - C01, c2 = C01, lam = lamISO - 4 * C01;
    const tau = (li, l1, m) => {
      const I1 = l1 * l1 + 2 * m * m, J = l1 * m * m;
      return 2 * c1 * li * li + 2 * c2 * li * li * (I1 - li * li) - (2 * c1 + 4 * c2) + lam * Math.log(J);
    };
    const P = (l) => {
      let a = 0.05, b = 3;                                 // tau_2 grows with m
      for (let k = 0; k < 80; k++) { const m = 0.5 * (a + b); if (tau(m, l, m) > 0) b = m; else a = m; }
      const m = 0.5 * (a + b);
      return { P: tau(l, l, m) / l, m };
    };
    return { G, lamISO, c1, c2, lam, P };
  }
  function svk(E, nu, l) {
    // uniaxial S with free lateral faces: S_1 = E E_1 (Green strain), P = l S
    const E1 = 0.5 * (l * l - 1);
    return l * E * E1;
  }

  function mountHyper(root) {
    const st = { E: 7.0, nu: 0.45, c01: 0.0 };      // E in MPa
    const plot = SC.canvas2d('', draw);
    plot.wrap.style.height = '380px';
    const info = h('div');
    const lbl = (t) => { const s = h('span.mono'); return [h('div.lbl', t, ' ', s), s]; };
    const [lE, vE] = lbl('E [MPa]'), [lN, vN] = lbl('ν'), [lC, vC] = lbl('C₀₁ / (G/2)');
    const input = SC.inputCard('How it is written in the input', 'A hyperelastic law is an ISO-M material with a HYPER record, used by the nonlinear analysis 108.');
    root.append(h('div.card', { style: { marginTop: '22px' } },
      h('h3', 'Hyperelastic materials (nonlinear analysis 108)'),
      h('p', { html: 'In 108 an ISO-M material with a <code>HYPER</code> record follows a compressible hyperelastic law instead of St. Venant–Kirchhoff. The strain energy is' }),
      h('div.formula', { html: 'W = c<sub>1</sub>(I<sub>1</sub> − 3) + c<sub>2</sub>(I<sub>2</sub> − 3) − (2c<sub>1</sub> + 4c<sub>2</sub>) ln J + ½ λ (ln J)²,&nbsp;&nbsp; I<sub>1</sub>, I<sub>2</sub> invariants of C = F<sup>T</sup>F,&nbsp; J = det F' }),
      h('p', { html: '<code>NEOHOOKE</code>: c<sub>2</sub> = 0; <code>MOONEY C01</code>: Mooney–Rivlin with c<sub>2</sub> = C<sub>01</sub>. The constants come from the ISO-M record so that at small strain the law <b>is</b> that material: c<sub>1</sub> = G/2 − C<sub>01</sub>, λ = λ<sub>ISO</sub> − 4C<sub>01</sub>, 0 ≤ C<sub>01</sub> &lt; G/2.' })),
    h('div.grid.stage', { style: { marginTop: '12px' } },
      h('div.card', h('h3', 'Uniaxial test: nominal stress against stretch'), plot.wrap,
        h('div.small.muted', 'A bar stretched (λ > 1) or compressed (λ < 1) with free lateral faces; the lateral stretch is solved from σ₂ = 0. Same small-strain slope E for every law.')),
      h('div.card', h('h3', 'Material'),
        h('div.ctl', lE, SC.slider(0.5, 20, 0.5, st.E, (v) => { st.E = v; upd(); })),
        h('div.ctl', lN, SC.slider(0, 0.49, 0.01, st.nu, (v) => { st.nu = v; upd(); })),
        h('div.ctl', lC, SC.slider(0, 0.95, 0.05, st.c01, (v) => { st.c01 = v; upd(); })),
        info)),
    h('div.card', { style: { marginTop: '12px' } }, h('h3', 'Rules'),
      h('ul',
        h('li', 'Only in 108; the other analyses use the ISO-M law (the same at small strain).'),
        h('li', 'The second Piola–Kirchhoff stress and the tangent of the law are evaluated at every integration point; the energy output (ENRG) and the stress output (PK2, CAUCHY) are those of the law.'),
        h('li', 'The law is three-dimensional: not with RMVT elements, nor with TE 0 / TE 1 kinematics that use the Poisson correction (use TE ≥ 2 or POISSON NONE).'),
        h('li', 'Thermal and piezoelectric terms keep their linear form.'),
        h('li', 'Verified: Neo-Hooke and Mooney–Rivlin bars at stretches 1.3 and 0.7 reproduce the exact homogeneous state to 3 · 10⁻⁹.'))),
    input);

    function draw(ctx, W, H) {
      ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, W, H);
      const pad = { l: 56, r: 16, t: 16, b: 34 };
      const law = hyperLaw(st.E, st.nu, st.c01 * law0(st).G / 2);
      const ls = Array.from({ length: 121 }, (_, i) => 0.4 + 1.6 * i / 120);
      const curves = [
        ['linear (101)', (l) => st.E * (l - 1), 'rgba(232,236,244,0.55)', [5, 4]],
        ['St. Venant–Kirchhoff (108 default)', (l) => svk(st.E, st.nu, l), '#f87171'],
        [st.c01 > 0 ? 'Mooney–Rivlin (HYPER MOONEY)' : 'Neo-Hooke (HYPER NEOHOOKE)', (l) => law.P(l).P, '#34d399'],
      ];
      if (st.c01 > 0) { const nh = hyperLaw(st.E, st.nu, 0); curves.push(['Neo-Hooke', (l) => nh.P(l).P, 'rgba(52,211,153,0.45)', [3, 3]]); }
      let lo = Infinity, hi = -Infinity;
      curves.forEach(([, f]) => ls.forEach((l) => { const q = f(l); if (isFinite(q)) { lo = Math.min(lo, q); hi = Math.max(hi, q); } }));
      lo = Math.max(lo, -1.5 * st.E); hi = Math.min(hi, 2.5 * st.E);
      const X = (l) => pad.l + (l - 0.4) / 1.6 * (W - pad.l - pad.r), Y = (q) => H - pad.b - (q - lo) / (hi - lo) * (H - pad.t - pad.b);
      ctx.save(); ctx.beginPath(); ctx.rect(pad.l, pad.t, W - pad.l - pad.r, H - pad.t - pad.b); ctx.clip();
      ctx.strokeStyle = 'rgba(232,236,244,0.25)'; ctx.beginPath(); ctx.moveTo(X(1), pad.t); ctx.lineTo(X(1), H - pad.b); ctx.moveTo(pad.l, Y(0)); ctx.lineTo(W - pad.r, Y(0)); ctx.stroke();
      curves.forEach(([, f, c, dash]) => {
        ctx.strokeStyle = c; ctx.lineWidth = 2.4; ctx.setLineDash(dash || []);
        ctx.beginPath(); ls.forEach((l, i) => (i ? ctx.lineTo(X(l), Y(f(l))) : ctx.moveTo(X(l), Y(f(l))))); ctx.stroke(); ctx.setLineDash([]);
      });
      // the verification points of the test suite (stretch 0.7 and 1.3)
      [0.7, 1.3].forEach((l) => { ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(X(l), Y(law.P(l).P), 4.5, 0, 2 * Math.PI); ctx.fill(); });
      ctx.restore();
      ctx.font = '12px Inter, Segoe UI, sans-serif';
      curves.forEach(([lab, , c], k) => { ctx.fillStyle = c; ctx.textAlign = 'left'; ctx.fillText('— ' + lab, pad.l + 8, pad.t + 14 + 16 * k); });
      ctx.fillStyle = '#8b9cc0'; ctx.textAlign = 'center';
      [0.5, 1, 1.5, 2].forEach((l) => ctx.fillText(String(l), X(l), H - pad.b + 16));
      ctx.fillText('stretch λ = L / L₀', (pad.l + W - pad.r) / 2, H - 4);
      ctx.textAlign = 'right';
      for (let k = 0; k <= 4; k++) { const q = lo + (hi - lo) * k / 4; ctx.fillText(SC.fmt(q, 2), pad.l - 6, Y(q) + 4); }
      ctx.save(); ctx.translate(14, (pad.t + H - pad.b) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText('nominal stress P [MPa]', 0, 0); ctx.restore();
    }
    const law0 = (s) => hyperLaw(s.E, s.nu, 0);

    function upd() {
      vE.textContent = SC.fmt(st.E, 2); vN.textContent = SC.fmt(st.nu, 2); vC.textContent = SC.fmt(st.c01, 2);
      const G = law0(st).G, C01 = st.c01 * G / 2, law = hyperLaw(st.E, st.nu, C01);
      const c = law.P(0.5), t = law.P(2);
      info.replaceChildren(
        h('table.t', { style: { marginTop: '8px' } }, h('tr', h('th', 'G'), h('th', 'λ_ISO'), h('th', 'c₁'), h('th', 'c₂ = C₀₁'), h('th', 'λ')),
          h('tr', [law.G, law.lamISO, law.c1, law.c2, law.lam].map((q) => h('td.mono', SC.fmt(q, 3))))),
        h('div.note', { html: `At λ = 0.5 the hyperelastic bar carries ${SC.fmt(c.P, 3)} MPa (lateral stretch ${SC.fmt(c.m, 3)}); St. Venant–Kirchhoff gives ${SC.fmt(svk(st.E, st.nu, 0.5), 3)} MPa and, below λ = 1/√3, its stress <b>decreases</b> under compression — the reason for a hyperelastic law at large compressive strains. At λ = 2: ${SC.fmt(t.P, 3)} MPa against ${SC.fmt(svk(st.E, st.nu, 2), 3)} MPa.` }));
      const N = (q) => SC.num(q);
      input.set([
        { name: 'MATERIAL.dat', text: ['1  2', '', `ISO-M  1   ${N(st.E * 1e6)}   ${N(st.nu)}   1100.0`, st.c01 > 0 ? `HYPER  1   MOONEY  ${N(C01 * 1e6)}` : 'HYPER  1   NEOHOOKE'].join('\n'), hl: [4], note: 'The header counts the materials (1) and the records (2). HYPER refers to the ISO-M material with the same id; C01 in Pa (here from the slider).' },
        { name: 'ANALYSIS.dat', text: ['108', '', '4 modes', '', 'MITC', 'MITC', 'NONE'].join('\n'), hl: [1], note: 'Only the nonlinear static analysis uses the law.' },
        { name: 'NL_INFO.dat', text: ['1                        technique (1 load control, 2 arc length)', '20                       load steps', '30                       iterations per step', '1.0D-8                   tolerance', '1                        output every step', 'STRESS CAUCHY'].join('\n'), hl: [6], note: 'Cauchy (default), PK2 or LINEAR stresses in the output.' },
      ]);
      plot.redraw();
    }
    upd();
  }
})(window.SC);
