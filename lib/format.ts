const IN = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const IN2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Indian-format rupees: ₹4.20 crore, ₹5.00 lakh, ₹50,000. */
export function formatInr(n: number): string {
  if (n >= 1e7) return `₹${IN2.format(n / 1e7)} crore`;
  if (n >= 1e5) return `₹${IN2.format(n / 1e5)} lakh`;
  return `₹${IN.format(n)}`;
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
