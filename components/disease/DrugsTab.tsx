"use client";
import { useLang } from "../LangProvider";
import type { DiseaseBundle } from "@/lib/data";

export function DrugsTab({ medicines }: { medicines: DiseaseBundle["medicines"] }) {
  const { T } = useLang();
  const { med, des } = medicines;
  if (!med.length && !des.length) return <div className="empty">{T("dNone")}</div>;
  return (
    <>
      <div className="demo">{T("dMatch")}</div>
      {med.length > 0 && <h2 className="sec">{T("dAuth")}</h2>}
      {med.map((m, i) => (
        <article className="item" key={`m${i}`}>
          <h3>{m.name} {m.inn && <span className="note">({m.inn})</span>}</h3>
          <div className="row">
            {m.status && <span className="tag">{m.status}</span>}
            {m.orphan && <span className="tag">{T("orphan")}</span>}
            {m.conditional && <span className="tag" style={{ background: "var(--acc)", color: "#fff" }}>{T("cond")}</span>}
            {m.match === "partial" && <span className="vb no" title={T("dMatch")}>≈</span>}
          </div>
          <p className="plain">{T(m.conditional ? "sc" : "sa")}</p>
          <div className="acts">{m.url && <a href={m.url}>EMA ↗</a>}{m.decision && <span className="note">{T("decision")}: {m.decision}</span>}</div>
        </article>
      ))}
      {des.length > 0 && <h2 className="sec">{T("dDes")}</h2>}
      {des.slice(0, 30).map((d, i) => (
        <article className="item" key={`d${i}`}>
          <h3>{d.medicine || d.substance || d.euNumber}</h3>
          <div className="row">
            {d.status && <span className="tag">{d.status}</span>}{d.date && <span className="tag">{d.date}</span>}{d.euNumber && <span className="code">{d.euNumber}</span>}
            {d.match === "partial" && <span className="vb no" title={T("dMatch")}>≈</span>}
          </div>
          <p className="plain">{d.intendedUse}</p>
          <p className="plain">{T("sd")}</p>
          <div className="acts">{d.url && <a href={d.url}>EMA ↗</a>}</div>
        </article>
      ))}
    </>
  );
}
