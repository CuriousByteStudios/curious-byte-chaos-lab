// Chaos Arena: two double pendulums, one perturbed by delta on theta1.
import { Simulation, DEFAULTS, deg, endpoint, energy, sanitize } from "./physics.js";
import { Stage, makeLab, PendulumRig, Trail, Link, PALETTE, CSS, THREE } from "./render3d.js";
import { Chart, fmtLen, fmtDeg } from "./charts.js";

const $ = (id) => document.getElementById(id);
export const PRESETS = {
  challenge: { name: "The 0.001° Challenge", t1: 120, t2: -10, w1: 0, w2: 0, pert: -3, zero: false, g: 9.81, note: "The episode's hero experiment. Measured in Python: outer bobs 10 cm apart at 8.82 s, 50 cm at 11.41 s." },
  twins: { name: "Identical Twins", t1: 120, t2: -10, w1: 0, w2: 0, pert: -3, zero: true, g: 9.81, note: "Exactly the same start. Deterministic equations give exactly the same motion: the separation stays 0." },
  tiny: { name: "Tiny Perturbation (10⁻⁶°)", t1: 120, t2: -10, w1: 0, w2: 0, pert: -6, zero: false, g: 9.81, note: "A millionth of a degree. Measured: 10 cm apart at 16.16 s. Smaller differences buy time, not certainty." },
  regular: { name: "Regular Motion", t1: 10, t2: 10, w1: 0, w2: 0, pert: -3, zero: false, g: 9.81, note: "Low energy. The same 0.001° nudge stays far below a millimetre for the whole minute we tested." },
  high: { name: "High Sensitivity", t1: 170, t2: -40, w1: 0, w2: 0, pert: -3, zero: false, g: 9.81, note: "Starts nearly upside down. In our exploration a 0.001° nudge reached 10 cm in about 4.5 s." },
  moon: { name: "Moon Gravity", t1: 120, t2: -10, w1: 0, w2: 0, pert: -3, zero: false, g: 1.62, note: "Same angles, g = 1.62 m/s². Starting at rest, the motion is the same shape, just slower by √(9.81/1.62) ≈ 2.46×." },
  mars: { name: "Mars Gravity", t1: 120, t2: -10, w1: 0, w2: 0, pert: -3, zero: false, g: 3.71, note: "g = 3.71 m/s². Starting at rest, everything happens √(9.81/3.71) ≈ 1.63× slower than on Earth." },
  custom: { name: "Custom Experiment", note: "Your settings." },
};

export class Arena {
  constructor({ reduced, lowPower }) {
    this.reduced = reduced; this.lowPower = lowPower;
    this.ctl = { t1: 120, t2: -10, w1: 0, w2: 0, pert: -3, zero: false, L1: 1, L2: 1, m1: 1, m2: 1, g: 9.81, speed: 0, dur: 40, trail: 3, bright: 1, tol: 10 };
    this.view = "overlay"; this.playing = false; this.t = 0; this.maxSep = 0; this.cross = null; this.horizon = null;
    this.gl = $("arena-gl"); this.c2 = $("arena-2d");
    this.bindControls();
    this.charts = {
      sep: new Chart($("g-sep"), { log: true, yLabel: "m" }), ang: new Chart($("g-ang"), { yLabel: "deg" }),
      vel: new Chart($("g-vel"), { yLabel: "rad/s" }), en: new Chart($("g-en"), { yLabel: "J" }),
    };
    this.applyPreset("challenge");
  }

