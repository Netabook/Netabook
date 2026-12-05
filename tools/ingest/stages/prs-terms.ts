import type { Ctx, MpInfo } from "../lib/types.ts";
import { nameTokens, normPlace, normState, tokensCompatible } from "../lib/text.ts";
import { parseMpList, parsePrsPage, parseStateOptions, type PrsCard, type PrsPage } from "../parse/prs.ts";
import { PRS } from "../lib/sources.ts";

export type PrsTerm = { term: number; url: string; page: PrsPage };

const slugOf = (t: number) => `${t}${t === 18 ? "th" : t === 17 ? "th" : "th"}-lok-sabha`;

/** Does a PRS card belong to this MP? Same constituency, and one name's tokens contain the other's. */
export function cardMatches(card: PrsCard, mp: { name: string; constituency: string }): boolean {
  if (normPlace(card.constituency) !== normPlace(mp.constituency)) return false;
  return tokensCompatible(card.name, mp.name) || sameSurnameAndInitial(card.name, mp.name);
}

function sameSurnameAndInitial(a: string, b: string): boolean {
  const ta = nameTokens(a), tb = nameTokens(b);
  return ta.length > 0 && tb.length > 0 && ta[ta.length - 1] === tb[tb.length - 1] && ta[0][0] === tb[0][0];
}

export class PrsIndex {
  private states?: Promise<string[]>;
  private lists = new Map<string, Promise<PrsCard[]>>();
  constructor(private ctx: Ctx) {}

  private async stateOption(sansadState: string): Promise<string | null> {
    this.states ??= this.ctx.http.text(`${PRS}/mptrack?slug1=18th-lok-sabha`).then((r) => parseStateOptions(r.text));
    const opts = await this.states;
    return opts.find((o) => normState(o) === normState(sansadState)) ?? null;
  }

  async cards(term: number, sansadState: string): Promise<PrsCard[]> {
    const k = `${term}|${sansadState}`;
    if (!this.lists.has(k))
      this.lists.set(
        k,
        (async () => {
          const opt = await this.stateOption(sansadState);
          if (!opt) return [];
          const all: PrsCard[] = [];
          for (let page = 1; page <= 30; page++) {
            const url = `${PRS}/mptrack?slug1=${slugOf(term)}&MpTrackSearch%5Bstate%5D=${encodeURIComponent(opt)}&page=${page}`;
            const { text } = await this.ctx.http.text(url);
            const { cards, lastPage } = parseMpList(text);
            all.push(...cards);
            if (page >= lastPage || !cards.length) break;
          }
          return all;
        })(),
      );
    return this.lists.get(k)!;
  }

  private terms = new Map<string, Promise<Map<number, PrsTerm>>>();
  /** PRS term pages for the terms Sansad says this MP served (15th to 18th; PRS has nothing earlier). */
  forMp(mp: MpInfo): Promise<Map<number, PrsTerm>> {
    const key = String(mp.sansadCode);
    if (!this.terms.has(key))
      this.terms.set(
        key,
        (async () => {
          const out = new Map<number, PrsTerm>();
          const served = String(mp.sansadList.lsExpr ?? "18").split(",").map((x) => Number(x.trim())).filter((n) => n >= 15 && n <= 18);
          for (const term of served.sort((a, b) => b - a)) {
            const cards = await this.cards(term, mp.stateName);
            const hits = cards.filter((c) => cardMatches(c, { name: mp.sansadList.mpFirstLastName, constituency: mp.roster.constituency }));
            const hit = hits.length === 1 ? hits[0] : hits.find((c) => tokensCompatible(c.name, mp.sansadList.mpFirstLastName) && hits.length === 1);
            if (!hit) {
              // constituencies change names/boundaries between terms: accept a unique full-name match in the state
              const byName = cards.filter((c) => nameTokens(c.name).length >= 2 && tokensCompatible(c.name, mp.sansadList.mpFirstLastName));
              if (byName.length !== 1) continue;
              hits.push(byName[0]);
            }
            const card = hits[0];
            const url = `${PRS}${card.href}`;
            const { text } = await this.ctx.http.text(url);
            out.set(term, { term, url, page: parsePrsPage(text) });
          }
          return out;
        })(),
      );
    return this.terms.get(key)!;
  }
}
