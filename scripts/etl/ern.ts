// European Reference Networks — member hospitals, from the European Commission's
// "ERN members per network" archive (one PDF per network):
//   https://ec.europa.eu/assets/sante/health/ern/ern_memberspernetwork.zip
// Needs `unzip` and `pdftotext` (poppler-utils) on the machine; the GitHub Action installs them.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

export const ERN_ZIP = "https://ec.europa.eu/assets/sante/health/ern/ern_memberspernetwork.zip";

export interface ErnCentre { network: string; name: string; country: string; ap?: boolean; lat?: number; lon?: number }

const COUNTRIES = [
  "Austria", "Belgium", "Bulgaria", "Croatia", "Cyprus", "Czechia", "Czech Republic", "Denmark", "Estonia", "Finland", "France", "Germany",
  "Greece", "Hungary", "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg", "Malta", "Netherlands", "The Netherlands", "Norway",
  "Poland", "Portugal", "Romania", "Slovakia", "Slovenia", "Spain", "Sweden",
];
const COUNTRY_FIX: Record<string, string> = { "Czech Republic": "Czechia", "The Netherlands": "Netherlands" };

/** Names used in the app (data/curated/ern.json) for each network PDF. */
const CANON = ["ERN BOND", "ERN CRANIO", "Endo-ERN", "ERN EpiCARE", "ERKNet", "ERN-RND", "ERNICA", "ERN-LUNG", "ERN-Skin", "ERN EURACAN",
  "EuroBloodNet", "eUROGEN", "EURO-NMD", "ERN-EYE", "ERN GENTURIS", "ERN GUARD-HEART", "ERN ITHACA", "MetabERN", "ERN PaedCan",
  "ERN RARE-LIVER", "ERN ReCONNET", "ERN RITA", "ERN TransplantChild", "VASCERN"];
const key = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "").replace(/^ern/, "");
export function networkFromFile(file: string): string {
  const raw = path.basename(file, ".pdf").replace(/^\d+\.\s*/, "");
  return CANON.find((c) => key(c) === key(raw)) || raw;
}

