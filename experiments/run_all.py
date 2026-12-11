"""Run every Chaos Lab experiment (A-G) and write datasets/.

    python3 experiments/run_all.py            # all experiments (map takes several minutes)
    python3 experiments/run_all.py --skip-map # everything except Experiment G

High-resolution arrays for video production go to datasets/hires/ (git-ignored); compact JSON for the
public app is written by experiments/export_app.py.
"""
import csv, json, math, os, platform, sys, time
import numpy as np
import scipy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)
from simulation.pendulum import (Params, deg2state, simulate, rk4, energy, cartesian, endpoint_separation,
                                 state_distance, first_crossing, rhs, wrap, REF_SOLVER, TIGHT_SOLVER, VERSION)
from scipy.integrate import solve_ivp

DS = os.path.join(ROOT, "datasets"); HI = os.path.join(DS, "hires")
os.makedirs(HI, exist_ok=True)

P = Params()
HERO = dict(theta1_deg=120.0, theta2_deg=-10.0, omega1=0.0, omega2=0.0, delta_deg=0.001)
T_HERO = 60.0
DT_HI = 1 / 240          # hero output (slow motion at 60 fps needs 240 samples per sim second)
THRESH = [0.01, 0.10, 0.50, 1.00]
HORIZON_TOL = 0.10       # prediction failure: outer-bob error first exceeds 10 cm
SEED = 20261210


def jdump(obj, name):
    with open(os.path.join(DS, name), "w") as f:
        json.dump(obj, f, indent=1)


def r(x, n=6):
    return None if x is None else round(float(x), n)


def config():
    cfg = dict(
        project="Curious Byte - Can We Predict Chaos?", engine_version=VERSION,
        python=platform.python_version(), numpy=np.__version__, scipy=scipy.__version__,
        units=dict(length="m", mass="kg", time="s", angle_input="deg", angle_internal="rad", energy="J"),
        params=P.as_dict(), hero=HERO, hero_duration_s=T_HERO, hero_sample_dt_s=DT_HI,
        reference_solver=REF_SOLVER, tight_solver=TIGHT_SOLVER,
        thresholds_m=THRESH, prediction_tolerance_m=HORIZON_TOL, random_seed=SEED,
        conventions=["Angles measured from the downward vertical, counter-clockwise positive.",
                     "Pivot at origin, y axis up.", "Endpoint = outer (second) bob.",
                     "State vector [theta1, omega1, theta2, omega2]."],
        limitations=["Idealized model: point masses, massless rigid rods, no friction or air drag.",
                     "Chaotic trajectories cannot be computed indefinitely; every result states its validated interval.",
                     "Sensitivity metrics are finite-time estimates for the stated duration, not universal classifications."])
    jdump(cfg, "experiment_config.json")
    return cfg


