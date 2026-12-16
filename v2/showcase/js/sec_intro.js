/* MUL2 capability showcase - intro: a promotional tour on an airliner.

   A narrow-body aircraft (fuselage, swept wings with winglets, engines,
   tail) is the opening and closing image; its fuselage barrel (skin,
   frames, stringers, floor, a keel fitting) goes through the story of the program scene by scene: the
   structure, its model, the kinematics, NDK, FDK, the joints, piezo
   patches, the sun, the modes, the nonlinear response. The drawings are
   illustrations (not solver results); every scene links to its page. */
'use strict';

(function (SC) {
  const h = SC.h;
  const R = 1.6, LB = 8, NF = 9, NS = 16, ZF = -0.55;
  const COL = { skin: '#9fb3d1', frame: '#f59e42', str: '#34d399', floor: '#638cff', fit: '#a78bfa', piezo: '#c084fc' };
  // the aircraft around the barrel: fuselage from the tail cone (y0 - tail) to the nose (y1 + nose)
  const AC = { y0: -5, y1: 13, tail: 7.5, nose: 4.6, wingLE: 7.4, semi: 14.5, htLE: -8.6, vtLE: -6.4,
    body: '#9fb3d1', wing: '#b4c3dc', engine: '#7f8fae' };
  const unit = (a) => { const n = Math.hypot(...a); return a.map((q) => q / n); };
  const ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
  const P = (th, y, r = R) => [r * Math.cos(th), y, r * Math.sin(th)];
  const nrm = (th) => [Math.cos(th), 0, Math.sin(th)];

  const SCENES = [
    { key: 'idea', tag: 'MUL2', title: 'One structure.', sub: 'An airliner: fuselage, wings, engines, tail — and inside the skin, frames, stringers, floor and fittings.', cam: { yaw: -0.9, pitch: 0.16, zoom: 0.36, target: [0, 2.8, 0.3] }, dur: 7, link: 'cuf' },
    { key: 'model', tag: 'Modelling', title: 'One model, every family.', sub: 'A fuselage barrel: curved shells for the skin, curved beams for the frames, beams for the stringers, a plate floor, a solid fitting.', cam: { yaw: -0.75, pitch: 0.42, zoom: 1.0, target: [0, 4, 0] }, dur: 8, link: 'elements' },
    { key: 'cuf', tag: 'CUF', title: 'The theory is an input.', sub: 'Every node carries an expansion through the thickness or the section: Taylor, Lagrange, hierarchical. Same kernel, any theory.', cam: { yaw: -0.62, pitch: 0.22, zoom: 1.7, target: [1.0, 4, 0.4] }, dur: 7, link: 'cuf' },
    { key: 'ndk', tag: 'NDK', title: 'Rich only where it matters.', sub: 'Node-dependent kinematics: high order around the fitting, low order elsewhere.', cam: { yaw: -0.6, pitch: -0.32, zoom: 1.15, target: [0, 4, -0.6] }, dur: 7, link: 'ndk' },
    { key: 'fdk', tag: 'FDK', title: 'Every field its own expansion.', sub: 'u, v, w, temperature and potential, each with the functions it needs.', cam: { yaw: -1.32, pitch: 0.1, zoom: 2.7, target: [0, 4, 1.7] }, dur: 7, link: 'fdk' },
    { key: 'join', tag: 'Joints', title: 'Joined without multipliers.', sub: 'Shells, beams, plates and solids meet on kinematic nodes: same field, same point, one unknown.', cam: { yaw: -0.85, pitch: 0.35, zoom: 1.25, target: [0, 4, -0.2] }, dur: 7, link: 'multidim' },
    { key: 'piezo', tag: 'Piezo', title: 'Smart skins.', sub: 'Piezoelectric patches with electrodes: actuators, sensors, short and open circuit.', cam: { yaw: -1.35, pitch: 0.2, zoom: 1.8, target: [1.4, 3, 0.4] }, dur: 7, link: 'multifield' },
    { key: 'thermal', tag: 'Thermal', title: 'Under the sun.', sub: 'Solar flux and convection on the exposed skin, conduction, thermal strains — one monolithic system.', cam: { yaw: -0.9, pitch: 0.38, zoom: 1.0, target: [0, 4, 0] }, dur: 7, link: 'multifield' },
    { key: 'modes', tag: 'Dynamics', title: 'It vibrates.', sub: 'Modes, transient response with Newmark, frequency response.', cam: { yaw: -0.25, pitch: 0.15, zoom: 1.15, target: [0, 4, 0] }, dur: 7, link: 'analyses' },
    { key: 'nl', tag: 'Nonlinear', title: 'Beyond the limit.', sub: 'Large displacements, buckling of the panels, arc length through snap-through.', cam: { yaw: -0.95, pitch: 0.75, zoom: 1.5, target: [0, 4, 1] }, dur: 8, link: 'nonlinear' },
    { key: 'end', tag: 'MUL2', title: 'MUL2 — one formulation, every theory.', sub: 'Beams, plates, shells and solids · TE, LE, HLE · NDK and FDK · PVD and RMVT · mechanics, piezo, thermal · static to nonlinear.', cam: { yaw: -2.2, pitch: 0.3, zoom: 0.38, target: [0, 2.8, 0.3] }, dur: 8, link: 'cuf' },
  ];
  const TOTAL = SCENES.reduce((s, q) => s + q.dur, 0);
  // load factor of the inset path: limit point at u = 0.4, minimum at u = 1.0 (a snap-through)
  const NL_PATH = (u) => 1.2 * (u * u * u - 2.1 * u * u + 1.2 * u);

  SC.sections.push({
    id: 'intro',
    title: 'MUL2 in one minute',
    sub: 'A guided animation on an airliner',
    kicker: 'Start here',
    lead: 'One structure, one formulation, every theory. Watch the tour, or jump to a scene with the dots; every scene has a link to its page.',
    mount(root) {
      const st = { t: 0, playing: true, last: -1, lastNow: null };
      SC.intro = { state: st, scenes: SCENES };          // for testing from the console
      const view = new SC.View3D('intro3d');
      const cap = h('div.icap', h('img.icaplogo', { src: 'img/mul2_logo_white.png', alt: 'MUL2' }), h('div.itag'), h('div.ititle'), h('div.isub'), h('a.ilink.btn', { href: '#cuf' }, 'Open the page →'));
      const dots = h('div.idots', SCENES.map((s, i) => {
        const d = h('button.idot', { title: s.tag });
        d.addEventListener('click', () => { st.t = SCENES.slice(0, i).reduce((a, q) => a + q.dur, 0) + 0.01; st.last = -1; });
        return d;
      }));
      const bar = h('div.ibar', h('div.ibar-in'));
      const playBtn = h('button.btn.iplay', '❚❚');
      playBtn.addEventListener('click', () => { st.playing = !st.playing; playBtn.textContent = st.playing ? '❚❚' : '▶'; });
      const inset = SC.canvas2d('', drawInset);
      inset.wrap.classList.add('iinset');
      const badge = h('div.ibadge');
      const corner = h('a.icornerlogo', { href: '#cuf', title: 'MUL2' }, h('img', { src: 'img/mul2_logo_white.png', alt: 'MUL2' }));
      view.wrap.append(cap, corner, inset.wrap, badge, h('div.icontrols', playBtn, dots), bar);
      root.append(view.wrap,
        h('div.cards', { style: { marginTop: '16px' } }, [
          ['1', 'CUF', 'The formulation and the fundamental nucleus', 'cuf'],
          ['3–4', 'Expansions', 'Beams and plates: TE, LE, HLE', 'beam'],
          ['5–6', 'FDK & NDK', 'Kinematics per field and per node', 'fdk'],
          ['7', 'Joints', 'Multi-dimensional models', 'multidim'],
          ['8', 'RMVT', 'Mixed and displacement elements', 'rmvt'],
          ['9–11', 'Physics & analyses', 'Multi-field, 101–108, arc length', 'multifield'],
        ].map(([n, t, s, id]) => h('a.card.pick', { href: '#' + id, style: { textDecoration: 'none', color: 'inherit' } }, h('div.code', n), h('h2', t), h('p.muted', s)))));
      view.fit([[-R, -1.5, -R], [R, LB + 2, R]], 0.95);
      // zoom that frames the whole aircraft in the current canvas (the canvas may resize)
      const baseZoom = () => { const r = view.canvas.getBoundingClientRect(); return 0.5 * Math.min(r.width || 600, r.height || 400) / (view.radius * 0.95); };

      function sceneAt(t) {
        let a = 0;
        for (let i = 0; i < SCENES.length; i++) { if (t < a + SCENES[i].dur) return { i, local: (t - a) / SCENES[i].dur, start: a }; a += SCENES[i].dur; }
        return { i: SCENES.length - 1, local: 1, start: TOTAL - SCENES[SCENES.length - 1].dur };
      }

      view.build = (v) => {
        const now = performance.now() / 1000;
        if (st.lastNow != null && st.playing) st.t = (st.t + Math.min(0.1, now - st.lastNow)) % TOTAL;
        st.lastNow = now;
        const { i, local } = sceneAt(st.t);
        const S = SCENES[i];
        if (i !== st.last) setCaption(i);
        bar.firstChild.style.width = (100 * st.t / TOTAL) + '%';
        // camera: glide to the scene camera with a slow drift
        if (st.playing) {
          const c = S.cam, k = 0.035;
          view.yaw += (c.yaw + 0.12 * Math.sin(st.t * 0.25) - view.yaw) * k;
          view.pitch += (c.pitch - view.pitch) * k;
          view.zoom += (baseZoom() * c.zoom - view.zoom) * k;
          view.target = view.target.map((q, j) => q + (c.target[j] - q) * k);
          const r = view.canvas.getBoundingClientRect(), pt = [0.14 * r.width, -0.07 * r.height];   // leave room for the caption
          view.pan = [view.pan[0] + (pt[0] - view.pan[0]) * k, view.pan[1] + (pt[1] - view.pan[1]) * k];
        }
        drawScene(v, S.key, local, st.t);
        inset.redraw();
      };

      function setCaption(i) {
        st.last = i;
        const S = SCENES[i];
        cap.classList.remove('show');
        void cap.offsetWidth;
        cap.querySelector('.itag').textContent = `${String(i + 1).padStart(2, '0')} · ${S.tag}`;
        cap.querySelector('.ititle').textContent = S.title;
        cap.querySelector('.isub').textContent = S.sub;
        cap.querySelector('.ilink').setAttribute('href', '#' + S.link);
        const big = S.key === 'idea' || S.key === 'end';
        cap.classList.toggle('withlogo', big);
        corner.style.display = big ? 'none' : '';
        cap.classList.add('show');
        [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
        inset.wrap.style.display = ['nl', 'ndk'].includes(S.key) ? 'block' : 'none';
      }

      /* ------------------------------------------------------------ the scene */
      function drawScene(v, key, t, T) {
        const show = (k) => SCENES.findIndex((s) => s.key === key) >= SCENES.findIndex((s) => s.key === k);
        const modelled = key !== 'idea';
        const fade = ease(t * 3);
        // displacement field of the scene (radial dr and a global bending dz)
        let disp = () => [0, 0, 0];
        let skinColor = null;
        badge.textContent = '';
        if (key === 'piezo') {
          const a = 0.16 * Math.sin(T * 5) * ease(t * 2);
          disp = (th, y) => { const g = Math.exp(-(((th - 0.25) / 0.28) ** 2) - (((y - 3) / 0.75) ** 2)); return nrm(th).map((q) => q * a * g); };
          badge.textContent = `V = ${(200 * Math.sin(T * 5)).toFixed(0)} V`;
        } else if (key === 'thermal') {
          const s = [0.55, -0.2, 0.8]; const sn = Math.hypot(...s);
          skinColor = (th) => { const c = Math.max(0, (Math.cos(th) * s[0] + Math.sin(th) * s[2]) / sn); return SC.sequential(0.15 + 0.85 * c * ease(t * 2)); };
          const b = 0.22 * ease(t * 1.5);
          disp = (th, y) => [0.05 * b * Math.cos(th), 0, b * Math.sin(Math.PI * y / LB) + 0.05 * b * Math.sin(th)];
          badge.textContent = 'q = α G max(0, n·s)';
        } else if (key === 'modes') {
          const a = 0.32 * Math.sin(T * 4.2) * ease(t * 2);
          disp = (th, y) => nrm(th).map((q) => q * a * Math.cos(2 * th) * Math.sin(Math.PI * y / LB));
          badge.textContent = 'mode 3 · ovalisation (n = 2)';
        } else if (key === 'nl') {
          const u = 1.5 * ease(t * 1.4);
          const amp = 0.26 * Math.min(1, Math.max(0, (u - 0.4) / 0.6));   // the panels buckle past the limit point
          const wNL = (th, y) => {
            const a = th - Math.PI / 2;
            if (Math.abs(a) > 0.75 || y < 2 || y > 6) return 0;
            return -amp * Math.sin(Math.PI * (a + 0.75) / 1.5 * 3) * Math.sin(Math.PI * (y - 2) / 4 * 4);
          };
          disp = (th, y) => nrm(th).map((q) => q * wNL(th, y));
          skinColor = (th, y) => (wNL(th, y) === 0 && amp >= 0 ? SC.hex(COL.skin) : SC.diverging(wNL(th, y) / 0.26));
          badge.textContent = `λ = ${NL_PATH(u).toFixed(2)}`;
        }
        const D = (th, y, r = R) => { const p = P(th, y, r), d = disp(th, y); return [p[0] + d[0], p[1] + d[1], p[2] + d[2]]; };

        /* skin */
        const skinAlpha = key === 'idea' ? 0.95 : key === 'end' ? 0.55 : (key === 'thermal' || key === 'modes' || key === 'nl' || key === 'piezo') ? 0.82 : 0.3;
        const NT = 48, NY = 24;
        for (let a = 0; a < NT; a++) for (let b = 0; b < NY; b++) {
          const t0 = 2 * Math.PI * a / NT, t1 = 2 * Math.PI * (a + 1) / NT, y0 = LB * b / NY, y1 = LB * (b + 1) / NY;
          let col = skinColor ? skinColor((t0 + t1) / 2, (y0 + y1) / 2) : SC.hex(COL.skin);
          if (key === 'piezo' && Math.abs((t0 + t1) / 2 - 0.25) < 0.3 && (y0 + y1) / 2 > 2.4 && (y0 + y1) / 2 < 3.6) col = SC.hex(COL.piezo);
          v.poly([D(t0, y0), D(t1, y0), D(t1, y1), D(t0, y1)], col, { alpha: skinAlpha });
        }
        // the rest of the aircraft: whole in the first and last scenes, a ghost in the others
        const full = key === 'idea' ? 0.95 : key === 'end' ? 0.9 * ease(t * 2) : key === 'model' ? 0.06 + 0.89 * (1 - ease(t * 2.2)) : 0.07;
        drawAircraft(v, full, key === 'idea' || key === 'end');
        if (!modelled) return;

        /* element mesh of the skin */
        {
          const wa = (key === 'model' ? fade : 0.55) * 0.9;
          for (let k = 0; k < NS; k++) {
            const th = 2 * Math.PI * k / NS, pts = [];
            for (let q = 0; q <= 16; q++) pts.push(D(th, LB * q / 16));
            v.polyline(pts, `rgba(159,179,209,${wa})`, { lw: 0.8 });
          }
        }
        /* frames: curved beams */
        for (let f = 0; f < NF; f++) {
          const y = LB * f / (NF - 1), pts = [];
          for (let q = 0; q <= 64; q++) pts.push(D(2 * Math.PI * q / 64, y, R - 0.04));
          v.polyline(pts, COL.frame, { lw: key === 'model' ? 1 + 2 * fade : 2.2, alpha: key === 'model' ? fade : 1 });
        }
        /* stringers: beams */
        for (let k = 0; k < NS; k++) {
          const th = 2 * Math.PI * (k + 0.5) / NS, pts = [];
          for (let q = 0; q <= 16; q++) pts.push(D(th, LB * q / 16, R - 0.06));
          v.polyline(pts, COL.str, { lw: 1.6, alpha: key === 'model' ? ease(t * 3 - 0.6) : 0.9 });
        }
        /* floor: plate, and the keel fitting: solid */
        const fx = Math.sqrt(R * R - ZF * ZF);
        const fa = key === 'model' ? ease(t * 3 - 1.2) : 1;
        for (let a = 0; a < 6; a++) for (let b = 0; b < 8; b++) {
          const x0 = -fx + 2 * fx * a / 6, x1 = -fx + 2 * fx * (a + 1) / 6, y0 = LB * b / 8, y1 = LB * (b + 1) / 8;
          v.poly([[x0, y0, ZF], [x1, y0, ZF], [x1, y1, ZF], [x0, y1, ZF]], COL.floor, { alpha: 0.35 * fa, stroke: `rgba(99,140,255,${0.7 * fa})`, lw: 0.8 });
        }
        const box = (X, Y, Z, col, al) => {
          const C = [[X[0], Y[0], Z[0]], [X[1], Y[0], Z[0]], [X[1], Y[1], Z[0]], [X[0], Y[1], Z[0]], [X[0], Y[0], Z[1]], [X[1], Y[0], Z[1]], [X[1], Y[1], Z[1]], [X[0], Y[1], Z[1]]];
          [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4]].forEach((ff) => v.poly(ff.map((q) => C[q]), col, { alpha: al }));
        };
        box([-0.45, 0.45], [3.4, 4.6], [-1.5, ZF - 0.02], COL.fit, 0.75 * (key === 'model' ? ease(t * 3 - 1.6) : 1));

        if (key === 'model') {
          const lab = [[P(0.9, 7.6, R + 0.25), 'S9 shells', COL.skin], [P(2.4, 8, R + 0.3), 'CB4 frames', COL.frame], [P(1.2, 0.4, R + 0.3), 'B4 stringers', COL.str], [[fx * 0.6, 6.5, ZF + 0.1], 'Q9 floor', COL.floor], [[0.6, 4, -1.4], 'H27 fitting', COL.fit]];
          lab.forEach(([p, s, c], k) => { if (t > 0.15 + 0.13 * k) v.text(p, s, c, { font: '600 14px Inter, Segoe UI, sans-serif' }); });
        }

        /* CUF: thickness fibres of the skin and section points of the stringers */
        if (key === 'cuf') {
          for (let k = -2; k <= 3; k++) for (let q = 2; q <= 6; q++) {
            const th = 2 * Math.PI * k / NS + 0.0, y = q;
            const p = P(th, y), n = nrm(th), L = 0.28 * ease(t * 2.5 - 0.3);
            v.line(p.map((c, i) => c - L * n[i]), p.map((c, i) => c + L * n[i]), '#facc15', { lw: 2, bias: -0.04 });
            for (let d = -1; d <= 1; d++) v.point(p.map((c, i) => c + d * L * n[i]), 2.6, '#facc15', { bias: -0.05 });
          }
          if (t > 0.45) {
            for (let k = -1; k <= 2; k++) {
              const th = 2 * Math.PI * (k + 0.5) / NS;
              const c = P(th, 5.5, R - 0.06), n = nrm(th), tg = [-Math.sin(th), 0, Math.cos(th)];
              for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) v.point(c.map((q, i) => q + 0.07 * a * tg[i] - 0.07 * b * n[i]), 2.2, '#22d3ee', { bias: -0.06 });
            }
            v.text(P(0.2, 6.4, R + 0.5), 'LE section (Q9)', '#22d3ee', { font: '600 13px Inter, Segoe UI, sans-serif' });
          }
          v.text(P(-0.2, 2.6, R + 0.55), 'TE / LE thickness', '#facc15', { font: '600 13px Inter, Segoe UI, sans-serif' });
        }

        /* NDK: order of the skin nodes grows towards the fitting */
        if (key === 'ndk') {
          const grow = ease(t * 1.5);
          for (let k = 0; k < 2 * NS; k++) for (let q = 0; q <= 16; q++) {
            const th = Math.PI * k / NS, y = LB * q / 16;
            const d = Math.hypot(Math.sin(th) + 1, (y - 4) / 2.2);   // distance from the bottom centre
            const ord = Math.max(1, Math.min(6, Math.round(1 + 5 * grow * Math.max(0, 1 - d / 1.4))));
            const c = SC.sequential((ord - 1) / 5);
            v.point(P(th, y, R + 0.01), 1.6 + 0.7 * ord, SC.rgb(c), { bias: -0.03 });
          }
        }

        /* FDK: five fibres per node, one per field, with their terms */
        if (key === 'fdk') {
          const fields = [['u', 4, '#638cff'], ['v', 4, '#7aa2ff'], ['w', 3, '#22d3ee'], ['T', 3, '#f59e42'], ['φ', 2, '#c084fc']];
          [[Math.PI / 2, 3.3], [Math.PI / 2, 4.7]].forEach(([th, y], nIdx) => {
            const p = P(th, y), n = nrm(th), tg = [0, 1, 0];
            fields.forEach(([name, terms, col], f) => {
              if (t < 0.12 * f) return;
              const o = p.map((c, i) => c + (f - 2) * 0.16 * tg[i]), L = 0.42;
              v.line(o.map((c, i) => c - L * n[i]), o.map((c, i) => c + L * n[i]), col, { lw: 2.2, bias: -0.05 });
              for (let s = 0; s < terms; s++) { const z = -1 + 2 * s / (terms - 1); v.point(o.map((c, i) => c + z * L * n[i]), 2.6, col, { bias: -0.06 }); }
              if (nIdx === 0) v.text(o.map((c, i) => c + (L + 0.12) * n[i]), name, col, { font: '700 14px Inter, Segoe UI, sans-serif' });
            });
          });
        }

        /* joints: pulses at shared and coincident nodes */
        if (key === 'join') {
          const pulse = 4 + 3 * (0.5 + 0.5 * Math.sin(T * 6));
          for (let k = 0; k < 2 * NS; k++) v.point(P(Math.PI * k / NS, 4, R - 0.02), pulse * 0.45, COL.frame, { ring: 'rgba(250,204,21,0.8)', bias: -0.05 });
          for (let k = 0; k < NS; k++) v.point(P(2 * Math.PI * (k + 0.5) / NS, 4, R - 0.05), 3, COL.str, { ring: '#facc15', bias: -0.06 });
          [[-0.45, 3.4], [0.45, 3.4], [-0.45, 4.6], [0.45, 4.6], [0, 4]].forEach(([x, y]) => v.point([x, y, ZF], 3.5, COL.fit, { ring: '#facc15', bias: -0.06 }));
          v.text(P(-0.5, 4, R + 0.5), 'shell = curved beam: shared nodes', '#facc15', { font: '600 13px Inter, Segoe UI, sans-serif' });
          v.text([0.9, 4, ZF - 0.35], 'plate ↔ solid: coincident points', '#facc15', { font: '600 13px Inter, Segoe UI, sans-serif' });
        }

        /* sun rays */
        if (key === 'thermal') {
          const s = [0.55, -0.2, 0.8], sn = Math.hypot(...s), d = s.map((q) => q / sn);
          for (let a = -2; a <= 2; a++) for (let b = 0; b < 4; b++) {
            const tgt = [a * 0.45, 1 + b * 2, 1.0];
            const from = tgt.map((q, i) => q + 2.4 * d[i]);
            v.arrow(from, tgt.map((q, i) => q + 0.9 * d[i]), 'rgba(250,204,21,0.85)', { lw: 1.6 });
          }
        }
      }

      /* ------------------------------------------------------------ the aircraft
         A narrow-body airliner around the modelled barrel (y in [0, LB]):
         fuselage stations, swept wings with a NACA 4-digit thickness,
         winglets, two engines on pylons, the horizontal and vertical tail. */
      function fusSection(y) {
        if (y >= AC.y1) { const s = Math.min(1, (y - AC.y1) / AC.nose); return { r: R * Math.sqrt(Math.max(0, 1 - Math.pow(s, 2.2))), zc: -0.42 * R * s * s }; }
        if (y <= AC.y0) { const s = Math.min(1, (AC.y0 - y) / AC.tail); return { r: R * (1 - 0.84 * Math.pow(s, 1.1)), zc: 0.58 * R * Math.pow(s, 1.5) }; }
        return { r: R, zc: 0 };
      }
      function fusPt(th, y, dr = 0) { const q = fusSection(y); return [(q.r + dr) * Math.cos(th), y, q.zc + (q.r + dr) * Math.sin(th)]; }
      // lifting surface: root leading edge, span direction (unit), half span, root chord, taper, LE sweep, t/c, thickness direction
      function surface(v, o, col, al) {
        const NC = 9, NSP = 7, xi = Array.from({ length: NC + 1 }, (_, k) => 0.5 - 0.5 * Math.cos(Math.PI * k / NC));
        const yt = (x) => 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1015 * x ** 4);
        const at = (eta, x, side) => {
          const c = o.cr * (1 - (1 - o.taper) * eta), s = eta * o.b;
          const le = [o.root[0] + o.span[0] * s, o.root[1] + o.span[1] * s - Math.tan(o.sweep) * s, o.root[2] + o.span[2] * s];
          const th = side * o.tc * c * yt(x) + (o.camber || 0) * c * Math.sin(Math.PI * x);
          return [le[0] + o.thick[0] * th, le[1] - x * c, le[2] + o.thick[2] * th];
        };
        for (const side of [1, -1]) for (let i = 0; i < NSP; i++) for (let k = 0; k < NC; k++) {
          const e0 = i / NSP, e1 = (i + 1) / NSP;
          v.poly([at(e0, xi[k], side), at(e0, xi[k + 1], side), at(e1, xi[k + 1], side), at(e1, xi[k], side)], col, { alpha: al });
        }
        v.poly([...xi.map((x) => at(1, x, 1)), ...xi.slice().reverse().map((x) => at(1, x, -1))], col, { alpha: al });
        return at;
      }
      function drawAircraft(v, al, details) {
        if (al < 0.02) return;
        const body = AC.body, wingC = AC.wing;
        // fuselage outside the modelled barrel
        const st0 = [], st1 = [];
        for (let k = 0; k <= 14; k++) st0.push(AC.y0 - AC.tail + (AC.tail) * k / 14);
        for (let k = 1; k <= 3; k++) st0.push(AC.y0 + (0 - AC.y0) * k / 3);
        for (let k = 0; k <= 3; k++) st1.push(LB + (AC.y1 - LB) * k / 3);
        for (let k = 1; k <= 14; k++) st1.push(AC.y1 + AC.nose * k / 14);
        const NT = 40;
        [st0, st1].forEach((ys) => {
          for (let b = 0; b + 1 < ys.length; b++) for (let a = 0; a < NT; a++) {
            const t0 = 2 * Math.PI * a / NT, t1 = 2 * Math.PI * (a + 1) / NT;
            v.poly([fusPt(t0, ys[b]), fusPt(t1, ys[b]), fusPt(t1, ys[b + 1]), fusPt(t0, ys[b + 1])], body, { alpha: al });
          }
        });
        // tail cap
        const yT = AC.y0 - AC.tail;
        v.poly(Array.from({ length: NT }, (_, a) => fusPt(2 * Math.PI * a / NT, yT)), body, { alpha: al });
        // wings (low, swept, dihedral) with winglets
        for (const sx of [-1, 1]) {
          const dih = 5 * Math.PI / 180;
          const w = { root: [sx * 1.25, AC.wingLE, -0.85], span: [sx * Math.cos(dih), 0, Math.sin(dih)], b: AC.semi, cr: 5.0, taper: 0.24, sweep: 27 * Math.PI / 180, tc: 0.12, camber: 0.02, thick: [0, 0, 1] };
          const at = surface(v, w, wingC, al);
          // winglet: from the tip, up and slightly out
          const tipLE = at(1, 0, 0);
          surface(v, { root: tipLE, span: unit([sx * 0.25, 0, 1]), b: 1.5, cr: 1.2, taper: 0.4, sweep: 38 * Math.PI / 180, tc: 0.09, thick: [1, 0, 0] }, wingC, al);
          // engine on a pylon
          const xe = sx * 5.4, eta = (Math.abs(xe) - 1.25) / AC.semi;
          const le = at(eta, 0, 0), zc = le[2] - 1.0, yc = le[1] + 0.6, L2 = 1.9;
          const rr = (s) => 0.74 * (1 - 0.12 * s * s) - (s < -0.6 ? 0.25 * (-0.6 - s) : 0);
          const NE = 18, NL = 6;
          for (let i = 0; i < NL; i++) for (let a = 0; a < NE; a++) {
            const s0 = 1 - 2 * i / NL, s1 = 1 - 2 * (i + 1) / NL, t0 = 2 * Math.PI * a / NE, t1 = 2 * Math.PI * (a + 1) / NE;
            const E = (s, th) => [xe + rr(s) * Math.cos(th), yc + L2 * s, zc + rr(s) * Math.sin(th)];
            v.poly([E(s0, t0), E(s0, t1), E(s1, t1), E(s1, t0)], AC.engine, { alpha: al });
          }
          v.poly(Array.from({ length: NE }, (_, a) => [xe + 0.62 * Math.cos(2 * Math.PI * a / NE), yc + L2 + 0.01, zc + 0.62 * Math.sin(2 * Math.PI * a / NE)]), '#1b2640', { alpha: al, shade: false });
          v.poly([[xe, yc + 1.2, zc + 0.7], [xe, yc - 0.9, zc + 0.7], [xe, le[1] - 2.2, le[2] - 0.05], [xe, le[1] + 0.2, le[2] - 0.05]], AC.engine, { alpha: al });
        }
        // horizontal tail
        for (const sx of [-1, 1]) {
          const dih = 7 * Math.PI / 180;
          surface(v, { root: [sx * 0.75, AC.htLE, 0.45], span: [sx * Math.cos(dih), 0, Math.sin(dih)], b: 5.6, cr: 3.0, taper: 0.35, sweep: 33 * Math.PI / 180, tc: 0.1, thick: [0, 0, 1] }, wingC, al);
        }
        // vertical fin
        surface(v, { root: [0, AC.vtLE, 1.05], span: [0, 0, 1], b: 5.0, cr: 4.4, taper: 0.33, sweep: 38 * Math.PI / 180, tc: 0.11, thick: [1, 0, 0] }, wingC, al);
        if (!details) return;
        // windows, doors, cheatline, cockpit
        const win = (th, y, w, hh, col) => v.poly([fusPt(th - w, y, 0.015), fusPt(th + w, y, 0.015), fusPt(th + w, y + hh, 0.015), fusPt(th - w, y + hh, 0.015)], col, { alpha: al, shade: false });
        for (let y = -4.6; y < AC.y1 - 0.2; y += 0.55) for (const th of [0.3, Math.PI - 0.3]) win(th, y, 0.055, 0.22, '#1b2640');
        for (const th of [0.05, Math.PI - 0.05]) for (const y of [-4.2, 12.0]) win(th, y, 0.16, 0.55, 'rgba(27,38,64,0.55)');
        for (const th of [0.12, Math.PI - 0.12]) for (let y = -5; y < AC.y1; y += 0.9) win(th, y, 0.035, 0.9, '#638cff');
        for (const th of [0.55, 0.85, Math.PI - 0.55, Math.PI - 0.85]) {
          const y = AC.y1 + 0.55 * AC.nose;
          v.poly([fusPt(th - 0.13, y, 0.01), fusPt(th + 0.13, y, 0.01), fusPt(th + 0.11, y + 0.45, 0.01), fusPt(th - 0.11, y + 0.45, 0.01)], '#1b2640', { alpha: al, shade: false });
        }
      }

      /* small inset: the arc-length path (nonlinear) or the DOF count (NDK) */
      function drawInset(ctx, W, Hh) {
        const S = SCENES[sceneAt(st.t).i], t = sceneAt(st.t).local;
        ctx.fillStyle = 'rgba(6,10,20,0.85)'; ctx.fillRect(0, 0, W, Hh);
        ctx.font = '600 11px Inter, Segoe UI, sans-serif'; ctx.fillStyle = '#8b9cc0'; ctx.textAlign = 'left';
        if (S.key === 'nl') {
          ctx.fillText('arc length: λ – u', 10, 16);
          const X = (u) => 14 + u / 1.5 * (W - 28), Y = (l) => Hh - 16 - (l + 0.05) / 0.7 * (Hh - 40);
          const f = NL_PATH;
          ctx.fillStyle = '#f87171'; ctx.fillText('limit point', X(0.4) - 20, Y(f(0.4)) - 8);
          ctx.strokeStyle = 'rgba(232,236,244,0.5)'; ctx.lineWidth = 2; ctx.beginPath();
          for (let q = 0; q <= 100; q++) { const u = 1.5 * q / 100; q ? ctx.lineTo(X(u), Y(f(u))) : ctx.moveTo(X(u), Y(f(u))); }
          ctx.stroke();
          const lam = ease(t * 1.4), u = 1.5 * lam;
          ctx.fillStyle = '#34d399';
          for (let q = 0; q <= 12; q++) { const uu = 1.5 * q / 12; if (uu <= u) { ctx.beginPath(); ctx.arc(X(uu), Y(f(uu)), 3, 0, 2 * Math.PI); ctx.fill(); } }
          ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(X(u), Y(f(u)), 6, 0, 2 * Math.PI); ctx.stroke();
        } else if (S.key === 'ndk') {
          const grow = ease(t * 1.5);
          let dof = 0, uni = 0;
          for (let k = 0; k < 2 * NS; k++) for (let q = 0; q <= 16; q++) {
            const th = Math.PI * k / NS, y = LB * q / 16;
            const d = Math.hypot(Math.sin(th) + 1, (y - 4) / 2.2);
            const ord = Math.max(1, Math.min(6, Math.round(1 + 5 * grow * Math.max(0, 1 - d / 1.4))));
            dof += 3 * (ord + 1); uni += 3 * 7;
          }
          ctx.fillText('DOF of the skin nodes (sketch)', 10, 16);
          ctx.font = '700 22px JetBrains Mono, Consolas, monospace'; ctx.fillStyle = '#facc15';
          ctx.fillText(dof.toLocaleString('en-US'), 10, 46);
          ctx.font = '12px Inter, Segoe UI, sans-serif'; ctx.fillStyle = '#c9d4ee';
          ctx.fillText(`uniform TE 6: ${uni.toLocaleString('en-US')}  (-${Math.round(100 * (1 - dof / uni))} %)`, 10, 66);
          for (let o = 1; o <= 6; o++) { ctx.fillStyle = SC.rgb(SC.sequential((o - 1) / 5)); ctx.fillRect(10 + (o - 1) * 28, Hh - 22, 24, 10); ctx.fillStyle = '#8b9cc0'; ctx.fillText('TE' + o, 10 + (o - 1) * 28, Hh - 26); }
        }
      }

      SC.intro.jump = (i, local) => {
        st.t = SCENES.slice(0, i).reduce((a, q) => a + q.dur, 0) + local * SCENES[i].dur;
        const c = SCENES[i].cam;
        const r = view.canvas.getBoundingClientRect();
        view.yaw = c.yaw; view.pitch = c.pitch; view.zoom = baseZoom() * c.zoom; view.target = c.target.slice(); view.pan = [0.14 * r.width, -0.07 * r.height];
        view._userMoved = true;
        view.request();
      };
      view.startAnimation();
      return () => view.stopAnimation();
    },
  });
})(window.SC);
