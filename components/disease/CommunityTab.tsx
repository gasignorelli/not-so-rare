"use client";
import { useState } from "react";
import { useLang } from "../LangProvider";
import { CopyButton, SaveButton, Sheet, VerifiedBadge, type useSaved } from "./shared";
import { TemplateBox } from "./TrialsTab";
import { httpsOk, type Suggestion } from "@/lib/supabase";
import type { DiseaseBundle } from "@/lib/data";

type Org = { id?: string; name: string; country: string; url: string; email?: string | null };
const AV = ["#2b2870", "#d9483a", "#2563a8", "#6b4fa0"];

export function CommunityTab({ b, name, saved, community, uid, onContribute }: {
  b: DiseaseBundle; name: string; saved: ReturnType<typeof useSaved>; community: Suggestion[]; uid: string | null; onContribute: (() => void) | null;
}) {
  const { lang, T } = useLang();
  const [contact, setContact] = useState<Org | null>(null);
  const orgCard = (o: Org) => (
    <article className="item" key={o.id || o.name}>
      <h3>{o.name}</h3>
      <div className="row"><VerifiedBadge kind="ok" /><span className="tag">{o.country}</span></div>
      <div className="acts">
        <button className="btn" onClick={() => setContact(o)}>{T("contact")}</button>
        <SaveButton saved={saved} item={{ id: `org-${o.id || o.name}`, label: o.name }} />
        <a href={o.url}>{T("web")} ↗</a>
      </div>
    </article>
  );
  const comCard = (s: Suggestion) => (
    <article className="item" key={s.id}>
      <h3>{s.name}</h3>
      <div className="row">
        <VerifiedBadge kind={s.status === "verified" ? "ok" : s.kind === "per" ? "pend" : "no"} />
        {s.country && <span className="tag">{s.country}</span>}
        {uid && s.created_by === uid && <span className="note">{T("mine")}</span>}
      </div>
      {s.description && <p className="plain">{s.description}</p>}
      <div className="acts">
        {httpsOk(s.url) && <a href={s.url!}>{T("web")} ↗</a>}
        {httpsOk(s.source_url) && <a href={s.source_url!}>{T("source")} ↗</a>}
        {s.email && <span className="note">{s.email}</span>}
        {s.kind !== "per" && <SaveButton saved={saved} item={{ id: `s-${s.id}`, label: s.name }} />}
      </div>
    </article>
  );
  const orgs = community.filter((s) => s.kind === "org"), people = community.filter((s) => s.kind === "per");
  return (
    <>
      {onContribute && <div className="contrib"><span className="note">{T("verN")}</span><button onClick={onContribute}>+ {T("contrib")}</button></div>}
      <h2 className="sec">{T("orgs")}</h2>
      {b.orgs.map(orgCard)}{orgs.map(comCard)}
      <h3 className="sec" style={{ fontSize: 18 }}>{T("umb")}</h3>
      {b.umbrella.map(orgCard)}
      <p><a href="https://www.orpha.net/">{T("moreOrgs")} ↗</a></p>
      <h2 className="sec">{T("people")}</h2>
      <p className="note" style={{ marginTop: -4 }}>{T("peopleN")}</p>
      {b.people.map((p, i) => (
        <article className="item person" key={p.name}>
          <div className="av" style={{ background: AV[i % 4] }} aria-hidden="true">{p.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</div>
          <div>
            <h3>{p.name} <span className="note">({p.years})</span></h3>
            <div className="row"><VerifiedBadge kind="ok" /></div>
            <p className="plain">{p.bio[lang]}</p>
            <div className="acts"><a href={p.wiki}>{T("bio")} ↗</a>{p.social.map((s) => <a key={s.url} href={s.url}>{s.name} ↗</a>)}</div>
          </div>
        </article>
      ))}
      {people.map(comCard)}
      {!b.people.length && !people.length && <div className="empty">{T("peopleE")}</div>}
      {contact && (
        <Sheet title={contact.name} onClose={() => setContact(null)}>
          <p>{T("cOrg1")}</p>
          <p><a className="btn" href={contact.url}>{T("openSite")} ↗</a></p>
          {contact.email && <div className="mail"><span className="note">{T("emailL")}:</span><code>{contact.email}</code><CopyButton text={contact.email} /></div>}
          <p style={{ marginTop: 16 }}><b>{T("msg")}</b></p>
          <TemplateBox text={T("tOrg", { d: name, x: contact.name })} />
        </Sheet>
      )}
    </>
  );
}
