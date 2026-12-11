// Scene library. Every pendulum position comes from production/data (simulation output). Overlays are 2D canvas.
import { E, THREE, PALETTE, CSS, clamp, ease, easeOut, easeIn, ramp, lerp, vec, D2R, hero, heroTrail, heroSep, tipOf, ensAt, arrAt, seriesAt,
  text, measure, panel, line, dot, fill, project, chart, fmtLen, lineTimes, captions, sceneById } from "./core.js";

const DEG = Math.PI / 180, START = [120 * DEG, -10 * DEG], VALID = 16.9;
const H0 = () => E.data.meta.hero;

// ------------------------------------------------------------------ camera + rig helpers
function fitCam(cx, cy, wm, hm, { yaw = 0, pitch = 0, fov = 30, z = 0, tx = null, ty = null } = {}) {
  const tan = Math.tan(fov * D2R / 2), aspect = E.W / E.H, dist = Math.max(hm / (2 * tan), wm / (2 * tan * aspect));
  E.stage.scene.fog.near = dist * 0.75; E.stage.scene.fog.far = dist * 2.4;   // fog scales with camera distance
  E.stage.look(vec(cx + Math.sin(yaw) * Math.cos(pitch) * dist, cy + Math.sin(pitch) * dist, z + Math.cos(yaw) * Math.cos(pitch) * dist), vec(tx ?? cx, ty ?? cy, z), fov);
}
function place(rig, x, y, t1, t2) { rig.group.visible = true; rig.group.position.set(x, y, rig.z); rig.origin.set(x, y, rig.z); rig.set(t1, t2); }
function heroPair(simT, { mode = "overlay", ox = 2.3, trail = 3, trailI = 1, ghost = true, link = true } = {}) {
  const s = hero(simT), side = mode === "side";
  const ax = side ? -ox : 0, bx = side ? ox : 0;
  place(E.rigA, ax, 0, s[0], s[1]);
  const rb = side || !ghost ? E.rigB : E.rigBghost; place(rb, bx, 0, s[2], s[3]);
  if (trail > 0) {
    E.trA.visible = E.trB.visible = true;
    E.trA.update(heroTrail(simT, trail, 0, ax, 0)); E.trB.update(heroTrail(simT, trail, 1, bx, 0));
    E.trA.intensity = E.trB.intensity = 0.95 * trailI;
  }
  const a = tipOf(s[0], s[1], ax, 0), b = tipOf(s[2], s[3], bx, 0);
  if (link && !side) { E.link.visible = true; E.link.set(vec(a[0], a[1], 0), vec(b[0], b[1], 0.03)); }
  return { a, b, sep: Math.hypot(a[0] - b[0] + (bx - ax) * 0, a[1] - b[1]), sepTrue: heroSep(simT) };
}
function setTrail(tr, pts, i = 0.95) { tr.visible = true; tr.update(pts); tr.intensity = i; }
const fmtT = (t) => `${t.toFixed(2)} s`;
function tag(str, x, y, o = {}) { text(str, x, y, { size: 22, weight: 700, letter: 3, color: o.color ?? "#8a93ad", align: o.align ?? "left", alpha: o.alpha ?? 1 }); }
function sub(str, y, o = {}) { text(str, E.W / 2, y, { size: o.size ?? 26, weight: 500, color: o.color ?? "#aab3cc", alpha: o.alpha ?? 1 }); }
function big(str, x, y, o = {}) { text(str, x, y, { size: o.size ?? 96, weight: 800, letter: o.letter ?? 2, color: o.color ?? CSS.white, glow: o.glow ?? 24, glowColor: o.glowColor, alpha: o.alpha ?? 1, align: o.align ?? "center" }); }
function lineAt(sc, i) { return sc.lines[i] ? { a: sc.lines[i].t0, b: sc.lines[i].t0 + sc.lines[i].d } : { a: 1e9, b: 1e9 }; }
function flash(t, at, k = 0.55, len = 0.35) { if (t >= at && t < at + len) fill("#ffffff", k * (1 - (t - at) / len)); }

// magnified schematic of the initial angle difference (Effect 1)
function angleInset(cx, cy, r, alpha = 1, o = {}) {
  if (alpha <= 0) return;
  const c = E.ctx, S = E.S; c.save(); c.globalAlpha = alpha;
  c.fillStyle = "rgba(6,10,26,0.88)"; c.strokeStyle = "rgba(246,241,231,0.55)"; c.lineWidth = 3 * S;
  c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); c.stroke();
  c.beginPath(); c.arc(cx, cy, r, 0, 7); c.clip();
  // grid
  c.strokeStyle = "rgba(60,80,140,0.35)"; c.lineWidth = S;
  for (let k = -6; k <= 6; k++) { c.beginPath(); c.moveTo(cx + k * r / 6, cy - r); c.lineTo(cx + k * r / 6, cy + r); c.stroke(); c.beginPath(); c.moveTo(cx - r, cy + k * r / 6); c.lineTo(cx + r, cy + k * r / 6); c.stroke(); }
  const px = cx - r * 0.45, py = cy + r * 0.45, L = r * 1.2, ex = (o.exag ?? 6) * DEG;
  const dirA = 120 * DEG, dirB = dirA + ex;   // screen: theta from downward vertical, CCW
  const P = (th) => [px + Math.sin(th) * L, py + Math.cos(th) * L];   // screen y points down; physical y = -cos(theta)
  const [ax, ay] = P(dirA), [bx, by] = P(dirB);
  c.setLineDash([8 * S, 6 * S]); c.strokeStyle = "rgba(246,241,231,0.35)"; c.lineWidth = 2 * S; c.beginPath(); c.moveTo(px, py); c.lineTo(px, py + r * 0.5); c.stroke(); c.setLineDash([]);
  c.lineCap = "round"; c.shadowBlur = 16 * S;
  c.strokeStyle = CSS.cyan; c.shadowColor = CSS.cyan; c.lineWidth = 7 * S; c.beginPath(); c.moveTo(px, py); c.lineTo(ax, ay); c.stroke();
  c.strokeStyle = CSS.amber; c.shadowColor = CSS.amber; c.lineWidth = 7 * S; c.beginPath(); c.moveTo(px, py); c.lineTo(bx, by); c.stroke();
  c.shadowBlur = 0; c.fillStyle = "#e8ecf4"; c.beginPath(); c.arc(px, py, 10 * S, 0, 7); c.fill();
  // arc between rods
  c.strokeStyle = CSS.white; c.lineWidth = 2.5 * S; c.beginPath();
  const ra = L * 0.72, ca = Math.atan2(Math.cos(dirA), Math.sin(dirA)), cb = Math.atan2(Math.cos(dirB), Math.sin(dirB)); c.arc(px, py, ra, Math.min(ca, cb), Math.max(ca, cb)); c.stroke();
  c.restore();
  const lx = px + Math.sin(dirA + ex / 2) * L * 0.8, ly = py + Math.cos(dirA + ex / 2) * L * 0.8;
  text("0.001°", cx + r * 0.25, cy - r * 0.62, { size: o.size ?? 54, weight: 800, color: CSS.amber, glow: 18, alpha });
  text("angle exaggerated for visibility · not to scale", cx, cy + r + 30 * S, { size: o.note ?? 19, weight: 500, color: "#aab3cc", alpha });
  return [lx, ly];
}

// separation meter: log bar from 1 µm to 3 m (Effect 5)
function sepMeter(x, y, w, sep, o = {}) {
  const S = E.S, lo = -6, hi = Math.log10(3), u = clamp((Math.log10(Math.max(sep, 1e-7)) - lo) / (hi - lo)), a = o.alpha ?? 1;
  panel(x - 24 * S, y - 112 * S, w + 48 * S, 190 * S, { alpha: a });
  tag("TIP-TO-TIP SEPARATION", x, y - 84 * S, { alpha: a });
  text(fmtLen(sep), x, y - 38 * S, { size: o.size ?? 48, weight: 800, mono: true, align: "left", color: sep > 0.1 ? CSS.red : CSS.white, alpha: a });
  const c = E.ctx; c.save(); c.globalAlpha = a;
  const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, "#22e3f0"); g.addColorStop(0.6, "#8b5cf6"); g.addColorStop(1, "#ff5a6e");
  c.fillStyle = "rgba(255,255,255,0.08)"; c.fillRect(x, y, w, 14 * S); c.fillStyle = g; c.shadowColor = "#8b5cf6"; c.shadowBlur = 14 * S; c.fillRect(x, y, w * u, 14 * S); c.shadowBlur = 0;
  c.font = `500 ${15 * S}px ${'"SF Pro Display", Helvetica, sans-serif'}`; c.fillStyle = "#8a93ad"; c.textAlign = "center";
  for (const [v, l] of [[1e-6, "1 µm"], [1e-4, "0.1 mm"], [1e-2, "1 cm"], [1, "1 m"]]) { const xx = x + (Math.log10(v) - lo) / (hi - lo) * w; c.fillRect(xx, y + 16 * S, 1.5 * S, 8 * S); c.fillText(l, xx, y + 42 * S); }
  c.restore();
}

function hud(lines, x, y, o = {}) {   // [[label, value, color]]
  const S = E.S; let yy = y;
  for (const [l, v, col] of lines) { tag(l, x, yy, { align: o.align ?? "left" }); text(v, x, yy + 36 * S, { size: o.size ?? 38, weight: 700, mono: true, align: o.align ?? "left", color: col ?? CSS.white }); yy += (o.step ?? 92) * S; }
}

function callout(str, x, y, t, at, o = {}) {
  const a = ramp(t, at, at + 0.25) * (1 - ramp(t, at + (o.hold ?? 2.4), at + (o.hold ?? 2.4) + 0.4));
  if (a <= 0) return;
  const S = E.S, dx = (o.dx ?? 120) * S, dy = (o.dy ?? -90) * S;
  line([[x, y], [x + dx * 0.6, y + dy], [x + dx, y + dy]], { color: o.color ?? CSS.white, width: 2, alpha: a });
  dot(x, y, 6, o.color ?? CSS.white, { alpha: a, glow: 12 });
  text(str, x + dx + 10 * S, y + dy, { size: o.size ?? 30, weight: 700, align: "left", color: o.color ?? CSS.white, alpha: a, stroke: 6 });
}

// paper card with a hand-drawn host (Byte & Logic cameo, existing doodle sprites)
function hostCard(spk, x, y, h, t, sc, o = {}) {
  const S = E.S, w = h * 0.82, c = E.ctx, a = o.alpha ?? 1; if (a <= 0) return;
  c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate((o.tilt ?? -2) * DEG);
  c.shadowColor = "rgba(0,0,0,0.5)"; c.shadowBlur = 24 * S; c.fillStyle = "#f4efe3"; c.fillRect(-w / 2, -h / 2, w, h); c.shadowBlur = 0;
  // mouth from the speech envelope of the line being spoken by this host
  let mouth = 0, speaking = false;
  for (const l of sc.lines) if (l.spk === spk && t >= l.t0 && t < l.t0 + l.d) { const e = l.env[Math.min(l.env.length - 1, Math.floor((t - l.t0) * 60))] ?? 0; mouth = e > 0.6 ? 3 : e > 0.35 ? 2 : e > 0.12 ? 1 : 0; speaking = true; }
  const blink = (Math.floor(t * 10) % 37) === 0;
  const im = E.sprites[`${spk}_${blink ? "closed" : "open"}_${mouth}`];
  if (im) { const ih = h * 0.86, iw = ih * im.width / im.height; c.drawImage(im, -iw / 2, -h / 2 + h * 0.04, iw, ih); }
  c.fillStyle = spk === "byte" ? "#1aa89c" : "#c8861a"; c.font = `700 ${h * 0.085}px ${'"SF Pro Display", Helvetica, sans-serif'}`; c.textAlign = "center";
  c.fillText(spk === "byte" ? "BYTE" : "LOGIC", 0, h / 2 - h * 0.05);
  c.restore();
  return speaking;
}

