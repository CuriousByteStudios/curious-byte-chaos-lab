// Butterfly Effect: an ensemble of N double pendulums with nearly identical starts (deterministic evolution).
import { Simulation, DEFAULTS, deg, endpoint } from "./physics.js";
import { Stage, makeLab, Ensemble, THREE, CSS } from "./render3d.js";
import { Chart, fmtLen, fmtDeg } from "./charts.js";

const $ = (id) => document.getElementById(id);

// Reproducible normal samples (mulberry32 + Box-Muller). Seed fixed so every visitor sees the same ensemble.
function normals(n, seed = 20261210) {
  let a = seed >>> 0;
  const rnd = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [];
  while (out.length < n) { const u = rnd() || 1e-12, v = rnd(); const r = Math.sqrt(-2 * Math.log(u)); out.push(r * Math.cos(2 * Math.PI * v), r * Math.sin(2 * Math.PI * v)); }
  return out.slice(0, n);
}

export class Butterfly {
  constructor({ reduced, lowPower }) {
    this.reduced = reduced; this.lowPower = lowPower;
    this.ctl = { n: lowPower ? 50 : 100, sig: -3, dur: 30, trail: 1.5, speed: 0, dens: 1, mode: "combined" };
    this.t = 0; this.playing = false;
    this.gl = $("bf-gl"); this.c2 = $("bf-2d");
    this.chart = new Chart($("b-graph"), { log: true, yLabel: "m" });
    this.bind(); this.restart(false);
  }
  bind() {
    $("b-count").value = String(this.ctl.n);
    $("b-count").onchange = (e) => { this.ctl.n = +e.target.value; this.restart(false); };
    const m = { sig: "c-bsig", dur: "c-bdur", trail: "c-btrail", speed: "c-bspeed", dens: "c-bdens" };
    for (const [k, id] of Object.entries(m)) { $(id).value = this.ctl[k]; $(id).addEventListener("input", (e) => { this.ctl[k] = +e.target.value; this.show(); if (k === "sig" || k === "dur") this.restart(false); else this.render(); }); }
    $("b-mode").onchange = (e) => { this.ctl.mode = e.target.value; this.applyMode(); this.render(); };
    $("b-play").onclick = () => { if (this.t >= this.ctl.dur - 1e-6) this.t = 0; this.playing = !this.playing; this.btn(); };
    $("b-reset").onclick = () => { this.playing = false; this.btn(); this.t = 0; this.render(); };
    $("b-restart").onclick = () => this.restart(true);
    $("b-scrub").addEventListener("input", (e) => { this.playing = false; this.btn(); this.t = +e.target.value / 1000 * this.ctl.dur; this.sim.advanceTo(this.t, 5e7); this.ingest(); this.render(); });
    $("b-full").onclick = () => { const v = $("bf-view"); if (document.fullscreenElement) document.exitFullscreen(); else v.requestFullscreen?.(); };
    this.show();
  }
  show() {
    const c = this.ctl;
    $("o-bsig").textContent = fmtDeg(Math.pow(10, c.sig)); $("o-bdur").textContent = c.dur; $("o-btrail").textContent = c.trail;
    const s = Math.pow(2, c.speed); $("o-bspeed").textContent = s >= 1 ? s + "×" : "1/" + 1 / s + "×"; $("o-bdens").textContent = c.dens;
    $("b-n").textContent = c.n; $("b-sig").textContent = fmtDeg(Math.pow(10, c.sig));
  }
  btn() { $("b-play").textContent = this.playing ? "❚❚ Pause" : "▶ Play"; }
  restart(autoplay) {
    const { n, sig, dur } = this.ctl, z = normals(n), init = [];
    this.offsets = z.map((v, i) => (i === 0 ? 0 : v * Math.pow(10, sig)));
    for (let i = 0; i < n; i++) init.push(deg(120 + this.offsets[i]), 0, deg(-10), 0);
    this.sim = new Simulation(init, DEFAULTS, { record: 1 / 60, duration: dur });
    this.rms = []; this.frac = []; this.done = 0; this.t = 0;
    // colour by starting offset rank (cyan -> violet -> amber), so neighbours in the start share a hue
    const order = [...this.offsets.keys()].sort((a, b) => this.offsets[a] - this.offsets[b]), rank = new Array(n);
    order.forEach((idx, r) => (rank[idx] = r / Math.max(1, n - 1)));
    if (!this.stage) {
      const r = this.gl.getBoundingClientRect();
      this.stage = new Stage(this.gl, { width: Math.max(320, r.width), height: Math.max(200, r.height), quality: this.lowPower ? "low" : "high", bloom: 0.55, pixelRatio: Math.min(devicePixelRatio || 1, this.lowPower ? 1 : 1.5) });
      makeLab(this.stage.scene);
      this.stage.look(new THREE.Vector3(0, -0.7, 9.2), new THREE.Vector3(0, -0.75, 0));
    }
    this.ens?.dispose();
    this.ens = new Ensemble(this.stage.scene, n, { trailLen: 241, colors: rank, bobRadius: n > 250 ? 0.022 : 0.03 });
    this.applyMode(); this.ingest();
    $("bf-perf").textContent = `${n} pendulums × 1,200 RK4 steps per simulated second, computed in your browser.`;
    this.playing = autoplay; this.btn(); this.show(); this.render();
  }
  applyMode() {
    const m = this.ctl.mode, e = this.ens;
    this.gl.hidden = m === "density"; this.c2.hidden = m !== "density";
    e.showRods = m === "combined" || m === "rods"; e.showBobs = m !== "trails"; e.showTrails = m === "combined" || m === "trails";
    if (m === "density") this.resize();
  }
  ingest() {
    const s = this.sim, n = s.n, p = DEFAULTS;
    for (let j = this.done; j < s.count; j++) {
      let cx = 0, cy = 0; const xs = new Float64Array(n), ys = new Float64Array(n);
      for (let i = 0; i < n; i++) { const [x, y] = endpoint(s.samples, s.sample(j, i), p); xs[i] = x; ys[i] = y; cx += x; cy += y; }
      cx /= n; cy /= n; let r2 = 0, far = 0;
      for (let i = 0; i < n; i++) { r2 += (xs[i] - cx) ** 2 + (ys[i] - cy) ** 2; if (Math.hypot(xs[i] - xs[0], ys[i] - ys[0]) > 0.1) far++; }
      this.rms.push(Math.sqrt(r2 / n)); this.frac.push(far / Math.max(1, n - 1));
    }
    this.done = s.count;
  }
  tick(dt) {
    const sp = Math.pow(2, this.ctl.speed), ahead = Math.min(this.ctl.dur, this.t + 1.5 * sp + 0.5);
    if (this.sim.tEnd < ahead) { this.sim.advanceTo(ahead, this.lowPower ? 40000 : 120000); this.ingest(); }
    $("bf-computing").hidden = !(this.playing && this.sim.tEnd < this.t + 0.05 && this.sim.tEnd < this.ctl.dur);
    if (this.playing) { this.t = Math.min(this.t + dt * sp, this.sim.tEnd, this.ctl.dur); if (this.t >= this.ctl.dur - 1e-6) { this.playing = false; this.btn(); } }
    this.render();
  }
  resize() {
    if (this.ctl.mode === "density") { const r = this.c2.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); this.c2.width = r.width * d; this.c2.height = r.height * d; }
    else if (this.stage) { const r = this.gl.getBoundingClientRect(); if (r.width > 2) this.stage.setSize(r.width, r.height); }
    this.render();
  }
  render() {
    const s = this.sim, rec = s.record, j = Math.min(s.count - 1, Math.floor(this.t / rec));
    const histN = Math.max(2, Math.round(this.ctl.trail / rec) + 1);
    $("b-time").textContent = this.t.toFixed(2) + " s"; $("b-rms").textContent = fmtLen(this.rms[j]);
    $("b-frac").textContent = Math.round((this.frac[j] || 0) * 100) + "%";
    $("b-scrub").value = Math.round(this.t / this.ctl.dur * 1000);
    if (this.ctl.mode === "density") this.density(j);
    else {
      const step = Math.max(1, Math.ceil(histN / this.ens.trailLen));
      const th = (o) => (i, k) => s.samples[s.sample(Math.max(0, j - k * step), i) + o];
      const avail = Math.min(Math.floor(j / step) + 1, Math.ceil(histN / step));
      this.ens.update(th(0), th(2), this.ctl.trail > 0 ? avail : 1);
      this.ens.trailMat.uniforms.alpha.value = Math.min(0.9, 0.55 * this.ctl.dens * Math.sqrt(100 / s.n) + 0.12);
      this.ens.rods.material.opacity = Math.min(0.6, 0.22 * this.ctl.dens * Math.sqrt(100 / s.n) + 0.05);
      if (!this.reduced) { const a = Math.sin(this.t * 0.1) * 0.25; this.stage.look(new THREE.Vector3(Math.sin(a) * 9.2, -0.7, Math.cos(a) * 9.2), new THREE.Vector3(0, -0.75, 0)); }
      this.stage.render();
    }
    const c = this.chart; c.xMax = this.ctl.dur; c.playhead = this.t; c.yMin = 1e-6; c.yMax = 10;
    c.setSeries([{ ys: this.rms, dt: rec, color: CSS.violet, upto: j + 1, width: 2 }]);
    c.hlines = [{ y: 0.1, color: "#ff5a6e", label: "10 cm" }];
    if (!this.lastC || performance.now() - this.lastC > 90) { c.draw(); this.lastC = performance.now(); }
  }
  // 2D histogram of outer-bob positions over the recent trail window (measured positions only)
  density(j) {
    const cv = this.c2, g = cv.getContext("2d"), W = cv.width, H = cv.height, s = this.sim, n = s.n;
    const G = 160, grid = new Float32Array(G * G), R = 2.2, win = Math.max(1, Math.round(this.ctl.trail / s.record));
    for (let k = Math.max(0, j - win); k <= j; k++) for (let i = 0; i < n; i++) {
      const [x, y] = endpoint(s.samples, s.sample(k, i), DEFAULTS);
      const gx = Math.floor((x + R) / (2 * R) * G), gy = Math.floor((R - y) / (2 * R) * G);
      if (gx >= 0 && gx < G && gy >= 0 && gy < G) grid[gy * G + gx] += 1;
    }
    let mx = 0; for (const v of grid) mx = Math.max(mx, v);
    const img = g.createImageData(G, G);
    for (let q = 0; q < G * G; q++) {
      const v = grid[q] ? Math.pow(Math.log1p(grid[q]) / Math.log1p(mx), 0.8) : 0;
      const [r, gg, b] = ramp(v); img.data.set([r, gg, b, 255], 4 * q);
    }
    const off = new OffscreenCanvas(G, G); off.getContext("2d").putImageData(img, 0, 0);
    g.fillStyle = "#050816"; g.fillRect(0, 0, W, H); g.imageSmoothingEnabled = true;
    const S = Math.min(W, H) * 0.95; g.drawImage(off, (W - S) / 2, (H - S) / 2, S, S);
    g.fillStyle = "#8a93ad"; g.font = `${12 * (devicePixelRatio || 1)}px system-ui`;
    g.fillText(`Where the outer bobs were during the last ${this.ctl.trail} s (log density)`, 12, H - 12);
  }
}

export function ramp(v) {   // navy -> violet -> cyan -> warm white
  const stops = [[7, 11, 26], [88, 50, 190], [34, 227, 240], [246, 241, 231]];
  if (v <= 0) return stops[0];
  const x = Math.min(0.9999, v) * (stops.length - 1), i = Math.floor(x), f = x - i;
  return stops[i].map((c, k) => Math.round(c + (stops[i + 1][k] - c) * f));
}
