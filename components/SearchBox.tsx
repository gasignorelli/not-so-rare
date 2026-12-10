"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLang } from "./LangProvider";

interface Hit { o: number; name: string; via?: string; kind?: "symptom"; group?: string }

export function SearchBox() {
  const { lang, T } = useLang();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!q.trim()) { setHits(null); return; }
    const ctl = new AbortController();
    const id = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}&lang=${lang}`, { signal: ctl.signal })
        .then((r) => r.json()).then((j) => setHits(j.hits || [])).catch(() => {});
    }, 180);
    return () => { clearTimeout(id); ctl.abort(); };
  }, [q, lang]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!boxRef.current?.contains(e.target as Node)) setHits(null); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  return (
    <div className="sbox" ref={boxRef}>
      <input type="search" value={q} placeholder={T("ph")} aria-label={T("ph")} autoComplete="off"
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && hits?.[0]) router.push(`/d/${hits[0].o}`); }} />
      {hits && (
        <ul className="sugg" role="listbox">
          {hits.length ? hits.map((h) => (
            <li key={h.o}>
              <Link href={`/d/${h.o}`} role="option" aria-selected="false">
                <span>{h.name}{h.via && <span className="note" style={{ display: "block", fontSize: 13 }}>{h.kind === "symptom" ? `${T("symp")}: ${h.via}` : `${T("via")}: ${h.via}`}</span>}</span>
                <span className="code">ORPHA:{h.o}</span>
              </Link>
            </li>
          )) : <li style={{ padding: "10px 12px", fontSize: 15 }}>{T("noRes")} <a href="https://www.orpha.net/">Orphanet ↗</a></li>}
        </ul>
      )}
    </div>
  );
}