// ------------------------------------------------------------------ EPISODE SCENES
const SCENES = {};

SCENES.cold = (t, sc) => {
  const L = lineTimes(sc), cut = L[2].b + 0.3, S = E.S;
  if (t < cut) {
    const s0 = [START[0], START[1]], sB = [START[0] + 0.001 * DEG, START[1]];
    place(E.rigA, -1.15, 0, ...s0); place(E.rigB, 1.15, 0, ...sB);
    const u = t / cut;
    if (t < L[1].a) {   // establishing push-in
      const k = easeOut(t / L[1].a);
      fitCam(0, -0.2, lerp(7.5, 5.2, k), 3, { yaw: lerp(0.28, 0.12, k), pitch: lerp(0.12, 0.05, k), fov: 28 });
    } else {            // macro on pendulum B's pivot
      const k = ease((t - L[1].a) / 1.2);
      fitCam(lerp(0, 1.45, k), lerp(-0.2, 0.25, k), lerp(5.2, 1.5, k), 1.0, { yaw: lerp(0.12, -0.18, k), pitch: 0.05, fov: lerp(28, 22, k) });
    }
    E.draw3d();
    const ia = ramp(t, L[1].a + 0.5, L[1].a + 1.1);
    angleInset(E.W * 0.27, E.H * 0.5, 240 * S, ia);
    if (t < L[1].a) { tag("PENDULUM A", project(vec(-1.15, 0.45, 0))[0], project(vec(-1.15, 0.45, 0))[1], { align: "center", color: CSS.cyan, alpha: ramp(t, 1.5, 2.2) }); tag("PENDULUM B", project(vec(1.15, 0.45, 0))[0], project(vec(1.15, 0.45, 0))[1], { align: "center", color: CSS.amber, alpha: ramp(t, 1.8, 2.5) }); }
    return;
  }
  // hard cut to the actual divergence (validated interval), real time
  const simT = VALID - (sc.dur - t);
  fitCam(0, -0.15, 10.2, 5, { yaw: 0.06 * Math.sin(t * 0.3), pitch: 0.06, fov: 30 });
  heroPair(simT, { mode: "side", ox: 2.4, trail: 3.5 });
  E.stage.bloom.strength = 0.7;
  E.draw3d();
  tag(`SIMULATION · REAL TIME · t = ${simT.toFixed(1)} s`, 60 * S, 60 * S);
  text("Started 0.001° apart.", E.W / 2, E.H - 70 * S, { size: 30, weight: 600, color: "#cfd4e4", alpha: ramp(t, cut + 0.6, cut + 1.2) });
  flash(t, cut, 0.25, 0.2);
};

SCENES.title = (t, sc) => {
  const S = E.S, simT = Math.min(VALID, 2 + t * 2.2);
  fitCam(0, -0.1, 6.5, 4.5, { yaw: -0.25 + t * 0.06, pitch: 0.08, fov: 30 });
  setTrail(E.trA, heroTrail(simT, simT, 0), 1.0); setTrail(E.trB, heroTrail(simT, simT, 1), 1.0);
  E.stage.bloom.strength = 0.85; E.lab.visible = true;
  E.draw3d();
  fill("#050816", 0.35);
  const rev = easeOut((t - 0.4) / 1.6);
  const c = E.ctx; c.save(); c.beginPath(); c.rect(0, 0, E.W * rev, E.H); c.clip();
  tag("CURIOUS BYTE PRESENTS", E.W / 2, E.H * 0.36, { align: "center", color: CSS.cyan });
  big("CAN WE PREDICT CHAOS?", E.W / 2, E.H * 0.47, { size: 112, letter: 6, glow: 30, glowColor: "#22e3f0" });
  c.restore();
  text("Same physics. Different futures.", E.W / 2, E.H * 0.58, { size: 38, weight: 500, color: CSS.amber, alpha: ramp(t, 2.0, 2.8), glow: 10 });
};

function explode(rig, k) {
  const p = rig.parts;
  rig.mount.position.set(0, 0.9 * k, 0);
  p.rod1.position.set(-0.55 * k, 0.15 * k, 0.4 * k);
  p.bob1.position.set(0.7 * k, -1 - 0.2 * k, 0.3 * k);
  rig.arm2.position.set(-0.25 * k, -1 - 0.7 * k, -0.2 * k);
  p.bob2.position.set(0.9 * k, -1 - 0.5 * k, 0.2 * k);
}
SCENES.build = (t, sc) => {
  const S = E.S, L = [0, 1, 2, 3, 4].map((i) => lineAt(sc, i));
  const k = 1 - easeOut((t - 0.3) / Math.max(1, L[0].b - 0.3));
  // duplicate and pose
  const dup = ramp(t, L[3].a - 0.2, L[3].a + 1.6), pose = ramp(t, L[4].a, L[4].b + 0.4);
  const th1 = pose * START[0], th2 = pose * START[1];
  place(E.rigA, lerp(0, -1.6, dup), 0.3, th1, th2);
  explode(E.rigA, k);
  if (dup > 0) { place(E.rigB, lerp(0, 1.6, dup), 0.3, th1 + pose * 0.001 * DEG, th2); explode(E.rigB, 0); E.rigB.setOpacity(Math.min(1, dup * 2)); }
  fitCam(lerp(0.4, 0, dup), lerp(-0.6, -0.3, dup), lerp(4.2, 7.2, dup), 3.6, { yaw: lerp(-0.35, -0.05, ease(t / sc.dur)), pitch: 0.1, fov: 30 });
  E.draw3d();
  E.rigB.setOpacity(1);
  // labels on the assembly (line 1)
  const la = ramp(t, L[1].a, L[1].a + 0.6) * (1 - ramp(t, L[2].a - 0.2, L[2].a + 0.3));
  if (la > 0) {
    const ox = E.rigA.origin.x, oy = 0.3;
    const lab = (str, x, y, col, d) => { const [px, py] = project(vec(x, y, 0)); callout(str, px, py, t, L[1].a + d, { dx: 150, dy: -40, color: col, size: 28, hold: L[2].a - L[1].a - d - 0.3 }); };
    lab("frictionless pivot", ox, oy, CSS.white, 0.0);
    lab("rod 1 · 1 m · massless", ox + 0.02, oy - 0.5, "#dfe4ee", 0.5);
    lab("bob 1 · 1 kg", ox, oy - 1, CSS.cyan, 1.0);
    lab("rod 2 · 1 m", ox + 0.02, oy - 1.5, "#dfe4ee", 1.5);
    lab("bob 2 · 1 kg", ox, oy - 2, CSS.cyan, 2.0);
    // gravity arrow
    const ga = ramp(t, L[1].a + 2.6, L[1].a + 3.2) * la, [gx, gy] = project(vec(ox - 1.5, 0.2, 0)), [gx2, gy2] = project(vec(ox - 1.5, -1.0, 0));
    line([[gx, gy], [gx2, gy2]], { color: CSS.violet, width: 5, alpha: ga, glow: 12 });
    line([[gx2 - 16 * S, gy2 - 22 * S], [gx2, gy2], [gx2 + 16 * S, gy2 - 22 * S]], { color: CSS.violet, width: 5, alpha: ga });
    text("g = 9.81 m/s²", gx, gy - 30 * S, { size: 30, weight: 700, color: CSS.violet, alpha: ga });
    text("no friction · no air · no randomness", E.W / 2, E.H - 80 * S, { size: 30, weight: 600, color: "#cfd4e4", alpha: ramp(t, L[1].a + 4, L[1].a + 4.6) * la });
  }
  // equations panel (line 2)
  const ea = ramp(t, L[2].a, L[2].a + 0.6) * (1 - ramp(t, L[3].a - 0.3, L[3].a));
  if (ea > 0) {
    const x = E.W * 0.6, y = E.H * 0.2, w = E.W * 0.36, h = E.H * 0.5;
    panel(x, y, w, h, { alpha: ea });
    tag("EQUATIONS OF MOTION (LAGRANGIAN)", x + 30 * S, y + 40 * S, { alpha: ea, color: CSS.cyan });
    const eq = ["state  s = [θ₁, ω₁, θ₂, ω₂]", "", "θ₁' = ω₁        θ₂' = ω₂", "", "ω₁' = [−g(2m₁+m₂) sin θ₁ − m₂g sin(θ₁−2θ₂)", "        − 2 sin Δ · m₂(ω₂²L₂ + ω₁²L₁ cos Δ)] / L₁D", "", "ω₂' = 2 sin Δ [ω₁²L₁(m₁+m₂) + g(m₁+m₂) cos θ₁", "        + ω₂²L₂m₂ cos Δ] / L₂D", "", "Δ = θ₁ − θ₂,  D = 2m₁ + m₂ − m₂ cos 2Δ"];
    eq.forEach((l, i) => text(l, x + 30 * S, y + 100 * S + i * 34 * S, { size: 22, weight: 500, mono: true, align: "left", color: "#e6e9f2", alpha: ea * ramp(t, L[2].a + 0.1 * i, L[2].a + 0.1 * i + 0.4) }));
  }
  // identical checklist (line 3-4)
  const ca = ramp(t, L[3].a + 0.8, L[3].a + 1.4);
  if (ca > 0) {
    const items = ["same mass", "same rod lengths", "same gravity", "same equations"];
    items.forEach((s, i) => text("✓ " + s, E.W / 2, E.H * 0.08 + i * 0 + 0, { alpha: 0 }));
    text(items.map((s) => "✓ " + s).join("     "), E.W / 2, E.H - 80 * S, { size: 28, weight: 600, color: "#cfd4e4", alpha: ca * (1 - ramp(t, L[4].a, L[4].a + 0.4)) });
    text("start: θ₁ = 120°, θ₂ = −10°, at rest", E.W / 2, E.H - 80 * S, { size: 30, weight: 600, color: CSS.white, alpha: ramp(t, L[4].a + 0.3, L[4].a + 0.8) });
    const [ax, ay] = project(vec(E.rigA.origin.x, 0.75, 0)), [bx, by] = project(vec(E.rigB.origin.x, 0.75, 0));
    tag("A", ax, ay, { align: "center", color: CSS.cyan, alpha: ca }); tag("B", bx, by, { align: "center", color: CSS.amber, alpha: ca });
  }
};

