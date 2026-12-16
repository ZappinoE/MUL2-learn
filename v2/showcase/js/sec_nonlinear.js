/* MUL2 capability showcase - page 11: geometrically nonlinear analysis (108).

   The two strategies of NL_INFO.dat on a two-degree-of-freedom model that
   snaps through and snaps back: a shallow two-bar (von Mises) truss in
   total Lagrangian form (Green strain, PK2 force N = EA E) with a spring
   between the apex (w) and the loaded point (v).
     technique 1: load control, Newton at fixed lambda;
     technique 2: Crisfield arc length, cylindrical constraint on the
                  displacements ||Delta u|| = Delta s, lambda unknown,
                  Delta s *= sqrt(5 / n_it) after every step, halved on a
                  failure (as in MUL2, User Guide "Arc length").
   The numbers are those of this small model, computed here in JavaScript;
   the algorithm is the one of the program. */
'use strict';

(function (SC) {
  const h = SC.h;
  const A = 1, H0 = 0.5, L0 = Math.hypot(A, H0), S0 = 0.45;     // truss half-span, rise; spring rest length (drawing)
  const Pt = (w) => w * (2 * H0 - w) * (H0 - w) / (L0 ** 3);       // truss reaction (EA = 1)
  const dPt = (w) => ((2 * H0 - 2 * w) * (H0 - w) - w * (2 * H0 - w)) / (L0 ** 3);
  const TOL = 1e-8, MAXIT = 30;

  function solve2(K, r) {
    const det = K[0][0] * K[1][1] - K[0][1] * K[1][0];
    return [(K[1][1] * r[0] - K[0][1] * r[1]) / det, (K[0][0] * r[1] - K[1][0] * r[0]) / det];
  }

  // the whole run of one technique: a list of events for the animation
  function run(tech, k, lmax, nsteps, ds0) {
    const fint = (u) => [Pt(u[0]) - k * (u[1] - u[0]), k * (u[1] - u[0])];
    const tang = (u) => [[dPt(u[0]) + k, -k], [-k, k]];
    const fref = [0, 1];
    const ev = [];
    let u = [0, 0], lam = 0;
    if (tech === 1) {
      const dl = lmax / nsteps;
      for (let s = 1; s <= nsteps; s++) {
        const target = s * dl;
        let it = 0, ok = false;
        const u0 = u.slice();
        while (it < MAXIT) {
          const f = fint(u), R = [target * fref[0] - f[0], target * fref[1] - f[1]];
          const nr = Math.hypot(...R);
          const du = solve2(tang(u), R);
          u = [u[0] + du[0], u[1] + du[1]];
          it++;
          ev.push({ type: 'it', step: s, it, u: u.slice(), lam: target, res: nr });
          if (!isFinite(u[0]) || Math.abs(u[0]) > 10) break;
          if (nr < TOL * Math.max(1e-12, target) || Math.hypot(...du) < TOL * Math.max(1e-12, Math.hypot(u[0] - u0[0], u[1] - u0[1]))) { ok = true; break; }
        }
        if (!ok) { ev.push({ type: 'fail', step: s, u: u.slice(), lam: target, msg: `step ${s}: no convergence in ${MAXIT} iterations at λ = ${SC.fmt(target, 4)} — beyond the limit point the load cannot be increased` }); break; }
        const jump = Math.hypot(u[0] - u0[0], u[1] - u0[1]) > 0.25;
        ev.push({ type: 'conv', step: s, it, u: u.slice(), lam: target, jump });
        lam = target;
        if (jump) { ev.push({ type: 'fail', step: s, u: u.slice(), lam, msg: `step ${s}: Newton converged on a distant branch (a dynamic snap that a static path does not describe): the equilibrium path between the limit points is lost` }); break; }
      }
      return ev;
    }
    // technique 2: Crisfield, cylindrical arc length on the displacements
    let ds = ds0, dsmin = 1e-4 * ds0, dsmax = 10 * ds0;
    let prev = null;                                         // previous converged increment (direction)
    for (let s = 1; s <= 400 && lam < lmax; s++) {
      let done = false;
      for (let attempt = 0; attempt < 8 && !done; attempt++) {
        const ub = u.slice(), lb = lam;
        // predictor
        const ut = solve2(tang(ub), fref);
        let dl = ds / Math.hypot(...ut);
        if (prev && (prev[0] * ut[0] + prev[1] * ut[1]) < 0) dl = -dl;
        let Du = [dl * ut[0], dl * ut[1]], Dl = dl;
        ev.push({ type: 'pred', step: s, u: [ub[0] + Du[0], ub[1] + Du[1]], lam: lb + Dl, base: ub, baseLam: lb, ds });
        let it = 0, ok = false;
        while (it < MAXIT) {
          const uc = [ub[0] + Du[0], ub[1] + Du[1]], lc = lb + Dl;
          const f = fint(uc), R = [lc * fref[0] - f[0], lc * fref[1] - f[1]];
          const nr = Math.hypot(...R);
          if (nr < TOL * Math.max(1e-9, Math.abs(lc))) { ok = true; break; }
          const K = tang(uc), dR = solve2(K, R), dT = solve2(K, fref);
          // || Du + dR + dl dT ||^2 = ds^2
          const a1 = dT[0] ** 2 + dT[1] ** 2;
          const b1 = 2 * ((Du[0] + dR[0]) * dT[0] + (Du[1] + dR[1]) * dT[1]);
          const c1 = (Du[0] + dR[0]) ** 2 + (Du[1] + dR[1]) ** 2 - ds * ds;
          const disc = b1 * b1 - 4 * a1 * c1;
          if (disc < 0) break;
          const roots = [(-b1 + Math.sqrt(disc)) / (2 * a1), (-b1 - Math.sqrt(disc)) / (2 * a1)];
          let best = null;
          roots.forEach((r) => {
            const n = [Du[0] + dR[0] + r * dT[0], Du[1] + dR[1] + r * dT[1]];
            const c = n[0] * Du[0] + n[1] * Du[1];
            if (!best || c > best.c) best = { r, n, c };
          });
          Du = best.n; Dl += best.r; it++;
          ev.push({ type: 'it', step: s, it, u: [ub[0] + Du[0], ub[1] + Du[1]], lam: lb + Dl, res: nr, base: ub, baseLam: lb, ds });
        }
        if (ok) {
          u = [ub[0] + Du[0], ub[1] + Du[1]]; lam = lb + Dl; prev = Du;
          ev.push({ type: 'conv', step: s, it, u: u.slice(), lam, base: ub, baseLam: lb, ds });
          ds = Math.min(dsmax, Math.max(dsmin, ds * Math.sqrt(5 / Math.max(1, it))));
          done = true;
        } else {
          ev.push({ type: 'retry', step: s, u: ub.slice(), lam: lb, msg: `step ${s}: no convergence, the arc length is halved` });
          ds /= 2;
        }
      }
      if (!done) { ev.push({ type: 'fail', step: s, u: u.slice(), lam, msg: 'the arc length fell below its minimum' }); break; }
    }
    ev.push({ type: 'end', u: u.slice(), lam, msg: `λ = ${SC.fmt(lam, 4)} ≥ λmax: the path ends` });
    return ev;
  }

  SC.sections.push({
    id: 'nonlinear',
    title: 'Nonlinear analysis and arc length',
    sub: 'Large displacements, limit points, Crisfield',
    kicker: 'Analysis 108',
    lead: 'Analysis 108 follows the equilibrium path of a structure with large displacements. Under load control a step cannot pass a limit point; the arc length makes the load factor an unknown and walks along the path through snap-through and snap-back. Run the two techniques on a small truss that snaps.',
    mount(root) {
      const st = { tech: 2, k: 0.1, lmax: 0.1, nsteps: 10, ds0: 0.04, idx: 0, playing: false };
      let ev = [];
      const plot = SC.canvas2d('', drawPath);
      plot.wrap.style.height = '420px';
      const mech = SC.canvas2d('', drawMech);
      mech.wrap.style.height = '250px';
      const uplot = SC.canvas2d('', drawU);
      uplot.wrap.style.height = '250px';
      const status = h('div');
      const playBtn = h('button.btn.primary', '▶ Run');
      const stepBtn = h('button.btn', 'Step');
      const resetBtn = h('button.btn', 'Reset');
      const dsCtl = h('div'), nCtl = h('div');
      const controls = h('div.card', h('h3', 'NL_INFO.dat'),
        SC.control('Technique', SC.seg([{ v: 1, t: '1 · load control' }, { v: 2, t: '2 · arc length' }], st.tech, (v) => { st.tech = v; rebuild(); })),
        nCtl, dsCtl,
        h('div.ctl', h('div.lbl', 'Spring between apex and load point: k'), SC.slider(0.05, 1.5, 0.01, st.k, (v) => { st.k = v; rebuild(); })),
        h('div.small.muted', 'k < 0.18: the load point snaps back (the path turns back in v).'),
        h('div.row', { style: { marginTop: '10px' } }, playBtn, stepBtn, resetBtn),
        status);
      const input = SC.inputCard('How it is written in the input', 'Analysis 108 reads NL_INFO.dat; the reference load (λ = 1) is everything in BC.dat. Generated from the choices above.');
      root.append(
        h('div.grid.stage', h('div.card', h('h3', 'Equilibrium path: load factor λ against the displacement v of the loaded point'), plot.wrap,
          h('div.grid.two', { style: { marginTop: '10px' } }, mech.wrap, uplot.wrap)), controls),
        h('div.grid.two', { style: { marginTop: '16px' } },
          h('div.card', h('h3', 'The formulation of 108'),
            h('ul',
              h('li', { html: '<b>Total Lagrangian</b>: Green–Lagrange strain E = ½(H + Hᵀ + HᵀH), second Piola–Kirchhoff stress S of the St. Venant–Kirchhoff law (or HYPER: Neo-Hooke, Mooney–Rivlin).' }),
              h('li', { html: '<b>Newton</b>: tangent (material + geometric) rebuilt and factored at every iteration; temperature and potential in the same system.' }),
              h('li', { html: '<b>Load factor λ</b> multiplies everything in BC.dat (forces, pressures, weight, spin, heat, charges, prescribed values); loads are dead (no follower pressure).' }),
              h('li', { html: '<b>Convergence</b>: residual < tol × load, or correction < tol × displacement (the second ends the steps of thin plates).' }),
              h('li', { html: '<b>MITC</b> ties the whole Green strain: thin plates and shells do not lock at large rotations (Q9/S9 within 0.25 % of the elastica at L/h = 1000).' }),
              h('li', { html: '<b>Output</b>: TIME_HISTORY.dat with λ in the time column and the POST_POINT columns; strain = Green, stress = Cauchy (default), PK2 or LINEAR.' }))),
          h('div.card', h('h3', 'Crisfield’s arc length (technique 2)'),
            h('div.formula', { html: 'unknowns Δu, Δλ:&nbsp; f<sub>int</sub>(u) = λ f<sub>ref</sub>,&nbsp;&nbsp; ‖Δu‖ = Δs' }),
            h('ol',
              h('li', { html: '<b>Predictor</b> along the tangent: δu<sub>t</sub> = K<sup>−1</sup> f<sub>ref</sub>, Δλ = ± Δs / ‖δu<sub>t</sub>‖ (sign: keep the direction of the previous step).' }),
              h('li', { html: '<b>Corrector</b>: δu = δu<sub>R</sub> + δλ δu<sub>t</sub>, with δλ from the quadratic ‖Δu + δu‖² = Δs² (the root that keeps going forward).' }),
              h('li', { html: '<b>Adaptation</b>: Δs ← Δs √(5 / n<sub>it</sub>) within [ds<sub>min</sub>, ds<sub>max</sub>]; a step that does not converge is repeated with Δs / 2.' }),
              h('li', { html: '<b>End</b>: λ ≥ λ<sub>max</sub> or the maximum number of steps; λ may decrease on the way (snap-back, inverted snap-through).' })),
            h('div.note', 'The norm uses only the free displacement unknowns. Below the first limit load the arc-length path coincides with load control (checked to 10⁻⁹). Prescribed displacements are part of the reference state: a path can be driven by them through limit points.'),
            h('div.small.muted', 'The animation solves this 2-DOF truss in JavaScript with the same algorithm (Newton, cylindrical constraint, √(5/n_it) adaptation); the models of MUL2 have thousands of unknowns but follow the same steps.'))),
        input);

      let timer = null;
      function stop() { if (timer) clearInterval(timer); timer = null; playBtn.textContent = '▶ Run'; }
      function rebuild() {
        stop();
        nCtl.innerHTML = ''; dsCtl.innerHTML = '';
        if (st.tech === 1) nCtl.append(SC.control('Number of load steps', SC.seg([5, 10, 20].map((v) => ({ v, t: String(v) })), st.nsteps, (v) => { st.nsteps = v; rebuild(); })));
        else dsCtl.append(h('div.ctl', h('div.lbl', 'ds0 (first arc length)'), SC.slider(0.02, 0.3, 0.01, st.ds0, (v) => { st.ds0 = v; rebuild(); })));
        ev = run(st.tech, st.k, st.lmax, st.nsteps, st.ds0);
        st.idx = 0;
        updateInput();
        redraw();
      }
      function redraw() { plot.redraw(); mech.redraw(); uplot.redraw(); updateStatus(); }
      function advance() {
        if (st.idx >= ev.length) { stop(); return; }
        st.idx++;
        redraw();
        if (st.idx >= ev.length) stop();
      }
      playBtn.addEventListener('click', () => {
        if (timer) { stop(); return; }
        if (st.idx >= ev.length) st.idx = 0;
        playBtn.textContent = '■ Pause';
        timer = setInterval(advance, st.tech === 1 ? 260 : 180);
      });
      stepBtn.addEventListener('click', () => { stop(); advance(); });
      resetBtn.addEventListener('click', () => { stop(); st.idx = 0; redraw(); });

      const cur = () => (st.idx > 0 ? ev[Math.min(st.idx, ev.length) - 1] : { u: [0, 0], lam: 0 });

      function axes(ctx, W, Hh, pad, xr, yr, xl, yl) {
        const X = (x) => pad.l + (x - xr[0]) / (xr[1] - xr[0]) * (W - pad.l - pad.r);
        const Y = (y) => Hh - pad.b - (y - yr[0]) / (yr[1] - yr[0]) * (Hh - pad.t - pad.b);
        ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, W, Hh);
        ctx.strokeStyle = 'rgba(99,140,255,0.15)'; ctx.lineWidth = 1;
        ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.fillStyle = '#8b9cc0';
        for (let k = 0; k <= 4; k++) {
          const x = xr[0] + (xr[1] - xr[0]) * k / 4, y = yr[0] + (yr[1] - yr[0]) * k / 4;
          ctx.beginPath(); ctx.moveTo(X(x), pad.t); ctx.lineTo(X(x), Hh - pad.b); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(pad.l, Y(y)); ctx.lineTo(W - pad.r, Y(y)); ctx.stroke();
          ctx.textAlign = 'center'; ctx.fillText(SC.fmt(x, 2), X(x), Hh - pad.b + 14);
          ctx.textAlign = 'right'; ctx.fillText(SC.fmt(y, 3), pad.l - 5, Y(y) + 4);
        }
        ctx.strokeStyle = 'rgba(232,236,244,0.4)';
        ctx.beginPath(); ctx.moveTo(pad.l, Y(0)); ctx.lineTo(W - pad.r, Y(0)); ctx.stroke();
        ctx.fillStyle = '#e8ecf4'; ctx.textAlign = 'center'; ctx.fillText(xl, (pad.l + W - pad.r) / 2, Hh - 4);
        ctx.save(); ctx.translate(12, (pad.t + Hh - pad.b) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(yl, 0, 0); ctx.restore();
        return { X, Y };
      }

      // range of v along the path up to lambda_max (soft springs move the load point far)
      function vRange() {
        let m = 0.5;
        for (let q = 0; q <= 400; q++) { const w = 1.4 * q / 400, l = Pt(w); if (w > 1 && l > 1.15 * st.lmax) break; m = Math.max(m, w + l / st.k); }
        return 1.08 * m;
      }

      function drawPath(ctx, W, Hh) {
        const vmax = vRange(), { X, Y } = axes(ctx, W, Hh, { l: 58, r: 16, t: 14, b: 34 }, [-0.05, vmax], [-0.06, 0.13], 'displacement of the loaded point v', 'load factor λ');
        // exact path (parametrised by w)
        ctx.strokeStyle = 'rgba(232,236,244,0.35)'; ctx.lineWidth = 6; ctx.beginPath();
        for (let q = 0; q <= 400; q++) { const w = 1.4 * q / 400, l = Pt(w), v = w + l / st.k; if (l > 0.13) break; q ? ctx.lineTo(X(v), Y(l)) : ctx.moveTo(X(v), Y(l)); }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(248,113,113,0.6)'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad(X), Y(st.lmax)); ctx.lineTo(W - 16, Y(st.lmax)); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#f87171'; ctx.textAlign = 'right'; ctx.fillText('λmax', W - 20, Y(st.lmax) - 4);
        // events so far
        let last = null;
        for (let i = 0; i < Math.min(st.idx, ev.length); i++) {
          const e = ev[i];
          if (e.type === 'pred' || e.type === 'it') {
            const from = last || { u: e.base || [0, 0], lam: e.baseLam || 0 };
            ctx.strokeStyle = e.type === 'pred' ? 'rgba(34,211,238,0.8)' : 'rgba(250,204,21,0.65)';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(X(from.u[1]), Y(from.lam)); ctx.lineTo(X(e.u[1]), Y(e.lam)); ctx.stroke();
            ctx.strokeStyle = ctx.fillStyle = e.type === 'pred' ? '#22d3ee' : '#facc15';
            ctx.beginPath(); ctx.arc(X(e.u[1]), Y(e.lam), 2.5, 0, 2 * Math.PI); ctx.stroke();
            last = e;
          } else if (e.type === 'conv') {
            ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(X(e.u[1]), Y(e.lam), 4.5, 0, 2 * Math.PI); ctx.fill();
            last = e;
          } else if (e.type === 'fail' || e.type === 'retry') {
            ctx.strokeStyle = '#f87171'; ctx.lineWidth = 2.5;
            const x = X(e.u[1]), y = Y(e.lam);
            ctx.beginPath(); ctx.moveTo(x - 7, y - 7); ctx.lineTo(x + 7, y + 7); ctx.moveTo(x + 7, y - 7); ctx.lineTo(x - 7, y + 7); ctx.stroke();
            if (e.type === 'retry') last = { u: e.u, lam: e.lam };
          }
        }
        const c = cur();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(c.u[1]), Y(c.lam), 7, 0, 2 * Math.PI); ctx.stroke();
        // legend
        ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'left';
        [['#e8ecf4', 'exact equilibrium path'], ['#22d3ee', 'predictor'], ['#facc15', 'Newton iterations'], ['#34d399', 'converged steps']].forEach(([col, t], k) => {
          ctx.fillStyle = col; ctx.fillRect(66, 20 + 15 * k, 10, 10); ctx.fillStyle = '#c9d4ee'; ctx.fillText(t, 82, 29 + 15 * k);
        });
      }
      function pad(X) { return X(-0.05); }

      // the mechanism: two bars, spring, load
      function drawMech(ctx, W, Hh) {
        ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, W, Hh);
        const c = cur(), w = c.u[0], v = c.u[1];
        const sc = Math.min(W / 2.8, Hh / 2.1), cx = W / 2, by = Hh * 0.72;
        const P = (x, y) => [cx + sc * x, by - sc * y];
        const apex = [0, H0 - w], top = [0, H0 + S0 - v];
        ctx.strokeStyle = 'rgba(139,156,192,0.35)'; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(...P(-A, 0)); ctx.lineTo(...P(0, H0)); ctx.lineTo(...P(A, 0)); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = '#638cff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(...P(-A, 0)); ctx.lineTo(...P(...apex)); ctx.lineTo(...P(A, 0)); ctx.stroke();
        // spring (zig-zag)
        ctx.strokeStyle = '#f59e42'; ctx.lineWidth = 2; ctx.beginPath();
        const n = 10; ctx.moveTo(...P(...apex));
        for (let i = 1; i < n; i++) { const t = i / n; const y = apex[1] + (top[1] - apex[1]) * t; ctx.lineTo(...P(i % 2 ? 0.06 : -0.06, y)); }
        ctx.lineTo(...P(...top)); ctx.stroke();
        // supports, nodes, load
        [[-A, 0], [A, 0]].forEach((p) => { const [x, y] = P(...p); ctx.fillStyle = '#5d6f94'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 10, y + 14); ctx.lineTo(x + 10, y + 14); ctx.fill(); });
        ctx.fillStyle = '#e8ecf4'; [apex, top].forEach((p) => { const [x, y] = P(...p); ctx.beginPath(); ctx.arc(x, y, 5, 0, 2 * Math.PI); ctx.fill(); });
        const [tx, ty] = P(...top), len = 20 + 400 * Math.max(0, c.lam);
        ctx.strokeStyle = ctx.fillStyle = '#34d399'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(tx, ty - len); ctx.lineTo(tx, ty - 8); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(tx, ty - 2); ctx.lineTo(tx - 6, ty - 12); ctx.lineTo(tx + 6, ty - 12); ctx.fill();
        ctx.fillStyle = '#c9d4ee'; ctx.font = '12px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(`λ = ${SC.fmt(c.lam, 4)}`, tx + 10, ty - len / 2);
        ctx.fillText(`w = ${SC.fmt(w, 3)}  (apex)`, 10, 18); ctx.fillText(`v = ${SC.fmt(v, 3)}  (load point)`, 10, 34);
      }

      // the displacement space: the arc-length constraint is a circle
      function drawU(ctx, W, Hh) {
        const vm = vRange();
        const { X, Y } = axes(ctx, W, Hh, { l: 44, r: 10, t: 10, b: 30 }, [-0.05, vm], [-0.05, Math.min(vm, 1.5)], 'v (load point)', 'w (apex)');
        ctx.strokeStyle = 'rgba(232,236,244,0.35)'; ctx.lineWidth = 4; ctx.beginPath();
        for (let q = 0; q <= 300; q++) { const w = 1.4 * q / 300, v = w + Pt(w) / st.k; if (Pt(w) > 0.13) break; q ? ctx.lineTo(X(v), Y(w)) : ctx.moveTo(X(v), Y(w)); }
        ctx.stroke();
        const c = cur();
        if (st.tech === 2 && c.base) {
          // circle ||u - u_base|| = ds (equal axes scale)
          const r = c.ds;
          ctx.strokeStyle = 'rgba(34,211,238,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath();
          for (let q = 0; q <= 64; q++) { const a = 2 * Math.PI * q / 64; const px = X(c.base[1] + r * Math.cos(a)), py = Y(c.base[0] + r * Math.sin(a)); q ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
          ctx.stroke();
          ctx.fillStyle = '#22d3ee'; ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'left';
          ctx.fillText('‖Δu‖ = Δs', X(c.base[1] + r * 0.75) + 4, Y(c.base[0] + r * 0.75));
        }
        for (let i = 0; i < Math.min(st.idx, ev.length); i++) {
          const e = ev[i];
          if (e.type === 'conv') { ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(X(e.u[1]), Y(e.u[0]), 3, 0, 2 * Math.PI); ctx.fill(); }
        }
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(c.u[1]), Y(c.u[0]), 5, 0, 2 * Math.PI); ctx.stroke();
      }

      function updateStatus() {
        const e = cur();
        const steps = ev.slice(0, st.idx).filter((q) => q.type === 'conv').length;
        const its = ev.slice(0, st.idx).filter((q) => q.type === 'it').length;
        const msgs = ev.slice(0, st.idx).filter((q) => q.msg).map((q) => q.msg);
        const lastMsg = msgs[msgs.length - 1];
        const lvl = !lastMsg ? 'ok' : /path ends/.test(lastMsg) ? 'ok' : /halved/.test(lastMsg) ? 'warn' : 'bad';
        status.innerHTML = '';
        status.append(h('div.stats', { style: { marginTop: '12px' } }, SC.stat(steps, 'converged steps'), SC.stat(its, 'Newton iterations'), SC.stat(SC.fmt(e.lam, 4), 'λ now')),
          e.type === 'it' ? h('div.small.muted', `step ${e.step}, iteration ${e.it}: residual ${SC.fmt(e.res, 2)}${e.ds ? `, Δs = ${SC.fmt(e.ds, 3)}` : ''}`) : null,
          lastMsg ? h('div.note.' + lvl, lastMsg) : h('div.small.muted', st.idx ? '' : 'Press Run (or Step) to follow the iterations.'));
      }

      function updateInput() {
        const nl = st.tech === 1
          ? ['1                        technique: load control', `${st.nsteps}                       number of load steps`, '30                       maximum iterations per step', '1.0D-8                   relative residual tolerance', '1                        output every n steps']
          : ['2                        technique: arc length', '100                      maximum number of steps', '30                       maximum iterations per step', '1.0D-8                   relative residual tolerance', '1                        output every n steps', `${SC.num(st.ds0)} 0 0 ${SC.num(st.lmax)}       ds0 dsmin dsmax lambda_max (0 = automatic)`];
        input.set([
          { name: 'NL_INFO.dat', text: nl.join('\n'), hl: st.tech === 1 ? [1, 2] : [1, 6], note: st.tech === 1 ? 'The loads of BC.dat are applied in N equal increments; a limit point stops the run with a loss of convergence.' : 'Record 2 becomes the maximum number of arc-length steps; the 6th record: ds0, dsmin, dsmax, λmax (0 = automatic: ds0 from 10 % of λmax in the linear regime, dsmin = 10⁻⁴ ds0, dsmax = 10 ds0).' },
          { name: 'ANALYSIS.dat', text: ['108', '', '1 modes', '', 'MITC', 'MITC', 'NONE'].join('\n'), hl: [1], note: 'Record 1 = 108 (or ANALYSIS NONLINEAR).' },
          { name: 'POSTPROCESSING.dat', text: ['2', '', 'PNT  1   0.0 0.0 0.5', 'VTU  20  GLB   1 2 1  1 1 1  1 1 1'].join('\n'), hl: [3], note: 'Put a PNT at the control point: DYNAMIC/TIME_HISTORY.dat then has λ (first column) and its displacements at every saved step — the curve of the plot above.' },
          { name: 'MATERIAL.dat', text: ['1  2', '', 'ISO-M  1   7.0D6  0.45  1100.0', 'HYPER  1   NEOHOOKE'].join('\n'), hl: [4], note: 'Optional: a hyperelastic law for the 108 analysis (Neo-Hooke or MOONEY C01); without HYPER the material is St. Venant–Kirchhoff.' },
        ]);
      }

      rebuild();
      return () => stop();
    },
  });
})(window.SC);
