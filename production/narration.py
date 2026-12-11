"""Synthesize narration (existing Curious Byte voices via ../curious-byte/tooling/build.py) and write the timeline.

    python3 production/narration.py episode|short1|short2|short3
Outputs production/timeline_<name>.json (scene starts/durations, line timings, sentence boundaries),
production/narration/<name>_voice.wav and production/captions/<name>.srt.
"""
import json, os, re, sys, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "curious-byte", "tooling"))
import build   # noqa: E402  (narrate(), SR, VOICES: cached edge-tts synthesis used by every Curious Byte episode)
from script import EPISODE, SHORTS   # noqa: E402

NDIR = os.path.join(HERE, "narration"); os.makedirs(NDIR, exist_ok=True)
CDIR = os.path.join(HERE, "captions"); os.makedirs(CDIR, exist_ok=True)
GAP_SAME, GAP_SWITCH = 0.42, 0.34
SR = build.SR


def plan(scenes):
    t, out, voice = 0.0, [], []
    for sid, sc in scenes:
        lt, prev, lines = sc.get("lead", 0.4), None, []
        for ln in sc["lines"]:
            spk, spoken = ln[0], ln[1]
            cap = ln[2] if len(ln) > 2 and ln[2] else spoken
            if prev is not None: lt += GAP_SWITCH if prev != spk else GAP_SAME
            if len(ln) > 3: lt = max(lt, ln[3])     # optional absolute start (s from scene start), to sync with the simulation
            pcm, sents = build.narrate(spk, spoken, NDIR)
            d = len(pcm) / SR
            hop = SR // 60; nfr = len(pcm) // hop
            rms = np.sqrt((pcm[:nfr * hop].reshape(nfr, hop) ** 2).mean(1)) if nfr else np.zeros(1)
            env = np.clip(rms / (np.percentile(rms, 95) + 1e-6), 0, 1)
            lines.append(dict(spk=spk, spoken=spoken, caption=cap, t0=round(lt, 4), d=round(d, 4), sents=sents, env=np.round(env, 2).tolist()))
            voice.append((t + lt, pcm))
            lt += d; prev = spk
        dur = max(sc.get("min", 0.0), lt + sc.get("tail", 0.6))
        out.append(dict(id=sid, start=round(t, 4), dur=round(dur, 4), lines=lines))
        t += dur
    return out, t, voice


def srt(scenes, path):
    def ts(x): return "%02d:%02d:%02d,%03d" % (x // 3600, x % 3600 // 60, int(x % 60), round((x % 1) * 1000) % 1000)
    cues = []
    for s in scenes:
        for ln in s["lines"]:
            base = s["start"] + ln["t0"]
            disp = [x for x in re.split(r"(?<=[.!?…])\s+(?=[A-Z0-9“\"])", ln["caption"]) if x]
            segs = [(o, d, txt) for (o, d, _), txt in zip(ln["sents"], disp)] if len(disp) == len(ln["sents"]) else [(0, ln["d"], ln["caption"])]
            for k, (o, d, txt) in enumerate(segs):
                words, chunks, cur = txt.split(), [], ""
                for w in words:
                    if len(cur) + len(w) + 1 > 84 and cur: chunks.append(cur); cur = w
                    else: cur = (cur + " " + w).strip()
                chunks.append(cur)
                tot = sum(len(c) for c in chunks); t0 = base + o
                for c in chunks:
                    cd = d * len(c) / tot
                    cues.append((t0, t0 + cd, c)); t0 += cd
    with open(path, "w") as f:
        for i, (a, b, c) in enumerate(cues, 1):
            # wrap to 2 lines of <= 42 chars
            w, lines, cur = c.split(), [], ""
            for x in w:
                if len(cur) + len(x) + 1 > 42 and cur: lines.append(cur); cur = x
                else: cur = (cur + " " + x).strip()
            lines.append(cur)
            f.write(f"{i}\n{ts(a)} --> {ts(b)}\n" + "\n".join(lines) + "\n\n")
    return cues


def main(name):
    scenes = EPISODE if name == "episode" else SHORTS[name]
    tl, total, voice = plan(scenes)
    n = int((total + 1) * SR); v = np.zeros(n)
    for t0, pcm in voice:
        i = int(t0 * SR); v[i:i + len(pcm)] += pcm[:n - i]
    with wave.open(os.path.join(NDIR, f"{name}_voice.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(v, -1, 1) * 32767).astype(np.int16).tobytes())
    cues = srt(tl, os.path.join(CDIR, f"{name}.srt"))
    json.dump(dict(name=name, fps=60, total=round(total, 4), scenes=tl,
                   cues=[dict(a=round(a, 3), b=round(b, 3), text=c) for a, b, c in cues]),
              open(os.path.join(HERE, f"timeline_{name}.json"), "w"), indent=1)
    print(f"{name}: {total:.1f} s")
    for s in tl: print(f"  {s['id']:10s} {s['start']:7.2f}  {s['dur']:6.2f}")


if __name__ == "__main__":
    for nm in (sys.argv[1:] or ["episode"]): main(nm)
