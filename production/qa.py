"""Automated QA of the final deliverables -> production/qa_results.json (summarised in FINAL_QA_REPORT.md)."""
import json, os, re, subprocess
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); F = os.path.join(HERE, "final")
def probe(p):
    j = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", p], capture_output=True, text=True).stdout)
    v = next(s for s in j["streams"] if s["codec_type"] == "video"); a = next((s for s in j["streams"] if s["codec_type"] == "audio"), None)
    return dict(w=v["width"], h=v["height"], fps=v["r_frame_rate"], vdur=float(v.get("duration", j["format"]["duration"])), adur=float(a["duration"]) if a else None,
                streams=[s["codec_type"] for s in j["streams"]], size_mb=round(int(j["format"]["size"]) / 1e6, 1))
def loud(p):
    o = subprocess.run(["ffmpeg", "-hide_banner", "-i", p, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    I = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", o)[-1]); tp = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", o)[-1]); return I, tp
def blackframes(p):
    o = subprocess.run(["ffmpeg", "-hide_banner", "-i", p, "-vf", "blackdetect=d=0.5:pix_th=0.04", "-an", "-f", "null", "-"], capture_output=True, text=True).stderr
    return re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", o)
SPEC = {"chaos_full_episode.mp4": ((1920, 1080), (300, 360), "timeline_episode.json"),
        "short1_we_changed_0001_degrees.mp4": ((1080, 1920), (25, 35), "timeline_short1.json"),
        "short2_100_pendulums_one_tiny_difference.mp4": ((1080, 1920), (30, 45), "timeline_short2.json"),
        "short3_can_we_predict_the_future.mp4": ((1080, 1920), (45, 60), "timeline_short3.json")}
res = {}
for f, (wh, (lo, hi), tlf) in SPEC.items():
    p = os.path.join(F, f)
    if not os.path.exists(p): res[f] = "MISSING"; continue
    pr = probe(p); I, tp = loud(p); tl = json.load(open(os.path.join(HERE, tlf)))
    r = dict(pr, lufs=I, true_peak=tp, timeline_total=round(tl["total"], 2), black_segments=blackframes(p))
    r["checks"] = {"resolution": (pr["w"], pr["h"]) == wh, "fps60": pr["fps"] == "60/1", "duration_in_range": lo <= pr["vdur"] <= hi,
                   "av_sync": abs(pr["vdur"] - (pr["adur"] or 0)) < 0.1, "matches_timeline": abs(pr["vdur"] - tl["total"]) < 0.1,
                   "loudness": abs(I + 14) <= 1.0 and tp <= -1.0, "has_audio": "audio" in pr["streams"]}
    if f.startswith("chaos"): r["checks"]["soft_subtitles"] = "subtitle" in pr["streams"]
    res[f] = r
for n in ["thumbnail_a.jpg", "thumbnail_b.jpg", "thumbnail_c.jpg", "short1_cover.jpg", "short2_cover.jpg", "short3_cover.jpg", "promo_square.jpg"]:
    p = os.path.join(F, n)
    if os.path.exists(p): im = Image.open(p); res[n] = dict(size=im.size, kb=os.path.getsize(p) // 1024, under_2mb=os.path.getsize(p) < 2_000_000)
tl = json.load(open(os.path.join(HERE, "timeline_episode.json"))); o = [s for s in tl["scenes"] if s["id"] == "outro"][0]; L = o["lines"]
char = (L[1]["t0"] + L[1]["d"] + 0.6 - 0.1) + 8.5
res["character_screen_time"] = dict(seconds=round(char, 2), share_pct=round(100 * char / tl["total"], 2), under_5pct=char / tl["total"] < 0.05)
json.dump(res, open(os.path.join(HERE, "qa_results.json"), "w"), indent=1)
for k, v in res.items():
    if isinstance(v, dict) and "checks" in v: print(k, round(v["vdur"], 2), "s", v["lufs"], "LUFS", v["true_peak"], "dBTP", "FAIL:" + str([c for c, ok in v["checks"].items() if not ok]) if not all(v["checks"].values()) else "all checks pass", "black:", v["black_segments"])
    else: print(k, v)
