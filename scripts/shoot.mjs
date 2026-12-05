// Dev helper: screenshots of MP profiles at phone and desktop widths, light and dark.
// Writes a full-page PNG plus viewport-height slices (…-s0.png, -s1.png …) that are easier to inspect.
import { chromium } from "playwright";
const [, , out = "/tmp/nb-shots", ...args] = process.argv;
const only = args.filter((a) => a.startsWith("--")).map((a) => a.slice(2));
const mps = args.filter((a) => !a.startsWith("--"));
const widths = [[375, "m"], [1280, "d"]].filter(([, t]) => !only.length || only.includes(t) || only.includes("light") || only.includes("dark") ? (!only.some((o) => o === "m" || o === "d") || only.includes(t)) : true);
const schemes = ["light", "dark"].filter((s) => !only.some((o) => o === "light" || o === "dark") || only.includes(s));
const browser = await chromium.launch();
for (const id of mps.length ? mps : ["tejasvi-surya"]) for (const [w, tag] of widths) for (const scheme of schemes) {
  const vh = w < 500 ? 1100 : 1000;
  const ctx = await browser.newContext({ viewport: { width: w, height: vh }, colorScheme: scheme, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:4322/Netabook/karnataka/${id}/`, { waitUntil: "networkidle" });
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (over > 0) console.log(`OVERFLOW ${id} ${w} ${scheme}: ${over}px`);
  const name = `${out}/${id}-${tag}-${scheme}`;
  await page.screenshot({ path: `${name}.png`, fullPage: true });
  const H = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let i = 0, y = 0; y < H; i++, y += vh) await page.screenshot({ path: `${name}-s${i}.png`, fullPage: true, clip: { x: 0, y, width: w, height: Math.min(vh, H - y) } });
  await ctx.close();
}
await browser.close();
