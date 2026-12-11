# Scientific methodology — Curious Byte: Can We Predict Chaos?

Engine version 1.0.0 · Python 3.9.6 · NumPy 2.0.2 · SciPy 1.13.1 · random seed 20261210.
Every number in the video, the Chaos Lab and the publishing drafts comes from the files in `datasets/` that `experiments/run_all.py` produces.

## 1. The model

A planar double pendulum made of two point masses on massless rigid rods, with a frictionless pivot, no air drag and uniform gravity.

| symbol | value | meaning |
|---|---|---|
| m₁, m₂ | 1 kg, 1 kg | bob masses |
| L₁, L₂ | 1 m, 1 m | rod lengths |
| g | 9.81 m/s² | gravitational acceleration (Moon 1.62, Mars 3.71 in the app presets) |

**Conventions.** Angles are measured from the downward vertical, counter-clockwise positive. The pivot is at the origin with the y axis up. The state vector is s = [θ₁, ω₁, θ₂, ω₂]. The "endpoint" or "tip" is the outer bob. Angles are entered in degrees and converted to radians internally. All quantities are in SI units.

### Equations of motion

From the Lagrangian ℒ = T − V, with Δ = θ₁ − θ₂ and D = 2m₁ + m₂ − m₂ cos 2Δ:

```
θ₁' = ω₁
θ₂' = ω₂
ω₁' = [ −g(2m₁+m₂) sin θ₁ − m₂ g sin(θ₁ − 2θ₂) − 2 sin Δ · m₂ (ω₂² L₂ + ω₁² L₁ cos Δ) ] / (L₁ D)
ω₂' = [ 2 sin Δ · ( ω₁² L₁ (m₁+m₂) + g (m₁+m₂) cos θ₁ + ω₂² L₂ m₂ cos Δ ) ] / (L₂ D)
```

Total energy:

```
T = ½(m₁+m₂) L₁² ω₁² + ½ m₂ L₂² ω₂² + m₂ L₁ L₂ ω₁ ω₂ cos Δ
V = −(m₁+m₂) g L₁ cos θ₁ − m₂ g L₂ cos θ₂
```

**Independent checks.** `simulation/pendulum.py` has two implementations: the closed form above (`rhs`) and a 2×2 mass-matrix solve (`rhs_matrix`). `tests/test_physics.py` derives the equations symbolically from the Lagrangian with SymPy and compares all three at random states.

## 2. Numerical methods

| use | method | settings |
|---|---|---|
| Reference trajectories | SciPy `solve_ivp`, DOP853 (Dormand–Prince 8(5,3)) | rtol 1e-10, atol 1e-12 |
| Tight solver (convergence, validated interval) | DOP853 | rtol 1e-12, atol 1e-14 |
| Cross-checks | Radau 1e-11; LSODA 1e-12; RK4 at h = 2, 1, 0.5 ms | — |
| Browser (Chaos Lab) | fixed-step classical RK4 | h = 1/1200 s |
| Sensitivity map (65,536 starts) | vectorized RK4 | h = 2 ms |

The browser step of 1/1200 s divides 1/30, 1/60, 1/120 and 1/240 s exactly, so samples at any of those frame rates come from the same step sequence; physics never depends on the display frame rate. A step of h = 8 ms was tested and is unstable for these energies, so it is not used.

**Validated interval.** A chaotic trajectory cannot be computed accurately forever, because every numerical error grows like a physical perturbation. Each hero trajectory is computed with both the reference and the tight solver. The interval ends when the solver-to-solver difference exceeds 1 mm or 1% of the measured separation. For the hero pair this happens at **17.175 s**. The video shows the actual trajectories only up to 16.9 s and labels everything after that.

## 3. Experiments

