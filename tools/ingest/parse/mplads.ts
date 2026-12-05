import { toIsoDate } from "../lib/dates.ts";
import { collapse } from "../lib/text.ts";

export const MPLADS_BASE = "https://mplads.mospi.gov.in/rest/PreLoginDashboardData";

/** Responses carry a rupee sign as a stray byte; amounts are printed like "Rs 5,23,77,559.00" after it is dropped. */
export const cleanAmountText = (s: string) => s.replace(/[ �₹]/g, "").replace(/^\s*Rs\.?\s*/i, "").trim();

export type WorkRow = {
  WORK_CATEGORY?: string;
  ACTIVITY_NAME: string;
  IDA_NAME: string;
  MP_NAME: string;
  WORK_DESCRIPTION: string;
  RECOMMENDATION_DATE: string;
  CONSTITUENCY?: string;
  WORK_STAGE: string;
  LETTER_NO?: string;
  SANCTION_AMOUNT: number;
  Sno?: number;
  WORK_RECOMMENDATION_DTL_ID: number;
  TENURE?: string;
  TENURE_START_DATE?: string;
  TENURE_END_DATE?: string;
  SANCTION_DATE: string;
  ACTUAL_AMOUNT?: number;
  ACTUAL_END_DATE?: string;
};

/** getTilesReportData returns {"<title>": "<JSON string of rows>"}; rows with a Sno are works, the last row is a total. */
export function parseReport(raw: string): WorkRow[] {
  const o = JSON.parse(raw);
  const v: unknown = Object.values(o)[0];
  const rows = typeof v === "string" ? JSON.parse(v) : v;
  return (rows as any[]).filter((r) => r && "Sno" in r);
}

const PENDING_STAGES = new Set(["Sanction", "Physical Inspection", "Vendor Identification", "Time Estimation"]);

export type WorkStatus = "completed" | "ongoing" | "sanctioned";

/** completed if the work is in the Works Completed report; "Work partially Completed" is ongoing; early stages are sanctioned. */
export function workStatus(stage: string, inCompleted: boolean): WorkStatus | null {
  if (inCompleted) return "completed";
  if (stage === "Work partially Completed") return "ongoing";
  if (PENDING_STAGES.has(stage)) return "sanctioned";
  return null;
}

/** "WS/MP341/2025-2026/136723-2.7 <sector>" -> "<sector>" (keeps the sector number). */
export function sectorOf(activity: string): string {
  return /-\d+(\.\d+)* /.test(activity) ? activity.replace(/^.*?-(?=\d+(\.\d+)* )/, "").trim() : activity.trim();
}

export const districtOf = (ida: string) => collapse(ida.split("(")[0]);

/** "10-Jun-2025" -> "2025-06-10". */
export const portalDate = (s: string) => toIsoDate(s);

export type TileData = Record<string, unknown>;
