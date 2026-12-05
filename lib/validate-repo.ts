import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parse } from "yaml";
import { SCHEMAS, MP_FILE_KINDS } from "../schema/index.ts";
import { checkDates } from "../schema/fact.ts";
import { checkSource, loadApproved, type ApprovedSource } from "../schema/sources.ts";

export type Issue = { file: string; path: string; message: string };

function listFiles(dir: string): string[] {
  let out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    out = statSync(p).isDirectory() ? out.concat(listFiles(p)) : out.concat(p);
  }
  return out;
}

type Kind = { kind: string; idField?: string; id?: string; mpFolder?: string };

/** Which schema a data file uses, from its path relative to the repo root. */
function kindOf(rel: string): Kind | null {
  const parts = rel.split(sep);
  if (parts.length === 2 && parts[0] === "data" && parts[1] === "corrections.yaml") return { kind: "corrections" };
  if (parts[0] !== "data" || parts[1] !== "states" || parts.length < 4) return null;
  const rest = parts.slice(3);
  const file = rest[rest.length - 1];
  if (!file.endsWith(".yaml")) return null;
  const base = file.slice(0, -5);
  if (rest.length === 1 && base === "roster") return { kind: "roster" };
  if (rest.length === 3 && rest[0] === "mps" && (MP_FILE_KINDS as readonly string[]).includes(base))
    return { kind: base, mpFolder: rest[1], ...(base === "basics" ? { idField: "mp_id", id: rest[1] } : {}) };
  if (rest.length === 2 && rest[0] === "constituencies") return { kind: "constituency", idField: "pc_id", id: base };
  if (rest.length === 2 && rest[0] === "districts") return { kind: "district", idField: "district_id", id: base };
  return null;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isSource = (v: Record<string, unknown>) => typeof v.url === "string" && "tier" in v && "name" in v;

function walk(node: unknown, path: string, visit: (n: Record<string, unknown>, path: string) => void) {
  if (Array.isArray(node)) node.forEach((n, i) => walk(n, `${path}[${i}]`, visit));
  else if (isObj(node)) {
    visit(node, path);
    for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k, visit);
  }
}

const ARCHIVE_HOSTS = ["web.archive.org", "archive.org", "archive.ph", "archive.today", "archive.is"];
const hostOf = (u: string) => { try { return new URL(u).hostname.toLowerCase(); } catch { return null; } };
const onDomain = (host: string, d: string) => host === d || host.endsWith("." + d);

/** Resolve a path like `affidavits[0].assets.total` inside a document. */
function resolvePath(doc: unknown, path: string): unknown {
  const tokens = path.match(/[^.[\]]+/g) ?? [];
  let cur: any = doc;
  for (const t of tokens) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = Array.isArray(cur) ? cur[Number(t)] : cur[t];
  }
  return cur;
}

