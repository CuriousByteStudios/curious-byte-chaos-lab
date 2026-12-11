// Shared cinematic 3D components (used by the Chaos Lab app AND the video renderer in visuals/).
// Everything here is presentation only: positions always come from simulated states passed in by the caller.
// The 3D scene visualizes PLANAR motion (all pendulums move in the z = const plane); depth is decorative.
import * as THREE from "../vendor/three.module.min.js";
import { EffectComposer } from "../vendor/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "../vendor/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "../vendor/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "../vendor/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "../vendor/addons/environments/RoomEnvironment.js";

export { THREE };

export const PALETTE = {
  navy: 0x070b1a, navy2: 0x0d1430, cyan: 0x22e3f0, amber: 0xffb547, violet: 0x8b5cf6,
  white: 0xf6f1e7, graphite: 0x2a3042, red: 0xff5a6e,
};
export const CSS = {
  navy: "#070b1a", cyan: "#22e3f0", amber: "#ffb547", violet: "#8b5cf6", white: "#f6f1e7", graphite: "#2a3042",
  muted: "#8a93ad", red: "#ff5a6e",
};

// ------------------------------------------------------------------ stage: renderer, scene, camera, lights, bloom
export class Stage {
  constructor(canvas, { width, height, quality = "high", bloom = 0.7, background = PALETTE.navy, pixelRatio = 1 } = {}) {
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = quality !== "low";
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(background);
    this.scene.fog = new THREE.Fog(background, 9, 26);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    this.camera = new THREE.PerspectiveCamera(32, width / height, 0.05, 80);
    this.camera.position.set(0, -0.9, 8.5);
    this.target = new THREE.Vector3(0, -0.9, 0);
    this.camera.lookAt(this.target);

    const key = new THREE.DirectionalLight(0xfff3e0, 2.2);
    key.position.set(3, 6, 7);
    key.castShadow = quality !== "low";
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -7, right: 7, top: 4, bottom: -6, near: 1, far: 25 });
    key.shadow.radius = 6; key.shadow.bias = -0.0005;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x8b9cff, 1.1); rim.position.set(-6, 2, -4); this.scene.add(rim);
    this.scene.add(new THREE.AmbientLight(0x404a70, 0.6));
    this.key = key;

    this.composer = null;
    this.setSize(width, height, bloom);
  }
  setSize(width, height, bloom = this.bloomStrength ?? 0.7) {
    this.width = width; this.height = height; this.bloomStrength = bloom;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height; this.camera.updateProjectionMatrix();
    if (this.quality === "low" || bloom <= 0) { this.composer = null; return; }
    const pr = this.renderer.getPixelRatio();
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(pr); this.composer.setSize(width, height);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(width, height), bloom, 0.4, 0.78);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }
  look(pos, target, fov) {
    this.camera.position.copy(pos); this.target.copy(target);
    if (fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    this.camera.lookAt(this.target);
  }
  render() {
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
  }
}

