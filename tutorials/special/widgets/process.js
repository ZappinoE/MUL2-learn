/* MUL2 learning path - widgets of Level 6 (process simulation).

   cure-kinetics: degree of cure of the 3501-6 epoxy (Bogetti and
   Gillespie 1992, the constants of SRC/MATERIALS/RESINS/
   mul2_resin_3501_6.for) at the uniform temperature of an autoclave
   cycle, integrated with the fourth-order Runge-Kutta method. The
   exotherm is left out: the part follows the autoclave.

   sinter-free: relative density of a free and of a laterally held ZnO
   body (Sandia verification: rho0 = 0.47, gamma = 1.27 J/m2) along a
   furnace ramp, with the default factors of Olevsky, for which the
   porosity obeys d(1-rho)/dt = -3 sigma_s0 (1-rho) / (4 eta) (free) and
   the same times rho (held laterally). */
'use strict';

(function () {
  const W = window.SP_WIDGETS = window.SP_WIDGETS || {};
  const h = SC.h;
  const R = 8.314, KELVIN = 273.15;

  /* ------------------------------------------------------------ cure */
  const A1 = 3.502e7, A2 = -3.357e7, A3 = 3.267e3, E1 = 8.07e4, E2 = 7.78e4, E3 = 5.66e4;
  // cure rate [1/s] at temperature T [C] and degree of cure a
  function cureRate(T, a) {
    const x = Math.min(Math.max(a, 0), 1), TK = T + KELVIN;
    const r = x <= 0.3
      ? (A1 * Math.exp(-E1 / (R * TK)) + A2 * Math.exp(-E2 / (R * TK)) * x) * (1 - x) * (0.47 - x)
      : A3 * Math.exp(-E3 / (R * TK)) * (1 - x);
    return Math.max(r, 0);
  }
  // autoclave cycle: ramps at `rate` C/min and holds, as a function of time [min]
  function cycle(rate, hold1, T2, hold2) {
    const seg = [];
    let t = 0, T = 20;
    const ramp = (to) => { const d = Math.abs(to - T) / rate; seg.push([t, T, t + d, to]); t += d; T = to; };
    const hold = (m) => { seg.push([t, T, t + m, T]); t += m; };
    if (hold1) { ramp(116); hold(60); }
    ramp(T2); hold(hold2);
    ramp(20);
    const end = t;
    const temp = (s) => {
      for (const [ta, Ta, tb, Tb] of seg) if (s <= tb) return Ta + (Tb - Ta) * (s - ta) / Math.max(tb - ta, 1e-12);
      return 20;
    };
    return { temp, end };
  }

  W['cure-kinetics'] = function (el, ctx) {
    const st = { rate: 2, hold1: 1, T2: 177, hold2: 120 };
    const out = h('div'), plots = h('div.sp-wgrid');
    function update() {
      const C = cycle(st.rate, st.hold1, st.T2, st.hold2), dt = 0.25;
      const pT = [], pa = [], pr = [];
      let a = 0.001, t = 0, tHalf = null;
      // the rate is per second, the time in minutes
      const f = (s, x) => 60 * cureRate(C.temp(s), x);
      while (t <= C.end + 1e-9) {
        pT.push([t, C.temp(t)]); pa.push([t, a]); pr.push([t, f(t, a)]);
        if (tHalf === null && a >= 0.5) tHalf = t;
        const k1 = f(t, a), k2 = f(t + dt / 2, a + dt / 2 * k1), k3 = f(t + dt / 2, a + dt / 2 * k2), k4 = f(t + dt, a + dt * k3);
        a = Math.min(1, a + dt / 6 * (k1 + 2 * k2 + 2 * k3 + k4));
        t += dt;
      }
      plots.innerHTML = '';
      plots.append(
        ctx.chart([{ pts: pT, color: '#f59e0b', label: 'autoclave temperature', width: 2.5 }], { height: 240, xlab: 'time [min]', ylab: 'T [°C]' }).wrap,
        ctx.chart([{ pts: pa, color: '#22d3ee', label: 'degree of cure α', width: 2.5 },
          { pts: pr.map(([s, r]) => [s, r * 20]), color: '#f472b6', label: 'cure rate × 20 [1/min]', dash: [5, 3] }],
        { height: 240, xlab: 'time [min]', ylab: 'α', y: [0, 1] }).wrap);
      out.innerHTML = '';
      out.append(ctx.table(['', 'value'], [
        ['cycle length', C.end.toFixed(0) + ' min'],
        ['α = 0.5 reached at', tHalf === null ? 'never' : tHalf.toFixed(0) + ' min'],
        ['final degree of cure', pa[pa.length - 1][1].toFixed(3)]]));
    }
    el.append(h('div.card',
      h('div.sp-wgrid',
        h('div',
          SC.control('Heating rate', SC.seg([1, 2, 3, 5].map((v) => ({ v, t: v + ' °C/min' })), st.rate, (v) => { st.rate = +v; update(); })),
          SC.control('First hold (116 °C, 60 min)', SC.seg([{ v: 1, t: 'yes' }, { v: 0, t: 'no' }], st.hold1, (v) => { st.hold1 = +v; update(); })),
          SC.control('Cure temperature', SC.seg([150, 165, 177, 190].map((v) => ({ v, t: v + ' °C' })), st.T2, (v) => { st.T2 = +v; update(); })),
          SC.control('Cure hold', SC.seg([30, 60, 120, 240].map((v) => ({ v, t: v + ' min' })), st.hold2, (v) => { st.hold2 = +v; update(); }))),
        out),
      h('div', { style: { marginTop: '12px' } }, plots)));
    update();
  };

  /* ------------------------------------------------------- sintering */
  const VISC = {
    poly: { t: 'Sandia polynomial', eta: (T) => { const x = T / 750; return 5.17e11 * x * x - 1.066e12 * x + 5.64e11; } },
    arr: { t: 'Arrhenius (Reiterer)', eta: (T) => 100 * (T + KELVIN) * Math.exp(120e3 / (R * (T + KELVIN))) },
  };
  W['sinter-free'] = function (el, ctx) {
    const st = { visc: 'arr', r: 1, rate: 5, hold: 0 };
    const out = h('div'), plots = h('div.sp-wgrid');
    function update() {
      const rho0 = 0.47, gamma = 1.27, s0 = 3 * gamma / (st.r * 1e-6);
      const T0 = 750, T1 = 1000, tr = (T1 - T0) / st.rate, tend = tr + st.hold, eta = VISC[st.visc].eta;
      const temp = (t) => (t < tr ? T0 + st.rate * t : T1);
      // porosity rates per minute: free body and body held laterally
      const fFree = (t, y) => -60 * 3 * s0 * y / (4 * eta(temp(t)));
      const fHeld = (t, y) => fFree(t, y) * (1 - y);
      const dt = Math.min(0.5, tend / 400);
      let yf = 1 - rho0, yh = 1 - rho0, t = 0;
      const pf = [], ph = [], ps = [];
      const rk = (f, s, y) => { const k1 = f(s, y), k2 = f(s + dt / 2, y + dt / 2 * k1), k3 = f(s + dt / 2, y + dt / 2 * k2), k4 = f(s + dt, y + dt * k3); return y + dt / 6 * (k1 + 2 * k2 + 2 * k3 + k4); };
      while (t <= tend + 1e-9) {
        pf.push([t, 1 - yf]); ph.push([t, 1 - yh]);
        ps.push([t, 100 * (1 - Math.cbrt(rho0 / (1 - yf)))]);
        yf = rk(fFree, t, yf); yh = rk(fHeld, t, yh); t += dt;
      }
      plots.innerHTML = '';
      plots.append(
        ctx.chart([{ pts: pf, color: '#34d399', label: 'free body', width: 2.5 }, { pts: ph, color: '#f472b6', label: 'held laterally', dash: [5, 3] }],
          { height: 240, xlab: 'time from 750 °C [min]', ylab: 'relative density ρ' }).wrap,
        ctx.chart([{ pts: ps, color: '#facc15', label: 'linear shrinkage of the free body', width: 2.5 }],
          { height: 240, xlab: 'time from 750 °C [min]', ylab: 'linear shrinkage [%]' }).wrap);
      const tf = pf[pf.length - 1][1];
      out.innerHTML = '';
      out.append(ctx.table(['', 'value'], [
        ['sintering stress σ<sub>s0</sub> = 3γ/r', (s0 / 1e6).toFixed(2) + ' MPa'],
        ['viscosity at 750 / 1000 °C', (eta(750) / 1e9).toFixed(1) + ' / ' + (eta(1000) / 1e9).toFixed(1) + ' GPa s'],
        ['final density, free / held', tf.toFixed(3) + ' / ' + ph[ph.length - 1][1].toFixed(3)],
        ['linear shrinkage of the free body', (100 * (1 - Math.cbrt(rho0 / tf))).toFixed(1) + ' %']]));
    }
    el.append(h('div.card',
      h('div.sp-wgrid',
        h('div',
          SC.control('Viscosity of the skeleton', SC.seg(Object.keys(VISC).map((v) => ({ v, t: VISC[v].t })), st.visc, (v) => { st.visc = v; update(); })),
          SC.control('Particle radius', SC.seg([0.2, 0.5, 1, 2].map((v) => ({ v, t: v + ' µm' })), st.r, (v) => { st.r = +v; update(); })),
          SC.control('Heating rate to 1000 °C', SC.seg([1, 2, 5, 10].map((v) => ({ v, t: v + ' °C/min' })), st.rate, (v) => { st.rate = +v; update(); })),
          SC.control('Hold at 1000 °C', SC.seg([0, 30, 60, 120].map((v) => ({ v, t: v + ' min' })), st.hold, (v) => { st.hold = +v; update(); }))),
        out),
      h('div', { style: { marginTop: '12px' } }, plots)));
    update();
  };
})();
