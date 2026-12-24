/**
 * POST /api/play/sentence-order  { lang, sentence, built }  → { ok: boolean }
 *
 * "Build a sentence" on the child's own words (2026-12-12, משפט מבולבל):
 * the sentences are the example sentences of the notebook words, and they
 * list no other right orders. Hebrew allows several ("בבוקר הלכנו לים" and
 * "הלכנו לים בבוקר"), so before a child is told an order is wrong, one small
 * call asks whether it is a right sentence too.
 *
 * Guarded: `built` must use exactly the words of `sentence`, so the route
 * cannot be used to ask about anything else. Each (lang, sentence, built) is
 * answered once and kept in `sentenceOrder`.
 */
import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, verifyUserAndGetPlan } from "@/lib/firebase-admin";
import { logAiUsage, usageFrom, TEXT_MODEL_FAST } from "@/lib/ai-cost";
import { takeDaily } from "@/lib/play-limits";
import { isNoSpaceLang, SENTENCE_END } from "@/lib/sentence-tiles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const LANG_NAME: Record<string, string> = {
  he: "Hebrew", en: "English", ar: "Arabic", ru: "Russian", es: "Spanish", pt: "Portuguese", fr: "French",
  de: "German", it: "Italian", nl: "Dutch", pl: "Polish", uk: "Ukrainian", tr: "Turkish", cs: "Czech",
  sk: "Slovak", el: "Greek", hu: "Hungarian", da: "Danish", af: "Afrikaans", id: "Indonesian",
  vi: "Vietnamese", fil: "Filipino", sw: "Swahili", zu: "Zulu", xh: "Xhosa", fa: "Persian", hi: "Hindi",
  // Every other interface language (2026-12-24, the sentence games in every language).
  ja: "Japanese", am: "Amharic", "zh-CN": "Simplified Chinese", "zh-TW": "Traditional Chinese (Taiwan)", ko: "Korean", th: "Thai",
  bn: "Bengali", nso: "Sepedi (Northern Sotho)", tn: "Setswana", st: "Sesotho", ts: "Xitsonga", ss: "siSwati", ve: "Tshivenda", nr: "isiNdebele",
};

/** The words of a sentence without its closing punctuation, in order. Japanese, Chinese and Thai
 *  join their tiles with no space: there the sentence counts as its letters. */
const words = (s: string, lang: string) => {
  const body = s.trim().replace(SENTENCE_END, "");
  return isNoSpaceLang(lang) ? [...body.replace(/\s+/g, "")] : body.split(/\s+/).filter(Boolean);
};
const sameWords = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join("\u0001") === [...b].sort().join("\u0001");

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const idToken = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : null;
  const user = await verifyUserAndGetPlan(idToken);
  if (!user) return NextResponse.json({ error: "login_required" }, { status: 401 });

  let lang = "", sentence = "", built = "";
  try {
    const b = (await req.json()) as { lang?: unknown; sentence?: unknown; built?: unknown };
    lang = typeof b.lang === "string" ? b.lang.slice(0, 8) : "";
    sentence = typeof b.sentence === "string" ? b.sentence.trim() : "";
    built = typeof b.built === "string" ? b.built.trim() : "";
  } catch {
    return NextResponse.json({ error: "bad_body" }, { status: 400 });
  }
  const a = words(sentence, lang), w = words(built, lang);
  const max = isNoSpaceLang(lang) ? 80 : 14;
  if (!LANG_NAME[lang] || sentence.length > 220 || a.length < 3 || a.length > max || !sameWords(a, w)) {
    return NextResponse.json({ error: "bad_body" }, { status: 400 });
  }
  const sep = isNoSpaceLang(lang) ? "" : " ";
  if (a.join(sep) === w.join(sep)) return NextResponse.json({ ok: true });

  const db = getAdminDb();
  const key = createHash("sha1").update(`${lang}\u0001${a.join(sep)}\u0001${w.join(sep)}`).digest("hex");
  const ref = db.collection("sentenceOrder").doc(key);
  try {
    const hit = await ref.get();
    if (hit.exists && typeof hit.data()?.ok === "boolean") return NextResponse.json({ ok: hit.data()!.ok });
  } catch { /* fall through to the check */ }

  // A fresh check costs one call: at most 150 a user a day (2026-12-13 night review). Over it, the written order stands.
  if (user.plan === "basic" || !process.env.OPENAI_API_KEY || (await takeDaily(user.userId, "sentenceOrder", 150)) !== "ok") return NextResponse.json({ ok: false });
  let ok = false;
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: TEXT_MODEL_FAST,
        temperature: 0,
        max_completion_tokens: 40,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You check word order for a children's sentence game in ${LANG_NAME[lang]}. Sentence A is correct. Sentence B uses exactly the same words in a different order. Answer {"ok": true} only if B is a fully grammatical, natural ${LANG_NAME[lang]} sentence that a school teacher would accept as correct, with the same meaning as A. If B is awkward, ungrammatical, or means something else, answer {"ok": false}. Reply with the JSON only.`,
          },
          { role: "user", content: `A: ${sentence}\nB: ${built}` },
        ],
      }),
    });
    if (res.ok) {
      const json = await res.json();
      const u = usageFrom(json);
      void logAiUsage({ feature: "play_scramble", model: TEXT_MODEL_FAST, tokensIn: u.tokensIn, tokensOut: u.tokensOut, plan: user.plan });
      try { ok = JSON.parse(json.choices?.[0]?.message?.content ?? "{}").ok === true; } catch { ok = false; }
      try { await ref.set({ lang, sentence: a.join(sep), built: w.join(sep), ok, at: new Date().toISOString() }); } catch { /* ignore */ }
    }
  } catch (e) {
    console.error("[play/sentence-order]", e);
  }
  return NextResponse.json({ ok });
}
