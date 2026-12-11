// Minimal canvas charts for measured data. Log axes skip non-positive values (never plot zero on a log axis).
export class Chart {
  constructor(canvas, { log = false, xLabel = "t (s)", yLabel = "", xMax = 30, yMin = null, yMax = null, logX = false } = {}) {
    this.c = canvas; this.ctx = canvas.getContext("2d");
    Object.assign(this, { log, logX, xLabel, yLabel, xMax, yMin, yMax, xMin: 0 });
    this.series = []; this.hlines = []; this.vlines = []; this.bands = []; this.points = []; this.playhead = null;
    this.pad = { l: 52, r: 10, t: 8, b: 22 };
  }
  resize() {
    const r = this.c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(10, Math.round(r.width * d)), h = Math.max(10, Math.round(r.height * d));
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; }
    this.d = d;
  }
  // series: {xs?, dt?, ys, color, width, upto (index limit), dash}
  setSeries(s) { this.series = s; }
  yRange() {
    if (this.yMin != null && this.yMax != null) return [this.yMin, this.yMax];
    let lo = Infinity, hi = -Infinity;
    for (const s of this.series) for (let i = 0; i < (s.upto ?? s.ys.length); i++) {
      const v = s.ys[i]; if (v == null || !isFinite(v) || (this.log && v <= 0)) continue; lo = Math.min(lo, v); hi = Math.max(hi, v);
    }
    for (const b of this.bands) for (const v of [...b.lo, ...b.hi]) if (v != null && isFinite(v) && (!this.log || v > 0)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (!isFinite(lo)) { lo = this.log ? 1e-6 : 0; hi = this.log ? 1 : 1; }
    if (this.yMin != null) lo = this.yMin; if (this.yMax != null) hi = this.yMax;
    if (this.log) { lo = Math.pow(10, Math.floor(Math.log10(lo))); hi = Math.pow(10, Math.ceil(Math.log10(hi))); if (hi === lo) hi = lo * 10; }
    else { const m = (hi - lo) * 0.08 || Math.abs(hi) * 0.1 || 1; lo -= m; hi += m; }
    return [lo, hi];
  }
  draw() {
    this.resize();
    const { ctx, c, d, pad } = this, W = c.width, Hh = c.height;
    const L = pad.l * d, R = W - pad.r * d, T = pad.t * d, B = Hh - pad.b * d;
    ctx.clearRect(0, 0, W, Hh);
    const [y0, y1] = this.yRange(); this.range = [y0, y1];
    const fy = this.log ? (v) => B - (Math.log10(v) - Math.log10(y0)) / (Math.log10(y1) - Math.log10(y0)) * (B - T)
      : (v) => B - (v - y0) / (y1 - y0) * (B - T);
    const fx = this.logX ? (x) => L + (Math.log10(x) - Math.log10(this.xMin)) / (Math.log10(this.xMax) - Math.log10(this.xMin)) * (R - L)
      : (x) => L + (x - this.xMin) / (this.xMax - this.xMin) * (R - L);
    this.fx = fx; this.fy = fy;
    ctx.font = `${11 * d}px system-ui, sans-serif`; ctx.fillStyle = "#8a93ad"; ctx.strokeStyle = "#232c4d"; ctx.lineWidth = d;
    // grid + ticks
    const yt = this.log ? (() => { const a = []; for (let e = Math.log10(y0); e <= Math.log10(y1) + 1e-9; e++) a.push(Math.pow(10, e)); return a; })() : nice(y0, y1, 4);
    ctx.textAlign = "right"; ctx.textBaseline = "middle";
    for (const v of yt) { const y = fy(v); if (y < T - 1 || y > B + 1) continue; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(R, y); ctx.stroke(); ctx.fillText(fmtTick(v, this.log), L - 5 * d, y); }
    const xt = this.logX ? (() => { const a = []; for (let e = Math.ceil(Math.log10(this.xMin)); e <= Math.log10(this.xMax); e++) a.push(Math.pow(10, e)); return a; })() : nice(this.xMin, this.xMax, 6);
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    for (const v of xt) { const x = fx(v); ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, B); ctx.stroke(); ctx.fillText(this.logX ? fmtTick(v, true) + "°" : String(+v.toFixed(2)), x, B + 4 * d); }
    ctx.save(); ctx.beginPath(); ctx.rect(L, T, R - L, B - T); ctx.clip();
    // bands (measured ranges only)
    for (const b of this.bands) {
      ctx.fillStyle = b.color; ctx.beginPath(); let started = false;
      for (let i = 0; i < b.xs.length; i++) { if (b.hi[i] == null) continue; const x = fx(b.xs[i]), y = fy(b.hi[i]); if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y); }
      for (let i = b.xs.length - 1; i >= 0; i--) { if (b.lo[i] == null) continue; ctx.lineTo(fx(b.xs[i]), fy(b.lo[i])); }
      ctx.closePath(); ctx.fill();
    }
    for (const h of this.hlines) { if (this.log && h.y <= 0) continue; ctx.strokeStyle = h.color; ctx.setLineDash(h.dash || [6 * d, 4 * d]); ctx.lineWidth = d * 1.2; ctx.beginPath(); ctx.moveTo(L, fy(h.y)); ctx.lineTo(R, fy(h.y)); ctx.stroke();
      if (h.label) { ctx.setLineDash([]); ctx.fillStyle = h.color; ctx.textAlign = "right"; ctx.textBaseline = "bottom"; ctx.fillText(h.label, R - 4 * d, fy(h.y) - 2 * d); } }
    ctx.setLineDash([]);
    for (const v of this.vlines) { ctx.strokeStyle = v.color; ctx.lineWidth = d; ctx.setLineDash([3 * d, 3 * d]); ctx.beginPath(); ctx.moveTo(fx(v.x), T); ctx.lineTo(fx(v.x), B); ctx.stroke(); ctx.setLineDash([]); }
    for (const s of this.series) {
      ctx.strokeStyle = s.color; ctx.lineWidth = (s.width || 1.6) * d; ctx.setLineDash(s.dash ? s.dash.map((q) => q * d) : []);
      ctx.beginPath(); let pen = false; const n = s.upto ?? s.ys.length;
      for (let i = 0; i < n; i++) {
        const v = s.ys[i], x = s.xs ? s.xs[i] : i * s.dt;
        if (v == null || !isFinite(v) || (this.log && v <= 0) || (this.logX && x <= 0)) { pen = false; continue; }
        const px = fx(x), py = fy(v); if (!pen) { ctx.moveTo(px, py); pen = true; } else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const p of this.points) { if (this.log && p.y <= 0) continue; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(fx(p.x), fy(p.y), (p.r || 4) * d, 0, 7); ctx.fill(); }
    if (this.playhead != null) { ctx.strokeStyle = "#f6f1e7"; ctx.lineWidth = d; ctx.beginPath(); ctx.moveTo(fx(this.playhead), T); ctx.lineTo(fx(this.playhead), B); ctx.stroke(); }
    ctx.restore();
    if (this.yLabel) { ctx.save(); ctx.fillStyle = "#8a93ad"; ctx.translate(11 * d, (T + B) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.fillText(this.yLabel, 0, 0); ctx.restore(); }
  }
}

