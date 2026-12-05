/** Names, slugs and token matching. */

const TITLES = new Set(["shri", "sri", "smt", "dr", "prof", "adv", "capt", "captain", "col", "lt", "gen", "maj", "brig", "er", "kumari", "km", "sh", "mr", "mrs", "ms", "justice", "rev", "hon", "swami"]);

export function ascii(s: string): string {
  return s.normalize("NFKD").replace(/[̀-ͯ]/g, "");
}

/** Lower-case word tokens (letters and digits only), titles removed. */
export function nameTokens(s: string): string[] {
  return ascii(s)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t && !TITLES.has(t));
}

/** mp_id slug from a person's name: titles dropped, punctuation removed. */
export function slugName(name: string): string {
  const t = nameTokens(name);
  return t.join("-");
}

export function slugify(s: string): string {
  return ascii(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** True when every token of the shorter name occurs in the longer one (initials match a token's first letter). */
export function tokensCompatible(a: string, b: string): boolean {
  const ta = nameTokens(a);
  const tb = nameTokens(b);
  if (!ta.length || !tb.length) return false;
  const [small, big] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  return small.every((t) => big.some((u) => u === t || (t.length === 1 && u.startsWith(t)) || (u.length === 1 && t.startsWith(u))));
}

/** Constituency / place names: lower-case alphanumerics, reservation suffix removed. */
export function normPlace(s: string): string {
  return ascii(s)
    .toLowerCase()
    .replace(/\((sc|st|gen|general)\)/g, "")
    .replace(/[^a-z0-9]/g, "");
}

/** State names from different sources agree after this. */
export function normState(s: string): string {
  const n = ascii(s).toLowerCase().replace(/&/g, "and").replace(/[^a-z]/g, "");
  const alias: Record<string, string> = {
    keralam: "kerala",
    nctofdelhi: "delhi",
    nctdelhi: "delhi",
    andamanandnicobarislands: "andamannicobarislands",
    andamanandnicobar: "andamannicobarislands",
    dadraandnagarhavelianddamananddiu: "dnhdd",
    dadraandnagarhaveli: "dnhdd",
    damananddiu: "dnhdd",
    dadranagarhavelianddamananddiu: "dnhdd",
    orissa: "odisha",
    uttaranchal: "uttarakhand",
    pondicherry: "puducherry",
  };
  return alias[n] ?? n;
}

/** Small edit-distance ratio in [0,1]. */
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - dp[a.length][b.length] / Math.max(a.length, b.length);
}

/** Pick the unique best fuzzy match (>= min) among candidates, else null. */
export function bestMatch<T>(target: string, items: T[], key: (t: T) => string, min = 0.8): T | null {
  const scored = items.map((it) => ({ it, s: similarity(normPlace(target), normPlace(key(it))) })).sort((x, y) => y.s - x.s);
  if (!scored.length || scored[0].s < min) return null;
  if (scored.length > 1 && scored[1].s === scored[0].s) return null;
  return scored[0].it;
}

const SMALL = new Set(["and", "of", "for", "the", "in", "on", "to"]);
/** "WOMEN AND CHILD DEVELOPMENT" -> "Women and Child Development". */
export function titleCaseMinistry(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .split(/(\s+|,)/)
    .map((w, i) => (SMALL.has(w) && i > 0 ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join("");
}

export const collapse = (s: string) => s.replace(/&nbsp;| /g, " ").replace(/\s+/g, " ").trim();

/** Strip tags and decode the few entities these sites use. */
export function stripTags(s: string): string {
  return collapse(
    s
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#0?39;|&apos;/g, "'"),
  );
}
