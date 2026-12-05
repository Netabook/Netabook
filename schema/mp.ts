import { z } from "zod";
import { Source, fact, notApplicable, derived, PartialDate, FullDate, httpUrl } from "./fact.ts";

const s = z.string().min(1);
const int = z.number().int();
const count = z.number().int().nonnegative();
const pct = z.number().min(0).max(100);
const obj = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();

/** A fact whose amounts are integer rupees, with unit "inr". */
export const inrFact = <T extends z.ZodType>(v: T) => fact(v).extend({ unit: z.literal("inr") });
/** Integer rupees with unit "inr". */
export const money = inrFact(count);
/** Rupees exactly as declared in an affidavit: non-negative, at most two decimal places (paise). */
const rupees = z.number().nonnegative().refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, "at most two decimal places (paise)");
/** Affidavit amount in rupees with unit "inr"; paise allowed because affidavits declare them. */
export const declaredMoney = inrFact(rupees);

export const Basics = obj({
  mp_id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name: fact(s),
  name_kn: fact(s).optional(),
  gender: fact(z.enum(["male", "female", "other"])),
  date_of_birth: fact(PartialDate).optional(),
  party: fact(s),
  constituency: obj({ name: fact(s), number: fact(int).optional(), reservation: fact(z.enum(["GEN", "SC", "ST"])) }),
  house: z.literal("lok_sabha"),
  lok_sabha: int,
  official_profile: fact(httpUrl),
  /** Portrait hotlinked from Wikimedia Commons (not stored); free licences only, credited on the page. */
  photo: obj({
    image_url: httpUrl.refine((u) => ["upload.wikimedia.org", "thumb.wikimedia.org"].includes(new URL(u).hostname), "image must be on upload.wikimedia.org or thumb.wikimedia.org"),
    file_page: httpUrl.refine((u) => /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(u), "must be a Wikimedia Commons File: page"),
    license: z.string().regex(/^(CC0( 1\.0)?|Public domain|CC BY(-SA)? \d\.\d|GODL-India)$/, "free licence only (CC0, Public domain, CC BY, CC BY-SA, GODL-India)"),
    license_url: httpUrl.refine((u) => /(^|\.)(creativecommons\.org|data\.gov\.in|wikimedia\.org|wikipedia\.org)$/.test(new URL(u).hostname), "licence link must be on creativecommons.org, data.gov.in or Wikimedia").optional(),
    author: s,
    checked: FullDate,
  }).optional(),
  /** The MP's official social accounts (e.g. https://x.com/handle), each sourced from an official page. Tier 3 quotes must come from these. */
  official_accounts: z.array(fact(httpUrl)).optional(),
  earlier_offices: z.array(fact(obj({ office: s, from: PartialDate, to: PartialDate.optional() }))),
  current_roles: z.array(fact(obj({ role: s, body: s }))),
  contact: obj({ email: fact(z.email()).optional(), address: fact(s).optional() }).optional(),
});

const House = z.enum(["lok_sabha", "assembly", "council"]);

export const Elections = obj({
  elections: z.array(
    fact(
      obj({
        year: int, house: House, constituency: s, party: s, result: z.enum(["won", "lost"]),
        votes: count.optional(), vote_pct: pct.optional(), margin: count.optional(), position: z.number().int().positive().optional(),
        turnout_pct: pct.optional(), electors: count.optional(), nota_votes: count.optional(),
      }),
    ),
  ),
});

export const ASSET_CATEGORIES = [
  "cash", "bank_deposits", "investments", "vehicles", "jewellery",
  "agricultural_land", "non_agricultural_land", "buildings", "other",
] as const;

export const Case = obj({
  case_number: s,
  police_station: s.optional(),
  court: s.optional(),
  sections: z.array(obj({ act: s, section: s, description: s })).min(1),
  charges_framed: z.boolean().nullable(),
  cognizance_date: PartialDate.optional(),
  status: z.enum(["pending", "convicted"]),
  sentence: s.optional(),
  adr_serious: z.boolean().optional(),
});


export const Affidavits = obj({
  affidavits: z.array(
    obj({
      election_year: int,
      house: House,
      constituency: s,
      document: Source,
      education: fact(obj({ qualification: s, institution: s.optional(), year: PartialDate.optional() })),
      occupation_self: fact(s).optional(),
      occupation_spouse: fact(s).optional(),
      income_sources: fact(s).optional(),
      assets: obj({
        movable: declaredMoney.optional(),
        immovable: declaredMoney.optional(),
        total: declaredMoney,
        by_holder: inrFact(obj({ self: rupees, spouse: rupees.optional(), dependents: rupees.optional() })).optional(),
        breakdown: inrFact(z.partialRecord(z.enum(ASSET_CATEGORIES), rupees)).optional(),
      }),
      liabilities: declaredMoney,
      government_dues: declaredMoney.optional(),
      itr_income: z.array(inrFact(obj({ financial_year: s, self: rupees.optional(), spouse: rupees.optional() }))).optional(),
      cases: obj({ pending_count: fact(count), convicted_count: fact(count), items: z.array(fact(Case)) }),
    }),
  ),
  asset_change: z.array(derived(z.number())).optional(),
});

