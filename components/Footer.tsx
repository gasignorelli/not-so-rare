"use client";
import { useLang } from "./LangProvider";

export function Footer({ generated }: { generated?: string }) {
  const { lang, T } = useLang();
  return (
    <footer className="band"><div className="wrap">
      <p>{T("foot1")}</p>
      <p>{T("foot2")}{generated && <> {T("updated")} {new Date(generated).toLocaleDateString(lang)}.</>}</p>
      <p>{process.env.NEXT_PUBLIC_REPO_URL ? <a href={process.env.NEXT_PUBLIC_REPO_URL}>GitHub</a> : "GitHub"} · MIT · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></p>
    </div></footer>
  );
}
