import type { ZodType } from "zod";
import { Basics, Elections, Affidavits, Parliament, Mplads, Duties, Promises, Ministry, Gaps } from "./mp.ts";
import { Constituency, District, Roster } from "./place.ts";
import { Corrections } from "./corrections.ts";

export type MpFileKind = (typeof MP_FILE_KINDS)[number];
export const MP_FILE_KINDS = ["basics", "elections", "affidavits", "parliament", "mplads", "duties", "promises", "ministry", "gaps"] as const;

export const SCHEMAS: Record<string, ZodType> = {
  basics: Basics, elections: Elections, affidavits: Affidavits, parliament: Parliament, mplads: Mplads,
  duties: Duties, promises: Promises, ministry: Ministry, gaps: Gaps,
  constituency: Constituency, district: District, roster: Roster, corrections: Corrections,
};
