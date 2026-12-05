import type { Ctx, MpInfo, Src } from "../lib/types.ts";
import { Gaps, fact } from "../lib/fact.ts";
import { collapse, titleCaseMinistry } from "../lib/text.ts";
import { ordinal, prsTerm, sansadPositions, SANSAD } from "../lib/sources.ts";
import { toIsoDate } from "../lib/dates.ts";
import { classifyPositions } from "../parse/sansad.ts";
import type { Metric, PrsPage } from "../parse/prs.ts";
import type { PrsIndex, PrsTerm } from "./prs-terms.ts";

const qkey = (date: string, title: string) => `${date}|${collapse(title).toLowerCase()}`;

function metricFacts(page: PrsPage, m: Metric, label: string, src: (loc: string) => Src, asOf: string, today: string, opts: { percent?: boolean; avgNote?: boolean }) {
  const minister = page.ministerBanner;
  if (m.value === null || (minister && label !== "Attendance")) {
    if (minister)
      return { not_applicable: true, reason: `PRS MP Track: '${minister}'`, source: src(`Banner: '${minister.split(".")[0]}.'; ${label}`), as_of: asOf, checked: today } as Record<string, unknown>;
    return null;
  }
  return fact(m.value, src(`${label}, Selected MP`), asOf, today, {
    ...(opts.percent ? { unit: "percent" } : {}),
    ...(opts.avgNote ? { note: `PRS state average ${m.state ?? "n/a"}, national average ${m.national ?? "n/a"}.` } : {}),
  });
}

