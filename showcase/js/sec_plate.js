/* MUL2 capability showcase - page 4: expansions through the thickness.

   u_k(x, y, z) = sum_i sum_tau N_i(x, y) F_tau(z) u_k,tau,i  on one Q9
   element.  F_tau: Taylor powers of z, Lagrange functions of a thickness
   mesh of B2/B3/B4 sub-elements (one or more per ply), or hierarchical
   HB2 sub-elements (vertex functions + phi_k bubbles of every layer). */
'use strict';

(function (SC) {
  const h = SC.h, F = SC.fem;
  const HT = 0.4;                              // drawn thickness (plate side 2)

  function thicknessMesh(st) {
    // nodes (z) and layers: [{ z0, z1, ids, lam }]
    const layers = [], nodes = [];
    const nl = st.layers, p = st.family === 'LE' ? +st.leTopo[1] - 1 : 1;
    const per = st.family === 'LE' ? p : 1;
    for (let l = 0; l < nl; l++) {
      const z0 = -HT / 2 + HT * l / nl, z1 = z0 + HT / nl;
      const ids = [];
      for (let a = 0; a <= per; a++) {
        if (l > 0 && a === 0) { ids.push(nodes.length - 1); continue; }
        nodes.push(z0 + (z1 - z0) * a / per); ids.push(nodes.length - 1);
      }
      layers.push({ z0, z1, ids, lam: st.lam ? (l % 2 ? 2 : 1) : 1 });
    }
    return { nodes, layers, p: per };
  }

  function termsOf(st, tm) {
    if (st.family === 'TE') {
      return Array.from({ length: st.teN + 1 }, (_, n) => ({
        label: n === 0 ? '1' : 'z' + (n > 1 ? SC.sup(n) : ''), group: 'Powers of z',
        f: (z) => Math.pow(2 * z / HT, n),
      }));
    }
    const at = (z) => tm.layers.findIndex((L) => z >= L.z0 - 1e-12 && z <= L.z1 + 1e-12);
    const out = [];
    if (st.family === 'LE') {
      tm.nodes.forEach((zn, g) => out.push({
        label: String(g + 1), node: g, group: 'Thickness nodes',
        f: (z) => {
          let v = 0;
          tm.layers.forEach((L) => {
            const k = L.ids.indexOf(g);
            if (k < 0 || z < L.z0 - 1e-12 || z > L.z1 + 1e-12) return;
            v = F.lag(F.grid(tm.p), k, 2 * (z - L.z0) / (L.z1 - L.z0) - 1);
          });
          return v;
        },
      }));
      return out;
    }
    // HLE: vertices (linear hats) then the phi_k of every layer
    tm.nodes.forEach((zn, g) => out.push({
      label: 'v' + (g + 1), node: g, group: 'Vertex modes (values at the layer interfaces)',
      f: (z) => {
        const l = at(z); if (l < 0) return 0;
        const L = tm.layers[l], xi = 2 * (z - L.z0) / (L.z1 - L.z0) - 1;
        if (L.ids[0] === g) return (1 - xi) / 2;
        if (L.ids[1] === g) return (1 + xi) / 2;
        return 0;
      },
    }));
    for (let k = 2; k <= st.hleP; k++) {
      tm.layers.forEach((L, l) => out.push({
        label: `L${l + 1}·φ${SC.sub(k)}`, layer: l, group: 'Layer modes φ_k (zero at the interfaces)',
        f: (z) => (z < L.z0 - 1e-12 || z > L.z1 + 1e-12 ? 0 : F.phi(k, 2 * (z - L.z0) / (L.z1 - L.z0) - 1)),
      }));
    }
    return out;
  }

  SC.sections.push({
    id: 'plate',
    title: 'Expansions on plates',
    sub: 'Taylor, layer-wise Lagrange and hierarchical thickness',
    kicker: 'Plate kinematics',
    lead: 'For a plate (and a shell) the structural functions N_i(x, y) live on the mid-surface and the expansion F_τ(z) through the thickness. Pick a family and a function: the plate shows it, the profile on the right shows all the functions of the thickness and the plies.',
    mount(root) {
      const st = { family: 'TE', teN: 2, leTopo: 'B3', layers: 3, lam: true, hleP: 3, term: 1, comp: 'x', mode: 'expansion', node: 8, amp: 0.5, anim: true };
      let tm, terms;
      const view = new SC.View3D('h3d');
      view.yaw = -0.7; view.pitch = 0.5;
      const legendBox = h('div');
      view.wrap.append(legendBox, h('div.hint', 'Click a node of the Q9 element to use its N_i'));
      const prof = SC.canvas2d('', drawProfile);
      prof.wrap.style.height = '520px';
      const termBox = h('div.chips');
      const famSeg = SC.seg([{ v: 'TE', t: 'Taylor TE' }, { v: 'LE', t: 'Lagrange LE' }, { v: 'HLE', t: 'Hierarchical HB' }], st.family,
        (v) => { st.family = v; st.term = v === 'TE' ? 1 : 0; rebuild(); });
      const teCtl = SC.control('Taylor order N', SC.seg([0, 1, 2, 3, 4, 5, 6].map((n) => ({ v: n, t: String(n) })), st.teN, (v) => { st.teN = v; st.term = Math.min(st.term, v); rebuild(); }));
      const leCtl = SC.control('Sub-element per layer', SC.seg(['B2', 'B3', 'B4'].map((v) => ({ v, t: v })), st.leTopo, (v) => { st.leTopo = v; st.term = 0; rebuild(); }));
      const hleCtl = SC.control('Order p of the HB2 layers', SC.seg([1, 2, 3, 4, 5, 6].map((n) => ({ v: n, t: String(n) })), st.hleP, (v) => { st.hleP = v; st.term = 0; rebuild(); }));
      const info = h('div');
      const controls = h('div.card', h('h3', 'Thickness expansion'),
        SC.control('Family', famSeg),
        SC.control('Layers (plies)', SC.seg([1, 2, 3, 4].map((n) => ({ v: n, t: String(n) })), st.layers, (v) => { st.layers = v; st.term = Math.min(st.term, 0); rebuild(); })),
        SC.checkbox('Cross-ply laminate (0/90/…)', st.lam, (v) => { st.lam = v; rebuild(); }),
        teCtl, leCtl, hleCtl,
        SC.control('Function F_τ(z)', termBox),
        h('h3', { style: { marginTop: '12px' } }, 'Display'),
        SC.control('Component', SC.seg([{ v: 'x', t: 'u_x' }, { v: 'y', t: 'u_y' }, { v: 'z', t: 'u_z' }], st.comp, (v) => { st.comp = v; refresh(); })),
        SC.control('Show', SC.seg([{ v: 'expansion', t: 'F_τ only' }, { v: 'basis', t: 'N_i · F_τ' }], st.mode, (v) => { st.mode = v; refresh(); })),
        SC.control('Amplitude', SC.slider(0, 1, 0.01, st.amp, (v) => { st.amp = v; view.request(); })),
        SC.checkbox('Animate', st.anim, (v) => { st.anim = v; v ? view.startAnimation() : view.stopAnimation(); }));
      const input = SC.inputCard('How it is written in the input', 'One Q9 plate element with this thickness expansion. Highlighted: the lines of the selected function (node or layer).');
      root.append(h('div.grid.stage', h('div.grid', view.wrap, h('div.card', info)), h('div.grid', controls, h('div.card', h('h3', 'Through the thickness'), prof.wrap))), input);

      const q9 = F.quadNodes('Q9');
      const Nxy = (x, y) => (st.mode === 'expansion' ? 1 : F.quad('Q9', x, y)[st.node]);

      function rebuild() {
        teCtl.style.display = st.family === 'TE' ? '' : 'none';
        leCtl.style.display = st.family === 'LE' ? '' : 'none';
        hleCtl.style.display = st.family === 'HLE' ? '' : 'none';
        tm = thicknessMesh(st);
        terms = termsOf(st, tm);
        st.term = Math.max(0, Math.min(st.term, terms.length - 1));
        termBox.innerHTML = '';
        let group = null;
        terms.forEach((t, k) => {
          if (t.group !== group) { group = t.group; termBox.appendChild(h('div.chip-group', group)); }
          const c = h('button.chip', h('span.k', 'τ' + (k + 1)), t.label);
          c.addEventListener('click', () => { st.term = k; refresh(); });
          termBox.appendChild(c);
        });
        view.fit([[-1.2, -1.2, -0.6], [1.2, 1.2, 0.6]], 1.0);
        refresh();
      }
      function fmax() { let m = 0; for (let q = 0; q <= 200; q++) m = Math.max(m, Math.abs(terms[st.term].f(-HT / 2 + HT * q / 200))); return m || 1; }
      let fm = 1;

      function refresh() {
        fm = fmax();
        [...termBox.querySelectorAll('.chip')].forEach((c, k) => c.classList.toggle('on', k === st.term));
        legendBox.innerHTML = '';
        legendBox.appendChild(SC.legendDiverging(st.mode === 'basis' ? 'N_i(x,y) · F_τ(z)' : 'F_τ(z) / max', '-1', '+1'));
        updateInfo(); updateInput(); prof.redraw(); view.request();
      }

      view.build = (v) => {
        if (!tm) return;
        const t = terms[st.term];
        const ph = st.anim ? Math.sin(2 * Math.PI * view.time / 2.4) : 1;
        const A = st.amp * 0.45 * ph;
        const val = (x, y, z) => t.f(z) / fm * Nxy(x, y);
        const D = (x, y, z) => { const a = A * val(x, y, z); return st.comp === 'x' ? [x + a, y, z] : st.comp === 'y' ? [x, y + a, z] : [x, y, z + a]; };
        const NG = 10, NZ = 24;
        // top and bottom faces
        for (const z of [-HT / 2, HT / 2]) {
          for (let i = 0; i < NG; i++) for (let j = 0; j < NG; j++) {
            const x0 = -1 + 2 * i / NG, x1 = x0 + 2 / NG, y0 = -1 + 2 * j / NG, y1 = y0 + 2 / NG;
            v.poly([D(x0, y0, z), D(x1, y0, z), D(x1, y1, z), D(x0, y1, z)], SC.diverging(val((x0 + x1) / 2, (y0 + y1) / 2, z)));
          }
        }
        // the four sides, with the layers
        const sides = [[(s) => [s, -1]], [(s) => [1, s]], [(s) => [-s, 1]], [(s) => [-1, -s]]];
        sides.forEach(([P]) => {
          for (let i = 0; i < NG; i++) for (let q = 0; q < NZ; q++) {
            const s0 = -1 + 2 * i / NG, s1 = s0 + 2 / NG, z0 = -HT / 2 + HT * q / NZ, z1 = z0 + HT / NZ;
            const [xa, ya] = P(s0), [xb, yb] = P(s1);
            v.poly([D(xa, ya, z0), D(xb, yb, z0), D(xb, yb, z1), D(xa, ya, z1)], SC.diverging(val((xa + xb) / 2, (ya + yb) / 2, (z0 + z1) / 2)));
          }
          tm.layers.forEach((L, l) => {
            if (l === 0) return;
            const pts = []; for (let i = 0; i <= NG; i++) { const [x, y] = P(-1 + 2 * i / NG); pts.push(D(x, y, L.z0)); }
            v.polyline(pts, 'rgba(250,204,21,0.85)', { lw: 1.5, bias: -0.03 });
          });
        });
        // the structural nodes of the Q9 element on the mid-surface
        q9.forEach(([x, y], k) => {
          const on = st.mode === 'basis' && k === st.node;
          v.point(D(x, y, HT / 2 + 0.001), on ? 6 : 4, on ? '#facc15' : '#a78bfa', { id: 'n:' + k, stroke: '#0c1222', label: String(k + 1), labelColor: on ? '#facc15' : '#e8ecf4', bias: -0.1 });
        });
      };
      view.onPick = (id) => { st.node = +id.slice(2); st.mode = 'basis'; refresh(); };

      let hits = [];
      function drawProfile(ctx, W, H) {
        if (!tm) return;
        const pad = { l: 46, r: 16, t: 20, b: 30 };
        const Z = (z) => pad.t + (HT / 2 - z) / HT * (H - pad.t - pad.b);
        const X = (f) => pad.l + (f + 1.15) / 2.3 * (W - pad.l - pad.r);
        tm.layers.forEach((L, l) => {
          ctx.fillStyle = L.lam === 2 ? 'rgba(250,204,21,0.08)' : 'rgba(99,140,255,0.06)';
          ctx.fillRect(pad.l, Z(L.z1), W - pad.l - pad.r, Z(L.z0) - Z(L.z1));
          ctx.fillStyle = '#5d6f94'; ctx.font = '11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'right';
          ctx.fillText(st.lam ? (L.lam === 2 ? '90°' : '0°') : 'ply ' + (l + 1), W - pad.r - 4, (Z(L.z0) + Z(L.z1)) / 2 + 4);
        });
        ctx.strokeStyle = 'rgba(139,156,192,0.4)'; ctx.beginPath(); ctx.moveTo(X(0), pad.t); ctx.lineTo(X(0), H - pad.b); ctx.stroke();
        ctx.fillStyle = '#8b9cc0'; ctx.textAlign = 'center'; ctx.fillText('F_τ(z)', (pad.l + W - pad.r) / 2, H - 8);
        ctx.textAlign = 'right'; ctx.fillText('+h/2', pad.l - 6, Z(HT / 2) + 4); ctx.fillText('−h/2', pad.l - 6, Z(-HT / 2) + 4); ctx.fillText('0', pad.l - 6, Z(0) + 4);
        terms.forEach((t, k) => {
          let m = 0; for (let q = 0; q <= 200; q++) m = Math.max(m, Math.abs(t.f(-HT / 2 + HT * q / 200)));
          ctx.strokeStyle = k === st.term ? '#facc15' : 'rgba(139,156,192,0.35)';
          ctx.lineWidth = k === st.term ? 2.6 : 1;
          ctx.beginPath();
          for (let q = 0; q <= 200; q++) {
            const z = -HT / 2 + HT * q / 200, f = t.f(z) / (m || 1);
            q ? ctx.lineTo(X(f), Z(z)) : ctx.moveTo(X(f), Z(z));
          }
          ctx.stroke();
        });
        hits = [];
        if (st.family !== 'TE') {
          tm.nodes.forEach((z, g) => {
            const on = terms[st.term].node === g;
            ctx.fillStyle = on ? '#facc15' : '#22d3ee';
            ctx.beginPath(); ctx.arc(X(0), Z(z), on ? 5 : 3.5, 0, 2 * Math.PI); ctx.fill();
            hits.push({ x: X(0), y: Z(z), k: terms.findIndex((t) => t.node === g) });
          });
        }
      }
      prof.canvas.addEventListener('click', (e) => {
        const r = prof.canvas.getBoundingClientRect();
        const hit = hits.find((q) => Math.hypot(q.x - (e.clientX - r.left), q.y - (e.clientY - r.top)) < 8);
        if (hit && hit.k >= 0) { st.term = hit.k; refresh(); }
      });

      function updateInfo() {
        const T = terms.length, t = terms[st.term];
        const classic = st.family === 'TE'
          ? ['TE 0: membrane (no bending)', 'TE 1: first-order plate, Reissner–Mindlin type (with the Poisson correction)', 'TE 2: adds the transverse normal strain', 'TE 3+: higher-order equivalent single layer'][Math.min(st.teN, 3)]
          : st.family === 'LE' ? 'Layer-wise: one set of unknowns per thickness node, displacement continuous across the plies, transverse stresses from the ply law.'
            : 'Hierarchical: linear in every layer plus bubbles φ_k that vanish at the interfaces; raise p without remeshing (HB2 of order 2, 3 = B3, B4 spaces).';
        info.innerHTML = '';
        info.append(h('h3', 'What you see'),
          h('div.formula', { html: `u<sub>k</sub>(x,y,z) = Σ<sub>i</sub> Σ<sub>τ</sub> N<sub>i</sub>(x,y) F<sub>τ</sub>(z) u<sub>kτi</sub>; &nbsp;shown: u<sub>${st.comp}</sub> = ${st.mode === 'basis' ? `<span class="hl2">N${SC.sub(st.node + 1)}</span> · ` : ''}<span class="hl">${t.label}</span>` }),
          h('div.stats', SC.stat(T, 'terms T'), SC.stat(3 * T, 'DOF per node'), SC.stat(27 * T, 'DOF of the Q9 element')),
          h('p', classic),
          h('div.note', 'The same thickness expansions are used by the shells (S4, S9, S16): the thickness is the extent of the 1D expansion mesh, measured along the nodal director (Level 2, Curved beams and shells).'));
      }

      function updateInput() {
        const tok = st.family === 'TE' ? 'TE ' + st.teN : st.family;
        const nodes = ['9', ''].concat(q9.map(([x, y], k) => `${k + 1}  ${SC.num(x)}  ${SC.num(y)}  0.0  ${tok}`));
        const mesh = [String(tm.nodes.length), ''].concat(tm.nodes.map((z, g) => `${g + 1}  0.0  0.0  ${SC.num(z)}`));
        const topo = st.family === 'TE' ? 'B2' : st.family === 'LE' ? st.leTopo : 'HB2';
        const conn = [String(tm.layers.length), ''].concat(tm.layers.map((L, l) => `${topo} ${l + 1}  ${L.lam}   ${L.ids.map((g) => g + 1).join(' ')}${st.family === 'HLE' ? '   ' + st.hleP : ''}`));
        const t = terms[st.term];
        const meshHl = t.node != null ? [t.node + 3] : [];
        const connHl = t.layer != null ? [t.layer + 3] : t.node != null ? tm.layers.map((L, l) => (L.ids.includes(t.node) ? l + 3 : -1)).filter((x) => x > 0) : [];
        input.set([
          { name: 'NODES.dat', text: nodes.join('\n'), hl: st.mode === 'basis' ? [st.node + 3] : /(TE \d|LE|HLE)$/, note: `<code>${tok}</code>: the thickness expansion of every node.` },
          { name: 'CONNECTIVITY.dat', text: ['1', '', 'Q9 1   1 2 3 4 5 6 7 8 9   1  1'].join('\n'), hl: [3], note: 'Q9 nodes in the MUL2 order (page 2); versor 1, thickness mesh 01.' },
          { name: 'VERSORS.dat', text: '1\n\nVERSOR 1   1 0 0', hl: [3], note: 'For a plate the versor is the local x in the plane (the 0° direction of the plies).' },
          { name: 'EXP_MESH_01.dat', text: mesh.join('\n'), hl: meshHl, note: 'Thickness nodes: x = y = 0, z measured along the normal from the mid-surface (bottom to top).' },
          { name: 'EXP_CONN_01.dat', text: conn.join('\n'), hl: connHl, note: st.family === 'HLE' ? '<code>HB2 id lamination v1 v2 p</code>: one hierarchical line per layer.' : `<code>${topo} id lamination nodes…</code>: one sub-element per ply, bottom to top.${st.family === 'TE' ? ' For Taylor the lines are the integration domain of the plies.' : ''}` },
          { name: 'LAMINATION.dat', text: st.lam ? '2\n\nLAM2  1  1  0.0   0.0\nLAM2  2  1  0.0  90.0' : '1\n\nLAM2  1  1  0.0  0.0', hl: st.lam ? [4] : [], note: 'angle_z = 90 turns the fibres of the ply from local y to local x (Appendix A1, Materials and laminations).' },
        ]);
      }

      rebuild();
      if (st.anim) view.startAnimation();
      return () => view.stopAnimation();
    },
  });
})(window.SC);
