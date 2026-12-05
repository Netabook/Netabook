import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { SCHEMAS, MP_FILE_KINDS, type MpFileKind } from "../schema/index.ts";
import { Roster } from "../schema/place.ts";
import type { z } from "zod";

export type RosterEntry = z.infer<typeof Roster>["mps"][number];
export type MpData = { entry: RosterEntry; sections: Partial<Record<MpFileKind, any>>; pcId: string; dir: string };
export type StateData = {
  state: string;
  roster: z.infer<typeof Roster>;
  mps: MpData[];
  constituencies: Record<string, any>;
  districts: Record<string, any>;
};

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const read = (p: string) => parse(readFileSync(p, "utf8"));

function loadDir(dir: string, kind: string): Record<string, any> {
  const out: Record<string, any> = {};
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".yaml")).sort())
    out[f.slice(0, -5)] = SCHEMAS[kind].parse(read(join(dir, f)));
  return out;
}

/** Load one state's data. Assumes the validator passes; parses with the same schemas. */
export function loadState(root: string, state: string): StateData {
  const base = join(root, "data", "states", state);
  const roster = Roster.parse(read(join(base, "roster.yaml")));
  const mps = roster.mps.map((entry) => {
    const dir = join("data", "states", state, "mps", entry.mp_id);
    const sections: MpData["sections"] = {};
    for (const k of MP_FILE_KINDS) {
      const p = join(root, dir, `${k}.yaml`);
      if (existsSync(p)) sections[k] = SCHEMAS[k].parse(read(p));
    }
    return { entry, sections, pcId: slugify(entry.constituency), dir };
  });
  return {
    state, roster, mps,
    constituencies: loadDir(join(base, "constituencies"), "constituency"),
    districts: loadDir(join(base, "districts"), "district"),
  };
}

export function loadCorrections(root: string) {
  const p = join(root, "data", "corrections.yaml");
  return existsSync(p) ? (SCHEMAS.corrections.parse(read(p)) as any).corrections : [];
}
