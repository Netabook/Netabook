/**
 * FICTIONAL sample data for the design preview (src/pages/design/).
 * Every name, number and place here is invented. Links point to example.org.
 * Nothing in this file describes a real politician, party or constituency.
 */

export type Src = { name: string; url: string; tier: 1 | 2 | 3; archive?: string; loc?: string };
/** A sourced fact: value, source key, as-of date, checked date. */
export type F<T = any> = { v: T; s: string; a: string; c: string; loc?: string; note?: string };
export type NA = { na: true; reason: string; s: string; a: string; c: string };

const CHECKED = "2026-11-28";
export const f = <T,>(v: T, s: string, a: string, extra: Partial<F> = {}): F<T> => ({ v, s, a, c: CHECKED, ...extra });

export const SOURCES: Record<string, Src> = {
  aff2008: { name: "Election affidavit (Form 26), 2008 — sample", url: "https://example.org/sample/affidavit-2008", tier: 1, archive: "https://example.org/archive/affidavit-2008" },
  aff2013: { name: "Election affidavit (Form 26), 2013 — sample", url: "https://example.org/sample/affidavit-2013", tier: 1 },
  aff2014: { name: "Election affidavit (Form 26), 2014 — sample", url: "https://example.org/sample/affidavit-2014", tier: 1 },
  aff2019: { name: "Election affidavit (Form 26), 2019 — sample", url: "https://example.org/sample/affidavit-2019", tier: 1, archive: "https://example.org/archive/affidavit-2019" },
  aff2024: { name: "Election affidavit (Form 26), 2024 — sample", url: "https://example.org/sample/affidavit-2024", tier: 1, archive: "https://example.org/archive/affidavit-2024" },
  results: { name: "Election results, statistical report — sample", url: "https://example.org/sample/results", tier: 1 },
  lsprofile: { name: "Lok Sabha member profile — sample", url: "https://example.org/sample/member-profile", tier: 1 },
  prs: { name: "Parliament track record — sample", url: "https://example.org/sample/track-record", tier: 2 },
  lsq: { name: "Lok Sabha questions database — sample", url: "https://example.org/sample/questions", tier: 1 },
  lsdeb: { name: "Lok Sabha debates — sample", url: "https://example.org/sample/debates", tier: 1 },
  lsbills: { name: "Private members' bills — sample", url: "https://example.org/sample/bills", tier: 1 },
  attnote: { name: "Lok Sabha attendance rules — sample", url: "https://example.org/sample/attendance-rules", tier: 1 },
  mplads: { name: "MPLADS portal, fund status — sample", url: "https://example.org/sample/mplads-funds", tier: 1 },
  mpladsw: { name: "MPLADS portal, works list — sample", url: "https://example.org/sample/mplads-works", tier: 1 },
  mpladsg: { name: "MPLADS guidelines — sample", url: "https://example.org/sample/mplads-guidelines", tier: 1 },
  disha: { name: "DISHA meetings dashboard — sample", url: "https://example.org/sample/disha", tier: 1 },
  dishag: { name: "DISHA guidelines (4 meetings a year) — sample", url: "https://example.org/sample/disha-guidelines", tier: 1 },
  sagy: { name: "Saansad Adarsh Gram Yojana portal — sample", url: "https://example.org/sample/sagy", tier: 1 },
  speech: { name: "MP's official account, public speech video — sample", url: "https://example.org/sample/speech", tier: 3 },
  manifesto: { name: "Party manifesto 2024, p. 14 — sample", url: "https://example.org/sample/manifesto", tier: 3 },
  gazette: { name: "State gazette notification — sample", url: "https://example.org/sample/gazette", tier: 1 },
  pib: { name: "Government press release — sample", url: "https://example.org/sample/press-release", tier: 1 },
  ministry: { name: "Ministry annual report 2025–26 — sample", url: "https://example.org/sample/ministry-report", tier: 1 },
  delim: { name: "Delimitation order, constituency extent — sample", url: "https://example.org/sample/delimitation", tier: 1 },
  nfhs: { name: "National Family Health Survey, district fact sheet — sample", url: "https://example.org/sample/nfhs", tier: 1 },
  census: { name: "Census district handbook — sample", url: "https://example.org/sample/census", tier: 1 },
  udise: { name: "School education statistics (UDISE+) — sample", url: "https://example.org/sample/udise", tier: 1 },
  jjm: { name: "Jal Jeevan Mission dashboard — sample", url: "https://example.org/sample/jjm", tier: 1 },
  pmgsy: { name: "PMGSY rural roads dashboard — sample", url: "https://example.org/sample/pmgsy", tier: 1 },
  hmis: { name: "Health facility registry — sample", url: "https://example.org/sample/health-facilities", tier: 1 },
  des: { name: "State economic survey, district income — sample", url: "https://example.org/sample/economic-survey", tier: 1 },
  ncrb: { name: "Crime in India, district tables — sample", url: "https://example.org/sample/crime", tier: 1 },
  court: { name: "Court case status record — sample", url: "https://example.org/sample/case-status", tier: 1 },
};

