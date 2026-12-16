/**
 * POST /api/bagrut: the Bagrut literature checker (Gadi 2026-12-16).
 *   { poem, q, part, answer, mode: "check" } -> { score, max, good[], missing[], tip }
 *   { poem, q, part, mode: "model" }          -> { answer }   (a full-score answer, cached)
 *   GET /api/bagrut                           -> { allowed }  (who sees the area)
 *
 * The question, the poem and what a full answer holds (the rubric) live in
 * lib/bagrut/content.ts; the client sends only ids and the student's answer,
 * so the rubric is never shown before an answer and the prompt cannot be
 * steered. Until BAGRUT_OPEN: testers and users/{uid}.bagrut only.
 */
import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { limitBump } from "@/lib/rate-limit";
import { logAiUsage, usageFrom, TEXT_MODEL } from "@/lib/ai-cost";
import { BAGRUT_TERMS, findPart } from "@/lib/bagrut/content";
import { BAGRUT_OPEN } from "@/lib/bagrut/flag";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function viewer(req: NextRequest): Promise<{ uid: string; allowed: boolean } | null> {
  const h = req.headers.get("authorization") || "";
  const token = h.toLowerCase().startsWith("bearer ") ? h.slice(7).trim() : "";
  if (!token) return null;
  try {
    const uid = (await getAdminAuth().verifyIdToken(token)).uid;
    const d = (await getAdminDb().collection("users").doc(uid).get()).data() ?? {};
    const paid = d.plan === "deep" || d.plan === "clear";
    const allowed = d.tester === true || d.bagrut === true || (BAGRUT_OPEN && paid);
    return { uid, allowed };
  } catch {
    return null;
  }
}

async function ask(system: string, user: string, maxTokens: number, feature: string): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: TEXT_MODEL,
      temperature: 0.2,
      max_completion_tokens: maxTokens,
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    }),
  });
  if (!res.ok) throw new Error("openai_" + res.status);
  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const u = usageFrom(json);
  void logAiUsage({ feature, model: TEXT_MODEL, tokensIn: u.tokensIn, tokensOut: u.tokensOut });
  return json.choices?.[0]?.message?.content ?? "{}";
}

const strip = (s: string) => s.replace(/[֑-ׇ]/g, "");

export async function GET(req: NextRequest) {
  const v = await viewer(req);
  return NextResponse.json({ allowed: !!v?.allowed });
}

export async function POST(req: NextRequest) {
  const v = await viewer(req);
  if (!v) return NextResponse.json({ error: "login_required" }, { status: 401 });
  if (!v.allowed) return NextResponse.json({ error: "not_allowed" }, { status: 403 });
  if ((await limitBump("bagrut", v.uid, 86400)) > 150) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  let body: { poem?: unknown; q?: unknown; part?: unknown; answer?: unknown; mode?: unknown } = {};
  try { body = await req.json(); } catch { /* empty */ }
  const found = findPart(String(body.poem ?? ""), String(body.q ?? ""), String(body.part ?? ""));
  if (!found) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const { poem, q, part } = found;
  const terms = part.terms.map((t) => BAGRUT_TERMS[t]).filter(Boolean).map((t) => `${t.name}: ${t.simple}`).join("\n");
  const context =
    `השיר "${poem.title}" / ${poem.poet}:\n${strip(poem.text)}\n\n` +
    `השאלה (${part.points} נקודות): ${strip(part.text)}\n\n` +
    `מה תשובה מלאה כוללת (למבדק בלבד): ${part.rubric}\n\n` +
    `מושגים שבשאלה:\n${terms}`;

  try {
    if (body.mode === "model") {
      const key = `${poem.id}_${q.id}_${part.id}`;
      const ref = getAdminDb().collection("bagrutModels").doc(key);
      const hit = (await ref.get()).data();
      if (typeof hit?.answer === "string" && hit.answer) return NextResponse.json({ answer: hit.answer });
      const out = await ask(
        "את/ה בודק/ת בחינות בגרות בספרות של משרד החינוך (שאלון 10281). כתבו תשובה לדוגמה שמקבלת ניקוד מלא לשאלה, ברמה של תלמידת תיכון טובה, בעברית פשוטה וברורה, בלי ניקוד. " +
          "התשובה עונה בדיוק על מה שנשאל, מצטטת מהשיר במירכאות (מילים מדויקות), ומסבירה כל ציטוט. אם השאלה מבקשת מספר דוגמאות, הביאו בדיוק את המספר הזה. " +
          `אורך: כ-${part.points >= 8 ? "180 עד 260" : "100 עד 160"} מילים. בלי מקפים ארוכים. ` +
          'החזירו JSON בלבד: {"answer": "..."}',
        context,
        900,
        "bagrut_model",
      );
      let answer = "";
      try { answer = String((JSON.parse(out) as { answer?: unknown }).answer ?? "").trim(); } catch { /* keep empty */ }
      if (!answer) return NextResponse.json({ error: "failed" }, { status: 502 });
      await ref.set({ answer, at: Date.now() });
      return NextResponse.json({ answer });
    }

    const answer = typeof body.answer === "string" ? body.answer.trim().slice(0, 4000) : "";
    if (answer.length < 15) return NextResponse.json({ error: "too_short" }, { status: 400 });
    const out = await ask(
      "את/ה בודק/ת בחינות בגרות בספרות של משרד החינוך (שאלון 10281), הוגן/ת אבל מדויק/ת כמו בודק אמיתי לפי מחוון. " +
        "בדקו את תשובת התלמיד לשאלה. ניקוד מלא רק אם: עונה על כל מה שנשאל (כל חלקי השאלה), מסביר ולא רק מצטט, מביא דוגמאות מהשיר במילים מדויקות כמספר הנדרש, ומקשר למשמעות השיר. " +
        "תשובה חלקית מקבלת ניקוד חלקי. אל תכתבו את התשובה המלאה במקום התלמיד. " +
        "כתבו לתלמיד בעברית פשוטה, בגוף שני רבים (\"כתבתם\", \"חסר לכם\"), קצר ומעודד, בלי ניקוד ובלי מקפים ארוכים. " +
        'החזירו JSON בלבד: {"score": מספר שלם, "good": ["עד 3 דברים טובים"], "missing": ["עד 3 דברים חסרים, כל אחד מה בדיוק להוסיף"], "tip": "משפט אחד: הצעד הבא לשיפור"}',
      `${context}\n\nתשובת התלמיד:\n${answer}`,
      700,
      "bagrut_check",
    );
    let r: { score?: unknown; good?: unknown; missing?: unknown; tip?: unknown } = {};
    try { r = JSON.parse(out); } catch { /* fall through */ }
    const list = (x: unknown) => (Array.isArray(x) ? x.filter((s) => typeof s === "string" && s.trim()).map((s) => (s as string).trim()).slice(0, 3) : []);
    const score = Math.max(0, Math.min(part.points, Math.round(Number(r.score) || 0)));
    return NextResponse.json({ score, max: part.points, good: list(r.good), missing: list(r.missing), tip: typeof r.tip === "string" ? r.tip.trim() : "" });
  } catch {
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
