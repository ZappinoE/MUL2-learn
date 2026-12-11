/* MUL2 tutorials - the texts of the steps.

   One entry per example of the distribution (EXAMPLES/GENERAL/DISTRIBUTION). Every
   tutorial has the same ten steps: the problem, then one input file (or
   two) at a time in the order a model is written, the run and the results.
   The files are the real ones of the example (data/examples.js). */
'use strict';

(function (global) {
  const CANTILEVER = 'Cantilever of length <b>L = 1 m</b>, square section <b>0.1 × 0.1 m</b>, aluminium (<b>E = 70 GPa, ν = 0.3, ρ = 2700 kg/m³</b>), clamped at y = 0. Examples 01–07 all model this structure, so the results can be compared.';
  const BEAM = { EB: 5.714e-4, TIM: 5.759e-4 };          // P L^3 / 3EI and with shear (README)
  // Euler-Bernoulli cantilever frequencies: beta^2 / (2 pi L^2) sqrt(EI / rho A)
  const c0 = Math.sqrt(70e9 * Math.pow(0.1, 4) / 12 / (2700 * 0.01));
  const EBF = [1.8751040687, 4.6940911330].map((b) => b * b / (2 * Math.PI) * c0);

  // laminated cantilever 0.1 x 0.1 x 1 m, three plies, E_L = 140, E_T = 10 GPa: EI of the plies, bending only
  const lamEI = (eOut, eMid) => 0.1 * (eOut * (1e-3 - Math.pow(0.1 / 3, 3)) + eMid * Math.pow(0.1 / 3, 3)) / 12;
  const LAM = { a: 1000 / (3 * lamEI(140e9, 10e9)), b: 1000 / (3 * lamEI(10e9, 140e9)), shear: 1000 / (5 / 6 * 5e9 * 0.01) };
  // the column of examples 09-12: L = 10 m, 1 x 1 m, E = 70 GPa
  const COL10 = { EI: 70e9 / 12, L: 10, f1: 8.2325, ust: 5.683e-2 };
  const COLUMN = 'Cantilever column <b>L = 10 m</b>, square section <b>1 × 1 m</b> (a Lagrange section of 2 × 2 Q9), 5 B4 elements, <b>E = 70 GPa, ν = 0.3, ρ = 2700 kg/m³</b>, clamped at y = 0. Examples 09–12 use this structure for four different analyses.';
  const T5 = (r) => r.points[0] && r.points[0].u;
  const firstPeak = (h) => { let k = 1; while (k + 1 < h.length && h[k + 1][3] >= h[k][3]) k++; return h[k]; };
  // example 16: the PNT lines of POSTPROCESSING.dat — front spar mid-plane (z = 0) and top fibre
  // (z = 0.112) from the root to the tip, and the frame at y = 1.04 from the bottom to the top
  function fuselageCharts(p) {
    const on = (q, y, z) => Math.abs(q.x[1] - y) < 1e-3 && (z == null || Math.abs(q.x[2] - z) < 1e-3);
    const spar = p.filter((q) => on(q, 1.04, 0) && q.x[0] > 1.8).sort((a, b) => a.x[0] - b.x[0]);
    const top = p.filter((q) => on(q, 1.04, 0.112)).sort((a, b) => a.x[0] - b.x[0]);
    const frame = p.filter((q) => on(q, 1.04) && q.x[0] < 1.6 && Math.abs(Math.hypot(q.x[0], q.x[2]) - 1.5) < 0.01)
      .map((q) => [Math.atan2(q.x[2], q.x[0]) * 180 / Math.PI, q]).sort((a, b) => a[0] - b[0]);
    return [
      { title: 'Front spar: deflection from the root to the tip', xlab: 'x [m]', ylab: 'u_z [mm]', y0: 0,
        series: [{ pts: spar.map((q) => [q.x[0], q.u[2] * 1e3]), color: '#facc15', label: 'u_z, front spar', dots: true }],
        note: 'The wing box bends as a cantilever clamped in the fuselage: the slope is not zero at the root (x = 1.9 m), the fitting and the frames rotate with it.' },
      { title: 'Front spar: bending stress on the top fibre', xlab: 'x [m]', ylab: 'σ_xx [MPa]',
        series: [{ pts: top.map((q) => [q.x[0], q.sig_glb[0] / 1e6]), color: '#638cff', label: 'σ_xx, z = 0.112 m', dots: true }],
        note: 'Linear from the tip to the root, as M(x) z / I of the box: compression on the top fibre, −11.9 MPa at the root.' },
      { title: 'Frame at y = 1.04 m: displacements around the skin', xlab: 'angle from the wing plane [deg] (−90 bottom, +90 top)', ylab: 'u [mm]',
        series: [{ pts: frame.map(([a, q]) => [a, q.u[0] * 1e3]), color: '#34d399', label: 'u_x (radial at 0°)', dots: true },
          { pts: frame.map(([a, q]) => [a, q.u[2] * 1e3]), color: '#f59e42', label: 'u_z', dots: true }],
        note: 'The frame takes the wing-root couple: u_x is largest just beside the wing plane (about ±10°, next to the fitting), u_z oscillates along the arc with the frame bending, both vanish at the clamped symmetry plane x = 0 (±90°).' },
    ];
  }

  global.TUT_CONTENT = {
    '01_beam_te2_static': {
      title: 'Cantilever beam, Taylor TE 2',
      short: 'Your first model: ten input files, a beam with a Taylor expansion, a clamp and a tip load.',
      level: 'Beginner', kind: '101 static', model: '5 B4 beam elements, TE 2',
      learn: ['the ten input files of a model and their order', 'structural nodes and the Taylor expansion of the section', 'a clamp (D-PLANE) and a point load (F-POINT)', 'reading the displacement in POST_POINT.dat'],
      problem: `${CANTILEVER} A tip load <b>P = 1000 N</b> along +z. Beam theory gives P L³/3EI = 5.714·10⁻⁴ m (Euler–Bernoulli) and 5.759·10⁻⁴ m with the shear deformation (Timoshenko).`,
      nodes: '16 structural nodes on the axis (x = z = 0), from y = 0 to y = 1: 5 elements B4 of 4 nodes, sharing the end nodes (3 × 5 + 1 = 16). The word <code>TE 2</code> gives every node a Taylor expansion of order 2: 6 terms (1, x, z, x², xz, z²) for each of u, v, w = <b>18 unknowns per node, 288 in all</b>.',
      conn: '<code>B4 id n1 n2 n3 n4 versor section</code>. Element 2 starts at node 4, where element 1 ends: shared nodes connect the elements. All elements use versor 1 and the section files 01. <code>VERSOR 1 0 0 1</code>: the local z of the section (its height) is the global Z; the local y is the axis (first → last node), x = y × z = +X.',
      exp: 'The section mesh: 9 section nodes at ±0.05 and one Q9 sub-element. With a <b>Taylor</b> expansion it is not a set of unknowns: it is the integration domain of the section (and gives the points where loads and constraints can be placed). <code>Q9 1 1 1 2 3 6 9 8 7 4 5</code>: sub-element 1, lamination 1, nodes in the Q9 order (corners and mid-sides counter-clockwise, centre last) of a mesh numbered row by row.',
      bc: '<code>D-PLANE 1 0 1 0 0 0.0 0.0 0.0</code>: the plane 0·X + 1·Y + 0·Z + 0 = 0, i.e. Y = 0, with u<sub>x</sub> = u<sub>y</sub> = u<sub>z</sub> = 0. A Taylor node lying entirely on the plane is clamped (all its terms). <code>F-POINT 2 0.0 1.0 0.0 0.0 0.0 1000</code>: 1000 N along Z at the point (0, 1, 0), the centre node of the tip section; for a Taylor node the force is distributed on its terms.',
      post: '<code>PARA 20 GLB 1 1 1 1 1 1 1 1 1</code>: a ParaView file with 20-node cells, global components, no subdivision. Two points: the tip on the axis (y = 0.999999, just inside the beam) and the top face at mid-span (z = 0.05).',
      results: (r) => {
        const uz = r.points[0] && r.points[0].u[2];
        return { rows: [['tip u_z (PNT 1)', uz, BEAM.EB, 'Euler–Bernoulli P L³/3EI', 'timgere'], ['', uz, BEAM.TIM, 'Timoshenko (with shear)', 'timoshenko1921']],
          text: 'TE 2 lies between the two classical values: it has the shear deformation and the section deformation, and the clamp of a 3D body (the section cannot warp at y = 0) makes it a little stiffer than Timoshenko. TE 4 and the solid give 5.66·10⁻⁴ m (User Guide, chapter 10).' };
      },
    },
    '02_beam_te4_modal': {
      title: 'Free vibration with TE 4',
      short: 'The same beam, a richer expansion and a modal analysis: frequencies and mode shapes.',
      level: 'Beginner', kind: '103 free vibration', model: '5 B4 beam elements, TE 4',
      learn: ['the modal analysis 103 and the number of modes', 'raising the Taylor order: one word per node', 'constraints only (loads are ignored in 103)', 'frequencies and mode shapes'],
      problem: `${CANTILEVER} No load: the free vibrations of the clamped beam. Euler–Bernoulli: f₁ = ${EBF[0].toFixed(2)} Hz, f₂ = ${EBF[1].toFixed(1)} Hz for each bending plane (equal for a square section).`,
      analysis: 'Record 1 = <b>103</b> (free vibration); record 2 = <b>4 modes</b> are computed. The shear words are the same as in tutorial 1.',
      nodes: 'The same 16 nodes; <code>TE 4</code> instead of TE 2: 15 terms (all the monomials up to degree 4) for each component = <b>45 unknowns per node, 720 in all</b>. Changing the theory is changing one word per node.',
      bc: 'Only the clamp. In a modal analysis loads and non-zero prescribed values are ignored (with a warning): only the constrained degrees of freedom matter.',
      post: 'With 103 the field file holds the mode shapes (DYNAMIC/RESULTS_DYN_PARA.vtk) and FREQUENCIES.dat the frequencies; the PNT points are not used for the modes.',
      results: (r) => ({ rows: [['f₁ = f₂ (bending)', r.freq && r.freq[0], EBF[0], 'Euler–Bernoulli', 'blevins'], ['f₃ = f₄ (2nd bending)', r.freq && r.freq[2], EBF[1], 'Euler–Bernoulli', 'blevins'], ['f₁', r.freq && r.freq[0], 82.53, 'solid H27 (tutorial 5)']],
        text: 'Pairs of equal frequencies: the two bending planes of the square section. The first frequency matches the beam theory and the solid; the second is lower than Euler–Bernoulli because shear and rotary inertia matter more for the shorter wavelength — a TE 4 beam includes them.' }),
    },
    '03_beam_le2_static': {
      title: 'Lagrange section (LE)',
      short: 'The section becomes a small mesh: the unknowns are the displacements of 25 section points.',
      level: 'Intermediate', kind: '101 static', model: '5 B4 beam elements, LE section 2 × 2 Q9',
      learn: ['a Lagrange expansion: the section meshed with Q9 sub-elements', 'EXP_MESH / EXP_CONN with several sub-elements', 'the number of unknowns of an LE model', 'stresses and the axial displacement of bending'],
      problem: `${CANTILEVER} Tip load P = 1000 N along +z, as in tutorial 1. The section is now described by a mesh: no polynomial assumption across the section.`,
      nodes: 'The same 16 nodes; the word <code>LE</code> (the number after it is read and ignored) says that the expansion is the section mesh: its <b>25 nodes</b> are the terms. 25 × 3 = <b>75 unknowns per node, 1200 in all</b>.',
      exp: '25 section nodes on a 5 × 5 grid (±0.05, step 0.025) and <b>4 Q9 sub-elements</b> (2 × 2). Every line of EXP_CONN lists the 9 nodes of a sub-element in the Q9 order; neighbouring sub-elements share the nodes of their common side (conforming mesh). Each sub-element points to lamination 1: one line per ply would give a laminate (examples 06 and 07 of the distribution).',
      bc: 'The clamp now constrains the <b>25 points</b> of the section at y = 0, one by one (a Lagrange plane may also cut a section). The tip load acts on the single section node at (0, 1, 0), the centre of the tip section.',
      results: (r) => {
        const uz = r.points[0] && r.points[0].u[2];
        return { rows: [['tip u_z (PNT 1)', uz, BEAM.EB, 'Euler–Bernoulli', 'timgere'], ['', uz, BEAM.TIM, 'Timoshenko', 'timoshenko1921'], ['', uz, 5.674e-4, 'TE 2 (tutorial 1)']],
          text: `The Lagrange section gives practically the same deflection as TE 2 with ${r.dof} unknowns instead of 288: LE pays off for thin-walled, open or laminated sections and for local stresses. Point 2 (top face, mid-span) shows u_y = ${r.points[1] ? r.points[1].u[1].toExponential(3) : '…'} m: the axial displacement of the bending rotation.` };
      },
    },
    '04_plate_strip_static': {
      title: 'Plate strip with a layer-wise thickness',
      short: 'The same cantilever as a plate: Q9 elements on the mid-surface and a Lagrange thickness.',
      level: 'Intermediate', kind: '101 static', model: '1 × 8 Q9 plate elements, LE thickness B3',
      learn: ['plate elements and their node order', 'the plate frame: normal from the corner nodes, x from the versor', 'a thickness mesh (B3) instead of a section mesh', 'consistent loads on an edge: 1/6, 4/6, 1/6'],
      problem: `${CANTILEVER} The beam is modelled as a plate strip 0.1 m wide and 0.1 m thick, in the plane z = 0, with the same tip load of 1000 N.`,
      nodes: '<b>51 nodes</b> on the mid-surface z = 0: 3 across the width (x = −0.05, 0, 0.05) × 17 along y (8 Q9 elements). <code>LE</code>: the thickness mesh has 3 nodes, so <b>9 unknowns per node, 459 in all</b>.',
      conn: '<code>Q9 id n1 … n9 versor section</code>, the nodes in the Q9 order (corner, mid, corner … counter-clockwise, <b>9 = centre</b>). The normal (local z) comes from the corner nodes 1, 3, 7: +Z, so the thickness is along Z. <code>VERSOR 1 1 0 0</code>: the local x of the plate is the global X (the width); y = z × x is the axis.',
      exp: 'The <b>thickness</b> mesh: 3 nodes at z = −0.05, 0, 0.05 (x = y = 0: only the thickness coordinate) and one <code>B3</code> line sub-element. Every plate node carries the displacements of these 3 points: a layer-wise (Lagrange) model of one layer.',
      bc: 'The clamp Y = 0 fixes the 3 × 3 points of the root edge. The 1000 N are split on the 3 tip nodes as a uniform load on a quadratic edge: <b>1/6, 4/6, 1/6</b> = 166.7, 666.7, 166.7 N, at mid-thickness (z = 0, the middle thickness node).',
      post: 'One point at the tip, on the axis. PARA writes the plate as 20-node cells through the thickness.',
      results: (r) => {
        const uz = r.points[0] && r.points[0].u[2];
        return { rows: [['tip u_z (PNT 1)', uz, BEAM.TIM, 'Timoshenko', 'timoshenko1921'], ['', uz, 5.674e-4, 'TE 2 beam (tutorial 1)']],
          text: 'The plate gives the beam answer: the CUF plate with a Lagrange thickness is a three-dimensional model of the strip. Beams, plates and solids are the same continuum written with different structural and expansion meshes.' };
      },
    },
    '05_solid_block_modal': {
      title: 'Solid block H27, free vibration',
      short: 'The reference three-dimensional model: H27 solids, a point expansion, the modes.',
      level: 'Intermediate', kind: '103 free vibration', model: '1 × 8 H27 solid elements',
      learn: ['solid elements and the H27 node order', 'the point expansion S1: the classical 3D finite element', 'no shear treatment for solids', 'comparing a 3D model with the beam models'],
      problem: `${CANTILEVER} Free vibrations, as in tutorial 2, with a fully three-dimensional model: the reference for the beam and plate models.`,
      analysis: '103 with 4 modes. The three shear words are <code>NONE</code>: quadratic H27 solids need no treatment (MITC is not used for solids; H8 would need SELI).',
      nodes: '<b>153 nodes</b> on a 3 × 3 × 17 grid filling the volume. Every node has <code>LE 1</code> with a one-point expansion mesh: the 3 displacement components of the node, <b>459 unknowns</b>.',
      conn: '<code>H27 id n1 … n27 versor section</code>: corners 1–8 (bottom face counter-clockwise, then top), then the 12 edges, the 6 faces and the centre. The element frame of a solid is the global frame: the versor is ignored.',
      exp: 'One node at the origin and one <code>S1</code> sub-element: the expansion of a solid is a point (F = 1), and CUF reduces to the standard 3D finite element.',
      bc: 'The clamp fixes the 9 nodes of the face Y = 0. No load (modal analysis).',
      post: 'The mode shapes go to DYNAMIC/RESULTS_DYN_PARA.vtk, the frequencies to FREQUENCIES.dat.',
      results: (r) => ({ rows: [['f₁ = f₂', r.freq && r.freq[0], 82.32, 'TE 4 beam (tutorial 2)'], ['f₃ = f₄', r.freq && r.freq[2], 493.6, 'TE 4 beam (tutorial 2)'], ['f₁', r.freq && r.freq[0], EBF[0], 'Euler–Bernoulli', 'blevins']],
        text: 'The beam TE 4 (720 unknowns) and the solid (459 unknowns, but a coarse mesh) agree within 0.3 % on the first pair and 1 % on the second: the refined beam theory reproduces the 3D answer with a 1D model.' }),
    },

    '06_laminate_0_90_0_static': {
      title: 'Laminated strip 0/90/0',
      short: 'A composite strip: three orthotropic plies through the thickness, fibres along the strip outside.',
      level: 'Intermediate', kind: '101 static', model: '1 × 8 Q9 plate elements, LE thickness 3 × B2 (one per ply)',
      learn: ['an orthotropic material (ORT-M) and its axes T, L, Z', 'one lamination per ply: the angle of the fibres', 'one sub-element of the thickness mesh per ply', 'why the stacking sequence matters'],
      problem: `${CANTILEVER.replace('aluminium (<b>E = 70 GPa, ν = 0.3, ρ = 2700 kg/m³</b>)', 'a carbon–epoxy laminate')} Three plies of equal thickness, fibres along the strip in the two outer plies and across it in the middle one (0/90/0). Tip load 1000 N along +z, split on the three tip nodes.`,
      analysis: 'Static (101). The third shear word is MITC also for solids: it is read but there are no solids in the model.',
      material: '<code>ORT-M 1 E_L E_T E_Z ν_LT ν_LZ ν_TZ G_LT G_LZ G_TZ ρ</code>: 140 GPa along the fibre L, 10 GPa across, carbon–epoxy. Three laminations of the same material: <code>LAM2 id material angle_y angle_z</code>, with angle_z = 0° (fibres along the local y of the plate = the strip) for plies 1 and 3, 90° (fibres along x, across the strip) for ply 2. The view colours the plies by lamination.',
      nodes: 'The plate strip of tutorial 4: <b>51 nodes</b> on the mid-surface (3 across × 17 along). <code>LE 2</code>: a Lagrange thickness — the number after LE is read and ignored; the terms are the 4 nodes of the thickness mesh, <b>12 unknowns per node, 612 in all</b>.',
      conn: 'Eight Q9 elements as in tutorial 4; <code>VERSOR 1 1 0 0</code> makes the local x of the plate the global X, so the local y (the 0° fibre direction) runs along the strip.',
      exp: 'The thickness mesh: <b>4 nodes</b> at z = −0.05, −0.0167, 0.0167, 0.05 and <b>three B2</b> sub-elements, one per ply. The third word of every line is the lamination: <code>B2 1 1</code>, <code>B2 2 2</code>, <code>B2 3 3</code> — ply 2 points to the 90° lamination. A layer-wise model: each ply has its own linear field, continuous at the interfaces.',
      bc: 'Clamp at Y = 0; the 1000 N on the top face of the tip (z = 0.05), split 1/6, 4/6, 1/6 on the three tip nodes.',
      post: 'PARA for the field (colour by ply in the results) and one point at the tip.',
      results: (r) => {
        const uz = T5(r) && T5(r)[2];
        return { rows: [['tip u_z', uz, LAM.a, 'beam theory, ply moduli, bending only', 'reddy'], ['', uz, LAM.a + LAM.shear, '+ shear (G_LZ)', 'reddy'], ['', uz, 3.215e-4, 'README of the example']],
          text: 'The stiff fibres in the outer plies carry the bending: the strip behaves like a beam with E ≈ 140 GPa outside. Compare with tutorial 7, the same plies in the order 90/0/90.' };
      },
    },
    '07_laminate_90_0_90_static': {
      title: 'Laminated strip 90/0/90',
      short: 'The same plies in the opposite order: eight times more flexible.',
      level: 'Intermediate', kind: '101 static', model: '1 × 8 Q9 plate elements, LE thickness 3 × B2',
      learn: ['changing only the angles of LAMINATION.dat', 'the stacking sequence and the bending stiffness', 'stresses ply by ply'],
      problem: `${CANTILEVER.replace('aluminium (<b>E = 70 GPa, ν = 0.3, ρ = 2700 kg/m³</b>)', 'a carbon–epoxy laminate')} As tutorial 6 with the stacking 90/0/90: the fibres along the strip are now in the middle ply.`,
      material: 'The only difference from tutorial 6: <code>LAM2 1 1 0.0 90</code> and <code>LAM2 3 1 0.0 90</code> for the outer plies, <code>LAM2 2 1 0.0 0</code> for the middle one. The thickness mesh still points ply 1 → lamination 1, ply 2 → 2, ply 3 → 3.',
      nodes: 'As tutorial 6: 51 nodes, LE thickness with 4 nodes, 612 unknowns.',
      exp: 'As tutorial 6: three B2 plies, each with its lamination.',
      bc: 'As tutorial 6: clamp at Y = 0 and 1000 N on the top of the tip.',
      results: (r) => {
        const uz = T5(r) && T5(r)[2];
        return { rows: [['tip u_z', uz, LAM.b, 'beam theory, ply moduli, bending only', 'reddy'], ['', uz, 2.670e-3, 'README of the example'], ['ratio to 0/90/0', uz / 3.215e-4, 8.3, 'README']],
          text: 'The stiff fibres are now near the mid-plane, where they contribute little to the bending: the same material in another order is 8.3 times more flexible. Colour by σ_yy: the stress jumps from ply to ply because the plies have different stiffness for the same strain.' };
      },
    },
    '08_mixed_kinematics_te_le': {
      title: 'Two kinematics in one beam (NDK)',
      short: 'Half of the beam with a Taylor TE 1 section, half with a Lagrange section, joined at y = 0.5.',
      level: 'Advanced', kind: '101 static', model: '4 B3 elements: 2 with TE 1 nodes, 2 with LE nodes, two expansion meshes',
      learn: ['KINEMATICS.dat: a kinematic per node', 'two expansion meshes in one model (EXP_*_01, EXP_*_02)', 'joining different kinematics on coincident nodes', 'a check with two springs in parallel'],
      problem: 'A beam <b>L = 1 m</b>, section 0.1 × 0.1 m, E = 70 GPa, clamped at <b>both</b> ends. The half 0 < y < 0.5 has a Taylor TE 1 section, the half 0.5 < y < 1 a Lagrange section (one Q9). A load of 1000 N along z acts at the junction y = 0.5.',
      analysis: 'Static (101), MITC for the beams.',
      nodes: 'With <code>KINEMATICS.dat</code> the last column of NODES.dat is a <b>kinematic id</b>: nodes 1–5 use kinematic 1 (<code>TE1 TE1 TE1</code> for u, v, w: 3 terms each), nodes 6–10 kinematic 2 (<code>LE LE LE</code>: the 9 nodes of the section mesh). Nodes 5 and 6 are <b>at the same point</b> (y = 0.5) with different numbers: one belongs to each half. The other six columns (T, P, B, σ) are NONE: no temperature, no potential, no stress unknowns.',
      conn: 'Elements 1, 2 (B3) use the expansion mesh 01, elements 3, 4 the mesh 02: the last number of every element record. The halves do not share a node number.',
      exp: 'Two expansion meshes, here equal: one Q9 section 0.1 × 0.1 m. For the TE 1 half it is the integration domain; for the LE half its 9 nodes are the unknowns.',
      bc: 'Two clamps (Y = 0 and Y = 1) and the force at (0, 0.5, 0): the axis point of node 5 (TE) and the centre node of the section of node 6 (LE).',
      post: 'One point at the junction.',
      results: (r) => {
        const uz = T5(r) && T5(r)[2];
        const d = 1000 * Math.pow(0.5, 3) / (3 * 70e9 * 1e-4 / 12) + 1000 * 0.5 / (5 / 6 * 70e9 / 2.6 * 0.01);
        return { rows: [['u_z at the junction', uz, d / 2, 'two Timoshenko cantilevers of 0.5 m in parallel', 'timoshenko1921'], ['', uz, 3.568e-5, 'README of the example']],
          text: 'The program joins the unknowns that are the same field at the same point: the Taylor term 1 of node 5 (the displacement of the axis) and the centre node of the Lagrange section of node 6. No multiplier, no constraint equation. The higher Taylor terms (derivatives) have no partner in the Lagrange section: the junction transmits the force, as a hinge. The test suite checks that u = d₁d₂/(d₁+d₂) with the deflections of each half loaded alone (two springs in parallel) to 10⁻⁸.' };
      },
    },
    '09_column_buckling': {
      title: 'Buckling of a column (105)',
      short: 'Linear buckling: the load factors and the buckled shapes of a compressed cantilever.',
      level: 'Intermediate', kind: '105 linear buckling', model: '5 B4 elements, LE section 2 × 2 Q9',
      learn: ['the buckling analysis 105', 'a reference load and the load factors λ', 'the Euler load of a cantilever', 'the buckled shapes'],
      problem: `${COLUMN} A compressive force <b>P_ref = 10⁶ N</b> acts on the free end. Euler: P_cr = π²EI/(4L²) = 1.4393·10⁸ N, i.e. λ = P_cr/P_ref = 143.93.`,
      analysis: 'Record 1 = <b>105</b>: the static solution under the loads of BC.dat, its geometric stiffness K_G, and the eigenproblem (K + λK_G) x = 0. Record 2: <b>4</b> load factors.',
      nodes: '16 nodes on the axis (5 B4 elements), each with <code>LE 1</code>: the section is a Lagrange mesh of 25 nodes — <b>75 unknowns per node, 1200 in all</b>.',
      conn: 'Five B4 elements, versor (0, 0, 1): the section height along Z.',
      exp: 'A 1 × 1 m section, <b>25 nodes and 4 Q9</b> sub-elements (2 × 2), as in tutorial 3 at a larger scale.',
      bc: 'Clamp at Y = 0. The reference load −10⁶ N along Y is spread on the 25 section nodes of the tip with the consistent weights of the Q9 mesh (the 25 F-POINT records sum to −10⁶ N): a uniform compression of the end section.',
      post: 'One point at the tip (not used by 105: the buckled shapes go to DYNAMIC/RESULTS_DYN_PARA.vtk).',
      results: (r) => {
        const e = Math.PI * Math.PI * COL10.EI / (4 * COL10.L * COL10.L) / 1e6;
        return { rows: [['λ₁ = λ₂', r.factors && r.factors[0], e, 'Euler π²EI/(4L²) / P_ref', 'stability'], ['λ₃ = λ₄', r.factors && r.factors[2], 9 * e, 'Euler, second mode (9 λ₁)', 'stability']],
          text: 'Two equal factors: the two bending planes of the square section. The first is the Euler load (+0.06 %); the second pair is below 9 λ₁ because the shear deformation matters for the shorter buckled wave — the 3D section of the model contains it.' };
      },
    },
    '10_step_response': {
      title: 'Step response (104)',
      short: 'Transient dynamics with Newmark: a tip force applied suddenly.',
      level: 'Intermediate', kind: '104 transient', model: '5 B4 elements, LE section 2 × 2 Q9',
      learn: ['the transient analysis 104 and TIME_RESP.dat', 'a step load as an amplitude in time', 'the Newmark average-acceleration scheme', 'the dynamic amplification of a step load'],
      problem: `${COLUMN} A tip shear of <b>10⁶ N</b> along +z is applied suddenly at t = 0 and kept. One-mode theory: u(t) = u_static (1 − cos ω₁t), peak 2 u_static at t = T₁/2.`,
      analysis: 'Record 1 = <b>104</b>. <code>TIME_RESP.dat</code>: the time window 0 … 0.3644 s (three periods of the first mode), <b>600 steps</b>, output every step, no extra outputs; then one time load <code>STEP 0.0 1.0</code>: the amplitude a(t) = 1 for t ≥ 0 multiplies every load of BC.dat. No damping, Newmark β = 1/4, γ = 1/2 (default).',
      nodes: 'As tutorial 9: 16 nodes, LE section, 1200 unknowns.',
      exp: 'As tutorial 9: the 1 × 1 m section, 25 nodes, 4 Q9.',
      bc: 'Clamp at Y = 0; the 10⁶ N along Z on the 25 tip section nodes (consistent weights). The amplitude of TIME_RESP.dat switches it on at t = 0.',
      post: 'One point at the tip: its displacement at every step goes to DYNAMIC/TIME_HISTORY.dat.',
      results: (r) => {
        const h = r.hist && Object.values(r.hist)[0];
        const pk = h ? firstPeak(h) : null;
        return { rows: [['first peak of u_z', pk && pk[3], 2 * COL10.ust, '2 u_static', 'clough'], ['time of the first peak', pk && pk[0], 0.5 / COL10.f1, 'T₁ / 2, f₁ = 8.23 Hz', 'clough']],
          text: 'The tip oscillates between 0 and about twice the static deflection with the period of the first mode. The peak is a few per cent below 2 u_static: the higher modes and the time step (1/200 of a period) share the response. Play the shapes: the beam swings around its static deflected shape.' };
      },
    },
    '11_frequency_response': {
      title: 'Frequency response (106)',
      short: 'Harmonic forcing from 0 to twice the first natural frequency, with damping.',
      level: 'Intermediate', kind: '106 frequency response', model: '5 B4 elements, LE section 2 × 2 Q9',
      learn: ['the frequency response 106 and FREQ_RESP.dat', 'Rayleigh damping', 'amplitude and phase of a harmonic response', 'resonance: the peak u_static / (2ζ)'],
      problem: `${COLUMN} A harmonic tip shear of amplitude <b>10⁶ N</b>, frequency from 0 to 16.47 Hz (twice f₁ = 8.23 Hz), damping ratio ζ = 2 % on the first mode.`,
      analysis: 'Record 1 = <b>106</b>. <code>FREQ_RESP.dat</code>: frequencies 0 … 16.465 Hz in <b>200 steps</b>, output every step, <code>RAYLEIGH α β</code> = 2.069, 0: mass-proportional damping C = αM, α = 2ζω₁ gives ζ = 2 % at the first frequency. At every frequency MUL2 solves (K − ω²M + iωC) X = F.',
      nodes: 'As tutorial 9: 16 nodes, LE section, 1200 unknowns.',
      exp: 'As tutorial 9.',
      bc: 'Clamp and the 10⁶ N along Z at the tip: in 106 they are the amplitudes of the harmonic loads (phase 0).',
      post: 'One point at the tip: real and imaginary parts of its displacements at every frequency go to DYNAMIC/FREQ_HISTORY.dat.',
      results: (r) => {
        const h = r.fresp && Object.values(r.fresp)[0];
        if (!h) return { rows: [], text: '' };
        const amp = (q) => Math.hypot(q[5], q[6]);
        const pk = h.reduce((b, q) => (amp(q) > amp(b) ? q : b), h[0]);
        return { rows: [['|u_z| at 0 Hz', amp(h[0]), COL10.ust, 'static deflection'], ['peak |u_z|', amp(pk), COL10.ust / 0.04, 'one mode: u_static / (2ζ)', 'clough'], ['frequency of the peak', pk[0], COL10.f1, 'f₁ (tutorial: modal analysis)']],
          text: 'At 0 Hz the response is the static one; at f₁ the amplitude grows by 1/(2ζ) = 25 and the phase passes through −90°; above resonance the tip moves in opposition to the force. Move the frequency slider to read amplitude and phase.' };
      },
    },
    '12_large_deflection': {
      title: 'Large deflection: the elastica (108)',
      short: 'Geometric nonlinearity: a cantilever bent by a large tip force, Newton–Raphson in load steps.',
      level: 'Advanced', kind: '108 nonlinear static', model: '5 B4 elements, LE section 2 × 2 Q9',
      learn: ['the nonlinear analysis 108 and NL_INFO.dat', 'load steps and the load factor λ', 'total Lagrangian formulation, Green strain', 'the elastica of Bisshopp and Drucker'],
      problem: `${COLUMN} A dead tip load with PL²/EI = 2 (P = 1.1667·10⁸ N): the tip moves by half the length and comes back towards the clamp. Elastica: u_y/L = −0.16064, u_z/L = 0.49346.`,
      analysis: 'Record 1 = <b>108</b>. <code>NL_INFO.dat</code>: technique 1 (load control, Newton–Raphson), <b>10 load steps</b>, at most 30 iterations per step, tolerance 10⁻⁸ on the residual, output every step. The material is St. Venant–Kirchhoff (the ISO-M law written with the Green strain).',
      nodes: 'As tutorial 9: 16 nodes, LE section, 1200 unknowns.',
      exp: 'As tutorial 9.',
      bc: 'Clamp and the tip force along Z on the 25 section nodes (consistent weights, total 1.1667·10⁸ N). The load is dead: it keeps its direction while the beam rotates. λ = 1 is the full load.',
      post: 'One point at the tip: λ and its displacements at every step go to DYNAMIC/TIME_HISTORY.dat.',
      results: (r) => {
        const u = T5(r);
        return { rows: [['tip u_y / L', u && u[1] / 10, -0.16064, 'elastica', 'bisshopp'], ['tip u_z / L', u && u[2] / 10, 0.49346, 'elastica', 'bisshopp']],
          text: 'The deformed shapes are drawn at true scale. The path λ–u is nonlinear: the beam stiffens as it bends (the load becomes more and more axial). A linear analysis would give u_z = PL³/3EI = 6.67 m, more than half the length.' };
      },
    },
    '13_bend_45_degrees': {
      title: 'Curved beam: the 45° bend (108)',
      short: 'Bathe and Bolourchi\'s benchmark: a curved cantilever loaded out of its plane.',
      level: 'Advanced', kind: '108 nonlinear static', model: '16 CB4 curved beam elements, LE section Q9',
      learn: ['curved beam elements CB4', 'nodes on an arc: the geometry is the polynomial through the nodes', 'a classical nonlinear benchmark', 'a load normal to the plane of the bend'],
      problem: 'A cantilever bend of radius <b>R = 100</b>, opening <b>45°</b>, unit square section, E = 10⁷, ν = 0; a tip load of <b>300</b> normal to the plane of the bend. Reference tip position (Bathe & Bolourchi 1979; Simo & Vu-Quoc 1986): displacement (40.08, −11.87, −6.96) in the frame of the model.',
      analysis: '108 with <code>NL_INFO.dat</code>: load control, <b>20 steps</b>, 40 iterations, tolerance 10⁻⁸.',
      nodes: '<b>49 nodes on the arc</b> (16 CB4 elements × 3 + 1) in the plane X = 0, from (0, 0, 0) to (0, 70.71, 29.29). <code>LE 1</code>: the Q9 section, 27 unknowns per node, 1323 in all.',
      conn: '<code>CB4</code>: the curved beam of 4 nodes — the axis is the cubic through the nodes, the section is normal to the tangent at every point. <code>VERSOR 1 1 0 0</code>: the section height along X (normal to the plane of the bend).',
      exp: 'A unit square section: 9 nodes, one Q9.',
      bc: 'The clamp is the plane through the first node normal to the tangent of the axis there (the D-PLANE coefficients are the components of that tangent). The 300 along X are spread on the 9 nodes of the tip section (1/36, 4/36, 16/36 weights).',
      post: 'One point at the tip; λ and the displacements at every step in TIME_HISTORY.dat.',
      results: (r) => {
        const u = T5(r);
        return { rows: [['tip u_x', u && u[0], 40.08, 'Bathe & Bolourchi; Simo & Vu-Quoc', ['bathe1979', 'simo1986']], ['tip u_y', u && u[1], -11.87, ''], ['tip u_z', u && u[2], -6.96, '']],
          text: 'Within 1.2 % of the published values with 16 curved elements. The bend twists and bends out of its plane at true scale: follow the shapes along the load steps.' };
      },
    },
    '14_thermal_conduction': {
      title: 'Thermo-elastic strip',
      short: 'Temperature as an unknown: conduction and free thermal expansion in one system.',
      level: 'Advanced', kind: '101 thermo-mechanical', model: '5 Q9 plate elements, LE thickness B3, fields u, v, w, T',
      learn: ['field-dependent kinematics: the temperature as a fourth field', 'thermal data of a material (T-EXP, T-CON)', 'prescribed temperatures (T-PLANE)', 'supports that remove only the rigid motions'],
      problem: 'A plate strip <b>1.0 × 0.1 m</b>, thickness 0.1 m. Temperature <b>10 at y = 0</b> and <b>110 at y = 1</b>, conductivity 100, expansion coefficient 10⁻⁵. The strip is free to expand: the supports only remove the rigid motions. Exact: T linear, 65 at y = 0.55; free expansion α ∫T dy = 6.000·10⁻⁴ m at the tip.',
      analysis: 'Static (101): MUL2 solves the displacements and the temperature in one monolithic system (one-way coupling: T acts on the structure through the thermal strain).',
      material: '<code>ISO-M</code> as before, plus <code>T-EXP 1 1.0D-5</code> (thermal expansion, isotropic) and <code>T-CON 1 100</code> (conductivity). The header <code>1 3</code>: one material, three records.',
      nodes: '33 nodes (3 × 11) on the mid-surface, all with kinematic 1. <code>KINEMATICS.dat</code>: <code>KINEMATIC 1 LE LE LE LE NONE …</code> — u, v, w <b>and the temperature T</b> with the Lagrange thickness: 4 fields × 3 thickness nodes = 12 unknowns per node.',
      exp: 'The thickness mesh: 3 nodes (z = −0.05, 0, 0.05), one B3. The temperature uses the same functions as the displacements.',
      bc: 'Three D-PLANE records fix one component each on a symmetry plane (u_y on Y = 0, u_x on X = 0, u_z on Z = 0): only the rigid motions, the strip expands freely. <code>T-PLANE 4 0 1 0 0 10</code> and <code>T-PLANE 5 0 1 0 -1 110</code>: the temperatures of the two ends.',
      post: 'Two points: y = 0.55 (temperature) and the tip (expansion). Columns DT and VOLT of POST_POINT.dat hold the temperature and the potential.',
      results: (r) => {
        const p = r.points || [];
        return { rows: [['T at y = 0.55', p[0] && p[0].T, 65, 'linear conduction', 'carslaw'], ['tip u_y', p[1] && p[1].u[1], 6.0e-4, 'free expansion α ∫ T dy', 'boley']],
          text: 'The temperature is linear (exact). The tip expansion is 0.14 % above the free value: a temperature varying along y would also curve the end section y = 0, which the support keeps plane; the small self-equilibrated stresses near the support stretch the first element. Colour by temperature in the view.' };
      },
    },
    '15_piezo_actuator': {
      title: 'Piezoelectric actuator',
      short: 'Electric potential as an unknown: a PZT-4 plate stretches under 100 V.',
      level: 'Advanced', kind: '101 electro-mechanical', model: '5 Q9 plate elements, LE thickness B3, fields u, v, w, potential',
      learn: ['the electric potential as a field', 'piezoelectric data: MAT-C, Z-EXP, Z-PRM', 'electrodes as prescribed potentials (V-PLANE)', 'the converse piezoelectric effect: d₃₁ and d₃₃'],
      problem: 'A PZT-4 plate <b>0.1 × 0.01 m</b>, thickness <b>2 mm</b>, polarised along z. <b>100 V</b> on the top electrode (z = +1 mm), 0 V on the bottom one; free to deform. Free strain: u_y = d₃₁E₃L at the end, u_z = d₃₃E₃ t/2 on the top face, with E₃ = −V/t.',
      analysis: 'Static (101): displacements and potential in one system (the full electro-mechanical coupling).',
      material: '<code>MAT-C</code>: the 6 × 6 elastic matrix of PZT-4 (36 numbers, then the density). <code>Z-EXP</code>: the 3 × 6 piezoelectric stress constants e (C/m², here e₃₁ = −6.62, e₃₃ = 23.24, e₁₅ = 17.03). <code>Z-PRM</code>: the 3 × 3 dielectric permittivity (F/m).',
      nodes: '33 nodes, kinematic 1: <code>LE LE LE NONE LE NONE …</code> — u, v, w and the <b>potential</b> (field 5) with the Lagrange thickness, no temperature.',
      exp: 'The thickness: 3 nodes at z = −1, 0, +1 mm, one B3.',
      bc: 'Three D-PLANE records remove the rigid motions (as in tutorial 14). <code>V-PLANE 4 0 0 1 1.0E-3 0</code>: the plane Z = −1 mm (bottom electrode) at 0 V; <code>V-PLANE 5 0 0 1 -1.0E-3 100</code>: the plane Z = +1 mm (top electrode) at 100 V. Mind the sign of D: the plane is AX + BY + CZ + D = 0.',
      post: 'Two points at the end: the mid-plane (u_y) and the top face (u_z, and the potential: 100 V).',
      results: (r) => {
        const p = r.points || [];
        return { rows: [['end u_y', p[0] && p[0].u[1], 1.3727e-6, 'd₃₁ E₃ L (d = e C⁻¹ of the data)', 'ieee176'], ['top u_z', p[1] && p[1].u[2], -2.9705e-8, 'd₃₃ E₃ t/2', 'ieee176'], ['top potential', p[1] && p[1].V, 100, 'prescribed']],
          text: 'The field E₃ = −V/t = −5·10⁴ V/m along the polarisation: the plate stretches in its plane (d₃₁ < 0) and gets thinner (d₃₃ > 0). The free-strain values are reproduced to the last digit. Colour by potential: linear through the thickness.' };
      },
    },
    '16_fuselage_wing': {
      title: 'Fuselage section with the wing connection',
      short: 'Five element families in one model — shells, curved beams, plates, solids, beams — joined on kinematic nodes.',
      level: 'Advanced', kind: '101 static, multi-dimensional', model: '528 S9 + 96 CB3 + 302 Q9 + 64 H27 + 24 B3, six expansion meshes, 38 097 DOF',
      learn: ['a multi-dimensional model: every part with its own element family', 'joining parts on kinematic nodes without shared numbers (JOIN COINCIDENT)', 'several expansion meshes and versors in one model', 'exact shell directors (DIRECTORS.dat)'],
      problem: 'The fuselage section of Zappino and Carrera (AIAA Journal 2018, section III.D): a <b>half cylinder</b> of radius 1.5 m and length 3.16 m (skin 10 mm), four <b>frames</b>, a <b>floor</b>, a <b>wing-root fitting</b> and a wing box made of two <b>spars</b> (to x = 7.5 m) and two <b>wing skins</b>. Aluminium, E = 71.7 GPa. Clamped at the symmetry plane x = 0 and at both ends of the fuselage; <b>5000 N</b> and <b>2000 N</b> upwards at the tips of the front and rear spar.',
      analysis: 'Static (101), MITC for beams and plates. The last record <code>JOIN COINCIDENT 1.0D-4</code> makes explicit the default joint by coincidence: the expansion nodes that are the same field at the same point (tolerance 10⁻⁴ of the model size) become one unknown, and the log reports how many were joined.',
      material: 'One aluminium (<code>ISO-M</code>, 71.7 GPa) and one lamination: all the parts share them.',
      nodes: '<b>4561 nodes</b>, all with kinematic 1: <code>LE LE LE</code> — every part has a Lagrange expansion (thickness, section or the point of a solid), so all the unknowns are values of the displacement at points. <code>DIRECTORS.dat</code> gives the exact normals of the 2205 skin nodes (the radial direction of the cylinder).',
      conn: 'Five families: <b>S9</b> curved shells (skin, versor 2, expansion 2), <b>CB3</b> curved beams (frames, versor 2, expansion 5), <b>Q9</b> plates (floor with expansion 3, wing skins with expansion 4), <b>H27</b> solids (fitting, expansion 1), <b>B3</b> beams (spars, versor 3, expansion 6). The parts share <b>no node number</b>.',
      exp: 'Six expansion meshes: <b>01</b> the point of the solids (S1); <b>02</b> the skin thickness (10 mm, B3); <b>03</b> the floor (35 mm); <b>04</b> the wing skins (10 mm); <b>05</b> the frame section 0.08 × 0.04 m (one Q9); <b>06</b> the spar section 0.04 × 0.224 m (two Q9). The joints come from where these points fall: the frame outer face is the inner face of the skin, the floor edge the skin mid-surface, the fitting faces the outer face of the skin and the ends of the spars and wing skins.',
      bc: 'Three clamps (planes X = 0, Y = 0, Y = 3.16) and two forces at the spar tips (x = 7.5 m, y = 1.04 and 2.12 m).',
      post: '<code>VTU 20 GLB … AVG KIN</code>: the binary ParaView files (3D model, structural model with the resultants, kinematic nodes with their multiplicity) and 87 points along the spars and the frames.',
      results: (r) => {
        const p = r.points || [];
        const spar = p.filter((q) => Math.abs(q.x[1] - 1.04) < 1e-3 && Math.abs(q.x[2] - 0.112) < 1e-3).sort((a, b) => a.x[0] - b.x[0]);
        const tip = spar[spar.length - 1], root = spar[0];
        const m = /(\d+) DEGREES OF FREEDOM JOINED/.exec(r.log || '');
        return { rows: [['front spar tip u_z [m]', tip && tip.u[2], 0.0539, 'README (fine mesh)'], ['', tip && tip.u[2], 0.073, 'paper (undeclared thicknesses)', 'zappino2018'],
          ['σ_xx, top fibre of the front spar at the root', root && root.sig_glb[0], -1.19e7, 'README: M z / I of the box'], ['joined DOF', m ? +m[1] : null, 3690, 'coincident expansion nodes on the geometry']],
          charts: fuselageCharts(p),
          text: 'Every joint of the model is active: the number of joined unknowns equals the number of coincident expansion nodes counted on the geometry. The deflection and the stresses are of the order of the published ones; the paper does not give the thicknesses, so the values differ. At the wing root the spars carry most of the shear, the bending is a couple of membrane forces in the wing skins.' };
      },
    },
    '17_sandwich_meyer_piening': {
      title: 'Sandwich with local RMVT (Meyer-Piening)',
      short: 'A soft-core sandwich under a localized load: layer-wise everywhere, mixed RMVT elements around the load.',
      level: 'Advanced', kind: '101 static, mixed RMVT / PVD', model: 'quarter plate, 11 × 15 Q9, LE thickness 3 × B4 (cubic), 28 RMVT elements',
      learn: ['a layer-wise model of a sandwich', 'mixed RMVT elements next to displacement (PVD) elements', 'stress unknowns in KINEMATICS.dat and FIELDS MECH STRESS', 'a pressure on a few elements, symmetry and simple supports'],
      problem: 'The sandwich plate of Meyer-Piening (2004): <b>100 × 200 mm</b>, an aluminium-like bottom face of <b>0.5 mm</b> and top face of <b>0.1 mm</b> (E ≈ 70 GPa), a soft foam core of <b>11.4 mm</b> (E = 3 MPa), simply supported on the four edges; <b>1 MPa on 5 × 20 mm</b> at the centre of the top face. Units mm, MPa. The thin top face is pushed into the core: the deflection changes through the thickness and the top face bends locally. Elasticity solution at the centre: w = −3.78 mm (upper face), −2.14 mm (lower face); σ_xx = −624 / 580 MPa on the upper face.',
      analysis: 'Static (101), MITC for the plates, and a sixth record <code>FIELDS MECH STRESS</code>: the stress fields of the mixed elements are solved together with the displacements.',
      material: 'Two orthotropic materials (MPa): <code>ORT-M 1</code> the faces (E_L = 71000, E_T = 70000, E_Z = 69000, G = 26000), <code>ORT-M 2</code> the foam (E = 3, 3, 2.8, G = 1). Two laminations: 1 = faces, 2 = core.',
      nodes: '<b>713 nodes</b> on the mid-plane of a quarter plate (x 0 … 50, y 0 … 100 mm; the centre of the plate at the origin), graded towards the load. <code>KINEMATICS.dat</code>: kinematic 1 = <code>LE LE LE NONE NONE NONE NONE NONE NONE</code> (displacements, layer-wise), kinematic 2 = <code>LE LE LE NONE NONE NONE LE LE LE</code> — also σ_zz, σ_xz, σ_yz as unknowns, with the same thickness functions. The nodes of the RMVT elements use kinematic 2.',
      conn: '165 Q9 elements. The <b>28 elements around the load end with the word RMVT</b> (yellow): they are mixed elements (Reissner\'s mixed variational theorem), the others are displacement elements (PVD, the default). A PVD element that touches an RMVT node simply does not use its stress unknowns.',
      exp: 'The thickness mesh: 10 nodes and <b>three B4</b> sub-elements — bottom face (lamination 1), core (2), top face (1). One <b>cubic</b> Lagrange element per layer, for the displacements and, in the RMVT elements, for the transverse stresses: a layer-wise model, the displacement continuous at the interfaces; in the RMVT elements the transverse stresses are continuous too.',
      bc: 'Symmetry on x = 0 (u_x = 0) and y = 0 (u_y = 0); simple supports on x = 50 and y = 100 (u_y = u_z = 0, resp. u_x = u_z = 0) for the whole thickness. The pressure with the legacy record <code>F-PRESS id ELE SUB EDGE p</code>: 1 MPa on the top (EDGE 2) of the upper face (SUB 3) of each of the 8 loaded elements.',
      post: 'PARA for the field, five points at the centre: the top and bottom of the upper face, the mid-plane of the core, the top and bottom of the lower face.',
      results: (r) => {
        const p = r.points || [];
        const s = (k, c) => p[k] && p[k].sig_glb[c];
        return { rows: [['w, upper face', p[0] && p[0].u[2], -3.78, 'elasticity (Meyer-Piening)', 'meyer2004'], ['w, lower face', p[4] && p[4].u[2], -2.14, ''],
          ['σ_xx, top of the upper face', s(0, 0), -624, ''], ['σ_xx, bottom of the upper face', s(1, 0), 580, ''], ['σ_xx, bottom of the lower face', s(4, 0), 146, ''],
          ['σ_zz on the loaded face', s(0, 2), -1, 'the applied pressure']],
          text: 'One cubic element per layer reproduces the elasticity solution within 1 %, and the RMVT elements bring σ_zz on the loaded face close to the applied pressure (a displacement model gives about −0.5 MPa there). The page PVD, RMVT and mixed models of the Introduction compares this model with an equivalent single layer, node- and field-dependent kinematics.' };
      },
    },
  };
})(window);