/* ---------- deterministic pseudo-random numbers ---------- */
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

/* ---------- the profile ---------- */

export type Profile = ReturnType<typeof fullProfile>;

const ELECTIONS = [
  { year: 2008, house: "Assembly", constituency: "Example Lake (Assembly)", party: "Example Party", result: "won", votes: 48_210, pct: 44.1, margin: 6_904, position: 1, turnout: 68.2 },
  { year: 2013, house: "Assembly", constituency: "Example Lake (Assembly)", party: "Example Party", result: "lost", votes: 41_877, pct: 37.6, margin: 3_115, position: 2, turnout: 71.0 },
  { year: 2014, house: "Lok Sabha", constituency: "Example constituency", party: "Example Party", result: "lost", votes: 4_12_390, pct: 39.8, margin: 41_226, position: 2, turnout: 66.5 },
  { year: 2019, house: "Lok Sabha", constituency: "Example constituency", party: "Example Party", result: "won", votes: 6_01_552, pct: 51.3, margin: 1_38_420, position: 1, turnout: 69.9 },
  { year: 2024, house: "Lok Sabha", constituency: "Example constituency", party: "Example Party", result: "won", votes: 5_77_106, pct: 47.9, margin: 62_381, position: 1, turnout: 70.4 },
];

const AFFIDAVITS = [
  { year: 2008, src: "aff2008", house: "Assembly", movable: 18_40_000, immovable: 42_00_000, liab: 6_50_000, self: 40_10_000, spouse: 17_80_000, dep: 2_50_000, edu: "B.Com, Example University, 1996", occ: "Business (textiles)", occSp: "Homemaker", cases: { pending: 0, convicted: 0 } },
  { year: 2013, src: "aff2013", house: "Assembly", movable: 31_25_000, immovable: 88_00_000, liab: 12_40_000, self: 79_00_000, spouse: 36_25_000, dep: 4_00_000, edu: "B.Com, Example University", occ: "Business; agriculture", occSp: "Homemaker", cases: { pending: 1, convicted: 0 } },
  { year: 2014, src: "aff2014", house: "Lok Sabha", movable: 34_80_500, immovable: 96_50_000, liab: 18_90_000, self: 86_30_500, spouse: 41_00_000, dep: 4_00_000, edu: "B.Com, Example University; LL.B (not completed)", occ: "Agriculture; business", occSp: "Homemaker", cases: { pending: 1, convicted: 0 } },
  { year: 2019, src: "aff2019", house: "Lok Sabha", movable: 72_15_000, immovable: 1_86_00_000, liab: 41_20_000, self: 1_61_15_000, spouse: 92_00_000, dep: 5_00_000, edu: "B.Com, Example University, 1996", occ: "Agriculture; social work", occSp: "Business (retail)", cases: { pending: 0, convicted: 0 } },
  { year: 2024, src: "aff2024", house: "Lok Sabha", movable: 1_14_60_000, immovable: 3_67_40_000, liab: 58_75_000, self: 3_02_00_000, spouse: 1_73_00_000, dep: 7_00_000, edu: "B.Com, Example University, 1996", occ: "Member of Parliament; agriculture", occSp: "Business (retail)", cases: { pending: 2, convicted: 0 } },
];

const CASES_2024 = [
  { no: "CC 1123/2021", ps: "Example Lake police station", court: "Additional Chief Judicial Magistrate, Example District", sections: [["IPC", "143", "Being a member of an unlawful assembly"], ["IPC", "341", "Wrongful restraint (stopping a person from going where they have a right to go)"], ["IPC", "188", "Disobeying an order lawfully issued by a public servant"]], framed: false, cognizance: "2021-09", status: "pending" },
  { no: "CC 487/2023", ps: "Example Town police station", court: "Judicial Magistrate First Class, Example Town", sections: [["IPC", "283", "Causing danger or obstruction in a public way"], ["KPA", "103", "Disobeying a police direction (Karnataka Police Act)"]], framed: null, cognizance: "2023-12", status: "pending" },
];

