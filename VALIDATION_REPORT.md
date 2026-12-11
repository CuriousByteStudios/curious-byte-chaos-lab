# Validation report

Generated from `datasets/scientific_validation.json` (2026-12-10) and `datasets/browser_consistency.json`.
Reproduce with:

```
python3 -m unittest tests.test_physics
node tests/test_browser.mjs
python3 tests/write_validation.py
python3 tests/app_smoke.py
```

**Result: all 8 physics tests pass, plus the browser consistency and app smoke tests.**

| # | Test (brief §) | Criterion | Measured | Result |
|---|---|---|---|---|
| 0 | Equations vs a symbolic Lagrangian derivation (SymPy) | closed form = matrix form = SymPy at random states | agree to machine precision | PASS |
| 1 | Identical initial conditions | two runs with identical starts never differ | max state difference **0.0** over 30 s | PASS |
| 2 | Energy conservation | normalized drift < 1e-6 | E₀ = 0.14904 J. Max drift over 60 s: **7.08e-10 J** with tight DOP853, normalized **2.4e-11**; **1.04e-7 J** with reference DOP853, normalized 3.5e-9 | PASS |
| 3 | Small-angle behaviour | matches the linear normal modes | slow-mode period 2.6211 s predicted; max relative error vs linear solution **2.1e-6** | PASS |
| 4 | Equilibrium | stays at rest when started at rest at the bottom | max state **0.0** over 60 s | PASS |
| 5 | Numerical convergence | divergence timing independent of the solver | 8 solver settings (DOP853 ×3, Radau, LSODA, RK4 ×3) agree on crossing times within **2.2 µs** at 1 cm, **47 µs** at 10 cm and **7.3 µs** at 50 cm. RK4 error ratios at t = 1 s for h = 4/2/1 ms are > 12, consistent with 4th order | PASS |
| 6 | Browser consistency | JS RK4 (h = 1/1200 s) vs Python DOP853 (tight) | max endpoint error **8.98e-7 m** for t ≤ 8 s. 10 cm crossing **8.8238 s** (browser) vs 8.8237 s (Python). Energy drift **1.5e-8 J** over 30 s | PASS |
| 7 | Coordinate conversion | rod lengths preserved | max rod-length error 2.2e-16 m | PASS |
| 8 | Frame-rate independence | same physics at any display rate | 30 Hz vs 120 Hz output at t = 6 s: difference **0.0**, bit-identical | PASS |

## Validated interval

The tight and reference solvers stay within 1 mm (or 1% of the separation) of each other until **17.175 s** on the hero trajectory. After that, rounding error becomes comparable to the physical separation. The browser and Python solutions likewise drift apart after the validated interval: 7.9 µm at 12 s, 38 µm at 15 s and 1.1 cm at 20 s. That is expected for a chaotic system and is stated in the app.

## Sensitivity map integrity

The 65,536 vectorized RK4 runs (h = 2 ms, 30 s) had a median energy drift of 4.9e-7 J, a 99th-percentile drift of 5.9e-6 J and a maximum of 1.7e-5 J.

## App checks (`tests/app_smoke.py`, Playwright, desktop 1440×900 and mobile 390×844)

All five tabs render, there are 0 console errors and the CSP has no violations. Hash routing works and the atlas click-through loads the Arena. Screenshots are in `tests/shots/`.

## Not validated / out of scope

- No comparison with a physical pendulum. This is an ideal model, which is stated wherever it is relevant.
- The Lyapunov estimates are finite-time values. They are reported with their duration and are not claimed to be converged asymptotic exponents.
