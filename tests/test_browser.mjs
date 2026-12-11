// Test 6 - browser consistency: app/js/physics.js vs the SciPy DOP853 reference (datasets/hero_experiment.json).
// Also checks frame-rate independence of the browser Simulation (Test 8, JS side).  node tests/test_browser.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { Simulation, DEFAULTS, deg, endpoint, energy, firstCrossing } from "../app/js/physics.js";

const ref = JSON.parse(readFileSync(new URL("../datasets/hero_experiment.json", import.meta.url)));
const p = DEFAULTS;
let failures = 0;
const check = (name, ok, info) => { console.log(`${ok ? "PASS" : "FAIL"} ${name} ${info ?? ""}`); if (!ok) failures++; };

const init = [deg(120), 0, deg(-10), 0, deg(120.001), 0, deg(-10), 0];
const sim = new Simulation(init, p, { record: 1 / 60, duration: 30 });
sim.advanceTo(30);

// endpoint error vs reference for pendulum A over time
const errAt = {}; let maxErrValid = 0; const tValid = 8; // within the prediction interval
const ts = [], seps = [];
for (let j = 0; j < sim.count; j++) {
  const t = j * sim.record;
  const k = Math.round(t / ref.dt);
  if (Math.abs(k * ref.dt - t) > 1e-9) continue;
  const sa = sim.samples.subarray(sim.sample(j, 0), sim.sample(j, 0) + 4);
  const sb = sim.samples.subarray(sim.sample(j, 1), sim.sample(j, 1) + 4);
  const ra = [ref.A[0][k], ref.A[1][k], ref.A[2][k], ref.A[3][k]];
  const [x, y] = endpoint(sa, 0, p), [rx, ry] = endpoint(ra, 0, p);
  const e = Math.hypot(x - rx, y - ry);
  if (t <= tValid) maxErrValid = Math.max(maxErrValid, e);
  for (const m of [2, 4, 6, 8, 10, 12, 15, 20]) if (Math.abs(t - m) < 1e-9) errAt[m] = e;
  const [xb, yb] = endpoint(sb, 0, p);
  ts.push(t); seps.push(Math.hypot(x - xb, y - yb));
}
check("browser vs DOP853 endpoint error < 1e-5 m for t <= 8 s", maxErrValid < 1e-5, `(max ${maxErrValid.toExponential(2)} m)`);
const t10 = firstCrossing(ts, seps, 0.1), t50 = firstCrossing(ts, seps, 0.5);
const r10 = ref.result.threshold_crossings_s["10cm"], r50 = ref.result.threshold_crossings_s["50cm"];
check("10 cm crossing matches reference within 0.05 s", Math.abs(t10 - r10) < 0.05, `(browser ${t10.toFixed(3)} s, python ${r10} s)`);
check("50 cm crossing matches reference within 0.05 s", Math.abs(t50 - r50) < 0.05, `(browser ${t50.toFixed(3)} s, python ${r50} s)`);

// energy drift of RK4 at h = 1 ms
const E0 = energy(Float64Array.from(init), 0, p);
let dE = 0;
for (let j = 0; j < sim.count; j++) dE = Math.max(dE, Math.abs(energy(sim.samples, sim.sample(j, 0), p) - E0));
check("browser RK4 energy drift < 1e-6 J over 30 s", dE < 1e-6, `(${dE.toExponential(2)} J)`);

// frame-rate independence: recording at 30, 60, 120 Hz gives identical physics
const finals = [1 / 30, 1 / 60, 1 / 120].map((r) => {
  const s = new Simulation(init, p, { record: r, duration: 6 }); s.advanceTo(6); return Array.from(s.s);
});
check("identical state at t = 6 s for 30/60/120 Hz recording", finals.every((f) => f.every((v, i) => v === finals[0][i])));

// identical twins stay identical
const tw = new Simulation([deg(120), 0, deg(-10), 0, deg(120), 0, deg(-10), 0], p, { duration: 30 });
tw.advanceTo(30);
check("identical initial conditions remain bit-identical", tw.s[0] === tw.s[4] && tw.s[2] === tw.s[6]);

writeFileSync(new URL("../datasets/browser_consistency.json", import.meta.url), JSON.stringify({
  integrator: "fixed-step RK4, h = 1/1200 s", reference: "SciPy DOP853 rtol 1e-12 atol 1e-14",
  max_endpoint_error_m_t_le_8s: maxErrValid, endpoint_error_m_at: errAt,
  crossing_10cm_s: { browser: t10, python: r10 }, crossing_50cm_s: { browser: t50, python: r50 },
  energy_drift_J_30s: dE, failures,
  note: "Independent implementations agree closely over the validated interval; they are not expected to agree indefinitely for a chaotic trajectory.",
}, null, 1));
process.exit(failures ? 1 : 0);
