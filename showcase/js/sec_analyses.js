/* MUL2 capability showcase - the analyses (User Guide "Time, buckling,
   frequency and nonlinear analyses"). */
'use strict';

(function (SC) {
  const h = SC.h;

  // small sketches (SVG paths in a 200 x 90 box)
  function sketch(kind) {
    const W = 200, H = 90;
    let body = '';
    const axis = '<path d="M14 78 H192 M14 78 V8" stroke="#5d6f94" stroke-width="1" fill="none"/>';
    const curve = (pts, col, dash) => `<path d="${pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ')}" stroke="${col}" stroke-width="2.2" fill="none"${dash ? ' stroke-dasharray="5 4"' : ''}/>`;
    const f = (fn, a = 0, b = 1, n = 80) => Array.from({ length: n + 1 }, (_, k) => { const t = a + (b - a) * k / n; return [14 + 176 * (t - a) / (b - a), fn(t)]; });
    switch (kind) {
      case 101:
        body = '<path d="M20 20 V70" stroke="#8b9cc0" stroke-width="3"/>' +
          curve(f((t) => 24 + 0 * t, 0, 1).map((p) => [p[0] + 6, p[1]]), '#5d6f94', true) +
          curve(f((t) => 24 + 40 * t * t * (3 - t) / 2, 0, 1).map((p) => [p[0] + 6, p[1]]), '#638cff') +
          '<path d="M184 66 v14 m-4 -5 l4 5 l4 -5" stroke="#f59e42" stroke-width="2" fill="none"/>';
        return `<svg viewBox="0 0 ${W} ${H}">${body}</svg>`;
      case 103:
        body = '<path d="M20 15 V75" stroke="#8b9cc0" stroke-width="3"/>' +
          [1, 2].map((m, i) => curve(f((t) => 45 + (i ? -1 : 1) * 22 * (Math.cosh(m === 1 ? 1.875 * t : 4.694 * t) - Math.cos(m === 1 ? 1.875 * t : 4.694 * t) - (m === 1 ? 0.734 : 1.018) * (Math.sinh(m === 1 ? 1.875 * t : 4.694 * t) - Math.sin(m === 1 ? 1.875 * t : 4.694 * t))) / 2, 0, 1).map((p) => [p[0] + 6, p[1]]), i ? '#a78bfa' : '#638cff')).join('');
        return `<svg viewBox="0 0 ${W} ${H}">${body}</svg>`;
      case 104:
        return `<svg viewBox="0 0 ${W} ${H}">${axis}${curve(f((t) => 43 - 30 * Math.exp(-2.2 * t) * Math.cos(28 * t) + 0 * t, 0, 1, 160), '#22d3ee')}</svg>`;
      case 105:
        body = axis + curve(f((t) => 78 - 62 * (1 - Math.exp(-6 * t)), 0, 1), '#638cff') +
          '<path d="M14 18 H192" stroke="#f87171" stroke-width="1.5" stroke-dasharray="5 4"/>' +
          '<text x="150" y="13" fill="#f87171" font-size="11">λcr</text>';
        return `<svg viewBox="0 0 ${W} ${H}">${body}</svg>`;
      case 106:
        return `<svg viewBox="0 0 ${W} ${H}">${axis}${curve(f((t) => 74 - 10 / Math.sqrt(Math.pow(1 - Math.pow(t / 0.35, 2), 2) + 0.004) * 0.5 - 4 / Math.sqrt(Math.pow(1 - Math.pow(t / 0.8, 2), 2) + 0.01) * 0.5, 0.02, 1, 200).map((p) => [p[0], Math.max(8, p[1])]), '#34d399')}</svg>`;
      case 109:
        body = axis + curve(f((t) => (t < 0.5 ? 70 - 34 * (1 - 0.2 * Math.exp(-6 * t)) * Math.min(1, t * 30) : 70 - 34 * 0.8 * Math.exp(-6 * (t - 0.5)) * (t < 0.52 ? 1 : 0.95)), 0, 1, 160), '#f87171') +
          '<text x="96" y="16" fill="#8b9cc0" font-size="10">R/R₀ in time: creep</text>';
        return `<svg viewBox="0 0 ${W} ${H}">${body}</svg>`;
      default:
        body = axis + curve(f((t) => { const u = 3 * t; const lam = u * (u - 1.2) * (u - 2.4); return 70 - 22 * lam; }, 0, 1, 120).map((p) => [p[0], Math.min(78, Math.max(8, p[1]))]), '#f59e42') +
          '<text x="60" y="16" fill="#8b9cc0" font-size="10">arc length through limit points</text>';
        return `<svg viewBox="0 0 ${W} ${H}">${body}</svg>`;
    }
  }

  const LIST = [
    { id: 101, name: 'Linear static', file: '—', out: 'STATIC/POST_POINT.dat, VTK fields', txt: 'Displacements, strains and stresses; exact elimination of the constraints; PARDISO. With temperature: monolithic thermoelastic system; with potential: electrodes and charges.' },
    { id: 103, name: 'Free vibration', file: '—', out: 'DYNAMIC/FREQUENCIES.dat, mode shapes', txt: 'Natural frequencies and modes (ARPACK / dense). Free structures give the rigid-body modes first. Piezo: short / open circuit; temperature: modes of the prestressed structure.' },
    { id: 104, name: 'Time response', file: 'TIME_RESP.dat', out: 'DYNAMIC/TIME_HISTORY.dat', txt: 'Newmark (average acceleration by default), Rayleigh damping, several load curves, variable step, initial static state or velocity; transient heat with the θ-method.' },
    { id: 105, name: 'Linear buckling', file: '—', out: 'DYNAMIC/BUCKLING_FACTORS.dat, modes', txt: 'Load factors λ and buckling modes from the geometric stiffness of the static state (including thermal pre-stress).' },
    { id: 106, name: 'Frequency response', file: 'FREQ_RESP.dat', out: 'DYNAMIC/FREQ_HISTORY.dat', txt: 'Harmonic response over a frequency range, with damping; coupled thermo-electro-mechanical fields.' },
    { id: 108, name: 'Geometrically nonlinear static', file: 'NL_INFO.dat', out: 'DYNAMIC/TIME_HISTORY.dat, STATIC/', txt: 'Total Lagrangian, Newton iterations; load control or Crisfield arc length through snap-through and snap-back; hyperelastic Neo-Hooke and Mooney–Rivlin materials (HYPER); MITC on the whole Green strain.' },
    { id: 109, name: 'Piezoresistive (electric conduction)', file: 'NL_INFO.dat [TIME_RESP.dat]', out: 'DYNAMIC/RESISTANCE.dat, ELECTRODES.dat', txt: 'The nonlinear analysis with electric conduction: conductivity of filled polymers that changes with the strain (PZNET, PZZHI), metal electrodes (PZMET) and contacts, Joule heating; in time with viscoelastic materials (PRONY).' },
  ];

  // details and input of every analysis (User Guide, chapter "Time, buckling, frequency and nonlinear analyses")
  const KW = { 101: 'STATIC', 103: 'MODAL', 104: 'TIME', 105: 'BUCKLING', 106: 'FREQUENCY', 108: 'NONLINEAR', 109: 'CONDUCTION' };
  const DETAIL = {
    101: {
      pts: ['Exact elimination of the constrained DOFs; PARDISO direct solver (symmetric, or non-symmetric monolithic with temperature).',
        'Results at points (PNT) and on grids (PARA/VTU/GMSH), in the element (LOC) or global (GLB) frame.',
        'ENRG: strain energy per element, and the share of beams, plates and solids.'],
      extra: null,
    },
    103: {
      pts: ['Record 2 of ANALYSIS.dat: the number of modes. ARPACK for large problems, a dense solver for small ones (WORK/ARPACK_SOLVER_INFO.dat says which).',
        'Loads are ignored, only the constraints matter; a free structure gives its rigid-body modes first (request 6 more).',
        'Modes normalised to unit modal mass. Piezo: grounded electrodes = short circuit, floating = open circuit. Temperature: modes of the prestressed structure.'],
      extra: null,
    },
    104: {
      pts: ['Newmark (β = 1/4, γ = 1/2 by default), Rayleigh damping, θ-method for the temperature, the potential without inertia.',
        'Amplitudes: STEP, RAMP, IMPU, SINU and windowed bursts (HASU, HACU, WPSU); several curves with CURVE k on the BC.dat records.',
        'Variable step (SEGMENT), initial static state (U0 STATIC) or velocity (V0); output in DYNAMIC/TIME_HISTORY.dat.'],
      extra: { name: 'TIME_RESP.dat', text: '0.0  0.5                 TI  TF\n1000                     NSTEP\n10                       output every 10 steps\n0                        number of extra output steps\n---------------------\n1                        number of time loads\nSTEP 0.0 1.0\nNEWMARK 0.25 0.5         (optional)\nRAYLEIGH 0.0 1.0D-4      (optional)  alpha beta\nU0 STATIC 1.0            (optional)', hl: [7] },
    },
    105: {
      pts: ['(K + λ K_G) x = 0 from the stress of the static state of the reference loads (thermal pre-stress included).',
        'Number of factors = number of modes of ANALYSIS.dat; DYNAMIC/BUCKLING_FACTORS.dat and the mode shapes.',
        'Sparse PARDISO + ARPACK; a dense fallback (≤ 8000 DOF) when K is not positive definite (uncondensed potential).'],
      extra: null,
    },
    106: {
      pts: ['(K − ω²M + iωC) x = F on N+1 frequencies; loads of BC.dat as unit harmonic amplitudes.',
        'Temperature rows with iωρc and the thermoelastic heating (T0).',
        'DYNAMIC/FREQ_HISTORY.dat: real and imaginary parts of u, T and the potential at every PNT.'],
      extra: { name: 'FREQ_RESP.dat', text: '0.0  400.0               FI FF  [Hz]\n400                      number of steps\n1                        output every n\nRAYLEIGH 12.0 0.0        (optional)\nT0 293.0                 (optional)', hl: [1, 2] },
    },
    108: {
      pts: ['Total Lagrangian, Green strain, second Piola-Kirchhoff stress; Newton with the tangent rebuilt at every iteration; dead loads.',
        'Technique 1 load control, technique 2 Crisfield arc length through snap-through and snap-back (λ unknown).',
        'HYPER materials (Neo-Hooke, Mooney-Rivlin); MITC on the whole Green strain; output STRESS CAUCHY, PK2 or LINEAR.',
        'Page 11 animates load control and arc length step by step.'],
      extra: { name: 'NL_INFO.dat', text: '2                        technique: arc length\n100                      maximum number of steps\n30                       maximum iterations per step\n1.0D-8                   relative residual tolerance\n1                        output every n steps\n0 0 0 3.0                ds0 dsmin dsmax lambda_max\nSTRESS CAUCHY            (optional)', hl: [1, 6] },
    },
    109: {
      pts: ['The Newton loop of 108 with the charge balance div J = 0, J = −K(E, T) grad φ, and the Joule heat as a source of the temperature; electric and thermal loads at their full value from step 0 (the unloaded state gives R₀).',
        'Conduction laws: PZNET (tunnelling network of the filler), PZZHI (law of the thesis of Z. Wu), PZMET (metal electrodes); V-CONTACT for the contact resistance; MEASURE for four-wire readings.',
        'With TIME_RESP.dat the steps are times and the loads follow its curve; PRONY materials relax and creep (quasi-linear viscoelasticity).',
        'Page 12 shows the specimen of the thesis in creep and under a cyclic load.'],
      extra: { name: 'TIME_RESP.dat', text: '0.0  0.1                 TI TF of the first step\n1                        NSTEP\n1                        output every step\n0                        extra output steps\n---\n2                        load records\nRAMP  0.0  1.0  1.0      load on in 1 s\nRAMP  150.0  151.0 -1.0  load off at 150 s\nSEGMENT  150.0  60\nSEGMENT  300.0  60', hl: [7, 8, 9, 10] },
    },
  };

  SC.sections.push({
    id: 'analyses',
    title: 'Analyses',
    sub: 'Static, modal, transient, buckling, frequency, nonlinear',
    kicker: 'Solution types',
    lead: 'The first record of ANALYSIS.dat selects the analysis. Elements, expansions, joints and fields are the same in all of them: a model built once runs in every analysis. Click a card for the details and the input files.',
    mount(root) {
      let sel = 101;
      const detail = h('div.card', { style: { marginTop: '16px' } });
      const input = SC.inputCard('How it is written in the input');
      const cards = LIST.map((a) => {
        const c = h('div.card.pick', { style: { cursor: 'pointer' } },
          h('div.row', h('h2', a.name), h('div.code', { style: { textAlign: 'right', flex: '0 0 auto' } }, String(a.id))),
          h('div', { html: sketch(a.id), style: { margin: '8px 0', height: '90px' } }),
          h('p', a.txt),
          h('table.t', h('tr', h('th', 'Extra input'), h('td', a.file)), h('tr', h('th', 'Main output'), h('td', a.out))));
        c.addEventListener('click', () => { sel = a.id; update(); detail.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
        return c;
      });
      root.append(h('div.cards', cards), detail, input,
        h('div.note', { style: { marginTop: '16px' } }, 'The loads and prescribed values are those of BC.dat in every analysis; the extra file only says how they vary in time, frequency or load factor.'));
      function update() {
        cards.forEach((c, i) => c.classList.toggle('sel', LIST[i].id === sel));
        const a = LIST.find((q) => q.id === sel), d = DETAIL[sel];
        detail.innerHTML = '';
        detail.append(h('h3', `${a.id} · ${a.name}`), h('ul', d.pts.map((p) => h('li', p))));
        const an = [`${sel}`, '', '10 modes', '', 'MITC', 'MITC', 'NONE'];
        const files = [{ name: 'ANALYSIS.dat', text: an.join('\n'), hl: [1, ...(sel === 103 || sel === 105 ? [3] : [])], note: `Record 1 = ${sel} (or <code>ANALYSIS ${KW[sel]}</code> in the keyword format)${sel === 103 || sel === 105 ? '; record 2 = number of modes / load factors' : ''}.` }];
        if (d.extra) files.push({ ...d.extra, note: `${d.extra.name} is read from the input folder together with the model.` });
        input.set(files);
      }
      update();
    },
  });
})(window.SC);
