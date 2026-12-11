"""Builds youtube_metadata.json, youtube_description.md and youtube_chapters.md from the timeline, brand.json and content_map.json.
APP_URL / EPISODE_URL stay as visible placeholders until the app is deployed and the episode is uploaded (production/config.json)."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)); PROD = os.path.dirname(HERE); CB = os.path.join(PROD, "..", "..", "curious-byte")
B = json.load(open(os.path.join(CB, "brand", "brand.json"))); M = json.load(open(os.path.join(CB, "channel", "content_map.json")))
cfg = json.load(open(os.path.join(PROD, "config.json")))
APP = cfg.get("app_url") or "[CHAOS LAB URL — add after deployment]"
EPI = cfg.get("episode_url") or "[EPISODE URL — add after upload]"
tl = json.load(open(os.path.join(PROD, "timeline_episode.json"))); st = {s["id"]: s["start"] for s in tl["scenes"]}
CH = [("cold", "Two identical pendulums, 0.001° apart"), ("build", "Building the experiment"), ("challenge", "Make your prediction"),
      ("release", "The release"), ("separate", "Watching them separate"), ("solvers", "Is it a computer glitch?"), ("replay", "Slow-motion replay"),
      ("sweep", "How small can the change be?"), ("butterfly", "500 pendulums, one tiny difference"), ("regular", "Not everything is chaotic"),
      ("horizon", "How long can we predict?"), ("atlas", "The Chaos Atlas"), ("matters", "Why chaos matters"), ("payoff", "Deterministic ≠ predictable"),
      ("outro", "Try the Chaos Lab")]
mm = lambda t: f"{int(t // 60)}:{int(t % 60):02d}"
chapters = [f"{mm(0 if k == 'cold' else st[k])} {n}" for k, n in CH]
RELATED = ["KKtIaYNKsJM", "pAR4YlYmrDI", "qhdyEiedwP4"]
title = "We Changed an Angle by 0.001°. Everything Changed."
desc = f"""Two identical double pendulums. Same mass, same rods, same gravity, same equations. The only difference: one starts 0.001° further out. That's a gap of 0.017 mm at the tip. After 8.8 seconds they're 10 cm apart, and a few seconds later they're doing completely different things.

We simulated it properly and measured how long a prediction survives. Then we ran 500 pendulums at once, swept the starting difference from a millionth of a degree to a full degree, and mapped 65,536 starting positions to see where the pendulum is calm and where it's chaotic.

▶ Try the experiment yourself in the Chaos Lab: {APP}

What we found
• 0.001° difference → tips 10 cm apart after 8.82 s, more than 1 m apart after 11.7 s
• 0.000001° (a thousand times smaller) → still only 16.2 s
• Each 10× improvement in precision bought about 2.3 extra seconds of prediction
• Eight different solver settings agree on the timing to within 0.0001 s, so it's physics, not a computer glitch
• A gently released double pendulum stays predictable: 0.027 mm apart after a full minute

Fine print
Idealized model: point masses, massless rods, no friction or air. Simulated with SciPy DOP853 (rtol 1e-10/1e-12) and checked against seven other solver settings. Trajectories are shown only within the validated interval (17.2 s). The weather and turbulence shots are conceptual illustrations, labelled on screen; the Lorenz scene is a real simulation of the 1963 model. All numbers come from our own simulations; methods, validation and datasets are in the Chaos Lab.

Chapters
""" + "\n".join(chapters) + f"""

Sources
• Lorenz (1963), Deterministic nonperiodic flow, J. Atmos. Sci. https://doi.org/10.1175/1520-0469(1963)020%3C0130:DNF%3E2.0.CO;2
• Shinbrot et al. (1992), Chaos in a double pendulum, Am. J. Phys. https://doi.org/10.1119/1.16860
• Levien & Tan (1993), Double pendulum: an experiment in chaos, Am. J. Phys. https://doi.org/10.1119/1.17335
• Benettin et al. (1980), Lyapunov characteristic exponents, Meccanica https://doi.org/10.1007/BF02128236
• Virtanen et al. (2020), SciPy 1.0, Nature Methods https://doi.org/10.1038/s41592-019-0686-2

