/* MUL2 capability showcase - Joule heater (109 with radiation).

   The bar of the report of A. Cellai, M. Salvo et al. (SIU Spoke 8.5.3,
   bio-based epoxy with 20 phr of recycled carbon fibres, Fig. 15b)
   computed by MUL2: analysis 109, voltage on its own curve, convection
   and radiation of the skin, heat capacity in time. The curves are the
   output of EXAMPLES/GENERAL/JOULE_HEATER/heater_cellai.py
   (data/heater.js): nothing is computed here but the drawing. */
'use strict';

(function (SC) {
  const h = SC.h;

  SC.sections.push({
    id: 'heater',
    title: 'Joule heater',
    sub: 'Analysis 109: a conductive adhesive heated by its own current',
    kicker: 'Analysis 109 · Joule',
    lead: 'A voltage across a polymer filled with carbon fibres drives a current that heats it. Analysis 109 solves the current, the temperature and the deformation together: here the bar of the report of Cellai, Salvo et al. (bio-based epoxy with recycled carbon fibres), heated in air up to above its glass transition, as computed by MUL2 and compared with the thermal camera.',
    mount(root) {
      const D = (window.SHOWCASE_DATA || {}).heater;
      if (!D) { root.append(h('div.card', 'Data missing: run EXAMPLES/GENERAL/JOULE_HEATER/heater_cellai.py.')); return null; }
      const keys = Object.keys(D.steady);
      const st = { k: 0 };
      const tr = D.transient;
      const steady = SC.canvas2d('', drawSteady);
      steady.wrap.style.height = '340px';
      const bar = SC.canvas2d('', drawBar);
      bar.wrap.style.height = '200px';
      const plot = SC.canvas2d('', drawTime);
      plot.wrap.style.height = '240px';
      const meter = h('div.row', { style: { gap: '10px', flexWrap: 'wrap' } });
      const playBtn = h('button.btn.primary', '▶ Play');
      const slider = SC.slider(0, tr.length - 1, 1, 0, (v) => { stop(); st.k = v | 0; redraw(); });
      const id10 = D.identified['10'] || D.identified['10.0'];
      const rows = D.balance.map((b) => h('tr', h('td', SC.fmt(b.v, 1) + ' V'), h('td', SC.fmt(b.tav, 0) + ' °C'),
        h('td', SC.fmt(b.r10, 2) + ' Ω'), h('td', SC.fmt(b.r15, 2) + ' Ω')));

      root.append(
        h('div.grid.two',
          h('div.card', h('h3', 'Steady temperature against the voltage (20 phr bar, 18 × 8 × 1 mm)'), steady.wrap,
            h('div.small.muted', 'Dots: mean (●) and maximum (△) of the thermal camera, Fig. 15b of the report. Lines: the mean temperature of the top face computed by MUL2.')),
          h('div.card', h('h3', 'What the measurements say'),
            h('p', { html: `The report gives the conductivity (${SC.fmt(D.assumptions.sigma_measured, 1)} ± 10 S/m, two probes) but not the faces of the silver electrodes. With that conductivity none of the three possible layouts heats the bar as measured: current along the 18 mm (<b>ENDS</b>) gives a few degrees, through the 1 mm (<b>THICKNESS</b>) hundreds, across the 8 mm (<b>SIDES</b>) about two thirds of the rise.` }),
            h('p', { html: 'The energy balance of each measured point, V²/R = εσ<sub>SB</sub>S(T<sub>a</sub>⁴ − T<sub>a∞</sub>⁴) + hS(T − T<sub>∞</sub>), gives the resistance the bar must have had:' }),
            h('table.small', h('tr', h('th', 'V'), h('th', 'T mean'), h('th', 'R (h = 10)'), h('th', 'R (h = 15)')), ...rows),
            h('p', { html: `The same resistance at all the voltages: the curvature of T(V) is the radiation, the conductivity does not change with the temperature (no PTC up to 150 °C). One value, R = ${SC.fmt(id10.r, 2)} Ω, is the conductivity ${SC.fmt(id10.sigma, 1)} S/m across the 8 mm, about twice the two-probe value (a contact resistance in the measurement would explain it). With it MUL2 reproduces the three temperatures.` }),
            h('p.small.muted', { html: `Assumed (not in the report): ρ = ${D.assumptions.rho} kg/m³, c = ${D.assumptions.cp} J/(kg K), k = ${D.assumptions.k} W/(m K), ε = ${D.assumptions.eps}, h = ${D.assumptions.h} W/(m² K), no heat lost to the wires and the supports.` }))),
        h('div.grid.stage', { style: { marginTop: '16px' } },
          h('div.card', h('h3', 'Warm-up and cool-down at 3 V (record DYNAMIC: heat capacity)'), bar.wrap, meter,
            h('div.row', { style: { marginTop: '8px', alignItems: 'center', gap: '10px' } }, playBtn, h('div', { style: { flex: '1' } }, slider)),
            plot.wrap),
          h('div.card', h('h3', 'How it is computed'),
            h('ul',
              h('li', { html: 'Solid H8 mesh, fields u, T and φ; the current J₀ = −σJC⁻¹∇φ (<code>PZMET</code>) and its Joule heat are a source of the heat equation, solved together with the potential at every Newton iteration.' }),
              h('li', { html: '<code>V-PLANE 4 … 3.0 CURVE 2</code>: the voltage follows its own amplitude a₂(t) of <code>TIME_RESP.dat</code> (on at t = 0, off at 300 s), independently of the mechanical loads.' }),
              h('li', { html: '<code>Q-RAD id 0 0 0 0 ε T∞ T<sub>abs</sub></code>: radiation of the whole skin, εσ<sub>SB</sub>(T<sub>a</sub>⁴ − T<sub>a∞</sub>⁴) with its tangent 4εσ<sub>SB</sub>T<sub>a</sub>³ in every iteration; at 150 °C it carries as much heat as natural convection (<code>Q-CONV</code>).' }),
              h('li', { html: 'Temperatures counted from the room (T<sub>abs</sub> = 298.15 K), so that the transient starts from the room.' })),
            h('h3', { style: { marginTop: '12px' } }, 'Verified'),
            h('ul',
              h('li', { html: 'Radiating bar without prescribed temperatures: radiated power = V²/R₀ and the temperature of the lumped balance (3 · 10⁻⁵, also with convection).' }),
              h('li', { html: 'Warm-up of the radiating bar: the backward Euler steps of ρcV dT/dt = P − εσ<sub>SB</sub>S(T<sub>a</sub>⁴ − T<sub>a∞</sub>⁴) (10⁻⁴).' }),
              h('li', { html: 'Voltage ramp and on/off on its own curve: I = a(t)V₀/R₀ and the 1D backward Euler of the heat equation with the source a²q (2 · 10⁻⁹).' })))));

      let timer = null;
      function stop() { if (timer) clearInterval(timer); timer = null; playBtn.textContent = '▶ Play'; }
      playBtn.addEventListener('click', () => {
        if (timer) { stop(); return; }
        if (st.k >= tr.length - 1) st.k = 0;
        playBtn.textContent = '■ Pause';
        timer = setInterval(() => {
          st.k++;
          if (st.k >= tr.length - 1) { st.k = tr.length - 1; stop(); }
          slider.value = st.k;
          redraw();
        }, 90);
      });
      function redraw() {
        bar.redraw(); plot.redraw();
        const s = tr[st.k];
        meter.replaceChildren(SC.stat(SC.fmt(s.t, 0) + ' s', 'time'), SC.stat(s.t <= 300.5 && st.k > 0 ? '3 V' : '0 V', 'voltage'),
          SC.stat(SC.fmt(s.tav, 1) + ' °C', 'mean, top face'), SC.stat(SC.fmt(s.tmax, 1) + ' °C', 'maximum'));
      }

      const BG = '#070b16', GRID = 'rgba(99,140,255,0.15)', TXT = '#8b9cc0';
      const COLORS = ['#60a5fa', '#a78bfa', '#94a3b8', '#f87171', '#fb923c'];

      function drawSteady(ctx, W, H) {
        ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
        const pad = { l: 46, r: 12, t: 12, b: 32 };
        const tMax = 250;
        const X = (v) => pad.l + v / 3.1 * (W - pad.l - pad.r);
        const Y = (t) => H - pad.b - Math.min(t, tMax) / tMax * (H - pad.t - pad.b);
        ctx.strokeStyle = GRID; ctx.strokeRect(pad.l, pad.t, W - pad.l - pad.r, H - pad.t - pad.b);
        ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.fillStyle = TXT; ctx.textAlign = 'right';
        for (let t = 0; t <= tMax; t += 50) { ctx.fillText(String(t), pad.l - 4, Y(t) + 4); }
        ctx.textAlign = 'center';
        for (let v = 0; v <= 3; v += 0.5) ctx.fillText(SC.fmt(v, 1), X(v), H - pad.b + 14);
        ctx.fillText('voltage [V]', (pad.l + W - pad.r) / 2, H - 4);
        keys.forEach((key, i) => {
          const r = D.steady[key];
          ctx.strokeStyle = COLORS[i % COLORS.length]; ctx.lineWidth = key.includes('identified') ? 2.4 : 1.6;
          ctx.setLineDash(key.includes('h 15') ? [5, 4] : []);
          ctx.beginPath(); ctx.moveTo(X(0), Y(25));
          r.forEach((p) => ctx.lineTo(X(p.v), Y(p.tav))); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = COLORS[i % COLORS.length]; ctx.textAlign = 'right';
          ctx.fillText(key, W - pad.r - 8, H - pad.b - 8 - 14 * (keys.length - 1 - i));
        });
        const m = D.measured;
        ctx.fillStyle = '#e8ecf4'; ctx.strokeStyle = '#e8ecf4'; ctx.lineWidth = 1.4;
        m.v.forEach((v, i) => {
          ctx.beginPath(); ctx.arc(X(v), Y(m.tav[i]), 4.5, 0, 2 * Math.PI); ctx.fill();
          const x = X(v), y = Y(m.tmax[i]);
          ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x - 5, y + 4); ctx.lineTo(x + 5, y + 4); ctx.closePath(); ctx.stroke();
        });
      }

      function drawBar(ctx, W, H) {
        ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
        const s = tr[st.k];
        const lo = 25, hi = Math.max(...tr.map((r) => r.tmax));
        const bw = Math.min(W - 160, 18 * 16), bh = bw * 8 / 18;
        const x0 = (W - bw) / 2, y0 = (H - bh) / 2 + 6;
        const cw = bw / 9, ch = bh / 5;
        for (let j = 0; j < 5; j++) {
          for (let i = 0; i < 9; i++) {
            const t = s.top[i + 9 * j];
            ctx.fillStyle = SC.rgb(SC.sequential(Math.max(0, Math.min(1, (t - lo) / (hi - lo)))));
            ctx.fillRect(x0 + i * cw, y0 + bh - (j + 1) * ch, cw + 0.5, ch + 0.5);
          }
        }
        // the electrodes on the 18 x 1 sides (y = 0 and y = 8 mm)
        ctx.fillStyle = '#c0c0c0';
        ctx.fillRect(x0, y0 - 6, bw, 6); ctx.fillRect(x0, y0 + bh, bw, 6);
        ctx.fillStyle = TXT; ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('top face, 18 × 8 mm; silver electrodes on the long sides; colour 25–' + SC.fmt(hi, 0) + ' °C', 10, H - 6);
      }

      function drawTime(ctx, W, H) {
        ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
        const pad = { l: 46, r: 12, t: 12, b: 30 };
        const tEnd = tr[tr.length - 1].t, hi = Math.max(...tr.map((r) => r.tmax)) * 1.05;
        const X = (t) => pad.l + t / tEnd * (W - pad.l - pad.r);
        const Y = (v) => H - pad.b - (v - 20) / (hi - 20) * (H - pad.t - pad.b);
        ctx.strokeStyle = GRID; ctx.strokeRect(pad.l, pad.t, W - pad.l - pad.r, H - pad.t - pad.b);
        [['tav', '#60a5fa'], ['tmax', '#f87171']].forEach(([f, col]) => {
          ctx.strokeStyle = col; ctx.globalAlpha = 0.3; ctx.lineWidth = 1.5;
          ctx.beginPath(); tr.forEach((r, i) => (i ? ctx.lineTo(X(r.t), Y(r[f])) : ctx.moveTo(X(r.t), Y(r[f])))); ctx.stroke();
          ctx.globalAlpha = 1; ctx.lineWidth = 2.2;
          ctx.beginPath(); for (let i = 0; i <= st.k; i++) (i ? ctx.lineTo(X(tr[i].t), Y(tr[i][f])) : ctx.moveTo(X(tr[i].t), Y(tr[i][f]))); ctx.stroke();
        });
        ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.fillStyle = TXT; ctx.textAlign = 'center';
        for (let q = 0; q <= 6; q++) ctx.fillText(SC.fmt(tEnd * q / 6, 0), X(tEnd * q / 6), H - pad.b + 14);
        ctx.fillText('time [s]', (pad.l + W - pad.r) / 2, H - 4);
        ctx.textAlign = 'right';
        [25, 100, 150].forEach((v) => ctx.fillText(String(v), pad.l - 4, Y(v) + 4));
        ctx.textAlign = 'left'; ctx.fillStyle = '#60a5fa'; ctx.fillText('mean', pad.l + 8, pad.t + 14);
        ctx.fillStyle = '#f87171'; ctx.fillText('maximum', pad.l + 50, pad.t + 14);
      }

      redraw();
      return stop;
    },
  });
})(window.SC);
