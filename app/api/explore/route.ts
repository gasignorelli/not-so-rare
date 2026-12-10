import { NextRequest, NextResponse } from "next/server";
import { exploreDiseases, namesFor } from "@/lib/data";
import { SYSTEM_HPO } from "@/lib/hpo-map";
import { LANGS, type Lang, type SystemKey } from "@/lib/types";

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const l = p.get("lang") as Lang;
  const lang: Lang = LANGS.includes(l) ? l : "pt";
  const sysRaw = p.get("sys");
  const sys = sysRaw && sysRaw in SYSTEM_HPO ? (sysRaw as SystemKey) : null;
  const sym = (p.get("sym") || "").split(",").filter(Boolean).slice(0, 6);
  const q = (p.get("q") || "").slice(0, 80);
  const rows = exploreDiseases({ sys, sym, q });
  const names = new Map(namesFor(rows.map((r) => r.o), lang).map((x) => [x.o, x]));
  return NextResponse.json({ results: rows.map((r) => ({ ...names.get(r.o), why: r.why })).filter((r) => r.name) });
}