Continue exploring:
""" + "\n".join(f"▶ {M['episodes'][r]['title']}: https://youtu.be/{r}" for r in RELATED) + f"""

About Curious Byte:
{B['about_short']}
{B['statement']}
{B['tagline']}

Subscribe: {B['youtube']['subscribe_url']}
Instagram: {B['instagram']['url']}
Website: {B['blog']['url']}

#CuriousByte #physics #chaos"""
meta = {
  "title": title, "title_alternatives": ["We Changed an Angle by 0.001°. Everything Changed.", "Two Identical Pendulums. 0.001° Apart. Watch What Happens.", "Can We Predict Chaos? We Tested 500 Pendulums."],
  "description": desc, "chapters": chapters,
  "tags": ["double pendulum", "chaos theory", "butterfly effect", "physics simulation", "chaotic motion", "sensitive dependence on initial conditions", "Lyapunov exponent", "deterministic chaos", "predictability", "Lorenz", "physics experiment", "science explained", "Curious Byte"],
  "category": "Science & Technology", "language": "English", "captions_file": "production/captions/episode.srt",
  "thumbnail_files": ["production/final/thumbnail_a.jpg", "production/final/thumbnail_b.jpg", "production/final/thumbnail_c.jpg"],
  "thumbnail_recommendation": "A (TINY CHANGE. TOTAL CHAOS.) as the main thumbnail; B and C for a Studio A/B test",
  "playlists": ["We Put It to the Test", "Curious Byte: Complete Episodes"], "pillar": "science",
  "altered_or_synthetic_content": "No — every visual is a code-rendered simulation or a labelled conceptual illustration; narration is neural TTS that does not imitate a real person. Same answer as previous episodes; the user decides at upload.",
  "made_for_kids": False, "related": RELATED, "end_screen": "1 video (We Put It to the Test playlist or the shuffle episode) + subscribe",
  "pinned_comment": f"Which did you predict: (A) they stay almost identical, (B) they drift apart slowly, or (C) completely different futures? Try your own starting angles in the Chaos Lab: {APP}",
  "shorts": [
    {"file": "production/final/short1_we_changed_0001_degrees.mp4", "cover": "production/final/short1_cover.jpg", "title": "We changed this pendulum by 0.001°. Watch.", "playlists": ["We Put It to the Test", "60 Seconds of Curiosity"], "related_video": EPI,
     "description": f"Same mass, same rods, same gravity. One starts 0.001° further out. After 8.8 seconds the tips are 10 cm apart.\n\nFull experiment: {EPI}\n#CuriousByte #physics #chaos #Shorts", "captions_file": "production/captions/short1.srt"},
    {"file": "production/final/short2_100_pendulums_one_tiny_difference.mp4", "cover": "production/final/short2_cover.jpg", "title": "100 pendulums, one tiny difference", "playlists": ["We Put It to the Test", "60 Seconds of Curiosity"], "related_video": EPI,
     "description": f"100 simulated double pendulums whose starting angles differ by a few thousandths of a degree. One beginning, many futures.\n\nFull experiment: {EPI}\n#CuriousByte #physics #butterflyeffect #Shorts", "captions_file": "production/captions/short2.srt"},
    {"file": "production/final/short3_can_we_predict_the_future.mp4", "cover": "production/final/short3_cover.jpg", "title": "If physics has rules, why can't we predict this?", "playlists": ["We Put It to the Test", "60 Seconds of Curiosity"], "related_video": EPI,
     "description": f"A simple pendulum stays predictable. A double pendulum's prediction breaks after 8.82 s, and 1,000× more precision buys only about 7 more seconds.\n\nFull experiment: {EPI}\n#CuriousByte #physics #chaos #Shorts", "captions_file": "production/captions/short3.srt"}],
  "status": "DRAFT — not uploaded. Upload only with the user's explicit authorization."}
json.dump(meta, open(os.path.join(HERE, "youtube_metadata.json"), "w"), indent=1, ensure_ascii=False)
open(os.path.join(HERE, "youtube_description.md"), "w").write(f"# {title}\n\n```\n{desc}\n```\n")
open(os.path.join(HERE, "youtube_chapters.md"), "w").write("# Chapters\n\n```\n" + "\n".join(chapters) + "\n```\n")
print("\n".join(chapters)); print(len(desc), "chars")