// ------------------------------------------------------------------ environment: backdrop grid wall + floor
export function makeLab(scene, { gridColor = 0x2b3a6b, z = -1.2, floorY = -2.6 } = {}) {
  const g = new THREE.Group();
  // backdrop wall (receives the pendulum shadow; planar motion -> crisp, physically plausible shadow)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x050a1e, roughness: 1.0, metalness: 0.0 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), wallMat);
  wall.position.set(0, 2, z); wall.receiveShadow = true; g.add(wall);
  const grid = new THREE.GridHelper(40, 80, gridColor, 0x18224a);
  grid.rotation.x = Math.PI / 2; grid.position.set(0, 2, z + 0.002);
  grid.material.transparent = true; grid.material.opacity = 0.55; g.add(grid);
  // glossy floor for subtle reflections
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 30),
    new THREE.MeshStandardMaterial({ color: 0x03050e, roughness: 0.4, metalness: 0.5 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = floorY; floor.receiveShadow = true; g.add(floor);
  const fgrid = new THREE.GridHelper(40, 40, 0x1d2a55, 0x121a3a);
  fgrid.position.y = floorY + 0.002; fgrid.material.transparent = true; fgrid.material.opacity = 0.4; g.add(fgrid);
  scene.add(g);
  return g;
}

// ------------------------------------------------------------------ the pendulum rig
const metal = (color, rough = 0.22) => new THREE.MeshPhysicalMaterial({ color, metalness: 0.95, roughness: rough, clearcoat: 0.6, clearcoatRoughness: 0.15 });

export class PendulumRig {
  constructor(scene, { color = PALETTE.cyan, L1 = 1, L2 = 1, m1 = 1, m2 = 1, z = 0, origin = [0, 0], ghost = false, showMount = true } = {}) {
    this.group = new THREE.Group();
    this.color = new THREE.Color(color);
    this.L1 = L1; this.L2 = L2; this.z = z;
    this.origin = new THREE.Vector3(origin[0], origin[1], z);
    this.group.position.copy(this.origin);
    const op = ghost ? 0.33 : 1;
    // pivot assembly: bracket + bearing
    this.mount = new THREE.Group();
    if (showMount) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.3), metal(0x9aa3b8, 0.35));
      bracket.position.set(0, 0.16, -0.05); bracket.castShadow = true; this.mount.add(bracket);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 24), metal(0xc9cfdc));
      post.rotation.x = Math.PI / 2; post.castShadow = true; this.mount.add(post);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 16, 48), metal(0xe8ecf4, 0.15));
      ring.position.z = 0.07; this.mount.add(ring);
    }
    this.group.add(this.mount);
    // arms: rods + joints + bobs. Rod thickness is visual only (model rods are massless).
    const rodMat = metal(0xdfe4ee, 0.2); rodMat.transparent = ghost; rodMat.opacity = op;
    const bobMat = new THREE.MeshPhysicalMaterial({ color: this.color, metalness: 0.55, roughness: 0.18, clearcoat: 1,
      emissive: this.color, emissiveIntensity: ghost ? 0.25 : 0.42, transparent: ghost, opacity: op });
    const jointMat = metal(0xf0f2f8, 0.12); jointMat.transparent = ghost; jointMat.opacity = op;
    const rodGeo = new THREE.CylinderGeometry(0.022, 0.022, 1, 20); rodGeo.translate(0, -0.5, 0);
    this.arm1 = new THREE.Group(); this.arm2 = new THREE.Group();
    const rod1 = new THREE.Mesh(rodGeo, rodMat); rod1.scale.y = L1; rod1.castShadow = !ghost;
    const rod2 = new THREE.Mesh(rodGeo, rodMat); rod2.scale.y = L2; rod2.castShadow = !ghost;
    const r1 = 0.085 * Math.cbrt(m1), r2 = 0.085 * Math.cbrt(m2);
    const bob1 = new THREE.Mesh(new THREE.SphereGeometry(r1, 48, 24), bobMat); bob1.position.y = -L1; bob1.castShadow = !ghost;
    const bob2 = new THREE.Mesh(new THREE.SphereGeometry(r2, 48, 24), bobMat); bob2.castShadow = !ghost;
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.045, 24, 12), jointMat);
    this.arm1.add(rod1, bob1, hub);
    this.arm2.position.y = -L1;
    this.arm2.add(rod2); bob2.position.y = -L2; this.arm2.add(bob2);
    this.arm1.add(this.arm2);
    this.group.add(this.arm1);
    this.parts = { rod1, rod2, bob1, bob2, rodMat, bobMat, jointMat };
    scene.add(this.group);
    this.scene = scene;
  }
  // theta measured from downward vertical, counter-clockwise; Three.js z-rotation is counter-clockwise too.
  set(theta1, theta2) {
    this.arm1.rotation.z = theta1;
    this.arm2.rotation.z = theta2 - theta1;
  }
  // world position of the outer bob (planar formula, independent of the scene graph)
  tip(theta1, theta2, out = new THREE.Vector3()) {
    return out.set(this.origin.x + this.L1 * Math.sin(theta1) + this.L2 * Math.sin(theta2),
      this.origin.y - this.L1 * Math.cos(theta1) - this.L2 * Math.cos(theta2), this.z);
  }
  setVisible(rods = true, bobs = true) {
    this.parts.rod1.visible = this.parts.rod2.visible = rods;
    this.parts.bob1.visible = this.parts.bob2.visible = bobs;
    this.mount.visible = rods;
  }
  setOpacity(a) {
    for (const m of [this.parts.rodMat, this.parts.bobMat, this.parts.jointMat]) { m.transparent = a < 1; m.opacity = a; }
  }
  dispose() { this.scene.remove(this.group); }
}

