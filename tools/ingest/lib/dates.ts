const MONTHS: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", sept: "09", oct: "10", nov: "11", dec: "12",
  january: "01", february: "02", march: "03", april: "04", june: "06", july: "07", august: "08", september: "09", october: "10", november: "11", december: "12",
};

const mon = (s: string) => MONTHS[s.toLowerCase().replace(/\./g, "")];

/** "27-Nov-1962", "27 Nov 1962", "27.11.1962", "27/11/1962", "2024-06-04" -> ISO date, or null. */
export function toIsoDate(text: string): string | null {
  const s = text.trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return s;
  m = s.match(/^(\d{1,2})[-\s.]+([A-Za-z]+)\.?[-\s,.]+(\d{4})$/);
  if (m && mon(m[2])) return `${m[3]}-${mon(m[2])}-${m[1].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

/** "June 2024", "May, 2019", "2004" -> YYYY-MM or YYYY. */
export function toPartialDate(text: string): string | null {
  const s = text.trim();
  const full = toIsoDate(s);
  if (full) return full;
  let m = s.match(/^([A-Za-z]+)\.?,?\s+(\d{4})$/);
  if (m && mon(m[1])) return `${m[2]}-${mon(m[1])}`;
  m = s.match(/^(\d{4})$/);
  if (m) return m[1];
  return null;
}

export const utcToday = () => new Date().toISOString().slice(0, 10);
