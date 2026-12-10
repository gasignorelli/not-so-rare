"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { t as translate, type TKey } from "@/lib/i18n";
import { LANGS, type Lang } from "@/lib/types";

interface Ctx { lang: Lang; setLang: (l: Lang) => void; T: (k: TKey, a?: (string | number)[] | Record<string, string | number>) => string }
const LangCtx = createContext<Ctx | null>(null);

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("pt");
  useEffect(() => {
    let l: Lang | null = null;
    try { l = localStorage.getItem("nsr_lang") as Lang | null; } catch {}
    if (!l || !LANGS.includes(l)) {
      const nav = (navigator.language || "pt").slice(0, 2) as Lang;
      l = LANGS.includes(nav) ? nav : "en";
    }
    setLangState(l);
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const setLang = useCallback((l: Lang) => { setLangState(l); try { localStorage.setItem("nsr_lang", l); } catch {} }, []);
  const T = useCallback((k: TKey, a?: (string | number)[] | Record<string, string | number>) => translate(lang, k, a), [lang]);
  return <LangCtx.Provider value={{ lang, setLang, T }}>{children}</LangCtx.Provider>;
}

export function useLang() {
  const c = useContext(LangCtx);
  if (!c) throw new Error("useLang outside LangProvider");
  return c;
}

/** State mirrored in localStorage (per browser only). */
export function useStored<T>(key: string, initial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(initial);
  useEffect(() => {
    try { const raw = localStorage.getItem(key); if (raw) setV({ ...(initial as object), ...JSON.parse(raw) } as T); } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback((x: T) => { setV(x); try { localStorage.setItem(key, JSON.stringify(x)); } catch {} }, [key]);
  return [v, set];
}