const MINISTRIES = ["Railways", "Road Transport & Highways", "Health & Family Welfare", "Education", "Agriculture & Farmers Welfare", "Jal Shakti", "Rural Development", "Finance", "Home Affairs", "Civil Aviation", "Housing & Urban Affairs", "Labour & Employment", "Environment, Forest & Climate Change", "Petroleum & Natural Gas"];
const SUBJECTS = ["Status of rail overbridge at Example Junction", "Funds for drinking water in Example District", "Vacancies in central schools, Karnataka", "Crop insurance claims settled in Karnataka", "Upgrading Example Town airport", "Doctor vacancies in district hospitals", "Highway widening between Example Lake and Example Town", "Suburban rail project timelines", "Groundwater levels in Karnataka districts", "Rural road maintenance under PMGSY", "Bank branch coverage in rural areas", "Status of medical college proposal", "Metro feeder bus services", "Forest clearance pending for irrigation project", "LPG connection coverage", "Skill centres in Example District", "Pending wages under rural employment scheme"];
const QSUBJ: [string, string][] = [
  ["Status of rail overbridge at Example Junction", "Railways"], ["Suburban rail project timelines", "Railways"], ["New train halts at Example Town", "Railways"],
  ["Highway widening between Example Lake and Example Town", "Road Transport & Highways"], ["Toll plaza locations on state highways", "Road Transport & Highways"],
  ["Doctor vacancies in district hospitals", "Health & Family Welfare"], ["Status of medical college proposal", "Health & Family Welfare"],
  ["Vacancies in central schools, Karnataka", "Education"], ["Scholarships for SC/ST students", "Education"],
  ["Crop insurance claims settled in Karnataka", "Agriculture & Farmers Welfare"], ["Minimum support price procurement centres", "Agriculture & Farmers Welfare"],
  ["Funds for drinking water in Example District", "Jal Shakti"], ["Groundwater levels in Karnataka districts", "Jal Shakti"],
  ["Rural road maintenance under PMGSY", "Rural Development"], ["Pending wages under rural employment scheme", "Rural Development"],
  ["Bank branch coverage in rural areas", "Finance"], ["GST compensation to states", "Finance"],
  ["Upgrading Example Town airport", "Civil Aviation"], ["Metro feeder bus services", "Housing & Urban Affairs"],
  ["Forest clearance pending for irrigation project", "Environment, Forest & Climate Change"], ["LPG connection coverage", "Petroleum & Natural Gas"],
  ["Skill centres in Example District", "Labour & Employment"], ["Cyber crime cells in districts", "Home Affairs"],
];
const DEBATE_TYPES = ["Discussion on the Union Budget", "Matters of urgent public importance (Zero Hour)", "Bill discussion", "Rule 377 matter", "Discussion on Demands for Grants", "Short duration discussion"];
const SECTORS = ["Roads, bridges & paths", "Drinking water", "Education", "Health", "Community buildings", "Sanitation & drainage", "Electricity & street lights", "Sports", "Irrigation", "Other"];
const TALUKS = ["Example Lake taluk", "Example Town taluk", "North Hills taluk", "River Bend taluk", "Old Market taluk"];
const WORK_STATUS = ["completed", "completed", "completed", "ongoing", "ongoing", "sanctioned", "not_started", "cancelled"] as const;
const WORK_KINDS: Record<string, string[]> = {
  "Roads, bridges & paths": ["Concrete road, ward {n}", "Footbridge over canal near {v}", "Asphalting of village road to {v}"],
  "Drinking water": ["Borewell with mini water supply, {v}", "Overhead tank, {v}", "Pipeline extension, ward {n}"],
  Education: ["Two classrooms, Government Higher Primary School, {v}", "Compound wall, Government High School, {v}", "Smart-class equipment, {v} school"],
  Health: ["Ambulance for Primary Health Centre, {v}", "Dialysis unit equipment, Taluk Hospital", "Sub-centre building, {v}"],
  "Community buildings": ["Community hall, {v}", "Library building, ward {n}", "Anganwadi building, {v}"],
  "Sanitation & drainage": ["Storm-water drain, ward {n}", "Public toilet block, {v} bus stand", "Drain cover slabs, {v}"],
  "Electricity & street lights": ["Solar street lights, {v}", "High-mast lamp, {v} circle", "Transformer shifting, ward {n}"],
  Sports: ["Open gym, {v} park", "Indoor badminton court, {v}", "Running track, Government College ground"],
  Irrigation: ["Check dam near {v}", "Desilting of {v} tank", "Canal lining, {v}"],
  Other: ["Bus shelter, {v}", "Crematorium shed, {v}", "CCTV cameras, {v} market"],
};
const VILLAGES = ["Kerehalli", "Sampige", "Hosur Example", "Belagere", "Mavinakere", "Gundlupete Example", "Siriwara", "Kodihalli", "Tavarekere", "Doddamane", "Chikkapura", "Honnali Example"];

function questions(n: number) {
  const r = rng(7);
  const out = [];
  const start = Date.UTC(2024, 5, 24);
  const end = Date.UTC(2026, 10, 28);
  for (let i = 0; i < n; i++) {
    const t = start + Math.floor(r() * (end - start));
    const d = new Date(t).toISOString().slice(0, 10);
    const [subject, ministry] = QSUBJ[Math.floor(r() ** 1.5 * QSUBJ.length)];
    out.push(f({ date: d, type: r() < 0.12 ? "Starred" : "Unstarred", ministry, subject, no: 1000 + i * 7 }, "lsq", d));
  }
  return out.sort((a, b) => (a.v.date < b.v.date ? 1 : -1));
}

