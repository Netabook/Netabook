import type { Ctx, MpInfo } from "../lib/types.ts";
import { Gaps } from "../lib/fact.ts";
import { identityOk, licenceOk, stripHtml } from "../parse/photo.ts";
import { toIsoDate } from "../lib/dates.ts";

const API = "https://en.wikipedia.org/w/api.php";
const q = (base: string, p: Record<string, string>) => `${base}?${new URLSearchParams(p).toString()}`;

/** Portrait from Wikimedia Commons: free licence only; identity = Wikidata date of birth equals Sansad's, plus name tokens. */
export async function photoStage(ctx: Ctx, mp: MpInfo, gaps: Gaps): Promise<Record<string, unknown> | null> {
  const name = mp.sansadList.mpFirstLastName as string;
  const detail = await ctx.http.json<any>(`https://sansad.in/api_ls/member/${mp.sansadCode}?locale=en`);
  const dob = toIsoDate(String(detail.dateOfBirth ?? ""));
  const looked: string[] = [];
  if (!dob) { gaps.add("basics", "photo", [], "Sansad shows no date of birth, so a Wikidata identity check is not possible."); return null; }
  try {
    const sUrl = q(API, { action: "query", list: "search", srsearch: `${name} Indian politician Lok Sabha`, srlimit: "3", format: "json" });
    looked.push(sUrl);
    const titles: string[] = (await ctx.http.json<any>(sUrl)).query.search.map((h: any) => h.title);
    const why: string[] = [];
    for (const title of titles) {
      const pUrl = q(API, { action: "query", prop: "pageprops|pageimages", piprop: "original", titles: title, format: "json", redirects: "1" });
      const page: any = Object.values((await ctx.http.json<any>(pUrl)).query.pages)[0];
      const qid = page?.pageprops?.wikibase_item;
      if (!qid) continue;
      const eUrl = `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`;
      looked.push(eUrl);
      const entity = (await ctx.http.json<any>(eUrl)).entities[qid];
      const id = identityOk(entity, name, dob);
      if (!id.ok) { why.push(`${title} (${qid}): ${id.why}`); continue; }
      const files: string[] = [];
      for (const c of entity.claims?.P18 ?? []) if (typeof c?.mainsnak?.datavalue?.value === "string") files.push(c.mainsnak.datavalue.value);
      for (const f of files) {
        const iUrl = q("https://commons.wikimedia.org/w/api.php", { action: "query", titles: `File:${f}`, prop: "imageinfo", iiprop: "url|extmetadata|size", iiurlwidth: "500", format: "json" });
        looked.push(iUrl);
        const p: any = Object.values((await ctx.http.json<any>(iUrl)).query.pages)[0];
        const ii = p?.imageinfo?.[0];
        if (!ii) { why.push(`${f}: file not found on Commons`); continue; }
        const em = ii.extmetadata ?? {};
        const lic: string = em.LicenseShortName?.value ?? "";
        if (!licenceOk(lic)) { why.push(`${f}: licence '${lic}' is not free`); continue; }
        const author = stripHtml(em.Artist?.value) || stripHtml(em.Credit?.value);
        if (!author) { why.push(`${f}: no author stated`); continue; }
        const thumb: string = (ii.thumburl ?? "").split("?")[0];
        const licUrl: string = (em.LicenseUrl?.value ?? "").replace(/\/$/, "");
        const photo: Record<string, unknown> = { image_url: thumb, file_page: ii.descriptionurl, license: lic };
        if (licUrl && /(^|\.)(creativecommons\.org|data\.gov\.in|wikimedia\.org|wikipedia\.org)$/.test(new URL(licUrl).hostname)) photo.license_url = licUrl;
        photo.author = author;
        photo.checked = ctx.today;
        ctx.log(`  photo: ${f} (${lic}) identity: ${id.why}`);
        return photo;
      }
      if (!files.length) why.push(`${title} (${qid}): identity verified but Wikidata has no image (P18)`);
    }
    gaps.add("basics", "photo", looked, `No usable free-licence portrait with a verified identity: ${why.join("; ") || "no Wikipedia/Wikidata match"}. Initials are shown instead. A human must also check that any image is a portrait.`);
  } catch (e) {
    gaps.add("basics", "photo", looked, `Wikimedia lookup failed: ${(e as Error).message}`);
  }
  return null;
}