  // ------------------------------------------------------------ controls
  bindControls() {
    const sel = $("preset");
    for (const [k, v] of Object.entries(PRESETS)) sel.add(new Option(v.name, k));
    sel.onchange = () => this.applyPreset(sel.value);
    $("view").onchange = (e) => { this.view = e.target.value; this.buildView(); };
    const map = { t1: "c-t1", t2: "c-t2", w1: "c-w1", w2: "c-w2", pert: "c-pert", L1: "c-L1", L2: "c-L2", m1: "c-m1", m2: "c-m2", g: "c-g", speed: "c-speed", dur: "c-dur", trail: "c-trail", bright: "c-bright", tol: "c-tol" };
    this.inputs = map;
    for (const [k, id] of Object.entries(map)) {
      $(id).addEventListener("input", (e) => {
        this.ctl[k] = +e.target.value; this.showValues();
        if (["speed", "trail", "bright", "tol"].includes(k)) { if (k === "tol") this.recomputeMetrics(); this.render(); return; }
        $("preset").value = "custom"; $("preset-note").textContent = PRESETS.custom.note;
        if (k === "dur") return;
        this.restart(false);
      });
    }
    $("c-zero").onchange = (e) => { this.ctl.zero = e.target.checked; $("preset").value = "custom"; this.restart(false); };
    $("a-play").onclick = () => this.toggle();
    $("a-step").onclick = () => { this.playing = false; this.updatePlayBtn(); this.seek(this.t + this.sim.record); };
    $("a-reset").onclick = () => { this.playing = false; this.updatePlayBtn(); this.seek(0); };
    $("a-restart").onclick = () => this.restart(true);
    $("a-slow").onchange = (e) => { this.ctl.speed = e.target.checked ? -2 : 0; $("c-speed").value = this.ctl.speed; this.showValues(); };
    $("a-scrub").addEventListener("input", (e) => { this.playing = false; this.updatePlayBtn(); this.seek(+e.target.value / 1000 * this.ctl.dur); });
    $("a-full").onclick = () => { const v = $("arena-view"); if (document.fullscreenElement) document.exitFullscreen(); else v.requestFullscreen?.(); };
    $("g-log").onchange = (e) => { this.charts.sep.log = e.target.checked; this.drawCharts(true); };
  }
  speed() { return Math.pow(2, this.ctl.speed); }
  showValues() {
    const c = this.ctl;
    $("o-t1").textContent = c.t1 + "°"; $("o-t2").textContent = c.t2 + "°"; $("o-w1").textContent = c.w1; $("o-w2").textContent = c.w2;
    $("o-pert").textContent = c.zero ? "0°" : fmtDeg(Math.pow(10, c.pert)); $("c-pert").disabled = c.zero;
    $("o-L1").textContent = c.L1; $("o-L2").textContent = c.L2; $("o-m1").textContent = c.m1; $("o-m2").textContent = c.m2; $("o-g").textContent = c.g;
    const s = this.speed(); $("o-speed").textContent = s >= 1 ? s + "×" : "1/" + (1 / s) + "×";
    $("m-speed").textContent = s === 1 ? "" : (s < 1 ? `SLOW MOTION ${$("o-speed").textContent}` : `${$("o-speed").textContent} SPEED`);
    $("a-slow").checked = s < 1;
    $("o-dur").textContent = c.dur; $("o-trail").textContent = c.trail; $("o-bright").textContent = c.bright; $("o-tol").textContent = c.tol;
    $("m-delta").textContent = c.zero ? "0° (identical)" : fmtDeg(Math.pow(10, c.pert));
  }
  syncInputs() {
    for (const [k, id] of Object.entries(this.inputs)) $(id).value = this.ctl[k];
    $("c-zero").checked = this.ctl.zero; this.showValues();
  }
  applyPreset(k) {
    const p = PRESETS[k]; $("preset").value = k; $("preset-note").textContent = p.note;
    if (k !== "custom") Object.assign(this.ctl, { t1: p.t1, t2: p.t2, w1: p.w1, w2: p.w2, pert: p.pert, zero: p.zero, g: p.g, L1: 1, L2: 1, m1: 1, m2: 1 });
    this.syncInputs(); this.restart(false);
  }
  loadAngles(t1, t2) {   // from the Atlas
    Object.assign(this.ctl, { t1: Math.round(t1 * 2) / 2, t2: Math.round(t2 * 2) / 2, w1: 0, w2: 0, pert: -3, zero: false });
    $("preset").value = "custom"; $("preset-note").textContent = `Loaded from the Chaos Atlas: θ₁ ${this.ctl.t1}°, θ₂ ${this.ctl.t2}°.`;
    this.syncInputs(); this.restart(false);
  }