SCENES.challenge = (t, sc) => {
  const S = E.S, L = [0, 1, 2, 3].map((i) => lineAt(sc, i));
  place(E.rigA, -1.6, 0.3, START[0], START[1]); place(E.rigB, 1.6, 0.3, START[0] + 0.001 * DEG, START[1]);
  fitCam(0, -0.25, lerp(7.2, 6.2, ease(t / sc.dur)), 3.6, { yaw: lerp(-0.05, 0.1, ease(t / sc.dur)), pitch: 0.08, fov: 30 });
  E.draw3d();
  const ia = ramp(t, L[1].a, L[1].a + 0.6) * (1 - ramp(t, L[2].a, L[2].a + 0.5));
  angleInset(E.W * 0.5, E.H * 0.46, 230 * S, ia);
  text("tip gap at the start: 0.017 mm", E.W / 2, E.H * 0.83, { size: 34, weight: 700, color: CSS.white, alpha: ramp(t, L[1].a + 3.0, L[1].a + 3.6) * (1 - ramp(t, L[2].a, L[2].a + 0.5)) });
  // prediction cards (line 2)
  const sents = sc.lines[2]?.sents ?? [];
  const opts = [["A", "They stay almost identical"], ["B", "They drift apart slowly"], ["C", "They end up doing completely different things"]];
  const base = L[2].a + (sents[1] ? sents[1][0] : 1.2);
  opts.forEach(([k, s], i) => {
    const a = ramp(t, base + i * 0.9, base + i * 0.9 + 0.35);
    if (a <= 0) return;
    const w = 520 * S, h = 120 * S, x = E.W / 2 - 1.5 * w - 30 * S + i * (w + 30 * S), y = E.H * 0.7;
    panel(x, y, w, h, { alpha: a, fill: "rgba(13,20,48,0.85)", stroke: i === 2 ? "rgba(139,92,246,0.6)" : "rgba(120,140,200,0.4)" });
    text(k, x + 50 * S, y + h / 2, { size: 56, weight: 800, color: [CSS.cyan, CSS.violet, CSS.amber][i], alpha: a });
    wrapText(s, x + 100 * S, y + h / 2, w - 120 * S, { size: 28, weight: 600, align: "left", alpha: a });
  });
  // small countdown bar over the last seconds
  const cd = clamp((t - (sc.dur - 3.2)) / 3.2);
  if (cd > 0) { const c = E.ctx; c.fillStyle = "rgba(255,255,255,0.12)"; c.fillRect(E.W * 0.3, E.H * 0.93, E.W * 0.4, 6 * S); c.fillStyle = CSS.violet; c.fillRect(E.W * 0.3, E.H * 0.93, E.W * 0.4 * (1 - cd), 6 * S); tag("MAKE YOUR PREDICTION", E.W / 2, E.H * 0.91, { align: "center", color: "#cfd4e4" }); }
};
function wrapText(s, x, y, maxW, o) {
  const words = s.split(" "), lines = []; let cur = "";
  for (const w of words) { const tt = cur ? cur + " " + w : w; if (measure(tt, o) > maxW && cur) { lines.push(cur); cur = w; } else cur = tt; }
  lines.push(cur);
  lines.forEach((l, i) => text(l, x, y + (i - (lines.length - 1) / 2) * (o.size ?? 28) * 1.25 * E.S, o));
}

function countdown(t, t0) {
  const S = E.S;
  for (let k = 0; k < 3; k++) {
    const a0 = t0 + k, u = (t - a0);
    if (u < 0 || u >= 1) continue;
    const sc = 1 + 0.35 * (1 - easeOut(u * 2.2)), al = 1 - ramp(u, 0.65, 1);
    const c = E.ctx; c.save(); c.translate(E.W / 2, E.H / 2); c.scale(sc, sc);
    text(String(3 - k), 0, 0, { size: 260, weight: 800, color: CSS.white, glow: 40, glowColor: CSS.violet, alpha: al }); c.restore();
    const r = 190 * S; c.save(); c.globalAlpha = al; c.strokeStyle = CSS.violet; c.lineWidth = 6 * S; c.shadowColor = CSS.violet; c.shadowBlur = 20 * S;
    c.beginPath(); c.arc(E.W / 2, E.H / 2, r, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * (1 - u)); c.stroke(); c.restore();
  }
}

SCENES.release = (t, sc) => {
  const S = E.S, R = 3.5, simT = Math.max(0, t - R), cr = H0().crossings;
  const res = heroPair(simT, { mode: "overlay", trail: Math.min(3, simT) });
  fitCam(0.9, -0.1, 7.4, 4.5, { yaw: 0.05 * Math.sin(t * 0.2), pitch: 0.04, fov: 30 });
  E.draw3d();
  if (t < R) { fill("#050816", 0.35 * (1 - ramp(t, R - 0.3, R))); countdown(t, 0.5); }
  flash(t, R, 0.6, 0.4);
  if (t >= R) {
    hud([["SIMULATED TIME", fmtT(simT)], ["SPEED", "real time"]], 70 * S, 90 * S);
    sepMeter(E.W - 560 * S, 210 * S, 480 * S, res.sepTrue);
    const ys = E.data.solvers.phys;
    chart(E.W - 520 * S, E.H - 380 * S, 440 * S, 250 * S, { log: true, yMin: 1e-5, yMax: 10, xMax: 14, xTicks: [0, 5, 10], yTicks: [], title: "Separation (log scale)", titleSize: 20, tick: 15,
      yFmt: (v) => (v >= 1 ? v + " m" : v >= 0.01 ? v * 100 + " cm" : v * 1000 + " mm"), series: [{ ys, dt: 1 / 60, color: CSS.violet, upto: simT, glow: 10, head: true }], hlines: [{ y: 0.1, color: CSS.red }] });
    const [bx, by] = project(vec(res.b[0], res.b[1], 0));
    callout("1 cm apart · 6.38 s", bx, by, simT, cr["1cm"], { color: CSS.white });
    callout("10 cm apart · 8.82 s", bx, by, simT, cr["10cm"], { color: CSS.red });
    tag("A (cyan) · B (amber ghost) · same pivot", 70 * S, E.H - 60 * S);
  }
};

SCENES.separate = (t, sc) => {
  const S = E.S, s0 = sceneById("release").dur - 3.5, simT = Math.min(VALID, s0 + t), frozen = s0 + t >= VALID, fz = Math.max(0, s0 + t - VALID);
  const L1 = lineAt(sc, 1);
  if (!frozen) {
    heroPair(simT, { mode: "side", ox: 2.4, trail: 4 });
    fitCam(0, -0.15, 10.4, 5, { pitch: 0.05, fov: 30 });
    E.draw3d();
    tag(`SIMULATED TIME ${simT.toFixed(2)} s · real time`, 60 * S, 60 * S);
    sepMeter(E.W / 2 - 300 * S, E.H - 110 * S, 600 * S, heroSep(simT));
  } else {
    // long exposure: complete paths 0 -> 16.9 s, camera drifts
    place(E.rigA, -2.4, 0, ...hero(VALID).slice(0, 2)); place(E.rigB, 2.4, 0, ...hero(VALID).slice(2));
    setTrail(E.trA, heroTrail(VALID, VALID, 0, -2.4, 0, 3), 0.9); setTrail(E.trB, heroTrail(VALID, VALID, 1, 2.4, 0, 3), 0.9);
    fitCam(0, -0.15, lerp(10.4, 11.2, ease(fz / 6)), 5, { yaw: 0.12 * ease(fz / 8), pitch: 0.06, fov: 30 });
    E.stage.bloom.strength = 0.7;
    E.draw3d();
    fill("#050816", 0.42 * ramp(fz, 0, 1));
    big("SAME PHYSICS.", E.W / 2, E.H * 0.42, { size: 104, letter: 8, alpha: ramp(fz, 0.4, 1.0), glowColor: CSS.cyan });
    big("DIFFERENT FUTURES.", E.W / 2, E.H * 0.56, { size: 104, letter: 8, alpha: ramp(fz, 1.2, 1.8), color: CSS.amber, glowColor: CSS.amber });
    tag("FULL PATHS, 0–16.9 s · BOTH STARTED 0.001° APART", E.W / 2, E.H - 60 * S, { align: "center", alpha: ramp(fz, 2, 2.6) });
  }
};

SCENES.solvers = (t, sc) => {
  const S = E.S, L = [0, 1, 2].map((i) => lineAt(sc, i)), D = E.data.solvers;
  fitCam(0, -0.5, 8, 5, { yaw: 0.3, pitch: 0.1 }); E.lab.visible = true; E.draw3d(); fill("#050816", 0.75);
  const prog = clamp((t - L[1].a) / Math.max(1, L[1].b - L[1].a - 1)) * 20, names = Object.keys(D.curves);
  const cols = ["#22e3f0", "#4fd8f5", "#7cc7f7", "#8b5cf6", "#b38cff", "#ffb547", "#ffcf7a", "#ff9b6e"];
  const err = ramp(t, L[2].a, L[2].a + 2.5) * 30;
  chart(260 * S, 170 * S, 1080 * S, 700 * S, { log: true, yMin: 1e-12, yMax: 10, xMax: 25, xTicks: [0, 5, 10, 15, 20, 25], xLabel: "simulated time (s)", tick: 18,
    title: "Hero pair separation under 8 solver settings", titleSize: 26, yFmt: (v) => (v >= 1 ? v + " m" : `1e${Math.round(Math.log10(v))}`),
    series: [...names.map((n, i) => ({ ys: D.curves[n], dt: D.dt, color: cols[i], upto: prog, width: 2.5, alpha: 0.85 })),
      { ys: D.numerr, dt: D.dt, color: CSS.red, upto: err, width: 3, dash: [10, 6] }],
    hlines: [{ y: 1e-3, color: "rgba(255,255,255,0.35)", label: "1 mm" }],
    vlines: err > 17.2 ? [{ x: 17.2, color: CSS.red, label: "validated until 17.2 s" }] : [] });
  // legend
  names.forEach((n, i) => { const a = ramp(t, L[1].a + 0.2 * i, L[1].a + 0.2 * i + 0.4); dot(1470 * S, (230 + i * 46) * S, 7, cols[i], { alpha: a }); text(n, 1490 * S, (230 + i * 46) * S, { size: 22, weight: 500, align: "left", alpha: a }); });
  const ea = ramp(t, L[2].a, L[2].a + 0.5);
  line([[1460 * S, 640 * S], [1500 * S, 640 * S]], { color: CSS.red, width: 3, dash: [10, 6], alpha: ea });
  wrapText("numerical error: one pendulum computed at two precisions", 1520 * S, 640 * S, 360 * S, { size: 21, weight: 500, align: "left", alpha: ea, color: "#ffb3bd" });
  text("10 cm reached at 8.8237 s by all 8 (spread < 0.0001 s)", 800 * S, E.H - 70 * S, { size: 28, weight: 700, color: CSS.white, alpha: ramp(t, L[1].b - 1, L[1].b) });
};

SCENES.replay = (t, sc) => {
  const S = E.S, L = [0, 1, 2].map((i) => lineAt(sc, i)), s0 = 5.8, simT = s0 + t * 0.25;
  const res = heroPair(simT, { mode: "overlay", trail: 1.6 });
  const tip = res.a;
  fitCam(lerp(-0.2, tip[0] * 0.5, 0.6) + 1.2, lerp(-0.4, tip[1] * 0.4, 0.6), 5.6, 3.4, { yaw: -0.15 + 0.1 * Math.sin(t * 0.15), pitch: 0.06, fov: 28, tx: null });
  E.draw3d();
  text("SLOW MOTION ¼×", 70 * S, 70 * S, { size: 30, weight: 800, letter: 4, align: "left", color: CSS.violet, glow: 10 });
  tag(`SIMULATED TIME ${simT.toFixed(2)} s`, 70 * S, 112 * S);
  const ys = E.data.solvers.phys;
  chart(E.W - 700 * S, 200 * S, 600 * S, 560 * S, { log: true, yMin: 1e-5, yMax: 10, xMax: 12, xTicks: [0, 2, 4, 6, 8, 10, 12], xLabel: "simulated time (s)", title: "Tip separation · log scale", tick: 16,
    yFmt: (v) => (v >= 1 ? v + " m" : v >= 0.01 ? v * 100 + " cm" : v >= 0.001 ? v * 1000 + " mm" : v * 1000 + " mm"),
    series: [{ ys, dt: 1 / 60, color: CSS.violet, upto: simT, width: 3.5, glow: 12, head: true }], playhead: simT,
    hlines: [{ y: 0.1, color: CSS.red, label: "10 cm" }] });
  const da = ramp(t, L[2].a + 4.5, L[2].a + 5.2);
  if (da > 0) {   // doubling-time annotation from the finite-time Lyapunov estimate
    const lam = E.data.meta.ftle.ftle_hero_per_s["200"];
    panel(E.W - 700 * S, 830 * S, 600 * S, 120 * S, { alpha: da });
    text(`doubles every ≈ ${E.data.meta.ftle.doubling_time_s.toFixed(2)} s on average`, E.W - 400 * S, 868 * S, { size: 26, weight: 700, alpha: da });
    text(`finite-time Lyapunov estimate ≈ ${lam.toFixed(2)} per second (200 s run)`, E.W - 400 * S, 910 * S, { size: 19, weight: 500, color: "#aab3cc", alpha: da });
  }
  angleInset(330 * S, E.H - 290 * S, 170 * S, ramp(t, L[1].a, L[1].a + 0.5) * (1 - ramp(t, L[2].a, L[2].a + 0.6)), { size: 40, note: 15 });
};