| id | question | method | output |
|---|---|---|---|
| A | What does a 0.001° change do? | Hero A: θ₁ = 120°, θ₂ = −10°, at rest. Hero B: θ₁ + 0.001°. 60 s at 240 Hz. | `hero_experiment.json`, `hires/hero.npz` |
| B | How does the timing depend on the size of the change? | δθ₁ ∈ {0, 1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 0.1, 1}°; first crossing of 1, 10, 50 and 100 cm, each checked against the reference solver | `perturbation_sweep.csv` |
| C | One beginning, many futures | 500 members, θ₁ = 120° + N(0, 0.001°), member 0 unperturbed, seed 20261210, 40 s | `hires/ensemble_trajectories.npz` |
| D | Is it always like this? | Simple pendulum (2 m, 120°), low-energy double (10°/10°) and hero, each nudged by 0.001° | `hires/regular_vs_chaotic.npz` |
| E | How long can we predict? | Horizon = first time the endpoint error exceeds 10 cm; 22 starting errors from 1e-7° to 1°, 12 perturbation directions in (θ₁, θ₂) each | `prediction_horizons.csv` |
| F | How fast do differences grow? | Benettin two-trajectory renormalization, d₀ = 1e-9 in normalized state space (angles in rad, ω/√(g/L₁)), renormalized every 0.1 s, 200 s | `hires/ftle.npz` |
| G | Where is the pendulum sensitive? | 256 × 256 starts (θ₁, θ₂ ∈ [−180°, 180°], at rest); finite-time Lyapunov estimate at T = 5, 10, 20, 30 s | `sensitivity_map.npz` |

**Thresholds.** Two runs are "noticeably different" when the tips are 10 cm apart and "clearly different" at 50 cm. The prediction tolerance is 10 cm.

## 4. Visual honesty rules applied in production

- Every pendulum position on screen is read from simulation output (`production/data/`). Nothing is keyframed by hand.
- The 0.001° angle inset is drawn exaggerated and is labelled "angle exaggerated for visibility · not to scale".
- The separation meter shows the measured separation. It goes down when the data goes down: 9.75 cm at 9 s, then 3.8 cm at 10 s.
- Slow motion and speed-ups are labelled on screen.
- The Lorenz scene is a real simulation of the 1963 equations (σ = 10, ρ = 28, β = 8/3, two starts 1e-6 apart), labelled SIMULATED.
- The weather and turbulence particles are closed-form motion, not fluid simulations. They are labelled CONCEPTUAL ILLUSTRATION.
- The map is described as a finite-time sensitivity estimate, not as a definitive chaos classification.

## 5. Limitations

- This is an idealized model: no friction, drag, rod mass or pivot play. A real pendulum loses energy and diverges for additional reasons.
- Lyapunov values are finite-time estimates. They depend on duration, perturbation direction and integrator.
- The map covers only starts at rest, which is one 2D slice of a 4D state space.
- The weather comparison illustrates the mechanism (sensitive dependence, Lorenz 1963). It is not a statement about forecast skill limits.

## 6. References (verified on Crossref)

1. Lorenz, E. N. (1963). Deterministic nonperiodic flow. *J. Atmos. Sci.* 20, 130–141. doi:10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2
2. Shinbrot, T., Grebogi, C., Wisdom, J., Yorke, J. A. (1992). Chaos in a double pendulum. *Am. J. Phys.* 60, 491–499. doi:10.1119/1.16860
3. Levien, R. B., Tan, S. M. (1993). Double pendulum: An experiment in chaos. *Am. J. Phys.* 61, 1038–1044. doi:10.1119/1.17335
4. Stachowiak, T., Okada, T. (2006). A numerical analysis of chaos in the double pendulum. *Chaos, Solitons & Fractals* 29, 417–422. doi:10.1016/j.chaos.2005.08.032
5. Benettin, G., Galgani, L., Giorgilli, A., Strelcyn, J.-M. (1980). Lyapunov characteristic exponents for smooth dynamical systems… Part 1: Theory. *Meccanica* 15, 9–20. doi:10.1007/BF02128236
6. Dormand, J. R., Prince, P. J. (1980). A family of embedded Runge-Kutta formulae. *J. Comput. Appl. Math.* 6, 19–26. doi:10.1016/0771-050X(80)90013-3
7. Virtanen, P. et al. (2020). SciPy 1.0: fundamental algorithms for scientific computing in Python. *Nature Methods* 17, 261–272. doi:10.1038/s41592-019-0686-2
8. Zhang, F. et al. (2019). What is the predictability limit of midlatitude weather? *J. Atmos. Sci.* 76, 1077–1091. doi:10.1175/JAS-D-18-0269.1
