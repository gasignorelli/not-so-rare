"use client";
import { useEffect, useRef, useState } from "react";
import { useLang, useStored } from "../LangProvider";

export function Sheet({ title, onClose, children }: { title?: string; onClose: () => void; children: React.ReactNode }) {
  const { T } = useLang();
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="ov" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ovin small">
        <button className="x" ref={ref} onClick={onClose} aria-label={T("close")}>×</button>
        {title && <h3 className="title">{title}</h3>}
        {children}
      </div>
    </div>
  );
}

export function CopyButton({ text, label, primary }: { text: string; label?: string; primary?: boolean }) {
  const { T } = useLang();
  const [done, setDone] = useState(false);
  return (
    <button className={primary ? "btn" : undefined} onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1600); }).catch(() => {})}>
      {done ? T("copied") : label || T("copy")}
    </button>
  );
}

export interface SavedItem { id: string; label: string }
export function useSaved() {
  const [s, set] = useStored<{ items: SavedItem[] }>("nsr_saved", { items: [] });
  const has = (id: string) => s.items.some((x) => x.id === id);
  const toggle = (it: SavedItem) => set({ items: has(it.id) ? s.items.filter((x) => x.id !== it.id) : [...s.items, it] });
  return { items: s.items, has, toggle, clear: () => set({ items: [] }) };
}

export function SaveButton({ item, saved }: { item: SavedItem; saved: ReturnType<typeof useSaved> }) {
  const { T } = useLang();
  const on = saved.has(item.id);
  return <button className="saved" aria-pressed={on} onClick={() => saved.toggle(item)}>{on ? T("saved") : T("save")}</button>;
}

export interface Loc { name: string; lat: number | null; lon: number | null }
export function useLocation() {
  return useStored<Loc>("nsr_loc", { name: "", lat: null, lon: null });
}

export function LocationBar({ loc, setLoc, children }: { loc: Loc; setLoc: (l: Loc) => void; children?: React.ReactNode }) {
  const { T } = useLang();
  const [q, setQ] = useState(loc.name);
  const [opts, setOpts] = useState<{ name: string; lat: number; lon: number }[]>([]);
  useEffect(() => setQ(loc.name), [loc.name]);
  const find = async () => {
    if (q.trim().length < 2) return;
    const j = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`).then((r) => r.json()).catch(() => ({ items: [] }));
    if (j.items?.length === 1) setLoc({ name: j.items[0].name.split(",")[0], lat: j.items[0].lat, lon: j.items[0].lon });
    setOpts(j.items || []);
  };
  const gps = () => navigator.geolocation?.getCurrentPosition((p) => setLoc({ name: `${p.coords.latitude.toFixed(2)}, ${p.coords.longitude.toFixed(2)}`, lat: p.coords.latitude, lon: p.coords.longitude }));
  return (
    <div>
      <div className="locbar">
        <span className="note">{T("loc")}</span>
        <input value={q} placeholder={T("locPh")} aria-label={T("loc")} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && find()} onBlur={() => q !== loc.name && find()} />
        <button onClick={gps}>{T("gps")}</button>
        {children}
      </div>
      {opts.length > 1 && (
        <div className="fchips" style={{ marginBottom: 12 }}>
          {opts.map((o) => <button key={`${o.lat},${o.lon}`} onClick={() => { setLoc({ name: o.name.split(",")[0], lat: o.lat, lon: o.lon }); setOpts([]); }}>{o.name.split(",").slice(0, 3).join(",")}</button>)}
        </div>
      )}
    </div>
  );
}

export function DistTag({ km }: { km?: number }) {
  const { T } = useLang();
  if (km == null) return null;
  const c = km <= 100 ? "near" : km <= 500 ? "mid" : "far";
  return <span className={`dist ${c}`}><i />{km} km · {T(c === "near" ? "dNear" : c === "mid" ? "dMid" : "dFar")}</span>;
}

export function VerifiedBadge({ kind }: { kind: "ok" | "no" | "pend" }) {
  const { T } = useLang();
  return <span className={`vb ${kind}`}>{kind === "ok" ? `✓ ${T("ver")}` : kind === "pend" ? T("pend") : T("unv")}</span>;
}

export async function explain(body: Record<string, unknown>): Promise<string | null> {
  const r = await fetch("/api/explain", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (r.status === 501) return null;
  const j = await r.json().catch(() => ({}));
  return j.text || null;
}
