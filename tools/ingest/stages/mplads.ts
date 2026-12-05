import type { Ctx, MpInfo, Src } from "../lib/types.ts";
import type { Shared } from "../lib/shared.ts";
import { Gaps, fact } from "../lib/fact.ts";
import { MPLADS_HOME } from "../lib/sources.ts";
import { collapse, normPlace, normState, tokensCompatible, bestMatch } from "../lib/text.ts";
import { MPLADS_BASE, cleanAmountText, districtOf, parseReport, portalDate, sectorOf, workStatus, type WorkRow } from "../parse/mplads.ts";

async function post<T>(ctx: Ctx, endpoint: string, body: unknown, raw = false): Promise<T> {
  const r = await ctx.http.request(`${MPLADS_BASE}/${endpoint}`, {
    method: "POST",
    body: raw ? String(body) : JSON.stringify(body),
    headers: { "Content-Type": "application/json; charset=utf-8", Referer: "https://mplads.mospi.gov.in/digigov/dashboard.html" },
  });
  const text = new TextDecoder("utf-8").decode(r.body);
  if (r.status !== 200 || text.trimStart().startsWith("<")) throw new Error(`MPLADS ${endpoint}: HTTP ${r.status}, not JSON (${text.slice(0, 60).replace(/\s+/g, " ")})`);
  return JSON.parse(text) as T;
}

/** 18th Lok Sabha tenure id on the portal (house 2 = Lok Sabha). */
const TENURE = 7;

