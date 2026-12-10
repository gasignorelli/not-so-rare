import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";

export const ROOT = path.resolve(__dirname, "../..");
export const DATA_DIR = path.join(ROOT, "data");
export const CACHE_DIR = path.join(__dirname, ".cache");
export const FIXTURE_DIR = path.join(__dirname, "fixtures");

const UA = `NotSoRare-ETL/0.1 (+https://github.com/; ${process.env.OSM_CONTACT_EMAIL || "contact via repository"})`;

/** Download a URL to the cache (reused for 20 h), with retries. Returns the file text. */
export async function download(url: string, name: string, tries = 3): Promise<string> {
  await mkdir(CACHE_DIR, { recursive: true });
  const file = path.join(CACHE_DIR, name);
  try {
    const s = await stat(file);
    if (Date.now() - s.mtimeMs < 20 * 3600 * 1000) return await readFile(file, "utf8");
  } catch {}
  let lastErr: unknown;
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "*/*" }, redirect: "follow" });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const text = await res.text();
      if (text.length < 200) throw new Error(`Suspiciously small response (${text.length} bytes) for ${url}`);
      await writeFile(file, text);
      return text;
    } catch (e) {
      lastErr = e;
      console.warn(`  attempt ${i}/${tries} failed: ${(e as Error).message}`);
      await new Promise((r) => setTimeout(r, 2000 * i));
    }
  }
  throw lastErr;
}

export async function readFixture(name: string): Promise<string> {
  return readFile(path.join(FIXTURE_DIR, name), "utf8");
}

export async function writeJson(name: string, value: unknown): Promise<number> {
  await mkdir(DATA_DIR, { recursive: true });
  const text = JSON.stringify(value);
  await writeFile(path.join(DATA_DIR, name), text);
  return text.length;
}

/** Text of an XML node parsed by fast-xml-parser (plain string or { "#text": ... }). */
export function txt(node: unknown): string {
  if (node == null) return "";
  if (typeof node === "string" || typeof node === "number") return String(node).trim();
  if (typeof node === "object" && "#text" in (node as Record<string, unknown>)) return String((node as Record<string, unknown>)["#text"]).trim();
  return "";
}

export function arr<T>(x: T | T[] | undefined | null): T[] {
  return x == null ? [] : Array.isArray(x) ? x : [x];
}

/** Depth-first search for every object that has the given key. */
export function findAll(node: unknown, key: string, out: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(node)) for (const n of node) findAll(n, key, out);
  else if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    if (key in o) out.push(o);
    else for (const v of Object.values(o)) findAll(v, key, out);
  }
  return out;
}
