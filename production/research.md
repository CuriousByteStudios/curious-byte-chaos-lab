# Research and evidence trail

Each number spoken or shown in the episode, the Shorts, the thumbnails or the drafts is listed with its source.
Paths are relative to the repository root. `S` = `datasets/experiment_summary.json`, `V` = `datasets/scientific_validation.json`.

| claim (as narrated / shown) | value in data | source |
|---|---|---|
| "0.001 degrees" | δθ₁ = 0.001° | `S.config.hero.delta_deg` |
| "0.017 mm" starting tip gap | 1.745e-5 m | `S.A_hero.initial_endpoint_separation_m` |
| 1 kg, 1 m, 9.81 m/s² | m, L, g | `S.config.params` |
| 120°, −10°, at rest | hero start | `S.config.hero` |
| 1 cm apart at 6.38 s | 6.3826 s | `S.A_hero.threshold_crossings_s.1cm` |
| 10 cm apart at 8.82 s / "eight point eight seconds" | 8.8237 s | `S.A_hero.threshold_crossings_s.10cm` |
| "more than a metre apart", about 11.5–11.7 s | 1 m at 11.6545 s, 50 cm at 11.4086 s | `S.A_hero.threshold_crossings_s` |
| "drifted back together" | 9.75 cm at 9 s → 3.8 cm at 10 s | `S.A_hero.separation_at` |
| eight solver settings agree "within a ten-thousandth of a second" | max spread 4.7e-5 s at 10 cm | `V.convergence.max_spread_s` |
| "rounding errors only catch up after seventeen seconds" / validated until 17.2 s | 17.175 s | `S.A_hero.numerical_validated_until_s` |
| "doubles every seven tenths of a second" | doubling time 0.703 s; FTLE 0.985/s (200 s) | `S.F_lyapunov` |
| "a millionth of a degree held out for sixteen seconds" | 10 cm at 16.157 s | `S.B_sweep[δ=1e-6].t_10cm_s` |
| "about two and a third seconds" per tenfold precision | +2.347 s per decade | `S.E_prediction_horizon.fit.seconds_per_decade` |
| sweep bars (2.75, 5.69, 6.39, 8.82, 11.51, 13.84, 16.16 s) | t_10cm_s per δ | `S.B_sweep` |
| "five hundred" pendulums, "a few thousandths of a degree" | n = 500, σ = 0.001°, range −0.00315° to +0.00292° | `S.C_ensemble` |
| ensemble RMS spread readout | per-time RMS | `production/data/meta.json → ensemble.rms` (from `hires/ensemble_trajectories.npz`) |
| Short 2: "100 pendulums", deltas −0.00189° to +0.00245° | first 100 members | `hires/ensemble_trajectories.npz` |
| "less than three hundredths of a millimetre" (gentle double) | max 2.73e-5 m over 60 s | `S.D_regular_vs_chaotic.low_energy_double.max_sep_m` |
| single pendulum stays close (2.86 mm max) | 2.8613e-3 m | `S.D_regular_vs_chaotic.simple_pendulum.max_sep_m` |
| horizon 8.6 s (0.001°) and 16.1 s (0.000001°); "a thousand times more precision adds about seven seconds" | medians 8.638 s and 16.098 s, difference 7.46 s | `S.E_prediction_horizon.rows` |
| "sixty-five thousand" starts | 256² = 65,536 | `S.G_map.grid` |
| hero "outside the calm island" | hero cell FTLE 0.79/s vs median 0.83/s at T = 20 s | `S.G_map.hero_cell_ftle_T20`, `S.G_map.stats.20` |
| calm / sensitive picks | (20°, 30°) FTLE 0.011; (150°, 120°) FTLE 1.69 | `production/data/atlas_picks.json` |
| Lorenz 1963, σ 10, ρ 28, β 8/3, starts 1e-6 apart | simulated | `production/data/lorenz.json` |
| energy conserved to < 1e-9 J | 7.08e-10 J (tight), 1.04e-7 J (reference) | `V.energy` |
| browser matches Python | 8.98e-7 m (t ≤ 8 s) | `V.browser_consistency` |

## Literature (verified on Crossref, 2026-12-10)

Lorenz 1963; Shinbrot et al. 1992; Levien & Tan 1993; Stachowiak & Okada 2006; Benettin et al. 1980; Dormand & Prince 1980; Virtanen et al. 2020; Zhang et al. 2019. DOIs are in `SCIENTIFIC_METHODOLOGY.md`.

The weather line in the script ("Weather has far more going on than a pendulum…") refers to Lorenz's finding of sensitive dependence. It deliberately makes **no** claim about forecast-skill limits in days, so the Zhang et al. (2019) range is not quoted on screen.

## Corrections made during scripting (from checking the data)

| draft wording | why it was wrong | final wording |
|---|---|---|
| "split for good" at ~11.5 s | tips come back within 8.9 cm near 17 s | "really split" |
| hero is in a "bright" (sensitive) zone of the atlas | hero FTLE is at the median (49th percentile) | "outside the calm island, where tiny differences grow" |
| "within 0.003° of the others" | realised spread −0.00315° to +0.00292° | "differ by just a few thousandths of a degree" |
| "everywhere a pendulum can reach" | spread saturates at ~1.2 m RMS, not uniform coverage | "spread out across the space the pendulum can reach" |