# ------------------------------------------------------------------ A: the 0.001 degree challenge
def exp_a():
    s0 = deg2state(HERO["theta1_deg"], HERO["theta2_deg"])
    s1 = deg2state(HERO["theta1_deg"] + HERO["delta_deg"], HERO["theta2_deg"])
    t, A = simulate(s0, P, T_HERO, DT_HI, TIGHT_SOLVER)
    _, B = simulate(s1, P, T_HERO, DT_HI, TIGHT_SOLVER)
    _, A10 = simulate(s0, P, T_HERO, DT_HI, REF_SOLVER)
    _, B10 = simulate(s1, P, T_HERO, DT_HI, REF_SOLVER)
    sep = endpoint_separation(A, B, P); sep10 = endpoint_separation(A10, B10, P)
    num_err = np.maximum(endpoint_separation(A, A10, P), endpoint_separation(B, B10, P))
    cross = {f"{int(th*100)}cm": r(first_crossing(t, sep, th), 4) for th in THRESH}
    cross_ref = {f"{int(th*100)}cm": r(first_crossing(t, sep10, th), 4) for th in THRESH}
    # validated interval: numerical (solver-vs-solver) error stays below 1% of the measured separation and below 1 mm
    bad = np.nonzero((num_err > 1e-3) | ((num_err > 0.01 * sep) & (t > 1)))[0]
    t_valid = float(t[bad[0]]) if len(bad) else T_HERO
    xa = cartesian(A, P); xb = cartesian(B, P)
    np.savez_compressed(os.path.join(HI, "hero.npz"), t=t, A=A, B=B, sep=sep, xa=np.array(xa), xb=np.array(xb),
                        EA=energy(A, P), EB=energy(B, P))
    imax = int(np.argmax(sep[t <= t_valid]))
    res = dict(
        description="Two pendulums; only theta1 differs, by +0.001 deg.", initial_A=s0.tolist(), initial_B=s1.tolist(),
        delta_theta1_deg=HERO["delta_deg"], delta_theta1_rad=math.radians(HERO["delta_deg"]),
        initial_endpoint_separation_m=float(sep[0]),
        threshold_crossings_s=cross, threshold_crossings_ref_solver_s=cross_ref,
        visibly_different_definition="outer-bob separation first exceeds 0.10 m (noticeable) / 0.50 m (clearly different)",
        noticeable_s=cross["10cm"], clearly_different_s=cross["50cm"],
        max_separation_m=r(sep[t <= t_valid].max(), 4), max_separation_at_s=r(t[imax], 4),
        separation_at={str(k): r(np.interp(k, t, sep), 6) for k in (1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 30)},
        numerical_validated_until_s=r(t_valid, 3),
        numerical_check="DOP853 rtol=1e-12/atol=1e-14 compared with rtol=1e-10/atol=1e-12; interval ends when "
                        "solver-to-solver error exceeds 1 mm or 1% of the measured separation.",
        energy_A_J=float(energy(s0, P)), energy_B_J=float(energy(s1, P)))
    # light, 60 fps version for the app/video
    k = 4
    with open(os.path.join(DS, "hero_experiment.json"), "w") as f:
        json.dump(dict(result=res, dt=DT_HI * k,
                       t=np.round(t[::k], 5).tolist(),
                       A=np.round(A[:, ::k], 6).tolist(), B=np.round(B[:, ::k], 6).tolist(),
                       separation_m=np.round(sep[::k], 7).tolist()), f)
    with open(os.path.join(DS, "energy_validation.csv"), "w", newline="") as f:
        w = csv.writer(f); w.writerow(["t_s", "E_A_J", "E_B_J", "E_A_drift_J", "E_B_drift_J"])
        EA, EB = energy(A, P), energy(B, P)
        for i in range(0, len(t), 24):
            w.writerow([f"{t[i]:.3f}", f"{EA[i]:.12f}", f"{EB[i]:.12f}", f"{EA[i]-EA[0]:.3e}", f"{EB[i]-EB[0]:.3e}"])
    print("A:", json.dumps({k_: res[k_] for k_ in ("threshold_crossings_s", "max_separation_m", "numerical_validated_until_s")}))
    return res


# ------------------------------------------------------------------ B: how small can the difference be?
DELTAS = [0.0, 1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 1e-1, 1.0]


