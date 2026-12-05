import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parse, stringify } from "yaml";
import type { RosterMp, Gap } from "./types.ts";

export function writeYaml(path: string, doc: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, stringify(doc, { lineWidth: 0, aliasDuplicateObjects: false }));
}

export const statesDir = (out: string, state: string) => join(out, "data", "states", state);

/** roster.yaml: entries already in the file are kept as they are (a human may have set verified: true); new ones are added. */
export function writeRoster(out: string, state: string, mps: RosterMp[]) {
  const path = join(statesDir(out, state), "roster.yaml");
  let existing: any = null;
  if (existsSync(path)) existing = parse(readFileSync(path, "utf8"));
  const kept: RosterMp[] = existing?.mps ?? [];
  const byId = new Map(kept.map((m) => [m.mp_id, m]));
  const merged = [...kept, ...mps.filter((m) => !byId.has(m.mp_id))].sort((a, b) => a.pc_number - b.pc_number);
  const header = "# Written by tools/ingest (roster stage). verified: false until a reviewer checks the MP against Sansad / ECI.\n";
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(
    path,
    header +
      stringify({ state, lok_sabha: 18, mps: merged }, { lineWidth: 0, flowCollectionPadding: true }).replace(/^  - mp_id:.*$/gm, (l) => l),
  );
}

export function writeGaps(path: string, gaps: Gap[]) {
  writeYaml(path, { gaps });
}
