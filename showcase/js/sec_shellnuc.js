/* MUL2 capability showcase - page of Level 2: the shell nucleus, step by step.

   Theoretical Guide, chapters "Curved elements: geometry and the covariant
   nucleus" and "Doubly curved shells": reference surface in lines of
   curvature, shell map, covariant basis g_a = (1 + z/R_a) a_a, volume,
   CUF displacement in global components, curvilinear gradient, strain
   column, local nucleus and the weighted thickness integrals
   J^(w)_{tau s} = int_h w F_tau F_s dz. The integrals of the last steps
   are computed here for F_tau = z^tau (Taylor) with 24 Gauss points. */
'use strict';

(function (SC) {
  const h = SC.h;
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const add = (a, b, s = 1) => a.map((q, i) => q + s * b[i]);
  const unit = (a) => { const n = Math.hypot(...a); return a.map((q) => q / n); };
  // Gauss-Legendre points on [-1, 1] (Golub-Welsch would be overkill: Newton on P_n)
  function gauss(n) {
    const x = [], w = [];
    for (let i = 1; i <= n; i++) {
      let z = Math.cos(Math.PI * (i - 0.25) / (n + 0.5)), dp = 0;
      for (let it = 0; it < 50; it++) {
        let p0 = 1, p1 = z;
        for (let k = 2; k <= n; k++) { const p2 = ((2 * k - 1) * z * p1 - (k - 1) * p0) / k; p0 = p1; p1 = p2; }
        dp = n * (z * p1 - p0) / (z * z - 1);
        const dz = p1 / dp; z -= dz; if (Math.abs(dz) < 1e-15) break;
      }
      x.push(z); w.push(2 / ((1 - z * z) * dp * dp));
    }
    return { x, w };
  }
  const G24 = gauss(24);

  const STEPS = [
    {
      t: 'Reference surface', view: '3d',
      html: `<p>The shell is described from its <b>reference surface</b> X<sub>0</sub>(α<sub>1</sub>, α<sub>2</sub>). Its tangent vectors and unit normal are</p>
<div class="formula">a<sub>α</sub> = ∂X<sub>0</sub>/∂α<sub>α</sub>,&nbsp;&nbsp; n = a<sub>1</sub> × a<sub>2</sub> / |a<sub>1</sub> × a<sub>2</sub>|</div>
<p>In <b>lines of curvature</b> (a<sub>1</sub>·a<sub>2</sub> = 0, b<sub>12</sub> = 0) the surface is described by the Lamé parameters A<sub>α</sub> = |a<sub>α</sub>| and the principal radii R<sub>α</sub>, from Rodrigues' formula</p>
<div class="formula">∂<sub>α</sub> n = a<sub>α</sub> / R<sub>α</sub>&nbsp;&nbsp;(no sum),&nbsp;&nbsp; H = ½(1/R<sub>1</sub> + 1/R<sub>2</sub>),&nbsp; K = 1/(R<sub>1</sub>R<sub>2</sub>)</div>
<p class="small muted">Move the two curvatures: equal signs give a dome (K &gt; 0), opposite signs a saddle (K &lt; 0), one zero a cylinder.</p>`,
    },
    {
      t: 'Shell map', view: '3d',
      html: `<p>A point of the shell is the point of the reference surface plus the thickness coordinate z along the normal:</p>
<div class="formula">X(α<sub>1</sub>, α<sub>2</sub>, z) = X<sub>0</sub>(α<sub>1</sub>, α<sub>2</sub>) + z n,&nbsp;&nbsp; −h/2 ≤ z ≤ h/2</div>
<p>MUL2 does not need the exact surface: an S4/S9/S16 element interpolates the nodes and the nodal <b>directors</b> V<sub>i</sub>,</p>
<div class="formula">X(ξ, η, z) = Σ<sub>i</sub> N<sub>i</sub>(ξ, η) ( X<sub>i</sub> + z V<sub>i</sub> )</div>
<p>The thickness is not a nodal datum: z runs over the expansion mesh (one B2/B3/B4 line per ply), as for the plates.</p>`,
    },
    {
      t: 'Covariant basis', view: '3d',
      html: `<p>Differentiating the map, the tangent vectors at the height z are the ones of the reference surface stretched by the <b>shifter</b>:</p>
<div class="formula">g<sub>α</sub> = a<sub>α</sub> + z ∂<sub>α</sub>n = (1 + z/R<sub>α</sub>) a<sub>α</sub> = H<sub>α</sub> ê<sub>α</sub>,&nbsp;&nbsp; H<sub>α</sub> = A<sub>α</sub>(1 + z/R<sub>α</sub>),&nbsp;&nbsp; g<sub>3</sub> = n</div>
<p>H<sub>α</sub> are the <b>Lamé coefficients</b> of the shell. The basis stays orthogonal, so the dual vectors are g<sup>α</sup> = ê<sub>α</sub>/H<sub>α</sub>, g<sup>3</sup> = n. Move z: the vectors g<sub>1</sub>, g<sub>2</sub> drawn on the top and bottom faces are longer on the convex side.</p>`,
    },
    {
      t: 'Volume', view: 'plot',
      html: `<p>The volume element is the product of the Lamé coefficients:</p>
<div class="formula">dV = H<sub>1</sub>H<sub>2</sub> dα<sub>1</sub>dα<sub>2</sub>dz = (1 + 2Hz + Kz²) A<sub>1</sub>A<sub>2</sub> dα<sub>1</sub>dα<sub>2</sub>dz</div>
<p>The factor 1 + 2Hz + Kz² is the area of the parallel surface at the height z over the area of the reference surface. The plot shows it through the thickness for the curvatures chosen above; for a plate it is 1.</p>`,
    },
    {
      t: 'Displacement (CUF)', view: '3d',
      html: `<p>The displacement is expanded as in every CUF element: shape functions on the surface, expansion functions through the thickness, unknowns in <b>global</b> components:</p>
<div class="formula">u(α<sub>1</sub>, α<sub>2</sub>, z) = N<sub>i</sub>(α<sub>1</sub>, α<sub>2</sub>) F<sub>τ</sub>(z) u<sub>τi</sub>,&nbsp;&nbsp; i = 1 … N<sub>n</sub>,&nbsp; τ = 1 … M</div>
<p>One coefficient alone gives the basis function u = φ e<sub>f</sub>, φ = F<sub>τ</sub>(z) N<sub>i</sub>. The view shows it for the centre node and F<sub>τ</sub> = z<sup>τ</sup> (Taylor), component e<sub>f</sub> = normal direction at the centre: choose τ below.</p>`,
    },
    {
      t: 'Gradient', view: 'none',
      html: `<p>With the dual basis of step 3, the gradient of φ in the frame (ê<sub>1</sub>, ê<sub>2</sub>, n) is</p>
<div class="formula">∇<sub>L</sub>φ = [ ∂<sub>1</sub>φ/H<sub>1</sub>,&nbsp; ∂<sub>2</sub>φ/H<sub>2</sub>,&nbsp; ∂<sub>z</sub>φ ]<sup>T</sup> = [ N<sub>i,1</sub>F<sub>τ</sub>/H<sub>1</sub>,&nbsp; N<sub>i,2</sub>F<sub>τ</sub>/H<sub>2</sub>,&nbsp; N<sub>i</sub>F<sub>τ,z</sub> ]<sup>T</sup></div>
<p>Each derivative falls on <b>one</b> factor (N or F), as for plates and beams. The only geometry is the factor 1/H<sub>α</sub>, which depends on z: this is why the shell integrals through the thickness carry weights.</p>`,
    },
    {
      t: 'Strain column', view: 'none',
      html: `<p>For u = φ e<sub>f</sub>, with r<sub>k</sub> the components of e<sub>f</sub> in (ê<sub>1</sub>, ê<sub>2</sub>, n), the six strains are</p>
<div class="formula">ε<sub>11</sub> = r<sub>1</sub> φ<sub>,1</sub>/H<sub>1</sub>,&nbsp; ε<sub>22</sub> = r<sub>2</sub> φ<sub>,2</sub>/H<sub>2</sub>,&nbsp; ε<sub>33</sub> = r<sub>3</sub> φ<sub>,z</sub><br>γ<sub>13</sub> = r<sub>1</sub> φ<sub>,z</sub> + r<sub>3</sub> φ<sub>,1</sub>/H<sub>1</sub>,&nbsp; γ<sub>23</sub> = r<sub>2</sub> φ<sub>,z</sub> + r<sub>3</sub> φ<sub>,2</sub>/H<sub>2</sub>,&nbsp; γ<sub>12</sub> = r<sub>1</sub> φ<sub>,2</sub>/H<sub>2</sub> + r<sub>2</sub> φ<sub>,1</sub>/H<sub>1</sub></div>
<p>In compact form ε̂ = B(∇<sub>L</sub>φ) r<sub>f</sub> = Σ<sub>k,d</sub> e<sub>P(k,d)</sub> r<sub>k</sub> (∇<sub>L</sub>φ)<sub>d</sub>, with the Voigt incidence P = [[1,6,4],[6,2,5],[4,5,3]] of page 1. There is no w/R term: the unknowns are global, the curvature is in H<sub>α</sub> and in the rotation of r<sub>f</sub> from point to point.</p>`,
    },
    {
      t: 'Local nucleus', view: 'none',
      html: `<p>Inserting the strain of the test term (s, j) and of the trial term (τ, i) in the internal work gives the nucleus</p>
<div class="formula">K<sup>τsij</sup> = ∫<sub>V</sub> A<sup>T</sup> k A dV,&nbsp;&nbsp; k<sub>kk′</sub> = Σ<sub>d,d′</sub> C<sub>P(k,d) P(k′,d′)</sub> a<sub>d</sub> b<sub>d′</sub></div>
<p>a = ∇<sub>L</sub>φ<sub>sj</sub> (test), b = ∇<sub>L</sub>φ<sub>τi</sub> (trial), A = the rotation with rows ê<sub>1</sub>, ê<sub>2</sub>, n. For an orthotropic ply the nine entries are</p>
<div class="formula">k<sub>11</sub> = C<sub>11</sub>a<sub>1</sub>b<sub>1</sub> + C<sub>66</sub>a<sub>2</sub>b<sub>2</sub> + C<sub>44</sub>a<sub>3</sub>b<sub>3</sub>,&nbsp; k<sub>12</sub> = C<sub>12</sub>a<sub>1</sub>b<sub>2</sub> + C<sub>66</sub>a<sub>2</sub>b<sub>1</sub>,&nbsp; k<sub>13</sub> = C<sub>13</sub>a<sub>1</sub>b<sub>3</sub> + C<sub>44</sub>a<sub>3</sub>b<sub>1</sub><br>
k<sub>22</sub> = C<sub>66</sub>a<sub>1</sub>b<sub>1</sub> + C<sub>22</sub>a<sub>2</sub>b<sub>2</sub> + C<sub>55</sub>a<sub>3</sub>b<sub>3</sub>,&nbsp; k<sub>23</sub> = C<sub>23</sub>a<sub>2</sub>b<sub>3</sub> + C<sub>55</sub>a<sub>3</sub>b<sub>2</sub>,&nbsp; k<sub>33</sub> = C<sub>44</sub>a<sub>1</sub>b<sub>1</sub> + C<sub>55</sub>a<sub>2</sub>b<sub>2</sub> + C<sub>33</sub>a<sub>3</sub>b<sub>3</sub></div>
<p>(k<sub>21</sub>, k<sub>31</sub>, k<sub>32</sub> by exchanging a and b). This is the same 3 × 3 kernel of the beam and of the plate: the shell only changes what a<sub>d</sub>, b<sub>d</sub> and dV are.</p>`,
    },
    {
      t: 'Thickness integrals', view: 'table',
      html: `<p>Write H<sub>α</sub> = A<sub>α</sub>η<sub>α</sub>, η<sub>α</sub> = 1 + z/R<sub>α</sub>. Multiplying the products a<sub>d</sub>b<sub>d′</sub> by dV and integrating through the thickness, the nine products of the nucleus become</p>
<div class="formula">[a<sub>1</sub>b<sub>1</sub>] = (A<sub>2</sub>/A<sub>1</sub>) N<sub>j,1</sub>N<sub>i,1</sub> J<sup>(η₂/η₁)</sup><sub>τs</sub>,&nbsp; [a<sub>2</sub>b<sub>2</sub>] = (A<sub>1</sub>/A<sub>2</sub>) N<sub>j,2</sub>N<sub>i,2</sub> J<sup>(η₁/η₂)</sup><sub>τs</sub>,&nbsp; [a<sub>3</sub>b<sub>3</sub>] = A<sub>1</sub>A<sub>2</sub> N<sub>j</sub>N<sub>i</sub> J<sup>(η₁η₂)</sup><sub>τ,z s,z</sub><br>
[a<sub>1</sub>b<sub>2</sub>] = N<sub>j,1</sub>N<sub>i,2</sub> J<sup>(1)</sup><sub>τs</sub>,&nbsp; [a<sub>1</sub>b<sub>3</sub>] = A<sub>2</sub> N<sub>j,1</sub>N<sub>i</sub> J<sup>(η₂)</sup><sub>τ,z s</sub>,&nbsp; [a<sub>2</sub>b<sub>3</sub>] = A<sub>1</sub> N<sub>j,2</sub>N<sub>i</sub> J<sup>(η₁)</sup><sub>τ,z s</sub></div>
<div class="formula">J<sup>(w)</sup><sub>τ<sub>,a</sub> s<sub>,b</sub></sub> = ∫<sub>h</sub> w F<sub>τ,a</sub> F<sub>s,b</sub> dz,&nbsp;&nbsp; w ∈ {1, η<sub>1</sub>, η<sub>2</sub>, η<sub>1</sub>η<sub>2</sub>, η<sub>1</sub>/η<sub>2</sub>, η<sub>2</sub>/η<sub>1</sub>}</div>
<p>These are exactly the integrals of the classical CUF shell (Cinefra and Carrera). The tables compute them for a Taylor thickness F<sub>τ</sub> = z<sup>τ</sup>: the colour is the change from the plate value (w = 1).</p>`,
    },
    {
      t: 'Limits and the program', view: 'none',
      html: `<ul>
<li><b>Flat plate</b>: 1/R<sub>α</sub> = 0, A<sub>α</sub> = 1, A constant: every weight is 1 and the nucleus is the plate nucleus of page 4. A flat S9 gives the Q9 results to 10<sup>−9</sup>.</li>
<li><b>Thin shell</b>: |z/R| ≪ 1, η<sub>2</sub>/η<sub>1</sub> ≈ 1 + z(1/R<sub>2</sub> − 1/R<sub>1</sub>), η<sub>1</sub>η<sub>2</sub> ≈ 1 + 2Hz: the membrane–bending coupling is of order h/R, the term that the shallow theories neglect.</li>
<li><b>Local components</b>: writing u = u<sub>1</sub>ê<sub>1</sub> + u<sub>2</sub>ê<sub>2</sub> + u<sub>3</sub>n gives the classical relations, e.g. ε<sub>αα</sub> = u<sub>α,α</sub>/H<sub>α</sub> + u<sub>3</sub>/(H<sub>α</sub>R<sub>α</sub>), γ<sub>αz</sub> = u<sub>α,z</sub> + u<sub>3,α</sub>/H<sub>α</sub> − u<sub>α</sub>/(H<sub>α</sub>R<sub>α</sub>): the 1/R terms come from differentiating the local frame.</li>
<li><b>MUL2</b> keeps the global components and evaluates the same nucleus <b>point by point</b>: K<sup>τsij</sup><sub>fh</sub> = Σ<sub>p</sub> W<sub>p</sub> Γ<sub>fh,dd′</sub> (∇<sub>L</sub>φ<sub>sj</sub>)<sub>d</sub>(∇<sub>L</sub>φ<sub>τi</sub>)<sub>d′</sub>, with W<sub>p</sub> = w<sub>ξ</sub> w<sub>ζ</sub> |det J<sub>c</sub>| |det G|. The radii are never needed: the shifters are in G of the interpolated map, the lines of curvature are never needed, rigid motions are exact.</li>
<li><b>MITC</b> ties the covariant strains ε̃<sub>ab</sub> = g<sub>a</sub>·ε g<sub>b</sub> at the tying points before the rotation to the material frame (S4: MITC4; S9, S16: membrane and shear).</li></ul>`,
    },
  ];

  SC.sections.push({
    id: 'shellnucleus',
    title: 'The shell nucleus, step by step',
    sub: 'From the reference surface to K^τsij',
    kicker: 'Derivation',
    lead: 'The fundamental nucleus of a doubly curved shell, derived in ten steps from the geometry of the surface to the thickness integrals. Change the curvatures, the height z and the Taylor order: every quantity of the current step is recomputed.',
    mount(root) {
      const st = { step: 0, k1: 0.35, k2: 0.2, z: 0.6, hR: 0.1, tau: 1, N: 2, anim: true };
      const view = new SC.View3D('h3d');
      view.yaw = -0.7; view.pitch = 0.5;
      const plot = SC.canvas2d('', drawPlot);
      plot.wrap.style.height = '420px';
      const tables = h('div');
      const textCard = h('div.card');
      const stepBar = h('div.steps', STEPS.map((s, i) => {
        const b = h('button.step', h('b', String(i + 1)), s.t);
        b.addEventListener('click', () => { st.step = i; upd(); });
        return b;
      }));
      const lbl = (txt) => { const s = h('span.mono'); return [h('div.lbl', txt, ' ', s), s]; };
      const [l1, v1] = lbl('1/R₁'), [l2, v2] = lbl('1/R₂'), [lz, vz] = lbl('z / (h/2)'), [lh, vh] = lbl('h/R₁ (thickness integrals)');
      const ctlK = h('div', h('div.ctl', l1, SC.slider(-0.8, 0.8, 0.05, st.k1, (v) => { st.k1 = v; upd(); })), h('div.ctl', l2, SC.slider(-0.8, 0.8, 0.05, st.k2, (v) => { st.k2 = v; upd(); })));
      const ctlZ = h('div.ctl', lz, SC.slider(-1, 1, 0.05, st.z, (v) => { st.z = v; upd(); }));
      const ctlTau = SC.control('Taylor term τ of the basis function (F = z^τ)', SC.seg([0, 1, 2, 3].map((t) => ({ v: t, t: 'z' + SC.sup(t) })), st.tau, (v) => { st.tau = v; upd(); }));
      const ctlH = h('div.ctl', lh, SC.slider(0.01, 1.5, 0.01, st.hR, (v) => { st.hR = v; upd(); }));
      const ctlN = SC.control('Taylor order N of the thickness', SC.seg([1, 2, 3, 4].map((n) => ({ v: n, t: 'TE ' + n })), st.N, (v) => { st.N = v; upd(); }));
      const ctlBox = h('div.card', h('h3', 'Parameters'), ctlK, ctlZ, ctlTau, ctlH, ctlN, h('div.small.muted', 'h = 0.6 in the view; the thickness integrals use the ratio h/R₁ and R₂ = R₁·(1/R₁)/(1/R₂) from the sliders.'));
      const visual = h('div');
      const input = SC.inputCard('How it is written in the input', 'Nothing of the derivation is input: a shell is an S9 element with its nodes on the surface and a thickness mesh. The rest is computed at every integration point.');
      root.append(stepBar, h('div', { style: { height: '12px' } }), h('div.grid.stage', h('div', textCard, visual), ctlBox), input);
      input.set([
        { name: 'CONNECTIVITY.dat', text: '1\n\nS9 1   1 3 9 7 2 6 8 4 5   1  1', hl: [3], note: 'S9: the general (curved) shell; Q9 with the nodes out of a plane is the same element.' },
        { name: 'EXP_MESH_01.dat', text: '2\n\n1  0.0 0.0 -0.3\n2  0.0 0.0  0.3', hl: [], note: 'The thickness h = 0.6: the z of the derivation runs over this mesh.' },
        { name: 'EXP_CONN_01.dat', text: '1\n\nB2 1  1   1 2', hl: [], note: 'One B2 line: the integration domain of the Taylor thickness (TE N in NODES.dat or KINEMATICS.dat).' },
        { name: 'DIRECTORS.dat', text: '1\n\n5   0.0 0.0 1.0', hl: [3], note: 'Optional: exact directors (the normal n of the derivation); otherwise the average of the element normals at the node.' },
        { name: 'ANALYSIS.dat', text: '101\n\n4 modes\n\nMITC\nMITC\nNONE', hl: [6], note: 'MITC9 for S9: the covariant strains are tied before the rotation.' },
      ]);

      const HH = 0.6;                                  // thickness in the view
      // dome for 1/R > 0: the centre of curvature on the side -n (Theoretical Guide convention)
      const surf = (a, b) => [a, b, -0.5 * st.k1 * a * a - 0.5 * st.k2 * b * b];
      const nrm = (a, b) => unit([st.k1 * a, st.k2 * b, 1]);
      const P = (a, b, z) => add(surf(a, b), nrm(a, b), z);
      view.fit([[-1.05, -1.05, -0.5], [1.05, 1.05, 0.6]], 1.15);

      view.build = (v) => {
        const s = STEPS[st.step];
        if (s.view !== '3d') return;
        const NA = 12, show = st.step;
        const z0 = show >= 1 ? -HH / 2 : 0, z1 = show >= 1 ? HH / 2 : 0;
        const faces = show >= 1 ? [z0, z1] : [0];
        // the basis function of step 5: phi = F_tau(z) N_i, N_i = bubble of the centre node
        const phi = (a, b, z) => Math.pow(z / (HH / 2), st.tau) * (1 - a * a) * (1 - b * b);
        const amp = show === 4 ? 0.35 * Math.sin(2 * Math.PI * view.time / 2.5) : 0;
        const Pd = (a, b, z) => add(P(a, b, z), nrm(0, 0), amp * phi(a, b, z));
        faces.forEach((z, k) => {
          for (let i = 0; i < NA; i++) for (let j = 0; j < NA; j++) {
            const a0 = -1 + 2 * i / NA, a1 = a0 + 2 / NA, b0 = -1 + 2 * j / NA, b1 = b0 + 2 / NA;
            v.poly([Pd(a0, b0, z), Pd(a1, b0, z), Pd(a1, b1, z), Pd(a0, b1, z)], show === 0 ? '#3b528b' : k ? '#638cff' : '#2a3a5e', { alpha: show === 0 ? 0.6 : 0.42 });
          }
        });
        if (show >= 1) {
          // thickness fibres along the normal at a grid of points
          for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
            const a = -1 + i / 2, b = -1 + j / 2;
            v.line(Pd(a, b, z0), Pd(a, b, z1), 'rgba(250,204,21,0.75)', { lw: 1.4 });
          }
        }
        // the frame at the point (0.35, 0.25)
        const a = 0.35, b = 0.25, X0 = surf(a, b), n = nrm(a, b);
        const e = 1e-4, a1 = surf(a + e, b).map((q, i) => (q - X0[i]) / e), a2 = surf(a, b + e).map((q, i) => (q - X0[i]) / e);
        if (show === 0 || show === 1) {
          v.arrow(X0, add(X0, a1, 0.55), '#f87171', { lw: 2.6 }); v.text(add(X0, a1, 0.68), 'a₁', '#f87171');
          v.arrow(X0, add(X0, a2, 0.55), '#34d399', { lw: 2.6 }); v.text(add(X0, a2, 0.68), 'a₂', '#34d399');
          v.arrow(X0, add(X0, n, 0.55), '#e8ecf4', { lw: 2.6 }); v.text(add(X0, n, 0.68), 'n', '#e8ecf4');
        }
        if (show === 2) {
          // g_alpha at z: (1 + z/R_alpha) a_alpha
          [[-HH / 2, 0.45], [0, 0.8], [st.z * HH / 2, 1]].forEach(([z, al]) => {
            const p = add(X0, n, z);
            const g1 = a1.map((q) => q * (1 + z * st.k1)), g2 = a2.map((q) => q * (1 + z * st.k2));
            v.arrow(p, add(p, g1, 0.7), SC.rgb([248, 113, 113], al), { lw: 2.4 }); v.arrow(p, add(p, g2, 0.7), SC.rgb([52, 211, 153], al), { lw: 2.4 });
          });
          const p = add(X0, n, st.z * HH / 2);
          v.text(add(p, a1, 0.85), 'g₁', '#f87171'); v.text(add(p, a2, 0.85), 'g₂', '#34d399');
          v.arrow(add(X0, n, -HH / 2), add(X0, n, HH / 2 + 0.25), '#e8ecf4', { lw: 1.6 }); v.text(add(X0, n, HH / 2 + 0.35), 'g₃ = n', '#e8ecf4');
          v.point(p, 4, '#facc15', { stroke: '#0c1222' });
        }
        if (show === 4) v.point(Pd(0, 0, HH / 2), 5, '#facc15', { label: 'node i', stroke: '#0c1222' });
      };

      // the factors of the thickness: eta_a = 1 + z/R_a, z in [-h/2, h/2] (R_1 from h/R_1)
      function radii() {
        const R1 = st.k1 === 0 ? Infinity : 1 / st.k1, R2 = st.k2 === 0 ? Infinity : 1 / st.k2;
        // scale so that h/|R1| = hR (if R1 infinite, use R2)
        const ref = isFinite(R1) ? Math.abs(R1) : (isFinite(R2) ? Math.abs(R2) : 1);
        const hh = st.hR * ref;
        return { R1, R2, hh };
      }
      function drawPlot(ctx, W, H) {
        ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, W, H);
        const { R1, R2, hh } = radii();
        const pad = { l: 56, r: 16, t: 16, b: 34 };
        const zs = Array.from({ length: 81 }, (_, i) => -hh / 2 + hh * i / 80);
        const e1 = (z) => 1 + (isFinite(R1) ? z / R1 : 0), e2 = (z) => 1 + (isFinite(R2) ? z / R2 : 0);
        const curves = [['1 + 2Hz + Kz² = η₁η₂', (z) => e1(z) * e2(z), '#facc15'], ['η₁ = 1 + z/R₁', e1, '#f87171'], ['η₂ = 1 + z/R₂', e2, '#34d399'], ['plate', () => 1, 'rgba(232,236,244,0.5)']];
        let lo = Infinity, hi = -Infinity;
        curves.forEach(([, f]) => zs.forEach((z) => { const q = f(z); lo = Math.min(lo, q); hi = Math.max(hi, q); }));
        const sp = (hi - lo) || 1; lo -= 0.08 * sp; hi += 0.08 * sp;
        const X = (q) => pad.l + (q - lo) / (hi - lo) * (W - pad.l - pad.r), Y = (z) => pad.t + (hh / 2 - z) / hh * (H - pad.t - pad.b);
        curves.forEach(([lab, f, c], k) => {
          ctx.strokeStyle = c; ctx.lineWidth = k ? 2 : 3; ctx.setLineDash(k === 3 ? [5, 4] : []);
          ctx.beginPath(); zs.forEach((z, i) => (i ? ctx.lineTo(X(f(z)), Y(z)) : ctx.moveTo(X(f(z)), Y(z)))); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = c; ctx.font = '12px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(lab, pad.l + 8, pad.t + 14 + 16 * k);
        });
        ctx.fillStyle = '#8b9cc0'; ctx.textAlign = 'center';
        for (let k = 0; k <= 4; k++) { const q = lo + (hi - lo) * k / 4; ctx.fillText(SC.fmt(q, 3), X(q), H - pad.b + 16); }
        ctx.textAlign = 'right'; ctx.fillText('+h/2', pad.l - 6, Y(hh / 2) + 4); ctx.fillText('0', pad.l - 6, Y(0) + 4); ctx.fillText('−h/2', pad.l - 6, Y(-hh / 2) + 4);
      }

      function J(w, da, db) {
        // J^(w)_{tau,a s,b} for F = z^tau on [-h/2, h/2], (N+1) x (N+1)
        const { R1, R2, hh } = radii();
        const e1 = (z) => 1 + (isFinite(R1) ? z / R1 : 0), e2 = (z) => 1 + (isFinite(R2) ? z / R2 : 0);
        const W = { '1': () => 1, 'η₁': e1, 'η₂': e2, 'η₁η₂': (z) => e1(z) * e2(z), 'η₂/η₁': (z) => e2(z) / e1(z), 'η₁/η₂': (z) => e1(z) / e2(z) }[w];
        const F = (t, d, z) => (d ? (t === 0 ? 0 : t * Math.pow(z, t - 1)) : Math.pow(z, t));
        const n = st.N + 1, out = [];
        for (let t = 0; t < n; t++) {
          const row = [];
          for (let s = 0; s < n; s++) {
            let sum = 0, sum0 = 0;
            G24.x.forEach((x, k) => { const z = x * hh / 2, wt = G24.w[k] * hh / 2, f = F(t, da, z) * F(s, db, z) * wt; sum += W(z) * f; sum0 += f; });
            row.push([sum, sum0]);
          }
          out.push(row);
        }
        return out;
      }
      function jTable(title, w, da, db) {
        const M = J(w, da, db);
        const lab = (t, d) => (d ? `z${SC.sup(t)}${'′'}` : `z${SC.sup(t)}`);
        return h('div', { style: { flex: '1 1 260px', minWidth: '240px' } }, h('h4', { html: title }),
          h('table.t', h('tr', h('th', 'τ \\ s'), M.map((_, s) => h('th', lab(s, db)))),
            M.map((row, t) => h('tr', h('th', lab(t, da)), row.map(([v, v0]) => {
              const rel = Math.abs(v0) > 1e-14 ? v / v0 - 1 : (Math.abs(v) > 1e-14 ? Infinity : 0);
              const a = Math.min(1, Math.abs(rel) * 4);
              const bg = !isFinite(rel) ? 'rgba(250,204,21,0.45)' : rel > 0 ? `rgba(245,140,100,${a * 0.6})` : `rgba(102,150,240,${a * 0.6})`;
              return h('td.mono', { style: { background: Math.abs(v) < 1e-14 && Math.abs(v0) < 1e-14 ? null : bg, fontSize: '11.5px' }, title: `plate value ${SC.fmt(v0, 5)}` }, Math.abs(v) < 1e-14 ? '0' : SC.fmt(v, 4));
            })))));
      }

      function upd() {
        [...stepBar.children].forEach((b, i) => b.classList.toggle('on', i === st.step));
        const s = STEPS[st.step];
        v1.textContent = SC.fmt(st.k1, 2); v2.textContent = SC.fmt(st.k2, 2); vz.textContent = SC.fmt(st.z, 2); vh.textContent = SC.fmt(st.hR, 2);
        textCard.innerHTML = `<h3>${st.step + 1} · ${s.t}</h3>` + s.html;
        ctlZ.style.display = st.step === 2 ? '' : 'none';
        ctlTau.style.display = st.step === 4 ? '' : 'none';
        ctlH.style.display = st.step === 3 || st.step === 8 ? '' : 'none';
        ctlN.style.display = st.step === 8 ? '' : 'none';
        const Hm = 0.5 * (st.k1 + st.k2), Kg = st.k1 * st.k2;
        if (s.view === '3d') {
          const z = st.z * HH / 2;
          visual.replaceChildren(view.wrap,
            h('div.stats', SC.stat(SC.fmt(Hm, 3), 'mean curvature H'), SC.stat(SC.fmt(Kg, 3), 'Gaussian curvature K'),
              st.step === 2 ? SC.stat(`${SC.fmt(1 + z * st.k1, 3)} / ${SC.fmt(1 + z * st.k2, 3)}`, 'H₁/A₁ and H₂/A₂ at z') : SC.stat(Kg > 1e-9 ? 'dome' : Kg < -1e-9 ? 'saddle' : (Math.abs(Hm) > 1e-9 ? 'cylinder' : 'plate'), 'shape')));
          if (st.step === 4) view.startAnimation(); else view.stopAnimation();
          view.request();
        } else if (s.view === 'plot') {
          view.stopAnimation();
          visual.replaceChildren(h('div.card', { style: { marginTop: '10px' } }, plot.wrap));
          plot.redraw();
        } else if (s.view === 'table') {
          view.stopAnimation();
          tables.replaceChildren(
            jTable('J<sup>(η₂/η₁)</sup><sub>τs</sub> — in [a₁b₁]', 'η₂/η₁', 0, 0),
            jTable('J<sup>(η₁η₂)</sup><sub>τ,z s,z</sub> — in [a₃b₃]', 'η₁η₂', 1, 1),
            jTable('J<sup>(η₂)</sup><sub>τ,z s</sub> — in [a₁b₃]', 'η₂', 1, 0));
          tables.style.cssText = 'display:flex;flex-wrap:wrap;gap:14px;margin-top:10px';
          const { R1, hh } = radii();
          visual.replaceChildren(h('div.card', { style: { marginTop: '10px' } }, tables,
            h('div.small.muted', { style: { marginTop: '8px' } }, `h = ${SC.fmt(hh, 3)}, R₁ = ${isFinite(R1) ? SC.fmt(R1, 3) : '∞'}: red = larger than the plate integral, blue = smaller, yellow = zero for the plate and not for the shell: odd and even terms are coupled by the curvature (membrane–bending coupling). Hover a cell for the plate value. With h/R → 0 every weight tends to 1 and the plate nucleus is recovered.`)));
        } else {
          view.stopAnimation();
          visual.replaceChildren();
        }
      }
      upd();
      return () => view.stopAnimation();
    },
  });
})(window.SC);
