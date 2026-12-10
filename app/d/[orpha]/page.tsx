import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DiseaseView } from "@/components/disease/DiseaseView";
import { diseaseBundle, getDisease } from "@/lib/data";

type Props = { params: Promise<{ orpha: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = getDisease(Number((await params).orpha));
  if (!d) return { title: "Not found" };
  const names = [d.n.en, d.n.es, d.n.pt].filter(Boolean);
  return {
    title: d.n.en,
    description: `${[...new Set(names)].join(" · ")} (ORPHA:${d.o}) — clinical trials, medicines, reference centres, associations and caregiver tips. Ensayos clínicos y comunidad · Ensaios clínicos e comunidade.`,
  };
}

export default async function Page({ params }: Props) {
  const o = Number((await params).orpha);
  const b = Number.isInteger(o) ? diseaseBundle(o) : null;
  if (!b) notFound();
  return <DiseaseView b={b} />;
}
