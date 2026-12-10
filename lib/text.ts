// Text helpers shared by the ETL (name matching) and the app (forgiving search).

/** Lowercase, strip accents and punctuation, collapse spaces. */
export function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Words that carry no meaning when searching disease names, in PT/ES/EN. */
export const STOP = new Set([
  "de", "da", "do", "das", "dos", "del", "la", "el", "los", "las", "e", "y", "and", "of", "the", "a", "o", "ou", "or",
  "doenca", "enfermedad", "disease", "sindrome", "syndrome", "tipo", "type",
]);

/** Levenshtein distance with an early exit for very different lengths. */
export function lev(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** How well a query token matches a word: exact 3, prefix 2.5, small typo 1.5, else 0. */
export function tokenScore(q: string, w: string): number {
  if (w === q) return 3;
  if (q.length >= 2 && w.startsWith(q)) return 2.5;
  if (q.length >= 4) {
    const d = Math.min(lev(q, w), lev(q, w.slice(0, q.length + 1)), lev(q, w.slice(0, q.length)));
    if (d <= (q.length >= 7 ? 2 : 1)) return 1.5;
  }
  return 0;
}

/** Score a query against one term (all query tokens must match some word). */
export function termScore(queryTokens: string[], termTokens: string[]): number {
  let total = 0;
  for (const q of queryTokens) {
    let best = 0;
    for (const w of termTokens) best = Math.max(best, tokenScore(q, w));
    if (!best) return 0;
    total += best;
  }
  return total;
}

export function queryTokens(raw: string): string[] {
  const v = norm(raw);
  if (!v) return [];
  const t = v.split(" ").filter((x) => !STOP.has(x));
  return t.length ? t : v.split(" ");
}