function debates(n: number) {
  const r = rng(11);
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = Date.UTC(2024, 6, 1) + Math.floor(r() * 7.5e10);
    const d = new Date(t).toISOString().slice(0, 10);
    out.push(f({ date: d, type: DEBATE_TYPES[Math.floor(r() * DEBATE_TYPES.length)], title: SUBJECTS[Math.floor(r() * SUBJECTS.length)] }, "lsdeb", d));
  }
  return out.sort((a, b) => (a.v.date < b.v.date ? 1 : -1));
}

function works(n: number) {
  const r = rng(23);
  const out = [];
  for (let i = 0; i < n; i++) {
    const sector = SECTORS[Math.floor(r() ** 1.3 * SECTORS.length)];
    const kinds = WORK_KINDS[sector];
    const village = VILLAGES[Math.floor(r() * VILLAGES.length)];
    const desc = kinds[Math.floor(r() * kinds.length)].replace("{v}", village).replace("{n}", String(1 + Math.floor(r() * 30)));
    const amt = Math.round((2 + r() * 38) * 1e5 / 1000) * 1000;
    const status = WORK_STATUS[Math.floor(r() * WORK_STATUS.length)];
    const year = [2019, 2022, 2023, 2024, 2025][Math.floor(r() * 5)]; /* no works in 2020-21 and 2021-22: scheme suspended */
    const spent = status === "completed" ? amt : status === "ongoing" ? Math.round(amt * (0.2 + r() * 0.6) / 1000) * 1000 : 0;
    out.push(f({ id: `W-${year}-${String(100 + i).padStart(4, "0")}`, desc, sector, taluk: TALUKS[Math.floor(r() * TALUKS.length)], village, year: `${year}-${String((year + 1) % 100).padStart(2, "0")}`, amount: amt, spent, status }, "mpladsw", `${year}`));
  }
  return out;
}

/* District indicators. Values are invented; "state" is the fictional state value. */
export const INDICATOR_GROUPS: { group: string; items: { id: string; label: string; unit: "pct" | "count" | "ratio" | "inr" | "km" | "per1000"; src: string; a: string; state: number; A: number | null; B: number | null }[] }[] = [
  { group: "Health", items: [
    { id: "stunting", label: "Stunted children under 5", unit: "pct", src: "nfhs", a: "2021", state: 35.4, A: 31.2, B: 41.8 },
    { id: "wasting", label: "Wasted children under 5", unit: "pct", src: "nfhs", a: "2021", state: 19.5, A: 17.1, B: 22.6 },
    { id: "anaemia_w", label: "Anaemic women (15–49)", unit: "pct", src: "nfhs", a: "2021", state: 47.8, A: 44.0, B: 52.3 },
    { id: "anaemia_c", label: "Anaemic children (6–59 months)", unit: "pct", src: "nfhs", a: "2021", state: 65.5, A: 61.9, B: 70.2 },
    { id: "inst_births", label: "Institutional births", unit: "pct", src: "nfhs", a: "2021", state: 97.0, A: 98.6, B: 94.1 },
    { id: "immunised", label: "Fully immunised children (12–23 months)", unit: "pct", src: "nfhs", a: "2021", state: 84.1, A: 88.0, B: 79.5 },
    { id: "insurance", label: "Households with health insurance", unit: "pct", src: "nfhs", a: "2021", state: 28.1, A: 31.4, B: null },
    { id: "phc", label: "Primary health centres", unit: "count", src: "hmis", a: "2025-03", state: 0, A: 64, B: 41 },
    { id: "chc", label: "Community health centres", unit: "count", src: "hmis", a: "2025-03", state: 0, A: 9, B: 6 },
  ]},
  { group: "Education", items: [
    { id: "literacy", label: "Literacy", unit: "pct", src: "census", a: "2011", state: 75.4, A: 82.3, B: 66.8 },
    { id: "literacy_f", label: "Literacy (female)", unit: "pct", src: "census", a: "2011", state: 68.1, A: 77.0, B: 58.4 },
    { id: "ptr", label: "Pupil–teacher ratio", unit: "ratio", src: "udise", a: "2024-25", state: 23, A: 21, B: 29 },
    { id: "school_toilets", label: "Schools with functional toilets", unit: "pct", src: "udise", a: "2024-25", state: 96.2, A: 98.1, B: 93.0 },
    { id: "school_power", label: "Schools with electricity", unit: "pct", src: "udise", a: "2024-25", state: 98.4, A: 99.6, B: 96.7 },
    { id: "dropout", label: "Secondary dropout rate", unit: "pct", src: "udise", a: "2024-25", state: 14.6, A: 11.9, B: 19.3 },
    { id: "schools", label: "Schools", unit: "count", src: "udise", a: "2024-25", state: 0, A: 2_418, B: 1_906 },
  ]},
  { group: "Infrastructure", items: [
    { id: "sanitation", label: "Households with improved sanitation", unit: "pct", src: "nfhs", a: "2021", state: 74.8, A: 81.5, B: 63.0 },
    { id: "clean_fuel", label: "Households using clean cooking fuel", unit: "pct", src: "nfhs", a: "2021", state: 79.7, A: 85.2, B: 61.4 },
    { id: "tap", label: "Households with tap connection", unit: "pct", src: "jjm", a: "2026-10", state: 86.0, A: 91.3, B: 78.9 },
    { id: "pmgsy_s", label: "PMGSY road length sanctioned", unit: "km", src: "pmgsy", a: "2026-09", state: 0, A: 1_142, B: 1_588 },
    { id: "pmgsy_c", label: "PMGSY road length completed", unit: "km", src: "pmgsy", a: "2026-09", state: 0, A: 1_097, B: 1_402 },
  ]},
  { group: "Economy & society", items: [
    { id: "pci", label: "Per-capita district income", unit: "inr", src: "des", a: "2023-24", state: 3_32_926, A: 4_01_220, B: 1_88_640 },
    { id: "sex_ratio", label: "Sex ratio", unit: "per1000", src: "census", a: "2011", state: 973, A: 979, B: 984 },
    { id: "urban", label: "Urban population", unit: "pct", src: "census", a: "2011", state: 38.7, A: 46.2, B: 17.9 },
    { id: "sc", label: "Scheduled Castes", unit: "pct", src: "census", a: "2011", state: 17.1, A: 15.4, B: 21.7 },
    { id: "st", label: "Scheduled Tribes", unit: "pct", src: "census", a: "2011", state: 7.0, A: 4.1, B: 11.2 },
    { id: "crime", label: "Cognisable IPC crimes", unit: "count", src: "ncrb", a: "2023", state: 0, A: 6_211, B: null },
  ]},
];