// ------------------------------------------------------------------ glowing trail ribbon (fading history)
const trailVS = `attribute float age; attribute float side; varying float vAge; varying float vSide;
void main(){ vAge = age; vSide = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const trailFS = `uniform vec3 color; uniform float intensity; uniform float fadePow; varying float vAge; varying float vSide;
void main(){ float a = pow(clamp(1.0 - vAge, 0.0, 1.0), fadePow); float edge = 1.0 - abs(vSide);
  edge = smoothstep(0.0, 0.9, edge); gl_FragColor = vec4(color * intensity * (0.75 + 0.5 * edge), a * edge); }`;

export class Trail {
  // points: array of [x, y] in world units (planar), newest last. Ribbon is built in the plane z.
  constructor(scene, { color = PALETTE.cyan, max = 600, width = 0.03, z = 0.0, intensity = 1.0, fadePow = 1.6 } = {}) {
    this.max = max; this.width = width; this.z = z;
    const n = max * 2;
    this.pos = new Float32Array(n * 3); this.age = new Float32Array(n); this.side = new Float32Array(n);
    for (let i = 0; i < max; i++) { this.side[2 * i] = -1; this.side[2 * i + 1] = 1; }
    const idx = [];
    for (let i = 0; i < max - 1; i++) { const a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("age", new THREE.BufferAttribute(this.age, 1));
    g.setAttribute("side", new THREE.BufferAttribute(this.side, 1));
    g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({ vertexShader: trailVS, fragmentShader: trailFS, transparent: true, depthWrite: false,
      blending: THREE.NormalBlending, side: THREE.DoubleSide,
      uniforms: { color: { value: new THREE.Color(color) }, intensity: { value: intensity }, fadePow: { value: fadePow } } });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    this.geo = g; scene.add(this.mesh); this.scene = scene;
  }
  // pts: [[x,y],...] oldest -> newest (length <= max)
  update(pts) {
    const n = Math.min(pts.length, this.max), w = this.width / 2, P = this.pos;
    for (let i = 0; i < this.max; i++) {
      const j = Math.max(0, Math.min(n - 1, i));
      const p = pts[j] || [0, 0];
      const q = pts[Math.min(n - 1, j + 1)] || p, o = pts[Math.max(0, j - 1)] || p;
      let dx = q[0] - o[0], dy = q[1] - o[1]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      const k = 6 * i;
      P[k] = p[0] - dy * w; P[k + 1] = p[1] + dx * w; P[k + 2] = this.z;
      P[k + 3] = p[0] + dy * w; P[k + 4] = p[1] - dx * w; P[k + 5] = this.z;
      const age = i < n ? (n - 1 - i) / Math.max(1, this.max - 1) : 2;
      this.age[2 * i] = this.age[2 * i + 1] = age;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.age.needsUpdate = true;
    this.geo.setDrawRange(0, Math.max(0, (n - 1) * 6));
  }
  set intensity(v) { this.mat.uniforms.intensity.value = v; }
  set visible(v) { this.mesh.visible = v; }
  dispose() { this.scene.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); }
}

// ------------------------------------------------------------------ ensemble: many pendulums, GPU-friendly
// Rods drawn as one LineSegments buffer; bobs as instanced spheres; trails as line strips with additive fade.
const ensVS = `attribute float age; attribute vec3 tint; varying float vAge; varying vec3 vTint;
void main(){ vAge = age; vTint = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const ensFS = `uniform float intensity; uniform float fadePow; uniform float alpha; varying float vAge; varying vec3 vTint;
void main(){ float a = pow(clamp(1.0 - vAge, 0.0, 1.0), fadePow); gl_FragColor = vec4(vTint * intensity, a * alpha); }`;

export class Ensemble {
  constructor(scene, n, { trailLen = 90, colors = null, L1 = 1, L2 = 1, z = 0, bobRadius = 0.03 } = {}) {
    this.n = n; this.trailLen = trailLen; this.L1 = L1; this.L2 = L2; this.z = z; this.scene = scene;
    this.tints = new Float32Array(n * 3);
    const cA = new THREE.Color(PALETTE.cyan), cB = new THREE.Color(PALETTE.violet), cC = new THREE.Color(PALETTE.amber), tmp = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const u = colors ? colors[i] : i / Math.max(1, n - 1);
      if (u < 0.5) tmp.copy(cA).lerp(cB, u * 2); else tmp.copy(cB).lerp(cC, (u - 0.5) * 2);
      this.tints.set([tmp.r, tmp.g, tmp.b], 3 * i);
    }
    // rods
    this.rodPos = new Float32Array(n * 4 * 3);
    const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.BufferAttribute(this.rodPos, 3));
    this.rods = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xc9d2ee, transparent: true, opacity: 0.25, depthWrite: false }));
    this.rods.frustumCulled = false; scene.add(this.rods);
    // bobs (outer)
    const sg = new THREE.SphereGeometry(bobRadius, 12, 8);
    this.bobs = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
    for (let i = 0; i < n; i++) this.bobs.setColorAt(i, new THREE.Color(this.tints[3 * i] * 1.15, this.tints[3 * i + 1] * 1.15, this.tints[3 * i + 2] * 1.15));
    this.bobs.frustumCulled = false; scene.add(this.bobs);
    // trails: n strips stored as segments
    const segs = n * (trailLen - 1) * 2;
    this.trPos = new Float32Array(segs * 3); this.trAge = new Float32Array(segs); this.trTint = new Float32Array(segs * 3);
    for (let i = 0; i < n; i++) for (let j = 0; j < (trailLen - 1) * 2; j++) this.trTint.set(this.tints.subarray(3 * i, 3 * i + 3), 3 * (i * (trailLen - 1) * 2 + j));
    const tg = new THREE.BufferGeometry();
    tg.setAttribute("position", new THREE.BufferAttribute(this.trPos, 3));
    tg.setAttribute("age", new THREE.BufferAttribute(this.trAge, 1));
    tg.setAttribute("tint", new THREE.BufferAttribute(this.trTint, 3));
    this.trailMat = new THREE.ShaderMaterial({ vertexShader: ensVS, fragmentShader: ensFS, transparent: true, depthWrite: false,
      blending: THREE.NormalBlending, uniforms: { intensity: { value: 0.95 }, fadePow: { value: 1.3 }, alpha: { value: 0.6 } } });
    this.trails = new THREE.LineSegments(tg, this.trailMat); this.trails.frustumCulled = false; scene.add(this.trails);
    this.tg = tg; this.rg = rg;
    this.m4 = new THREE.Matrix4();
  }
  // th1(i, k), th2(i, k): angle of member i at history index k (k = 0 is the current sample, k > 0 older); count = history available
  update(th1, th2, count) {
    const { n, L1, L2, z } = this, R = this.rodPos, T = this.trPos, A = this.trAge, TL = this.trailLen;
    const hist = Math.min(count, TL);
    for (let i = 0; i < n; i++) {
      const a = th1(i, 0), b = th2(i, 0);
      const x1 = L1 * Math.sin(a), y1 = -L1 * Math.cos(a), x2 = x1 + L2 * Math.sin(b), y2 = y1 - L2 * Math.cos(b);
      R.set([0, 0, z, x1, y1, z, x1, y1, z, x2, y2, z], 12 * i);
      this.m4.makeTranslation(x2, y2, z); this.bobs.setMatrixAt(i, this.m4);
      let px = x2, py = y2;
      const base = i * (TL - 1) * 2;
      for (let k = 1; k < TL; k++) {
        const v = 6 * (base + 2 * (k - 1)), w = base + 2 * (k - 1);
        if (k < hist) {
          const c = th1(i, k), d = th2(i, k);
          const qx = L1 * Math.sin(c) + L2 * Math.sin(d), qy = -L1 * Math.cos(c) - L2 * Math.cos(d);
          T[v] = px; T[v + 1] = py; T[v + 2] = z; T[v + 3] = qx; T[v + 4] = qy; T[v + 5] = z;
          A[w] = (k - 1) / hist; A[w + 1] = k / hist; px = qx; py = qy;
        } else { T[v] = T[v + 3] = px; T[v + 1] = T[v + 4] = py; T[v + 2] = T[v + 5] = z; A[w] = A[w + 1] = 2; }
      }
    }
    this.rg.attributes.position.needsUpdate = true;
    this.tg.attributes.position.needsUpdate = true; this.tg.attributes.age.needsUpdate = true;
    this.bobs.instanceMatrix.needsUpdate = true;
  }
  set showRods(v) { this.rods.visible = v; }
  set showBobs(v) { this.bobs.visible = v; }
  set showTrails(v) { this.trails.visible = v; }
  dispose() { for (const o of [this.rods, this.bobs, this.trails]) this.scene.remove(o); }
}

