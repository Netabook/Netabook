import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, copyFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { Http } from "./lib/http.ts";
import { Shared } from "./lib/shared.ts";
import { Gaps } from "./lib/fact.ts";
import { utcToday } from "./lib/dates.ts";
import { statesDir, writeGaps, writeRoster, writeYaml } from "./lib/emit.ts";
import type { Ctx, Gap, MpInfo } from "./lib/types.ts";
import { buildRoster, pickMps } from "./stages/roster.ts";
import { PrsIndex } from "./stages/prs-terms.ts";
import { basicsStage } from "./stages/basics.ts";
import { mynetaProfile, type MynetaElection } from "./stages/myneta.ts";
import { electionsStage } from "./stages/elections.ts";
import { affidavitsStage } from "./stages/affidavits.ts";
import { parliamentStage } from "./stages/parliament.ts";
import { mpladsStage } from "./stages/mplads.ts";
import { dutiesStage } from "./stages/duties.ts";
import { photoStage } from "./stages/photo.ts";
import { constituencyStage } from "./stages/constituency.ts";
import { auditMp } from "./audit.ts";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ALL = ["basics", "elections", "affidavits", "parliament", "mplads", "duties", "photo", "constituency"] as const;
type Stage = (typeof ALL)[number];

const USAGE = `Usage: npx tsx tools/ingest/run.ts --state <slug> [--mp <mp-id|sansad-code>] [--out <dir>] [--only basics,elections,...] [--validate] [--no-audit] [--refresh] [--offline] [--cache <dir>]
  --state     state slug as in data/states/<slug> (karnataka, kerala, goa, tamil-nadu, ...)
  --mp        one MP (mp_id or Sansad code); default: every sitting MP of the state
  --out       output root (files go to <out>/data/states/<slug>/...); default: the repository root
  --only      comma list of stages: ${ALL.join(", ")}
  --validate  run the repository validator on the output
  --no-audit  skip the built-in self-audit
  --refresh   ignore the on-disk cache; --offline use only the cache
  --cache     cache directory (default /tmp/nb-ingest-cache)`;

function args() {
  const a = process.argv.slice(2);
  const o: Record<string, string | boolean> = {};
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith("--")) throw new Error(`unexpected argument ${a[i]}\n${USAGE}`);
    const k = a[i].slice(2);
    if (["validate", "no-audit", "refresh", "offline", "help"].includes(k)) o[k] = true;
    else o[k] = a[++i];
  }
  return o;
}

const SECTION_OF: Record<Stage, string[]> = {
  basics: ["basics"], photo: ["basics"], elections: ["elections"], affidavits: ["affidavits"], parliament: ["parliament"],
  mplads: ["mplads"], duties: ["duties"], constituency: ["constituency"],
};

function mergeGaps(path: string, fresh: Gap[], ranSections: Set<string>): Gap[] {
  if (!existsSync(path)) return fresh;
  const old: Gap[] = parse(readFileSync(path, "utf8"))?.gaps ?? [];
  return [...old.filter((g) => !ranSections.has(g.section) && !["promises", "ministry", "archive"].includes(g.section)), ...fresh];
}

