"""Deterministic frame capture of visuals/engine.html with Playwright (headless Chromium, GPU via ANGLE/Metal).

  python3 visuals/capture.py stills episode 3.0 75.2 ...      -> production/stills/episode_<T>.png
  python3 visuals/capture.py video episode [--workers 3] [--from A --to B]  -> production/renders/episode_video.mp4 (no audio)
  python3 visuals/capture.py thumbs                             -> production/renders/thumb_*.png, cover_*.png
  python3 visuals/capture.py events episode                     -> production/sfx_events_episode.json
Frames are rendered at exactly T = i / 60 s; nothing depends on wall-clock timing.
"""
import asyncio, base64, json, os, subprocess, sys
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROD = os.path.join(ROOT, "production")
BASE = os.environ.get("CB_BASE", "http://127.0.0.1:8766/curious-byte-chaos-lab/visuals/engine.html")
ARGS = ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
FPS = 60
SIZES = {"episode": (1920, 1080), "short1": (1080, 1920), "short2": (1080, 1920), "short3": (1080, 1920)}

async def open_page(p, video, w, h):
    b = await p.chromium.launch(args=ARGS)
    pg = await b.new_page(viewport={"width": w, "height": h})
    pg.on("pageerror", lambda e: print("PAGE ERROR:", e, flush=True))
    pg.on("console", lambda m: m.type == "error" and print("CONSOLE:", m.text, flush=True))
    await pg.goto(f"{BASE}?video={video}&w={w}&h={h}")
    await pg.wait_for_function("window.ready === true", timeout=120000)
    miss = await pg.evaluate("window.missing")
    if miss: await b.close(); raise RuntimeError(f"missing assets: {miss}")
    return b, pg

async def stills(video, times, fmt="png"):
    w, h = SIZES.get(video, (1920, 1080))
    async with async_playwright() as p:
        b, pg = await open_page(p, video, w, h)
        for T in times:
            await pg.evaluate(f"frame({T})")
            data = await pg.evaluate("grabPNG()")
            open(os.path.join(PROD, "stills", f"{video}_{T:07.2f}.png"), "wb").write(base64.b64decode(data.split(",")[1]))
        await b.close()

async def segment(p, video, f0, f1, path, delay=0):
    w, h = SIZES[video]
    await asyncio.sleep(delay)
    b, pg = await open_page(p, video, w, h)
    ff = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
                           "-c:v", "libx264", "-preset", "medium", "-crf", "15", "-pix_fmt", "yuv420p", "-r", str(FPS), path], stdin=subprocess.PIPE)
    for i in range(f0, f1):
        await pg.evaluate(f"frame({i / FPS})")
        data = await pg.evaluate("grab(0.95)")
        ff.stdin.write(base64.b64decode(data.split(",")[1]))
        if (i - f0) % 600 == 0: print(f"  {video} frame {i}/{f1}", flush=True)
    ff.stdin.close(); ff.wait(); await b.close()

async def video(video, workers=3, t_from=None, t_to=None):
    w, h = SIZES[video]
    async with async_playwright() as p:
        b, pg = await open_page(p, video, w, h); total = await pg.evaluate("total()"); await b.close()
        f0 = int(round((t_from or 0) * FPS)); f1 = int(round((t_to if t_to is not None else total) * FPS))
        n = f1 - f0; cuts = [f0 + n * k // workers for k in range(workers + 1)]
        parts = [os.path.join(PROD, "renders", f"_{video}_part{k}.mp4") for k in range(workers)]
        await asyncio.gather(*[segment(p, video, cuts[k], cuts[k + 1], parts[k], 6 * k) for k in range(workers)])
    lst = os.path.join(PROD, "renders", f"_{video}_parts.txt")
    open(lst, "w").write("".join(f"file '{x}'\n" for x in parts))
    out = os.path.join(PROD, "renders", f"{video}_video.mp4" if t_from is None else f"{video}_video_{t_from}-{t_to}.mp4")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", out], check=True)
    for x in parts: os.remove(x)
    os.remove(lst)
    print("wrote", out)

async def thumbs(only=None):
    async with async_playwright() as p:
        for name, (w, h) in [("thumbA", (1920, 1080)), ("thumbB", (1920, 1080)), ("thumbC", (1920, 1080)), ("cover1", (1080, 1920)), ("cover2", (1080, 1920)), ("cover3", (1080, 1920)), ("coverSq", (1080, 1080))]:
            if only and name not in only: continue
            b, pg = await open_page(p, name, w, h)
            await pg.evaluate("frame(0.5)")
            data = await pg.evaluate("grabPNG()")
            open(os.path.join(PROD, "renders", f"{name}.png"), "wb").write(base64.b64decode(data.split(",")[1]))
            await b.close()

async def events(video):
    w, h = SIZES[video]
    async with async_playwright() as p:
        b, pg = await open_page(p, video, w, h)
        ev = await pg.evaluate("events()")
        json.dump(ev, open(os.path.join(PROD, f"sfx_events_{video}.json"), "w"), indent=0)
        await b.close()
    print(len(ev), "events")

if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "stills": asyncio.run(stills(sys.argv[2], [float(x) for x in sys.argv[3:]]))
    elif cmd == "video":
        a = sys.argv; wk = int(a[a.index("--workers") + 1]) if "--workers" in a else 3
        tf = float(a[a.index("--from") + 1]) if "--from" in a else None; tt = float(a[a.index("--to") + 1]) if "--to" in a else None
        asyncio.run(video(a[2], wk, tf, tt))
    elif cmd == "thumbs": asyncio.run(thumbs(sys.argv[2:] or None))
    elif cmd == "events": asyncio.run(events(sys.argv[2]))