const metric = z.union([fact(z.number().nonnegative()), notApplicable]);

export const Parliament = obj({
  terms: z.array(
    obj({
      lok_sabha: int,
      attendance_pct: metric,
      attendance_state_avg: metric.optional(),
      attendance_national_avg: metric.optional(),
      debates_count: metric,
      questions_count: metric,
      private_bills_count: metric,
      questions: z.array(fact(obj({ date: FullDate, type: z.enum(["starred", "unstarred"]), ministry: s, subject: s, url: httpUrl.optional() }))).optional(),
      debates: z.array(fact(obj({ date: FullDate, title: s, type: s }))).optional(),
      bills: z.array(fact(obj({ title: s, introduced: PartialDate, status: s }))).optional(),
      committees: z.array(fact(obj({ committee: s, role: s, from: PartialDate, to: PartialDate.optional() }))).optional(),
    }),
  ),
});

export const Mplads = obj({
  entitlement_per_year: money.optional(),
  years: z.array(
    inrFact(obj({ year: z.string().regex(/^\d{4}-\d{2}$/), released: count, sanctioned: count, spent: count, unspent: count })),
  ),
  works: z.array(
    inrFact(
      obj({
        work_id: s, description: s, sector: s, district: s, taluk: s.optional(), village: s.optional(),
        recommended_date: PartialDate.optional(), sanctioned_date: PartialDate.optional(),
        sanctioned_amount: count, spent_amount: count.optional(),
        status: z.enum(["completed", "ongoing", "sanctioned", "not_started", "cancelled"]),
      }),
    ),
  ).optional(),
  notes: z.array(fact(s)).optional(),
});

export const Duties = obj({
  disha: z.array(
    obj({
      district: fact(s),
      role: fact(z.enum(["chair", "co_chair", "member"])),
      meetings: z.array(fact(obj({ year: int, held: count, expected: z.literal(4) }))),
    }),
  ).optional(),
  sagy: obj({
    villages: z.array(
      fact(obj({ village: s, gram_panchayat: s.optional(), district: s, adopted_on: PartialDate.optional(), phase: s.optional(), recorded_progress: s.optional() })),
    ),
  }).optional(),
});

export const STATUSES = ["done", "partly_done", "not_done", "unclear"] as const;
const Status = z.enum(STATUSES);

export const PromiseItem = obj({
  id: z.string().regex(/^[a-z0-9-]+$/),
  quote: fact(s),
  said_on: PartialDate,
  venue: z.enum(["speech", "interview", "social_post", "manifesto", "press_release", "parliament", "other"]),
  origin: z.enum(["own", "party_manifesto"]),
  category: s,
  target: s.optional(),
  deadline: PartialDate.optional(),
  proposed_status: Status,
  status: Status.optional(),
  evidence: z.array(fact(s)),
  last_reviewed: FullDate.optional(),
}).superRefine((p, ctx) => {
  for (const key of ["proposed_status", "status"] as const) {
    const v = p[key];
    if (v && v !== "unclear" && p.evidence.length === 0) {
      ctx.addIssue({ code: "custom", path: [key], message: `${key} "${v}" needs at least one evidence item` });
    }
  }
});

const uniqueIds = (items: { id: string }[], ctx: z.RefinementCtx, field: string) => {
  const seen = new Set<string>();
  items.forEach((p, i) => {
    if (seen.has(p.id)) ctx.addIssue({ code: "custom", path: [field, i, "id"], message: `duplicate id ${p.id}` });
    seen.add(p.id);
  });
};

export const Promises = obj({ promises: z.array(PromiseItem) }).superRefine((d, ctx) => uniqueIds(d.promises, ctx, "promises"));

export const Ministry = obj({
  tenures: z.array(fact(obj({ ministry: s, role: z.enum(["cabinet", "mos_independent", "mos"]), from: PartialDate, to: PartialDate.optional() }))),
  commitments: z.array(PromiseItem),
}).superRefine((d, ctx) => uniqueIds(d.commitments, ctx, "commitments"));

export const Gaps = obj({
  gaps: z.array(obj({ section: s, item: s, looked_at: z.array(s), reason: s })),
});
