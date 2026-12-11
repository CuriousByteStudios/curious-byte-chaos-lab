// Prediction Horizon: how long does a prediction stay within an acceptable error?
import { Simulation, DEFAULTS, deg, endpoint } from "./physics.js";
import { Chart, fmtLen, fmtDeg } from "./charts.js";
import { CSS } from "./render3d.js";

const $ = (id) => document.getElementById(id);
const BASES = { hero: [120, -10], regular: [10, 10], high: [170, -40] };
const NDIR = 12;   // perturbation directions evenly spaced in the (theta1, theta2) plane

export class Horizon {
  constructor({ summary, arena }) {
    this.summary = summary; this.arena = arena;
    this.ctl = { base: "hero", del: -3, tol: 10, dur: 30 };
    this.t = 0; this.playing = false; this.points = [];
    this.cv = $("hz-canvas");
    this.errChart = new Chart($("h-err-graph"), { log: true, yLabel: "m" });
    this.curve = new Chart($("h-curve"), { logX: true, yLabel: "s" }); this.curve.pad.t = 24;
    const m = { del: "c-hdel", tol: "c-htol", dur: "c-hdur" };
    for (const [k, id] of Object.entries(m)) { $(id).value = this.ctl[k]; $(id).addEventListener("input", (e) => { this.ctl[k] = +e.target.value; this.show(); if (k === "tol") this.measure(); else this.setup(); }); }
    $("h-base").onchange = (e) => { this.ctl.base = e.target.value; this.points = []; this.setup(); };
    $("h-play").onclick = () => { if (this.t >= this.ctl.dur - 1e-6) this.t = 0; this.playing = !this.playing; this.btn(); };
    $("h-reset").onclick = () => { this.playing = false; this.btn(); this.t = 0; this.render(); };
    $("h-run").onclick = () => { this.sim.advanceTo(this.ctl.dur, 1e9); this.measure(true); };
    $("h-scrub").addEventListener("input", (e) => { this.playing = false; this.btn(); this.t = +e.target.value / 1000 * this.ctl.dur; this.sim.advanceTo(this.t, 1e8); this.render(); });
    this.show(); this.setup();
  }
  btn() { $("h-play").textContent = this.playing ? "❚❚ Pause" : "▶ Play"; }
  show() { $("o-hdel").textContent = fmtDeg(Math.pow(10, this.ctl.del)); $("o-htol").textContent = this.ctl.tol; $("o-hdur").textContent = this.ctl.dur; $("h-tol").textContent = this.ctl.tol + " cm"; }
  baseAngles() {
    if (this.ctl.base === "custom") { const c = this.arena.ctl; return [c.t1, c.t2, c.w1, c.w2, { m1: c.m1, m2: c.m2, L1: c.L1, L2: c.L2, g: c.g }]; }
    return [...BASES[this.ctl.base], 0, 0, DEFAULTS];
  }
  setup() {
    const [t1, t2, w1, w2, p] = this.baseAngles(), d = Math.pow(10, this.ctl.del), init = [deg(t1), w1, deg(t2), w2];
    for (let k = 0; k < NDIR; k++) { const a = (2 * Math.PI * k) / NDIR; init.push(deg(t1 + d * Math.cos(a)), w1, deg(t2 + d * Math.sin(a)), w2); }
    this.p = p; this.sim = new Simulation(init, p, { record: 1 / 60, duration: this.ctl.dur });
    this.errs = Array.from({ length: NDIR }, () => []); this.done = 0; this.t = 0; this.result = null;
    this.render(); this.drawCurve();
  }
  ingest() {
    const s = this.sim;
    for (let j = this.done; j < s.count; j++) {
      const [xr, yr] = endpoint(s.samples, s.sample(j, 0), this.p);
      for (let k = 0; k < NDIR; k++) { const [x, y] = endpoint(s.samples, s.sample(j, k + 1), this.p); this.errs[k].push(Math.hypot(x - xr, y - yr)); }
    }
    this.done = s.count;
  }
  measure(record) {
    this.ingest();
    const tol = this.ctl.tol / 100, dt = this.sim.record;
    const hs = this.errs.map((e) => { const i = e.findIndex((v) => v >= tol); return i < 0 ? null : i * dt; });
    const ok = hs.filter((h) => h != null).sort((a, b) => a - b);
    this.result = { hs, n: ok.length, min: ok[0], max: ok[ok.length - 1], med: ok.length ? ok[Math.floor((ok.length - 1) / 2)] * 0.5 + ok[Math.ceil((ok.length - 1) / 2)] * 0.5 : null };
    if (record && this.result.n === NDIR) this.points.push({ x: Math.pow(10, this.ctl.del), y: this.result.med, lo: this.result.min, hi: this.result.max });
    const r = this.result, base = $("h-base").selectedOptions[0].textContent;
    $("h-hor").textContent = r.n ? `${r.med.toFixed(2)} s (median)` : `> ${this.ctl.dur} s`;
    $("h-explain").textContent = r.n === 0
      ? `For ${base}, a starting error of ${fmtDeg(Math.pow(10, this.ctl.del))} never pushed the prediction beyond ${this.ctl.tol} cm within ${this.ctl.dur} s. For this configuration and tolerance, the prediction stayed useful for the whole run.`
      : `For ${base}, a starting error of ${fmtDeg(Math.pow(10, this.ctl.del))} kept the prediction within ${this.ctl.tol} cm for ${r.min.toFixed(2)}–${r.max.toFixed(2)} s across ${r.n} of ${NDIR} perturbation directions (median ${r.med.toFixed(2)} s). ` +
        (this.ctl.base === "hero" ? `In our Python runs, each 10× smaller starting error added about ${this.summary.horizon_fit.seconds_per_decade} s. Better measurements buy time, not certainty.` : "Try a smaller δ to see how much time a better measurement buys.");
    this.drawErr(); this.drawCurve();
  }
  tick(dt) {
    if (this.sim.tEnd < Math.min(this.ctl.dur, this.t + 2)) { this.sim.advanceTo(this.t + 2, 40000); this.ingest(); }
    if (this.playing) { this.t = Math.min(this.t + dt, this.sim.tEnd, this.ctl.dur); if (this.t >= this.ctl.dur - 1e-6) { this.playing = false; this.btn(); this.measure(true); } }
    this.render();
  }
  resize() { const r = this.cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); this.cv.width = r.width * d; this.cv.height = r.height * d; this.render(); this.drawCurve(); }
  render() {
    this.ingest();
    const cv = this.cv, g = cv.getContext("2d"), W = cv.width, H = cv.height, p = this.p, R = p.L1 + p.L2, d = devicePixelRatio || 1;
    const sc = Math.min(W, H) / (2 * R * 1.25), cx = W / 2, cy = H / 2, X = (x) => cx + x * sc, Y = (y) => cy - y * sc;
    const s = this.sim, ref = s.stateAt(this.t, 0), pr = s.stateAt(this.t, 1), tol = this.ctl.tol / 100;
    const [xr, yr, x1r, y1r] = endpoint(ref, 0, p), [xp, yp, x1p, y1p] = endpoint(pr, 0, p), err = Math.hypot(xr - xp, yr - yp), out = err > tol;
    g.fillStyle = "#050816"; g.fillRect(0, 0, W, H);
    g.strokeStyle = "#141c3a"; for (let v = -3; v <= 3; v += 0.25) { g.beginPath(); g.moveTo(X(v), 0); g.lineTo(X(v), H); g.stroke(); g.beginPath(); g.moveTo(0, Y(v)); g.lineTo(W, Y(v)); g.stroke(); }
    // trails (last 2 s) of reference and prediction
    const j = Math.min(s.count - 1, Math.floor(this.t / s.record)), n = Math.round(2 / s.record);
    for (const [i, col] of [[0, CSS.cyan], [1, CSS.amber]]) {
      g.strokeStyle = col; g.lineWidth = 2 * d;
      for (let k = Math.max(1, j - n); k <= j; k++) { const [a, b] = endpoint(s.samples, s.sample(k - 1, i), p), [c, e] = endpoint(s.samples, s.sample(k, i), p); g.globalAlpha = (k - (j - n)) / n; g.beginPath(); g.moveTo(X(a), Y(b)); g.lineTo(X(c), Y(e)); g.stroke(); }
    }
    g.globalAlpha = 1;
    const arm = (x1, y1, x2, y2, col, w, r) => { g.strokeStyle = col === CSS.cyan ? "#bff6fb" : "#ffe2b0"; g.lineWidth = w * d; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(x1), Y(y1)); g.lineTo(X(x2), Y(y2)); g.stroke(); g.fillStyle = col; for (const [a, b] of [[x1, y1], [x2, y2]]) { g.beginPath(); g.arc(X(a), Y(b), r * d, 0, 7); g.fill(); } };
    arm(x1p, y1p, xp, yp, CSS.amber, 5, 9); arm(x1r, y1r, xr, yr, CSS.cyan, 2, 5);   // reference drawn on top, slimmer
    // tolerance boundary around the reference endpoint
    g.strokeStyle = out ? CSS.red : "#f6f1e7"; g.lineWidth = 2 * d; g.setLineDash([6 * d, 4 * d]);
    g.beginPath(); g.arc(X(xr), Y(yr), Math.max(4 * d, tol * sc), 0, 7); g.stroke(); g.setLineDash([]);
    g.fillStyle = out ? CSS.red : "#f6f1e7"; g.font = `${13 * d}px system-ui`;
    g.fillText(out ? "outside tolerance" : `within ${this.ctl.tol} cm`, X(xr) + tol * sc + 8 * d, Y(yr));
    g.fillStyle = "#8a93ad"; g.fillText("cyan = reference · amber = prediction (θ₁ + δ) · dashed ring = tolerance", 12 * d, H - 12 * d);
    $("h-time").textContent = this.t.toFixed(2) + " s"; $("h-err").textContent = fmtLen(err); $("h-scrub").value = Math.round(this.t / this.ctl.dur * 1000);
    if (!this.lastE || performance.now() - this.lastE > 100) { this.drawErr(); this.lastE = performance.now(); }
  }
  drawErr() {
    const c = this.errChart, dt = this.sim.record, j = Math.floor(this.t / dt) + 1;
    c.xMax = this.ctl.dur; c.yMin = 1e-9; c.yMax = 10; c.playhead = this.t;
    c.setSeries(this.errs.map((e, k) => ({ ys: e, dt, color: k === 0 ? CSS.amber : "rgba(139,92,246,0.45)", width: k === 0 ? 2 : 1, upto: j })));
    c.hlines = [{ y: this.ctl.tol / 100, color: CSS.red, label: `${this.ctl.tol} cm tolerance` }];
    c.draw();
  }
  drawCurve() {
    const c = this.curve; c.xMin = 1e-7; c.xMax = 1; c.yMin = 0; c.yMax = Math.max(25, this.ctl.dur);
    c.series = []; c.bands = [];
    if (this.ctl.base === "hero" && this.ctl.tol === 10) {
      const rows = this.summary.horizons, xs = rows.map((r) => r.delta_deg);
      c.bands = [{ xs, lo: rows.map((r) => r.min_s), hi: rows.map((r) => r.max_s), color: "rgba(139,92,246,0.22)" }];
      c.setSeries([{ xs, ys: rows.map((r) => r.median_s), color: CSS.violet, width: 2 }]);
    }
    c.points = this.points.map((q) => ({ x: q.x, y: q.y, color: CSS.amber, r: 4 }));
    c.draw();
    const ctx = c.ctx, dd = c.d;
    ctx.fillStyle = "#8a93ad"; ctx.font = `${11 * dd}px system-ui`;
    ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillText(this.ctl.base === "hero" && this.ctl.tol === 10 ? "violet: Python (DOP853), median + range of 12 directions · amber: your runs" : "amber dots: your measured runs (median of 12 directions)", 56 * dd, 4 * dd);
  }
}
