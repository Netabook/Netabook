/**
 * MyNeta embeds some tables as a packed script:
 *   eval(function(h,u,n,t,e,r){...}("<data>",u,"<alphabet>",t,e,r))
 * It is a fixed base-conversion scheme: split <data> on alphabet[e]; in each token replace alphabet letters by
 * their index, read the result in base e, subtract t, and you have one character code. We re-implement it here
 * and never run the page's JavaScript.
 */
const PACKED = /eval\(function\(h,u,n,t,e,r\)\{[\s\S]*?\}\("([^"]+)",(\d+),"([^"]+)",(\d+),(\d+),(\d+)\)\)/g;

export function decodePackedBlock(h: string, n: string, t: number, e: number): string {
  const bytes: number[] = [];
  let i = 0;
  while (i < h.length) {
    let s = "";
    while (i < h.length && h[i] !== n[e]) s += h[i++];
    i++; // skip delimiter
    let digits = "";
    for (const c of s) {
      const idx = n.indexOf(c);
      digits += idx >= 0 ? String(idx) : c;
    }
    bytes.push(parseInt(digits, e) - t);
  }
  // character codes are bytes of a UTF-8 text
  return Buffer.from(bytes.map((b) => b & 0xff)).toString("utf8").replace(/\\'/g, "'");
}

/** All packed blocks of a page, decoded. */
export function decodePacked(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(PACKED)) out.push(decodePackedBlock(m[1], m[3], Number(m[4]), Number(m[5])));
  return out;
}

/** The page with every packed block appended in decoded form (tables inside are then searchable). */
export function expandPage(html: string): string {
  return html + "\n" + decodePacked(html).join("\n");
}
