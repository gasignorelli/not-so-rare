"use client";
import { useEffect, useState } from "react";
import { useLang } from "../LangProvider";
import { DistTag, LocationBar, SaveButton, Sheet, VerifiedBadge, type Loc, type useSaved } from "./shared";
import { TemplateBox } from "./TrialsTab";
import { haversineKm } from "@/lib/trials";
import { httpsOk, type Suggestion } from "@/lib/supabase";

interface Hosp { name: string; lat: number; lon: number; website: string; phone: string }

export function CentresTab({ name, networks, suggested, directory, loc, setLoc, saved, community, onContribute }: {
  name: string; networks: string[]; suggested: string[]; directory: string; loc: Loc; setLoc: (l: Loc) => void; saved: ReturnType<typeof useSaved>;
  community: Suggestion[]; onContribute: (() => void) | null;
}) {
  const { T } = useLang();
  const [ref, setRef] = useState<string | null>(null);
  const [hosp, setHosp] = useState<{ loading: boolean; items: Hosp[] }>({ loading: false, items: [] });
  useEffect(() => {
    if (loc.lat == null || loc.lon == null) return;
    setHosp({ loading: true, items: [] });
    fetch(`/api/hospitals?lat=${loc.lat}&lon=${loc.lon}&radius=20000`).then((r) => r.json())
      .then((j) => setHosp({ loading: false, items: j.items || [] })).catch(() => setHosp({ loading: false, items: [] }));
  }, [loc.lat, loc.lon]);
  const here = loc.lat != null && loc.lon != null ? { lat: loc.lat, lon: loc.lon } : null;
  return (
    <>
      {onContribute && <div className="contrib"><span className="note">{T("verN")}</span><button onClick={onContribute}>+ {T("contrib")}</button></div>}
      <h2 className="sec">{T("ernT")}</h2>
      <p className="note" style={{ marginTop: -4 }}>{T("ernN")}</p>
      {networks.length ? networks.map((n) => (
        <article className="item" key={n}>
          <h3>{n}</h3>
          <div className="row"><VerifiedBadge kind="ok" /></div>
          <div className="acts">
            <button className="btn" onClick={() => setRef(n)}>{T("cCentre")}</button>
            <SaveButton saved={saved} item={{ id: `ern-${n}`, label: `${n} (ERN)` }} />
            <a href={directory}>{T("ernDir")} ↗</a>
          </div>
        </article>
      )) : suggested.length ? (
        <>
          <h3 className="sec" style={{ fontSize: 18 }}>{T("ernSug")}</h3>
          <p className="note" style={{ marginTop: -4 }}>{T("ernSugN")}</p>
          {suggested.map((n) => (
            <article className="item" key={n}>
              <h3>{n}</h3>
              <div className="row"><span className="vb no">{T("sug")}</span></div>
              <div className="acts">
                <button className="btn" onClick={() => setRef(n)}>{T("cCentre")}</button>
                <SaveButton saved={saved} item={{ id: `ern-${n}`, label: `${n} (ERN, ${T("sug").toLowerCase()})` }} />
                <a href={directory}>{T("ernDir")} ↗</a>
              </div>
            </article>
          ))}
        </>
      ) : <div className="empty">{T("ernE")} <a href={directory}>ERN ↗</a></div>}
      {community.map((c) => (
        <article className="item" key={c.id}>
          <h3>{c.name}</h3>
          <div className="row"><VerifiedBadge kind={c.status === "verified" ? "ok" : "no"} />{c.country && <span className="tag">{c.country}</span>}</div>
          {c.description && <p className="plain">{c.description}</p>}
          <div className="acts">{httpsOk(c.url) && <a href={c.url!}>{T("web")} ↗</a>}{c.email && <span className="note">{c.email}</span>}<SaveButton saved={saved} item={{ id: `s-${c.id}`, label: c.name }} /></div>
        </article>
      ))}
      <h2 className="sec">{T("hospT")}</h2>
      <p className="note" style={{ marginTop: -4 }}>{T("hospN")} <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></p>
      <LocationBar loc={loc} setLoc={setLoc} />
      {!here && <div className="empty">{T("hospE")}</div>}
      {hosp.loading && <p className="note">{T("loading")}</p>}
      {here && hosp.items.map((h) => ({ ...h, km: haversineKm(here, h) })).sort((a, b) => a.km - b.km).slice(0, 12).map((h, i) => (
        <article className="item" key={`${h.name}${i}`}>
          <h3>{h.name}</h3>
          <div className="row"><DistTag km={h.km} /></div>
          <div className="acts">{httpsOk(h.website) && <a href={h.website}>{T("web")} ↗</a>}{h.phone && <span className="note">{h.phone}</span>}</div>
        </article>
      ))}
      {ref && (
        <Sheet title={T("cCentre")} onClose={() => setRef(null)}>
          <div className="step"><b>1</b><span>{T("ernN")}</span></div>
          <p><a className="btn" href={directory}>{T("ernDir")} ↗</a></p>
          <p style={{ marginTop: 16 }}><b>{T("msg")}</b></p>
          <TemplateBox text={T("tCentre", { d: name, x: ref })} />
        </Sheet>
      )}
    </>
  );
}
