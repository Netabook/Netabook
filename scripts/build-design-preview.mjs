// Builds the /design/ preview pages into a flat folder with relative links,
// so they can be opened as plain files or uploaded as a static preview.
// Usage: npm run build && node scripts/build-design-preview.mjs  (reads dist/, writes dist-design/)
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, copyFileSync, existsSync } from "node:fs";
import { join } from "node:path";
const base = "/Netabook";
const src = "dist", out = "dist-design";
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "assets"), { recursive: true });
const pages = readdirSync(join(src, "design"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const fix = (html) => html
  .replace(new RegExp(`${base}/design/([a-z-]+)/(#[\\w-]*)?`, "g"), (_, p, h = "") => `${p}.html${h}`)
  .replace(new RegExp(`${base}/design/(#[\\w-]*)?`, "g"), (_, h = "") => `index.html${h}`)
  .replace(new RegExp(`${base}/_astro/`, "g"), "assets/")
  .replace(new RegExp(`${base}/favicon.svg`, "g"), "favicon.svg");
writeFileSync(join(out, "index.html"), fix(readFileSync(join(src, "design", "index.html"), "utf8")));
for (const p of pages) writeFileSync(join(out, `${p}.html`), fix(readFileSync(join(src, "design", p, "index.html"), "utf8")));
const used = new Set();
/* only the CSS and JS the design pages link to; fonts only if that CSS uses them */
const html = readdirSync(out).filter((f) => f.endsWith(".html")).map((f) => readFileSync(join(out, f), "utf8")).join("\n");
for (const f of readdirSync(join(src, "_astro"))) {
  if (!html.includes(`assets/${f}`)) continue;
  let body = readFileSync(join(src, "_astro", f));
  if (f.endsWith(".css")) {
    let css = body.toString().replace(new RegExp(`${base}/_astro/`, "g"), "./");
    for (const m of css.matchAll(/url\(\.\/([^)]+)\)/g)) used.add(m[1]);
    body = css;
  }
  if (f.endsWith(".css") || f.endsWith(".js")) writeFileSync(join(out, "assets", f), body);
}
for (const f of used) if (existsSync(join(src, "_astro", f))) copyFileSync(join(src, "_astro", f), join(out, "assets", f));
copyFileSync(join("public", "favicon.svg"), join(out, "favicon.svg"));
console.log(`wrote ${pages.length + 1} pages and ${used.size} font files to ${out}/`);
