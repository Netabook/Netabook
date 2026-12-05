import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const USER_AGENT = "NetabookIngest/1.0 (civic data project)";

export type Response = { status: number; body: Buffer; headers: Record<string, string>; fromCache: boolean; url: string };

type Opts = { method?: "GET" | "POST"; body?: string; headers?: Record<string, string>; noCache?: boolean; ok404?: boolean };

/** Minimum gap between requests to one host, in ms. */
export function hostDelayMs(host: string): number {
  return /(^|\.)(wikimedia|wikipedia|wikidata)\.org$/.test(host) ? 2500 : 1000;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Decode bytes as UTF-8; stray bytes that are not valid UTF-8 are read as Windows-1252 (en dash etc.). */
export function decodeLenient(buf: Buffer): { text: string; lenient: boolean } {
  try {
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(buf), lenient: false };
  } catch {
    const cp1252: Record<number, string> = { 0x80: "€", 0x91: "‘", 0x92: "’", 0x93: "“", 0x94: "”", 0x95: "•", 0x96: "–", 0x97: "—", 0xa0: " " };
    let out = "";
    let i = 0;
    while (i < buf.length) {
      const b = buf[i];
      if (b < 0x80) { out += String.fromCharCode(b); i++; continue; }
      const len = b >= 0xf0 ? 4 : b >= 0xe0 ? 3 : b >= 0xc2 ? 2 : 1;
      if (len > 1 && i + len <= buf.length) {
        try {
          out += new TextDecoder("utf-8", { fatal: true }).decode(buf.subarray(i, i + len));
          i += len;
          continue;
        } catch { /* fall through */ }
      }
      out += cp1252[b] ?? String.fromCharCode(b);
      i++;
    }
    return { text: out, lenient: true };
  }
}

/** Polite HTTP client: per-host throttle, 429/5xx back-off, on-disk cache keyed by method+URL+body. */
export class Http {
  private last = new Map<string, number>();
  private cookies = new Map<string, Map<string, string>>();
  requests = 0;
  constructor(readonly cacheDir: string, private opts: { offline?: boolean; refresh?: boolean; log?: (m: string) => void } = {}) {
    mkdirSync(join(cacheDir, "http"), { recursive: true });
  }

  private key(method: string, url: string, body?: string) {
    return createHash("sha1").update(`${method} ${url}\n${body ?? ""}`).digest("hex");
  }

  private cookieHeader(host: string) {
    const jar = this.cookies.get(host);
    return jar ? [...jar].map(([k, v]) => `${k}=${v}`).join("; ") : "";
  }

  private async throttle(host: string) {
    const wait = (this.last.get(host) ?? 0) + hostDelayMs(host) - Date.now();
    if (wait > 0) await sleep(wait);
    this.last.set(host, Date.now());
  }

  async request(url: string, o: Opts = {}): Promise<Response> {
    const method = o.method ?? "GET";
    const k = this.key(method, url, o.body);
    const base = join(this.cacheDir, "http", k);
    if (!o.noCache && !this.opts.refresh && existsSync(base + ".json")) {
      const meta = JSON.parse(readFileSync(base + ".json", "utf8"));
      return { status: meta.status, headers: meta.headers, body: readFileSync(base + ".body"), fromCache: true, url };
    }
    if (this.opts.offline) throw new Error(`offline: ${url} is not in the cache`);
    const host = new URL(url).hostname;
    let lastErr: unknown;
    for (let attempt = 0; attempt < 5; attempt++) {
      await this.throttle(host);
      this.requests++;
      try {
        const headers: Record<string, string> = { "User-Agent": USER_AGENT, Accept: "*/*", ...o.headers };
        const cookie = this.cookieHeader(host);
        if (cookie) headers.Cookie = cookie;
        const res = await fetch(url, { method, body: o.body, headers, redirect: "follow", signal: AbortSignal.timeout(90_000) });
        for (const sc of res.headers.getSetCookie?.() ?? []) {
          const [pair] = sc.split(";");
          const eq = pair.indexOf("=");
          if (eq > 0) {
            if (!this.cookies.has(host)) this.cookies.set(host, new Map());
            this.cookies.get(host)!.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
          }
        }
        if (res.status === 429 || res.status === 503 || res.status >= 500) {
          const ra = Number(res.headers.get("retry-after"));
          const backoff = (Number.isFinite(ra) && ra > 0 ? ra * 1000 : 5000 * 2 ** attempt);
          this.opts.log?.(`  ${res.status} from ${host}; waiting ${Math.round(backoff / 1000)} s`);
          await sleep(backoff);
          continue;
        }
        const body = Buffer.from(await res.arrayBuffer());
        const hdrs: Record<string, string> = {};
        res.headers.forEach((v, kk) => (hdrs[kk] = v));
        if (!o.noCache && (res.ok || (res.status === 404 && o.ok404))) {
          writeFileSync(base + ".body", body);
          writeFileSync(base + ".json", JSON.stringify({ url, method, status: res.status, headers: hdrs, fetchedAt: new Date().toISOString() }));
        }
        return { status: res.status, headers: hdrs, body, fromCache: false, url };
      } catch (e) {
        lastErr = e;
        await sleep(2000 * (attempt + 1));
      }
    }
    throw new Error(`request failed: ${method} ${url}: ${(lastErr as Error)?.message ?? "gave up after retries"}`);
  }

  async text(url: string, o: Opts = {}): Promise<{ text: string; res: Response }> {
    const res = await this.request(url, o);
    if (res.status >= 400) throw new Error(`HTTP ${res.status} for ${url}`);
    return { text: decodeLenient(res.body).text, res };
  }

  async json<T = unknown>(url: string, o: Opts = {}): Promise<T> {
    const { text } = await this.text(url, o);
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new Error(`not JSON: ${url}: ${text.slice(0, 80)}`);
    }
  }
}
