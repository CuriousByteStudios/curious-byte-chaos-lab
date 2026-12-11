// Curious Byte cinematic engine: shared state, data access and 2D overlay helpers.
// Deterministic: every frame is a pure function of (video, T). No wall-clock time, no randomness without a seed.
import { Stage, makeLab, PendulumRig, Trail, Ensemble, Link, Ring, THREE, PALETTE, CSS } from "../app/js/render3d.js";
export { Stage, makeLab, PendulumRig, Trail, Ensemble, Link, Ring, THREE, PALETTE, CSS };

export const E = {};   // engine state: W, H, V (vertical), ctx, stage, data, timeline, cfg

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const easeIn = (x) => Math.pow(clamp(x), 3);
export const ramp = (t, a, b) => ease((t - a) / Math.max(1e-6, b - a));
export const lerp = (a, b, u) => a + (b - a) * u;
export const vec = (x, y, z) => new THREE.Vector3(x, y, z);
export const D2R = Math.PI / 180;

// ------------------------------------------------------------------ data loading
export async function loadData(base) {
  const get = async (u) => { for (let k = 0; ; k++) { try { const r = await fetch(base + u); if (r.ok) return r; throw new Error(r.status); } catch (e) { if (k >= 4) throw e; await new Promise((q) => setTimeout(q, 400 * (k + 1))); } } };
  const j = (u) => get(u).then((r) => r.json());
  const b = (u) => get(u).then((r) => r.arrayBuffer()).then((x) => new Float32Array(x));
  const img = (u) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = base + u; });
  const [meta, hero, ens, sweep, regular, solvers, picks, lorenz] = await Promise.all([
    j("meta.json"), b("hero.bin"), b("ensemble.bin"), j("sweep.json"), j("regular.json"), j("solvers.json"), j("atlas_picks.json"), j("lorenz.json")]);
  const atlas = {};
  for (const k of ["ftle_T5", "ftle_T10", "ftle_T20", "ftle_T30"]) atlas[k] = await img(`atlas_${k}.png`);
  return { meta, hero, ens, sweep, regular, solvers, picks, lorenz, atlas };
}

// hero state at sim time t: [a1, a2, b1, b2] (angles only), linear interpolation of 240 Hz samples
export function hero(t) {
  const H = E.data.hero, m = E.data.meta.hero, f = clamp(t / m.dt, 0, m.n - 1), i = Math.floor(f), u = f - i, j = Math.min(i + 1, m.n - 1);
  const g = (k) => H[i * 8 + k] * (1 - u) + H[j * 8 + k] * u;
  return [g(0), g(2), g(4), g(6)];
}
export function tipOf(t1, t2, ox = 0, oy = 0) { return [ox + Math.sin(t1) + Math.sin(t2), oy - Math.cos(t1) - Math.cos(t2)]; }
// trail points of hero pendulum k (0 = A, 1 = B) over [t - len, t]
export function heroTrail(t, len, k, ox = 0, oy = 0, step = 2) {
  const H = E.data.hero, m = E.data.meta.hero, pts = [];
  const i1 = Math.min(m.n - 1, Math.floor(t / m.dt)), i0 = Math.max(0, Math.floor((t - len) / m.dt));
  for (let i = i0; i <= i1; i += step) pts.push(tipOf(H[i * 8 + 4 * k], H[i * 8 + 4 * k + 2], ox, oy));
  const s = hero(t); pts.push(tipOf(s[2 * k], s[2 * k + 1], ox, oy));
  return pts;
}
export function heroSep(t) { const s = hero(t), a = tipOf(s[0], s[1]), b = tipOf(s[2], s[3]); return Math.hypot(a[0] - b[0], a[1] - b[1]); }

// ensemble member i angles at sim time t (60 Hz)
export function ensAt(i, t) {
  const m = E.data.meta.ensemble, X = E.data.ens, f = clamp(t / m.dt, 0, m.nt - 1), k = Math.floor(f), u = f - k, k2 = Math.min(k + 1, m.nt - 1);
  const o = (i * m.nt) * 2;
  return [X[o + 2 * k] * (1 - u) + X[o + 2 * k2] * u, X[o + 2 * k + 1] * (1 - u) + X[o + 2 * k2 + 1] * u];
}
// generic 60 Hz [th1, th2] array access
export function arrAt(arr, t, dt = 1 / 60) {
  const f = clamp(t / dt, 0, arr.length - 1), k = Math.floor(f), u = f - k, k2 = Math.min(k + 1, arr.length - 1);
  return [arr[k][0] * (1 - u) + arr[k2][0] * u, arr[k][1] * (1 - u) + arr[k2][1] * u];
}
export function seriesAt(arr, t, dt = 1 / 60) { const f = clamp(t / dt, 0, arr.length - 1), k = Math.floor(f), u = f - k; return arr[k] * (1 - u) + arr[Math.min(k + 1, arr.length - 1)] * u; }

