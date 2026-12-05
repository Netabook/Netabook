import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { z } from "zod";
import type { Source } from "./fact.ts";

export const ApprovedSource = z
  .object({
    domain: z.string().regex(/^[a-z0-9.-]+$/),
    tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    name: z.string().min(1),
    /** Set on a party's own site: tier 3, usable only for that party's manifesto items. */
    party: z.string().min(1).optional(),
  })
  .strict();
export type ApprovedSource = z.infer<typeof ApprovedSource>;

export function loadApproved(path: string): ApprovedSource[] {
  const doc = parse(readFileSync(path, "utf8"));
  return z.object({ approved: z.array(ApprovedSource) }).strict().parse(doc).approved;
}

/** null if the source URL is on the approved list with the same tier, otherwise a message. */
export function checkSource(src: Source, approved: ApprovedSource[]): string | null {
  let host: string;
  try {
    host = new URL(src.url).hostname.toLowerCase();
  } catch {
    return `invalid url ${src.url}`;
  }
  const match = approved.find((a) => host === a.domain || host.endsWith("." + a.domain));
  if (!match) return `source ${host} is not approved (see sources/approved.yaml)`;
  if (match.tier !== src.tier) return `source ${host} is tier ${match.tier}, but fact says tier ${src.tier}`;
  return null;
}
