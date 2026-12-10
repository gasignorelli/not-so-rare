"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLang } from "./LangProvider";
import { SYSTEMS, SYMPTOMS } from "@/lib/hpo-map";
import type { SystemKey } from "@/lib/types";

interface Row { o: number; name: string; sys: SystemKey[]; why: string[] }

export function Explore({ onClose }: { onClose: () => void }) {
  const { lang, T } = useLang();
  const [sys, setSys] = useState<SystemKey | null>(null);
  const [sym, setSym] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    if (!sys && !sym.length && !q.trim()) { setRows(null); return; }
    const ctl = new AbortController();
    const id = setTimeout(() => {
      const p = new URLSearchParams({ lang, sym: sym.join(","), q });
      if (sys) p.set("sys", sys);
      fetch(`/api/explore?${p}`, { signal: ctl.signal }).then((r) => r.json()).then((j) => setRows(j.results || [])).catch(() => {});
    }, 200);
    return () => { clearTimeout(id); ctl.abort(); };
  }, [sys, sym, q, lang]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [onClose]);
  const toggle = (k: string) => setSym(sym.includes(k) ? sym.filter((x) => x !== k) : [...sym, k]);
  return (
    <div className="ov" role="dialog" aria-modal="true" aria-labelledby="exH" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ovin">
        <button className="x" onClick={onClose} aria-label={T("close")} autoFocus>×</button>
        <h2 id="exH">{T("exT")}</h2>
        <p className="note">{T("exW")}</p>
        <div className="fgroup"><h3>{T("exSys")}</h3><div className="fchips">
          {(Object.keys(SYSTEMS) as SystemKey[]).map((k) => <button key={k} aria-pressed={sys === k} onClick={() => setSys(sys === k ? null : k)}>{SYSTEMS[k][lang]}</button>)}
        </div></div>
        <div className="fgroup"><h3>{T("exSym")}</h3><div className="fchips">
          {Object.entries(SYMPTOMS).map(([k, s]) => <button key={k} aria-pressed={sym.includes(k)} onClick={() => toggle(k)}>{s.label[lang]}</button>)}
        </div></div>
        <div className="form"><label htmlFor="exq">{T("exQ")}</label><input id="exq" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {rows && (
          <>
            <p style={{ fontWeight: 700, marginTop: 18 }} aria-live="polite">
              {rows.length ? `${rows.length} ${T("res")}` : T("res0")}{" "}
              <button style={{ minHeight: 36, marginLeft: 8 }} onClick={() => { setSys(null); setSym([]); setQ(""); }}>{T("clearF")}</button>
            </p>
            <div className="dgrid">
              {rows.map((r) => (
                <Link key={r.o} className="dcard" href={`/d/${r.o}`} onClick={onClose}>
                  <b>{r.name}</b><span className="code">ORPHA:{r.o}</span>
                  <span className="tiny">{r.sys.slice(0, 4).map((k) => <span key={k}>{SYSTEMS[k][lang]}</span>)}</span>
                  {r.why.length > 0 && <span className="note">{r.why.slice(0, 3).join(" · ")}</span>}
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