SCENES.sweep = (t, sc) => {
  const S = E.S, L = [0, 1, 2, 3, 4].map((i) => lineAt(sc, i)), SW = E.data.sweep, M = E.data.meta.sweep;
  const phase2 = t >= L[3].a - 0.3;
  if (!phase2) {
    const simT = Math.min(14, Math.max(0, t - L[1].a));
    const labels = ["exact copy", "0.0001°", "0.001°", "0.01°", "0.1°"], dx = 4.7;
    for (let i = 0; i < 5; i++) {
      const p = E.pool[i], x = (i - 2) * dx, A = arrAt(SW.ref, simT), B = arrAt(SW.panels[i], simT);
      place(p.a, x, 0, A[0], A[1]); place(p.b, x, 0, B[0], B[1]);
      const tr = (arr, k0) => { const pts = []; for (let k = Math.max(0, Math.floor((simT - 2.5) * 60)); k <= Math.floor(simT * 60); k += 2) { const q = arr[k]; pts.push(tipOf(q[0], q[1], x, 0)); } return pts; };
      setTrail(p.ta, tr(SW.ref), 0.9); setTrail(p.tb, tr(SW.panels[i]), 0.9);
    }
    fitCam(0, -0.1, 5 * dx, 4.8, { pitch: 0.04, fov: 26 });
    E.draw3d();
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * dx, [px, py] = project(vec(x, 2.3, 0)), [qx, qy] = project(vec(x, -2.45, 0));
      const A = arrAt(SW.ref, simT), B = arrAt(SW.panels[i], simT), a = tipOf(A[0], A[1]), b = tipOf(B[0], B[1]), sep = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const row = M.rows.find((r) => Math.abs(r.delta_deg - M.panel_deltas[i]) < 1e-12), split = row?.t_10cm_s;
      text(labels[i], px, py, { size: 34, weight: 800, color: i === 0 ? CSS.cyan : CSS.white, alpha: ramp(t, L[1].a + 0.3 * i, L[1].a + 0.3 * i + 0.4) });
      text(i === 0 ? "0 m" : fmtLen(sep), qx, qy, { size: 30, weight: 700, mono: true, color: split && simT >= split ? CSS.red : "#cfd4e4" });
      if (split && simT >= split) text(`10 cm at ${split.toFixed(2)} s`, qx, qy + 40 * S, { size: 22, weight: 600, color: CSS.red });
    }
    tag(`SIMULATED TIME ${simT.toFixed(2)} s · real time`, 60 * S, 60 * S);
    return;
  }
  // phase 2: measured curves + time-to-10 cm bars
  fitCam(0, -0.5, 8, 5, { yaw: -0.3, pitch: 0.1 }); E.draw3d(); fill("#050816", 0.78);
  const u = ramp(t, L[3].a - 0.3, L[3].a + 2.5) * 20;
  const cols = ["#22e3f0", "#45c8f2", "#6aaef4", "#8b5cf6", "#c08cff", "#ffb547", "#ff8f5e"];
  const curves = SW.curves.slice(1);
  const lab = (d) => (d >= 0.01 ? d + "°" : d.toExponential(0).replace("e-", "×10⁻").replace(/⁻(\d)/, (m, g) => "⁻" + "⁰¹²³⁴⁵⁶⁷⁸⁹"[g]) + "°");
  const ch = chart(200 * S, 160 * S, 900 * S, 700 * S, { log: true, yMin: 1e-9, yMax: 10, xMax: 20, xTicks: [0, 5, 10, 15, 20], xLabel: "simulated time (s)", tick: 17, title: "Tip separation for each starting difference",
    yFmt: (v) => (v >= 1 ? v + " m" : `1e${Math.round(Math.log10(v))}`), series: curves.map((ys, i) => ({ ys, dt: 1 / 60, color: cols[i], upto: u, width: 2.6 })),
    hlines: [{ y: 0.1, color: CSS.red, label: "10 cm" }] });
  M.deltas.slice(1).forEach((d, i) => { const ys = curves[i], v = ys[30]; if (v > 0 && u > 0.5) text(lab(d), ch.fx(0.5) + 8 * S, ch.fy(v), { size: 17, weight: 700, align: "left", color: cols[i], alpha: ramp(t, L[3].a, L[3].a + 1) }); });
  text("exact copy: separation stays 0 (cannot be drawn on a log scale)", 650 * S, E.H - 70 * S, { size: 21, weight: 500, color: "#aab3cc", alpha: ramp(t, L[3].a + 0.5, L[3].a + 1) });
  // bars: time to reach 10 cm
  const ba = ramp(t, L[4].a - 0.5, L[4].a + 0.3);
  if (ba > 0) {
    const rows = M.rows.filter((r) => r.delta_deg > 0), x0 = 1250 * S, y0 = 200 * S, bw = 520 * S, bh = 66 * S;
    panel(x0 - 40 * S, y0 - 70 * S, bw + 230 * S, rows.length * (bh + 18 * S) + 160 * S, { alpha: ba });
    tag("TIME UNTIL 10 CM APART", x0, y0 - 30 * S, { alpha: ba, color: CSS.cyan });
    rows.slice().reverse().forEach((r, i) => {
      const y = y0 + i * (bh + 18 * S), w = (r.t_10cm_s / 18) * bw * ramp(t, L[4].a - 0.5 + 0.12 * i, L[4].a + 0.3 + 0.12 * i);
      text(lab(r.delta_deg), x0, y + bh / 2, { size: 21, weight: 700, align: "left", alpha: ba });
      const c = E.ctx; c.save(); c.globalAlpha = ba; c.fillStyle = cols[6 - i]; c.shadowColor = cols[6 - i]; c.shadowBlur = 10 * S; c.fillRect(x0 + 120 * S, y + 12 * S, w, bh - 24 * S); c.restore();
      text(`${r.t_10cm_s.toFixed(2)} s`, x0 + 130 * S + w, y + bh / 2, { size: 21, weight: 700, mono: true, align: "left", alpha: ba });
    });
    text(`≈ +${E.data.meta.horizons.fit.seconds_per_decade.toFixed(2)} s for each 10× smaller difference`, x0 + bw / 2 + 60 * S, y0 + rows.length * (bh + 18 * S) + 30 * S, { size: 23, weight: 700, color: CSS.amber, alpha: ramp(t, L[4].a + 1.5, L[4].a + 2) });
  }
};

SCENES.butterfly = (t, sc) => {
  const S = E.S, L = [0, 1, 2, 3].map((i) => lineAt(sc, i)), t0 = L[1].a + 0.4, simT = Math.max(0, t - t0), n = E.ensN;
  const hist = 200, step = 1;
  E.ens.showRods = E.ens.showBobs = E.ens.showTrails = true;
  const dtE = E.data.meta.ensemble.dt;
  E.ens.update((i, k) => ensAt(i, Math.max(0, simT - k * dtE * 1.0))[0], (i, k) => ensAt(i, Math.max(0, simT - k * dtE * 1.0))[1], Math.min(hist, Math.floor(simT / dtE) + 1));
  E.ens.trailMat.uniforms.alpha.value = 0.32; E.ens.trailMat.uniforms.intensity.value = 1.25;
  E.ens.rods.material.opacity = 0.09;
  const pull = ease((t - t0 - 6) / 8);
  fitCam(0, -0.15, lerp(4.6, 6.4, pull), lerp(3.4, 4.8, pull), { yaw: lerp(0, 0.35, ease(t / sc.dur)), pitch: lerp(0.02, 0.12, pull), fov: 30 });
  E.stage.bloom.strength = 0.75;
  const solid = 1 - ramp(simT, 6.5, 9.0);
  if (solid > 0) { const q = ensAt(0, simT); place(E.rigA, 0, 0, q[0], q[1]); E.rigA.setOpacity(solid); }
  E.draw3d(); E.rigA.setOpacity(1);
  const ra = ramp(t, L[1].a + 1.2, L[1].a + 1.8);
  big("×500", E.W * 0.78, E.H * 0.3, { size: 120, alpha: ra * (1 - ramp(t, L[2].a + 2, L[2].a + 2.6)), color: CSS.violet, glowColor: CSS.violet });
  const rms = seriesAt(E.data.meta.ensemble.rms, simT, dtE);
  hud([["PENDULUMS", "500"], ["START SPREAD", "σ = 0.001°"], ["SIMULATED TIME", fmtT(simT)], ["SPREAD OF TIPS (RMS)", fmtLen(rms)]], 70 * S, 90 * S, { size: 34, step: 84 });
  tag("EACH COLOUR = ONE STARTING ANGLE · SAME EQUATIONS FOR ALL", E.W / 2, E.H - 50 * S, { align: "center", alpha: ramp(t, t0 + 1, t0 + 2) });
};

SCENES.regular = (t, sc) => {
  const S = E.S, L = [0, 1, 2, 3].map((i) => lineAt(sc, i)), R = E.data.regular, sp = 3, simT = Math.min(60, Math.max(0, t - L[1].a + 0.6) * sp);
  const xs = [-5.0, 0, 5.0];
  // simple pendulum (L = 2 m)
  const sa = seriesAt(R.simple_a, simT), sb = seriesAt(R.simple_b, simT);
  place(E.simple[0], xs[0], 0, sa, sa); place(E.simple[1], xs[0], 0, sb, sb);
  // low-energy double + chaotic double
  const la = arrAt(R.low_A, simT), lb = arrAt(R.low_B, simT), h = hero(simT);
  const p1 = E.pool[0], p2 = E.pool[1];
  place(p1.a, xs[1], 0, la[0], la[1]); place(p1.b, xs[1], 0, lb[0], lb[1]);
  place(p2.a, xs[2], 0, h[0], h[1]); place(p2.b, xs[2], 0, h[2], h[3]);
  const trS = (arrA, x, single) => { const pts = []; for (let k = Math.max(0, Math.floor((simT - 4) * 60)); k <= Math.floor(simT * 60); k += 2) { const q = arrA[k]; pts.push(single ? [x + 2 * Math.sin(q), -2 * Math.cos(q)] : tipOf(q[0], q[1], x, 0)); } return pts; };
  setTrail(p1.ta, trS(R.low_A, xs[1])); setTrail(p1.tb, trS(R.low_B, xs[1]));
  setTrail(p2.ta, heroTrail(simT, 2.5, 0, xs[2], 0)); setTrail(p2.tb, heroTrail(simT, 2.5, 1, xs[2], 0));
  setTrail(E.pool[2].ta, trS(R.simple_a, xs[0], true)); setTrail(E.pool[2].tb, trS(R.simple_b, xs[0], true));
  fitCam(0, -0.4, 15.4, 5, { pitch: 0.05, fov: 26 });
  E.draw3d();
  const titles = [["single pendulum", "2 m, released at 120°"], ["double pendulum", "released gently: 10° / 10°"], ["double pendulum", "our hero: 120° / −10°"]];
  const seps = [seriesAt(R.sep_simple, simT), seriesAt(R.sep_low, simT), seriesAt(R.sep_chaos, simT)];
  for (let i = 0; i < 3; i++) {
    const [px, py] = project(vec(xs[i], 2.25, 0)), [qx, qy] = project(vec(xs[i], -2.55, 0));
    text(titles[i][0], px, py - 22 * S, { size: 32, weight: 800, color: i === 2 ? CSS.amber : CSS.white });
    text(titles[i][1], px, py + 16 * S, { size: 22, weight: 500, color: "#aab3cc" });
    text(fmtLen(seps[i]), qx, qy, { size: 36, weight: 800, mono: true, color: seps[i] > 0.1 ? CSS.red : CSS.cyan });
    tag("TIP SEPARATION", qx, qy + 38 * S, { align: "center" });
  }
  text(`${sp}× SPEED · SIMULATED TIME ${simT.toFixed(1)} s · same 0.001° nudge for all three`, E.W / 2, 60 * S, { size: 24, weight: 700, letter: 1, color: CSS.violet });
};

