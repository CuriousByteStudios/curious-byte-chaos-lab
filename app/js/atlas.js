// Chaos Atlas: precomputed finite-time sensitivity map over (theta1, theta2) starting angles (zero velocities).
const $ = (id) => document.getElementById(id);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const INFERNO = ["#000004", "#1b0c41", "#4a0c6b", "#781c6d", "#a52c60", "#cf4446", "#ed6925", "#fb9b06", "#f7d13d", "#fcffa4"].map(hex);
export const VIRIDIS = ["#440154", "#482878", "#3e4989", "#31688e", "#26828e", "#1f9e89", "#35b779", "#6ece58", "#b5de2b", "#fde725"].map(hex);
export function cmap(stops, v) {
  const x = Math.max(0, Math.min(0.99999, v)) * (stops.length - 1), i = Math.floor(x), f = x - i;
  return stops[i].map((c, k) => Math.round(c + (stops[i + 1][k] - c) * f));
}

export class Atlas {
  constructor({ meta, bytes, onPick }) {
    this.meta = meta; this.bytes = bytes; this.onPick = onPick; this.n = meta.n;
    this.cv = $("at-canvas"); this.tip = $("at-tip");
    const sel = $("at-dur");
    meta.maps.forEach((m, i) => sel.add(new Option(`${m.duration_s} s`, i)));
    sel.value = String(meta.maps.findIndex((m) => m.duration_s === 20));
    this.idx = +sel.value; this.layer = "ftle";
    sel.onchange = () => { this.idx = +sel.value; this.build(); };
    $("at-layer").onchange = (e) => { this.layer = e.target.value; this.build(); };
    this.view = { cx: 0, cy: 0, span: 360 };   // degrees
    $("at-in").onclick = () => this.zoom(0.6); $("at-out").onclick = () => this.zoom(1 / 0.6); $("at-home").onclick = () => { this.view = { cx: 0, cy: 0, span: 360 }; this.draw(); };
    this.bindPointer(); this.build();
  }
  build() {
    const n = this.n, off = this.layer === "energy" ? this.meta.maps.length * n * n : this.idx * n * n;
    const stops = this.layer === "energy" ? VIRIDIS : INFERNO;
    this.img = new OffscreenCanvas(n, n); const g = this.img.getContext("2d"), id = g.createImageData(n, n);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const v = this.bytes[off + r * n + c] / 255, [R, G, B] = cmap(stops, v), q = 4 * ((n - 1 - r) * n + c);  // theta2 up
      id.data[q] = R; id.data[q + 1] = G; id.data[q + 2] = B; id.data[q + 3] = 255;
    }
    g.putImageData(id, 0, 0); this.legend(); this.draw();
  }
  value(t1, t2) {
    const n = this.n, a0 = this.meta.angles_deg[0], step = (this.meta.angles_deg[1] - a0) / (n - 1);
    const c = Math.round((t1 - a0) / step), r = Math.round((t2 - a0) / step);
    if (c < 0 || r < 0 || c >= n || r >= n) return null;
    const [lo, hi] = this.layer === "energy" ? this.meta.energy_scale : this.meta.scale;
    const off = this.layer === "energy" ? this.meta.maps.length * n * n : this.idx * n * n;
    return lo + (this.bytes[off + r * n + c] / 255) * (hi - lo);
  }
  resize() { const r = this.cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); this.cv.width = r.width * d; this.cv.height = r.height * d; this.draw(); this.legend(); }
  toPx(t1, t2) { const { cx, cy, span } = this.view, W = this.cv.width, H = this.cv.height, s = Math.min(W, H) / span; return [W / 2 + (t1 - cx) * s, H / 2 - (t2 - cy) * s]; }
  toDeg(px, py) { const { cx, cy, span } = this.view, W = this.cv.width, H = this.cv.height, s = Math.min(W, H) / span; return [cx + (px - W / 2) / s, cy - (py - H / 2) / s]; }
  draw() {
    const g = this.cv.getContext("2d"), W = this.cv.width, H = this.cv.height, d = devicePixelRatio || 1;
    g.fillStyle = "#050816"; g.fillRect(0, 0, W, H);
    const [x0, y0] = this.toPx(-180, 180), [x1, y1] = this.toPx(180, -180);
    g.imageSmoothingEnabled = this.view.span > 120; g.drawImage(this.img, x0, y0, x1 - x0, y1 - y0);
    g.strokeStyle = "rgba(246,241,231,0.35)"; g.fillStyle = "#cfd4e4"; g.font = `${11 * d}px system-ui`; g.lineWidth = 1;
    const step = this.view.span > 200 ? 45 : this.view.span > 60 ? 15 : 5;
    for (let a = -180; a <= 180; a += step) {
      const [px] = this.toPx(a, 0), [, py] = this.toPx(0, a);
      g.beginPath(); g.moveTo(px, 0); g.lineTo(px, 6 * d); g.stroke(); g.fillText(a + "°", px + 2, 16 * d);
      g.beginPath(); g.moveTo(0, py); g.lineTo(6 * d, py); g.stroke(); g.fillText(a + "°", 8 * d, py - 2);
    }
    // hero marker
    const [hx, hy] = this.toPx(120, -10);
    g.strokeStyle = "#22e3f0"; g.lineWidth = 2 * d; g.beginPath(); g.arc(hx, hy, 7 * d, 0, 7); g.stroke();
    g.fillStyle = "#22e3f0"; g.fillText("hero (120°, −10°)", hx + 10 * d, hy - 8 * d);
    g.fillStyle = "#cfd4e4"; g.fillText("θ₁ →", W - 40 * d, H - 10 * d); g.save(); g.translate(14 * d, H - 40 * d); g.rotate(-Math.PI / 2); g.fillText("θ₂ →", 0, 0); g.restore();
    if (this.cursor) { const [px, py] = this.toPx(...this.cursor); g.strokeStyle = "#fff"; g.lineWidth = d; g.strokeRect(px - 6 * d, py - 6 * d, 12 * d, 12 * d); }
  }
  legend() {
    const c = $("at-legend"), r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    if (r.width < 2) return;
    c.width = r.width * d; c.height = r.height * d; const g = c.getContext("2d"), W = c.width;
    const stops = this.layer === "energy" ? VIRIDIS : INFERNO, [lo, hi] = this.layer === "energy" ? this.meta.energy_scale : this.meta.scale;
    for (let x = 0; x < W; x++) { const [R, G, B] = cmap(stops, x / W); g.fillStyle = `rgb(${R},${G},${B})`; g.fillRect(x, 0, 1, 18 * d); }
    g.fillStyle = "#cfd4e4"; g.font = `${11 * d}px system-ui`; g.textBaseline = "top";
    const unit = this.layer === "energy" ? " J" : " /s";
    g.textAlign = "left"; g.fillText(lo.toFixed(1) + unit, 0, 22 * d); g.textAlign = "right"; g.fillText(hi.toFixed(1) + unit, W, 22 * d);
    g.textAlign = "center"; g.fillText(this.layer === "energy" ? "total energy" : "slow growth  →  fast growth", W / 2, 22 * d);
  }
  zoom(f, at) {
    const v = this.view, ns = Math.max(10, Math.min(360, v.span * f));
    if (at) { const k = 1 - ns / v.span; v.cx += (at[0] - v.cx) * k; v.cy += (at[1] - v.cy) * k; }
    v.span = ns; this.clamp(); this.draw();
  }
  clamp() { const v = this.view, h = v.span / 2; v.cx = Math.max(-180 + h, Math.min(180 - h, v.cx)); v.cy = Math.max(-180 + h, Math.min(180 - h, v.cy)); }
  bindPointer() {
    const cv = this.cv, d = () => Math.min(2, devicePixelRatio || 1);
    let drag = null, moved = false;
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * d(), (e.clientY - r.top) * d()]; };
    cv.addEventListener("pointerdown", (e) => { drag = pos(e); moved = false; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", (e) => {
      const p = pos(e);
      if (drag) { const s = Math.min(cv.width, cv.height) / this.view.span, dx = p[0] - drag[0], dy = p[1] - drag[1]; if (Math.abs(dx) + Math.abs(dy) > 3) moved = true; this.view.cx -= dx / s; this.view.cy += dy / s; this.clamp(); drag = p; this.draw(); }
      const [t1, t2] = this.toDeg(...p), v = this.value(t1, t2);
      if (v == null) { this.tip.hidden = true; return; }
      this.tip.hidden = false; this.tip.style.left = p[0] / d() + 14 + "px"; this.tip.style.top = p[1] / d() + 10 + "px";
      this.tip.textContent = `θ₁ ${t1.toFixed(1)}°  θ₂ ${t2.toFixed(1)}°  ${this.layer === "energy" ? "E " + v.toFixed(2) + " J" : "FTLE " + v.toFixed(2) + " /s"}`;
      $("at-coords").textContent = this.tip.textContent;
    });
    cv.addEventListener("pointerup", (e) => { if (drag && !moved) { const [t1, t2] = this.toDeg(...pos(e)); if (this.value(t1, t2) != null) this.onPick(t1, t2); } drag = null; });
    cv.addEventListener("pointerleave", () => (this.tip.hidden = true));
    cv.addEventListener("wheel", (e) => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, this.toDeg(...pos(e))); }, { passive: false });
    cv.addEventListener("keydown", (e) => {
      const v = this.view, st = v.span * 0.08; this.cursor = this.cursor || [v.cx, v.cy];
      const k = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, st], ArrowDown: [0, -st] }[e.key];
      if (k) { e.preventDefault(); this.cursor = [Math.max(-180, Math.min(180, this.cursor[0] + k[0])), Math.max(-180, Math.min(180, this.cursor[1] + k[1]))]; v.cx = this.cursor[0]; v.cy = this.cursor[1]; this.clamp(); this.draw(); const val = this.value(...this.cursor); $("at-coords").textContent = `θ₁ ${this.cursor[0].toFixed(1)}°  θ₂ ${this.cursor[1].toFixed(1)}°  ${val?.toFixed(2) ?? ""}`; }
      else if (e.key === "+" || e.key === "=") this.zoom(0.7); else if (e.key === "-") this.zoom(1 / 0.7);
      else if (e.key === "Enter" && this.cursor) this.onPick(...this.cursor);
    });
  }
}
