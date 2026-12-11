# Curious Byte — Chaos Lab

**Same laws. Almost identical beginnings. Different futures.**

▶ **Try it live: https://curious-byte-chaos-lab.onrender.com**

🎬 **Watch the episode: https://youtu.be/S2Az11VvbK4**

The interactive lab and reproducible science behind the Curious Byte episode *"The Butterfly Effect Is Real. We Tested It !"*

Two identical double pendulums start 0.001° apart. Their tips are 0.017 mm apart at the start and 10 cm apart after 8.82 s. All numbers come from validated simulations in this repository.

## The Chaos Lab (`app/`)

A static website with no backend, no API keys, no tracking and no external requests. It uses three.js (vendored).

| tab | what it does |
|---|---|
| Chaos Arena | Two pendulums with editable angles, starting difference and gravity (Earth, Moon, Mars), plus presets. Views: side by side, overlay, cinematic, scientific and trails. Shows live separation, energy and charts |
| Butterfly Effect | 10–500 pendulums from almost the same start, rendered as rods, trails or 2D density |
| Prediction Horizon | Shows how long a prediction stays within a tolerance ring, and how much extra time better precision buys |
| Chaos Atlas | Sensitivity map of 65,536 starts. Click any point to run it in the Arena |
| Science Behind It | Equations, methods, validation, limitations, references and downloads |

The app is keyboard accessible, works on mobile and respects `prefers-reduced-motion`. Physics is fixed-step RK4 at h = 1/1200 s and does not depend on frame rate. It is validated against SciPy DOP853.

Run it locally:

```
python3 -m http.server 8765        # from the repository root
open http://127.0.0.1:8765/app/
```

Deploy: `render.yaml` describes a free Render static site that serves `app/` only.

## Science

```
simulation/pendulum.py      equations of motion, energy, solvers (DOP853 reference, RK4)
experiments/run_all.py      experiments A–G → datasets/ (≈ 10 min)
experiments/export_app.py   compact data for the app → app/data/
tests/                      8 physics tests, browser consistency, app smoke test
```

Reports: [SCIENTIFIC_METHODOLOGY.md](SCIENTIFIC_METHODOLOGY.md) · [VALIDATION_REPORT.md](VALIDATION_REPORT.md) · [EXPERIMENT_RESULTS.md](EXPERIMENT_RESULTS.md)

Reproduce everything:

```
pip install numpy scipy sympy pillow playwright && python3 -m playwright install chromium
python3 experiments/run_all.py && python3 experiments/export_app.py
python3 -m unittest tests.test_physics && node tests/test_browser.mjs && python3 tests/write_validation.py
```

## Video production (`visuals/`, `production/`)

The video is rendered deterministically from the same simulation data. Every frame is drawn at exactly T = i/60 s by `visuals/engine.html` (three.js plus a 2D canvas) and captured with Playwright. Nothing is keyframed by hand.

```
python3 production/export_visual_data.py   # simulation → production/data/
python3 production/narration.py            # neural TTS narration + timeline + captions
python3 visuals/capture.py video episode   # frames → video (also short1..3, thumbs)
python3 production/audio.py                # synthesized music + SFX, ducked, -14 LUFS
python3 production/assemble.py             # final MP4s
```

## Limitations

This is an idealized model: point masses, massless rods, no friction and no air. Chaotic trajectories can be trusted only for a finite time; this project states the validated interval (17.2 s for the hero pair). Sensitivity values are finite-time estimates, not a definitive classification.

## Links

[YouTube](https://www.youtube.com/@CuriousByteStudios) · [Instagram](https://www.instagram.com/curiousbyte.studios/) · [Blog](https://curiousbytestudios.blogspot.com/) · [GitHub](https://github.com/CuriousByteStudios)

Code: MIT. Brand, characters and media: all rights reserved. See [LICENSE](LICENSE).