// ------------------------------------------------------------------ 2D overlay helpers (drawn on the output canvas)
export const FONT = { sans: '"SF Pro Display", "Helvetica Neue", Helvetica, Arial, sans-serif', mono: '"SF Mono", Menlo, Consolas, monospace' };
export function text(str, x, y, o = {}) {
  const c = E.ctx, s = (o.size ?? 40) * E.S;
  c.save();
  c.globalAlpha = o.alpha ?? 1;
  c.font = `${o.weight ?? 600} ${s}px ${o.mono ? FONT.mono : FONT.sans}`;
  c.textAlign = o.align ?? "center"; c.textBaseline = o.base ?? "middle";
  if (o.letter) c.letterSpacing = `${o.letter * E.S}px`;
  if (o.glow) { c.shadowColor = o.glowColor ?? o.color ?? "#22e3f0"; c.shadowBlur = o.glow * E.S; }
  if (o.stroke) { c.lineWidth = o.stroke * E.S; c.strokeStyle = "rgba(5,8,22,0.85)"; c.lineJoin = "round"; c.strokeText(str, x, y); }
  c.fillStyle = o.color ?? CSS.white; c.fillText(str, x, y);
  if (o.glow && o.double) c.fillText(str, x, y);
  c.restore();
  return c.measureText ? s : 0;
}
export function measure(str, o = {}) {
  const c = E.ctx; c.save(); c.font = `${o.weight ?? 600} ${(o.size ?? 40) * E.S}px ${o.mono ? FONT.mono : FONT.sans}`;
  if (o.letter) c.letterSpacing = `${o.letter * E.S}px`;
  const w = c.measureText(str).width; c.restore(); return w;
}
export function panel(x, y, w, h, o = {}) {
  const c = E.ctx; c.save(); c.globalAlpha = o.alpha ?? 1;
  c.fillStyle = o.fill ?? "rgba(9,14,34,0.72)"; c.strokeStyle = o.stroke ?? "rgba(120,140,200,0.28)"; c.lineWidth = (o.lw ?? 1.5) * E.S;
  const r = (o.r ?? 14) * E.S; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); c.stroke(); c.restore();
}
export function line(pts, o = {}) {
  const c = E.ctx; if (pts.length < 2) return; c.save(); c.globalAlpha = o.alpha ?? 1; c.strokeStyle = o.color ?? CSS.white; c.lineWidth = (o.width ?? 2) * E.S;
  c.lineJoin = c.lineCap = "round"; if (o.dash) c.setLineDash(o.dash.map((d) => d * E.S)); if (o.glow) { c.shadowColor = o.color; c.shadowBlur = o.glow * E.S; }
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.stroke(); c.restore();
}
export function dot(x, y, r, color, o = {}) { const c = E.ctx; c.save(); c.globalAlpha = o.alpha ?? 1; c.fillStyle = color; if (o.glow) { c.shadowColor = color; c.shadowBlur = o.glow * E.S; } c.beginPath(); c.arc(x, y, r * E.S, 0, 7); c.fill(); c.restore(); }
export function fill(color, alpha = 1) { const c = E.ctx; c.save(); c.globalAlpha = alpha; c.fillStyle = color; c.fillRect(0, 0, E.W, E.H); c.restore(); }
export function vignette(k = 0.55) {
  const c = E.ctx, g = c.createRadialGradient(E.W / 2, E.H / 2, Math.min(E.W, E.H) * 0.35, E.W / 2, E.H / 2, Math.hypot(E.W, E.H) * 0.62);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${k})`); c.fillStyle = g; c.fillRect(0, 0, E.W, E.H);
}
// subtle deterministic film grain (seeded by frame index)
export function grain(frame, amt = 0.035) {
  if (!E.grain) {
    const n = 256, cv = new OffscreenCanvas(n, n), g = cv.getContext("2d"), id = g.createImageData(n, n);
    let s = 1234567; const r = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let i = 0; i < n * n; i++) { const v = r() * 255; id.data.set([v, v, v, 255], 4 * i); }
    g.putImageData(id, 0, 0); E.grain = cv;
  }
  const c = E.ctx; c.save(); c.globalAlpha = amt; c.globalCompositeOperation = "overlay";
  const ox = (frame * 73) % 256, oy = (frame * 151) % 256; c.translate(-ox, -oy);
  c.fillStyle = c.createPattern(E.grain, "repeat"); c.fillRect(0, 0, E.W + 256, E.H + 256); c.restore();
}
// project a world point to screen pixels
export function project(v) { const p = v.clone().project(E.stage.camera); return [(p.x + 1) / 2 * E.W, (1 - p.y) / 2 * E.H]; }

// log-scale chart drawn into a rect; series: {ys, dt, color, upto(t), width, dash, glow}
export function chart(x, y, w, h, o) {
  const c = E.ctx, S = E.S;
  const lo = o.yMin, hi = o.yMax, t0 = o.xMin ?? 0, t1 = o.xMax;
  const fx = (t) => x + (t - t0) / (t1 - t0) * w;
  const fy = o.log ? (v) => y + h - (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo)) * h : (v) => y + h - (v - lo) / (hi - lo) * h;
  c.save(); c.globalAlpha = o.alpha ?? 1;
  if (o.panel !== false) panel(x - 70 * S, y - 46 * S, w + 100 * S, h + 100 * S, { alpha: 0.9 * (o.alpha ?? 1) });
  c.font = `500 ${(o.tick ?? 18) * S}px ${FONT.sans}`; c.fillStyle = "#8a93ad"; c.strokeStyle = "rgba(90,105,160,0.25)"; c.lineWidth = S;
  c.textAlign = "right"; c.textBaseline = "middle";
  const yt = o.log ? (() => { const a = []; for (let e = Math.round(Math.log10(lo)); e <= Math.round(Math.log10(hi)); e++) a.push(10 ** e); return a; })() : o.yTicks;
  for (const v of yt) { const yy = fy(v); c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy); c.stroke(); c.fillText(o.yFmt ? o.yFmt(v) : String(v), x - 10 * S, yy); }
  c.textAlign = "center"; c.textBaseline = "top";
  for (const v of o.xTicks) { const xx = fx(v); c.beginPath(); c.moveTo(xx, y); c.lineTo(xx, y + h); c.stroke(); c.fillText(o.xFmt ? o.xFmt(v) : String(v), xx, y + h + 8 * S); }
  if (o.xLabel) { c.fillText(o.xLabel, x + w / 2, y + h + 32 * S); }
  if (o.title) { c.textAlign = "left"; c.fillStyle = CSS.white; c.font = `600 ${(o.titleSize ?? 22) * S}px ${FONT.sans}`; c.fillText(o.title, x - 50 * S, y - 36 * S); }
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  for (const b of o.bands ?? []) { c.fillStyle = b.color; c.beginPath(); b.xs.forEach((xx, i) => (i ? c.lineTo(fx(xx), fy(b.hi[i])) : c.moveTo(fx(xx), fy(b.hi[i])))); for (let i = b.xs.length - 1; i >= 0; i--) c.lineTo(fx(b.xs[i]), fy(b.lo[i])); c.closePath(); c.fill(); }
  for (const hl of o.hlines ?? []) { c.strokeStyle = hl.color; c.lineWidth = 2 * S; c.setLineDash([10 * S, 7 * S]); c.beginPath(); c.moveTo(x, fy(hl.y)); c.lineTo(x + w, fy(hl.y)); c.stroke(); c.setLineDash([]);
    if (hl.label) { c.fillStyle = hl.color; c.textAlign = "right"; c.textBaseline = "bottom"; c.font = `600 ${(o.tick ?? 18) * S}px ${FONT.sans}`; c.fillText(hl.label, x + w - 8 * S, fy(hl.y) - 6 * S); } }
  for (const vl of o.vlines ?? []) { c.strokeStyle = vl.color; c.lineWidth = 2 * S; c.setLineDash([6 * S, 6 * S]); c.beginPath(); c.moveTo(fx(vl.x), y); c.lineTo(fx(vl.x), y + h); c.stroke(); c.setLineDash([]);
    if (vl.label) { c.fillStyle = vl.color; c.textAlign = "left"; c.textBaseline = "top"; c.font = `600 ${(o.tick ?? 18) * S}px ${FONT.sans}`; c.fillText(vl.label, fx(vl.x) + 8 * S, y + 8 * S); } }
  for (const s of o.series) {
    c.strokeStyle = s.color; c.lineWidth = (s.width ?? 3) * S; c.lineJoin = "round"; if (s.dash) c.setLineDash(s.dash.map((d) => d * S)); else c.setLineDash([]);
    if (s.glow) { c.shadowColor = s.color; c.shadowBlur = s.glow * S; } else c.shadowBlur = 0;
    c.globalAlpha = (o.alpha ?? 1) * (s.alpha ?? 1);
    c.beginPath(); let pen = false; const xs = s.xs, n = s.ys.length;
    for (let i = 0; i < n; i++) {
      const tx = xs ? xs[i] : i * s.dt; if (s.upto != null && tx > s.upto) break;
      const v = s.ys[i]; if (v == null || (o.log && v <= 0)) { pen = false; continue; }
      const px = fx(tx), py = fy(Math.max(o.log ? lo * 0.5 : -1e9, v)); if (!pen) { c.moveTo(px, py); pen = true; } else c.lineTo(px, py);
    }
    c.stroke();
    if (s.head && s.upto != null) { const i = Math.min(n - 1, Math.floor(s.upto / s.dt)); const v = s.ys[i]; if (v > 0 || !o.log) { c.shadowBlur = 14 * S; c.fillStyle = s.color; c.beginPath(); c.arc(fx(s.upto), fy(v), 6 * S, 0, 7); c.fill(); } }
  }
  c.setLineDash([]); c.shadowBlur = 0; c.globalAlpha = o.alpha ?? 1;
  for (const p of o.points ?? []) { c.fillStyle = p.color; c.shadowColor = p.color; c.shadowBlur = 12 * S; c.beginPath(); c.arc(fx(p.x), fy(p.y), (p.r ?? 7) * S, 0, 7); c.fill(); c.shadowBlur = 0;
    if (p.label) { c.fillStyle = p.labelColor ?? CSS.white; c.font = `600 ${(o.tick ?? 18) * S}px ${FONT.sans}`; c.textAlign = p.align ?? "left"; c.textBaseline = "bottom"; c.fillText(p.label, fx(p.x) + (p.dx ?? 10) * S, fy(p.y) + (p.dy ?? -8) * S); } }
  if (o.playhead != null) { c.strokeStyle = "rgba(246,241,231,0.8)"; c.lineWidth = 2 * S; c.beginPath(); c.moveTo(fx(o.playhead), y); c.lineTo(fx(o.playhead), y + h); c.stroke(); }
  c.restore();
  return { fx, fy };
}

export function fmtLen(m) {
  if (m >= 1) return m.toFixed(2) + " m";
  if (m >= 0.01) return (m * 100).toFixed(1) + " cm";
  if (m >= 0.001) return (m * 1000).toFixed(1) + " mm";
  return (m * 1000).toFixed(3) + " mm";
}

// ------------------------------------------------------------------ scene timing helpers
export function lineTimes(sc) { return sc.lines.map((l) => ({ a: l.t0, b: l.t0 + l.d, sents: l.sents.map((s) => ({ a: l.t0 + s[0], b: l.t0 + s[0] + s[1], text: s[2] })) })); }
export function sceneById(id) { return E.timeline.scenes.find((s) => s.id === id); }

// burned-in captions for vertical videos (Shorts are often watched muted)
export function captions(T, y) {
  const cue = E.timeline.cues.findLast((c) => T >= c.a && T < c.b + 0.05);   // newest cue wins at boundaries
  if (!cue) return;
  const words = cue.text.split(" "), maxW = E.W * 0.86, lines = [], o = { size: 54, weight: 800 };
  let cur = "";
  for (const w of words) { const t = cur ? cur + " " + w : w; if (measure(t, o) > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  lines.push(cur);
  const p = clamp((T - cue.a) / 0.18), sc = 0.92 + 0.08 * easeOut(p);
  const c = E.ctx; c.save(); c.translate(E.W / 2, y); c.scale(sc, sc);
  // word-by-word highlight (approximate, proportional to characters)
  const frac = clamp((T - cue.a) / Math.max(0.3, cue.b - cue.a)), total = cue.text.length;
  let done = 0;
  lines.forEach((ln, k) => {
    const yy = (k - (lines.length - 1) / 2) * 66 * E.S;
    const lw = measure(ln, o); let x = -lw / 2;
    for (const w of ln.split(" ")) {
      const ww = measure(w + " ", o), lit = done / total <= frac;
      c.font = `800 ${54 * E.S}px ${FONT.sans}`; c.textAlign = "left"; c.textBaseline = "middle";
      c.lineWidth = 9 * E.S; c.strokeStyle = "rgba(4,6,16,0.9)"; c.lineJoin = "round"; c.strokeText(w, x, yy);
      c.fillStyle = lit ? "#ffffff" : "rgba(255,255,255,0.55)"; if (lit && /\d/.test(w)) c.fillStyle = CSS.amber;
      c.fillText(w, x, yy); x += ww; done += w.length + 1;
    }
  });
  c.restore();
}
