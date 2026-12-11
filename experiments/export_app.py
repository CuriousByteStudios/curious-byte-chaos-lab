"""Export compact public datasets for the static app (app/data/) from datasets/.  python3 experiments/export_app.py"""
import csv, json, os, shutil, sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DS = os.path.join(ROOT, "datasets"); HI = os.path.join(DS, "hires"); OUT = os.path.join(ROOT, "app", "data")
os.makedirs(OUT, exist_ok=True)
S = json.load(open(os.path.join(DS, "experiment_summary.json")))


def rows(name):
    with open(os.path.join(DS, name)) as f:
        out = []
        for r in csv.DictReader(f):
            d = {}
            for k, v in r.items():
                if v in ("True", "False"): d[k] = v == "True"
                elif v == "": d[k] = None
                else:
                    try: d[k] = float(v)
                    except ValueError: d[k] = v
            out.append(d)
        return out


# summary (no big arrays)
summary = dict(config=S["config"], hero=S["A_hero"], sweep=rows("perturbation_sweep.csv"), ensemble=S["C_ensemble"],
               regular=S["D_regular_vs_chaotic"], horizons=rows("prediction_horizons.csv"), horizon_fit=S["E_prediction_horizon"]["fit"],
               lyapunov=S["F_lyapunov"], atlas=S["G_map"],
               validation=json.load(open(os.path.join(DS, "scientific_validation.json"))) if os.path.exists(os.path.join(DS, "scientific_validation.json")) else None,
               browser=json.load(open(os.path.join(DS, "browser_consistency.json"))) if os.path.exists(os.path.join(DS, "browser_consistency.json")) else None)
json.dump(summary, open(os.path.join(OUT, "summary.json"), "w"), separators=(",", ":"))

# separation curves (Experiment B), 10 samples per second, log-friendly (zeros kept as 0; the chart skips them)
sw = np.load(os.path.join(HI, "sweep.npz"))
t = sw["t"]; k = 6
curves = dict(dt=float(t[k] - t[0]), deltas=sw["deltas"].tolist(),
              curves=[np.round(sw[f"d{i}"][::k], 6).tolist() for i in range(len(sw["deltas"]))])
json.dump(curves, open(os.path.join(OUT, "sweep_curves.json"), "w"), separators=(",", ":"))

# regular vs chaotic separation curves (Experiment D)
rv = np.load(os.path.join(HI, "regular_vs_chaotic.npz"))
json.dump(dict(dt=float(rv["t"][k] - rv["t"][0]),
               simple=np.round(rv["sep_simple"][::k], 8).tolist(), low=np.round(rv["sep_low"][::k], 8).tolist(),
               chaos=np.round(rv["sep_chaos"][::k], 6).tolist()), open(os.path.join(OUT, "regular_curves.json"), "w"), separators=(",", ":"))

# ensemble spread (Experiment C)
en = np.load(os.path.join(HI, "ensemble_trajectories.npz"))
json.dump(dict(dt=float(en["t"][k] - en["t"][0]), rms=np.round(en["rms_spread_m"][::k], 5).tolist(),
               frac=np.round(en["frac_beyond_10cm"][::k], 4).tolist(), sigma_deg=float(en["sigma_deg"]), n=int(en["theta1"].shape[0]),
               seed=int(en["seed"])), open(os.path.join(OUT, "ensemble_spread.json"), "w"), separators=(",", ":"))

# atlas: uint8-quantized FTLE maps, one byte per cell, maps concatenated in order of 'durations'
if os.path.exists(os.path.join(DS, "sensitivity_map.npz")):
    m = np.load(os.path.join(DS, "sensitivity_map.npz"))
    keys = sorted([x for x in m.files if x.startswith("ftle_T")], key=lambda s: int(s[6:]))
    lo, hi = 0.0, float(max(np.percentile(m[x], 99.9) for x in keys))
    buf = bytearray(); meta = []
    for x in keys:
        q = np.clip(np.round((m[x] - lo) / (hi - lo) * 255), 0, 255).astype(np.uint8)
        buf += q.tobytes(); meta.append(dict(duration_s=int(x[6:])))
    e = m["energy_J"]
    buf += np.clip(np.round((e - e.min()) / (e.max() - e.min()) * 255), 0, 255).astype(np.uint8).tobytes()
    open(os.path.join(OUT, "atlas.bin"), "wb").write(bytes(buf))
    json.dump(dict(n=int(m["angles_deg"].shape[0]), angles_deg=[float(m["angles_deg"][0]), float(m["angles_deg"][-1])],
                   maps=meta, scale=[lo, hi], energy_scale=[float(e.min()), float(e.max())], quantization="uint8 linear",
                   layout="row-major, rows = theta2 ascending, cols = theta1 ascending; last block = energy (J)",
                   metric=S["G_map"]["metric"] if S.get("G_map") else None),
              open(os.path.join(OUT, "atlas.json"), "w"), separators=(",", ":"))

# downloadable datasets for the Science tab
dl = os.path.join(OUT, "downloads"); os.makedirs(dl, exist_ok=True)
for f in ("experiment_config.json", "experiment_summary.json", "perturbation_sweep.csv", "prediction_horizons.csv",
          "energy_validation.csv", "scientific_validation.json", "browser_consistency.json"):
    if os.path.exists(os.path.join(DS, f)): shutil.copy(os.path.join(DS, f), dl)
for f in ("SCIENTIFIC_METHODOLOGY.md",):
    if os.path.exists(os.path.join(ROOT, f)): shutil.copy(os.path.join(ROOT, f), dl)
tot = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(OUT) for f in fs)
print(f"app/data: {tot/1024:.0f} KiB")
