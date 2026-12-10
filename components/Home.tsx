"use client";
import Link from "next/link";
import { useState } from "react";
import { Header } from "./Header";
import { NetworkArt } from "./NetworkArt";
import { SearchBox } from "./SearchBox";
import { Explore } from "./Explore";
import { Footer } from "./Footer";
import { useLang } from "./LangProvider";

const SHORT: { o: number; label: Record<"pt" | "es" | "en", string> }[] = [
  { o: 70, label: { pt: "AME", es: "AME", en: "SMA" } }, { o: 204, label: { pt: "DCJ", es: "ECJ", en: "CJD" } },
  { o: 324, label: { pt: "Fabry", es: "Fabry", en: "Fabry" } }, { o: 803, label: { pt: "ELA", es: "ELA", en: "ALS" } },
];

export function Home({ meta }: { meta: { generated: string; fixtures: boolean } }) {
  const { lang, T } = useLang();
  const [ex, setEx] = useState(false);
  return (
    <>
      {meta.fixtures && <div className="banner">{T("sample")}</div>}
      <Header>
        <div className="band"><div className="wrap hero">
          <div>
            <h1>{T("h1")}</h1>
            <p>{T("lead")}</p>
            <SearchBox />
            <p className="qlinks">
              <button className="linkbtn" style={{ paddingLeft: 0 }} onClick={() => setEx(true)}>{T("explore")}</button><br />
              {T("try")}: {SHORT.map((s, i) => <span key={s.o}>{i > 0 && " · "}<Link href={`/d/${s.o}`}>{s.label[lang]}</Link></span>)}
            </p>
          </div>
          <NetworkArt labels={T("hubs").split("|")} />
        </div></div>
      </Header>
      <section className="band"><div className="wrap how">
        {[1, 2, 3, 4].map((i) => (
          <div key={i}><h3>{T(`how${i}` as "how1")}</h3><p>{T(`how${i}p` as "how1p")}</p></div>
        ))}
      </div></section>
      <Footer generated={meta.generated} />
      {ex && <Explore onClose={() => setEx(false)} />}
    </>
  );
}