def exp_b():
    T = 60.0; dt = 1 / 60
    s0 = deg2state(HERO["theta1_deg"], HERO["theta2_deg"])
    t, A = simulate(s0, P, T, dt, TIGHT_SOLVER)
    _, A10 = simulate(s0, P, T, dt, REF_SOLVER)
    rows, curves = [], {}
    for d in DELTAS:
        s1 = deg2state(HERO["theta1_deg"] + d, HERO["theta2_deg"])
        _, B = simulate(s1, P, T, dt, TIGHT_SOLVER)
        _, B10 = simulate(s1, P, T, dt, REF_SOLVER)
        sep = endpoint_separation(A, B, P); sep10 = endpoint_separation(A10, B10, P)
        curves[str(d)] = sep
        row = dict(delta_deg=d, delta_rad=math.radians(d))
        for th in THRESH:
            c = first_crossing(t, sep, th); c10 = first_crossing(t, sep10, th)
            row[f"t_{int(th*100)}cm_s"] = r(c, 3)
            row[f"t_{int(th*100)}cm_ref_s"] = r(c10, 3)
            row[f"t_{int(th*100)}cm_converged"] = (c is None and c10 is None) or (
                c is not None and c10 is not None and abs(c - c10) < 0.05)
        row["max_sep_first_20s_m"] = r(sep[t <= 20].max(), 5)
        # non-monotonic check: does separation shrink by >50% after first exceeding 1 cm?
        i = np.nonzero(sep >= 0.01)[0]
        row["shrinks_after_1cm"] = bool(len(i) and (sep[i[0]:] < 0.5 * np.maximum.accumulate(sep[i[0]:])).any())
        rows.append(row)
    with open(os.path.join(DS, "perturbation_sweep.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
    np.savez_compressed(os.path.join(HI, "sweep.npz"), t=t, deltas=np.array(DELTAS), **{f"d{i}": curves[str(d)] for i, d in enumerate(DELTAS)})
    for row in rows:
        print("B:", row["delta_deg"], row["t_1cm_s"], row["t_10cm_s"], row["t_50cm_s"], row["t_100cm_s"], row["t_10cm_converged"])
    return rows, t, curves


# ------------------------------------------------------------------ C: butterfly ensemble
def exp_c(n=500, sigma_deg=1e-3, T=40.0, dt=1 / 60):
    rng = np.random.default_rng(SEED)
    d1 = rng.normal(0.0, sigma_deg, n); d1[0] = 0.0          # member 0 is the unperturbed hero
    S0 = np.stack([np.radians(HERO["theta1_deg"] + d1), np.zeros(n),
                   np.full(n, math.radians(HERO["theta2_deg"])), np.zeros(n)])
    def f(t, y):
        return rhs(t, y.reshape(4, n), P).ravel()
    nt = int(round(T / dt)) + 1; te = np.arange(nt) * dt
    sol = solve_ivp(f, (0, te[-1]), S0.ravel(), t_eval=te, **TIGHT_SOLVER)
    S = sol.y.reshape(4, n, nt)
    x1, y1, x2, y2 = cartesian(S, P)
    # spread of the outer bobs: RMS distance from ensemble centroid, and max pair distance proxy
    cx, cy = x2.mean(0), y2.mean(0)
    rms = np.sqrt(((x2 - cx) ** 2 + (y2 - cy) ** 2).mean(0))
    dist0 = np.hypot(x2 - x2[0], y2 - y2[0])
    frac10 = (dist0 > HORIZON_TOL).mean(0)
    E = energy(S, P)
    np.savez_compressed(os.path.join(HI, "ensemble_trajectories.npz"), t=te, theta1=S[0].astype(np.float32),
                        theta2=S[2].astype(np.float32), omega1=S[1].astype(np.float32), omega2=S[3].astype(np.float32),
                        delta_deg=d1, sigma_deg=sigma_deg, seed=SEED, rms_spread_m=rms, frac_beyond_10cm=frac10)
    res = dict(n=n, sigma_deg=sigma_deg, seed=SEED, distribution="theta1 = 120 deg + Normal(0, sigma); member 0 unperturbed",
               delta_range_deg=[float(d1.min()), float(d1.max())], duration_s=T,
               rms_spread_m={str(k): r(np.interp(k, te, rms), 5) for k in (0, 2, 4, 6, 8, 10, 12, 15, 20, 30, 40)},
               t_rms_10cm_s=r(first_crossing(te, rms, 0.10), 3), t_rms_50cm_s=r(first_crossing(te, rms, 0.5), 3),
               t_half_beyond_10cm_s=r(first_crossing(te, frac10, 0.5), 3),
               max_energy_spread_J=float(np.ptp(E[:, 0])), energy_drift_max_J=float(np.abs(E - E[:, :1]).max()))
    print("C:", json.dumps(res["rms_spread_m"]), res["t_rms_10cm_s"], res["t_rms_50cm_s"])
    return res


# ------------------------------------------------------------------ D: not everything is chaotic
def simple_pendulum(theta0_deg, T, dt, L=1.0):
    def f(t, y):
        return [y[1], -P.g / L * math.sin(y[0])]
    te = np.arange(int(round(T / dt)) + 1) * dt
    sol = solve_ivp(f, (0, te[-1]), [math.radians(theta0_deg), 0.0], t_eval=te, **TIGHT_SOLVER)
    return te, sol.y


def exp_d(T=60.0, dt=1 / 60, delta=1e-3):
    out = {}
    # 1. simple pendulum, L = 2 m (same total reach), 120 degrees
    t, a = simple_pendulum(120, T, dt, L=2.0); _, b = simple_pendulum(120 + delta, T, dt, L=2.0)
    sep = 2.0 * np.hypot(np.sin(a[0]) - np.sin(b[0]), np.cos(a[0]) - np.cos(b[0]))
    out["simple_pendulum"] = dict(desc="single pendulum, L = 2 m, 120 deg", start=[120], sep=sep)
    # 2. low-energy double pendulum
    for key, (t1, t2, desc) in {"low_energy_double": (10, 10, "double pendulum, 10 deg / 10 deg (low energy)"),
                                "chaotic_double": (HERO["theta1_deg"], HERO["theta2_deg"], "double pendulum, 120 deg / -10 deg (hero)")}.items():
        _, A = simulate(deg2state(t1, t2), P, T, dt, TIGHT_SOLVER)
        _, B = simulate(deg2state(t1 + delta, t2), P, T, dt, TIGHT_SOLVER)
        out[key] = dict(desc=desc, start=[t1, t2], sep=endpoint_separation(A, B, P), A=A, B=B,
                        energy_J=float(energy(deg2state(t1, t2), P)))
    res = {}
    for k, v in out.items():
        s = v["sep"]
        res[k] = dict(description=v["desc"], delta_deg=delta, max_sep_m=r(s.max(), 7),
                      sep_at={str(x): r(np.interp(x, t, s), 7) for x in (5, 10, 20, 30, 60)},
                      t_10cm_s=r(first_crossing(t, s, HORIZON_TOL), 3), energy_J=v.get("energy_J"))
    np.savez_compressed(os.path.join(HI, "regular_vs_chaotic.npz"), t=t, simple_a=a, simple_b=b,
                        low_A=out["low_energy_double"]["A"], low_B=out["low_energy_double"]["B"],
                        sep_simple=out["simple_pendulum"]["sep"], sep_low=out["low_energy_double"]["sep"],
                        sep_chaos=out["chaotic_double"]["sep"])
    print("D:", {k: (v["max_sep_m"], v["t_10cm_s"]) for k, v in res.items()})
    return res


# ------------------------------------------------------------------ E: prediction horizon vs uncertainty
def exp_e(T=60.0, dt=1 / 100):
    deltas = np.logspace(-7, 0, 22)         # degrees
    s0 = deg2state(HERO["theta1_deg"], HERO["theta2_deg"])
    t, A = simulate(s0, P, T, dt, TIGHT_SOLVER)
    _, A10 = simulate(s0, P, T, dt, REF_SOLVER)
    rng = np.random.default_rng(SEED + 1)
    dirs = [(1, 0), (-1, 0), (0, 1), (0, -1)] + [tuple(v / np.linalg.norm(v)) for v in rng.normal(size=(8, 2))]
    rows = []
    for d in deltas:
        hs, hs10 = [], []
        for (u1, u2) in dirs:
            s1 = deg2state(HERO["theta1_deg"] + d * u1, HERO["theta2_deg"] + d * u2)
            _, B = simulate(s1, P, T, dt, TIGHT_SOLVER)
            hs.append(first_crossing(t, endpoint_separation(A, B, P), HORIZON_TOL))
            if (u1, u2) == (1, 0):
                _, B10 = simulate(s1, P, T, dt, REF_SOLVER)
                hs10.append(first_crossing(t, endpoint_separation(A10, B10, P), HORIZON_TOL))
        h = np.array([np.nan if x is None else x for x in hs])
        rows.append(dict(delta_deg=float(d), n_directions=len(dirs), horizon_theta1_plus_s=r(hs[0], 3),
                         horizon_theta1_plus_ref_solver_s=r(hs10[0], 3),
                         converged=hs[0] is not None and hs10[0] is not None and abs(hs[0] - hs10[0]) < 0.1,
                         median_s=r(np.nanmedian(h), 3), min_s=r(np.nanmin(h), 3), max_s=r(np.nanmax(h), 3),
                         never_exceeded=int(np.isnan(h).sum())))
    with open(os.path.join(DS, "prediction_horizons.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
    # slope of median horizon vs log10(delta) over converged rows (seconds gained per 10x better start)
    ok = [x for x in rows if x["converged"] and x["median_s"] is not None and x["delta_deg"] <= 0.1]
    xs = np.log10([x["delta_deg"] for x in ok]); ys = np.array([x["median_s"] for x in ok])
    slope = float(np.polyfit(xs, ys, 1)[0]) if len(ok) > 2 else None
    print("E:", [(f"{x['delta_deg']:.1e}", x["median_s"], x["converged"]) for x in rows])
    print("E: seconds gained per 10x smaller uncertainty:", slope)
    return rows, dict(seconds_per_decade=r(-slope, 3) if slope else None, fit_points=len(ok))


# ------------------------------------------------------------------ F: finite-time Lyapunov exponent
def benettin(s0, T=200.0, d0=1e-9, tau=0.1):
    """Two-trajectory renormalization (Benettin et al. 1980) in the normalized state space."""
    w0 = math.sqrt(P.g / P.L1)
    scale = np.array([1.0, w0, 1.0, w0])
    a = np.array(s0, float)
    v = np.array([1.0, 0.0, 0.0, 0.0])   # initial direction: theta1 only (matches the experiment)
    b = a + d0 * v * scale
    logs, ts = [], []
    acc = 0.0; tt = 0.0
    while tt < T - 1e-9:
        ya = solve_ivp(rhs, (0, tau), a, args=(P,), **TIGHT_SOLVER).y[:, -1]
        yb = solve_ivp(rhs, (0, tau), b, args=(P,), **TIGHT_SOLVER).y[:, -1]
        dv = (yb - ya) / scale
        dist = np.linalg.norm(dv)
        acc += math.log(dist / d0); tt += tau
        ts.append(tt); logs.append(acc / tt)
        a = ya; b = ya + d0 * dv / dist * scale
    return np.array(ts), np.array(logs)


def exp_f():
    s0 = deg2state(HERO["theta1_deg"], HERO["theta2_deg"])
    ts, lam = benettin(s0)
    # slope of log(state distance) for the 0.001 deg pair during its exponential phase (descriptive only)
    t, A = simulate(s0, P, 30, 0.01, TIGHT_SOLVER)
    _, B = simulate(deg2state(HERO["theta1_deg"] + 1e-3, HERO["theta2_deg"]), P, 30, 0.01, TIGHT_SOLVER)
    D = state_distance(A, B, P)
    win = (D > 3 * D[0]) & (D < 0.05)
    i = np.nonzero(win)[0]
    fit = np.polyfit(t[i], np.log(D[i]), 1) if len(i) > 10 else [None]
    # low-energy regular case for contrast
    ts_low, lam_low = benettin(deg2state(10, 10), T=200.0)
    res = dict(method="Benettin two-trajectory renormalization; d0 = 1e-9 in normalized state space "
                      "(angles in rad, angular velocities divided by sqrt(g/L1)); renormalize every 0.1 s; DOP853 rtol 1e-12",
               ftle_hero_per_s={str(k): r(np.interp(k, ts, lam), 4) for k in (10, 20, 50, 100, 200)},
               ftle_low_energy_per_s={str(k): r(np.interp(k, ts_low, lam_low), 4) for k in (10, 20, 50, 100, 200)},
               pair_log_slope_per_s=r(fit[0], 4) if fit[0] is not None else None,
               pair_fit_window_s=[r(t[i[0]], 2), r(t[i[-1]], 2)] if len(i) else None,
               doubling_time_s=r(math.log(2) / np.interp(200, ts, lam), 3),
               limitations=["Finite-time estimate over 200 s; converges slowly and depends on the trajectory segment.",
                            "Low-energy value is not exactly zero at finite time; it decays roughly like log(t)/t for regular motion.",
                            "The pair slope is a descriptive growth rate for one perturbation, not a Lyapunov exponent."])
    np.savez_compressed(os.path.join(HI, "ftle.npz"), t=ts, lam=lam, t_low=ts_low, lam_low=lam_low)
    print("F:", res["ftle_hero_per_s"], res["ftle_low_energy_per_s"], res["pair_log_slope_per_s"])
    return res


# ------------------------------------------------------------------ G: sensitivity map
def exp_g(n=256, T_marks=(5.0, 10.0, 20.0, 30.0), h=2e-3, d0=1e-8, tau=0.1):
    """Vectorized RK4 (validated against DOP853 in tests) over an n x n grid of (theta1, theta2), zero velocity.
    Metric: finite-time Lyapunov estimate (Benettin, theta1 perturbation, normalized state space)."""
    ang = np.linspace(-180, 180, n, endpoint=False) + 180 / n   # cell centres, avoids exactly +-180
    T1, T2 = np.meshgrid(ang, ang)                              # rows: theta2, cols: theta1
    N = T1.size
    w0 = math.sqrt(P.g / P.L1); scale = np.array([1.0, w0, 1.0, w0])[:, None]
    a = np.stack([np.radians(T1.ravel()), np.zeros(N), np.radians(T2.ravel()), np.zeros(N)])
    b = a.copy(); b[0] += d0
    E0 = energy(a, P)
    acc = np.zeros(N); out = {}
    steps = int(round(tau / h)); tt = 0.0
    t0 = time.time()
    def step(s):
        k1 = rhs(0, s, P); k2 = rhs(0, s + 0.5 * h * k1, P); k3 = rhs(0, s + 0.5 * h * k2, P); k4 = rhs(0, s + h * k3, P)
        return s + (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4)
    while tt < max(T_marks) - 1e-9:
        for _ in range(steps):
            a = step(a); b = step(b)
        tt += tau
        dv = (b - a) / scale
        dv[0] = wrap(dv[0]); dv[2] = wrap(dv[2])
        dist = np.sqrt((dv ** 2).sum(0))
        acc += np.log(dist / d0)
        b = a + (d0 * dv / dist) * scale
        for m in T_marks:
            if abs(tt - m) < 1e-6:
                out[m] = (acc / tt).reshape(n, n).astype(np.float32)
                print(f"G: T={m}s done ({time.time()-t0:.0f}s)", flush=True)
    drift = np.abs(energy(a, P) - E0)
    np.savez_compressed(os.path.join(DS, "sensitivity_map.npz"), angles_deg=ang.astype(np.float32),
                        **{f"ftle_T{int(m)}": out[m] for m in T_marks}, energy_J=E0.reshape(n, n).astype(np.float32),
                        energy_drift_J=drift.reshape(n, n).astype(np.float32))
    res = dict(grid=n, angle_range_deg=[-180, 180], metric="finite-time Lyapunov estimate (1/s), Benettin method",
               perturbation="theta1 + 1e-8 rad, renormalized every 0.1 s in normalized state space",
               integrator=f"vectorized RK4, h = {h} s", durations_s=list(T_marks),
               energy_drift_J=dict(median=float(np.median(drift)), p99=float(np.percentile(drift, 99)), max=float(drift.max())),
               stats={str(int(m)): dict(median=float(np.median(out[m])), p90=float(np.percentile(out[m], 90)),
                                        frac_above_0p5=float((out[m] > 0.5).mean())) for m in T_marks},
               hero_cell_ftle_T20=float(out[20.0][np.argmin(abs(ang + 10)), np.argmin(abs(ang - 120))]),
               limitations=["Finite-time metric; values change with duration, perturbation direction and integrator.",
                            "Only zero initial velocities are mapped (one 2D slice of a 4D state space).",
                            "Not a definitive classification of chaotic versus regular motion."])
    print("G:", json.dumps(res["stats"]))
    return res


def main():
    t0 = time.time()
    cfg = config()
    A = exp_a(); Brows, _, _ = exp_b(); C = exp_c(); D = exp_d(); Erows, Efit = exp_e(); F = exp_f()
    G = None if "--skip-map" in sys.argv else exp_g()
    summ = dict(config=cfg, A_hero=A, B_sweep=Brows, C_ensemble=C, D_regular_vs_chaotic=D,
                E_prediction_horizon=dict(rows=Erows, fit=Efit), F_lyapunov=F, G_map=G,
                runtime_s=round(time.time() - t0, 1), generated=time.strftime("%Y-%m-%d %H:%M:%S"))
    if G is None and os.path.exists(os.path.join(DS, "experiment_summary.json")):
        old = json.load(open(os.path.join(DS, "experiment_summary.json")))
        summ["G_map"] = old.get("G_map")
    jdump(summ, "experiment_summary.json")
    print(f"done in {time.time()-t0:.0f}s")


if __name__ == "__main__":
    main()