export async function mpladsStage(ctx: Ctx, shared: Shared, mp: MpInfo, gaps: Gaps): Promise<Record<string, unknown> | null> {
  const today = ctx.today;
  const looked = [MPLADS_HOME];
  try {
    await ctx.http.request("https://mplads.mospi.gov.in/digigov/dashboard.html", { noCache: true });
    const states = await post<{ STATE_NAME: string; STATE_ID: number }[]>(ctx, "getStateData", {});
    const st = states.find((s) => normState(s.STATE_NAME) === normState(mp.stateName));
    if (!st) throw new Error(`state ${mp.stateName} not on the MPLADS portal`);
    const cons = await post<{ ID: number; CAPTION: string }[]>(ctx, "getConstituencyData", { id: String(st.STATE_ID) });
    const stateId = st.STATE_ID;
    const target = mp.sansadList.constName as string;
    const c = cons.find((x) => normPlace(x.CAPTION) === normPlace(target)) ?? bestMatch(target, cons, (x) => x.CAPTION, 0.85);
    if (!c) throw new Error(`constituency ${target} not on the MPLADS portal`);
    const mps = await post<{ ID: number; CAPTION: string }[]>(ctx, "getMpAndConstCombo", { const_combo: `${c.ID},2,${TENURE}` });
    const name = mp.sansadList.mpFirstLastName as string;
    const m = mps.length === 1 ? mps[0] : mps.find((x) => tokensCompatible(x.CAPTION, name));
    if (!m) throw new Error(`no MPLADS member matched '${name}' among ${mps.map((x) => x.CAPTION).join(", ")}`);
    if (!tokensCompatible(m.CAPTION, name)) throw new Error(`MPLADS lists '${m.CAPTION}' for ${target}, which does not match Sansad's '${name}'`);
    const combo = `${stateId},${c.ID},${m.ID},2,${TENURE}`;
    const tiles = await post<Record<string, any>>(ctx, "getTilesData", { uname: combo });
    const fund = await post<any>(ctx, "getgraphdata", `${combo},Development Fund`, true);
    const rep = async (key: string) => parseReport(JSON.stringify(await post<unknown>(ctx, "getTilesReportData", { combo, key })));
    const sanctioned = await rep("Works Sanctioned");
    const completed = new Map<number, WorkRow>((await rep("Works Completed")).map((w) => [w.WORK_RECOMMENDATION_DTL_ID, w]));
    const mpName = sanctioned[0]?.MP_NAME?.trim() ?? m.CAPTION;
    if (sanctioned.length && !tokensCompatible(mpName, name)) throw new Error(`portal rows are for '${mpName}', not '${name}'`);
    const wrongCons = sanctioned.find((w) => w.CONSTITUENCY && normPlace(w.CONSTITUENCY) !== normPlace(c.CAPTION));
    if (wrongCons) throw new Error(`portal row constituency '${wrongCons.CONSTITUENCY}' differs from '${c.CAPTION}'`);

    const src = (loc: string): Src => ({ name: `MPLADS portal (MoSPI), Dashboard, 18th Lok Sabha, ${mp.stateName}, MP: ${mpName}`, url: MPLADS_HOME, tier: 1, locator: loc });
    const notes: Record<string, unknown>[] = [];
    const amt = (a: string) => cleanAmountText(a);
    const t = tiles;
    if (t["Allocated Limit for Hon'ble MPs"]) notes.push(fact(`Allocated Limit for Hon'ble MPs, 18th Lok Sabha: Rs ${amt(t["Allocated Limit for Hon'ble MPs"][0])} (${amt(t["Allocated Limit for Hon'ble MPs"][1])})`, src("Tile: Allocated Limit for Hon'ble MPs"), today, today));
    const ex = t["Expenditure on Completed and On-going Works as on Date"];
    if (ex) notes.push(fact(`Expenditure on Completed and On-going Works as on Date, 18th Lok Sabha: Rs ${amt(ex[0])} (${amt(ex[1])})`, src("Tile: Expenditure on Completed and On-going Works as on Date"), today, today));
    for (const k of ["Works Recommended", "Works Sanctioned", "Works Completed", "Amount consented for Calamity"])
      if (t[k]) notes.push(fact(`${k}, 18th Lok Sabha: number ${t[k][0]}, amount Rs ${amt(t[k][1])} (${amt(t[k][2])})`, src(`Tile: ${k}`), today, today));
    const dp = fund?.drawPie1;
    const plain = (n: number) => String(Number(n.toFixed(2)));
    if (dp) notes.push(fact(`Development Fund, 18th Lok Sabha: Allocated Limit Rs ${plain(dp["Allocated Limit"])}; Available Limit Rs ${plain(dp["Available Limit"])}`, src("Pie chart: Development Fund (Allocated Limit, Available Limit)"), today, today));
    if (sanctioned[0]) notes.push(fact(`Tenure on portal: ${sanctioned[0].TENURE}, ${sanctioned[0].TENURE_START_DATE} to ${sanctioned[0].TENURE_END_DATE}`, src("Works Sanctioned report, TENURE_START_DATE and TENURE_END_DATE"), today, today));
    notes.push(fact("The works list below holds the works the portal lists as sanctioned. Works recommended but not yet sanctioned are counted in the Works Recommended note and are not listed. The portal shows these totals for the whole 18th Lok Sabha term to date and no per-year breakdown.", src("Portal Dashboard: tiles and Works Sanctioned report"), today, today));

    const works: Record<string, unknown>[] = [];
    let skippedStage = 0;
    for (const x of sanctioned) {
      const id = x.WORK_RECOMMENDATION_DTL_ID;
      const done = completed.get(id);
      const status = workStatus(x.WORK_STAGE, !!done);
      if (!status) { skippedStage++; gaps.add("mplads", `work ${id} (stage '${x.WORK_STAGE}')`, looked, `Portal stage '${x.WORK_STAGE}' is not mapped to a status; the work is not listed.`); continue; }
      if (x.SANCTION_AMOUNT !== Math.trunc(x.SANCTION_AMOUNT)) { gaps.add("mplads", `work ${id} sanctioned amount`, looked, `Sanctioned amount ${x.SANCTION_AMOUNT} is not whole rupees; the work is not listed.`); continue; }
      const v: Record<string, unknown> = {
        work_id: String(id),
        description: collapse(x.WORK_DESCRIPTION),
        sector: sectorOf(x.ACTIVITY_NAME),
        district: districtOf(x.IDA_NAME),
        recommended_date: portalDate(x.RECOMMENDATION_DATE) ?? undefined,
        sanctioned_date: portalDate(x.SANCTION_DATE) ?? undefined,
        sanctioned_amount: Math.trunc(x.SANCTION_AMOUNT),
        status,
      };
      let loc = `Works Sanctioned report, WORK_RECOMMENDATION_DTL_ID ${id}`;
      let note = `Portal work stage: ${x.WORK_STAGE}; work category: ${x.WORK_CATEGORY}; letter no: ${x.LETTER_NO}; implementing district authority: ${x.IDA_NAME.trim()}.`;
      if (done && done.ACTUAL_AMOUNT !== undefined && done.ACTUAL_AMOUNT === Math.trunc(done.ACTUAL_AMOUNT)) {
        v.spent_amount = Math.trunc(done.ACTUAL_AMOUNT);
        loc += "; spent_amount = ACTUAL_AMOUNT in Works Completed report";
        note += ` Completed on ${portalDate(done.ACTUAL_END_DATE ?? "") ?? done.ACTUAL_END_DATE} per Works Completed report.`;
      }
      for (const k of Object.keys(v)) if (v[k] === undefined) delete v[k];
      works.push(fact(v, src(loc), today, today, { unit: "inr", note }));
    }
    void skippedStage;
    gaps.add("mplads", "entitlement per year; released, sanctioned, spent and unspent per financial year; village or taluk per work; spent amount for works not yet completed", [...looked, "https://mplads.gov.in/", "https://esakshi.mospi.gov.in/"], "The MPLADS dashboard shows 18th Lok Sabha term-to-date totals only (recorded as notes) and the works reports carry no per-year released/unspent figures, no entitlement per year and no village or taluk field. Spent amounts per work are recorded only where the Works Completed report gives one amount. years is left empty.");
    return { years: [], works, notes };
  } catch (e) {
    gaps.add("mplads", "all MPLADS data", looked, `MPLADS portal could not be read for this MP: ${(e as Error).message}`);
    return null;
  }
}