  // ------------------------------------------------------------ simulation
  restart(autoplay) {
    const c = this.ctl;
    this.p = sanitize({ m1: c.m1, m2: c.m2, L1: c.L1, L2: c.L2, g: c.g });
    const d = c.zero ? 0 : Math.pow(10, c.pert);
    this.delta = d;
    const a = [deg(c.t1), c.w1, deg(c.t2), c.w2], b = [deg(c.t1 + d), c.w1, deg(c.t2), c.w2];
    this.sim = new Simulation([...a, ...b], this.p, { record: 1 / 60, duration: c.dur });
    this.E0 = [energy(Float64Array.from(a), 0, this.p), energy(Float64Array.from(b), 0, this.p)];
    this.series = { sep: [], t1a: [], t2a: [], t1b: [], t2b: [], w1a: [], w2a: [], w1b: [], w2b: [], ea: [], eb: [] };
    this.done = 0; this.t = 0; this.maxSep = 0;
    this.buildView();
    this.ingest(); this.recomputeMetrics();
    this.playing = !!autoplay; this.updatePlayBtn(); this.render(); this.drawCharts(true);
  }
  ingest() {   // derive per-sample series for newly computed samples
    const s = this.sim, S = this.series, p = this.p;
    for (let j = this.done; j < s.count; j++) {
      const A = s.sample(j, 0), B = s.sample(j, 1), X = s.samples;
      const [xa, ya] = endpoint(X, A, p), [xb, yb] = endpoint(X, B, p);
      S.sep.push(Math.hypot(xa - xb, ya - yb));
      S.t1a.push(X[A] * 180 / Math.PI); S.t2a.push(X[A + 2] * 180 / Math.PI); S.t1b.push(X[B] * 180 / Math.PI); S.t2b.push(X[B + 2] * 180 / Math.PI);
      S.w1a.push(X[A + 1]); S.w2a.push(X[A + 3]); S.w1b.push(X[B + 1]); S.w2b.push(X[B + 3]);
      S.ea.push(energy(X, A, p)); S.eb.push(energy(X, B, p));
    }
    this.done = s.count;
  }
  recomputeMetrics() {
    const S = this.series, dt = this.sim.record, find = (thr) => { const i = S.sep.findIndex((v) => v >= thr); return i < 0 ? null : i * dt; };
    this.cross1 = find(0.01); this.horizon = find(this.ctl.tol / 100);
  }
  toggle() { if (this.t >= this.ctl.dur - 1e-6) this.seek(0); this.playing = !this.playing; this.updatePlayBtn(); }
  updatePlayBtn() { $("a-play").textContent = this.playing ? "❚❚ Pause" : "▶ Play"; $("a-play").setAttribute("aria-label", this.playing ? "Pause" : "Play"); }
  seek(t) {
    this.t = Math.max(0, Math.min(this.ctl.dur, t));
    this.sim.advanceTo(this.t, 4e6); this.ingest(); this.recomputeMetrics(); this.render(); this.drawCharts(true);
  }
  tick(dtReal) {
    // compute physics ahead of the playhead with a per-frame work budget (keeps the UI responsive)
    const ahead = Math.min(this.ctl.dur, this.t + 2 + 2 * this.speed());
    if (this.sim.tEnd < ahead) { this.sim.advanceTo(ahead, 60000); this.ingest(); this.recomputeMetrics(); }
    $("arena-computing").hidden = !(this.playing && this.sim.tEnd < this.t + 0.05 && this.sim.tEnd < this.ctl.dur);
    if (this.playing) {
      const nt = this.t + dtReal * this.speed();
      this.t = Math.min(nt, this.sim.tEnd, this.ctl.dur);
      if (this.t >= this.ctl.dur - 1e-6) { this.playing = false; this.updatePlayBtn(); }
    }
    this.render();
    this.drawCharts(false);
  }

