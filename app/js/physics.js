// Curious Byte Chaos Lab: double-pendulum physics (browser + Node).
// Mirrors simulation/pendulum.py (closed-form Lagrangian accelerations + fixed-step classical RK4).
// State per pendulum: [theta1, omega1, theta2, omega2] in SI units (rad, rad/s). Angles from the downward vertical.
// Physics runs at a fixed internal step H, independent of the render frame rate (see Simulation.advanceTo).

// Fixed physics step (s). 1/1200 s divides 30, 60, 120 and 240 Hz recording exactly; validated against SciPy DOP853
// in tests/test_browser.mjs (a step of 8 ms is unstable for energetic states, so never tie H to the frame rate).
export const H = 1 / 1200;

export const DEFAULTS = Object.freeze({ m1: 1, m2: 1, L1: 1, L2: 1, g: 9.81 });

export const deg = (d) => (d * Math.PI) / 180;

// Accelerations for N pendulums stored in a Float64Array s (stride 4). Writes derivatives into out.
export function deriv(s, out, n, p) {
  const { m1, m2, L1, L2, g } = p;
  const M = 2 * m1 + m2;
  for (let i = 0; i < n; i++) {
    const k = 4 * i;
    const t1 = s[k], w1 = s[k + 1], t2 = s[k + 2], w2 = s[k + 3];
    const d = t1 - t2, sd = Math.sin(d), cd = Math.cos(d);
    const den = M - m2 * Math.cos(2 * d);
    out[k] = w1;
    out[k + 1] = (-g * M * Math.sin(t1) - m2 * g * Math.sin(t1 - 2 * t2) - 2 * sd * m2 * (w2 * w2 * L2 + w1 * w1 * L1 * cd)) / (L1 * den);
    out[k + 2] = w2;
    out[k + 3] = (2 * sd * (w1 * w1 * L1 * (m1 + m2) + g * (m1 + m2) * Math.cos(t1) + w2 * w2 * L2 * m2 * cd)) / (L2 * den);
  }
}

export function energy(s, k, p) {
  const { m1, m2, L1, L2, g } = p;
  const t1 = s[k], w1 = s[k + 1], t2 = s[k + 2], w2 = s[k + 3];
  const T = 0.5 * (m1 + m2) * L1 * L1 * w1 * w1 + 0.5 * m2 * L2 * L2 * w2 * w2 + m2 * L1 * L2 * w1 * w2 * Math.cos(t1 - t2);
  const V = -(m1 + m2) * g * L1 * Math.cos(t1) - m2 * g * L2 * Math.cos(t2);
  return T + V;
}

// Outer bob position; y up, pivot at origin.
export function endpoint(s, k, p) {
  const x1 = p.L1 * Math.sin(s[k]), y1 = -p.L1 * Math.cos(s[k]);
  return [x1 + p.L2 * Math.sin(s[k + 2]), y1 - p.L2 * Math.cos(s[k + 2]), x1, y1];
}

export class Integrator {
  constructor(n) {
    this.n = n;
    const z = () => new Float64Array(4 * n);
    this.k1 = z(); this.k2 = z(); this.k3 = z(); this.k4 = z(); this.tmp = z();
  }
  step(s, p, h = H) {
    const { n, k1, k2, k3, k4, tmp } = this, L = 4 * n;
    deriv(s, k1, n, p);
    for (let i = 0; i < L; i++) tmp[i] = s[i] + 0.5 * h * k1[i];
    deriv(tmp, k2, n, p);
    for (let i = 0; i < L; i++) tmp[i] = s[i] + 0.5 * h * k2[i];
    deriv(tmp, k3, n, p);
    for (let i = 0; i < L; i++) tmp[i] = s[i] + h * k3[i];
    deriv(tmp, k4, n, p);
    for (let i = 0; i < L; i++) s[i] += (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  }
}

// A recorded simulation of N pendulums. Physics advances in fixed steps of H; samples are recorded every
// `record` seconds (data-recording frequency), and the renderer interpolates between samples at any frame rate.
export class Simulation {
  constructor(initial, p = DEFAULTS, { record = 1 / 60, duration = 30 } = {}) {
    this.p = { ...p };
    this.n = initial.length / 4;
    this.s = Float64Array.from(initial);
    this.integ = new Integrator(this.n);
    this.stepsPerSample = Math.max(1, Math.round(record / H));
    this.record = this.stepsPerSample * H; // snapped to a whole number of physics steps
    this.duration = duration;
    this.maxSamples = Math.round(duration / record) + 1;
    this.samples = new Float64Array(this.maxSamples * 4 * this.n);
    this.samples.set(this.s, 0);
    this.count = 1;
    this.steps = 0;
  }
  get tEnd() { return (this.count - 1) * this.record; }
  // Compute physics until simulated time t (bounded by a work budget so the UI never freezes).
  advanceTo(t, budgetSteps = 200000) {
    const target = Math.min(t, this.duration);
    let work = 0;
    while (this.tEnd < target - 1e-12 && this.count < this.maxSamples && work < budgetSteps) {
      for (let j = 0; j < this.stepsPerSample; j++) this.integ.step(this.s, this.p);
      work += this.stepsPerSample * this.n;
      this.steps += this.stepsPerSample;
      this.samples.set(this.s, this.count * 4 * this.n);
      this.count++;
    }
    return this.tEnd;
  }
  // State of pendulum i at time t (linear interpolation between recorded samples; angles are continuous).
  stateAt(t, i, out = new Float64Array(4)) {
    const f = Math.max(0, Math.min(t / this.record, this.count - 1));
    const a = Math.floor(f), b = Math.min(a + 1, this.count - 1), u = f - a;
    const S = this.samples, A = (a * this.n + i) * 4, B = (b * this.n + i) * 4;
    for (let j = 0; j < 4; j++) out[j] = S[A + j] * (1 - u) + S[B + j] * u;
    return out;
  }
  sample(j, i) { return (j * this.n + i) * 4; }
}

export function separation(a, b, p) {
  const [xa, ya] = endpoint(a, 0, p), [xb, yb] = endpoint(b, 0, p);
  return Math.hypot(xa - xb, ya - yb);
}

export function firstCrossing(ts, xs, thr) {
  for (let i = 0; i < xs.length; i++) {
    if (xs[i] >= thr) {
      if (i === 0) return ts[0];
      const f = (thr - xs[i - 1]) / (xs[i] - xs[i - 1]);
      return ts[i - 1] + f * (ts[i] - ts[i - 1]);
    }
  }
  return null;
}

// Clamp and sanitize user parameters (invalid input handling).
export function sanitize(p) {
  const c = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
  return { m1: c(p.m1, 0.1, 10, 1), m2: c(p.m2, 0.1, 10, 1), L1: c(p.L1, 0.2, 3, 1), L2: c(p.L2, 0.2, 3, 1), g: c(p.g, 0.5, 30, 9.81) };
}
