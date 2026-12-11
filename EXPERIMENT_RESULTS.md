# Experiment results

All values come from `datasets/experiment_summary.json` (generated 2026-12-10, runtime 570 s). Methods are in `SCIENTIFIC_METHODOLOGY.md`.

## A — The 0.001° hero experiment

Pendulum A starts at θ₁ = 120°, θ₂ = −10°, at rest. Pendulum B is identical except θ₁ is 0.001° larger.

| quantity | value |
|---|---|
| Initial tip-to-tip gap | 17.45 µm (0.017 mm) |
| Tips 1 cm apart | 6.383 s |
| Tips 10 cm apart ("noticeable") | **8.824 s** |
| Tips 50 cm apart ("clearly different") | 11.409 s |
| Tips 1 m apart | 11.655 s |
| Largest separation inside the validated interval | 2.537 m at 13.97 s |
| Validated interval | 0 – 17.175 s |
| Energy | 0.14904 J (A), 0.14933 J (B) |

The growth is not monotonic. At 9 s the tips are 9.75 cm apart, and at 10 s they are back to 3.8 cm before separating for good: 1.12 m at 12 s. The tips come back within 8.9 cm near 17 s, then diverge again.

## B — How big does the change have to be?

| starting difference | 1 cm | 10 cm | 50 cm | 1 m |
|---|---|---|---|---|
| 0 (exact copy) | never | never | never | never |
| 0.000001° | 14.72 s | **16.16 s** | 18.00 s | 19.06 s |
| 0.00001° | 11.51 s | 13.84 s | 15.62 s | 16.16 s |
| 0.0001° | 8.81 s | 11.51 s | 13.34 s | 13.58 s |
| 0.001° | 6.38 s | 8.82 s | 11.41 s | 11.66 s |
| 0.01° | 5.67 s | 6.39 s | 8.55 s | 9.08 s |
| 0.1° | 2.75 s | 5.69 s | 6.21 s | 7.15 s |
| 1° | 0 s (already > 1 cm) | **2.75 s** | 4.31 s | 5.57 s |

Every crossing agrees with the reference solver to within 0.001 s. The exact copy shows zero separation for the whole run.

## C — Ensemble: 500 pendulums

θ₁ = 120° + N(0, 0.001°), seed 20261210. The realised deltas range from −0.00315° to +0.00292°. Member 0 is unperturbed.

| time | 0 s | 4 s | 6 s | 8 s | 10 s | 12 s | 20 s | 40 s |
|---|---|---|---|---|---|---|---|---|
| RMS spread of tips | 0.02 mm | 0.17 mm | 2.94 mm | 3.7 cm | 5.3 cm | 1.21 m | 1.19 m | 1.21 m |

The RMS spread reaches 10 cm at 8.81 s and 50 cm at 10.80 s. Half the members are more than 10 cm from the ensemble mean by 10.30 s. The spread saturates near 1.2 m, which is the scale of the region the tip can reach.

## D — Regular versus chaotic (same 0.001° nudge, 60 s)

| system | maximum tip separation over 60 s | reaches 10 cm? |
|---|---|---|
| Single pendulum, 2 m, released at 120° | 2.86 mm | no |
| Double pendulum, gentle 10° / 10° | **0.027 mm** | no |
| Double pendulum, hero 120° / −10° | 3.55 m | yes, 8.82 s |

## E — Prediction horizon (10 cm tolerance, 12 perturbation directions)

| starting error | median horizon | range over 12 directions |
|---|---|---|
| 1° | 2.7 s | — |
| 0.001° | **8.64 s** | 8.52 – 10.79 s |
| 0.000001° | **16.10 s** | 16.03 – 19.05 s |
| 0.0000001° | 19.08 s | 18.06 – 20.03 s |

A log-linear fit over 19 starting errors gives **+2.35 s of prediction per tenfold improvement** in precision. A thousand times more precision (0.001° → 0.000001°) adds about 7.5 s. The video says "about seven seconds".

## F — Lyapunov estimate (Benettin)

| duration | hero (1/s) | low energy 10°/10° (1/s) |
|---|---|---|
| 10 s | 0.926 | 0.062 |
| 50 s | 1.085 | 0.0022 |
| 200 s | **0.985** | 0.0047 |

Doubling time ln 2 / 0.985 = **0.70 s**. The slope of log-separation for the hero pair over 0.49–8.13 s is 0.987 per second. These are finite-time estimates; see the limitations.

## G — Chaos Atlas (sensitivity map)

65,536 starts on a 256 × 256 grid, both rods at rest.

| duration | median FTLE (1/s) | 90th percentile | share above 0.5/s |
|---|---|---|---|
| 5 s | 0.72 | 1.68 | 63% |
| 10 s | 0.78 | 1.57 | 60% |
| 20 s | 0.83 | 1.50 | 60% |
| 30 s | 0.86 | 1.47 | 61% |

At T = 20 s the hero's cell has FTLE 0.79/s, close to the median and outside the calm central island. Two example picks from the atlas:
- Calm (20°, 30°): FTLE 0.011/s, 2.7e-5 m apart after 12 s.
- Sensitive (150°, 120°): FTLE 1.69/s, 1.45 m apart after 12 s.

## Conclusion

The same equations with almost the same start produce futures that are completely different after a few seconds. More precise starting values buy only a little extra prediction time, about 2.35 s per tenfold improvement here. Deterministic does not always mean predictable. This does not apply to every start: low-energy motion stays predictable for the whole run.
