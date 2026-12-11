// Engine entry: builds the 3D world once, then renders any global time T of a video deterministically.
// URL: engine.html?video=episode|short1|short2|short3|thumbA|thumbB|thumbC|cover1..&w=1920&h=1080
import { E, Stage, makeLab, PendulumRig, Trail, Ensemble, Link, Ring, THREE, PALETTE, CSS, loadData, vignette, grain, fill, clamp } from "./core.js";
import { SCENES, sfxEvents } from "./scenes.js";

const q = new URLSearchParams(location.search);
E.video = q.get("video") || "episode";
E.W = +(q.get("w") || 1920); E.H = +(q.get("h") || 1080); E.V = E.H > E.W; E.S = E.V ? E.W / 1080 : E.W / 1920;

const out = document.getElementById("out"); out.width = E.W; out.height = E.H;
E.ctx = out.getContext("2d");
const glc = document.getElementById("gl"); E.glc = glc;

async function init() {
  E.data = await loadData("../production/data/");
  const tlName = E.video.startsWith("thumb") || E.video.startsWith("cover") ? null : E.video;
  E.timeline = tlName ? await fetch(`../production/timeline_${tlName}.json`).then((r) => r.json()) : { scenes: [{ id: E.video, start: 0, dur: 1, lines: [] }], cues: [], total: 1 };
  E.cfg = await fetch("../production/config.json").then((r) => r.json()).catch(() => ({}));
  E.stage = new Stage(glc, { width: E.W, height: E.H, quality: "high", bloom: 0.55 });
  const sc = E.stage.scene;
  E.lab = makeLab(sc);
  // hero pair
  E.rigA = new PendulumRig(sc, { color: PALETTE.cyan });
  E.rigB = new PendulumRig(sc, { color: PALETTE.amber, z: 0.03 });
  E.rigBghost = new PendulumRig(sc, { color: PALETTE.amber, z: 0.03, ghost: true, showMount: false });
  E.trA = new Trail(sc, { color: PALETTE.cyan, max: 1400, width: 0.045, z: -0.01 });
  E.trB = new Trail(sc, { color: PALETTE.amber, max: 1400, width: 0.02, z: 0.02 });
  E.link = new Link(sc); E.ring = new Ring(sc, { radius: 0.1 });
  // panel pool for multi-pendulum comparisons
  E.pool = [];
  for (let i = 0; i < 6; i++) E.pool.push({
    a: new PendulumRig(sc, { color: PALETTE.cyan }), b: new PendulumRig(sc, { color: PALETTE.amber, z: 0.03, showMount: false }),
    ta: new Trail(sc, { color: PALETTE.cyan, max: 500, width: 0.06, z: -0.01 }), tb: new Trail(sc, { color: PALETTE.amber, max: 500, width: 0.028, z: 0.02 }) });
  E.simple = [new PendulumRig(sc, { color: PALETTE.cyan, L1: 2, L2: 0.0001 }), new PendulumRig(sc, { color: PALETTE.amber, L1: 2, L2: 0.0001, z: 0.03, showMount: false })];
  for (const r of E.simple) { r.parts.rod2.visible = false; r.parts.bob1.visible = false; }
  const nE = E.video === "short2" || E.video === "cover2" ? 100 : E.data.meta.ensemble.n;
  E.ensN = nE;
  // colour members by starting offset rank (cyan -> violet -> amber)
  const d = E.data.meta.ensemble.delta_deg.slice(0, nE), ord = [...d.keys()].sort((a, b) => d[a] - d[b]), rank = new Array(nE);
  ord.forEach((i, r) => (rank[i] = r / (nE - 1)));
  E.ens = new Ensemble(sc, nE, { trailLen: 200, colors: rank, bobRadius: 0.028 });
  // Lorenz curves (real simulation) as glowing lines
  E.lorenz = ["a", "b"].map((k, i) => {
    const pts = E.data.lorenz[k], g = new THREE.BufferGeometry(), arr = new Float32Array(pts.length * 3);
    pts.forEach((p, j) => arr.set([p[0] * 0.075, (p[2] - 25) * 0.075 - 0.9, p[1] * 0.075], 3 * j));
    g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: i ? PALETTE.amber : PALETTE.cyan, transparent: true, opacity: 0.95 }));
    l.frustumCulled = false; sc.add(l); return l;
  });
  // conceptual particle field (weather / turbulence illustrations)
  const NP = 6000, pg = new THREE.BufferGeometry(); E.partPos = new Float32Array(NP * 3); E.partSeed = new Float32Array(NP * 3);
  let s = 99; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < NP; i++) E.partSeed.set([rnd(), rnd(), rnd()], 3 * i);
  pg.setAttribute("position", new THREE.BufferAttribute(E.partPos, 3));
  E.particles = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.035, color: 0xbfe9ff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  E.particles.frustumCulled = false; sc.add(E.particles);
  // sprites for the Byte & Logic cameo (existing hand-drawn doodles)
  E.sprites = {};
  const load = (n) => loadImg(`../../curious-byte/brand/sprites/${n}.png`);
  for (const spk of ["byte", "logic"]) for (const eyes of ["open", "closed"]) for (const m of [0, 1, 2, 3]) E.sprites[`${spk}_${eyes}_${m}`] = await load(`${spk}_${eyes}_${m}_0`);
  E.appShots = {};
  for (const k of ["arena", "butterfly", "atlas"]) E.appShots[k] = await loadImg(`../production/assets/app_${k}.png`);
  window.missing = [...Object.entries(E.sprites), ...Object.entries(E.appShots)].filter(([, v]) => !v).map(([k]) => k);
  window.ready = true;
}
async function loadImg(src, tries = 4) {
  for (let k = 0; k < tries; k++) {
    const im = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src + (k ? `?r=${k}` : ""); });
    if (im) return im; await new Promise((r) => setTimeout(r, 300 * (k + 1)));
  }
  return null;
}

