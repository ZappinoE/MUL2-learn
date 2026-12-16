/* MUL2 capability showcase - a small 3D viewer on a 2D canvas.

   Painter's algorithm (no WebGL, no external library, works from file://).
   World axes: X right, Y along the beam, Z up.  A scene is a list of
   polygons, lines, points and labels rebuilt by a callback whenever the
   state changes (or every frame while an animation is running). */
'use strict';

(function (SC) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => Math.hypot(a[0], a[1], a[2]) || 1;

  class View3D {
    constructor(wrapClass) {
      this.canvas = SC.h('canvas');
      this.wrap = SC.h('div.canvas-wrap' + (wrapClass ? '.' + wrapClass : ''), this.canvas);
      this.ctx = this.canvas.getContext('2d');
      this.yaw = -0.62; this.pitch = 0.42;
      this.zoom = 60; this.pan = [0, 0];
      this.target = [0, 0, 0]; this.radius = 5;
      this.items = [];
      this.build = null;          // (view) -> fills this.items
      this.onPick = null;         // (id, item) on click on a point with an id
      this.onHover = null;
      this.animating = false;
      this.time = 0;
      this._dirty = false;
      this._bind();
      new ResizeObserver(() => this.request()).observe(this.wrap);
    }

    /* ---------------------------------------------------------- scene */
    clear() { this.items = []; }
    poly(pts, color, o = {}) {
      this.items.push({ k: 'p', pts, color, alpha: o.alpha == null ? 1 : o.alpha,
        stroke: o.stroke || null, lw: o.lw || 1, shade: o.shade !== false, bias: o.bias || 0 });
    }
    line(a, b, color, o = {}) {
      this.items.push({ k: 'l', pts: [a, b], color, lw: o.lw || 1.2, dash: o.dash || null,
        alpha: o.alpha == null ? 1 : o.alpha, bias: o.bias == null ? -0.002 : o.bias });
    }
    polyline(pts, color, o = {}) {
      for (let i = 0; i + 1 < pts.length; i++) this.line(pts[i], pts[i + 1], color, o);
    }
    point(p, r, color, o = {}) {
      this.items.push({ k: 'o', pts: [p], r, color, id: o.id == null ? null : o.id,
        stroke: o.stroke || null, ring: o.ring || null, label: o.label || null,
        labelColor: o.labelColor || '#e8ecf4', alpha: o.alpha == null ? 1 : o.alpha,
        bias: o.bias == null ? -0.01 : o.bias, square: !!o.square, cross: !!o.cross });
    }
    text(p, txt, color, o = {}) {
      this.items.push({ k: 't', pts: [p], txt, color: color || '#8b9cc0',
        font: o.font || '12px Inter, Segoe UI, sans-serif', bias: o.bias == null ? -0.02 : o.bias,
        align: o.align || 'center', dx: o.dx || 0, dy: o.dy || 0 });
    }
    arrow(a, b, color, o = {}) {
      this.line(a, b, color, o);
      const d = sub(b, a), L = norm(d);
      const head = o.head || Math.min(0.25 * L, 0.3);
      const u = [d[0] / L, d[1] / L, d[2] / L];
      let p = Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      p = cross(u, p); const pl = norm(p); p = [p[0] / pl, p[1] / pl, p[2] / pl];
      const base = [b[0] - u[0] * head, b[1] - u[1] * head, b[2] - u[2] * head];
      const w = head * 0.45;
      this.poly([b, [base[0] + p[0] * w, base[1] + p[1] * w, base[2] + p[2] * w],
        [base[0] - p[0] * w, base[1] - p[1] * w, base[2] - p[2] * w]], color, { shade: false });
    }

    /* ---------------------------------------------------------- camera */
    fit(points, margin = 1.15) {
      if (!points.length) return;
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      points.forEach((p) => { for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } });
      this.target = [0, 1, 2].map((k) => 0.5 * (lo[k] + hi[k]));
      this.radius = 0.5 * Math.max(1e-6, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]));
      const r = this.canvas.getBoundingClientRect();
      const s = Math.min(r.width || 600, r.height || 400);
      this.zoom = 0.5 * s / (this.radius * margin);
      this.pan = [0, 0];
      this._fitted = { points, margin };
      this.request();
    }
    view(yaw, pitch) { this.yaw = yaw; this.pitch = pitch; this.request(); }

    project(p) {
      const x = p[0] - this.target[0], y = p[1] - this.target[1], z = p[2] - this.target[2];
      const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
      const x1 = cy * x - sy * y, y1 = sy * x + cy * y;
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
      const depth = cp * y1 - sp * z, z2 = sp * y1 + cp * z;
      const D = 6 * this.radius;
      const k = this.zoom * D / (D + depth);
      return [this._cx + this.pan[0] + k * x1, this._cy + this.pan[1] - k * z2, depth];
    }
    viewDir() {   // unit vector from the scene towards the camera
      const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
      return [-sy * cp, -cy * cp, sp];
    }

    /* ---------------------------------------------------------- draw */
    request() {
      if (this._dirty) return;
      this._dirty = true;
      requestAnimationFrame((t) => this._frame(t));
    }
    startAnimation() {
      if (this.animating) return;
      this.animating = true; this._t0 = null; this.request();
    }
    stopAnimation() { this.animating = false; this.time = 0; this.request(); }

    _frame(t) {
      this._dirty = false;
      if (this.animating) {
        if (this._t0 == null) this._t0 = t - this.time * 1000;
        this.time = (t - this._t0) / 1000;
      }
      this.render();
      if (this.animating) this.request();
    }

    render() {
      const cv = this.canvas, r = cv.getBoundingClientRect();
      if (r.width < 2) return;
      const dpr = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(r.width * dpr) || cv.height !== Math.round(r.height * dpr)) {
        cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
        if (this._fitted && !this._userMoved) this.fit(this._fitted.points, this._fitted.margin);
      }
      this._cx = r.width / 2; this._cy = r.height / 2;
      const ctx = this.ctx;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, r.width, r.height);
      this.items = [];
      if (this.build) this.build(this);
      const vd = this.viewDir();
      const list = this.items;
      for (const it of list) {
        it.sp = it.pts.map((p) => this.project(p));
        let d = 0; for (const q of it.sp) d += q[2];
        it.depth = d / it.sp.length + it.bias * this.radius;
      }
      list.sort((a, b) => b.depth - a.depth);
      this._screenPoints = [];
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (const it of list) {
        if (it.k === 'p') this._drawPoly(ctx, it, vd);
        else if (it.k === 'l') {
          ctx.globalAlpha = it.alpha;
          ctx.strokeStyle = it.color; ctx.lineWidth = it.lw;
          ctx.setLineDash(it.dash || []);
          ctx.beginPath(); ctx.moveTo(it.sp[0][0], it.sp[0][1]); ctx.lineTo(it.sp[1][0], it.sp[1][1]); ctx.stroke();
          ctx.setLineDash([]); ctx.globalAlpha = 1;
        } else if (it.k === 'o') this._drawPoint(ctx, it);
        else if (it.k === 't') {
          ctx.font = it.font; ctx.fillStyle = it.color; ctx.textAlign = it.align; ctx.textBaseline = 'middle';
          ctx.fillText(it.txt, it.sp[0][0] + it.dx, it.sp[0][1] + it.dy);
        }
      }
    }

    _drawPoly(ctx, it, vd) {
      let col = it.color;
      if (it.shade && it.pts.length >= 3) {
        const n = cross(sub(it.pts[1], it.pts[0]), sub(it.pts[2], it.pts[0]));
        const c = Math.abs(n[0] * vd[0] + n[1] * vd[1] + n[2] * vd[2]) / norm(n);
        const f = 0.58 + 0.42 * c;
        const rgb = Array.isArray(col) ? col : SC.hex(col);
        col = SC.rgb([rgb[0] * f, rgb[1] * f, rgb[2] * f]);
      } else if (Array.isArray(col)) col = SC.rgb(col);
      ctx.globalAlpha = it.alpha;
      ctx.beginPath();
      it.sp.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
      ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
      if (it.stroke) { ctx.strokeStyle = it.stroke; ctx.lineWidth = it.lw; ctx.stroke(); }
      else if (it.alpha >= 0.99) { ctx.strokeStyle = col; ctx.lineWidth = 0.6; ctx.stroke(); }
      ctx.globalAlpha = 1;
    }

    _drawPoint(ctx, it) {
      const [x, y] = it.sp[0];
      ctx.globalAlpha = it.alpha;
      if (it.ring) {
        ctx.strokeStyle = it.ring; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(x, y, it.r + 4, 0, 2 * Math.PI); ctx.stroke();
      }
      ctx.fillStyle = it.color;
      ctx.beginPath();
      if (it.cross) {
        ctx.strokeStyle = it.color; ctx.lineWidth = 2;
        ctx.moveTo(x - it.r, y - it.r); ctx.lineTo(x + it.r, y + it.r);
        ctx.moveTo(x + it.r, y - it.r); ctx.lineTo(x - it.r, y + it.r); ctx.stroke();
      } else {
        if (it.square) ctx.rect(x - it.r, y - it.r, 2 * it.r, 2 * it.r);
        else ctx.arc(x, y, it.r, 0, 2 * Math.PI);
        ctx.fill();
        if (it.stroke) { ctx.strokeStyle = it.stroke; ctx.lineWidth = 1.2; ctx.stroke(); }
      }
      if (it.label != null) {
        ctx.font = '600 11px Inter, Segoe UI, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = 'rgba(6,10,20,0.75)';
        const w = ctx.measureText(it.label).width;
        ctx.fillRect(x + it.r + 1, y - it.r - 14, w + 6, 14);
        ctx.fillStyle = it.labelColor; ctx.fillText(it.label, x + it.r + 4, y - it.r);
      }
      ctx.globalAlpha = 1;
      if (it.id != null) this._screenPoints.push({ x, y, r: it.r, id: it.id, depth: it.depth });
    }

    pick(mx, my) {
      let best = null;
      for (const p of this._screenPoints || []) {
        const d = Math.hypot(p.x - mx, p.y - my);
        if (d <= p.r + 5 && (!best || p.depth < best.depth - 1e-9 || d < best.d - 3)) best = { ...p, d };
      }
      return best;
    }

    /* ---------------------------------------------------------- input */
    _bind() {
      const cv = this.canvas;
      let drag = null;
      cv.addEventListener('pointerdown', (e) => {
        cv.setPointerCapture(e.pointerId);
        drag = { x: e.clientX, y: e.clientY, moved: false, pan: e.shiftKey || e.button === 1 || e.button === 2 };
      });
      cv.addEventListener('pointermove', (e) => {
        const r = cv.getBoundingClientRect();
        if (!drag) {
          const hit = this.pick(e.clientX - r.left, e.clientY - r.top);
          cv.style.cursor = hit ? 'pointer' : 'grab';
          if (this.onHover) this.onHover(hit ? hit.id : null);
          return;
        }
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
        drag.x = e.clientX; drag.y = e.clientY;
        if (drag.pan) { this.pan[0] += dx; this.pan[1] += dy; }
        else {
          this.yaw -= dx * 0.008;
          this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch + dy * 0.008));
        }
        this._userMoved = true;
        this.request();
      });
      cv.addEventListener('pointerup', (e) => {
        if (drag && !drag.moved && this.onPick) {
          const r = cv.getBoundingClientRect();
          const hit = this.pick(e.clientX - r.left, e.clientY - r.top);
          if (hit) this.onPick(hit.id);
        }
        drag = null;
      });
      cv.addEventListener('contextmenu', (e) => e.preventDefault());
      cv.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.zoom *= Math.exp(-e.deltaY * 0.0012);
        this._userMoved = true;
        this.request();
      }, { passive: false });
      cv.addEventListener('dblclick', () => {
        if (this._fitted) { this._userMoved = false; this.fit(this._fitted.points, this._fitted.margin); }
      });
    }
  }

  SC.View3D = View3D;
})(window.SC);
