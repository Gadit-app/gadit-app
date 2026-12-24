/**
 * POST /api/play/my-sentence  { lang, word, meaning, sentence }
 *   → { verdict: "good" | "other" | "unclear", hint } | { error: "limit" }
 *
 * "My own sentence" (משפט משלי, 2026-12-13, the Mehadedim scan's writing
 * pages; wave 3 of the council's plan): the child writes a sentence with a
 * notebook word, and one call says whether the word is used in the right
 * definition, with a short warm hint. Never a flat "wrong": "other" means the
 * word is used right but in another definition, "unclear" asks for a little
 * more. The page checks that the sentence holds the word before it calls.
 *
 * Kept small: at most DAILY_CAP checks per user a day (playLimits), and each
 * (lang, word, meaning, sentence) is answered once (mySentence).
 */
import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, verifyUserAndGetPlan } from "@/lib/firebase-admin";
import { logAiUsage, usageFrom, TEXT_MODEL_FAST } from "@/lib/ai-cost";
import { takeDaily } from "@/lib/play-limits";
import { isNoSpaceLang } from "@/lib/sentence-tiles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Every interface language (2026-12-24): the word, the sentence and the hint may be in any of them. */
const LANG_NAME: Record<string, string> = {
  he: "Hebrew", en: "English", ar: "Arabic", ru: "Russian", es: "Spanish", pt: "Portuguese", fr: "French", de: "German",
  cs: "Czech", sk: "Slovak", it: "Italian", ja: "Japanese", hi: "Hindi", am: "Amharic", uk: "Ukrainian", tr: "Turkish",
  pl: "Polish", fa: "Persian", id: "Indonesian", nl: "Dutch", el: "Greek", zu: "isiZulu", vi: "Vietnamese", fil: "Filipino",
  af: "Afrikaans", sw: "Swahili", "zh-CN": "Simplified Chinese", "zh-TW": "Traditional Chinese (Taiwan)", ko: "Korean",
  th: "Thai", bn: "Bengali", da: "Danish", hu: "Hungarian", xh: "isiXhosa", nso: "Sepedi (Northern Sotho)", tn: "Setswana",
  st: "Sesotho", ts: "Xitsonga", ss: "siSwati", ve: "Tshivenda", nr: "isiNdebele",
};
const DAILY_CAP = 40;
const VERDICTS = new Set(["good", "other", "unclear"]);

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const idToken = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : null;
  const user = await verifyUserAndGetPlan(idToken);
  if (!user) return NextResponse.json({ error: "login_required" }, { status: 401 });
  if (user.plan === "basic") return NextResponse.json({ error: "upgrade_required" }, { status: 402 });

  let lang = "", ui = "", word = "", meaning = "", sentence = "";
  try {
    const b = (await req.json()) as Record<string, unknown>;
    lang = typeof b.lang === "string" ? b.lang : "";
    // The hint is screen text: in the interface language, whatever the word's language.
    ui = typeof b.ui === "string" && LANG_NAME[b.ui] ? b.ui : lang;
    word = typeof b.word === "string" ? b.word.trim().slice(0, 60) : "";
    meaning = typeof b.meaning === "string" ? b.meaning.trim().slice(0, 400) : "";
    sentence = typeof b.sentence === "string" ? b.sentence.trim().replace(/\s+/g, " ").slice(0, 240) : "";
  } catch {
    return NextResponse.json({ error: "bad_body" }, { status: 400 });
  }
  // A sentence of two words at least (Japanese, Chinese, Thai write no spaces: four letters at least).
  const tooShort = isNoSpaceLang(lang) ? [...sentence.replace(/\s+/g, "")].length < 4 : sentence.split(" ").length < 2;
  if (!LANG_NAME[lang] || !word || !meaning || tooShort) return NextResponse.json({ error: "bad_body" }, { status: 400 });

  const db = getAdminDb();
  const key = createHash("sha1").update([lang, ui, word, meaning, sentence].join("\u0001")).digest("hex");
  const ref = db.collection("mySentence").doc(key);
  try {
    const hit = await ref.get();
    const d = hit.exists ? hit.data() : null;
    if (d && VERDICTS.has(d.verdict) && typeof d.hint === "string") return NextResponse.json({ verdict: d.verdict, hint: d.hint });
  } catch { /* check it below */ }

  // The day's limit, counted before the call (fails closed).
  const taken = await takeDaily(user.userId, "mySentence", DAILY_CAP);
  if (taken === "limit") return NextResponse.json({ error: "limit" }, { status: 429 });
  if (taken === "error") return NextResponse.json({ error: "unavailable" }, { status: 503 });

  if (!process.env.OPENAI_API_KEY) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  try {
    const he = ui === "he";
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: TEXT_MODEL_FAST,
        temperature: 0,
        max_completion_tokens: 200,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `A child wrote a sentence with a word, to show they understand it. Decide:
"good": the word is used correctly with the given definition and the sentence can be understood (small spelling or grammar slips are fine);
"other": the word is used correctly, but with a different definition of it;
"unclear": anything else (the sentence does not show what the word means, or the word is used wrongly).
Then write ONE short, warm hint in ${LANG_NAME[ui]} (at most 18 words)${he ? ", addressed to the children in the plural (אתם), with no niqqud" : ""}. For "good", praise what the sentence shows. For "other", say which definition it shows and invite a sentence for the given one. For "unclear", give one concrete idea for a better sentence. Never write "wrong" or "mistake". Never repeat the sentence. Reply as JSON: {"verdict":"good","hint":"..."}`,
          },
          { role: "user", content: `Word: ${word}\nDefinition: ${meaning}\nSentence: ${sentence}` },
        ],
      }),
    });
    if (!res.ok) return NextResponse.json({ error: "unavailable" }, { status: 503 });
    const json = await res.json();
    const u = usageFrom(json);
    void logAiUsage({ feature: "play_my_sentence", model: TEXT_MODEL_FAST, tokensIn: u.tokensIn, tokensOut: u.tokensOut, plan: user.plan });
    let out: { verdict?: unknown; hint?: unknown } = {};
    try { out = JSON.parse(json.choices?.[0]?.message?.content ?? "{}"); } catch { /* below */ }
    const verdict = typeof out.verdict === "string" && VERDICTS.has(out.verdict) ? out.verdict : "unclear";
    const hint = typeof out.hint === "string" ? out.hint.trim().slice(0, 200) : "";
    if (!hint) return NextResponse.json({ error: "unavailable" }, { status: 503 });
    try { await ref.set({ lang, ui, word, meaning, sentence, verdict, hint, at: new Date().toISOString() }); } catch { /* ignore */ }
    return NextResponse.json({ verdict, hint });
  } catch (e) {
    console.error("[play/my-sentence]", e);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
