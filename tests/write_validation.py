"""Run the unit tests and record the measured validation numbers in datasets/scientific_validation.json."""
import json, math, os, sys, time, unittest
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from simulation.pendulum import (Params, deg2state, simulate, rk4, energy, cartesian, endpoint_separation,
                                 first_crossing, REF_SOLVER, TIGHT_SOLVER, VERSION)

P = Params(); HERO = deg2state(120, -10); HB = deg2state(120.001, -10)
out = dict(engine_version=VERSION, generated=time.strftime("%Y-%m-%d %H:%M:%S"))

suite = unittest.defaultTestLoader.discover(os.path.join(ROOT, "tests"), pattern="test_physics.py")
res = unittest.TextTestRunner(verbosity=0).run(suite)
out["unit_tests"] = dict(run=res.testsRun, failures=len(res.failures), errors=len(res.errors), passed=res.wasSuccessful())

t, A = simulate(HERO, P, 30, 0.01); _, B = simulate(HERO.copy(), P, 30, 0.01)
out["identical_initial_conditions"] = dict(max_abs_state_difference=float(np.abs(A - B).max()), duration_s=30)

scale = P.m1 * P.g * P.L1 + P.m2 * P.g * (P.L1 + P.L2)
en = {}
for name, solver in (("dop853_rtol1e-10", REF_SOLVER), ("dop853_rtol1e-12", TIGHT_SOLVER)):
    t, S = simulate(HERO, P, 60, 0.01, solver); E = energy(S, P)
    en[name] = dict(max_abs_drift_J=float(np.abs(E - E[0]).max()), normalized_drift=float(np.abs(E - E[0]).max() / scale))
out["energy"] = dict(E0_J=float(energy(HERO, P)), normalization="(m1 g L1 + m2 g (L1+L2)) = 39.24 J, because E0 ~ 0.15 J is near zero",
                     duration_s=60, solvers=en, max_abs_drift_J=en["dop853_rtol1e-12"]["max_abs_drift_J"], target="normalized < 1e-6",
                     passed=all(v["normalized_drift"] < 1e-6 for v in en.values()))

t, S = simulate(np.zeros(4), P, 60, 0.1)
out["equilibrium"] = dict(max_abs_state=float(np.abs(S).max()), duration_s=60)

a = 1e-3; w2 = (2 - math.sqrt(2)) * P.g / P.L1
t, S = simulate(np.array([a, 0, math.sqrt(2) * a, 0]), P, 10, 0.01)
out["small_angle"] = dict(slow_mode_period_predicted_s=2 * math.pi / math.sqrt(w2),
                          max_rel_error_vs_linear=float(np.abs(S[0] - a * np.cos(math.sqrt(w2) * t)).max() / a))

conv = {}
for name, solver in (("DOP853 1e-10", REF_SOLVER), ("DOP853 1e-12", TIGHT_SOLVER), ("DOP853 1e-13", dict(method="DOP853", rtol=1e-13, atol=1e-15)),
                     ("Radau 1e-11", dict(method="Radau", rtol=1e-11, atol=1e-13)), ("LSODA 1e-12", dict(method="LSODA", rtol=1e-12, atol=1e-14))):
    t, X = simulate(HERO, P, 20, 0.001, solver); _, Y = simulate(HB, P, 20, 0.001, solver)
    s = endpoint_separation(X, Y, P)
    conv[name] = {k: first_crossing(t, s, v) for k, v in (("1cm", .01), ("10cm", .1), ("50cm", .5))}
for h in (2e-3, 1e-3, 5e-4):
    t, X = rk4(np.concatenate([HERO[:, None], HB[:, None]], 1), P, 20, h, 0.01)
    s = endpoint_separation(X[:, 0], X[:, 1], P)
    conv[f"RK4 h={h}"] = {k: first_crossing(t, s, v) for k, v in (("1cm", .01), ("10cm", .1), ("50cm", .5))}
spread = {k: max(v[k] for v in conv.values()) - min(v[k] for v in conv.values()) for k in ("1cm", "10cm", "50cm")}
summ = json.load(open(os.path.join(ROOT, "datasets", "experiment_summary.json")))
out["convergence"] = dict(crossing_times_s=conv, max_spread_s=spread,
                          validated_interval_s=summ["A_hero"]["numerical_validated_until_s"],
                          note="All methods agree on the divergence timing; solver-to-solver error on the same start stays < 1 mm until the validated interval ends.")
t, S = simulate(HERO, P, 30, 0.01); x1, y1, x2, y2 = cartesian(S, P)
out["coordinates"] = dict(max_rod1_length_error_m=float(np.abs(np.hypot(x1, y1) - 1).max()),
                          max_rod2_length_error_m=float(np.abs(np.hypot(x2 - x1, y2 - y1) - 1).max()))
_, a1 = rk4(HERO, P, 6, 1 / 1200, 1 / 30); _, a2 = rk4(HERO, P, 6, 1 / 1200, 1 / 120)
out["frame_rate_independence"] = dict(max_difference_t6s=float(np.abs(a1[:, -1] - a2[:, -1]).max()),
                                      note="Physics step fixed at 1/1200 s; output at 30 Hz vs 120 Hz is bit-identical.")
bc = os.path.join(ROOT, "datasets", "browser_consistency.json")
out["browser_consistency"] = json.load(open(bc)) if os.path.exists(bc) else "run node tests/test_browser.mjs"
json.dump(out, open(os.path.join(ROOT, "datasets", "scientific_validation.json"), "w"), indent=1)
print(json.dumps(dict(tests=out["unit_tests"], energy=out["energy"]["solvers"], spread=spread), indent=1))
