// Dev helper: screenshots of MP profile tabs at phone and desktop widths.
// Usage: node scripts/shoot.mjs <outdir> <mp-id...> [--tabs=,money,parliament] [--m|--d] [--light|--dark]
// Writes a full-page PNG per (mp, tab, width, scheme) and reports any sideways overflow.
import { chromium } from "playwright";
const [, , out = "/tmp/nb-shots", ...args] = process.argv;
const flag = (n) => args.includes(`--${n}`);
const tabsArg = args.find((a) => a.startsWith("--tabs="));
const tabs = tabsArg ? tabsArg.slice(7).split(",") : ["", "money", "parliament"];
const mps = args.filter((a) => !a.startsWith("--"));
const widths = [[375, "m"], [1280, "d"]].filter(([, t]) => !(flag("m") || flag("d")) || flag(t));
const schemes = ["light", "dark"].filter((s) => !(flag("light") || flag("dark")) || flag(s));
const browser = await chromium.launch();
for (const id of mps.length ? mps : ["tejasvi-surya"]) for (const tab of tabs) for (const [w, tag] of widths) for (const scheme of schemes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 812 : 900 }, colorScheme: scheme });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:4322/Netabook/karnataka/${id}/${tab ? `${tab}/` : ""}`, { waitUntil: "networkidle" });
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (over > 0) console.log(`OVERFLOW ${id} ${tab || "overview"} ${w} ${scheme}: ${over}px`);
  await page.screenshot({ path: `${out}/${id}-${tab || "overview"}-${tag}-${scheme}.png`, fullPage: true });
  await ctx.close();
}
await browser.close();