SCENES.horizon = (t, sc) => {
  const S = E.S, L = [0, 1, 2, 3].map((i) => lineAt(sc, i)), cr = H0().crossings["10cm"], t0 = L[1].a, chartOn = t >= L[3].a - 0.2;
  let simT = Math.max(0, t - t0);
  if (simT > cr) simT = cr + Math.max(0, simT - cr - 1.2) * 0.5;   // brief hold at the crossing
  simT = Math.min(simT, 12);
  if (!chartOn) {
    const res = heroPair(simT, { mode: "overlay", trail: 2 });
    const out = res.sepTrue > 0.1;
    E.ring.visible = true; E.ring.at(res.a[0], res.a[1]); E.ring.color = out ? PALETTE.red : PALETTE.white;
    const [ax, ay] = [res.a[0], res.a[1]];
    fitCam(lerp(-0.2, ax * 0.6, 0.5), lerp(-0.2, ay * 0.6, 0.5), 5.2, 3.0, { pitch: 0.05, fov: 28 });
    E.draw3d();
    const [px, py] = project(vec(ax, ay, 0)), [rx] = project(vec(ax + 0.1, ay, 0));
    text(out ? "OUTSIDE TOLERANCE" : "10 cm tolerance", px + (rx - px) + 20 * S, py - 40 * S, { size: 26, weight: 800, align: "left", color: out ? CSS.red : CSS.white, stroke: 6, alpha: ramp(t, t0, t0 + 0.5) });
    hud([["SIMULATED TIME", fmtT(simT)], ["PREDICTION ERROR", fmtLen(res.sepTrue), out ? CSS.red : CSS.white]], 70 * S, 90 * S);
    tag("REFERENCE = CYAN · PREDICTION (STARTED 0.001° OFF) = AMBER", 70 * S, E.H - 60 * S);
    if (t >= t0 + cr) { flash(t, t0 + cr, 0.35, 0.3); big(`${cr.toFixed(2)} s`, E.W * 0.78, E.H * 0.42, { size: 110, color: CSS.red, glowColor: CSS.red, alpha: ramp(t, t0 + cr, t0 + cr + 0.3) }); text("useful prediction time", E.W * 0.78, E.H * 0.52, { size: 30, weight: 600, alpha: ramp(t, t0 + cr + 0.2, t0 + cr + 0.6) }); }
    return;
  }
  fitCam(0, -0.5, 8, 5, { yaw: 0.25, pitch: 0.1 }); E.draw3d(); fill("#050816", 0.78);
  const rows = E.data.meta.horizons.rows, xs = rows.map((r) => r.delta_deg), u = ramp(t, L[3].a, L[3].a + 2);
  const prog = 10 ** lerp(0, -7, u);
  const ch = chart(330 * S, 170 * S, 1250 * S, 680 * S, { log: false, logX: true, yMin: 0, yMax: 22, xMin: 1e-7, xMax: 1, xTicks: [], yTicks: [0, 5, 10, 15, 20], tick: 18,
    title: "Useful prediction time (10 cm tolerance) vs starting error", yFmt: (v) => v + " s", series: [], bands: [] });
  // log-x chart drawn manually (core chart has linear x)
  const X = (d) => 330 * S + (Math.log10(d) + 7) / 7 * 1250 * S, Y = (v) => 170 * S + 680 * S - v / 22 * 680 * S, c = E.ctx;
  c.save(); c.font = `500 ${18 * S}px sans-serif`; c.fillStyle = "#8a93ad"; c.textAlign = "center";
  for (let e = -7; e <= 0; e++) { c.fillText(e === 0 ? "1°" : `10${"⁻" + "⁰¹²³⁴⁵⁶⁷⁸⁹"[-e]}°`, X(10 ** e), 870 * S); }
  c.fillText("starting error (degrees, log scale) →  smaller is more precise", 330 * S + 625 * S, 905 * S);
  const vis = rows.filter((r) => r.delta_deg >= prog);
  c.fillStyle = "rgba(139,92,246,0.25)"; c.beginPath(); vis.forEach((r, i) => (i ? c.lineTo(X(r.delta_deg), Y(r.max_s)) : c.moveTo(X(r.delta_deg), Y(r.max_s)))); for (let i = vis.length - 1; i >= 0; i--) c.lineTo(X(vis[i].delta_deg), Y(vis[i].min_s)); c.fill();
  c.strokeStyle = CSS.violet; c.lineWidth = 4 * S; c.shadowColor = CSS.violet; c.shadowBlur = 14 * S; c.beginPath(); vis.forEach((r, i) => (i ? c.lineTo(X(r.delta_deg), Y(r.median_s)) : c.moveTo(X(r.delta_deg), Y(r.median_s)))); c.stroke(); c.restore();
  const p3 = rows.find((r) => Math.abs(Math.log10(r.delta_deg) + 3) < 0.01), p6 = rows.find((r) => Math.abs(Math.log10(r.delta_deg) + 6) < 0.01);
  const a1 = ramp(t, L[3].a + 1.0, L[3].a + 1.5), a2 = ramp(t, L[3].a + 3.0, L[3].a + 3.6);
  dot(X(p3.delta_deg), Y(p3.median_s), 9, CSS.amber, { alpha: a1, glow: 14 }); text(`0.001° → ${p3.median_s.toFixed(1)} s`, X(p3.delta_deg) + 16 * S, Y(p3.median_s) + 34 * S, { size: 24, weight: 700, align: "left", alpha: a1, color: CSS.amber });
  dot(X(p6.delta_deg), Y(p6.median_s), 9, CSS.cyan, { alpha: a2, glow: 14 }); text(`0.000001° → ${p6.median_s.toFixed(1)} s`, X(p6.delta_deg) + 16 * S, Y(p6.median_s) - 30 * S, { size: 24, weight: 700, align: "left", alpha: a2, color: CSS.cyan });
  text(`1,000× more precise → only +${(p6.median_s - p3.median_s).toFixed(1)} s`, E.W / 2 + 120 * S, 300 * S, { size: 34, weight: 800, alpha: a2 });
  text("line = median of 12 error directions · band = their full range", E.W / 2, E.H - 50 * S, { size: 20, weight: 500, color: "#aab3cc", alpha: a1 });
};

SCENES.atlas = (t, sc) => {
  const S = E.S, L = [0, 1, 2].map((i) => lineAt(sc, i)), img = E.data.atlas.ftle_T20;
  fitCam(0, -0.5, 8, 5, { yaw: -0.2, pitch: 0.1 }); E.draw3d(); fill("#03050f", 0.85);
  const side = 860 * S, cx = E.W * 0.42, cy = E.H * 0.5;
  const span = lerp(28, 360, easeIn(clamp((t - 0.6) / 5.5)) * 0.15 + ease(clamp((t - 0.6) / 5.5)) * 0.85);
  const hc = [120, -10], vc = [lerp(hc[0], 0, ease(clamp((t - 0.6) / 5.5))), lerp(hc[1], 0, ease(clamp((t - 0.6) / 5.5)))];
  const c = E.ctx, x0 = cx - side / 2, y0 = cy - side / 2;
  const toPx = (a, b) => [cx + (a - vc[0]) / span * side, cy - (b - vc[1]) / span * side];
  c.save(); c.beginPath(); c.rect(x0, y0, side, side); c.clip(); c.imageSmoothingEnabled = span > 120;
  const [ix0, iy0] = toPx(-180, 180), [ix1, iy1] = toPx(180, -180); c.drawImage(img, ix0, iy0, ix1 - ix0, iy1 - iy0); c.restore();
  c.strokeStyle = "rgba(246,241,231,0.4)"; c.lineWidth = 2 * S; c.strokeRect(x0, y0, side, side);
  if (span > 300) { c.font = `500 ${17 * S}px sans-serif`; c.fillStyle = "#aab3cc"; c.textAlign = "center"; for (const a of [-180, -90, 0, 90, 180]) { const [px] = toPx(a, 0), [, py] = toPx(0, a); c.fillText(a + "°", px, y0 + side + 24 * S); c.textAlign = "right"; c.fillText(a + "°", x0 - 10 * S, py); c.textAlign = "center"; } c.fillText("first rod's starting angle θ₁", cx, y0 + side + 52 * S); c.save(); c.translate(x0 - 62 * S, cy); c.rotate(-Math.PI / 2); c.fillText("second rod's starting angle θ₂", 0, 0); c.restore(); }
  const [hx, hy] = toPx(...hc);
  dot(hx, hy, 0, CSS.cyan); c.save(); c.strokeStyle = CSS.cyan; c.lineWidth = 3 * S; c.shadowColor = CSS.cyan; c.shadowBlur = 12 * S; c.beginPath(); c.arc(hx, hy, 14 * S, 0, 7); c.stroke(); c.restore();
  text("our hero (120°, −10°)", hx + 22 * S, hy - 24 * S, { size: 22, weight: 700, align: "left", color: CSS.cyan, stroke: 5 });
  // legend
  const lx = E.W * 0.78, ly = 200 * S;
  const g = c.createLinearGradient(lx, 0, lx + 300 * S, 0); ["#000004", "#4a0c6b", "#a52c60", "#ed6925", "#fcffa4"].forEach((col, i) => g.addColorStop(i / 4, col));
  panel(lx - 30 * S, ly - 70 * S, 360 * S, 260 * S); c.fillStyle = g; c.fillRect(lx, ly, 300 * S, 22 * S);
  text("slow growth", lx, ly + 48 * S, { size: 18, weight: 500, align: "left", color: "#aab3cc" }); text("fast growth", lx + 300 * S, ly + 48 * S, { size: 18, weight: 500, align: "right", color: "#aab3cc" });
  tag("FINITE-TIME SENSITIVITY · 20 s", lx, ly - 34 * S);
  wrapText("65,536 starts, both rods at rest. Not a definitive chaos classification.", lx + 150 * S, ly + 110 * S, 300 * S, { size: 18, weight: 500, color: "#aab3cc" });
  // pixel explanation and sample trajectories
  const pa = ramp(t, L[2].a, L[2].a + 0.6), PK = E.data.picks;
  for (const [k, col, oy] of [["calm", CSS.cyan, 0.52], ["sensitive", CSS.amber, 0.8]]) {
    const pk = PK[k], [mx, my] = toPx(...pk.start), simT = Math.max(0, t - L[2].a) % 12;
    if (pa <= 0) continue;
    c.save(); c.globalAlpha = pa; c.strokeStyle = col; c.lineWidth = 3 * S; c.beginPath(); c.arc(mx, my, 12 * S, 0, 7); c.stroke(); c.restore();
    const bx = E.W * 0.86, by = E.H * oy, r = 110 * S;
    line([[mx + 12 * S, my], [bx - r - 20 * S, by]], { color: col, width: 1.5, alpha: pa * 0.6 });
    panel(bx - r - 30 * S, by - r - 30 * S, 2 * r + 60 * S, 2 * r + 80 * S, { alpha: pa });
    const draw = (arr, cc) => { const q = arrAt(arr, simT), s1 = r / 2.1; const p1 = [bx + Math.sin(q[0]) * s1, by + Math.cos(q[0]) * s1], p2 = [p1[0] + Math.sin(q[1]) * s1, p1[1] + Math.cos(q[1]) * s1]; line([[bx, by], p1, p2], { color: "#dfe4ee", width: 2, alpha: pa }); dot(p2[0], p2[1], 6, cc, { alpha: pa, glow: 10 }); };
    draw(pk.B, CSS.amber); draw(pk.A, CSS.cyan);
    text(`${k === "calm" ? "calm" : "sensitive"}: ${pk.start[0]}°, ${pk.start[1]}°`, bx, by + r + 26 * S, { size: 19, weight: 700, alpha: pa, color: col });
  }
};