export async function parliamentStage(ctx: Ctx, mp: MpInfo, prs: PrsIndex, gaps: Gaps): Promise<Record<string, unknown> | null> {
  const today = ctx.today;
  const code = mp.sansadCode;
  const name = mp.sansadList.mpFirstLastName as string;
  const terms = await prs.forMp(mp);
  const served = String(mp.sansadList.lsExpr ?? "18").split(",").map((x) => Number(x.trim()));
  for (const t of served.filter((t) => t < 18 && !terms.has(t)))
    gaps.add("parliament", `${ordinal(t)} Lok Sabha counts`, [`https://prsindia.org/mptrack/${t}-lok-sabha`], t < 15 ? "PRS MP Track has no pages before the 15th Lok Sabha; no other source with counts was found." : "No PRS MP Track page matched this MP by constituency and name for this term.");
  if (!terms.has(18)) {
    gaps.add("parliament", "18th Lok Sabha attendance, debates, questions, bills", ["https://prsindia.org/mptrack/18th-lok-sabha"], "No PRS MP Track page matched this MP by constituency and name.");
  }
  const out: Record<string, unknown>[] = [];
  for (const t of [...terms.keys()].sort((a, b) => b - a)) {
    const { page, url } = terms.get(t) as PrsTerm;
    const src = (loc: string) => prsTerm(t, page.name, url, loc);
    const end = page.dataPeriod?.to ?? (page.endOfTerm && /^\d{4}/.test(page.endOfTerm) ? page.endOfTerm : today);
    const asOf = end > today ? today : end;
    const periodNote = page.dataPeriod ? `PRS: data corresponds to the period ${page.dataPeriod.from} to ${page.dataPeriod.to}.` : undefined;
    const term: Record<string, unknown> = { lok_sabha: t };
    const att = metricFacts(page, page.attendance, "Attendance", src, asOf, today, { percent: true });
    if (att) {
      if (!(att as any).not_applicable && periodNote) (att as any).note = periodNote;
      term.attendance_pct = att;
    } else gaps.add("parliament", `${ordinal(t)} Lok Sabha attendance`, [url], "PRS shows no attendance for this MP and no minister banner.");
    if (!(att as any)?.not_applicable) {
      if (page.attendance.state !== null) term.attendance_state_avg = fact(page.attendance.state, src("Attendance, State Average"), asOf, today, { unit: "percent" });
      if (page.attendance.national !== null) term.attendance_national_avg = fact(page.attendance.national, src("Attendance, National Average"), asOf, today, { unit: "percent" });
    }
    const dnote = (extra?: string) => extra;
    const deb = metricFacts(page, page.debates, "No. of Debates", src, asOf, today, { avgNote: true });
    const que = metricFacts(page, page.questions, "No. of Questions", src, asOf, today, { avgNote: true });
    const bil = metricFacts(page, page.bills, "Private Member's Bills", src, asOf, today, { avgNote: true });
    if (deb) term.debates_count = deb; else gaps.add("parliament", `${ordinal(t)} Lok Sabha debates count`, [url], "Not shown by PRS.");
    if (que) term.questions_count = que; else gaps.add("parliament", `${ordinal(t)} Lok Sabha questions count`, [url], "Not shown by PRS.");
    if (bil) term.private_bills_count = bil; else gaps.add("parliament", `${ordinal(t)} Lok Sabha private member bills count`, [url], "Not shown by PRS.");
    void dnote;
    if (!term.attendance_pct || !term.debates_count || !term.questions_count || !term.private_bills_count) continue;

    if (t === 18) {
      const minister = !!page.ministerBanner;
      if (!minister) {
        // questions: Sansad's list (with question PDFs); ministry names taken from PRS where the same question is listed there
        const qUrl = (n: number) => `${SANSAD}/api_ls/question/qetFilteredQuestionsAns?loksabhaNo=18&pageNo=${n}&pageSize=300&locale=en&memberCode=${code}`;
        const rows: any[] = [];
        for (let n = 1; n <= 20; n++) {
          const d = await ctx.http.json<any[]>(qUrl(n));
          const l: any[] = d?.[0]?.listOfQuestions ?? [];
          rows.push(...l);
          if (l.length < 300) break;
        }
        const prsAll = new Map<string, Set<string>>();
        for (const q of page.questionRows) prsAll.set(qkey(q.date, q.title), (prsAll.get(qkey(q.date, q.title)) ?? new Set()).add(titleCaseMinistry(q.ministry)));
        // PRS ministry names only where exactly one ministry is listed for that date and subject
        const prsMinistry = new Map([...prsAll].filter(([, v]) => v.size === 1).map(([k, v]) => [k, [...v][0]]));
        const qsrc: Src = { name: `Sansad, Lok Sabha questions search (member: ${name}, 18th Lok Sabha)`, url: qUrl(1), tier: 1 };
        const questions = rows
          .map((q) => {
            const date = toIsoDate(String(q.date))!;
            const subject = collapse(String(q.subjects));
            const fromPrs = prsMinistry.get(qkey(date, subject));
            // Sansad is the cited source; PRS only supplies nicer casing when it names the same ministry
            const ministry = fromPrs && fromPrs.toUpperCase() === String(q.ministry).trim().toUpperCase() ? fromPrs : titleCaseMinistry(String(q.ministry));
            return { q, date, subject, ministry };
          })
          .sort((a, b) => a.date.localeCompare(b.date) || a.q.quesNo - b.q.quesNo)
          .map(({ q, date, subject, ministry }) =>
            fact({ date, type: String(q.type).toLowerCase() === "starred" ? "starred" : "unstarred", ministry, subject, ...(q.questionsFilePath ? { url: q.questionsFilePath } : {}) }, qsrc, date, today, { note: `Question No. ${q.quesNo}${Array.isArray(q.member) && q.member.length > 1 ? `, asked jointly with ${q.member.length - 1} other member(s)` : ""}.` }),
          );
        term.questions = questions;
        const qc = (que as any)?.value as number | undefined;
        if (qc !== undefined && qc !== questions.length) {
          (que as any).note = `${(que as any).note ?? ""} Sansad questions search returns ${questions.length} questions for this member in the 18th Lok Sabha; those ${questions.length} are listed below.`.trim();
          gaps.add("parliament", "question count difference", [url, qUrl(1)], `PRS reports ${qc} questions and the Sansad search returns ${questions.length}; the ${questions.length} listed come from Sansad. The two lists were not reconciled.`);
        }
        term.debates = [...page.debateRows].sort((a, b) => a.date.localeCompare(b.date)).map((d) => fact({ date: d.date, title: d.title, type: d.type || "Not stated" }, src(`Debates (Participated in ${page.debateRows.length} Debates)`), d.date, today));
        const bad = page.debateRows.filter((d) => d.title.includes("\uFFFD"));
        if (bad.length) gaps.add("parliament", "debate titles with a corrupted character", [url], `The PRS page itself serves a replacement character (U+FFFD) inside ${bad.length} debate title(s), e.g. '${bad[0].title}'; the title is recorded as served, and the intended character (probably a dash) was not guessed.`);
        gaps.add("parliament", "list of debates from sansad.in", [`${SANSAD}/api_ls/debate/participation?mpsno=${code}&loksabha=18&house=LS`], "Sansad reports debate participation counts but no per-debate list endpoint was found; the debates listed come from PRS MP Track.");
        const nBills = (bil as any)?.value as number;
        if (nBills > 0)
          term.bills = page.billRows.map((b) => fact({ title: b.title, introduced: b.introduced, status: b.status || "Not stated" }, src("Private Member Bills"), b.introduced, today));
        else term.bills = [];
        // committees from Sansad positions that start in the 18th Lok Sabha
        const posUrl = `${SANSAD}/api_ls/member/positionHeld?mpCode=${code}&locale=en`;
        const pos = await ctx.http.json<{ period: string; positionHeld: string }[]>(posUrl);
        const roles = classifyPositions(pos.map((p) => ({ text: p.positionHeld, period: p.period })));
        term.committees = roles.current
          .filter((r) => r.from >= "2024-06-04" && !/Minister/i.test(r.role) && /Committee|Group|Panel|Board/i.test(r.body))
          .map((r) => fact({ committee: r.body, role: r.role, from: r.from }, sansadPositions(name, code, `'${collapse(r.text)}', period '${collapse(r.period)}'`), r.from, today, { note: "Sansad lists no end date." }));
        for (const e of roles.earlier.filter((e) => e.from >= "2024-06-04" && /Committee|Group|Panel|Board/i.test(e.office))) {
          const i = e.office.indexOf(",");
          term.committees = [...(term.committees as any[]), fact({ committee: collapse(e.office.slice(i + 1)), role: collapse(e.office.slice(0, i)), from: e.from, to: e.to }, sansadPositions(name, code, `'${collapse(e.text)}', period '${collapse(e.period)}'`), e.to ?? e.from, today)];
        }
      } else {
        gaps.add("parliament", "official (non-PRS) reason that attendance, questions and private member bills do not apply", [url], "The reason is PRS MP Track's own banner (tier 2); no Lok Sabha rule text was read.");
      }
    }
    out.push(term);
  }
  if (!out.length) return null;
  gaps.add("parliament", "committee memberships of earlier terms and full lists for earlier terms", [], "Only counts are required for earlier Lok Sabhas; lists are recorded for the 18th only.");
  return { terms: out };
}
