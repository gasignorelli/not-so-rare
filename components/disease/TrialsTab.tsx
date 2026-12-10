"use client";
import { useEffect, useMemo, useState } from "react";
import { useLang, useStored } from "../LangProvider";
import { CopyButton, DistTag, LocationBar, SaveButton, Sheet, explain, type Loc, type useSaved } from "./shared";
import { EMPTY_PROFILE, matchTrial, type Profile, type Trial } from "@/lib/trials";
import type { Disease } from "@/lib/types";

const ICON = { y: "✓", n: "✗", u: "?", w: "!" } as const;
const COLOR = { y: "#1f9d55", n: "#d64534", u: "var(--mute)", w: "#dd8a00" } as const;

export function TrialsTab({ disease, name, loc, setLoc, saved }: { disease: Disease; name: string; loc: Loc; setLoc: (l: Loc) => void; saved: ReturnType<typeof useSaved> }) {
  const { lang, T } = useLang();
  const [radius, setRadius] = useState("");
  const [state, setState] = useState<{ loading: boolean; error?: string; trials: Trial[]; source?: string }>({ loading: true, trials: [] });
  const [prof, setProf] = useStored<Profile>("nsr_profile", EMPTY_PROFILE);
  const [form, setForm] = useState(false);
  const [contact, setContact] = useState<Trial | null>(null);
  const [ai, setAi] = useState<Record<string, string>>({});
  const hasP = Object.values(prof).some((v) => v !== "");

  useEffect(() => {
    const p = new URLSearchParams({ cond: disease.n.en });
    if (loc.lat != null && loc.lon != null) { p.set("lat", String(loc.lat)); p.set("lon", String(loc.lon)); if (radius) p.set("radius", radius); }
    setState((s) => ({ ...s, loading: true }));
    fetch(`/api/trials?${p}`).then((r) => r.json()).then((j) => setState({ loading: false, trials: j.trials || [], error: j.error, source: j.source }))
      .catch(() => setState({ loading: false, trials: [], error: "network" }));
  }, [disease.n.en, loc.lat, loc.lon, radius]);

  const rows = useMemo(() => {
    const r = state.trials.map((t) => ({ t, m: matchTrial(t, prof) }));
    return hasP ? r.sort((a, b) => b.m.score - a.m.score || (a.t.nearestKm ?? 1e9) - (b.t.nearestKm ?? 1e9)) : r;
  }, [state.trials, prof, hasP]);

  const phase = (t: Trial) => (t.phases.length ? t.phases : ["NA"]).map((p) => T(`ph_${p}` as "ph_NA")).join(" / ");
  const checkText = (key: string, arg?: string | number) =>
    T(`c_${key}` as "c_age", arg != null ? [key === "sex" ? T(`oSex_${arg}` as "oSex_MALE") : arg] : undefined);

  return (
    <>
      <div className="mm">
        <div><h3>{T("mmT")}</h3><p>{hasP ? T("mmNote") : T("mmP")}</p></div>
        <div className="acts" style={{ margin: 0 }}>
          <button className="btn" onClick={() => setForm(true)}>{hasP ? T("mmEdit") : T("mmGo")}</button>
          {hasP && <button onClick={() => setProf(EMPTY_PROFILE)}>{T("mmDel")}</button>}
        </div>
      </div>
      <LocationBar loc={loc} setLoc={setLoc}>
        <label className="note">{T("radius")}{" "}
          <select value={radius} onChange={(e) => setRadius(e.target.value)} disabled={loc.lat == null}>
            <option value="">{T("anyR")}</option><option value="100">100 km</option><option value="500">500 km</option><option value="1500">1 500 km</option>
          </select>
        </label>
      </LocationBar>
      <div className="demo">{T("trialsN")} {state.source && <a href={`https://clinicaltrials.gov/search?cond=${encodeURIComponent(disease.n.en)}&aggFilters=status:rec`}>ClinicalTrials.gov ↗</a>} · <a href="https://euclinicaltrials.eu/search-for-clinical-trials/">CTIS (EU) ↗</a></div>
      {state.loading && <p className="note">{T("loading")}</p>}
      {!state.loading && state.error && <div className="empty">{T("apiErr")}</div>}
      {!state.loading && !state.error && !rows.length && <div className="empty">{T("trialsE")}</div>}
      {rows.map(({ t, m }) => (
        <article className="item" key={t.id}>
          <h3>{t.title}</h3>
          <div className="row">
            {hasP && <span className={`match ${m.level}`}><i />{T(`lv_${m.level}` as "lv_good")} · {m.score}%</span>}
            <DistTag km={t.nearestKm} />
            <span className="tag">{T(`st_${t.status}` as "st_RECRUITING")}</span>
            {(t.minAge != null || t.maxAge != null) && <span className="tag">{T("age")}: {t.minAge != null ? Math.round(t.minAge) : 0}–{t.maxAge != null ? Math.round(t.maxAge) : "+"} {T("yrs")}</span>}
          </div>
          <p className="plain">{phase(t)}</p>
          {t.sites.length > 0 && <p className="plain">{t.sites.slice(0, 4).map((s) => `${s.city || ""}${s.country ? `, ${s.country}` : ""}${s.km != null ? ` (${s.km} km)` : ""}`).join(" · ")}{t.sites.length > 4 ? " …" : ""} · <span className="code">{t.id}</span></p>}
          {hasP && (
            <details className="why"><summary>{T("why")}</summary><ul className="chk">
              {m.checks.map((c, i) => <li key={i}><b style={{ color: COLOR[c.st] }}>{ICON[c.st]}</b><span>{checkText(c.key, c.arg)}{c.st === "u" && <span className="note"> ({T("unk")})</span>}</span></li>)}
            </ul></details>
          )}
          <div className="acts">
            <button className="btn" onClick={() => setContact(t)}>{T("contact")}</button>
            <SaveButton saved={saved} item={{ id: t.id, label: `${t.title} (${t.id})` }} />
            <button onClick={async () => { setAi({ ...ai, [t.id]: T("thinking") }); const x = await explain({ kind: "criteria", lang, disease: disease.n.en, text: t.criteria }).catch(() => null); setAi((a) => ({ ...a, [t.id]: x || T("aiNo") })); }}>{T("plain")}</button>
            <a href={`https://clinicaltrials.gov/study/${t.id}`}>{T("src")} ↗</a>
          </div>
          {ai[t.id] && <div className="ai">{ai[t.id]}</div>}
        </article>
      ))}
      {form && <ProfileForm prof={prof} onSave={(p) => { setProf(p); setForm(false); }} onClose={() => setForm(false)} />}
      {contact && (
        <Sheet title={T("cTrial")} onClose={() => setContact(null)}>
          <div className="step"><b>1</b><span>{T("cTrial1")}</span></div>
          {contact.contacts.map((c, i) => (
            <div className="mail" key={i}><span className="note">{T("central")}:</span><code>{[c.name, c.email, c.phone].filter(Boolean).join(" · ")}</code>{c.email && <CopyButton text={c.email} />}</div>
          ))}
          <p><a className="btn" href={`https://clinicaltrials.gov/study/${contact.id}#contacts-and-locations`}>{T("openReg")} ↗</a></p>
          <div className="step"><b>2</b><span>{T("cTrial2")}</span></div>
          <p style={{ marginTop: 16 }}><b>{T("msg")}</b></p>
          <TemplateBox text={T("tTrial", { x: contact.title, id: contact.id, d: name })} />
        </Sheet>
      )}
    </>
  );
}

