/* MUL2 capability showcase - piezoresistive sensor in time (109).

   The specimen of the thesis of Z. Wu (2 x 2 x 12 mm, carbon black and
   nanotubes in PDMS) computed by MUL2: analysis 109 in time with the
   viscoelastic matrix (Gent law + PRONY 0.09 28.3 s) and the conduction
   law of the thesis (PZZHI). The curves are the output of
   EXAMPLES/GENERAL/PIEZORESISTIVE_SENSOR/sensor_time.py
   (data/sensor_time.js): nothing is computed here but the drawing. */
'use strict';

(function (SC) {
  const h = SC.h;

  SC.sections.push({
    id: 'sensor',
    title: 'Piezoresistive sensor in time',
    sub: 'Analysis 109: viscoelastic filled polymer',
    kicker: 'Analysis 109 · time',
    lead: 'A polymer filled with conductive particles changes its resistance when it is stretched. With a viscoelastic matrix the strain, and so the signal, also depends on time. Analysis 109 solves mechanics and electric conduction together, step by step in time: here the specimen of the thesis of Z. Wu under a constant load and under a cyclic load, as computed by MUL2.',
    mount(root) {
      const D = (window.SHOWCASE_DATA || {}).sensorTime;
      if (!D) { root.append(h('div.card', 'Data missing: run EXAMPLES/GENERAL/PIEZORESISTIVE_SENSOR/sensor_time.py.')); return null; }
      const P = D.params;
      const st = { kind: 'creep', k: 0, playing: false };
      const series = () => D[st.kind];
      const bar = SC.canvas2d('', drawBar);
      bar.wrap.style.height = '230px';
      const plot = SC.canvas2d('', drawTime);
      plot.wrap.style.height = '330px';
      const loop = SC.canvas2d('', drawLoop);
      loop.wrap.style.height = '300px';
      const meter = h('div.row', { style: { gap: '10px', flexWrap: 'wrap' } });
      const playBtn = h('button.btn.primary', '▶ Play');
      const slider = SC.slider(0, 1, 1, 0, (v) => { stop(); st.k = v | 0; redraw(); });
      const loopTitle = h('h3');
      const loopNote = h('div.small.muted');
      const input = SC.inputCard('How it is written in the input', 'The files of the run that differ from a static 109: the PRONY record and TIME_RESP.dat. Highlighted: what makes it an analysis in time.');

      root.append(
        h('div.grid.stage',
          h('div.card', h('h3', 'The specimen: end traction, stretch and resistance between the end electrodes'), bar.wrap, meter,
            h('div.row', { style: { marginTop: '8px', alignItems: 'center', gap: '10px' } }, playBtn, h('div', { style: { flex: '1' } }, slider)),
            plot.wrap),
          h('div.card', h('h3', 'Load history'),
            SC.control('TIME_RESP.dat', SC.seg([{ v: 'creep', t: 'Creep and recovery' }, { v: 'cyclic', t: 'Cyclic load' }], st.kind, (v) => { st.kind = v; st.k = 0; setup(); })),
            h('div#sensor-what.small'),
            h('div', { style: { marginTop: '10px' } }, loopTitle, loop.wrap, loopNote))),
        h('div.grid.two', { style: { marginTop: '16px' } },
          h('div.card', h('h3', 'Quasi-linear viscoelasticity at finite strain'),
            h('p', { html: 'The record <code>PRONY id g₁ τ₁ [g₂ τ₂ …]</code> makes the material of an ISO-M (or HYPER) record viscoelastic in the nonlinear analyses in time (Fung’s quasi-linear law). The second Piola–Kirchhoff stress is the hereditary integral of the elastic stress S₀(E):' }),
            h('div.formula', { html: 'S(t) = ∫ G(t − u) dS₀/du du,&nbsp;&nbsp; G(t) = g<sub>∞</sub> + Σ g<sub>i</sub> e<sup>−t/τ<sub>i</sub></sup>,&nbsp; g<sub>∞</sub> = 1 − Σ g<sub>i</sub>' }),
            h('p', { html: 'Every integration point keeps S₀ and one internal stress H<sub>i</sub> per term, updated exactly for an elastic stress linear within the step:' }),
            h('div.formula', { html: 'H<sub>i</sub><sup>n+1</sup> = e<sup>−Δt/τ<sub>i</sub></sup> H<sub>i</sub><sup>n</sup> + τ<sub>i</sub>(1 − e<sup>−Δt/τ<sub>i</sub></sup>)/Δt (S₀<sup>n+1</sup> − S₀<sup>n</sup>),&nbsp; S = g<sub>∞</sub>S₀ + Σ g<sub>i</sub>H<sub>i</sub>' }),
            h('ul',
              h('li', { html: 'The ISO-M / HYPER constants are the <b>instantaneous</b> ones, g<sub>∞</sub> times them the long-term ones. Here the Gent law of the thesis (μ₀ = 0.79 MPa, J<sub>m</sub> = 4.07, ν = 0.47) with g₁ = 0.09, τ₁ = 28.3 s (G<sub>∞</sub>/G₀ = 0.91, thesis Table 4.4).' }),
              h('li', { html: 'Tangent: (g<sub>∞</sub> + Σ g<sub>i</sub>τ<sub>i</sub>(1 − e<sup>−Δt/τ<sub>i</sub></sup>)/Δt) times the elastic one; Newton keeps its quadratic convergence.' }),
              h('li', { html: 'The conduction law depends on the strain only: the resistance follows the strain, so it <b>creeps</b> under a constant load and <b>lags</b> a cyclic load. Under an imposed stretch the force relaxes while R stays constant.' }))),
          h('div.card', h('h3', 'Analysis in time (108 and 109)'),
            h('ul',
              h('li', { html: 'With <code>TIME_RESP.dat</code> in the input the steps of 108/109 are times (TI TF NSTEP and SEGMENT) and the load factor of step n is the amplitude a(t<sub>n</sub>) of the load records (STEP, RAMP, SINU …): any load history, not only a ramp.' }),
              h('li', { html: 'Here the steps are quasi-static: time enters through the materials (the first period of the specimen is far below a second). The record DYNAMIC adds the inertia (Newmark) and the heat capacity (θ-method) for impacts, vibrations and Joule warm-up. Step 0 is the unloaded state at TI, which gives R₀.' }),
              h('li', { html: 'Output: the TIME column of <code>DYNAMIC/RESISTANCE.dat</code>, TIME_HISTORY.dat and the reactions in time, one VTU per output step (a ParaView animation: <code>RESULTS_PARA_01.pvd</code>).' }),
              h('li', { html: 'A PRONY material needs the time file; without it 108/109 are unchanged (the regression examples are bit-identical).' })),
            h('h3', { style: { marginTop: '12px' } }, 'Verified'),
            h('ul',
              h('li', { html: 'Creep of a bar under a constant end traction (small strain): the strain read back from R/R₀ follows the creep function of the standard linear solid 1/g<sub>∞</sub> − (1/g<sub>∞</sub> − 1) e<sup>−g<sub>∞</sub>t/τ</sup> to 3 · 10⁻⁴.' }),
              h('li', { html: 'Relaxation after a ramp: R/R₀ constant while the end is held (to round-off), the end force relaxes as g<sub>∞</sub> + g τ/t<sub>r</sub>(1 − e<sup>−t<sub>r</sub>/τ</sup>) e<sup>−(t−t<sub>r</sub>)/τ</sup> to 1.5 · 10⁻⁴.' }),
              h('li', { html: 'The update of the law reproduces the relaxation of a linear ramp exactly (10⁻¹³) for any step size; the tangent matches finite differences.' })))),
        input);

      let timer = null;
      function stop() { if (timer) clearInterval(timer); timer = null; playBtn.textContent = '▶ Play'; }
      playBtn.addEventListener('click', () => {
        if (timer) { stop(); return; }
        if (st.k >= series().t.length - 1) st.k = 0;
        playBtn.textContent = '■ Pause';
        timer = setInterval(() => {
          st.k++;
          if (st.k >= series().t.length - 1) { st.k = series().t.length - 1; stop(); }
          slider.value = st.k;
          redraw();
        }, st.kind === 'creep' ? 70 : 90);
      });

      function setup() {
        stop();
        const s = series();
        slider.max = s.t.length - 1; slider.value = st.k;
        document.getElementById('sensor-what').innerHTML = st.kind === 'creep'
          ? `End traction ${SC.fmt(P.T0, 2)} MPa applied in 1 s, held to 150 s, removed in 1 s; recovery to 300 s (${s.t.length - 1} steps). The strain creeps from the instantaneous value of the Gent law to the long-term one (dashed lines, closed form) and the resistance with it.`
          : `End traction ${SC.fmt(P.T0, 2)}·(1 − cos 2πt/T)/2 MPa, period T = ${P.period} s ≈ τ, ${P.cycles} cycles (${s.t.length - 1} steps). The strain lags the load: the resistance, plotted against the load, draws a loop.`;
        loopTitle.textContent = 'R/R₀ against the end traction';
        loopNote.textContent = st.kind === 'creep'
          ? 'Loading and unloading at the same rate do not retrace the same curve: the steps of the creep at constant load (vertical) and of the recovery at zero load.'
          : 'Loading and unloading do not retrace the same curve: the area of the loop is the viscous lag of the sensor signal (thin here, with only 9 % of the stiffness that relaxes). A purely elastic matrix would give a single curve.';
        updateInput();
        redraw();
      }
      function redraw() {
        bar.redraw(); plot.redraw(); loop.redraw();
        const s = series(), k = st.k;
        meter.replaceChildren(SC.stat(SC.fmt(s.t[k], 1) + ' s', 'time'), SC.stat(SC.fmt(s.load[k], 3) + ' MPa', 'traction'),
          SC.stat(SC.fmt(100 * s.strain[k], 2) + ' %', 'strain'), SC.stat(SC.fmt(s.ratio[k], 4), 'R / R₀'));
      }

      const BG = '#070b16', GRID = 'rgba(99,140,255,0.15)', TXT = '#8b9cc0';
      const C_LOAD = 'rgba(232,236,244,0.75)', C_STRAIN = '#60a5fa', C_R = '#f87171';
      const range = (a) => [Math.min(...a), Math.max(...a)];

      function drawBar(ctx, W, H) {
        ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
        const s = series(), k = st.k;
        const eMax = Math.max(...s.strain), e = s.strain[k];
        const rr = range(s.ratio);
        const L0 = P.length, scale = (W - 170) / (L0 * (1 + eMax));
        const x0 = 70, yc = H / 2, w0 = P.width * scale * 2.2;
        // lateral contraction of the Gent law, approximated for the drawing
        const lat = Math.pow(1 + e, -P.nu);
        const len = L0 * (1 + e) * scale, wid = w0 * lat;
        const t = rr[1] > rr[0] ? (s.ratio[k] - rr[0]) / (rr[1] - rr[0]) : 0;
        // reference outline
        ctx.strokeStyle = 'rgba(232,236,244,0.25)'; ctx.setLineDash([4, 4]);
        ctx.strokeRect(x0, yc - w0 / 2, L0 * scale, w0); ctx.setLineDash([]);
        // the specimen, coloured by R/R0 (range of the run)
        const grd = ctx.createLinearGradient(x0, 0, x0 + len, 0);
        grd.addColorStop(0, SC.rgb(SC.sequential(0.15 + 0.8 * t))); grd.addColorStop(1, SC.rgb(SC.sequential(0.15 + 0.8 * t)));
        ctx.fillStyle = grd; ctx.fillRect(x0, yc - wid / 2, len, wid);
        // filler particles (drawn), moved affinely with the specimen
        ctx.fillStyle = 'rgba(10,10,10,0.55)';
        for (let i = 0; i < 90; i++) {
          const u = ((i * 0.6180339887) % 1), v = ((i * 0.7548776662) % 1);
          ctx.beginPath(); ctx.arc(x0 + u * len, yc - wid / 2 + (0.08 + 0.84 * v) * wid, 2, 0, 2 * Math.PI); ctx.fill();
        }
        // electrodes and the meter
        ctx.fillStyle = '#d4a017';
        ctx.fillRect(x0 - 8, yc - wid / 2 - 4, 8, wid + 8); ctx.fillRect(x0 + len, yc - wid / 2 - 4, 8, wid + 8);
        ctx.strokeStyle = '#d4a017'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x0 - 4, yc - wid / 2 - 4); ctx.lineTo(x0 - 4, 22); ctx.lineTo(x0 + len + 4, 22); ctx.lineTo(x0 + len + 4, yc - wid / 2 - 4); ctx.stroke();
        const mx = x0 + len / 2;
        ctx.fillStyle = BG; ctx.fillRect(mx - 46, 10, 92, 24); ctx.strokeRect(mx - 46, 10, 92, 24);
        ctx.fillStyle = '#e8ecf4'; ctx.font = '12px Consolas, monospace'; ctx.textAlign = 'center';
        ctx.fillText('R/R₀ ' + SC.fmt(s.ratio[k], 4), mx, 26);
        // fixed end and the traction
        ctx.strokeStyle = TXT; ctx.lineWidth = 1;
        for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(x0 - 10, yc + i * 9); ctx.lineTo(x0 - 20, yc + i * 9 + 7); ctx.stroke(); }
        const f = s.load[k] / P.T0;
        if (f > 0.01) {
          ctx.strokeStyle = '#34d399'; ctx.fillStyle = '#34d399'; ctx.lineWidth = 2.5;
          const ax = x0 + len + 12, al = 20 + 50 * f;
          ctx.beginPath(); ctx.moveTo(ax, yc); ctx.lineTo(ax + al, yc); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(ax + al + 9, yc); ctx.lineTo(ax + al, yc - 6); ctx.lineTo(ax + al, yc + 6); ctx.fill();
          ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'left';
          ctx.fillText(SC.fmt(s.load[k], 3) + ' MPa', ax + 2, yc + 20);
        }
        ctx.fillStyle = TXT; ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('12 mm specimen (drawing not to scale across); colour: R/R₀ in its range over the run', 10, H - 8);
      }

      function drawTime(ctx, W, H) {
        ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
        const s = series(), k = st.k, n = s.t.length;
        const pad = { l: 46, r: 46, t: 24, b: 30 };
        const tr = [s.t[0], s.t[n - 1]];
        const X = (t) => pad.l + (t - tr[0]) / (tr[1] - tr[0]) * (W - pad.l - pad.r);
        const panels = [
          ['traction [MPa]', s.load, C_LOAD, null],
          ['strain', s.strain, C_STRAIN, st.kind === 'creep' ? [P.strain_inst, P.strain_long] : null],
          ['R / R₀', s.ratio, C_R, null]];
        const ph = (H - pad.t - pad.b) / 3;
        ctx.font = '11px Inter, Segoe UI, sans-serif';
        panels.forEach(([lab, y, col, refs], p) => {
          const top = pad.t + p * ph, bot = top + ph - 10;
          let [lo, hi] = range(y.concat(refs || []));
          if (hi - lo < 1e-12) { hi = lo + 1; }
          const m = 0.08 * (hi - lo); lo -= m; hi += m;
          const Y = (v) => bot - (v - lo) / (hi - lo) * (bot - top);
          ctx.strokeStyle = GRID; ctx.lineWidth = 1; ctx.strokeRect(pad.l, top, W - pad.l - pad.r, bot - top);
          (refs || []).forEach((v) => { ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(96,165,250,0.6)'; ctx.beginPath(); ctx.moveTo(pad.l, Y(v)); ctx.lineTo(W - pad.r, Y(v)); ctx.stroke(); ctx.setLineDash([]); });
          ctx.strokeStyle = col; ctx.globalAlpha = 0.3; ctx.lineWidth = 1.5;
          ctx.beginPath(); y.forEach((v, i) => (i ? ctx.lineTo(X(s.t[i]), Y(v)) : ctx.moveTo(X(s.t[i]), Y(v)))); ctx.stroke();
          ctx.globalAlpha = 1; ctx.lineWidth = 2.2;
          ctx.beginPath(); for (let i = 0; i <= k; i++) (i ? ctx.lineTo(X(s.t[i]), Y(y[i])) : ctx.moveTo(X(s.t[i]), Y(y[i]))); ctx.stroke();
          ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(s.t[k]), Y(y[k]), 4, 0, 2 * Math.PI); ctx.fill();
          ctx.fillStyle = TXT; ctx.textAlign = 'right';
          ctx.fillText(SC.fmt(hi - m, 3), pad.l - 4, top + 10); ctx.fillText(SC.fmt(lo + m, 3), pad.l - 4, bot);
          ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.fillText(lab, pad.l + 70, top + 12);
        });
        ctx.fillStyle = TXT; ctx.textAlign = 'center';
        for (let q = 0; q <= 5; q++) { const t = tr[0] + (tr[1] - tr[0]) * q / 5; ctx.fillText(SC.fmt(t, 0), X(t), H - pad.b + 14); }
        ctx.fillText('time [s]', (pad.l + W - pad.r) / 2, H - 4);
        ctx.strokeStyle = 'rgba(232,236,244,0.35)'; ctx.beginPath(); ctx.moveTo(X(s.t[k]), pad.t); ctx.lineTo(X(s.t[k]), H - pad.b - 10); ctx.stroke();
      }

      function drawLoop(ctx, W, H) {
        ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
        const s = series(), k = st.k;
        const pad = { l: 56, r: 14, t: 14, b: 34 };
        const xr = range(s.load), yr = range(s.ratio);
        const mx = 0.05 * (xr[1] - xr[0]), my = 0.06 * (yr[1] - yr[0]);
        const X = (v) => pad.l + (v - xr[0] + mx) / (xr[1] - xr[0] + 2 * mx) * (W - pad.l - pad.r);
        const Y = (v) => H - pad.b - (v - yr[0] + my) / (yr[1] - yr[0] + 2 * my) * (H - pad.t - pad.b);
        ctx.strokeStyle = GRID; ctx.strokeRect(pad.l, pad.t, W - pad.l - pad.r, H - pad.t - pad.b);
        ctx.strokeStyle = C_R; ctx.globalAlpha = 0.3; ctx.lineWidth = 1.5;
        ctx.beginPath(); s.load.forEach((v, i) => (i ? ctx.lineTo(X(v), Y(s.ratio[i])) : ctx.moveTo(X(v), Y(s.ratio[i])))); ctx.stroke();
        ctx.globalAlpha = 1; ctx.lineWidth = 2.2;
        ctx.beginPath(); for (let i = 0; i <= k; i++) (i ? ctx.lineTo(X(s.load[i]), Y(s.ratio[i])) : ctx.moveTo(X(s.load[i]), Y(s.ratio[i]))); ctx.stroke();
        ctx.fillStyle = C_R; ctx.beginPath(); ctx.arc(X(s.load[k]), Y(s.ratio[k]), 4.5, 0, 2 * Math.PI); ctx.fill();
        ctx.fillStyle = TXT; ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'center';
        [xr[0], 0.5 * (xr[0] + xr[1]), xr[1]].forEach((v) => ctx.fillText(SC.fmt(v, 2), X(v), H - pad.b + 14));
        ctx.fillText('end traction [MPa]', (pad.l + W - pad.r) / 2, H - 4);
        ctx.textAlign = 'right';
        [yr[0], 0.5 * (yr[0] + yr[1]), yr[1]].forEach((v) => ctx.fillText(SC.fmt(v, 3), pad.l - 4, Y(v) + 4));
      }

      function updateInput() {
        const time = st.kind === 'creep'
          ? ['0.0  0.1                 TI TF (first step: 0.1 s)', '1                        NSTEP', '1                        output every step', '0                        specific output steps', '---', '2                        load records (curve 1)', 'RAMP  0.0    1.0   1.0   traction on in 1 s', 'RAMP  150.0  151.0 -1.0  off at 150 s', 'SEGMENT  1.0   9', 'SEGMENT  150.0 60', 'SEGMENT  151.0 10', 'SEGMENT  300.0 60']
          : ['0.0  1.25                TI TF (first step)', '1                        NSTEP', '1                        output every step', '0                        specific output steps', '---', '2                        load records (curve 1)', 'STEP  0.0   0.5          mean value', `SINU  -1.5708  ${SC.fmt(2 * Math.PI / P.period, 6)}  0.5   (1 − cos ωt)/2`, `SEGMENT  ${P.cycles * P.period}  ${24 * P.cycles - 1}`];
        input.set([
          { name: 'MATERIAL.dat', text: ['1  4', '', 'ISO-M  1   2.3226   0.47   1.05D-9', 'HYPER  1   GENT  4.07', 'PRONY  1   0.09  28.3', 'PZZHI  1   1.0  7.245D6  1.0D-7  0.2969  1.0177  1.0'].join('\n'), hl: [5], note: 'mm, MPa, s. PRONY: g₁ = 0.09 and τ₁ = 28.3 s of the instantaneous Gent law (G∞/G₀ = 0.91). PZZHI: the conduction law of the thesis (conductivity 1, γ = 7.245 nm⁻¹, s₀ = 0.1 nm, A₁, B, q).' },
          { name: 'TIME_RESP.dat', text: time.join('\n'), hl: [7, 8, 9, 10, 11, 12], note: 'Present in the input folder: the steps of 109 are times; the amplitude of the load records multiplies the traction of BC.dat. Without this file 109 ramps the load over the NL_INFO steps.' },
          { name: 'BC.dat', text: ['6', '', 'D-PLANE  1   0 1 0 0      N 0.0 N    symmetry y = 0', 'D-PLANE  2   1 0 0 0      0.0 N N    symmetry x = 0', 'D-PLANE  3   0 0 1 0      N N 0.0    symmetry z = 0', 'F-TRACT  4   0 1 0 -12.0  0 0.4 0    end traction (× a(t))', 'V-PLANE 20   0 1 0 0      1.0        electrode', 'V-PLANE 21   0 1 0 -12.0  0.0        electrode'].join('\n'), hl: [6], note: 'Only the mechanical loads follow a(t); the electrodes keep their voltage from step 0 (R₀).' },
          { name: 'ANALYSIS.dat', text: ['109', '', '4 modes', '', 'NONE', 'MITC', 'NONE'].join('\n'), hl: [1], note: 'B4 elements along the specimen, 2 × 2 Q9 Lagrange sub-elements (LE9) on the section: the CUF model of the thesis.' },
        ]);
      }

      setup();
      return stop;
    },
  });
})(window.SC);
