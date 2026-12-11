"""Headless smoke test of the Chaos Lab: every tab loads, controls work, no console errors. Screenshots -> tests/shots/."""
import asyncio, sys
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/app/"
ARGS = ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=ARGS)
        for vw, tag in (((1440, 900), "desk"), ((390, 844), "mobile")):
            pg = await b.new_page(viewport={"width": vw[0], "height": vw[1]})
            pg.on("console", lambda m: m.type in ("error", "warning") and errs.append(f"[{tag}] {m.type}: {m.text}"))
            pg.on("pageerror", lambda e: errs.append(f"[{tag}] pageerror: {e}"))
            await pg.goto(URL); await pg.wait_for_timeout(1500)
            if tag == "desk":
                await pg.click("#a-play"); await pg.wait_for_timeout(2500)
                await pg.screenshot(path=f"tests/shots/{tag}_arena_overlay.png")
                for v in ("side", "cinema", "sci", "trails"):
                    await pg.select_option("#view", v); await pg.wait_for_timeout(700)
                    await pg.screenshot(path=f"tests/shots/{tag}_arena_{v}.png")
                await pg.eval_on_selector("#a-scrub", "e => { e.value = 400; e.dispatchEvent(new Event('input')); }")
                await pg.wait_for_timeout(800); await pg.screenshot(path=f"tests/shots/{tag}_arena_scrub.png")
                for pr in ("twins", "regular", "high", "moon", "mars", "tiny", "challenge"):
                    await pg.select_option("#preset", pr); await pg.wait_for_timeout(150)
                # invalid input: force out-of-range values through the DOM
                await pg.eval_on_selector("#c-g", "e => { e.value = 'abc'; e.dispatchEvent(new Event('input')); }")
                await pg.wait_for_timeout(300)
                print("metrics:", await pg.inner_text(".hud"))
            else:
                await pg.screenshot(path=f"tests/shots/{tag}_arena.png", full_page=True)
            for tab in ("butterfly", "horizon", "atlas", "science"):
                await pg.click(f"#tab-{tab}"); await pg.wait_for_timeout(1200)
                if tab == "butterfly" and tag == "desk":
                    await pg.select_option("#b-count", "500"); await pg.click("#b-play"); await pg.wait_for_timeout(6000)
                    print("butterfly:", (await pg.inner_text("#bf-view .hud")).replace("\n", " "))
                    await pg.screenshot(path=f"tests/shots/{tag}_butterfly.png")
                    await pg.select_option("#b-mode", "density"); await pg.wait_for_timeout(500)
                    await pg.screenshot(path=f"tests/shots/{tag}_butterfly_density.png")
                elif tab == "horizon" and tag == "desk":
                    await pg.click("#h-run"); await pg.wait_for_timeout(1500)
                    print("horizon:", await pg.inner_text("#h-explain"))
                    await pg.screenshot(path=f"tests/shots/{tag}_horizon.png")
                elif tab == "atlas" and tag == "desk":
                    await pg.screenshot(path=f"tests/shots/{tag}_atlas.png")
                    box = await pg.locator("#at-canvas").bounding_box()
                    await pg.mouse.move(box["x"] + box["width"] * 0.3, box["y"] + box["height"] * 0.3); await pg.wait_for_timeout(200)
                    print("atlas tip:", await pg.inner_text("#at-tip"))
                    await pg.mouse.click(box["x"] + box["width"] * 0.3, box["y"] + box["height"] * 0.3); await pg.wait_for_timeout(800)
                    print("after pick tab:", await pg.get_attribute("#tab-arena", "aria-selected"), await pg.inner_text("#preset-note"))
                else:
                    await pg.screenshot(path=f"tests/shots/{tag}_{tab}.png", full_page=tab == "science")
            await pg.close()
        await b.close()
    print("console errors/warnings:", len(errs)); [print(" ", e) for e in errs[:20]]
    sys.exit(1 if any("error" in e for e in errs) else 0)
asyncio.run(main())