export function TemplateBox({ text }: { text: string }) {
  const [v, setV] = useState(text);
  useEffect(() => setV(text), [text]);
  return (<><textarea className="tpl" value={v} onChange={(e) => setV(e.target.value)} /><div className="acts"><CopyButton text={v} primary /></div></>);
}

function ProfileForm({ prof, onSave, onClose }: { prof: Profile; onSave: (p: Profile) => void; onClose: () => void }) {
  const { T } = useLang();
  const [p, setP] = useState<Profile>(prof);
  const sel = (k: keyof Profile, label: string, opts: [string, string][], empty = T("dk")) => (
    <><label htmlFor={`f-${k}`}>{label}</label>
      <select id={`f-${k}`} value={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.value })}>
        <option value="">{empty}</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select></>
  );
  const yn: [string, string][] = [["yes", T("yes")], ["no", T("no")]];
  return (
    <Sheet title={T("mmT")} onClose={onClose}>
      <p className="note">{T("mmP")}</p>
      <form className="form" onSubmit={(e) => { e.preventDefault(); onSave({ ...p, age: p.age === "" ? "" : String(Math.max(0, Math.min(110, Math.round(Number(p.age)) || 0))) }); }}>
        <label htmlFor="f-age">{T("fAge")}</label><input id="f-age" type="number" inputMode="numeric" min={0} max={110} value={p.age} onChange={(e) => setP({ ...p, age: e.target.value })} />
        {sel("sex", T("fSex"), [["FEMALE", T("oSex_FEMALE")], ["MALE", T("oSex_MALE")]])}
        {sel("dx", T("fDx"), [["gen", T("oDx_gen")], ["cli", T("oDx_cli")], ["no", T("oDx_no")]])}
        {sel("tr", T("fTr"), [["none", T("oTr_none")], ["stable", T("oTr_stable")], ["recent", T("oTr_recent")]])}
        {sel("gt", T("fGt"), yn)}{sel("walk", T("fWalk"), yn)}
        {sel("preg", T("fPreg"), [["yes", T("yes")], ["no", T("no")], ["na", T("na")]])}
        {sel("prev", T("fPrev"), yn)}
        {sel("max", T("fMax"), [["100", "100 km"], ["500", "500 km"], ["1500", "1 500 km"]], T("anyR"))}
        <div className="acts" style={{ marginTop: 18 }}><button className="btn" type="submit">{T("mmSave")}</button></div>
        <p className="note">{T("mmNote")}</p>
      </form>
    </Sheet>
  );
}
