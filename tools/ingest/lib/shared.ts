import * as XLSX from "xlsx";
import { extractText, getDocumentProxy } from "unpdf";
import type { Ctx } from "./types.ts";
import { ECI_DELIM, ECI_R32, ECI_R33, DISHA_PDF, MYNETA } from "./sources.ts";
import { parseReport32Sheet, parseReport33, type EciPc, type EciRow } from "../parse/eci.ts";
import { parseElectionHome } from "../parse/myneta.ts";
import { collapse } from "./text.ts";

export const SANSAD_LIST_URL = "https://sansad.in/api_ls/member?loksabha=18&page=1&size=600&locale=en";

async function pdfText(buf: Buffer): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text } = await extractText(pdf, { mergePages: false });
  return text.map((t, i) => `=====PAGE ${i + 1}=====\n${t}`).join("\n");
}

/** Documents downloaded once per run and shared by every MP. All parsing is on data, nothing is executed. */
export class Shared {
  private memo = new Map<string, Promise<any>>();
  constructor(readonly ctx: Ctx) {}
  private once<T>(k: string, f: () => Promise<T>): Promise<T> {
    if (!this.memo.has(k)) this.memo.set(k, f());
    return this.memo.get(k)!;
  }

  sansadList(): Promise<any[]> {
    return this.once("sansad", async () => {
      const d = await this.ctx.http.json<{ membersDtoList: any[] }>(SANSAD_LIST_URL);
      return d.membersDtoList;
    });
  }

  eci(): Promise<{ pcs: EciPc[]; rows33: EciRow[] }> {
    return this.once("eci", async () => {
      const r32 = await this.ctx.http.request(ECI_R32);
      if (r32.status !== 200) throw new Error(`ECI report 32: HTTP ${r32.status}`);
      const wb = XLSX.read(r32.body, { type: "buffer" });
      const pcs: EciPc[] = [];
      for (const name of wb.SheetNames) {
        const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, defval: "" });
        const pc = parseReport32Sheet(name, rows);
        if (pc) pcs.push(pc);
      }
      const r33 = await this.ctx.http.request(ECI_R33);
      if (r33.status !== 200) throw new Error(`ECI report 33: HTTP ${r33.status}`);
      const wb3 = XLSX.read(r33.body, { type: "buffer" });
      const rows33 = parseReport33(XLSX.utils.sheet_to_json<unknown[]>(wb3.Sheets[wb3.SheetNames[0]], { header: 1, defval: "" }));
      this.ctx.log(`ECI: ${pcs.length} constituencies in report 32, ${rows33.length} rows in report 33`);
      return { pcs, rows33 };
    });
  }

  delimitationText(): Promise<string> {
    return this.once("delim", async () => {
      const r = await this.ctx.http.request(ECI_DELIM);
      if (r.status !== 200) throw new Error(`Delimitation order: HTTP ${r.status}`);
      return pdfText(r.body);
    });
  }

  disha(): Promise<{ text: string; lastModified?: string }> {
    return this.once("disha", async () => {
      const r = await this.ctx.http.request(DISHA_PDF);
      if (r.status !== 200) throw new Error(`DISHA list: HTTP ${r.status}`);
      const lm = r.headers["last-modified"];
      return { text: await pdfText(r.body), lastModified: lm ? new Date(lm).toISOString().slice(0, 10) : undefined };
    });
  }

  mynetaHome2024(): Promise<Map<string, { name: string; id: number }[]>> {
    return this.once("myneta-home", async () => {
      const { text } = await this.ctx.http.text(`${MYNETA}/LokSabha2024/`);
      return parseElectionHome(text);
    });
  }
}

export const clean = collapse;