const PROMISES = [
  { id: "rob", quote: "The rail overbridge at Example Junction will be open to traffic before the 2024 election.", said: "2021-03-14", where: "Public speech, Example Lake", venue: "speech", origin: "own", cat: "Transport", src: "speech", deadline: "2024-03", status: "done", evidence: [["Railway press release: overbridge opened on 2 February 2024", "pib", "2024-02-02"], ["Gazette notification of road opening", "gazette", "2024-02-05"]] },
  { id: "dialysis", quote: "Every taluk hospital in Example constituency will have a dialysis unit.", said: "2019-04-02", where: "Public speech, Example Town", venue: "speech", origin: "own", cat: "Health", src: "speech", status: "partly", evidence: [["MPLADS works list: dialysis equipment sanctioned for 3 of 5 taluk hospitals", "mpladsw", "2025-11"], ["Health facility registry lists dialysis at 3 taluk hospitals", "hmis", "2025-03"]] },
  { id: "kv", quote: "A new central school (Kendriya Vidyalaya) will be sanctioned for North Hills.", said: "2024-03-30", where: "Party manifesto, constituency section", venue: "manifesto", origin: "party", cat: "Education", src: "manifesto", status: "not_done", evidence: [["Lok Sabha answer (Q. 1442): no proposal for North Hills under consideration", "lsq", "2025-12-04"]] },
  { id: "airport", quote: "Example Town airport will get regular flights.", said: "2022-08-15", where: "Interview, official account", venue: "interview", origin: "own", cat: "Transport", src: "speech", status: "partly", evidence: [["Civil aviation answer: one weekly route approved, operations from 2025", "lsq", "2025-02-11"]] },
  { id: "water", quote: "Tap water to every house in River Bend taluk.", said: "2019-03-20", where: "Public speech, River Bend", venue: "speech", origin: "own", cat: "Water", src: "speech", deadline: "2024", status: "unclear", evidence: [["Jal Jeevan Mission dashboard reports figures by district, not by taluk", "jjm", "2026-10"]] },
  { id: "skill", quote: "A skill training centre in every taluk of the constituency.", said: "2024-04-10", where: "Public speech, Old Market", venue: "speech", origin: "own", cat: "Employment", src: "speech", status: "review", evidence: [["Skill ministry answer lists 2 centres in Example District", "lsq", "2026-08-01"]] },
  { id: "highway", quote: "Four-lane highway between Example Lake and Example Town.", said: "2019-02-25", where: "Party manifesto, Karnataka section", venue: "manifesto", origin: "party", cat: "Transport", src: "manifesto", status: "done", evidence: [["Highways ministry press release: four-lane section opened", "pib", "2023-11-18"]] },
] as const;