// ------------------------------------------------------------------ thin line between two points (divergence meter)
export class Link {
  constructor(scene, color = PALETTE.white) {
    this.g = new THREE.BufferGeometry(); this.p = new Float32Array(6);
    this.g.setAttribute("position", new THREE.BufferAttribute(this.p, 3));
    this.line = new THREE.Line(this.g, new THREE.LineDashedMaterial({ color, dashSize: 0.05, gapSize: 0.035, transparent: true, opacity: 0.9 }));
    this.line.frustumCulled = false; this.line.renderOrder = 3; scene.add(this.line);
  }
  set(a, b) { this.p.set([a.x, a.y, a.z + 0.05, b.x, b.y, b.z + 0.05]); this.g.attributes.position.needsUpdate = true; this.line.computeLineDistances(); }
  set visible(v) { this.line.visible = v; }
}

// ------------------------------------------------------------------ ring marker (prediction tolerance boundary)
export class Ring {
  constructor(scene, { radius = 0.1, color = PALETTE.white, z = 0.06 } = {}) {
    const g = new THREE.RingGeometry(radius * 0.94, radius, 96);
    this.mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.position.z = z; this.mesh.renderOrder = 4; scene.add(this.mesh);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.94, 96), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.08, depthWrite: false }));
    this.mesh.add(fill); this.fill = fill;
  }
  at(x, y) { this.mesh.position.x = x; this.mesh.position.y = y; }
  set color(c) { this.mat.color.set(c); this.fill.material.color.set(c); }
  set visible(v) { this.mesh.visible = v; }
}
