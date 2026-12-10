import { NextRequest, NextResponse } from "next/server";

// Optional: plain-language rewrites with Claude. Set ANTHROPIC_API_KEY to enable.
const LANG_NAME: Record<string, string> = { pt: "European Portuguese", es: "Spanish", en: "English" };

export async function POST(req: NextRequest) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ error: "disabled" }, { status: 501 });
  const b = await req.json().catch(() => ({}));
  const lang = LANG_NAME[b.lang] || "English";
  const disease = String(b.disease || "").slice(0, 200);
  let prompt = "";
  if (b.kind === "criteria") {
    prompt = `Explain these clinical trial eligibility criteria for a family caregiver with low health literacy. Write in ${lang}. Use 4 to 6 short bullet points starting with "• ", words a 12-year-old understands, no jargon. End with one line reminding them that only the study team and their doctor can confirm eligibility. Plain text only.\n\nStudy about: ${disease}\nCriteria:\n${String(b.text || "").slice(0, 5000)}`;
  } else if (b.kind === "care") {
    const concern = String(b.concern || "").slice(0, 600);
    prompt = `You help the ${String(b.role || "carer").slice(0, 40)} of a person who has ${disease} (a rare disease). Write in ${lang}. Give 4 to 6 short, practical and kind tips on how to behave with and support the person day to day${concern ? ", tailored to the concern below" : ""}. Do not diagnose and do not give medicine doses; where relevant, say to check with the care team. If the concern suggests danger or that the carer is in crisis, gently say to contact their doctor or call 112. Plain text, bullet points starting with "• ".${concern ? `\n\nConcern: ${concern}` : ""}`;
  } else return NextResponse.json({ error: "kind" }, { status: 400 });

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5", max_tokens: 700, messages: [{ role: "user", content: prompt }] }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(j?.error?.message || `HTTP ${res.status}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const text = (j.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");
    return NextResponse.json({ text });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