function particles(mode, t) {
  const P = E.partPos, Sd = E.partSeed, n = P.length / 3;
  for (let i = 0; i < n; i++) {
    const a = Sd[3 * i], b = Sd[3 * i + 1], c = Sd[3 * i + 2];
    if (mode === "weather") {   // conceptual cyclone: closed-form spiral, not a weather simulation
      const arm = Math.floor(b * 4), jit = (b * 4 - arm - 0.5) * (0.35 + 0.25 * a);   // 4 log-spiral arms + diffuse haze
      const r = 0.2 + 3.2 * Math.sqrt(a), w = 0.9 / (0.35 + r), ang = arm * 1.5708 + jit + 1.9 * Math.log(r + 0.2) + w * t * 1.6;
      const rr = r * (1 - 0.04 * Math.sin(t * 0.5 + b * 9));
      P.set([Math.cos(ang) * rr, -0.8 + (c - 0.5) * 0.35 + Math.sin(ang * 3 + t) * 0.03, Math.sin(ang) * rr], 3 * i);
    } else {                    // conceptual turbulent flow: superposed travelling vortices
      const x0 = (a * 9 + t * 0.8) % 9 - 4.5, y0 = (b - 0.5) * 3.2 - 0.8;
      const vy = 0.35 * Math.sin(1.7 * x0 - 1.3 * t + b * 3) + 0.2 * Math.sin(3.1 * x0 + 2.1 * t) * Math.cos(2.3 * y0);
      const vx = 0.15 * Math.cos(2.2 * y0 + t);
      P.set([x0 + vx, y0 + vy, (c - 0.5) * 1.2], 3 * i);
    }
  }
  E.particles.geometry.attributes.position.needsUpdate = true; E.particles.visible = true;
}
SCENES.matters = (t, sc) => {
  const S = E.S, L = [0, 1, 2].map((i) => lineAt(sc, i)), tl = L[1].a - 0.3, tw = L[2].a - 0.2, tt = L[2].a + (L[2].b - L[2].a) * 0.55;
  if (t < tl) {   // pendulum paths -> (match cut)
    setTrail(E.trA, heroTrail(VALID, VALID, 0, 0, 0, 3), 0.9); setTrail(E.trB, heroTrail(VALID, VALID, 1, 0, 0, 3), 0.9);
    fitCam(0, -0.1, lerp(5, 3.5, ease(t / tl)), 4, { yaw: lerp(0, 0.6, ease(t / tl)), pitch: 0.1, fov: 30 });
    E.stage.bloom.strength = 0.8; E.draw3d();
    tag("OUR PENDULUM · SIMULATED", 60 * S, 60 * S, { alpha: 1 - ramp(t, tl - 0.6, tl) });
    fill("#000", ramp(t, tl - 0.25, tl));
  } else if (t < tw) {   // Lorenz 1963: a real simulation, two starts 1e-6 apart
    const u = (t - tl) / (tw - tl), n = E.data.lorenz.a.length, k = Math.floor(lerp(400, n * 0.62, ease(u)));
    for (const l of E.lorenz) { l.visible = true; l.geometry.setDrawRange(0, k); }
    E.lab.visible = false;
    fitCam(0, -0.9, 6.5, 5, { yaw: 0.6 + u * 1.2, pitch: 0.25, fov: 30, z: 0 });
    E.stage.bloom.strength = 0.6; E.draw3d();
    tag("SIMULATED · LORENZ (1963) CONVECTION MODEL", 60 * S, 60 * S);
    tag("TWO STARTS 0.000001 APART: CYAN AND AMBER", 60 * S, 96 * S, { color: "#aab3cc" });
    fill("#000", 1 - ramp(t, tl, tl + 0.3));
  } else {
    const weather = t < tt;
    particles(weather ? "weather" : "flow", t);
    E.lab.visible = false;
    if (weather) fitCam(0, -0.8, 7.5, 4.5, { yaw: 0.2, pitch: 0.9, fov: 32 }); else fitCam(0, -0.8, 8.5, 4.5, { pitch: 0.05, fov: 30 });
    E.particles.material.color.set(weather ? 0xdff3ff : 0x9fdcff); E.particles.material.size = 0.07; E.particles.material.opacity = 0.9;
    E.stage.bloom.strength = 0.5; E.draw3d();
    tag(weather ? "CONCEPTUAL ILLUSTRATION · NOT A WEATHER SIMULATION" : "CONCEPTUAL ILLUSTRATION · TURBULENT FLOW", 60 * S, 60 * S, { color: "#ffcf8a" });
    fill("#000", 1 - ramp(t, tw, tw + 0.3));
    if (!weather) fill("#000", 1 - ramp(t, tt, tt + 0.3));
    text("Weather has far more going on than a pendulum. This shows the mechanism only.", E.W / 2, E.H - 70 * S, { size: 24, weight: 500, color: "#cfd4e4", alpha: ramp(t, L[2].a + 2, L[2].a + 2.6) });
  }
};

SCENES.payoff = (t, sc) => {
  const S = E.S, simT = 9.5 + t * 0.8, dtE = E.data.meta.ensemble.dt;
  E.ens.showRods = E.ens.showBobs = E.ens.showTrails = true;
  E.ens.update((i, k) => ensAt(i, Math.max(0, simT - k * dtE * 1.4))[0], (i, k) => ensAt(i, Math.max(0, simT - k * dtE * 1.4))[1], 200);
  E.ens.trailMat.uniforms.alpha.value = 0.38; E.ens.trailMat.uniforms.intensity.value = 1.35; E.ens.rods.material.opacity = 0.06;
  fitCam(0, -0.25, 5.8, 4.6, { yaw: lerp(-0.5, 0.15, ease(t / sc.dur)), pitch: lerp(-0.08, 0.1, ease(t / sc.dur)), fov: 28 });
  E.stage.bloom.strength = 0.9; E.stage.scene.fog.near = 7; E.stage.scene.fog.far = 18;
  E.draw3d();
  const a = ramp(t, 6.0, 7.2);
  fill("#050816", 0.3 * a);
  big("DETERMINISTIC", E.W / 2, E.H * 0.4, { size: 92, letter: 10, alpha: a, glowColor: CSS.cyan });
  big("DOES NOT ALWAYS MEAN", E.W / 2, E.H * 0.5, { size: 46, letter: 8, alpha: ramp(t, 6.6, 7.6), color: "#cfd4e4", glow: 8 });
  big("PREDICTABLE.", E.W / 2, E.H * 0.6, { size: 92, letter: 10, alpha: ramp(t, 7.2, 8.2), color: CSS.amber, glowColor: CSS.amber });
  tag("500 SIMULATED PENDULUMS · STARTS WITHIN A FEW THOUSANDTHS OF A DEGREE", E.W / 2, E.H - 50 * S, { align: "center", alpha: ramp(t, 1, 2) * (1 - a) });
};

SCENES.outro = (t, sc) => {
  const S = E.S, L = [0, 1, 2, 3].map((i) => lineAt(sc, i)), dtE = E.data.meta.ensemble.dt, simT = 12 + t * 0.5;
  E.ens.showBobs = E.ens.showTrails = true;
  E.ens.update((i, k) => ensAt(i, Math.max(0, simT - k * dtE))[0], (i, k) => ensAt(i, Math.max(0, simT - k * dtE))[1], 120);
  E.ens.trailMat.uniforms.alpha.value = 0.2; E.ens.trailMat.uniforms.intensity.value = 0.9;
  fitCam(0, -0.25, 6.4, 4.8, { yaw: 0.3 + t * 0.02, pitch: 0.1, fov: 30 });
  E.draw3d(); fill("#050816", 0.55);
  // cameo (lines 0-1)
  const cam = ramp(t, 0.1, 0.5) * (1 - ramp(t, L[1].b + 0.2, L[1].b + 0.6));
  hostCard("byte", 230 * S, E.H - 200 * S, 300 * S, t, sc, { alpha: cam, tilt: -3 });
  hostCard("logic", E.W - 230 * S, E.H - 200 * S, 300 * S, t, sc, { alpha: cam, tilt: 3 });
  // app reveal (line 2)
  const aa = ramp(t, L[2].a - 0.3, L[2].a + 0.4) * (1 - ramp(t, L[3].a - 0.4, L[3].a));
  if (aa > 0) {
    const shots = ["arena", "butterfly", "atlas"], idx = Math.min(2, Math.floor((t - L[2].a) / ((L[2].b - L[2].a) / 3))), im = E.appShots[shots[Math.max(0, idx)]];
    const w = 1240 * S * lerp(0.96, 1.02, ease((t - L[2].a) / (L[2].b - L[2].a))), h = w * 0.625, x = E.W / 2 - w / 2, y = 150 * S;
    panel(x - 4 * S, y - 40 * S, w + 8 * S, h + 44 * S, { alpha: aa, fill: "#11182f", r: 12 });
    const c = E.ctx; c.save(); c.globalAlpha = aa; for (const [i, col] of ["#ff5f57", "#febc2e", "#28c840"].entries()) { c.fillStyle = col; c.beginPath(); c.arc(x + (20 + i * 22) * S, y - 20 * S, 7 * S, 0, 7); c.fill(); }
    if (im) c.drawImage(im, x, y, w, h); c.restore();
    text(E.cfg.app_url ? E.cfg.app_url.replace("https://", "") : "Curious Byte — Chaos Lab", x + w / 2, y - 20 * S, { size: 18, weight: 500, color: "#aab3cc", alpha: aa });
    big("TRY IT YOURSELF", E.W / 2, y + h + 70 * S, { size: 56, letter: 6, alpha: aa, glowColor: CSS.cyan });
    text(E.cfg.app_url ? "Chaos Lab · link in the description" : "Chaos Lab · link in the description", E.W / 2, y + h + 130 * S, { size: 28, weight: 600, color: CSS.amber, alpha: aa });
  }
  // end card (line 3)
  const ea = ramp(t, L[3].a - 0.2, L[3].a + 0.5);
  if (ea > 0) {
    tag("CURIOUS BYTE", E.W / 2, E.H * 0.3, { align: "center", color: CSS.cyan, alpha: ea });
    big("Discover. Experiment. Understand.", E.W / 2, E.H * 0.4, { size: 60, letter: 1, alpha: ea, glow: 12 });
    text("We don't just explain technology. We put it to the test.", E.W / 2, E.H * 0.49, { size: 30, weight: 500, color: "#cfd4e4", alpha: ramp(t, L[3].a + 0.6, L[3].a + 1.2) });
    const ha = ramp(t, sc.dur - 8.5, sc.dur - 8.0);   // hosts only for the final 8.5 s: keeps characters under 5% of the episode
    hostCard("byte", E.W / 2 - 180 * S, E.H * 0.74, 280 * S, t, sc, { alpha: ha, tilt: -3 });
    hostCard("logic", E.W / 2 + 180 * S, E.H * 0.74, 280 * S, t, sc, { alpha: ha, tilt: 3 });
  }
};

