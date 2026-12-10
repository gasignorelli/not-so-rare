"use client";
import { useEffect, useState } from "react";
import { useLang } from "../LangProvider";
import { Sheet } from "./shared";
import { httpsOk, supabase } from "@/lib/supabase";

export function ContributeForm({ orpha, name, onClose, onSent }: { orpha: number; name: string; onClose: () => void; onSent: () => void }) {
  const { T } = useLang();
  const sb = supabase();
  const [user, setUser] = useState<string | null | undefined>(undefined);
  const [email, setEmail] = useState("");
  const [f, setF] = useState({ kind: "org", name: "", country: "", url: "", email: "", description: "", source_url: "", consent: false });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { sb?.auth.getUser().then(({ data }) => setUser(data.user?.id ?? null)); }, [sb]);

  if (!sb) return <Sheet title={T("contrib")} onClose={onClose}><p>{T("noSupa")}</p></Sheet>;
  if (user === null) return (
    <Sheet title={T("login")} onClose={onClose}>
      <p>{T("needLogin")}</p>
      <form className="form" onSubmit={async (e) => {
        e.preventDefault();
        const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.href } });
        setMsg(error ? error.message : T("loginSent"));
      }}>
        <input type="email" required value={email} placeholder={T("loginPh")} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />
        <div className="acts"><button className="btn" type="submit">{T("loginSend")}</button></div>
        <p role="status" style={{ fontWeight: 700 }}>{msg}</p>
      </form>
    </Sheet>
  );
  const set = (k: keyof typeof f, v: string | boolean) => setF({ ...f, [k]: v });
  return (
    <Sheet title={T("contrib")} onClose={onClose}>
      <p className="note">{name} · ORPHA:{orpha}</p>
      <p className="note">{T("verN")}</p>
      <form className="form" onSubmit={async (e) => {
        e.preventDefault();
        const per = f.kind === "per";
        if (!f.name.trim() || (per && (!f.source_url.trim() || !f.consent))) return setMsg(T("errReq"));
        if ((f.url && !httpsOk(f.url)) || (f.source_url && !httpsOk(f.source_url))) return setMsg(T("errUrl"));
        setBusy(true); setMsg(T("sending"));
        const { error } = await sb.from("suggestions").insert({
          kind: f.kind, orpha, name: f.name.trim(), country: f.country.trim() || null, url: f.url.trim() || null,
          email: f.email.trim() || null, description: f.description.trim() || null,
          source_url: per ? f.source_url.trim() : null, consent: per ? f.consent : false,
        });
        setBusy(false);
        if (error) return setMsg(T("errSend"));
        setMsg(per ? T("sentP") : T("sent"));
        onSent();
        setTimeout(onClose, 1800);
      }}>
        <label htmlFor="c-k">{T("fType")}</label>
        <select id="c-k" value={f.kind} onChange={(e) => set("kind", e.target.value)}>
          {(["org", "ctr", "per"] as const).map((k) => <option key={k} value={k}>{T(`type_${k}`)}</option>)}
        </select>
        <label htmlFor="c-n">{T("fName")}</label><input id="c-n" maxLength={200} required value={f.name} onChange={(e) => set("name", e.target.value)} />
        <label htmlFor="c-c">{T("fCountry")}</label><input id="c-c" maxLength={60} value={f.country} onChange={(e) => set("country", e.target.value)} />
        <label htmlFor="c-u">{T("fUrl")}</label><input id="c-u" type="url" inputMode="url" maxLength={200} placeholder="https://" value={f.url} onChange={(e) => set("url", e.target.value)} />
        <label htmlFor="c-e">{T("fEmail")}</label><input id="c-e" type="email" maxLength={120} value={f.email} onChange={(e) => set("email", e.target.value)} />
        <label htmlFor="c-d">{T("fDesc")}</label><textarea id="c-d" maxLength={400} value={f.description} onChange={(e) => set("description", e.target.value)} />
        {f.kind === "per" && (
          <>
            <label htmlFor="c-s">{T("fSrc")}</label><input id="c-s" type="url" inputMode="url" maxLength={200} placeholder="https://" value={f.source_url} onChange={(e) => set("source_url", e.target.value)} />
            <label style={{ display: "flex", gap: 10, fontWeight: 400, alignItems: "flex-start" }}>
              <input type="checkbox" checked={f.consent} onChange={(e) => set("consent", e.target.checked)} style={{ width: 22, height: 22, marginTop: 2, flex: "none" }} />
              <span>{T("fOk")}</span>
            </label>
            <p className="note">{T("perN")}</p>
          </>
        )}
        <div className="acts" style={{ marginTop: 16 }}><button className="btn" type="submit" disabled={busy || user === undefined}>{T("send")}</button></div>
        <p role="status" style={{ fontWeight: 700 }}>{msg}</p>
      </form>
    </Sheet>
  );
}
