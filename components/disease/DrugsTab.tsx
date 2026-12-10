"use client";
import { useLang } from "../LangProvider";
import type { DiseaseBundle } from "@/lib/data";
import type { Designation, Medicine } from "@/lib/types";
import type { TKey } from "@/lib/i18n";

export function DrugsTab({ medicines }: { medicines: DiseaseBundle["medicines"] }) {
  const { T } = useLang();
  const { med, des } = medicines;
  if (!med.length && !des.length) return <div className="empty">{T("dNone")}</div>;
  const status = (x?: string) => {
    if (!x) return null;
    const k = `s_${x.toLowerCase().split(/[\s(]/)[0]}` as TKey;
    const v = T(k);
    return <span className="tag">{v === k ? x : v}</span>;
  };
  const own = (m: { match: string }) => m.match !== "related";
  const groups = (list: (Medicine | Designation)[]) => [...new Set(list.filter((x) => !own(x)).map((x) => x.via || ""))];

  const medCard = (m: Medicine, i: number) => (
    <article className="item" key={`m${i}${m.name}`}>
      <h3>{m.name} {m.inn && <span className="note">({m.inn})</span>}</h3>
      <div className="row">
        {status(m.status)}
        {m.orphan && <span className="tag">{T("orphan")}</span>}
        {m.conditional && <span className="tag" style={{ background: "var(--acc)", color: "#fff" }}>{T("cond")}</span>}
        {m.match === "partial" && <span className="vb no" title={T("dMatch")}>≈</span>}
      </div>
      <p className="plain">{T(m.conditional ? "sc" : "sa")}</p>
      <div className="acts">{m.url && <a href={m.url}>EMA ↗</a>}{m.decision && <span className="note">{T("decision")}: {m.decision}</span>}</div>
    </article>
  );
  const desCard = (d: Designation, i: number) => (
    <article className="item" key={`d${i}${d.euNumber}`}>
      <h3>{d.medicine || d.substance || d.euNumber}</h3>
      <div className="row">
        {status(d.status)}{d.date && <span className="tag">{d.date}</span>}{d.euNumber && <span className="code">{d.euNumber}</span>}
        {d.match === "partial" && <span className="vb no" title={T("dMatch")}>≈</span>}
      </div>
      <p className="plain">{d.intendedUse}</p>
      <p className="plain">{T("sd")}</p>
      <div className="acts">{d.url && <a href={d.url}>EMA ↗</a>}</div>
    </article>
  );
  const ownMed = med.filter(own), ownDes = des.filter(own);
  const rel = [...new Set([...groups(med), ...groups(des)])];
  return (
    <>
      <div className="demo">{T("dMatch")}</div>
      {ownMed.length > 0 && <h2 className="sec">{T("dAuth")}</h2>}
      {ownMed.map(medCard)}
      {ownDes.length > 0 && <h2 className="sec">{T("dDes")}</h2>}
      {ownDes.slice(0, 30).map(desCard)}
      {rel.map((via) => (
        <section key={via}>
          <h2 className="sec">{T("dRel", [via])}</h2>
          <p className="note" style={{ marginTop: -4 }}>{T("dRelN")}</p>
          {med.filter((m) => m.via === via).map(medCard)}
          {des.filter((d) => d.via === via).slice(0, 15).map(desCard)}
        </section>
      ))}
    </>
  );
}