// ------------------------------------------------------------------ SHORTS (1080 x 1920)
function vHero(simT, { trail = 3, ring = false } = {}) {
  const res = heroPair(simT, { mode: "overlay", trail });
  if (ring) { E.ring.visible = true; E.ring.at(res.a[0], res.a[1]); E.ring.color = res.sepTrue > 0.1 ? PALETTE.red : PALETTE.white; }
  fitCam(0, -1.25, 4.6, 4.6, { pitch: 0.04, fov: 30 });
  return res;
}
const CAPY = 1400;   // caption centre (kept above the bottom 25% of the frame)
function headline(l1, l2, a, y = 250, c2 = CSS.amber) { big(l1, E.W / 2, y * E.S, { size: 96, letter: 4, alpha: a, glowColor: CSS.cyan }); if (l2) big(l2, E.W / 2, (y + 105) * E.S, { size: 76, letter: 4, alpha: a, color: c2, glowColor: c2 }); }

SCENES.s1hook = (t, sc) => {
  const S = E.S;
  place(E.rigA, 0, 0, START[0], START[1]); place(E.rigBghost, 0, 0, START[0] + 0.001 * DEG, START[1]);
  fitCam(0, -1.25, 4.6, 4.6, { pitch: 0.04, fov: 30, yaw: lerp(0.25, 0, ease(t / 6)) });
  E.draw3d();
  const ha = 1 - ramp(t, 2.6, 3.0);
  headline("0.001°", "CHANGED EVERYTHING", ha, 230);
  const L0 = lineAt(sc, 0), L1 = lineAt(sc, 1), L2 = sc.lines[2];
  angleInset(E.W / 2, 520 * S, 230 * S, ramp(t, 3.0, 3.4) * (1 - ramp(t, L1.a, L1.a + 0.4)), { size: 64, note: 24 });
  const chips = ramp(t, L1.a, L1.a + 0.4) * (1 - ramp(t, L2.t0, L2.t0 + 0.3));
  text("1 kg · 1 m · g = 9.81 m/s²", E.W / 2, 330 * S, { size: 48, weight: 800, alpha: chips, glow: 12 });
  text("same for both", E.W / 2, 400 * S, { size: 34, weight: 600, color: "#cfd4e4", alpha: chips });
  // countdown synced to the spoken "Three. Two. One."
  if (L2) L2.sents.forEach((s, i) => { const a0 = L2.t0 + s[0], u = t - a0; if (u >= 0 && u < 0.8) big(String(3 - i), E.W / 2, 420 * S, { size: 230, alpha: 1 - ramp(u, 0.55, 0.8), glowColor: CSS.violet }); });
  captions(E.T, CAPY * S);
};
SCENES.s1run = (t, sc) => {
  const S = E.S, simT = t, res = vHero(simT, { trail: Math.min(3, simT) }), cr = H0().crossings;
  E.draw3d(); flash(t, 0, 0.5, 0.35);
  text(`t = ${simT.toFixed(2)} s`, E.W / 2, 220 * S, { size: 64, weight: 800, mono: true });
  tag("SIMULATED · REAL TIME", E.W / 2, 290 * S, { align: "center" });
  sepMeter(E.W / 2 - 400 * S, 1530 * S, 800 * S, res.sepTrue, { size: 60 });
  const [bx, by] = project(vec(res.b[0], res.b[1], 0));
  callout("10 cm apart", bx, by, simT, cr["10cm"], { color: CSS.red, size: 40, dx: -260, dy: -120 });
  captions(E.T, CAPY * S);
};
SCENES.s1end = (t, sc) => {
  const S = E.S, s0 = sceneById("s1run").dur, simT = Math.min(VALID, s0 + t);
  heroPair(simT, { mode: "overlay", trail: simT });
  fitCam(0, -1.25, 4.6, 4.6, { pitch: 0.04, fov: 30 });
  E.draw3d(); fill("#050816", 0.3 * ramp(t, 0.5, 1.2));
  big("SAME PHYSICS.", E.W / 2, 330 * S, { size: 92, letter: 6, alpha: ramp(t, 0.5, 1.0) });
  big("DIFFERENT FUTURES.", E.W / 2, 440 * S, { size: 92, letter: 6, alpha: ramp(t, 1.0, 1.5), color: CSS.amber, glowColor: CSS.amber });
  text("Full experiment: Curious Byte on YouTube", E.W / 2, 1230 * S, { size: 40, weight: 700, alpha: ramp(t, 2.0, 2.6) });
  text("Try it yourself: Chaos Lab (link in description)", E.W / 2, 1290 * S, { size: 34, weight: 600, color: CSS.cyan, alpha: ramp(t, 2.3, 2.9) });
};

function vEns(simT, { n = 100, trailK = 1.0, wide = 0 } = {}) {
  const dtE = E.data.meta.ensemble.dt;
  E.ens.showRods = E.ens.showBobs = E.ens.showTrails = true;
  E.ens.update((i, k) => ensAt(i, Math.max(0, simT - k * dtE * trailK))[0], (i, k) => ensAt(i, Math.max(0, simT - k * dtE * trailK))[1], Math.min(200, Math.floor(simT / dtE) + 1));
  E.ens.trailMat.uniforms.alpha.value = 0.5; E.ens.trailMat.uniforms.intensity.value = 1.25; E.ens.rods.material.opacity = 0.16;
  fitCam(0, lerp(-1.0, -1.25, wide), lerp(3.6, 4.6, wide), lerp(3.6, 4.6, wide), { pitch: 0.04, fov: 30, yaw: 0.15 * wide });
  const solid = 1 - ramp(simT, 6.5, 9.0);
  if (solid > 0) { const q = ensAt(0, simT); place(E.rigA, 0, 0, q[0], q[1]); E.rigA.setOpacity(solid); } else E.rigA.setOpacity(1);
  E.stage.bloom.strength = 0.75;
}
function ensRMS100(simT) {   // RMS spread of the 100 shown members, computed from the simulated angles
  let cx = 0, cy = 0; const pts = [];
  for (let i = 0; i < 100; i++) { const [a, b] = ensAt(i, simT), p = tipOf(a, b); pts.push(p); cx += p[0]; cy += p[1]; }
  cx /= 100; cy /= 100; let s = 0; for (const p of pts) s += (p[0] - cx) ** 2 + (p[1] - cy) ** 2; return Math.sqrt(s / 100);
}
SCENES.s2hook = (t, sc) => {
  const S = E.S, L1 = lineAt(sc, 1);
  vEns(0); E.draw3d();
  headline("ONE BEGINNING.", "MANY FUTURES.", 1 - ramp(t, 2.6, 3.0), 230);
  big("×100", E.W / 2, 330 * S, { size: 150, alpha: ramp(t, L1.a + 1.0, L1.a + 1.4), color: CSS.violet, glowColor: CSS.violet });
  captions(E.T, CAPY * S);
};
SCENES.s2run = (t, sc) => {
  const S = E.S, simT = t;
  vEns(simT, { wide: ease((t - 6) / 6) }); E.draw3d();
  text(`t = ${simT.toFixed(1)} s`, E.W / 2, 220 * S, { size: 60, weight: 800, mono: true });
  tag("100 SIMULATED PENDULUMS · REAL TIME", E.W / 2, 290 * S, { align: "center" });
  text(`spread of the tips: ${fmtLen(ensRMS100(simT))}`, E.W / 2, 1330 * S, { size: 46, weight: 800, mono: true, color: CSS.white, stroke: 8 });
  captions(E.T, CAPY * S);
};
SCENES.s2end = (t, sc) => {
  const S = E.S, simT = sceneById("s2run").dur + t * 0.8;
  vEns(simT, { wide: 1, trailK: 1.4 }); E.draw3d(); fill("#050816", 0.25 * ramp(t, 3, 4));
  captions(E.T, CAPY * S);
  const a = ramp(t, 4.6, 5.2);
  big("ONE BEGINNING.", E.W / 2, 330 * S, { size: 84, letter: 4, alpha: a });
  big("MANY FUTURES.", E.W / 2, 430 * S, { size: 84, letter: 4, alpha: ramp(t, 5.0, 5.6), color: CSS.amber, glowColor: CSS.amber });
  text("Full experiment: Curious Byte on YouTube", E.W / 2, 1230 * S, { size: 40, weight: 700, alpha: ramp(t, 6, 6.6) });
};

SCENES.s3hook = (t, sc) => {
  const S = E.S, R = E.data.regular, simT = (t * 1.0) % 60, sa = seriesAt(R.simple_a, simT);
  place(E.simple[0], 0, 0, sa, sa);
  fitCam(0, -1.25, 4.6, 4.6, { pitch: 0.04, fov: 30 }); E.draw3d();
  headline("WHEN PREDICTION", "BREAKS", 1 - ramp(t, 2.4, 2.8), 230, CSS.red);
  captions(E.T, CAPY * S);
};
SCENES.s3simple = (t, sc) => {
  const S = E.S, R = E.data.regular, sp = 7.5, simT = Math.min(60, t * sp), sa = seriesAt(R.simple_a, simT), sb = seriesAt(R.simple_b, simT);
  place(E.simple[0], 0, 0, sa, sa); place(E.simple[1], 0, 0, sb, sb);
  const tr = (arr) => { const pts = []; for (let k = Math.max(0, Math.floor((simT - 2) * 60)); k <= Math.floor(simT * 60); k += 2) pts.push([2 * Math.sin(arr[k]), -2 * Math.cos(arr[k])]); return pts; };
  setTrail(E.trA, tr(R.simple_a)); setTrail(E.trB, tr(R.simple_b));
  fitCam(0, -1.25, 4.6, 4.6, { pitch: 0.04, fov: 30 }); E.draw3d();
  text("single pendulum · nudged 0.001°", E.W / 2, 220 * S, { size: 44, weight: 800 });
  text(`${sp}× speed · t = ${simT.toFixed(0)} s`, E.W / 2, 285 * S, { size: 32, weight: 600, color: CSS.violet });
  text(`tips apart: ${fmtLen(seriesAt(R.sep_simple, simT))}`, E.W / 2, 1530 * S - 120 * S, { size: 48, weight: 800, mono: true, color: CSS.cyan, stroke: 8 });
  captions(E.T, CAPY * S);
};
SCENES.s3double = (t, sc) => {
  const S = E.S, simT = t, res = vHero(simT, { trail: Math.min(2.5, simT), ring: t > lineAt(sc, 1).a });
  E.draw3d(); flash(t, 0, 0.35, 0.3);
  text(`t = ${simT.toFixed(2)} s`, E.W / 2, 220 * S, { size: 64, weight: 800, mono: true });
  tag("DOUBLE PENDULUM · REAL TIME", E.W / 2, 290 * S, { align: "center" });
  text(`prediction error: ${fmtLen(res.sepTrue)}`, E.W / 2, 1410 * S, { size: 46, weight: 800, mono: true, stroke: 8 });
  captions(E.T, CAPY * S);
};
SCENES.s3gone = (t, sc) => {
  const S = E.S, s0 = sceneById("s3double").dur, simT = s0 + t * 0.5, res = vHero(simT, { trail: 2.5, ring: true });
  E.draw3d(); flash(t, 0, 0.45, 0.35);
  big(`${H0().crossings["10cm"].toFixed(2)} s`, E.W / 2, 300 * S, { size: 150, color: CSS.red, glowColor: CSS.red, alpha: ramp(t, 0, 0.2) });
  text("prediction leaves the 10 cm ring", E.W / 2, 410 * S, { size: 40, weight: 700, alpha: ramp(t, 0.2, 0.6) });
  text("½× speed", E.W / 2, 470 * S, { size: 30, weight: 600, color: CSS.violet });
  captions(E.T, CAPY * S);
};
SCENES.s3better = (t, sc) => {
  const S = E.S; fitCam(0, -0.5, 4, 7, { yaw: 0.2 }); E.draw3d(); fill("#050816", 0.8);
  const rows = E.data.meta.horizons.rows.filter((r) => [1e-7, 1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 1e-1, 1].some((d) => Math.abs(Math.log10(r.delta_deg / d)) < 0.01));
  text("useful prediction time", E.W / 2, 260 * S, { size: 56, weight: 800 });
  text("(10 cm tolerance, median of 12 runs)", E.W / 2, 325 * S, { size: 30, weight: 500, color: "#aab3cc" });
  const x0 = 330 * S, y0 = 420 * S, bw = 560 * S, bh = 92 * S;
  const lab = (d) => d >= 0.01 ? d + "°" : `10${"⁻" + "⁰¹²³⁴⁵⁶⁷⁸⁹"[Math.round(-Math.log10(d))]}°`;
  rows.slice().reverse().forEach((r, i) => {
    const y = y0 + i * (bh + 14 * S), w = r.median_s / 20 * bw * ramp(t, 0.3 + 0.12 * i, 0.8 + 0.12 * i), hl = Math.abs(Math.log10(r.delta_deg) + 3) < 0.01 || Math.abs(Math.log10(r.delta_deg) + 6) < 0.01;
    text(lab(r.delta_deg), x0 - 20 * S, y + bh / 2, { size: 34, weight: 700, align: "right", color: hl ? CSS.amber : CSS.white });
    const c = E.ctx; c.fillStyle = hl ? CSS.amber : CSS.violet; c.shadowColor = c.fillStyle; c.shadowBlur = 12 * S; c.fillRect(x0, y + 14 * S, w, bh - 28 * S); c.shadowBlur = 0;
    text(`${r.median_s.toFixed(1)} s`, x0 + w + 16 * S, y + bh / 2, { size: 32, weight: 700, mono: true, align: "left" });
  });
  text("starting error ↑ smaller = more precise", E.W / 2, y0 + rows.length * (bh + 14 * S) + 20 * S, { size: 28, weight: 500, color: "#aab3cc" });
  captions(E.T, CAPY * S);
};
SCENES.s3weather = (t, sc) => {
  const S = E.S; particles("weather", t + 3); E.lab.visible = false; E.particles.material.size = 0.07; E.particles.material.opacity = 0.9; E.stage.bloom.strength = 0.6;
  fitCam(0, -0.8, 7.5, 7.5, { yaw: 0.2, pitch: 0.95, fov: 32 }); E.draw3d();
  tag("CONCEPTUAL ILLUSTRATION · NOT A WEATHER SIMULATION", E.W / 2, 200 * S, { align: "center", color: "#ffcf8a" });
  captions(E.T, CAPY * S);
};
SCENES.s3end = (t, sc) => {
  const S = E.S, simT = Math.min(VALID, 10 + t);
  heroPair(simT, { mode: "overlay", trail: 6 }); fitCam(0, -1.25, 4.6, 4.6, { pitch: 0.04, fov: 30 }); E.draw3d(); fill("#050816", 0.35);
  big("KNOWING THE RULES", E.W / 2, 300 * S, { size: 72, letter: 3, alpha: ramp(t, 0.3, 0.8) });
  big("≠ KNOWING THE FUTURE", E.W / 2, 395 * S, { size: 72, letter: 3, alpha: ramp(t, 0.8, 1.3), color: CSS.amber, glowColor: CSS.amber });
  captions(E.T, CAPY * S);
  text("Full experiment: Curious Byte on YouTube", E.W / 2, 1230 * S, { size: 40, weight: 700, alpha: ramp(t, 2.4, 3) });
};

