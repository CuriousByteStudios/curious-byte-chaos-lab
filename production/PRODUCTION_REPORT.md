# Production report — "We Changed an Angle by 0.001°. Everything Changed."

Built 2026-12-10. Repository: `0000_ABHI_YT/curious-byte-chaos-lab/` (local git, nothing committed or pushed).

## Pipeline

```
simulation/pendulum.py ──► experiments/run_all.py ──► datasets/ ──► experiments/export_app.py ──► app/ (Chaos Lab)
                                                  └──► production/export_visual_data.py ──► production/data/
production/script.py ──► production/narration.py (edge-tts) ──► timeline_*.json, narration/*.wav, captions/*.srt
timeline + data ──► visuals/engine.html (three.js + 2D canvas, frame(T) deterministic) ──► visuals/capture.py (Playwright, 60 fps) ──► renders/*_video.mp4
timeline ──► scenes.js sfxEvents() ──► sfx_events_*.json ──► production/audio.py (synth music + SFX, ducking, loudnorm) ──► audio/*_mix.m4a
production/assemble.py ──► final/ (MP4s, thumbnails, covers, promo)
```

The picture, sound effects and captions all come from the same narration timeline. Pendulum motion is read from simulation output and is never keyframed.

## Deliverables (`production/final/`)

| file | spec |
|---|---|
| `chaos_full_episode.mp4` | 1920×1080, 60 fps, H.264 CRF 15, AAC 256k, soft English subtitles, 5:32 |
| `short1_we_changed_0001_degrees.mp4` | 1080×1920, 60 fps, 29.1 s, burned-in captions |
| `short2_100_pendulums_one_tiny_difference.mp4` | 1080×1920, 60 fps, 36.3 s, burned-in captions |
| `short3_can_we_predict_the_future.mp4` | 1080×1920, 60 fps, 46.1 s, burned-in captions |
| `thumbnail_a/b/c.jpg` | 1920×1080, < 2 MB — A "TINY CHANGE. TOTAL CHAOS.", B "0.001° CHANGED EVERYTHING", C "SAME PHYSICS. DIFFERENT FUTURES." |
| `short1/2/3_cover.jpg` | 1080×1920 — "0.001° CHANGED EVERYTHING", "ONE BEGINNING. MANY FUTURES.", "WHEN PREDICTION BREAKS" |
| `promo_square.jpg` | 1080×1080 |

Captions: `production/captions/*.srt`. Publishing drafts: `production/publishing/`. Storyboard, script and timeline: `production/storyboard.md`, `narration_script.md`, `narration_timeline.json`.

## The twelve mandatory visual effects

| # | effect | where |
|---|---|---|
| 1 | Microscopic angle inset, labelled "angle exaggerated for visibility · not to scale" | cold open, challenge, replay, Short 1, thumbnail B |
| 2 | 3-2-1 countdown with flash | release; Short 1 (synced to the spoken countdown) |
| 3 | Cyan and amber glowing trails | throughout |
| 4 | Ghost overlay (B as a translucent amber ghost on the same pivot) | release, horizon, Shorts |
| 5 | Divergence meter on a log scale, showing the real non-monotonic values | release, separate, Short 1 |
| 6 | Branching ensemble (500; 100 in Short 2) | butterfly, payoff, outro, Short 2 |
| 7 | Labelled slow motion (¼×), plus labelled 3×, 7.5× and ½× speeds | replay, regular, Short 3 |
| 8 | Live graph with playhead | release, replay, solvers, sweep, horizon |
| 9 | Prediction boundary ring (10 cm, turns red) | horizon, Short 3 |
| 10 | Atlas reveal (zoom out to 65,536 starts) | atlas |
| 11 | Match cuts: pendulum → Lorenz (SIMULATED) → weather and turbulence (CONCEPTUAL ILLUSTRATION) | matters |
| 12 | Final beauty shot | separate (long exposure), payoff |

## Screen time

- Simulations and simulation-driven charts: every scene except the title card and the outro end card. That is about 300 of 332 s (≈ 90%), against the brief's minimum of 60%.
- Characters: Byte and Logic appear only as doodle sprites on paper cards in the outro, for 15.8 s (4.7%). They are voices elsewhere, which meets the brief's 5% maximum.

## Narration and sound

The narration uses the existing channel voices (edge-tts: Byte = Ava, Logic = Andrew) in a documentary style. Logic carries most of the explanation. The closing CTA is the brand's `cta.long`, spoken verbatim. The music is a synthesized slow D-minor pad with sub drone and sparse bells. There are 11 synthesized SFX types placed from timeline events. The music is side-chain ducked under the voice and the mix is loudness-normalized to −14 LUFS with a −1.5 dBTP ceiling.

## Decisions and deviations

- **Visual style conflict.** The channel's CLAUDE.md asks for hand-drawn doodles with no glow or 3D. This brief explicitly asks for a cinematic glowing 3D look, so the brief was followed for this episode only. The hosts keep their doodle form. **Please confirm** whether this look should stay a one-off.
- **Storyboard has 16 scenes rather than 15**, because the title card is a separate 6.5 s scene. Total runtime is 5:32, within the 5–6 minute target.
- **Weather.** The script cites Lorenz (1963) for the mechanism and makes no claim about forecast-skill limits in days.
- **App URL.** The Chaos Lab is not deployed yet, because that needs a new public GitHub repo and a Render service, which are outward-facing actions. The video's outro says "link in the description" and doesn't show a URL. The drafts carry visible `[CHAOS LAB URL]` placeholders. After deployment, set `production/config.json → app_url` and re-run `production/publishing/make_metadata.py`.
- **Nothing was uploaded or posted.** All publishing files are drafts.

## Re-running

```
python3 visuals/serve.py ~/0000_ABHI_YT 8766 &          # renderer needs the parent folder (brand sprites)
python3 visuals/capture.py video episode --workers 3      # ~6–8 min on this Mac (Metal GPU)
python3 production/audio.py && python3 production/assemble.py && python3 production/qa.py
```
