"""Sound design for the Chaos Lab episode and Shorts. Everything is synthesised here (no licensed or paid audio).

music: slow evolving D-minor pad (detuned saws through a moving low-pass) + sub drone + sparse bell tones.
sfx:   tick, pulse, ping, whoosh, impact, boom, shimmer, riser, alarm, swell, data — events from production/sfx_events_<video>.json,
       which visuals/scenes.js derives from the same narration timeline the picture uses.
mix:   music ducked under the voice (sidechain), voice + music + sfx, loudnorm to -14 LUFS / -1.5 dBTP.
"""
import json, os, subprocess, sys
import numpy as np

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(20261210)

def t_(d): return np.arange(int(d * SR)) / SR
def env_ad(n, a, d):
    e = np.ones(n); na = max(1, int(a * SR)); e[:na] = np.linspace(0, 1, na)
    e *= np.exp(-np.maximum(0, np.arange(n) / SR - a) / d); return e
def lp(x, fc):   # one-pole low-pass, fc may be an array
    fc = np.broadcast_to(np.asarray(fc, float), x.shape); a = np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); s = 0.0
    for i in range(len(x)): s = a[i] * s + (1 - a[i]) * x[i]; y[i] = s
    return y
def hp(x, fc): return x - lp(x, fc)
def noise(d): return rng.standard_normal(int(d * SR))

def sfx(kind):
    if kind == "tick":
        t = t_(0.25); return (np.sin(2 * np.pi * 1800 * t) * env_ad(len(t), 0.001, 0.025) + 0.4 * np.sin(2 * np.pi * 900 * t) * env_ad(len(t), 0.001, 0.05)) * 0.6
    if kind == "pulse":
        t = t_(1.6); f = 55 * np.exp(-t * 2.5) + 38; ph = 2 * np.pi * np.cumsum(f) / SR
        return np.sin(ph) * env_ad(len(t), 0.004, 0.45) * 0.95 + lp(noise(1.6), 2500) * env_ad(len(t), 0.001, 0.05) * 0.4
    if kind == "ping":
        t = t_(1.8); return sum(np.sin(2 * np.pi * f * t) * g for f, g in [(1320, 1), (1980, 0.4), (2640, 0.2)]) * env_ad(len(t), 0.002, 0.5) * 0.25
    if kind == "whoosh":
        d = 0.9; t = t_(d); x = noise(d); e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
        return lp(hp(x, 300), 600 + 3500 * e) * e * 0.35
    if kind in ("impact", "boom"):
        d = 2.5; t = t_(d); f = 70 * np.exp(-t * 3) + 32; ph = 2 * np.pi * np.cumsum(f) / SR
        body = np.sin(ph) * env_ad(len(t), 0.002, 0.7 if kind == "boom" else 0.4)
        crack = lp(noise(d), 1800) * env_ad(len(t), 0.001, 0.08)
        return (body * 1.0 + crack * 0.5) * 0.8
    if kind == "shimmer":
        d = 3.0; t = t_(d); x = np.zeros(len(t))
        for k, f in enumerate([1568, 2093, 2349, 2794, 3136]):
            x += np.sin(2 * np.pi * f * t + k) * env_ad(len(t), 0.02 + 0.08 * k, 1.2) * (0.5 + 0.5 * np.sin(2 * np.pi * (3 + k) * t))
        return x * 0.08
    if kind == "riser":
        d = 3.0; t = t_(d); e = (t / d) ** 2; x = lp(hp(noise(d), 500), 400 + 6000 * e) * e
        ph = 2 * np.pi * np.cumsum(110 * 2 ** (2 * t / d)) / SR
        return (x * 0.3 + np.sin(ph) * e * 0.12) * np.minimum(1, (d - t) * 30)
    if kind == "alarm":
        t = t_(1.2); return np.sign(np.sin(2 * np.pi * 440 * t)) * lp(np.ones(len(t)), 2000) * 0 + lp(np.sign(np.sin(2 * np.pi * 440 * t)) * ((t % 0.3) < 0.15), 2500) * env_ad(len(t), 0.005, 0.5) * 0.12
    if kind == "swell":
        d = 5.0; t = t_(d); e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.5; x = np.zeros(len(t))
        for f in [146.83, 220.0, 293.66, 349.23, 440.0]: x += np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.003 * t)
        return x * e * 0.05
    if kind == "data":
        d = 1.2; t = t_(d); x = np.zeros(len(t))
        for k in range(6):
            s = int((0.08 * k) * SR); n = int(0.06 * SR); f = 1000 + 260 * ((k * 7) % 5)
            x[s:s + n] += np.sin(2 * np.pi * f * np.arange(n) / SR) * np.hanning(n)
        return x * 0.12
    raise ValueError(kind)