// ------------------------------------------------------------------ THUMBNAILS (16:9) and COVERS (9:16): single frames
SCENES.thumbA = () => {
  const S = E.S, t = 15.2;
  heroPair(t, { mode: "side", ox: 1.25, trail: 7 });
  E.trA.update(heroTrail(t, 7, 0, -1.25, 0, 2)); E.trB.update(heroTrail(t, 7, 1, 1.25, 0, 2));
  E.trA.intensity = E.trB.intensity = 1.25;
  fitCam(-1.5, -0.25, 8.4, 4.8, { yaw: 0.12, pitch: 0.05, fov: 28 });
  E.stage.scene.background.set(0x0b0a2a); E.stage.bloom.strength = 0.9; E.draw3d();
  const c = E.ctx, g = c.createLinearGradient(0, 0, E.W, 0); g.addColorStop(0, "rgba(40,10,80,0.55)"); g.addColorStop(0.6, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, E.W, E.H);
  text("TINY CHANGE.", 80 * S, 300 * S, { size: 150, weight: 900, align: "left", stroke: 14, glow: 20, glowColor: CSS.cyan });
  text("TOTAL CHAOS.", 80 * S, 470 * S, { size: 150, weight: 900, align: "left", stroke: 14, color: CSS.amber, glow: 20, glowColor: CSS.amber });
};
SCENES.thumbB = () => {
  const S = E.S;
  setTrail(E.trA, heroTrail(16.5, 9, 0, 0.6, 0.1, 2), 1.2); setTrail(E.trB, heroTrail(16.5, 9, 1, 0.6, 0.1, 2), 1.2);
  place(E.rigA, -1.0, 0.2, START[0], START[1]); place(E.rigB, -1.0, 0.2, START[0] + 0.001 * DEG, START[1]);
  fitCam(0.2, -0.25, 6.4, 4, { yaw: -0.15, pitch: 0.05, fov: 28 }); E.stage.bloom.strength = 0.85; E.draw3d();
  angleInset(E.W * 0.27, E.H * 0.6, 270 * S, 1, { size: 64, note: 22, exag: 7 });
  text("0.001°", E.W * 0.7, 380 * S, { size: 230, weight: 900, color: CSS.amber, stroke: 16, glow: 26, glowColor: CSS.amber });
  text("CHANGED EVERYTHING", E.W * 0.7, 560 * S, { size: 84, weight: 900, stroke: 12, glow: 16, glowColor: CSS.cyan });
};
SCENES.thumbC = () => {
  const S = E.S, t = 16.2;
  heroPair(t, { mode: "side", ox: 2.4, trail: 8 });
  E.trA.intensity = E.trB.intensity = 1.2;
  fitCam(0, -0.3, 10.5, 5.2, { pitch: 0.04, fov: 26 }); E.stage.bloom.strength = 0.85; E.draw3d();
  const c = E.ctx; c.save(); c.strokeStyle = "rgba(246,241,231,0.7)"; c.lineWidth = 4 * S; c.setLineDash([16 * S, 12 * S]); c.beginPath(); c.moveTo(E.W / 2, 0); c.lineTo(E.W / 2, E.H); c.stroke(); c.restore();
  const ys = E.data.solvers.phys;
  chart(E.W / 2 - 330 * S, E.H - 300 * S, 660 * S, 200 * S, { log: true, yMin: 1e-5, yMax: 10, xMax: 16, xTicks: [], yTicks: [], tick: 1, series: [{ ys, dt: 1 / 60, color: CSS.violet, width: 6, glow: 16, upto: 16 }], alpha: 0.95 });
  text("SAME PHYSICS.", E.W / 2, 150 * S, { size: 120, weight: 900, stroke: 14, glow: 20, glowColor: CSS.cyan });
  text("DIFFERENT FUTURES.", E.W / 2, 290 * S, { size: 120, weight: 900, stroke: 14, color: CSS.amber, glow: 20, glowColor: CSS.amber });
};
SCENES.cover1 = () => { const S = E.S; heroPair(15.5, { mode: "overlay", trail: 6 }); E.trA.intensity = E.trB.intensity = 1.2; fitCam(0, -1.25, 4.6, 4.6, { pitch: 0.04, fov: 30 }); E.draw3d(); headline("0.001°", "CHANGED EVERYTHING", 1, 300); };
SCENES.cover2 = () => { const S = E.S; vEns(12.5, { wide: 1, trailK: 1.5 }); E.draw3d(); headline("ONE BEGINNING.", "MANY FUTURES.", 1, 300); };
SCENES.cover3 = () => { const S = E.S, res = vHero(9.6, { trail: 2.5, ring: true }); E.draw3d(); headline("WHEN PREDICTION", "BREAKS", 1, 300, CSS.red); big("8.82 s", E.W / 2, 1420 * S, { size: 130, color: CSS.red, glowColor: CSS.red }); };

// ------------------------------------------------------------------ sound design events (derived from the same timeline)
export function sfxEvents() {
  const tl = E.timeline, ev = [], at = (id) => tl.scenes.find((s) => s.id === id);
  const add = (t, type, gain = 1) => ev.push({ t: +t.toFixed(3), type, gain });
  for (const s of tl.scenes.slice(1)) add(s.start, "whoosh", 0.35);
  const cr = E.data.meta.hero.crossings;
  if (E.video === "episode") {
    const c = at("cold"), L = c.lines; add(c.start + L[1].t0 + 0.5, "shimmer", 0.6); add(c.start + L[2].t0 + L[2].d + 0.3, "impact", 0.9);
    add(at("title").start + 0.3, "riser", 0.6);
    const r = at("release"); [0.5, 1.5, 2.5].forEach((x) => add(r.start + x, "tick", 0.9)); add(r.start + 3.5, "pulse", 1);
    add(r.start + 3.5 + cr["1cm"], "ping", 0.6); add(r.start + 3.5 + cr["10cm"], "ping", 0.9);
    const sp = at("separate"), s0 = r.dur - 3.5; add(sp.start + Math.max(0, cr["100cm"] - s0), "boom", 0.8); add(sp.start + (16.9 - s0), "shimmer", 0.7);
    const h = at("horizon"); add(h.start + h.lines[1].t0 + cr["10cm"], "alarm", 0.8);
    const a = at("atlas"); add(a.start + 0.6, "riser", 0.5);
    add(at("butterfly").start + at("butterfly").lines[1].t0 + 1.2, "shimmer", 0.7);
    add(at("payoff").start + 6.0, "swell", 0.8);
    const sw = at("sweep"); add(sw.start + sw.lines[3].t0, "data", 0.6); add(sw.start + sw.lines[4].t0, "data", 0.6);
    add(at("solvers").start + at("solvers").lines[2].t0, "data", 0.5);
  }
  if (E.video === "short1") { const h = at("s1hook"), L = h.lines[2]; L.sents.forEach((s) => add(h.start + L.t0 + s[0], "tick", 0.9)); add(at("s1run").start, "pulse", 1); add(at("s1run").start + cr["10cm"], "boom", 0.8); add(at("s1end").start + 0.5, "swell", 0.7); }
  if (E.video === "short2") { add(at("s2hook").start + at("s2hook").lines[1].t0 + 1.0, "shimmer", 0.7); add(at("s2run").start, "pulse", 0.9); add(at("s2end").start + 4.6, "swell", 0.7); }
  if (E.video === "short3") { add(at("s3double").start, "pulse", 0.8); add(at("s3gone").start, "alarm", 0.9); add(at("s3end").start + 0.3, "swell", 0.7); }
  return ev.sort((a, b) => a.t - b.t);
}

export { SCENES };

// square promo image (1080 x 1080) for blog / social posts
SCENES.coverSq = () => {
  const S = E.S, t = 15.2;
  heroPair(t, { mode: "overlay", trail: 7 }); E.trA.intensity = E.trB.intensity = 1.2;
  fitCam(0, -0.9, 4.8, 4.8, { pitch: 0.04, fov: 30 }); E.stage.bloom.strength = 0.85; E.draw3d();
  text("0.001°", E.W / 2, 150 * S, { size: 150, weight: 900, color: CSS.amber, stroke: 12, glow: 22, glowColor: CSS.amber });
  text("CHANGED EVERYTHING", E.W / 2, 260 * S, { size: 72, weight: 900, stroke: 10, glow: 14, glowColor: CSS.cyan });
  text("Same physics. Different futures.", E.W / 2, E.H - 70 * S, { size: 38, weight: 600, color: "#cfd4e4" });
};