function nice(a, b, n) {
  const span = b - a, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0))), r = step0 / mag;
  const step = (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag, out = [];
  for (let v = Math.ceil(a / step) * step; v <= b + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}
function fmtTick(v, log) {
  if (!log) return Math.abs(v) >= 1000 ? v.toExponential(0) : String(+v.toFixed(3));
  const e = Math.round(Math.log10(v));
  if (e >= -2 && e <= 3) return String(v);
  return "1e" + e;
}

// Human-friendly scientific formatting
export function fmtLen(m) {
  if (m == null || !isFinite(m)) return "—";
  if (m === 0) return "0";
  if (m >= 1) return m.toFixed(2) + " m";
  if (m >= 0.01) return (m * 100).toFixed(1) + " cm";
  if (m >= 1e-3) return (m * 1000).toFixed(2) + " mm";
  if (m >= 1e-6) return (m * 1e6).toFixed(2) + " µm";
  return (m * 1e9).toFixed(2) + " nm";
}
export function fmtDeg(d) {
  if (d === 0) return "0°";
  const a = Math.abs(d);
  if (a >= 0.001) return +d.toPrecision(3) + "°";
  const e = Math.floor(Math.log10(a)), m = d / Math.pow(10, e);
  return `${+m.toFixed(2)}×10${sup(e)}°`;
}
export function sup(n) { const m = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" }; return String(n).split("").map((c) => m[c]).join(""); }
