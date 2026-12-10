import { NextRequest, NextResponse } from "next/server";
import { search } from "@/lib/data";
import { LANGS, type Lang } from "@/lib/types";

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").slice(0, 120);
  const l = req.nextUrl.searchParams.get("lang") as Lang;
  const lang: Lang = LANGS.includes(l) ? l : "pt";
  return NextResponse.json({ hits: search(q, lang) });
}
