// Chaos Lab entry: tab routing, lazy initialisation, one animation loop for the active tab.
import { Arena } from "./arena.js";
import { Butterfly } from "./butterfly.js";
import { Horizon } from "./horizon.js";
import { Atlas } from "./atlas.js";
import { renderScience } from "./science.js";

const $ = (id) => document.getElementById(id);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const lowPower = matchMedia("(max-width: 700px)").matches || (navigator.hardwareConcurrency || 8) <= 4 || new URLSearchParams(location.search).has("low");
const env = { reduced, lowPower };
const getJSON = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });

const LINKS = [["YouTube", "https://www.youtube.com/@CuriousByteStudios"], ["Blog", "https://curiousbytestudios.blogspot.com/"], ["Instagram", "https://www.instagram.com/curiousbyte.studios/"], ["GitHub", "https://github.com/CuriousByteStudios"]];
$("foot-links").innerHTML = LINKS.map(([n, u]) => `<a href="${u}" rel="noopener">${n}</a>`).join(" · ");

const tabs = [...document.querySelectorAll('[role="tab"]')];
const mods = {};
let active = "arena", summary = null;

async function init(id) {
  if (mods[id]) return mods[id];
  if (id === "arena") mods.arena = new Arena(env);
  if (id === "butterfly") mods.butterfly = new Butterfly(env);
  if (id === "horizon") { summary ??= await getJSON("data/summary.json"); await init("arena"); mods.horizon = new Horizon({ summary, arena: mods.arena }); }
  if (id === "atlas") {
    const [meta, buf] = await Promise.all([getJSON("data/atlas.json"), fetch("data/atlas.bin").then((r) => r.arrayBuffer())]);
    mods.atlas = new Atlas({ meta, bytes: new Uint8Array(buf), onPick: async (t1, t2) => { const a = await init("arena"); a.loadAngles(t1, t2); select("arena"); } });
  }
  if (id === "science") { summary ??= await getJSON("data/summary.json"); renderScience($("science-body"), summary); mods.science = {}; }
  return mods[id];
}

async function select(id, focus = false) {
  active = id;
  for (const t of tabs) {
    const on = t.getAttribute("aria-controls") === id;
    t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; $(t.getAttribute("aria-controls")).hidden = !on;
    if (on && focus) t.focus();
  }
  if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
  const m = await init(id);
  requestAnimationFrame(() => m?.resize?.());
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => select(t.getAttribute("aria-controls")));
  t.addEventListener("keydown", (e) => {
    const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (k) { e.preventDefault(); const n = tabs[(i + k + tabs.length) % tabs.length]; select(n.getAttribute("aria-controls"), true); }
  });
});
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, select, textarea, button, canvas")) return;
  if (e.key === " " && active === "arena" && mods.arena) { e.preventDefault(); mods.arena.toggle(); }
});
addEventListener("resize", () => mods[active]?.resize?.());
addEventListener("hashchange", () => { const h = location.hash.slice(1); if (h !== active && tabs.some((t) => t.getAttribute("aria-controls") === h)) select(h); });
document.addEventListener("fullscreenchange", () => setTimeout(() => mods[active]?.resize?.(), 50));

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const m = mods[active]; if (m?.tick && !document.hidden) m.tick(dt);
  requestAnimationFrame(loop);
}
const start = (location.hash || "#arena").slice(1);
select(tabs.some((t) => t.getAttribute("aria-controls") === start) ? start : "arena").then(() => requestAnimationFrame(loop));
