"""Export simulation data for the video renderer (visuals/engine.js) into production/data/. Every moving pendulum in the
video is driven by these arrays: nothing is hand-animated.  python3 production/export_visual_data.py"""
import json, math, os, sys
import numpy as np
from PIL import Image
from scipy.integrate import solve_ivp

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)
from simulation.pendulum import Params, deg2state, simulate, endpoint_separation, TIGHT_SOLVER, REF_SOLVER, rk4

OUT = os.path.join(HERE, "data"); os.makedirs(OUT, exist_ok=True)
DS = os.path.join(ROOT, "datasets"); HI = os.path.join(DS, "hires")
P = Params()
S = json.load(open(os.path.join(DS, "experiment_summary.json")))
meta = {}

# hero, 240 Hz, [A th1 w1 th2 w2, B th1 w1 th2 w2]
h = np.load(os.path.join(HI, "hero.npz"))
arr = np.concatenate([h["A"], h["B"]]).T.astype(np.float32)
arr.tofile(os.path.join(OUT, "hero.bin"))
meta["hero"] = dict(dt=float(h["t"][1] - h["t"][0]), n=int(arr.shape[0]), stride=8, crossings=S["A_hero"]["threshold_crossings_s"],
                    valid_until=S["A_hero"]["numerical_validated_until_s"], initial_gap_m=S["A_hero"]["initial_endpoint_separation_m"])

# ensemble, 60 Hz, [member][sample][th1, th2]
e = np.load(os.path.join(HI, "ensemble_trajectories.npz"))
ens = np.stack([e["theta1"], e["theta2"]], -1).astype(np.float32)   # (n, nt, 2)
ens.tofile(os.path.join(OUT, "ensemble.bin"))
meta["ensemble"] = dict(n=int(ens.shape[0]), nt=int(ens.shape[1]), dt=float(e["t"][1] - e["t"][0]), sigma_deg=float(e["sigma_deg"]),
                        rms=np.round(e["rms_spread_m"], 5).tolist(), delta_deg=np.round(e["delta_deg"], 7).tolist())

# sweep panels: B trajectories for selected deltas (60 Hz, 0-20 s) + all separation curves (60 Hz, 0-60 s)
dt = 1 / 60
panel_d = [0.0, 1e-4, 1e-3, 1e-2, 1e-1]
t, A = simulate(deg2state(120, -10), P, 20, dt, TIGHT_SOLVER)
pan = [A[[0, 2]].T.tolist()]
for d in panel_d:
    _, B = simulate(deg2state(120 + d, -10), P, 20, dt, TIGHT_SOLVER)
    pan.append(np.round(B[[0, 2]].T, 6).tolist())
sw = np.load(os.path.join(HI, "sweep.npz"))
meta["sweep"] = dict(dt=dt, panel_deltas=panel_d, deltas=sw["deltas"].tolist(),
                     rows=[{k: r[k] for k in ("delta_deg", "t_1cm_s", "t_10cm_s", "t_50cm_s", "t_100cm_s")} for r in S["B_sweep"]])
json.dump(dict(ref=np.round(A[[0, 2]].T, 6).tolist(), panels=pan[1:], curves=[np.round(sw[f"d{i}"][:1801], 7).tolist() for i in range(len(sw["deltas"]))]),
          open(os.path.join(OUT, "sweep.json"), "w"), separators=(",", ":"))

# regular vs chaotic (60 Hz, 0-60 s)
rv = np.load(os.path.join(HI, "regular_vs_chaotic.npz"))
json.dump(dict(dt=float(rv["t"][1] - rv["t"][0]), simple_a=np.round(rv["simple_a"][0], 6).tolist(), simple_b=np.round(rv["simple_b"][0], 6).tolist(),
               low_A=np.round(rv["low_A"][[0, 2]].T, 6).tolist(), low_B=np.round(rv["low_B"][[0, 2]].T, 6).tolist(),
               sep_simple=np.round(rv["sep_simple"], 9).tolist(), sep_low=np.round(rv["sep_low"], 9).tolist(), sep_chaos=np.round(rv["sep_chaos"], 7).tolist()),
          open(os.path.join(OUT, "regular.json"), "w"), separators=(",", ":"))
meta["regular"] = S["D_regular_vs_chaotic"]

# solver comparison: separation of the hero pair under 8 solver settings + numerical error of one trajectory
sv = {}
solvers = [("DOP853 rtol 1e-10", REF_SOLVER), ("DOP853 rtol 1e-12", TIGHT_SOLVER), ("DOP853 rtol 1e-13", dict(method="DOP853", rtol=1e-13, atol=1e-15)),
           ("Radau rtol 1e-11", dict(method="Radau", rtol=1e-11, atol=1e-13)), ("LSODA rtol 1e-12", dict(method="LSODA", rtol=1e-12, atol=1e-14))]
