import { z } from "zod";
import { fact } from "./fact.ts";

const s = z.string().min(1);
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const obj = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();

/** District indicators (spec §6.11). */
export const INDICATORS = [
  { id: "population", label: "Population", unit: "people" },
  { id: "sex_ratio", label: "Sex ratio", unit: "females per 1000 males" },
  { id: "sc_pct", label: "Scheduled Castes", unit: "percent" },
  { id: "st_pct", label: "Scheduled Tribes", unit: "percent" },
  { id: "urban_pct", label: "Urban population", unit: "percent" },
  { id: "literacy_total", label: "Literacy", unit: "percent" },
  { id: "literacy_male", label: "Literacy (male)", unit: "percent" },
  { id: "literacy_female", label: "Literacy (female)", unit: "percent" },
  { id: "stunting_u5", label: "Stunted children under 5", unit: "percent" },
  { id: "wasting_u5", label: "Wasted children under 5", unit: "percent" },
  { id: "anaemia_women", label: "Anaemic women (15–49)", unit: "percent" },
  { id: "anaemia_children", label: "Anaemic children (6–59 months)", unit: "percent" },
  { id: "institutional_births", label: "Institutional births", unit: "percent" },
  { id: "full_immunisation", label: "Fully immunised children (12–23 months)", unit: "percent" },
  { id: "improved_sanitation", label: "Households with improved sanitation", unit: "percent" },
  { id: "clean_fuel", label: "Households using clean cooking fuel", unit: "percent" },
  { id: "health_insurance", label: "Households with health insurance", unit: "percent" },
  { id: "schools", label: "Schools", unit: "count" },
  { id: "pupil_teacher_ratio", label: "Pupil–teacher ratio", unit: "pupils per teacher" },
  { id: "schools_with_toilets_pct", label: "Schools with functional toilets", unit: "percent" },
  { id: "schools_with_electricity_pct", label: "Schools with electricity", unit: "percent" },
  { id: "dropout_secondary", label: "Secondary dropout rate", unit: "percent" },
  { id: "pmgsy_km_sanctioned", label: "PMGSY road length sanctioned", unit: "km" },
  { id: "pmgsy_km_completed", label: "PMGSY road length completed", unit: "km" },
  { id: "tap_connection_pct", label: "Households with tap connection", unit: "percent" },
  { id: "phc_count", label: "Primary health centres", unit: "count" },
  { id: "chc_count", label: "Community health centres", unit: "count" },
  { id: "district_hospitals", label: "District hospitals", unit: "count" },
  { id: "per_capita_income", label: "Per-capita district income", unit: "inr" },
  { id: "ipc_crimes_total", label: "Cognisable IPC crimes", unit: "count" },
] as const;

export type IndicatorId = (typeof INDICATORS)[number]["id"];
const IndicatorIdEnum = z.enum(INDICATORS.map((i) => i.id) as [IndicatorId, ...IndicatorId[]]);

export const Constituency = obj({
  pc_id: slug,
  state: slug,
  number: fact(z.number().int().positive()),
  name: fact(s),
  reservation: fact(z.enum(["GEN", "SC", "ST"])),
  assembly_segments: fact(z.array(obj({ number: z.number().int().positive(), name: s, district: s })).min(1)),
  districts: fact(z.array(s).min(1)),
});

const UNIT_OF: Record<string, string> = Object.fromEntries(INDICATORS.map((i) => [i.id, i.unit]));

export const District = obj({
  district_id: slug,
  name: fact(s),
  state: slug,
  indicators: z.partialRecord(IndicatorIdEnum, fact(z.number())),
}).superRefine((d, ctx) => {
  for (const [id, f] of Object.entries(d.indicators)) {
    if (f && f.unit !== UNIT_OF[id])
      ctx.addIssue({ code: "custom", path: ["indicators", id, "unit"], message: `unit for ${id} must be "${UNIT_OF[id]}"` });
  }
});

export const Roster = obj({
  state: slug,
  lok_sabha: z.number().int(),
  mps: z.array(
    obj({
      mp_id: slug, name: s, pc_number: z.number().int().positive(), constituency: s, party: s,
      union_minister: z.boolean(), verified: z.boolean(),
    }),
  ),
});
