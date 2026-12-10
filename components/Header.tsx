"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";
import { useLang } from "./LangProvider";
import { supabase } from "@/lib/supabase";
import { LANGS } from "@/lib/types";

export function Header({ children }: { children?: React.ReactNode }) {
  const { lang, setLang, T } = useLang();
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    const sb = supabase();
    if (!sb) return;
    const check = async () => {
      const { data: u } = await sb.auth.getUser();
      if (!u.user) return setAdmin(false);
      const { data } = await sb.from("admins").select("user_id").eq("user_id", u.user.id).maybeSingle();
      setAdmin(!!data);
    };
    check();
    const { data: sub } = sb.auth.onAuthStateChange(() => { check(); });
    return () => sub.subscription.unsubscribe();
  }, []);
  return (
    <header className="top">
      <div className="topbar">
        <Link className="brand" href="/"><Logo />Not So Rare</Link>
        <div className="tools">
          {admin && <Link className="pill mod" href="/admin">{T("mod")}</Link>}
          <div role="group" aria-label="Language" style={{ display: "flex", gap: 4 }}>
            {LANGS.map((l) => <button key={l} aria-pressed={l === lang} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}
          </div>
        </div>
      </div>
      {children}
    </header>
  );
}