  // ------------------------------------------------------------ views
  buildView() {
    const v = this.view, is2d = v === "sci";
    this.gl.hidden = is2d; this.c2.hidden = !is2d;
    if (this.stage) { this.rigA?.dispose(); this.rigB?.dispose(); this.trA?.dispose(); this.trB?.dispose(); }
    if (is2d) { this.resize(); return; }
    if (!this.stage) {
      const r = this.gl.getBoundingClientRect();
      this.stage = new Stage(this.gl, { width: Math.max(320, r.width), height: Math.max(180, r.height), quality: this.lowPower ? "low" : "high", pixelRatio: Math.min(window.devicePixelRatio || 1, this.lowPower ? 1 : 1.5) });
      makeLab(this.stage.scene);
      this.link = new Link(this.stage.scene);
    }
    const { L1, L2, m1, m2 } = this.p, side = v === "side", R = L1 + L2;
    const ox = side ? R * 1.15 : 0;
    this.rigA = new PendulumRig(this.stage.scene, { color: PALETTE.cyan, L1, L2, m1, m2, origin: [-ox, 0], z: 0 });
    this.rigB = new PendulumRig(this.stage.scene, { color: PALETTE.amber, L1, L2, m1, m2, origin: [ox, 0], z: side ? 0 : 0.03, ghost: v === "overlay", showMount: side });
    // A wider, B narrower and in front: when the paths coincide you see an amber core with cyan edges
    this.trA = new Trail(this.stage.scene, { color: PALETTE.cyan, max: 720, width: v === "trails" ? 0.05 : 0.04, z: -0.01 });
    this.trB = new Trail(this.stage.scene, { color: PALETTE.amber, max: 720, width: v === "trails" ? 0.022 : 0.018, z: 0.02 });
    const showRig = v !== "trails";
    this.rigA.setVisible(showRig, showRig); this.rigB.setVisible(showRig, showRig);
    this.link.visible = !side;
    this.stage.bloom && (this.stage.bloom.strength = v === "cinema" || v === "trails" ? 0.95 : 0.6);
    this.frameCamera();
    this.resize();
  }
  frameCamera(t = 0) {
    const R = this.p.L1 + this.p.L2, side = this.view === "side";
    const aspect = this.stage.width / this.stage.height;
    const needH = side ? (2 * R * 1.15 + 2 * R) / aspect * 1.2 : 2 * R * 1.25;
    const dist = Math.max(needH, 2 * R * 1.2) / (2 * Math.tan((this.stage.camera.fov * Math.PI) / 360));
    if (this.view === "cinema" && !this.reduced) {
      const a = Math.sin(t * 0.12) * 0.42, e = 0.12 + Math.sin(t * 0.07) * 0.06;
      this.stage.look(new THREE.Vector3(Math.sin(a) * dist * 0.85, -R * 0.35 + Math.sin(e) * dist * 0.4, Math.cos(a) * dist * 0.85), new THREE.Vector3(0, -R * 0.45, 0));
    } else this.stage.look(new THREE.Vector3(0, -R * 0.4, dist), new THREE.Vector3(0, -R * 0.42, 0));
  }
  resize() {
    const c = this.view === "sci" ? this.c2 : this.gl, r = c.getBoundingClientRect();
    if (r.width < 2) return;
    if (this.view === "sci") { const d = Math.min(2, devicePixelRatio || 1); this.c2.width = r.width * d; this.c2.height = r.height * d; }
    else if (this.stage && (Math.abs(this.stage.width - r.width) > 1 || Math.abs(this.stage.height - r.height) > 1)) { this.stage.setSize(r.width, r.height); this.frameCamera(this.t); }
    this.render(); this.drawCharts(true);
  }
  trailPts(i, rig) {
    const s = this.sim, p = this.p, n = Math.round(this.ctl.trail / s.record), jEnd = Math.min(s.count - 1, Math.floor(this.t / s.record));
    const pts = [];
    for (let j = Math.max(0, jEnd - n); j <= jEnd; j++) { const [x, y] = endpoint(s.samples, s.sample(j, i), p); pts.push([x + rig.origin.x, y + rig.origin.y]); }
    const cur = s.stateAt(this.t, i), [x, y] = endpoint(cur, 0, p); pts.push([x + rig.origin.x, y + rig.origin.y]);
    return pts;
  }
  render() {
    if (!this.sim) return;
    const s = this.sim, A = s.stateAt(this.t, 0), B = s.stateAt(this.t, 1), p = this.p;
    const [xa, ya] = endpoint(A, 0, p), [xb, yb] = endpoint(B, 0, p), sep = Math.hypot(xa - xb, ya - yb);
    const j = Math.min(this.series.sep.length - 1, Math.floor(this.t / s.record));
    let mx = 0; for (let i = 0; i <= j; i++) mx = Math.max(mx, this.series.sep[i]);
    // energy drift from the last computed physics sample (interpolated in-between states are not physical states)
    const drift = Math.max(Math.abs(this.series.ea[j] - this.E0[0]), Math.abs(this.series.eb[j] - this.E0[1]));
    $("m-time").textContent = this.t.toFixed(2) + " s"; $("m-sep").textContent = fmtLen(sep); $("m-max").textContent = fmtLen(mx);
    $("m-cross").textContent = this.cross1 != null && this.cross1 <= this.t ? `1 cm at ${this.cross1.toFixed(2)} s` : "—";
    $("m-horizon").textContent = this.horizon != null && this.horizon <= this.t ? `${this.ctl.tol} cm at ${this.horizon.toFixed(2)} s` : (this.delta === 0 ? "∞ (identical)" : "—");
    $("m-drift").textContent = drift < 1e-12 ? "< 1e-12 J" : drift.toExponential(1) + " J";
    $("a-scrub").value = Math.round(this.t / this.ctl.dur * 1000);
    if (this.view === "sci") return this.draw2d(A, B);
    this.rigA.set(A[0], A[2]); this.rigB.set(B[0], B[2]);
    const on = this.ctl.trail > 0; this.trA.visible = this.trB.visible = on;
    if (on) { this.trA.update(this.trailPts(0, this.rigA)); this.trB.update(this.trailPts(1, this.rigB)); this.trA.intensity = this.trB.intensity = 0.55 + 0.35 * this.ctl.bright * (this.view === "trails" ? 1.3 : 1); }
    if (this.view !== "side") this.link.set(this.rigA.tip(A[0], A[2]), this.rigB.tip(B[0], B[2]));
    if (this.view === "cinema") this.frameCamera(this.t);
    this.stage.render();
  }
  draw2d(A, B) {
    const c = this.c2, g = c.getContext("2d"), W = c.width, H = c.height, p = this.p, R = p.L1 + p.L2;
    const sc = Math.min(W, H) / (2 * R * 1.25), cx = W / 2, cy = H * 0.5 - R * 0.0 * sc + R * sc * 0.0 - H * 0.02;
    const X = (x) => cx + x * sc, Y = (y) => cy - y * sc;
    g.fillStyle = "#050816"; g.fillRect(0, 0, W, H);
    g.strokeStyle = "#141c3a"; g.lineWidth = 1;
    for (let v = -3; v <= 3; v += 0.25) { g.beginPath(); g.moveTo(X(v), 0); g.lineTo(X(v), H); g.stroke(); g.beginPath(); g.moveTo(0, Y(v)); g.lineTo(W, Y(v)); g.stroke(); }
    g.strokeStyle = "#2a3566"; g.beginPath(); g.arc(X(0), Y(0), R * sc, 0, 7); g.stroke();
    const dpr = devicePixelRatio || 1, bx = 20 * dpr, by = H - 20 * dpr;
    g.fillStyle = "#8a93ad"; g.font = `${12 * dpr}px system-ui`; g.fillText("1 m", bx + sc / 2 - 10 * dpr, by - 6 * dpr);
    g.strokeStyle = "#8a93ad"; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + sc, by); g.stroke(); g.lineWidth = 1;
    const drawTrail = (i, col) => {
      const pts = this.trailPts(i, { origin: { x: 0, y: 0 } }); if (pts.length < 2 || this.ctl.trail <= 0) return;
      for (let k = 1; k < pts.length; k++) { g.strokeStyle = col; g.globalAlpha = Math.min(1, this.ctl.bright) * (k / pts.length); g.lineWidth = 2; g.beginPath(); g.moveTo(X(pts[k - 1][0]), Y(pts[k - 1][1])); g.lineTo(X(pts[k][0]), Y(pts[k][1])); g.stroke(); }
      g.globalAlpha = 1;
    };
    drawTrail(0, CSS.cyan); drawTrail(1, CSS.amber);
    const arm = (S, col, w) => {
      const [x2, y2, x1, y1] = endpoint(S, 0, p);
      g.strokeStyle = "#dfe4ee"; g.lineWidth = w; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(x1), Y(y1)); g.lineTo(X(x2), Y(y2)); g.stroke();
      g.fillStyle = col; for (const [x, y] of [[x1, y1], [x2, y2]]) { g.beginPath(); g.arc(X(x), Y(y), (w > 3 ? 9 : 5.5) * (devicePixelRatio || 1), 0, 7); g.fill(); }
      return [x2, y2];
    };
    const eb = arm(B, CSS.amber, 4), ea = arm(A, CSS.cyan, 2);   // cyan drawn on top, slimmer, so both stay visible
    g.setLineDash([5, 4]); g.strokeStyle = "#f6f1e7"; g.beginPath(); g.moveTo(X(ea[0]), Y(ea[1])); g.lineTo(X(eb[0]), Y(eb[1])); g.stroke(); g.setLineDash([]);
    g.fillStyle = "#f6f1e7"; g.beginPath(); g.arc(X(0), Y(0), 5, 0, 7); g.fill();
  }
  drawCharts(force) {
    const now = performance.now();
    if (!force && now - (this.lastChart || 0) < 90) return;
    this.lastChart = now;
    const S = this.series, dt = this.sim.record, upto = Math.min(S.sep.length, Math.floor(this.t / dt) + 1), dur = this.ctl.dur;
    const ch = this.charts;
    for (const c of Object.values(ch)) { c.xMax = dur; c.playhead = this.t; }
    ch.sep.setSeries([{ ys: S.sep, dt, color: CSS.violet, upto, width: 1.8 }]);
    ch.sep.hlines = [{ y: this.ctl.tol / 100, color: "#ff5a6e", label: `${this.ctl.tol} cm tolerance` }];
    if (ch.sep.log) { ch.sep.yMin = 1e-9; ch.sep.yMax = 10; } else { ch.sep.yMin = 0; ch.sep.yMax = null; }
    ch.ang.setSeries([{ ys: S.t1a, dt, color: CSS.cyan, upto }, { ys: S.t2a, dt, color: CSS.cyan, upto, dash: [3, 3] }, { ys: S.t1b, dt, color: CSS.amber, upto }, { ys: S.t2b, dt, color: CSS.amber, upto, dash: [3, 3] }]);
    ch.vel.setSeries([{ ys: S.w1a, dt, color: CSS.cyan, upto }, { ys: S.w2a, dt, color: CSS.cyan, upto, dash: [3, 3] }, { ys: S.w1b, dt, color: CSS.amber, upto }, { ys: S.w2b, dt, color: CSS.amber, upto, dash: [3, 3] }]);
    ch.en.setSeries([{ ys: S.ea, dt, color: CSS.cyan, upto }, { ys: S.eb, dt, color: CSS.amber, upto, dash: [4, 3] }]);
    const e0 = this.E0[0], spread = Math.max(1e-6, Math.abs(e0) * 1e-3, Math.abs(this.E0[1] - e0) * 2);
    ch.en.yMin = Math.min(e0, this.E0[1]) - spread; ch.en.yMax = Math.max(e0, this.E0[1]) + spread;
    for (const c of Object.values(ch)) c.draw();
  }
}