def music(total, seed=7):
    """Slow pad. Chord changes every 8 s through Dm - Bb - F - C (as Dm9 colours); generated in 8 s blocks."""
    chords = [[50, 57, 62, 64, 65], [46, 53, 58, 62, 65], [41, 53, 57, 60, 64], [48, 55, 60, 62, 67]]
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    n = int(total * SR) + SR; out = np.zeros(n); blk = 8.0
    r = np.random.default_rng(seed)
    for b in range(int(total / blk) + 1):
        ch = chords[b % 4]; t = t_(blk + 4); x = np.zeros(len(t))
        for m in ch:
            for det in (-0.07, 0.0, 0.07):
                f = hz(m) * 2 ** (det / 12); ph = r.uniform(0, 1)
                x += (2 * ((f * t + ph) % 1) - 1) * 0.12
        cut = 500 + 350 * np.sin(2 * np.pi * (t + b * blk) / 23.0)
        x = lp(x, cut)
        x += np.sin(2 * np.pi * hz(ch[0] - 12) * t) * 0.35   # sub drone
        e = np.minimum(1, t / 3.0) * np.minimum(1, np.maximum(0, (blk + 4 - t) / 3.0))
        s = int(b * blk * SR); seg = (x * e)[: max(0, min(len(t), n - s))]; out[s:s + len(seg)] += seg
        # sparse bell
        if b % 2 == 1:
            bt = t_(4); bell = sum(np.sin(2 * np.pi * hz(ch[3] + 12) * k * bt) * g for k, g in [(1, 1), (2.76, 0.3), (5.4, 0.1)]) * env_ad(len(bt), 0.003, 1.3) * 0.06
            s2 = s + int(2.5 * SR); seg = bell[: max(0, min(len(bell), n - s2))]; out[s2:s2 + len(seg)] += seg
    fade = np.minimum(1, np.arange(n) / (2 * SR)) * np.minimum(1, (n - np.arange(n)) / (4 * SR))
    out = out * fade; out /= np.max(np.abs(out)) + 1e-9
    return out[: int(total * SR)] * 0.5

def wav(path, x):
    x = np.clip(x, -1, 1); st = np.stack([x, x], 1); pcm = (st * 32767).astype("<i2")
    import wave
    with wave.open(path, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())

def build(video):
    tl = json.load(open(os.path.join(HERE, f"timeline_{video}.json"))); total = tl["total"]
    ev = json.load(open(os.path.join(HERE, f"sfx_events_{video}.json")))
    fx = np.zeros(int(total * SR) + 6 * SR); cache = {}
    for e in ev:
        k = e["type"]; cache.setdefault(k, sfx(k)); s = cache[k]; i = int(e["t"] * SR)
        fx[i:i + len(s)] += s[: len(fx) - i] * e["gain"]
    fx = fx[: int(total * SR)]
    adir = os.path.join(HERE, "audio"); os.makedirs(adir, exist_ok=True)
    wav(os.path.join(adir, f"{video}_sfx.wav"), fx * 0.8)
    wav(os.path.join(adir, f"{video}_music.wav"), music(total, seed={"episode": 7, "short1": 11, "short2": 12, "short3": 13}[video]))
    voice = os.path.join(HERE, "narration", f"{video}_voice.wav"); out = os.path.join(adir, f"{video}_mix.m4a")
    pre = os.path.join(adir, f"{video}_premix.wav")
    fc = ("[0:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit=2[vc][sc];"
          "[1:a]volume=0.30[m];[m][sc]sidechaincompress=threshold=0.02:ratio=6:attack=40:release=600[md];"
          "[2:a]volume=0.9[fx];[vc][md][fx]amix=inputs=3:normalize=0:duration=first[out]")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", voice, "-i", os.path.join(adir, f"{video}_music.wav"), "-i", os.path.join(adir, f"{video}_sfx.wav"),
                    "-filter_complex", fc, "-map", "[out]", "-ar", "48000", "-t", f"{total:.3f}", pre], check=True)
    # two-pass loudnorm: measure, then normalise linearly to -14 LUFS / -1.5 dBTP
    meas = subprocess.run(["ffmpeg", "-hide_banner", "-i", pre, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
    m = json.loads(meas[meas.rindex("{"):meas.rindex("}") + 1])
    ln = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
          f"measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", pre, "-af", ln, "-ar", "48000", "-c:a", "aac", "-b:a", "256k", out], check=True)
    os.remove(pre)
    print("wrote", out)

if __name__ == "__main__":
    for v in sys.argv[1:] or ["episode", "short1", "short2", "short3"]: build(v)
