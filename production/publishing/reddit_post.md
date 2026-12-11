# Reddit draft (DO NOT POST without the user's explicit authorization)

**Suggested community:** r/Physics restricts self-promotion, so check its current rules before even considering it. Better options are r/dataisbeautiful (needs the [OC] tag and a static image or GIF plus a methods comment) or r/SimulationPhysics / r/chaostheory if they are active. Check each subreddit's current rules first. Post from u/CuriousByteStudios and disclose that it's our own channel.

---

**Title:** [OC] Two double pendulums that start 0.001° apart: 10 cm apart after 8.8 s. Measuring the start 1,000× more precisely buys only ~7 more seconds.

**Image:** `production/final/thumbnail_c.jpg` or a GIF cut from Short 1.

**Methods comment:**

Our own simulation. Planar double pendulum (1 kg, 1 m, 1 kg, 1 m, g = 9.81), full Lagrangian equations, SciPy DOP853 with rtol 1e-10 / atol 1e-12.

- Start: θ₁ = 120°, θ₂ = −10°, at rest. The second run has θ₁ + 0.001°, so the tips start 17.45 µm apart.
- Separation reaches 1 cm at 6.38 s, 10 cm at 8.82 s and 1 m at 11.65 s.
- Eight solver settings (DOP853 ×3, Radau, LSODA, RK4 ×3) agree on those times within 47 µs. The trajectories are trusted up to 17.2 s, which is where tight and reference solvers start to disagree by more than 1 mm.
- Prediction horizon at a 10 cm tolerance: 8.6 s for a 0.001° error and 16.1 s for a 0.000001° error (medians over 12 perturbation directions). That is about +2.35 s per 10× improvement in precision.
- Finite-time Lyapunov estimate ≈ 0.99/s (200 s), so a small difference doubles roughly every 0.7 s.
- A low-energy start (10°/10°) with the same nudge stays within 0.027 mm for a full minute.

Limitations: this is an ideal model with no friction or air, and the Lyapunov values are finite-time estimates.
Tools: Python/NumPy/SciPy, three.js for the visuals.
The interactive version runs in the browser: https://curious-byte-chaos-lab.onrender.com. The video is on our channel if you want the walkthrough: https://youtu.be/S2Az11VvbK4.
