/** Indian-style number handling for affidavit amounts. */

/**
 * Parse an amount as printed on MyNeta: "Rs 1,44,16,733", "5,04,02,455.94", "Nil", "Rs 0".
 * Returns null when the text is not an amount. "Nil" is 0. Paise are kept exactly (at most 2 decimals).
 */
export function parseIndianAmount(text: string): number | null {
  const s = text.replace(/&nbsp;| /g, " ").replace(/Rs\.?/gi, "").replace(/\s+/g, "").trim();
  if (/^nil$/i.test(s)) return 0;
  if (!/^\d{1,3}(,\d{2})*(,\d{3})?(\.\d{1,2})?$|^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Number(s.replace(/,/g, ""));
}

/** Format a number in Indian digit grouping (lakh/crore), keeping up to 2 decimals as given. */
export function formatIndian(n: number): string {
  const neg = n < 0;
  const [int, frac] = Math.abs(n).toFixed(2).replace(/\.00$/, "").split(".");
  let out: string;
  if (int.length <= 3) out = int;
  else {
    let head = int.slice(0, -3);
    const tail = int.slice(-3);
    const groups: string[] = [];
    while (head.length > 2) {
      groups.unshift(head.slice(-2));
      head = head.slice(0, -2);
    }
    if (head) groups.unshift(head);
    out = groups.join(",") + "," + tail;
  }
  return (neg ? "-" : "") + out + (frac ? "." + frac : "");
}

/** True when the number of paise is representable (<= 2 decimals). */
export const hasAtMostPaise = (v: number) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;