export function fullProfile() {
  const qs = questions(212);
  const db = debates(34);
  const wk = works(136);
  const mpYears = [
    { year: "2019-20", released: 5_00_00_000, sanctioned: 4_62_00_000, spent: 3_10_00_000 },
    { year: "2020-21", na: true },
    { year: "2021-22", na: true },
    { year: "2022-23", released: 7_00_00_000, sanctioned: 6_48_00_000, spent: 5_02_00_000 },
    { year: "2023-24", released: 5_00_00_000, sanctioned: 5_20_00_000, spent: 4_71_00_000 },
    { year: "2024-25", released: 2_50_00_000, sanctioned: 2_31_00_000, spent: 1_12_00_000 },
    { year: "2025-26", released: 5_00_00_000, sanctioned: 3_05_00_000, spent: 1_40_00_000 },
  ] as const;

  return {
    id: "example-mp",
    name: f("Example MP", "lsprofile", "2024-06"),
    nameKn: f("ಉದಾಹರಣೆ ಸಂಸದ", "lsprofile", "2024-06"),
    party: f("Example Party", "lsprofile", "2024-06"),
    constituency: { name: f("Example constituency", "delim", "2008"), number: f(24, "delim", "2008"), reservation: f("General", "delim", "2008") },
    term: "18th Lok Sabha",
    since: "2019",
    officialProfile: f("https://example.org/sample/member-profile", "lsprofile", "2024-06"),
    earlierOffices: [f({ office: "Member, Karnataka Legislative Assembly (Example Lake)", from: "2008", to: "2013" }, "results", "2008")],
    currentRoles: [
      f({ role: "Member", body: "Standing Committee on Railways" }, "lsprofile", "2024-09"),
      f({ role: "Member", body: "Consultative Committee, Ministry of Jal Shakti" }, "lsprofile", "2024-10"),
    ],
    minister: null as null | { tenures: any[]; commitments: any[] },
    elections: ELECTIONS.map((e) => f(e, "results", String(e.year))),
    affidavits: AFFIDAVITS.map((a) => ({
      year: a.year, house: a.house, src: a.src,
      total: f(a.movable + a.immovable, a.src, String(a.year), { loc: "Part A, item 7 & 8 totals" }),
      movable: f(a.movable, a.src, String(a.year), { loc: "Part A, item 7" }),
      immovable: f(a.immovable, a.src, String(a.year), { loc: "Part A, item 8" }),
      liabilities: f(a.liab, a.src, String(a.year), { loc: "Part A, item 9" }),
      holders: f({ self: a.self, spouse: a.spouse, dependents: a.dep }, a.src, String(a.year)),
      education: f(a.edu, a.src, String(a.year), { loc: "Part A, item 9A" }),
      occupation: f(a.occ, a.src, String(a.year)),
      occupationSpouse: f(a.occSp, a.src, String(a.year)),
      pending: f(a.cases.pending, a.src, String(a.year), { loc: "Part A, item 5" }),
      convicted: f(a.cases.convicted, a.src, String(a.year), { loc: "Part A, item 6" }),
      cases: a.year === 2024 ? CASES_2024.map((c) => f(c, "aff2024", "2024", { loc: "Part A, item 5" })) : a.year === 2013 || a.year === 2014 ? [f({ no: "CC 77/2012", ps: "Example Lake police station", court: "JMFC, Example Lake", sections: [["IPC", "143", "Being a member of an unlawful assembly"]], framed: false, cognizance: "2012-06", status: "pending" }, a.src, String(a.year))] : [],
    })),
    parliament: [
      {
        ls: 18, period: "Jun 2024 – Nov 2026 (ongoing)",
        attendance: f(81.4, "prs", "2026-11"), stateAvg: f(79.0, "prs", "2026-11"), natAvg: f(84.2, "prs", "2026-11"),
        debates: f(34, "prs", "2026-11"), questions: f(212, "prs", "2026-11"), pmb: f(3, "prs", "2026-11"),
        stateAvgDeb: 28.6, natAvgDeb: 31.0, stateAvgQ: 176, natAvgQ: 158,
        qList: qs, dList: db,
        bills: [
          f({ title: "The Rural Drinking Water (Quality Monitoring) Bill, 2024", introduced: "2024-12-06", status: "Pending in the House" }, "lsbills", "2024-12"),
          f({ title: "The Farm Produce (Minimum Storage Facilities) Bill, 2025", introduced: "2025-07-25", status: "Pending in the House" }, "lsbills", "2025-07"),
          f({ title: "The Public Libraries (Taluk Level) Bill, 2026", introduced: "2026-03-13", status: "Withdrawn" }, "lsbills", "2026-03"),
        ],
      },
      {
        ls: 17, period: "2019 – 2024",
        attendance: f(88.2, "prs", "2024-02"), stateAvg: f(83.0, "prs", "2024-02"), natAvg: f(79.0, "prs", "2024-02"),
        debates: f(61, "prs", "2024-02"), questions: f(418, "prs", "2024-02"), pmb: f(0, "prs", "2024-02"),
        stateAvgDeb: 44.0, natAvgDeb: 45.8, stateAvgQ: 300, natAvgQ: 210,
      },
    ],
    mplads: {
      entitlement: f(5_00_00_000, "mpladsg", "2023"),
      years: mpYears.map((y) => ("na" in y
        ? { year: y.year, na: { reason: "MPLADS was suspended for this financial year by the Union Cabinet.", s: "mpladsg", a: y.year, c: CHECKED } }
        : { year: y.year, released: f(y.released, "mplads", y.year), sanctioned: f(y.sanctioned, "mplads", y.year), spent: f(y.spent, "mplads", y.year) })),
      works: wk,
    },
    disha: [
      { district: f("Example District", "disha", "2026"), role: f("Chair", "disha", "2024"), meetings: [f({ year: 2024, held: 2 }, "disha", "2024"), f({ year: 2025, held: 3 }, "disha", "2025"), f({ year: 2026, held: 2 }, "disha", "2026-11", { note: "Year in progress" })] },
      { district: f("North Hills District", "disha", "2026"), role: f("Co-chair", "disha", "2024"), meetings: [f({ year: 2024, held: 1 }, "disha", "2024"), f({ year: 2025, held: 4 }, "disha", "2025"), f({ year: 2026, held: 0 }, "disha", "2026-11", { note: "Year in progress" })] },
    ],
    sagy: [
      f({ village: "Kerehalli", gp: "Kerehalli GP", district: "Example District", adopted: "2019-11", phase: "Phase IV", progress: "Village development plan uploaded; 41 of 63 listed projects marked complete on the portal" }, "sagy", "2026-10"),
      f({ village: "Belagere", gp: "Belagere GP", district: "North Hills District", adopted: "2025-01", phase: "Phase V", progress: null }, "sagy", "2026-10"),
    ],
    promises: PROMISES.map((p) => ({
      ...p,
      quote: f(p.quote, p.src, p.said),
      evidence: p.evidence.map(([t, s, a]) => f(t, s, a)),
    })),
    constituencyInfo: {
      segments: f([
        [168, "Example Lake", "Example District"], [169, "Example Town", "Example District"], [170, "Lakeside East", "Example District"], [171, "Old Market", "Example District"], [172, "Granite Hill (SC)", "Example District"],
        [181, "North Hills", "North Hills District"], [182, "River Bend (ST)", "North Hills District"], [183, "Coffee Ridge", "North Hills District"],
      ], "delim", "2008"),
      districts: [
        { key: "A", name: "Example District", segments: 5, note: "5 of 8 assembly segments" },
        { key: "B", name: "North Hills District", segments: 3, note: "3 of 8 assembly segments" },
      ],
    },
    sections: { basics: true, elections: true, assets: true, education: true, cases: true, parliament: true, mplads: true, duties: true, promises: true, ministry: false, constituency: true },
  };
}