function checkSourcesAndDates(doc: unknown, file: string, approved: ApprovedSource[], today: string, errors: Issue[], warnings: Issue[]) {
  walk(doc, "", (n, path) => {
    const here = (k: string) => (path ? `${path}.${k}` : k);
    // Links inside values (e.g. official_profile, question urls) must also be on approved domains.
    for (const [k, v] of Object.entries(n)) {
      if (typeof v !== "string" || isSource(n) || !/^[a-z][a-z0-9+.-]*:\S/i.test(v) || /^\d/.test(v)) continue;
      if (!/^https?:\/\//i.test(v)) { errors.push({ file, path: here(k), message: `link must be http(s): ${v}` }); continue; }
      const host = hostOf(v);
      if (!host || !approved.some((a) => onDomain(host, a.domain)))
        errors.push({ file, path: here(k), message: `link host ${host ?? v} is not approved (see sources/approved.yaml)` });
    }
    if (n.derived === true && Array.isArray(n.inputs)) {
      for (const input of n.inputs) {
        const t = resolvePath(doc, String(input)) as Record<string, unknown> | undefined;
        const ok = isObj(t) && typeof t.value === "number" && (isObj(t.source) || t.derived === true);
        if (!ok) errors.push({ file, path, message: `derived input "${input}" does not resolve to a sourced number in this file` });
      }
    }
    if (isSource(n)) {
      const msg = checkSource(n as any, approved);
      if (msg) errors.push({ file, path, message: msg });
      if (typeof n.archive_url === "string") {
        const h = hostOf(n.archive_url);
        if (!h || !ARCHIVE_HOSTS.some((d) => onDomain(h, d)))
          errors.push({ file, path: here("archive_url"), message: `archive_url must be on an archive service (${ARCHIVE_HOSTS.join(", ")})` });
      }
      if (n.tier === 3) {
        if (!/(^|\.)quote\.source$/.test(path))
          errors.push({ file, path, message: "tier 3 only allowed for an MP's own quoted words (a promise quote)" });
        else if (!n.archive_url) warnings.push({ file, path, message: "missing archive: tier 3 source has no archive_url" });
      }
    }
    if (typeof n.as_of === "string" && typeof n.checked === "string" && "source" in n) {
      const msg = checkDates(n as { as_of: string; checked: string }, today);
      if (msg) errors.push({ file, path, message: msg });
    }
  });
}

export function validateRepo(root: string, today: string): { errors: Issue[]; warnings: Issue[] } {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const approved = loadApproved(join(root, "sources", "approved.yaml"));
  const dataDir = join(root, "data");
  let files: string[] = [];
  try {
    files = listFiles(dataDir);
  } catch {
    return { errors, warnings };
  }

  const rosterIds = new Map<string, Set<string>>(); // state -> mp ids
  const officialAccounts = new Map<string, string[]>(); // mp folder -> account urls
  const tier3Quotes = new Map<string, { file: string; path: string; url: string; origin: string }[]>();
  const mpParty = new Map<string, string>(); // mp folder -> party (basics)
  const mpFolders: { state: string; mp: string; file: string }[] = [];

  for (const abs of files.sort()) {
    const file = relative(root, abs);
    const k = kindOf(file);
    if (!k) {
      errors.push({ file, path: "", message: "unknown file: not part of the data layout (check name and location)" });
      continue;
    }
    let doc: unknown;
    try {
      doc = parse(readFileSync(abs, "utf8"));
    } catch (e) {
      errors.push({ file, path: "", message: `YAML could not be read: ${(e as Error).message.split("\n")[0]}` });
      continue;
    }
    const r = SCHEMAS[k.kind].safeParse(doc);
    if (!r.success) {
      for (const i of r.error.issues) errors.push({ file, path: i.path.join("."), message: i.message });
    }
    if (k.idField && isObj(doc) && doc[k.idField] !== k.id)
      errors.push({ file, path: k.idField, message: `${k.idField} "${String(doc[k.idField])}" must match its file/folder name "${k.id}"` });
    const state = file.split(sep)[2];
    if (k.kind === "roster" && r.success)
      rosterIds.set(state, new Set((r.data as { mps: { mp_id: string }[] }).mps.map((m) => m.mp_id)));
    if (k.mpFolder) {
      mpFolders.push({ state, mp: k.mpFolder, file });
      const key = `${state}/${k.mpFolder}`;
      if (k.kind === "basics" && isObj(doc) && Array.isArray(doc.official_accounts))
        officialAccounts.set(key, doc.official_accounts.map((a: any) => String(a?.value ?? "")).filter(Boolean));
      if (k.kind === "basics" && isObj(doc) && isObj(doc.party) && typeof doc.party.value === "string")
        mpParty.set(key, doc.party.value);
      if (k.kind === "basics" && isObj(doc) && isObj(doc.photo) && typeof doc.photo.value === "string") {
        const v = doc.photo.value;
        if (v !== `photos/mps/${k.mpFolder}.jpg` || !existsSync(join(root, "public", v)))
          errors.push({ file, path: "photo.value", message: `photo file must exist at public/photos/mps/${k.mpFolder}.jpg` });
      }
      walk(doc, "", (n, path) => {
        const q = isObj(n.quote) ? n.quote : null;
        const src = q && isObj(q.source) ? q.source : null;
        if (src && isSource(src) && src.tier === 3) {
          const list = tier3Quotes.get(key) ?? [];
          list.push({ file, path: path ? `${path}.quote.source` : "quote.source", url: String(src.url), origin: String(n.origin ?? "own") });
          tier3Quotes.set(key, list);
        }
      });
    }
    checkSourcesAndDates(doc, file, approved, today, errors, warnings);
  }

  // Tier 3 quotes: the MP's own words come from their declared official accounts;
  // party-manifesto items come from the site of the MP's own party.
  const norm = (s: string) => s.trim().toLowerCase();
  for (const [folder, quotes] of tier3Quotes) {
    const accounts = officialAccounts.get(folder) ?? [];
    for (const q of quotes) {
      const host = hostOf(q.url);
      const site = host ? approved.find((a) => a.party && onDomain(host, a.domain)) : undefined;
      if (q.origin === "party_manifesto") {
        const party = mpParty.get(folder);
        if (!site) errors.push({ file: q.file, path: q.path, message: `party manifesto item must come from a party's own site listed in sources/approved.yaml: ${q.url}` });
        else if (!party || norm(site.party!) !== norm(party))
          errors.push({ file: q.file, path: q.path, message: `party manifesto item must come from the MP's own party (${party ?? "party not recorded"}), not ${site.party}: ${q.url}` });
        continue;
      }
      const ok = accounts.some((a) => {
        const base = a.replace(/\/+$/, "").toLowerCase();
        const u = q.url.toLowerCase();
        return u === base || u.startsWith(base + "/") || u.startsWith(base + "?");
      });
      if (!ok) errors.push({ file: q.file, path: q.path, message: `tier 3 quote must link to one of the MP's official accounts declared in basics.yaml (official_accounts): ${q.url}` });
    }
  }

  const reported = new Set<string>();
  for (const m of mpFolders) {
    const key = `${m.state}/${m.mp}`;
    if (reported.has(key)) continue;
    if (!rosterIds.get(m.state)?.has(m.mp)) {
      errors.push({ file: m.file, path: "", message: `MP folder "${m.mp}" is not in data/states/${m.state}/roster.yaml` });
      reported.add(key);
    }
  }
  return { errors, warnings };
}
