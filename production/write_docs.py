"""Writes production/narration_script.md, production/storyboard.md and production/narration_timeline.json from the timelines."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
VIS = {
 "cold": ("Cold open", "Two identical pendulums push in; macro on B's pivot with the exaggerated 0.001° inset (labelled not to scale). Hard cut to the real divergence at 14–17 s, real time.", "Effects 1, 3"),
 "title": ("Title", "Long-exposure trails of both pendulums; title wipe 'CAN WE PREDICT CHAOS?'.", "Effect 3"),
 "build": ("Build the experiment", "Exploded pendulum assembles; labelled parts, gravity arrow, Lagrangian equations panel, duplicate B, pose to 120° / −10°.", "—"),
 "challenge": ("Viewer challenge", "Angle inset, '0.017 mm' start gap, prediction cards A/B/C with a countdown bar.", "Effect 1"),
 "release": ("Release", "3-2-1 countdown with a flash; overlay of A (cyan) and B (amber ghost) at the same pivot; separation meter + live log chart; callouts at 1 cm (6.38 s) and 10 cm (8.82 s).", "Effects 2, 3, 4, 5, 8"),
 "separate": ("Separation", "Side by side, real time, to 16.9 s; then freeze into a long-exposure portrait 'SAME PHYSICS. DIFFERENT FUTURES.'", "Effects 3, 5, 12"),
 "solvers": ("Is it a computer glitch?", "Chart: hero separation under 8 solver settings (all overlap) + dashed numerical-error curve crossing at 17.2 s.", "Effect 8"),
 "replay": ("Slow-motion replay", "¼× slow motion 5.8–10.5 s with a live log chart and playhead; doubling-time panel from the Lyapunov estimate.", "Effects 7, 8"),
 "sweep": ("Perturbation sweep", "Five live pairs (exact copy, 0.0001°, 0.001°, 0.01°, 0.1°) side by side; then all separation curves and 'time until 10 cm' bars.", "Effect 8"),
 "butterfly": ("Butterfly ensemble", "500 simulated pendulums from θ₁ = 120° ± 0.001° branch apart; RMS spread readout.", "Effect 6"),
 "regular": ("Not everything is chaotic", "Single pendulum vs gentle double vs hero, 3× speed, separation readouts.", "—"),
 "horizon": ("Prediction horizon", "10 cm tolerance ring follows the reference tip; turns red at 8.82 s; then horizon-vs-precision chart (median + range of 12 directions).", "Effects 8, 9"),
 "atlas": ("Chaos Atlas reveal", "Zoom out from the hero's start to the full 65,536-start FTLE map; calm and sensitive sample pendulums.", "Effect 10"),
 "matters": ("Why it matters", "Match cut: pendulum paths → Lorenz 1963 attractor (SIMULATED) → cyclone and turbulence particles (CONCEPTUAL ILLUSTRATION).", "Effect 11"),
 "payoff": ("Payoff", "Beauty shot of the 500-pendulum ensemble; 'DETERMINISTIC DOES NOT ALWAYS MEAN PREDICTABLE.'", "Effect 12"),
 "outro": ("Outro", "Byte & Logic cameo cards; Chaos Lab screenshots; brand end card.", "—"),
}
def mmss(t): return f"{int(t // 60)}:{t % 60:05.2f}"
def script_md(names):
    out = ["# Narration script\n", "Voices: Byte = en-US-AvaNeural, Logic = en-US-AndrewNeural (edge-tts, free). Timecodes are from the rendered timelines.\n"]
    for n in names:
        tl = json.load(open(os.path.join(HERE, f"timeline_{n}.json")))
        out.append(f"\n## {n} — {tl['total']:.1f} s\n")
        for s in tl["scenes"]:
            out.append(f"\n### {s['id']} ({mmss(s['start'])})\n")
            for l in s["lines"]:
                out.append(f"- **{l['spk'].capitalize()}** [{mmss(s['start'] + l['t0'])}] {l['spoken']}")
    return "\n".join(out) + "\n"
def board_md():
    tl = json.load(open(os.path.join(HERE, "timeline_episode.json")))
    out = ["# Storyboard — full episode\n", f"Total {tl['total']:.1f} s ({mmss(tl['total'])}). 1920×1080, 60 fps. All pendulum motion is simulation output.\n",
           "| # | time | scene | picture | mandatory effects |", "|---|---|---|---|---|"]
    for i, s in enumerate(tl["scenes"], 1):
        t, d, fx = VIS[s["id"]]
        out.append(f"| {i} | {mmss(s['start'])}–{mmss(s['start'] + s['dur'])} | {t} | {d} | {fx} |")
    out += ["", "## Shorts (1080×1920, composed separately)", "",
            "- **Short 1 — We Changed 0.001°**: hook text + angle inset → synced spoken 3-2-1 → real-time overlay with separation meter and a 10 cm callout → 'SAME PHYSICS. DIFFERENT FUTURES.'",
            "- **Short 2 — 100 Pendulums, One Tiny Difference**: one solid pendulum → 100 members branch apart in real time with a live spread readout → 'ONE BEGINNING. MANY FUTURES.'",
            "- **Short 3 — Can We Predict the Future?**: single pendulum (7.5×) stays together → double pendulum with tolerance ring breaks at 8.82 s → horizon bars → conceptual weather → 'KNOWING THE RULES ≠ KNOWING THE FUTURE'.",
            "", "Captions are burned in by the renderer (word highlight) and kept above the bottom 25% of the frame."]
    return "\n".join(out) + "\n"
if __name__ == "__main__":
    open(os.path.join(HERE, "narration_script.md"), "w").write(script_md(["episode", "short1", "short2", "short3"]))
    open(os.path.join(HERE, "storyboard.md"), "w").write(board_md())
    tl = {n: json.load(open(os.path.join(HERE, f"timeline_{n}.json"))) for n in ["episode", "short1", "short2", "short3"]}
    for v in tl.values():
        for s in v["scenes"]:
            for l in s["lines"]: l.pop("env", None)
    json.dump(tl, open(os.path.join(HERE, "narration_timeline.json"), "w"), indent=1)
    print("ok")