/** Union minister variant: attendance not applicable, ministry record present. */
export function ministerProfile() {
  const p = fullProfile();
  p.id = "example-minister";
  p.name = f("Example Minister-MP", "lsprofile", "2024-06");
  p.constituency = { name: f("Example Coast", "delim", "2008"), number: f(7, "delim", "2008"), reservation: f("General", "delim", "2008") };
  p.currentRoles = [f({ role: "Union Minister of State (Independent Charge)", body: "Ministry of Example Affairs" }, "gazette", "2024-06-10")];
  const na = { na: true as const, reason: "Union ministers are not required to sign the Lok Sabha attendance register.", s: "attnote", a: "2024-06", c: CHECKED };
  p.parliament[0] = { ...p.parliament[0], attendance: na as any, questions: na as any, pmb: na as any, debates: f(12, "prs", "2026-11"), qList: [], bills: [] } as any;
  p.minister = {
    tenures: [
      f({ ministry: "Ministry of Example Affairs", role: "Minister of State (Independent Charge)", from: "2024-06", to: null }, "gazette", "2024-06"),
      f({ ministry: "Ministry of Sample Resources", role: "Minister of State", from: "2021-07", to: "2024-06" }, "gazette", "2021-07"),
    ],
    commitments: [
      { id: "m1", quote: f("Digitise all 1,200 example-licence records by March 2026.", "ministry", "2024-08"), said: "2024-08-12", where: "Ministry press conference", origin: "ministry", status: "partly", evidence: [f("Annual report: 860 of 1,200 records digitised as of March 2026", "ministry", "2026-03")] },
      { id: "m2", quote: f("Open 5 regional example-affairs offices in southern states.", "pib", "2024-11"), said: "2024-11-02", where: "Government press release", origin: "ministry", status: "done", evidence: [f("Press release: fifth regional office opened", "pib", "2026-01-19")] },
      { id: "m3", quote: f("Publish a national example-affairs policy draft for public comment.", "ministry", "2025-02"), said: "2025-02-20", where: "Answer in Parliament", origin: "ministry", status: "review", evidence: [f("Draft listed as 'under inter-ministerial consultation' in annual report", "ministry", "2026-03")] },
    ],
  };
  p.sections.ministry = true;
  return p;
}

/** Partially researched: only basics, elections and affidavits checked so far. Very long name. */
export function partialProfile() {
  const p = fullProfile();
  p.id = "example-partial";
  p.name = f("Example Venkataramanaiah Chikkamuniswamappa Doddabasavarajaiah", "lsprofile", "2024-06");
  p.party = f("Independent", "lsprofile", "2024-06");
  p.constituency = { name: f("Example Hills–Riverside Reserved Constituency", "delim", "2008"), number: f(3, "delim", "2008"), reservation: f("SC", "delim", "2008") };
  p.earlierOffices = [];
  p.elections = p.elections.slice(3);
  p.affidavits = p.affidavits.slice(3).map((a) => ({ ...a, cases: [], pending: f(0, a.src, String(a.year)), convicted: f(0, a.src, String(a.year)) }));
  p.sections = { basics: true, elections: true, assets: true, education: true, cases: true, parliament: false, mplads: false, duties: false, promises: false, ministry: false, constituency: false };
  return p;
}

