import type { Http } from "./http.ts";

export type Src = { name: string; url: string; tier: 1 | 2 | 3; locator?: string; archive_url?: string };

export type Gap = { section: string; item: string; looked_at: string[]; reason: string };

export type RosterMp = {
  mp_id: string;
  name: string;
  pc_number: number;
  constituency: string;
  party: string;
  union_minister: boolean;
  verified: boolean;
};

/** Facts about one sitting MP that stages share; none of it is written to disk as-is. */
export type MpInfo = {
  roster: RosterMp;
  state: string; // slug, e.g. karnataka
  stateName: string; // as Sansad spells it
  sansadCode: number;
  sansadList: Record<string, any>; // row from the members list
};

export type Ctx = {
  http: Http;
  today: string;
  outDir: string;
  log: (m: string) => void;
};