export function hideAll() {
  for (const r of [E.rigA, E.rigB, E.rigBghost, ...E.simple]) r.group.visible = false;
  E.rigA.setOpacity(1);
  for (const p of E.pool) { p.a.group.visible = p.b.group.visible = false; p.ta.visible = p.tb.visible = false; }
  E.trA.visible = E.trB.visible = false; E.link.visible = false; E.ring.visible = false;
  E.ens.showRods = E.ens.showBobs = E.ens.showTrails = false;
  for (const l of E.lorenz) l.visible = false;
  E.particles.visible = false; E.lab.visible = true;
  E.stage.scene.background.set(PALETTE.navy); E.stage.scene.fog.near = 9; E.stage.scene.fog.far = 26;
  if (E.stage.bloom) E.stage.bloom.strength = 0.55;
}
E.hideAll = hideAll;

window.frame = (T) => {
  const tl = E.timeline;
  let sc = tl.scenes[tl.scenes.length - 1];
  for (const s of tl.scenes) if (T >= s.start && T < s.start + s.dur) { sc = s; break; }
  const t = T - sc.start, fn = SCENES[sc.id];
  E.ctx.setTransform(1, 0, 0, 1, 0, 0); E.ctx.globalAlpha = 1; E.ctx.clearRect(0, 0, E.W, E.H);
  hideAll();
  E.T = T; E.frameIndex = Math.round(T * 60);
  fn(t, sc);
  vignette(E.V ? 0.5 : 0.45); grain(E.frameIndex, 0.03);
  // fade in at the very start, fade out at the very end
  if (T < 0.25 && !E.video.startsWith("thumb") && !E.video.startsWith("cover")) fill("#000", 1 - T / 0.25);
  if (T > tl.total - 0.6 && tl.total > 2) fill("#000", clamp((T - (tl.total - 0.6)) / 0.6));
};
// composite the WebGL frame onto the output canvas (called by scenes after positioning 3D objects)
E.draw3d = () => { E.stage.render(); E.ctx.drawImage(E.glc, 0, 0, E.W, E.H); };
window.grab = (q = 0.94) => out.toDataURL("image/jpeg", q);
window.grabPNG = () => out.toDataURL("image/png");
window.events = () => sfxEvents();
window.total = () => E.timeline.total;
init();