interface Word { x: number; y: number; t: string }
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** Parse `pdftotext -bbox-layout` output of one network PDF into hospitals by country. */
export function parseErnBbox(html: string, network: string): ErnCentre[] {
  const out: ErnCentre[] = [];
  const pages = [...html.matchAll(/<page width="([\d.]+)"[^>]*>([\s\S]*?)<\/page>/g)];
  let country = "";
  pages.forEach(([, w, body], pageNo) => {
    const mid = Number(w) / 2;
    // group words into lines per column
    const lines: { col: number; y: number; x: number; text: string }[] = [];
    for (const [, l] of body.matchAll(/<line[^>]*>([\s\S]*?)<\/line>/g)) {
      const words: Word[] = [...l.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)"[^>]*>([^<]*)<\/word>/g)].map((m) => ({ x: +m[1], y: +m[2], t: decode(m[3]) }));
      if (!words.length) continue;
      // a "line" can span both columns (two bullets side by side): split it at the middle
      for (const col of [0, 1]) {
        const ws = words.filter((wd) => (col === 0 ? wd.x < mid : wd.x >= mid));
        if (ws.length) lines.push({ col, y: ws[0].y, x: ws[0].x, text: ws.map((wd) => wd.t).join(" ").trim() });
      }
    }
    // page 1: ignore the title and coordinator box above the first country heading
    const firstCountryY = Math.min(...lines.filter((l) => COUNTRIES.includes(l.text)).map((l) => l.y));
    const usable = lines.filter((l) => !/working for patients|network coordinator|full members|affiliated partners \(ap\)/i.test(l.text) && (pageNo > 0 || l.y >= firstCountryY - 2));
    // bullets are often separate words on their own "line": remember where they are, per column
    const BUL = /^[•·▪●]$/;
    const bullets = usable.filter((l) => BUL.test(l.text)).map((l) => ({ col: l.col, y: l.y }));
    const rows = usable.filter((l) => !BUL.test(l.text));
    rows.sort((a, b) => a.col - b.col || a.y - b.y);
    let cur: ErnCentre | null = null, lastY = 0, lastCol = -1;
    for (const l of rows) {
      if (l.col !== lastCol) { cur = null; lastCol = l.col; }
      if (COUNTRIES.includes(l.text)) { country = COUNTRY_FIX[l.text] || l.text; cur = null; lastY = l.y; continue; }
      if (!country) continue;
      const bullet = /^[•·▪●]\s*/.test(l.text) || bullets.some((b) => b.col === l.col && Math.abs(b.y - l.y) < 4);
      const text = l.text.replace(/^[•·▪●]\s*/, "").trim();
      if (!text) { continue; }
      if (bullet) {
        cur = { network, name: text, country };
        out.push(cur);
      } else if (cur && l.y - lastY < 20) {
        cur.name = `${cur.name}${/-$/.test(cur.name) ? "" : " "}${text}`.replace(/\s+/g, " ");
      }
      lastY = l.y;
    }
  });
  for (const c of out) {
    if (/\(AP\)/.test(c.name)) { c.ap = true; c.name = c.name.replace(/\s*\(AP\)\s*/g, " ").trim(); }
    c.name = c.name.replace(/\s+,/g, ",").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").replace(/([^\s(])\(/g, "$1 (").replace(/,\s*$/, "");
    // "HOSPITAL UNIVERSITARIO MARQUÉS DE VALDECILLA" -> "Hospital Universitario Marqués de Valdecilla"
    if (c.name === c.name.toUpperCase() && /[A-Z]{4}/.test(c.name)) {
      c.name = c.name.toLowerCase().replace(/(^|[\s(-])(\p{L})/gu, (_, p, ch) => p + ch.toUpperCase())
        .replace(/\b(De|Del|La|Las|Los|Y|I|E|Da|Do|Dos|Das|Di|Du|Des|Der|Und|Van|Von)\b/g, (w) => w.toLowerCase());
    }
  }
  return out;
}

/** Download the archive, convert every PDF and parse it. Returns null when the tools or the file are missing. */
export function fetchErnCentres(zipPath: string): ErnCentre[] | null {
  try {
    const dir = mkdtempSync(path.join(tmpdir(), "ern-"));
    execFileSync("unzip", ["-o", "-q", zipPath, "-d", dir]);
    const pdfs = readdirSync(dir, { recursive: true }).map(String).filter((f) => f.toLowerCase().endsWith(".pdf"));
    const all: ErnCentre[] = [];
    for (const f of pdfs) {
      const file = path.join(dir, f);
      const html = execFileSync("pdftotext", ["-bbox-layout", file, "-"], { maxBuffer: 64 * 1024 * 1024 }).toString("utf8");
      all.push(...parseErnBbox(html, networkFromFile(f)));
    }
    return all.length > 100 ? all : null;
  } catch (e) {
    console.warn(`! ERN members unavailable: ${(e as Error).message}`);
    return null;
  }
}

export function saveZip(buf: ArrayBuffer, file: string) { writeFileSync(file, Buffer.from(buf)); }

/** Geocode hospitals with Nominatim (1 request/second), reusing a cache of earlier results. */
export async function geocodeCentres(list: ErnCentre[], cache: Record<string, [number, number] | null>, contact: string): Promise<number> {
  let n = 0;
  const unique = [...new Map(list.map((c) => [`${c.name}|${c.country}`, c])).values()];
  for (const c of unique) {
    const k = `${c.name}|${c.country}`;
    if (k in cache) continue;
    const tries = [`${c.name}, ${c.country}`, `${c.name.replace(/\s*\([^)]*\)/g, "").split(/[,;–-]/)[0].trim()}, ${c.country}`];
    cache[k] = null;
    for (const q of [...new Set(tries)]) {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`;
      try {
        const r = await fetch(url, { headers: { "User-Agent": `NotSoRare-ETL/0.1 (${contact})` } });
        const j = (await r.json()) as { lat: string; lon: string }[];
        await new Promise((res) => setTimeout(res, 1100));
        if (j[0]) { cache[k] = [Number(j[0].lat), Number(j[0].lon)]; n++; break; }
      } catch { await new Promise((res) => setTimeout(res, 2000)); }
    }
  }
  for (const c of list) { const g = cache[`${c.name}|${c.country}`]; if (g) { c.lat = g[0]; c.lon = g[1]; } }
  return n;
}
