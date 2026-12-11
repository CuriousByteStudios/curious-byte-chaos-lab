"""Screenshots of the real Chaos Lab app for the outro (production/assets/app_*.png)."""
import asyncio
from playwright.async_api import async_playwright
U = "http://127.0.0.1:8766/curious-byte-chaos-lab/app/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 1600, "height": 1000}, device_scale_factor=1.2)
        await pg.goto(U + "#arena"); await pg.wait_for_timeout(1200)
        await pg.select_option("#view", "cinema"); await pg.wait_for_timeout(300)
        await pg.eval_on_selector("#a-scrub", "e=>{e.value=Math.round(12.2/40*1000);e.dispatchEvent(new Event('input'))}"); await pg.wait_for_timeout(600)
        await pg.screenshot(path="production/assets/app_arena.png")
        await pg.goto(U + "#butterfly"); await pg.wait_for_timeout(1500)
        await pg.select_option("#b-count", "250"); await pg.wait_for_timeout(300)
        await pg.eval_on_selector("#b-scrub", "e=>{e.value=Math.round(11.0/30*1000);e.dispatchEvent(new Event('input'))}"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path="production/assets/app_butterfly.png")
        await pg.goto(U + "#atlas"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path="production/assets/app_atlas.png")
        await b.close()
asyncio.run(main())
