"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Header } from "./Header";
import { useLang } from "./LangProvider";
import { httpsOk, supabase, type Suggestion } from "@/lib/supabase";

export function Admin() {
  const { T } = useLang();
  const sb = supabase();
  const [state, setState] = useState<"loading" | "no" | "ok">("loading");
  const [rows, setRows] = useState<Suggestion[]>([]);
  const load = useCallback(async () => {
    if (!sb) return setState("no");
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return setState("no");
    const { data: a } = await sb.from("admins").select("user_id").eq("user_id", u.user.id).maybeSingle();
    if (!a) return setState("no");
    const { data } = await sb.from("suggestions").select("*").eq("status", "pending").order("created_at");
    setRows((data as Suggestion[]) || []);
    setState("ok");
  }, [sb]);
  useEffect(() => { load(); }, [load]);
  const decide = async (id: string, status: "verified" | "hidden") => {
    if (!sb) return;
    const { data: u } = await sb.auth.getUser();
    await sb.from("suggestions").update({ status, reviewed_by: u.user?.id, reviewed_at: new Date().toISOString() }).eq("id", id);
    load();
  };
  return (
    <>
      <Header />
      <main className="band"><div className="wrap" style={{ maxWidth: 820 }}>
        <h2 style={{ fontSize: 36, marginBottom: 16 }}>{T("modT")}</h2>
        {state === "loading" && <p className="note">{T("loading")}</p>}
        {state === "no" && <p>{sb ? T("notAdmin") : T("noSupa")}</p>}
        {state === "ok" && !rows.length && <p className="note">{T("modE")}</p>}
        {rows.map((s) => (
          <article className="item" key={s.id}>
            <p className="note" style={{ margin: 0 }}>{T(`type_${s.kind}`)} · <Link href={`/d/${s.orpha}`}>ORPHA:{s.orpha}</Link> · {new Date(s.created_at).toLocaleString()}</p>
            <h3>{s.name}</h3>
            {s.description && <p className="plain">{s.description}</p>}
            <div className="acts">
              {httpsOk(s.url) && <a href={s.url!}>{T("web")} ↗</a>}
              {httpsOk(s.source_url) && <a href={s.source_url!}>{T("source")} ↗</a>}
              {s.email && <span className="note">{s.email}</span>}{s.country && <span className="tag">{s.country}</span>}
            </div>
            <div className="acts"><button className="btn" onClick={() => decide(s.id, "verified")}>{T("approve")}</button><button onClick={() => decide(s.id, "hidden")}>{T("hide")}</button></div>
          </article>
        ))}
      </div></main>
    </>
  );
}