for name, so in solvers:
    t, X = simulate(deg2state(120, -10), P, 20, dt, so); _, Y = simulate(deg2state(120.001, -10), P, 20, dt, so)
    sv[name] = np.round(endpoint_separation(X, Y, P), 8).tolist()
for hh in (2e-3, 1e-3, 5e-4):
    t2, Z = rk4(np.stack([deg2state(120, -10), deg2state(120.001, -10)], 1), P, 20, hh, 1 / 60 if hh != 2e-3 else 1 / 50)
    sep = endpoint_separation(Z[:, 0], Z[:, 1], P)
    sv[f"RK4 h = {hh*1000:g} ms"] = np.round(np.interp(t, t2, sep), 8).tolist()
num = np.load(os.path.join(HI, "hero.npz"))
_, Aref = simulate(deg2state(120, -10), P, 30, dt, REF_SOLVER); _, Atig = simulate(deg2state(120, -10), P, 30, dt, TIGHT_SOLVER)
json.dump(dict(dt=dt, curves=sv, numerr=np.round(endpoint_separation(Aref, Atig, P), 14).tolist(),
               phys=np.round(endpoint_separation(*[simulate(deg2state(a, -10), P, 30, dt, TIGHT_SOLVER)[1] for a in (120, 120.001)], P), 8).tolist()),
          open(os.path.join(OUT, "solvers.json"), "w"), separators=(",", ":"))

# atlas images (inferno) + energy, and two sample trajectories
import matplotlib; matplotlib.use("Agg"); from matplotlib import cm
m = np.load(os.path.join(DS, "sensitivity_map.npz"))
hi = float(np.percentile(m["ftle_T20"], 99.7))
for k in ("ftle_T5", "ftle_T10", "ftle_T20", "ftle_T30"):
    v = np.clip(m[k] / hi, 0, 1)[::-1]   # rows: theta2 descending (image top = +180)
    Image.fromarray((cm.inferno(v)[..., :3] * 255).astype(np.uint8)).save(os.path.join(OUT, f"atlas_{k}.png"))
picks = {"calm": (20.0, 30.0), "sensitive": (150.0, 120.0)}
ptraj = {}
for name, (a, b) in picks.items():
    t, X = simulate(deg2state(a, b), P, 12, dt, TIGHT_SOLVER); _, Y = simulate(deg2state(a + 0.001, b), P, 12, dt, TIGHT_SOLVER)
    ang = m["angles_deg"]; i2 = int(np.argmin(abs(ang - b))); i1 = int(np.argmin(abs(ang - a)))
    ptraj[name] = dict(start=[a, b], A=np.round(X[[0, 2]].T, 6).tolist(), B=np.round(Y[[0, 2]].T, 6).tolist(),
                       ftle_T20=float(m["ftle_T20"][i2, i1]), sep_12s=float(endpoint_separation(X, Y, P)[-1]))
json.dump(ptraj, open(os.path.join(OUT, "atlas_picks.json"), "w"), separators=(",", ":"))
meta["atlas"] = dict(scale_max=hi, hero_ftle_T20=S["G_map"]["hero_cell_ftle_T20"], picks={k: dict(start=v["start"], ftle_T20=v["ftle_T20"], sep_12s=v["sep_12s"]) for k, v in ptraj.items()})

# Lorenz (1963) system, two starts 1e-6 apart: a real simulation for the "matters" scene
def lorenz(t, y, s=10.0, r=28.0, b=8 / 3):
    x, yy, z = y
    return [s * (yy - x), x * (r - z) - yy, x * yy - b * z]
te = np.arange(0, 50, 0.005)
L1 = solve_ivp(lorenz, (0, te[-1]), [1.0, 1.0, 1.0], t_eval=te, method="DOP853", rtol=1e-11, atol=1e-12).y
L2 = solve_ivp(lorenz, (0, te[-1]), [1.0 + 1e-6, 1.0, 1.0], t_eval=te, method="DOP853", rtol=1e-11, atol=1e-12).y
json.dump(dict(dt=0.005, params=dict(sigma=10, rho=28, beta="8/3"), a=np.round(L1.T, 4).tolist(), b=np.round(L2.T, 4).tolist()),
          open(os.path.join(OUT, "lorenz.json"), "w"), separators=(",", ":"))

meta["horizons"] = S["E_prediction_horizon"]
meta["ftle"] = S["F_lyapunov"]
fl = np.load(os.path.join(HI, "ftle.npz"))
meta["ftle_curve"] = dict(t=np.round(fl["t"][::5], 2).tolist(), lam=np.round(fl["lam"][::5], 4).tolist())
json.dump(meta, open(os.path.join(OUT, "meta.json"), "w"), indent=0)
print("exported:", sorted(os.listdir(OUT)))
print(meta["atlas"])
