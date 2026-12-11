"""Final deliverables: mux picture + mix, soft English subtitles on the episode (Shorts have captions burned in by the renderer),
YouTube-ready thumbnails (JPEG < 2 MB) and Shorts covers."""
import os, subprocess, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, "renders"); A = os.path.join(HERE, "audio"); F = os.path.join(HERE, "final")
os.makedirs(F, exist_ok=True)
OUT = {"episode": "chaos_full_episode.mp4", "short1": "short1_we_changed_0001_degrees.mp4",
       "short2": "short2_100_pendulums_one_tiny_difference.mp4", "short3": "short3_can_we_predict_the_future.mp4"}
def mux(v):
    vid = os.path.join(R, f"{v}_video.mp4")
    if not os.path.exists(vid): print("skip", v); return
    cmd = ["ffmpeg", "-y", "-v", "error", "-i", vid, "-i", os.path.join(A, f"{v}_mix.m4a")]
    if v == "episode":
        cmd += ["-i", os.path.join(HERE, "captions", "episode.srt"), "-map", "0:v", "-map", "1:a", "-map", "2:s", "-c:s", "mov_text", "-metadata:s:s:0", "language=eng"]
    else:
        cmd += ["-map", "0:v", "-map", "1:a"]
    cmd += ["-c:v", "copy", "-c:a", "copy", "-movflags", "+faststart"] + ([] if v == "episode" else ["-shortest"]) + [os.path.join(F, OUT[v])]
    subprocess.run(cmd, check=True); print("wrote", OUT[v])
def jpg(src, dst, size=None, limit=2_000_000):
    im = Image.open(os.path.join(R, src)).convert("RGB")
    if size: im = im.resize(size, Image.LANCZOS)
    for q in (95, 92, 90, 87, 84, 80):
        p = os.path.join(F, dst); im.save(p, "JPEG", quality=q, optimize=True, progressive=True)
        if os.path.getsize(p) < limit: break
    print("wrote", dst, im.size, os.path.getsize(p))
if __name__ == "__main__":
    import sys
    for v in (sys.argv[1:] or OUT): mux(v)
    for k, n in [("A", "a"), ("B", "b"), ("C", "c")]: jpg(f"thumb{k}.png", f"thumbnail_{n}.jpg")
    for i in (1, 2, 3): jpg(f"cover{i}.png", f"short{i}_cover.jpg")
    jpg("coverSq.png", "promo_square.jpg")
