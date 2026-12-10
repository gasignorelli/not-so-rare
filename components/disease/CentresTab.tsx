"use client";
import { useEffect, useMemo, useState } from "react";
import { useLang } from "../LangProvider";
import { DistTag, LocationBar, SaveButton, Sheet, VerifiedBadge, type Loc, type useSaved } from "./shared";
import { TemplateBox } from "./TrialsTab";
import { haversineKm } from "@/lib/trials";
import { httpsOk, type Suggestion } from "@/lib/supabase";
import type { ErnCentre } from "@/lib/data";
import type { Lang } from "@/lib/types";

interface Hosp { name: string; lat: number; lon: number; website: string; phone: string }

const ISO: Record<string, string> = {
  Austria: "AT", Belgium: "BE", Bulgaria: "BG", Croatia: "HR", Cyprus: "CY", Czechia: "CZ", Denmark: "DK", Estonia: "EE", Finland: "FI", France: "FR",
  Germany: "DE", Greece: "GR", Hungary: "HU", Ireland: "IE", Italy: "IT", Latvia: "LV", Lithuania: "LT", Luxembourg: "LU", Malta: "MT", Netherlands: "NL",
  Norway: "NO", Poland: "PL", Portugal: "PT", Romania: "RO", Slovakia: "SK", Slovenia: "SI", Spain: "ES", Sweden: "SE",
};
const HOME: Record<Lang, string> = { pt: "Portugal", es: "Spain", en: "" };
function countryName(c: string, lang: Lang) {
  try { return new Intl.DisplayNames([lang], { type: "region" }).of(ISO[c] || "") || c; } catch { return c; }
}

function NetworkCard({ n, kind, centres, here, onRefer, saved }: {
  n: string; kind: "ok" | "sug"; centres: ErnCentre[]; here: { lat: number; lon: number } | null;
  onRefer: (network: string, hospital?: string) => void; saved: ReturnType<typeof useSaved>;
}) {
  const { lang, T } = useLang();
  const countries = useMemo(() => [...new Set(centres.map((c) => c.country))].sort((a, b) => countryName(a, lang).localeCompare(countryName(b, lang))), [centres, lang]);
  const [country, setCountry] = useState<string>("");
  useEffect(() => { setCountry(here ? "" : countries.includes(HOME[lang]) ? HOME[lang] : ""); }, [lang, countries, here]);
  const [all, setAll] = useState(false);
  const rows = centres
    .filter((c) => !country || c.country === country)
    .map((c) => ({ ...c, km: here && c.lat != null && c.lon != null ? haversineKm(here, { lat: c.lat, lon: c.lon }) : undefined }))
    .sort((a, b) => (a.km ?? 1e9) - (b.km ?? 1e9) || a.country.localeCompare(b.country) || a.name.localeCompare(b.name));
  const shown = all ? rows : rows.slice(0, 6);
  return (
    <article className="item">
      <h3>{n}</h3>
      <div className="row">{kind === "ok" ? <VerifiedBadge kind="ok" /> : <span className="vb no">{T("sug")}</span>}</div>
      {centres.length > 0 && (
        <>
          <div className="locbar" style={{ margin: "10px 0 4px" }}>
            <span className="note">{T("hosp")} ({centres.length})</span>
            <select value={country} onChange={(e) => { setCountry(e.target.value); setAll(false); }} aria-label={T("allC")}>
              <option value="">{T("allC")}</option>
              {countries.map((c) => <option key={c} value={c}>{countryName(c, lang)}</option>)}
            </select>
          </div>
          <ul className="hosp">
            {shown.map((c) => (
              <li key={`${c.name}|${c.country}`}>
                <div>
                  <b>{c.name}</b>
                  <div className="row" style={{ margin: "4px 0 0" }}>
                    <span className="tag">{countryName(c.country, lang)}</span>
                    {c.ap && <span className="tag">{T("apL")}</span>}
                    <DistTag km={c.km} />
                  </div>
                </div>
                <div className="acts" style={{ marginTop: 6 }}>
                  <button onClick={() => onRefer(n, c.name)}>{T("cCentre")}</button>
                  <SaveButton saved={saved} item={{ id: `ernh-${n}-${c.name}`, label: `${c.name} (${n})` }} />
                  <a href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(`${c.name}, ${c.country}`)}`}>{T("mapL")} ↗</a>
                </div>
              </li>
            ))}
          </ul>
          {!all && rows.length > 6 && <button onClick={() => setAll(true)}>{T("seeAll", [rows.length])}</button>}
        </>
      )}
      {!centres.length && (
        <div className="acts"><button className="btn" onClick={() => onRefer(n)}>{T("cCentre")}</button></div>
      )}
    </article>
  );
}

export function CentresTab({ name, networks, suggested, centres, directory, loc, setLoc, saved, community, onContribute }: {
  name: string; networks: string[]; suggested: string[]; centres: ErnCentre[]; directory: string; loc: Loc; setLoc: (l: Loc) => void;
  saved: ReturnType<typeof useSaved>; community: Suggestion[]; onContribute: (() => void) | null;
}) {
  const { T } = useLang();
  const [ref, setRef] = useState<{ n: string; h?: string } | null>(null);
  const [hosp, setHosp] = useState<{ loading: boolean; items: Hosp[] }>({ loading: false, items: [] });
  useEffect(() => {
    if (loc.lat == null || loc.lon == null) return;
    setHosp({ loading: true, items: [] });
    fetch(`/api/hospitals?lat=${loc.lat}&lon=${loc.lon}&radius=20000`).then((r) => r.json())
      .then((j) => setHosp({ loading: false, items: j.items || [] })).catch(() => setHosp({ loading: false, items: [] }));
  }, [loc.lat, loc.lon]);
  const here = loc.lat != null && loc.lon != null ? { lat: loc.lat, lon: loc.lon } : null;
  const card = (n: string, kind: "ok" | "sug") => (
    <NetworkCard key={n} n={n} kind={kind} centres={centres.filter((c) => c.network === n)} here={here} saved={saved} onRefer={(nn, h) => setRef({ n: nn, h })} />
  );
  return (
    <>
      {onContribute && <div className="contrib"><span className="note">{T("verN")}</span><button onClick={onContribute}>+ {T("contrib")}</button></div>}
      <h2 className="sec">{T("ernT")}</h2>
      <p className="note" style={{ marginTop: -4 }}>{T("ernN")} {T("ernSrc")} <a href={directory}>{T("ernDir")} ↗</a></p>
      <LocationBar loc={loc} setLoc={setLoc} />
      {networks.map((n) => card(n, "ok"))}
      {!networks.length && suggested.length > 0 && (
        <>
          <h3 className="sec" style={{ fontSize: 18 }}>{T("ernSug")}</h3>
          <p className="note" style={{ marginTop: -4 }}>{T("ernSugN")}</p>
          {suggested.map((n) => card(n, "sug"))}
        </>
      )}
      {!networks.length && !suggested.length && <div className="empty">{T("ernE")} <a href={directory}>ERN ↗</a></div>}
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
          <TemplateBox text={ref.h ? T("tHosp", { d: name, h: ref.h, x: ref.n }) : T("tCentre", { d: name, x: ref.n })} />
        </Sheet>
      )}
    </>
  );
}