/* ---------- home: 28 fictional constituencies ---------- */
const PC_NAMES = ["Coffee Ridge", "North Hills", "Example Hills–Riverside Reserved Constituency", "Silk Town", "Granite Plateau", "Old Port", "Example Coast", "Mango Grove", "River Bend", "Iron Hill", "Lakeside", "Tank Bund", "Palm Shore", "Sandal Woods", "Paddy Fields", "Twin Forts", "Red Soil Plains", "Example Junction", "Cotton Belt", "Temple Steps", "Market Square", "Mill Town", "Upper Valley", "Example constituency", "Lower Valley", "Bamboo Grove", "Sugar Belt", "Stone Gate"];
const RES = ["GEN", "GEN", "SC", "GEN", "ST", "GEN", "GEN", "SC", "GEN", "GEN", "SC", "GEN", "GEN", "GEN", "ST", "GEN", "GEN", "SC", "GEN", "GEN", "GEN", "SC", "GEN", "GEN", "GEN", "GEN", "ST", "GEN"];
/* schematic tile positions (col,row) for a 7-wide grid; not geographic */
const TILE = [[2, 0], [3, 0], [1, 1], [2, 1], [3, 1], [4, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [2, 5], [3, 5], [4, 5], [5, 5], [3, 6], [4, 6]];

export const HOME = PC_NAMES.map((name, i) => {
  const no = i + 1;
  const r = rng(no * 31)();
  const researched = no === 24 ? 10 : no === 7 ? 11 : no === 3 ? 4 : r < 0.6 ? 0 : Math.floor(1 + (r - 0.6) * 20);
  const mp = researched === 0 ? null : no === 24 ? "Example MP" : no === 7 ? "Example Minister-MP" : no === 3 ? "Example Venkataramanaiah Chikkamuniswamappa Doddabasavarajaiah" : `Sample MP ${String.fromCharCode(65 + (i % 26))}. ${["Rao", "Gowda", "Shetty", "Naik", "Patil", "Hegde", "Reddy", "Kumar"][i % 8]}`;
  const party = researched === 0 ? null : ["Example Party", "Sample People's Party", "Independent", "Example Party", "Sample Front"][i % 5];
  const href = no === 24 ? "mp-full" : no === 7 ? "mp-minister" : no === 3 ? "mp-partial" : null;
  return { no, name, res: RES[i], mp, party, researched, total: no === 7 ? 11 : 10, href, tile: TILE[i] };
});

export const CORRECTIONS = [
  { date: "2026-11-27", mp: "Example MP", section: "Assets", field: "2019 affidavit · immovable assets", before: "₹1.68 crore", after: "₹1.86 crore", why: "Digits transposed when entering Part A, item 8. Re-checked against the affidavit page.", reporter: "Reader report", kind: "Value corrected" },
  { date: "2026-11-21", mp: "Sample MP C. Shetty", section: "Elections", field: "2019 · margin", before: "12,404", after: "12,044", why: "Typing error. Statistical report re-checked.", reporter: "Internal review", kind: "Value corrected" },
  { date: "2026-11-19", mp: "Example Minister-MP", section: "Parliament", field: "Attendance, 18th Lok Sabha", before: "0%", after: "Not applicable", why: "Union ministers do not sign the attendance register; zero was shown in error.", reporter: "Reader report", kind: "State corrected" },
  { date: "2026-11-12", mp: "Sample MP H. Patil", section: "MPLADS", field: "Works list", before: "118 works", after: "121 works", why: "Three works added after the portal updated its list.", reporter: "Scheduled re-check", kind: "Data updated" },
  { date: "2026-11-04", mp: "Example MP", section: "Promises", field: "Dialysis units in taluk hospitals", before: "Under review", after: "Partly done", why: "Review completed with two evidence items.", reporter: "Internal review", kind: "Status set" },
  { date: "2026-10-30", mp: "Sample MP K. Gowda", section: "Basics", field: "Official profile link", before: "Old profile URL", after: "Current profile URL", why: "Parliament website moved member pages.", reporter: "Link checker", kind: "Source updated" },
  { date: "2026-10-22", mp: "—", section: "Method", field: "Approved sources", before: "—", after: "Added state gazette (tier 1)", why: "Public review of new source completed.", reporter: "Source review", kind: "Method change" },
  { date: "2026-10-15", mp: "Sample MP A. Rao", section: "Cases", field: "2024 affidavit · case 2 status", before: "Convicted", after: "Pending", why: "Entered from the wrong column of the affidavit table.", reporter: "Reader report", kind: "Value corrected" },
];