async function main() {
  const o = args();
  if (o.help || !o.state) { console.log(USAGE); process.exit(o.help ? 0 : 2); }
  const out = resolve(String(o.out ?? repoRoot));
  const only = o.only ? String(o.only).split(",").map((s) => s.trim()).filter(Boolean) : [...ALL];
  for (const s of only) if (!(ALL as readonly string[]).includes(s)) throw new Error(`unknown stage "${s}"; stages: ${ALL.join(", ")}`);
  const stages = new Set(only as Stage[]);
  const t0 = Date.now();
  const log = (m: string) => console.log(m);
  const http = new Http(String(o.cache ?? "/tmp/nb-ingest-cache"), { offline: !!o.offline, refresh: !!o.refresh, log });
  const ctx: Ctx = { http, today: utcToday(), outDir: out, log };
  const shared = new Shared(ctx);
  const slug = String(o.state);

  log(`roster: ${slug}`);
  const roster = await buildRoster(ctx, shared, slug);
  log(`  ${roster.mps.length} sitting MPs${roster.skipped.length ? `; skipped ${roster.skipped.length}: ${roster.skipped.join("; ")}` : ""}`);
  writeRoster(out, slug, roster.mps.map((m) => m.roster));
  const mps = pickMps(roster.mps, o.mp ? String(o.mp) : undefined);
  const prs = new PrsIndex(ctx);
  const audits: { id: string; lines: string[]; errors: number; warnings: number; checked: number }[] = [];
  let totalGaps = 0;

  for (const mp of mps) {
    const id = mp.roster.mp_id;
    log(`\n== ${id} (${mp.sansadList.mpFirstLastName}, ${mp.roster.constituency}, Sansad ${mp.sansadCode}) ==`);
    const dir = join(statesDir(out, slug), "mps", id);
    const gaps = new Gaps();
    const step = async <T>(name: string, f: () => Promise<T>): Promise<T | null> => {
      const t = Date.now();
      try {
        const r = await f();
        log(`  ${name}: ${r ? "ok" : "nothing written"} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
        return r;
      } catch (e) {
        log(`  ${name}: FAILED: ${(e as Error).message}`);
        gaps.add(name === "constituency" ? "constituency" : name === "photo" ? "basics" : name, `stage ${name} failed`, [], `Stage failed: ${(e as Error).message}`);
        return null;
      }
    };
    let basics: Record<string, unknown> | null = null;
    if (stages.has("basics")) basics = await step("basics", () => basicsStage(ctx, shared, prs, mp, gaps));
    if (stages.has("photo")) {
      const photo = await step("photo", () => photoStage(ctx, mp, gaps));
      if (photo) {
        const p = join(dir, "basics.yaml");
        if (!basics && existsSync(p)) basics = parse(readFileSync(p, "utf8"));
        if (basics) basics.photo = photo;
      }
    }
    if (basics) writeYaml(join(dir, "basics.yaml"), basics);

    let profile: MynetaElection[] | null = null;
    if (stages.has("elections") || stages.has("affidavits")) profile = await step("myneta", () => mynetaProfile(ctx, shared, mp, gaps));
    if (stages.has("elections")) {
      const d = await step("elections", () => electionsStage(ctx, shared, mp, profile ?? [], gaps));
      if (d) writeYaml(join(dir, "elections.yaml"), d);
    }
    if (stages.has("affidavits")) {
      const d = await step("affidavits", async () => affidavitsStage(ctx, mp, profile ?? [], gaps));
      if (d) writeYaml(join(dir, "affidavits.yaml"), d);
    }
    if (stages.has("parliament")) {
      const d = await step("parliament", () => parliamentStage(ctx, mp, prs, gaps));
      if (d) writeYaml(join(dir, "parliament.yaml"), d);
    }
    if (stages.has("mplads")) {
      const d = await step("mplads", () => mpladsStage(ctx, shared, mp, gaps));
      if (d) writeYaml(join(dir, "mplads.yaml"), d);
    }
    if (stages.has("duties")) {
      const d = await step("duties", () => dutiesStage(ctx, shared, mp, gaps));
      if (d) writeYaml(join(dir, "duties.yaml"), d);
    }
    if (stages.has("constituency")) {
      const d = await step("constituency", () => constituencyStage(ctx, shared, mp, gaps));
      if (d) writeYaml(join(statesDir(out, slug), "constituencies", `${d.pc_id}.yaml`), d.doc);
    }

    // sections no stage fills in
    gaps.add("promises", "MP's own statements", [], "Not produced by the ingest tool: tier 3 quotes need an official X/Facebook account listed in basics.yaml and a quote read from the post (see docs/research/mp-worker-brief.md).");
    gaps.add("promises", `party-manifesto items for ${mp.roster.constituency}, ${mp.stateName} or the MP's ministry`, [], "Not produced by the ingest tool: needs the MP's own party site on the approved list and a page-level read of the manifesto; promises.yaml not written.");
    if (mp.roster.union_minister) gaps.add("ministry", "ministry tenures and commitments with official progress data", ["https://sansad.in/api_ls/member/ministerHeld?mpCode=" + mp.sansadCode + "&locale=en"], "Not produced by the ingest tool: ministry.yaml needs tenure dates and commitments read from official ministry pages (PIB, ministry sites), which are partly not on the approved list.");
    const ran = new Set([...stages].flatMap((s) => SECTION_OF[s]));
    const merged = mergeGaps(join(dir, "gaps.yaml"), gaps.items, ran);
    writeGaps(join(dir, "gaps.yaml"), merged);
    totalGaps += merged.length;
    log(`  gaps: ${merged.length}`);

    if (!o["no-audit"]) {
      const a = await auditMp(http, shared, out, slug, id);
      audits.push({ id, ...a });
    }
  }

  // report
  let errors = 0;
  log("\n== self-audit ==");
  for (const a of audits) {
    log(`${a.id}: ${a.checked} values checked, ${a.errors} errors, ${a.warnings} warnings`);
    for (const l of a.lines) log(l);
    errors += a.errors;
  }
  if (o.validate) {
    const { validateRepo } = await import("../../lib/validate-repo.ts");
    let root = out;
    let tmp: string | undefined;
    if (out !== repoRoot) {
      tmp = mkdtempSync(join(tmpdir(), "nb-validate-"));
      mkdirSync(join(tmp, "sources"));
      copyFileSync(join(repoRoot, "sources", "approved.yaml"), join(tmp, "sources", "approved.yaml"));
      symlinkSync(join(out, "data"), join(tmp, "data"));
      root = tmp;
    }
    const v = validateRepo(root, ctx.today);
    for (const i of v.errors) log(`VALIDATE ERROR   ${i.file}: ${i.path || "(file)"} - ${i.message}`);
    for (const i of v.warnings) log(`VALIDATE WARNING ${i.file}: ${i.path || "(file)"} - ${i.message}`);
    log(`validate: ${v.errors.length} errors, ${v.warnings.length} warnings`);
    errors += v.errors.length;
    if (tmp) rmSync(tmp, { recursive: true, force: true });
  }
  log(`\ndone in ${((Date.now() - t0) / 1000).toFixed(0)} s; ${http.requests} network requests; ${mps.length} MPs; ${totalGaps} gaps; ${errors} errors`);
  process.exit(errors > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.stack ?? e.message : e);
  process.exit(2);
});
void writeFileSync;
