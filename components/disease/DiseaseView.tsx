"use client";
import { useCallback, useEffect, useState } from "react";
import { Header } from "../Header";
import { Footer } from "../Footer";
import { NetworkArt } from "../NetworkArt";
import { useLang } from "../LangProvider";
import { CopyButton, Sheet, useLocation, useSaved } from "./shared";
import { CommunityTab } from "./CommunityTab";
import { CareTab } from "./CareTab";
import { TrialsTab } from "./TrialsTab";
import { DrugsTab } from "./DrugsTab";
import { CentresTab } from "./CentresTab";
import { ContributeForm } from "./ContributeForm";
import { supabase, type Suggestion } from "@/lib/supabase";
import type { DiseaseBundle } from "@/lib/data";

const ICON: Record<string, string> = {
  m: '<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.5"/><path d="M2.5 20c.5-3.5 2.8-5.5 5.5-5.5s5 2 5.5 5.5M13.5 15.2c1-.8 2-1.2 3-1.2 2.5 0 4.3 1.8 4.8 5"/>',
  a: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  t: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/>',
  d: '<rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-35 12 12.5)"/><path d="M9.5 8.5l5 7"/>',
  c: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
};
type Tab = "m" | "a" | "t" | "d" | "c";
const HUB: Record<Tab, number> = { m: 1, a: 0, t: 2, d: 2, c: 3 };

export function DiseaseView({ b }: { b: DiseaseBundle }) {
  const { lang, T } = useLang();
  const d = b.disease;
  const name = d.n[lang] || d.n.en;
  const [tab, setTab] = useState<Tab>("m");
  const [loc, setLoc] = useLocation();
  const saved = useSaved();
  const [showSaved, setShowSaved] = useState(false);
  const [contrib, setContrib] = useState(false);
  const [community, setCommunity] = useState<Suggestion[]>([]);
  const [uid, setUid] = useState<string | null>(null);
  const sb = supabase();

  const loadCommunity = useCallback(async () => {
    if (!sb) return;
    const { data } = await sb.from("suggestions").select("*").eq("orpha", d.o).neq("status", "hidden").order("created_at");
    setCommunity((data as Suggestion[]) || []);
  }, [sb, d.o]);
  useEffect(() => {
    loadCommunity();
    sb?.auth.getUser().then(({ data }) => setUid(data.user?.id ?? null));
  }, [loadCommunity, sb]);
  useEffect(() => { document.body.classList.add("dview"); return () => document.body.classList.remove("dview"); }, []);

  const syn = [...new Set([...(d.s?.[lang] || []), ...(lang !== "en" ? d.s?.en || [] : [])])].slice(0, 6);
  const tabs: [Tab, string, boolean][] = [["m", T("comm"), false], ["a", T("care"), false], ["t", T("trials"), false], ["d", T("drugs"), true], ["c", T("centres"), false]];
  const summary = `${T("mail")}\n\n${name} (ORPHA:${d.o})\n${T("forDoc")}\n${saved.items.map((s) => `• ${s.label}`).join("\n")}\n\n${T("foot1")}`;
  const savedBox = (
    <>
      <h3>{T("savedT")}</h3>
      {saved.items.length ? (
        <>
          <ul>{saved.items.map((s) => <li key={s.id}>{s.label}</li>)}</ul>
          <textarea className="tpl" readOnly value={summary} style={{ minHeight: 140, fontSize: 14 }} />
          <div className="acts"><CopyButton text={summary} label={T("copySum")} primary /><button onClick={saved.clear}>{T("clear")}</button></div>
        </>
      ) : <p className="note">{T("savedE")}</p>}
    </>
  );
  const openContrib = sb ? () => setContrib(true) : null;

  return (
    <>
      {b.meta.fixtures && <div className="banner">{T("sample")}</div>}
      <Header />
      <main className="band"><div className="wrap">
        <div className="dz">
          <div>
            <h2>{name}</h2>
            <div className="meta">
              <span><b>ORPHA:{d.o}</b> · <a href={`https://www.orpha.net/en/disease/detail/${d.o}`}>Orphanet ↗</a></span>
              {syn.length > 0 && <span>{T("syn")}: <b>{syn.join(", ")}</b></span>}
              {d.icd10?.length ? <span>{T("icd")}: <b>{d.icd10.join(", ")}</b></span> : null}
              {d.genes?.length ? <span>{T("genes")}: <b>{d.genes.slice(0, 6).join(", ")}</b></span> : null}
              {b.networks.length > 0 && <span>{T("net")}: <b>{b.networks.join(", ")}</b></span>}
            </div>
          </div>
          <div className="mini" aria-hidden="true">
            <NetworkArt labels={["", "", "", ""]} active={HUB[tab]} />
          </div>
        </div>
        <nav className="tabs" role="tablist">
          {tabs.map(([k, label, short]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); if (window.innerWidth <= 760) window.scrollTo({ top: 0, behavior: "smooth" }); }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICON[k] }} />
              <span className={`tl${short ? " hasShort" : ""}`}>{label}</span>{short && <span className="ts">{T("drugsS")}</span>}
            </button>
          ))}
        </nav>
        <div className="grid">
          <section aria-live="polite">
            {tab === "m" && <CommunityTab b={b} name={name} saved={saved} community={community} uid={uid} onContribute={openContrib} />}
            {tab === "a" && <CareTab b={b} name={name} />}
            {tab === "t" && <TrialsTab disease={d} name={name} loc={loc} setLoc={setLoc} saved={saved} />}
            {tab === "d" && <DrugsTab medicines={b.medicines} />}
            {tab === "c" && <CentresTab name={name} networks={b.networks} suggested={b.suggestedNetworks} centres={b.centres} directory={b.ernDirectory} loc={loc} setLoc={setLoc} saved={saved} community={community.filter((s) => s.kind === "ctr")} onContribute={openContrib} />}
          </section>
          <aside className="side"><div className="box">{savedBox}</div></aside>
        </div>
      </div></main>
      <Footer generated={b.meta.generated} />
      <button className="fab" onClick={() => setShowSaved(true)}>{T("savedT")} ({saved.items.length})</button>
      {showSaved && <Sheet onClose={() => setShowSaved(false)}>{savedBox}</Sheet>}
      {contrib && <ContributeForm orpha={d.o} name={name} onClose={() => setContrib(false)} onSent={loadCommunity} />}
    </>
  );
}
