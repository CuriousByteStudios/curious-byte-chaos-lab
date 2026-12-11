# Final QA report — 2026-12-10

Automated checks are in `production/qa.py` and the raw results are in `production/qa_results.json`. Frames were also checked by eye from contact sheets of every scene.

| file | duration | resolution / fps | loudness | A/V sync | result |
|---|---|---|---|---|---|
| chaos_full_episode.mp4 | 5:32.4 (target 5–6 min) | 1920×1080 / 60 | −14.0 LUFS, −1.4 dBTP | matches timeline | PASS (soft EN subtitles included) |
| short1_we_changed_0001_degrees.mp4 | 29.1 s (25–35) | 1080×1920 / 60 | −14.7 LUFS, −1.3 dBTP | ✓ | PASS |
| short2_100_pendulums_one_tiny_difference.mp4 | 36.3 s (30–45) | 1080×1920 / 60 | −14.4 LUFS, −1.4 dBTP | ✓ | PASS |
| short3_can_we_predict_the_future.mp4 | 46.1 s (45–60) | 1080×1920 / 60 | −14.3 LUFS, −1.4 dBTP | ✓ | PASS |
| thumbnail_a/b/c.jpg | — | 1920×1080, 333–352 KB (< 2 MB) | — | — | PASS |
| short1/2/3_cover.jpg, promo_square.jpg | — | 1080×1920 / 1080×1080 | — | — | PASS |

Other checks:
- Characters are on screen for 15.8 s, 4.7% of the episode (limit 5%). PASS.
- Every on-screen number traces to a dataset field (`production/research.md`). Scientific tests: 8/8 pass, browser consistency passes, app smoke test shows 0 console errors.
- Labels are present: "not to scale" on the angle inset, slow-motion and speed labels, SIMULATED on Lorenz, CONCEPTUAL ILLUSTRATION on weather and turbulence.
- Black-frame detector: the episode flags 4:33–4:40. That is the Lorenz attractor drawing thin lines on black, which is intended. No other black segments.

Issues found and fixed during QA:
- Captions overlapped the pendulum in the Shorts. Reframed.
- The Short 2 opening ensemble was almost invisible. Added a solid lead pendulum.
- Single-pass loudnorm left the Shorts at −15.7 LUFS. Switched to two-pass.
- The conceptual cyclone was unreadable. Gave it spiral arms.
- Captions lingered 3 frames past each cue boundary. Fixed.
- The end-card brand statement didn't match brand.json. Fixed.
- Characters were at 5.9% of screen time. Cut to 4.7%.
- The episode mux was trimmed to the last subtitle. Fixed.

Not checked: listening on real speakers or headphones (the levels are measured, not heard). Please listen once before uploading. Upload size: the episode is about 490 MB and the Shorts 28–103 MB, so drag them into Studio yourself (browser-tool upload limit).
