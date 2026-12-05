import { formatInr } from "../../lib/format.ts";
export { formatInr };
const IN = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const IN1 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
export const n = (x: number) => IN.format(x);
export const pct = (x: number) => `${IN1.format(x)}%`;
/** Compact crore for axis/tile sub-labels: ₹4.82 cr, ₹48.2 lakh */
export const inrShort = (x: number) => (x >= 1e7 ? `₹${(x / 1e7).toFixed(2)} cr` : x >= 1e5 ? `₹${(x / 1e5).toFixed(1)} lakh` : `₹${IN.format(x)}`);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** 2024-06 → Jun 2024; 2024-06-03 → 3 Jun 2024; 2024 → 2024 */
export function d(s: string): string {
  const [y, m, day] = s.split("-");
  if (!m) return y;
  if (!day) return `${MONTHS[+m - 1]} ${y}`;
  return `${+day} ${MONTHS[+m - 1]} ${y}`;
}
export const base = () => import.meta.env.BASE_URL.replace(/\/$/, "");
export const href = (p: string) => `${base()}/design/${p}${p ? "/" : ""}`;
