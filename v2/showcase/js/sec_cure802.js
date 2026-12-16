/* MUL2 capability showcase - appendix A4: how the cure analysis 802 is
   solved.

   The scheme of MUL2_ANALYSIS_802 and MUL2_CURE_COMMON, as described in
   the Manufacturing Guide (Theory, Implementation): thermochemistry with
   the trapezoidal rule and Newton on (T, alpha), the CHILE mechanical
   step after the thermal steps (every step or grouped by MECHANICS
   ADAPTIVE), the force of the tool and the demoulding. Nothing is
   computed here: a clickable diagram of the time loop and the equations
   of every block. */
'use strict';

(function (SC) {
  const h = SC.h;

  // boxes of the diagram: id, x, y, w, h, title, subtitle, colour
  const BOX = [
    ['init', 20, 20, 300, 54, 'Initial state', 'T₀, α₀ projected on the T functions', '#8b9cc0'],
    ['auto', 20, 104, 300, 54, 'Cycle of the autoclave', 'A(t): RAMP / HOLD of CURE.dat', '#8b9cc0'],
    ['ops', 20, 188, 300, 54, 'Heat operators of the state n', 'K_T, D_T, D_Tα (CURE-M: per point)', '#60a5fa'],
    ['newton', 20, 272, 300, 66, 'Thermal step n → n+1', 'trapezoidal rule, Newton on (T, α)', '#60a5fa'],
    ['group', 380, 188, 300, 54, 'Close the mechanical group?', 'MECHANICS ADAPTIVE tol [dtmax]', '#facc15'],
    ['props', 380, 272, 300, 66, 'State of every point', 'C(T₀,α₀) micromechanics, Δε⁰ = λΔT + βΔα', '#f59e42'],
    ['chile', 380, 368, 300, 66, 'CHILE mechanical step', 'K Δu = ΔF, Δσ, force of the tool', '#f59e42'],
    ['demould', 200, 470, 300, 60, 'Demoulding', 'K_p Δu_tr = −F_tr (linear or nonlinear)', '#34d399'],
  ];
  const ARROWS = [
    ['init', 'auto'], ['auto', 'ops'], ['ops', 'newton'], ['ops', 'group'],
    ['group', 'props'], ['props', 'chile'], ['newton', 'ops', 'loop'], ['chile', 'demould'], ['newton', 'demould'],
  ];

  const DETAIL = {
    init: () => [
      h('p', 'The temperature field may have any CUF expansion. The initial state is the L² projection of the uniform temperature T₀ of the cycle and of the initial degree of cure α₀ (ALPHA0 of CURE.dat) on the functions of the temperature. The degree of cure has no spatial derivative: it is an internal variable of the points, interpolated with the functions of the temperature at the reacting materials (CURE-M).'),
      h('div.formula', { html: 'T(x, 0) = T<sub>0</sub>,&nbsp;&nbsp; α(x, 0) = α<sub>0</sub>' })],
    auto: () => [
      h('p', 'CURE.dat gives the cycle as a sequence of ramps and holds (CYCLE T₀, RAMP rate T, HOLD minutes) and the time step DT. The autoclave temperature A(t) multiplies the prescribed temperatures and the ambient temperature of the convection Q-CONV: in the radome every face exchanges heat with the autoclave with h = 40 W/(m² K).'),
      h('div.formula', { html: 'q = h (T − A(t))&nbsp;&nbsp; on the faces of Q-CONV' })],
    ops: () => [
      h('p', 'The heat problem in CUF form: capacity, conduction, convection and the exothermic coupling. The density, specific heat and conductivity of a CURE-M point follow its state (micromechanics of fibre and resin at T, α), so K_T and D_T are assembled again at every step, from the stored shape functions and gradients of every point (ASSEMBLE_HEAT_CACHED).'),
      h('div.formula', { html: 'D<sub>T</sub> = ∫ ρc<sub>p</sub> N N,&nbsp; K<sub>T</sub> = ∫ ∇N k ∇N,&nbsp; H, P<sub>T</sub> (Q-CONV),&nbsp; D<sub>Tα</sub> = −∫ ρH<sub>R</sub> N N,&nbsp; D<sub>α</sub> = ∫ N N' }),
      h('div.formula', { html: 'D<sub>T</sub> Ṫ + D<sub>Tα</sub> α̇ + (K<sub>T</sub> + H) T = A(t) P<sub>T</sub>,&nbsp;&nbsp; D<sub>α</sub> α̇ = P<sub>α</sub>(α, T) = ∫ N f(α, T)' }),
      h('p.small.muted', { html: 'f(α,T) is the rate of the resin of the library: for the 8552 the autocatalytic law with diffusion of Hubert, f = A e<sup>−ΔE/RT</sup> α<sup>m</sup>(1−α)<sup>n</sup> / (1 + e<sup>C(α − α<sub>C0</sub> − α<sub>CT</sub>T)</sup>).' })],
    newton: () => [
      h('p', 'The trapezoidal rule (Newmark, γ = ½) with the rate of the reaction at the end of the step. The rate is not linear in T and α, so the two equations of the step are one nonlinear system, solved by a modified Newton method on the pair (T, α).'),
      h('div.formula', { html: 'α̇<sub>n+1</sub> = D<sub>α</sub><sup>−1</sup> P<sub>α</sub>(α<sub>n+1</sub>, T<sub>n+1</sub>),&nbsp;&nbsp; α<sub>n+1</sub> = α<sub>n</sub> + ½Δt (α̇<sub>n</sub> + α̇<sub>n+1</sub>)' }),
      h('div.formula', { html: '(K<sub>T</sub> + H + 2D<sub>T</sub>/Δt) T<sub>n+1</sub> = A P<sub>T</sub> + D<sub>T</sub>(2T<sub>n</sub>/Δt + Ṫ<sub>n</sub>) − D<sub>Tα</sub> α̇<sub>n+1</sub>' }),
      h('div.formula', { html: 'J = [ K<sub>T</sub> + H + 2D<sub>T</sub>/Δt &nbsp;&nbsp; D<sub>Tα</sub>F<sub>α</sub> ; &nbsp; −F<sub>T</sub> &nbsp;&nbsp; D<sub>α</sub> − F<sub>α</sub> ],&nbsp;&nbsp; F<sub>T</sub>, F<sub>α</sub> = ∂f/∂T, ∂f/∂α at the points (central differences)' }),
      h('ul',
        h('li', 'The Jacobian is factored once per step as a 2 × 2 block system, and again only when an iteration does not halve the correction.'),
        h('li', { html: 'Convergence: max(|ΔT|/max|T|, |Δα|) at the integration points below the tolerance of <code>NEWTON</code> (default 10<sup>−8</sup>, at most 30 iterations).' }),
        h('li', 'α is kept in [0, 1] coefficient by coefficient for nodal (Lagrange) expansions, at the points otherwise.'),
        h('li', 'A one-shot linear solution of the coupled system would not be the trapezoidal rule: the rate at n+1 is not linear in the unknowns.')),
      h('p.small.muted', 'The mechanics does not enter the heat problem: the coupling is two-way between T and α, one-way from (T, α) to the stresses.')],
    group: () => [
      h('p', { html: 'The mechanics is a sequence of incremental elastic problems. With <code>MECHANICS</code> every thermal step is followed by a mechanical step; with <code>MECHANICS ADAPTIVE tol [dtmax]</code> the thermal steps are grouped, and one mechanical step covers the group, from the state at its start (T₀, α₀) to the current state. A group is closed when:' }),
      h('ul',
        h('li', { html: 'a stiffness or expansion of the CURE-M points (C<sub>11</sub>, C<sub>66</sub>, CTE<sub>1</sub>) has changed by more than tol relative to the start of the group;' }),
        h('li', 'a reacting point gels within the group (its free strain starts);'),
        h('li', 'the group lasts dtmax, if given; tol = 0 is one mechanical step per thermal step;'),
        h('li', 'the cycle ends.')),
      h('p', 'In the radome (MECHANICS ADAPTIVE 0.05) the 373 thermal steps of 1 min give 43 to 46 mechanical steps.')],
    props: () => [
      h('p', 'For every integration point of a curing material the state of the group gives the stiffness and the free strain of the step. A CURE-M ply is computed at the point from its constituents: the modulus of the resin as a function of α (and T for the 8552), its volumetric shrinkage, and the self-consistent micromechanics of a transversely isotropic fibre in the resin.'),
      h('div.formula', { html: 'Δε<sup>0</sup> = λ(T<sub>0</sub>, α<sub>0</sub>) (T − T<sub>0</sub>) + Δε<sup>sh</sup>(α<sub>0</sub> → α),&nbsp;&nbsp; Δε<sup>sh</sup> from (1 + ΔV)<sup>1/3</sup> − 1' }),
      h('ul',
        h('li', { html: 'Before the gelation (α < <code>GELATION</code> of CURE.dat) a reacting point has no free strain: the liquid resin carries no stress.' }),
        h('li', 'Materials with given properties (ORT-M, ISO-M: tool, core) take their expansion, and the shrinkage of T-SHR per unit α if given.'),
        h('li', 'Every curing point has its own entry in the material cache, overwritten at every step (SPLIT_POINT_ENTRIES, CURE_SET_POINT).')),
      h('p.small.muted', 'With a viscoelastic resin (White and Kim, 3501-6) the step also gets the Prony factors and the stiffness Ĉ of the step; the 8552 of the radome is elastic (CHILE).')],
    chile: () => [
      h('p', 'CHILE (cure hardening instantaneously linear elastic): the stress increment of the step is elastic with the stiffness of the step. The model contains the part (p), the tool (t) and the shear layer (s): K = K_p + K_t + K_s, each the integral over the points of its ROLE (one layered shell element may contain all three).'),
      h('div.formula', { html: 'K<sub>n</sub> Δu<sub>n</sub> = ΔF<sub>n</sub> = ∫ B<sup>T</sup> C<sub>n</sub> Δε<sup>0</sup><sub>n</sub> dV,&nbsp;&nbsp; Δσ<sub>n</sub> = C<sub>n</sub>(B Δu<sub>n</sub> − Δε<sup>0</sup><sub>n</sub>)' }),
      h('div.formula', { html: 'ΔF<sub>tr,n</sub> = K<sub>p,n</sub> Δu<sub>n</sub> − ΔF<sub>p,n</sub>,&nbsp;&nbsp; F<sub>tr</sub> = Σ<sub>n</sub> ΔF<sub>tr,n</sub>&nbsp;&nbsp; (force of the tool on the part)' }),
      h('ul',
        h('li', 'One pass over the points gives the free-strain load of the model and of the part alone; the strain columns B of every point are kept after the first pass (PREPARE_POINT_B_CACHE) and reused by the next steps.'),
        h('li', 'K_p is assembled at every step; the stiffness of the tool and of the layer only when it changes. PARDISO keeps the ordering and the symbolic factorisation and refactors the values.'),
        h('li', 'The supports of BC.dat hold the tool during the cure: in the radome three points of the rim of the mould (3-2-1, isostatic).'))],
    demould: () => [
      h('p', 'At the end of the cycle the tool and the shear layer are removed: the part, with its own constraints (BC_DEMOLD.dat), is released from the accumulated force of the tool, with the stiffness of the last state.'),
      h('div.formula', { html: 'K<sub>p,fin</sub> Δu<sub>tr</sub> = −F<sub>tr</sub>,&nbsp;&nbsp; σ = Σ<sub>n</sub> Δσ<sub>n</sub> + C<sub>fin</sub> B Δu<sub>tr</sub>' }),
      h('ul',
        h('li', { html: '<code>DEMOULD LINEAR</code> (the radome): one linear solution. The displacement written is the displacement after the demoulding; the stresses are the residual stresses of the part.' }),
        h('li', { html: '<code>DEMOULD NONLINEAR</code>: total Lagrangian release of the tool force in steps, Newton on the tangent with the initial-stress stiffness of the residual stresses, inertia of the tangent read after every step; on a bifurcation (thin unsymmetric laminates) an imperfection along the critical mode leads to the stable branch.' }),
        h('li', 'BC_DEMOLD.dat holds the part without forcing it: in the radome 3-2-1 on the rim of the inner skin, so the residual stresses do not depend on where it is held.'))],
  };

  SC.sections.push({
    id: 'cure802',
    title: 'Solution of the cure analysis 802',
    sub: 'Heat, kinetics, CHILE steps, demoulding',
    kicker: 'MUL2_ANALYSIS_802',
    lead: 'How MUL2 solves a fully coupled cure (analysis 802): the temperature and the degree of cure in time, with the heat of the reaction, the incremental elastic steps that build the stresses from the gel point, the force of the tool and its release at the demoulding. Click a block of the scheme to see its equations and what the code does.',
    mount(root) {
      const st = { sel: 'newton' };
      const svgBox = h('div');
      const detail = h('div');
      root.append(
        h('div.grid.two',
          h('div.card', h('h3', 'The time loop of 802'), svgBox,
            h('div.small.muted', 'Blue: thermochemistry, every time step. Yellow and orange: mechanics, after every thermal step or once per group of steps. Green: once, at the end of the cycle.')),
          h('div.card', detail)),
        h('div.grid.two', { style: { marginTop: '16px' } },
          h('div.card', h('h3', 'What the coupling is'),
            h('table.t',
              h('tr', h('th', 'from'), h('th', 'to'), h('th', 'how')),
              [['α', 'T', 'heat of the reaction ρH_R α̇ (exotherm), inside the Newton of the step'],
                ['T', 'α', 'rate f(α, T) of the kinetics, inside the Newton of the step'],
                ['T, α', 'properties', 'ρ, c_p, k, C of every CURE-M point by micromechanics'],
                ['T, α', 'stresses', 'free strain λΔT + Δε^sh after the gelation (CHILE step)'],
                ['stresses', 'T, α', 'none: the deformation does not change the heat problem']]
                .map((r) => h('tr', r.map((c) => h('td', c)))))),
          h('div.card', h('h3', 'CURE.dat and the scheme'),
            h('table.t',
              h('tr', h('th', 'record'), h('th', 'block')),
              [['CYCLE, RAMP, HOLD, DT', 'cycle of the autoclave, time step'],
                ['ALPHA0', 'initial state'],
                ['NEWTON tol [iter]', 'thermal step (default 1e−8, 30)'],
                ['GELATION', 'state of the points (start of the free strain)'],
                ['MECHANICS [ADAPTIVE tol [dtmax]]', 'mechanical groups and CHILE steps'],
                ['DEMOULD LINEAR | NONLINEAR', 'demoulding'],
                ['MATERIAL.dat: CURE-M, ROLE', 'properties of the points; part, tool, interface'],
                ['BC.dat, BC_DEMOLD.dat', 'supports during the cure and after the demoulding']]
                .map((r) => h('tr', h('td', h('code', r[0])), h('td', r[1])))))),
        h('div.card', { style: { marginTop: '16px' } }, h('h3', 'Where it is in the code'),
          h('table.t',
            h('tr', h('th', 'routine (module)'), h('th', 'role')),
            [['MUL2_ANALYSIS_802', 'driver: cycle, thermal steps (COUPLED_STEP, RATE_AT_POINTS), groups (GROUP_ENDS, GROUP_STEP), demoulding'],
              ['THERMAL_OPERATORS, ASSEMBLE_HEAT_CACHED', 'heat matrices of the state n with the properties of every point'],
              ['MUL2_CURE_MATERIALS, MUL2_RESIN_LIBRARY, MUL2_FIBER_LIBRARY', 'micromechanics of a CURE-M ply, kinetics and properties of resin and fibre'],
              ['CURE_SET_POINT, CURE_MECHANICAL_STEP (MUL2_CURE_COMMON)', 'stiffness and free strain of a point; CHILE step, tool force, stress update'],
              ['CURE_DEMOULD, DEMOULD_NONLINEAR (MUL2_CURE_COMMON)', 'linear and nonlinear demoulding, stability check'],
              ['PARDISO_REFACTOR (SOLVERS)', 'same ordering and symbolic factor at every step']]
              .map((r) => h('tr', h('td', h('code', r[0])), h('td', r[1])))),
          h('p.small.muted', { style: { marginTop: '8px' } }, 'References: Manufacturing Guide, chapters Theory and Implementation; M. Santori, PhD thesis, Politecnico di Torino; E. Zappino et al., Composite Structures, 2020. Verification: TESTS/CURE (kinetics against its ODE, 801 and 802 against the thermoelastic 101 with constant properties, the [0/90] beam of Santori, the spring-in of the L-shape).')));

      function draw() {
        const W = 720, H = 545;
        const c = (id) => BOX.find((b) => b[0] === id);
        const mid = (b) => [b[1] + b[3] / 2, b[2] + b[4] / 2];
        let s = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" xmlns="http://www.w3.org/2000/svg">`;
        s += '<defs><marker id="c8a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#8b9cc0"/></marker></defs><g transform="translate(24,0)">';
        ARROWS.forEach(([a, b, kind]) => {
          const A = c(a), B = c(b);
          let d;
          if (kind === 'loop') {
            const x0 = A[1], y0 = A[2] + A[4] / 2, y1 = B[2] + B[4] / 2;
            d = `M${x0},${y0} L${x0 - 12},${y0} L${x0 - 12},${y1} L${x0},${y1}`;
            s += `<text x="${x0 - 16}" y="${(y0 + y1) / 2}" fill="#60a5fa" font-size="11" text-anchor="middle" transform="rotate(-90 ${x0 - 16} ${(y0 + y1) / 2})">next step n+1</text>`;
          } else if (a === 'ops' && b === 'group') {
            d = `M${A[1] + A[3]},${A[2] + A[4] / 2} L${B[1]},${B[2] + B[4] / 2}`;
          } else if (a === 'newton' && b === 'demould') {
            const [x, y] = [A[1] + A[3] / 2, A[2] + A[4]];
            d = `M${x},${y} L${x},${B[2] - 22} L${B[1] + 60},${B[2] - 22} L${B[1] + 60},${B[2]}`;
            s += `<text x="${x + 6}" y="${B[2] - 30}" fill="#8b9cc0" font-size="11">end of the cycle</text>`;
          } else if (a === 'chile' && b === 'demould') {
            const [x, y] = [A[1] + A[3] / 2, A[2] + A[4]];
            d = `M${x},${y} L${x},${B[2] - 10} L${B[1] + B[3] - 60},${B[2] - 10} L${B[1] + B[3] - 60},${B[2]}`;
          } else {
            const [x1, y1] = mid(A), [x2, y2] = mid(B);
            d = `M${x1},${A[2] + A[4]} L${x2},${B[2]}`;
            void y1; void y2;
          }
          s += `<path d="${d}" fill="none" stroke="#8b9cc0" stroke-width="1.4" marker-end="url(#c8a)"/>`;
        });
        s += `<text x="${c('group')[1] - 8}" y="${c('group')[2] - 6}" fill="#facc15" font-size="11">after the thermal step: group ends?</text>`;
        BOX.forEach(([id, x, y, w, hh, t, sub, col]) => {
          const on = id === st.sel;
          s += `<g data-id="${id}" style="cursor:pointer">`;
          s += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="8" fill="${on ? col + '33' : 'rgba(20,28,48,0.9)'}" stroke="${col}" stroke-width="${on ? 2.4 : 1.2}"/>`;
          s += `<text x="${x + w / 2}" y="${y + 22}" fill="#e8ecf4" font-size="13.5" font-weight="600" text-anchor="middle">${t}</text>`;
          s += `<text x="${x + w / 2}" y="${y + 42}" fill="#8b9cc0" font-size="11.5" text-anchor="middle">${sub}</text>`;
          s += '</g>';
        });
        s += '</g></svg>';
        svgBox.innerHTML = s;
        svgBox.querySelectorAll('g[data-id]').forEach((g) => g.addEventListener('click', () => { st.sel = g.dataset.id; draw(); }));
        const b = c(st.sel);
        detail.replaceChildren(h('h3', b[5]), ...DETAIL[st.sel]());
      }
      draw();
      return null;
    },
  });
})(window.SC);
