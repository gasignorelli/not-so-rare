"use client";
import { useState } from "react";
import { useLang, useStored } from "../LangProvider";
import { explain } from "./shared";
import { SYMPTOMS } from "@/lib/hpo-map";
import type { DiseaseBundle } from "@/lib/data";

export function CareTab({ b, name }: { b: DiseaseBundle; name: string }) {
  const { lang, T } = useLang();
  const [r, setR] = useStored<{ role: "cg" | "fam" | "fri" }>("nsr_role", { role: "cg" });
  const [q, setQ] = useState("");
  const [out, setOut] = useState("");
  const role = r.role;
  const careKeys = [...new Set(b.symptomKeys.map((k) => SYMPTOMS[k]?.care).filter(Boolean) as string[])];
  const tips = careKeys.map((k) => b.care.sym[k]?.[lang]).filter(Boolean);
  const ul = (a: string[]) => <ul className="tips">{a.map((x) => <li key={x}>{x}</li>)}</ul>;
  return (
    <>
      <h2 className="sec">{T("caT")} {name}</h2>
      <p className="note" style={{ marginTop: -4 }}>{T("caI")}</p>
      <div className="fchips" role="group" style={{ marginBottom: 16 }}>
        {(["cg", "fam", "fri"] as const).map((k) => <button key={k} aria-pressed={role === k} onClick={() => setR({ role: k })}>{T(`role_${k}`)}</button>)}
      </div>
      <article className="item"><h3>{T("caRole")} {T(`role_${role}`).toLowerCase()}</h3>{ul(b.care.role[role][lang])}</article>
      {tips.length > 0 && <article className="item"><h3>{T("caDis")}</h3>{ul(tips)}</article>}
      <article className="item"><h3>{T("caSelf")}</h3>{ul(b.care.self[lang])}</article>
      <div className="demo">{T("caEm")}</div>
      <article className="item form">
        <h3>{T("caAI")}</h3>
        <label htmlFor="caq" style={{ fontWeight: 400, color: "var(--mute)", fontSize: 15 }}>{T("caQ")}</label>
        <textarea id="caq" maxLength={600} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="acts"><button className="btn" onClick={async () => { setOut(T("thinking")); const x = await explain({ kind: "care", lang, disease: b.disease.n.en, role: T(`role_${role}`), concern: q }).catch(() => null); setOut(x || T("aiNo")); }}>{T("caBtn")}</button></div>
        {out && <div className="ai">{out}</div>}
      </article>
    </>
  );
}
