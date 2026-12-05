const IN = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const IN2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const hasPaise = (n: number) => Math.round(n * 100) % 100 !== 0;

/** Indian-format rupees, rounded for headlines and charts: ₹4.20 crore, ₹5.00 lakh, ₹50,000. Below a lakh, paise are kept. */
export function formatInr(n: number): string {
  if (n >= 1e7) return `₹${IN2.format(n / 1e7)} crore`;
  if (n >= 1e5) return `₹${IN2.format(n / 1e5)} lakh`;
  return formatInrExact(n);
}

/** The exact declared figure in Indian grouping, paise kept when declared: ₹5,04,02,455.94, ₹13,46,593, ₹0. */
export function formatInrExact(n: number): string {
  const r = Math.round(n * 100) / 100;
  return `₹${(hasPaise(r) ? IN2 : IN).format(r)}`;
}

/** Compact axis label: ₹12 cr, ₹40 L, ₹5,000. */
export function formatInrAxis(n: number): string {
  const t = (x: number) => String(Math.round(x * 10) / 10);
  if (n === 0) return "₹0";
  if (n >= 1e7) return `₹${IN.format(Number(t(n / 1e7)))} cr`;
  if (n >= 1e5) return `₹${t(n / 1e5)} L`;
  return `₹${IN.format(Math.round(n))}`;
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** YYYY, YYYY-MM or YYYY-MM-DD as "2024", "Jun 2024", "16 Nov 1990". */
export function formatDate(s: string): string {
  const [y, m, d] = s.split("-");
  if (!m) return y;
  if (!d) return `${MON[+m - 1]} ${y}`;
  return `${+d} ${MON[+m - 1]} ${y}`;
}

export function formatPct(n: number): string {
  return `${Math.round(n * 10) / 10}%`;
}

export function formatCount(n: number): string {
  return IN.format(n);
}

const LABELS: Record<string, string> = { done: "Done", partly_done: "Partly done", not_done: "Not done", unclear: "Unclear" };

/** Only the owner-set status is shown; a proposed status alone is "Under review". */
export function promiseLabel(p: { proposed_status: string; status?: string }): string {
  return p.status ? LABELS[p.status] : "Under review";
}

export const REPO = "https://github.com/Netabook/Netabook";

/** Prefilled GitHub issue to report an error in one fact. */
export function reportUrl(file: string, path: string): string {
  const u = new URL(`${REPO}/issues/new`);
  u.searchParams.set("title", `Error report: ${file.split("/").slice(-2).join("/")} — ${path}`);
  u.searchParams.set(
    "body",
    `File: ${file}\nField: ${path}\n\nWhat is wrong:\n\nCorrect value and its source (official link):\n`,
  );
  u.searchParams.set("labels", "error-report");
  return u.toString();
}
