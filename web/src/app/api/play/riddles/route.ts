/**
 * POST /api/play/riddles  { lang, items: [{ word, meaning }] }  → { riddles: { [word]: string[] } }
 *
 * "Who am I?" (מי אני?, 2026-12-12, the Mehadedim scan, wave 2): a word's
 * definition turned into three short clues in the first person, from
 * general to specific, for the child to guess the word. Written from the
 * definition the child's notebook already holds, so the riddle says nothing
 * the dictionary did not.
 *
 * Checked in code: three clues, each short, and none holding the word or the
 * word with a prefix letter. Each (lang, word, meaning) is written once and
 * kept in `riddles`; one call writes all the missing ones of a request.
 */
import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, verifyUserAndGetPlan } from "@/lib/firebase-admin";
import { logAiUsage, usageFrom, TEXT_MODEL_FAST } from "@/lib/ai-cost";
import { takeDaily } from "@/lib/play-limits";
import { isNoSpaceLang } from "@/lib/sentence-tiles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Every interface language (2026-12-24): the riddles are written in the words' own language. */
const LANG_NAME: Record<string, string> = {
  he: "Hebrew", en: "English", ar: "Arabic", ru: "Russian", es: "Spanish", pt: "Portuguese", fr: "French", de: "German",
  cs: "Czech", sk: "Slovak", it: "Italian", ja: "Japanese", hi: "Hindi", am: "Amharic", uk: "Ukrainian", tr: "Turkish",
  pl: "Polish", fa: "Persian", id: "Indonesian", nl: "Dutch", el: "Greek", zu: "isiZulu", vi: "Vietnamese", fil: "Filipino",
  af: "Afrikaans", sw: "Swahili", "zh-CN": "Simplified Chinese", "zh-TW": "Traditional Chinese (Taiwan)", ko: "Korean",
  th: "Thai", bn: "Bengali", da: "Danish", hu: "Hungarian", xh: "isiXhosa", nso: "Sepedi (Northern Sotho)", tn: "Setswana",
  st: "Sesotho", ts: "Xitsonga", ss: "siSwati", ve: "Tshivenda", nr: "isiNdebele",
};
const MAX_ITEMS = 8;
/** Fresh riddle writes a user may ask for a day (each writes up to MAX_ITEMS riddles; cached ones are free). */
const DAILY_CAP = 25;

const tokens = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
/** True when a clue holds the word, alone or with Hebrew prefix letters (הכלב, וכלב, שבכלב).
 *  Japanese, Chinese and Thai write no spaces: there any clue that holds the word's letters leaks. */
function leaks(clue: string, word: string, lang = "he"): boolean {
  if (isNoSpaceLang(lang)) return clue.replace(/\s+/g, "").includes(word.replace(/\s+/g, ""));
  const w = tokens(word);
  if (w.length !== 1) return tokens(clue).join(" ").includes(w.join(" "));
  // The word itself, with prefix letters (הכלב), or with an ending (כלבים, dogs) when it has 3 letters or more.
  const stem = (t: string) => t.replace(/^[והבלמשכ]{1,3}(?=.{3,})/, "");
  // Beyond Hebrew, a word of five letters or more also leaks with another ending (кошка, кошку).
  const head = lang !== "he" && [...w[0]].length >= 5 ? [...w[0]].slice(0, -1).join("") : null;
  return tokens(clue).some((t) => t === w[0] || stem(t) === w[0] || (t.endsWith(w[0]) && /^[והבלמשכ]{1,3}$/.test(t.slice(0, t.length - w[0].length))) || ([...w[0]].length >= 3 && (t.startsWith(w[0]) || stem(t).startsWith(w[0]))) || (!!head && t.startsWith(head)));
}
const ok = (clues: unknown, word: string, lang: string): clues is string[] =>
  Array.isArray(clues) && clues.length === 3 && clues.every((c) => typeof c === "string" && c.trim().length > (isNoSpaceLang(lang) ? 1 : 3)
    && (isNoSpaceLang(lang) ? [...c.trim()].length <= 40 : c.trim().split(/\s+/).length <= 14) && !leaks(c, word, lang));

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const idToken = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : null;
  const user = await verifyUserAndGetPlan(idToken);
  if (!user) return NextResponse.json({ error: "login_required" }, { status: 401 });
  if (user.plan === "basic") return NextResponse.json({ error: "upgrade_required" }, { status: 402 });

  let lang = "he";
  let items: Array<{ word: string; meaning: string }> = [];
  try {
    const b = (await req.json()) as { lang?: unknown; items?: unknown };
    if (typeof b.lang === "string" && LANG_NAME[b.lang]) lang = b.lang;
    if (Array.isArray(b.items)) {
      items = b.items
        .map((x) => (x ?? {}) as { word?: unknown; meaning?: unknown })
        .filter((x) => typeof x.word === "string" && x.word.trim() && typeof x.meaning === "string" && x.meaning.trim())
        .map((x) => ({ word: String(x.word).trim().slice(0, 60), meaning: String(x.meaning).trim().slice(0, 400) }))
        .slice(0, MAX_ITEMS);
    }
  } catch {
    return NextResponse.json({ error: "bad_body" }, { status: 400 });
  }
  const db = getAdminDb();
  const keyOf = (w: string, m: string) => `${lang}_${createHash("sha1").update(`${w}\u0001${m}`).digest("hex").slice(0, 20)}`;
  const riddles: Record<string, string[]> = {};
  const need: typeof items = [];
  await Promise.all(items.map(async (it) => {
    try {
      const d = await db.collection("riddles").doc(keyOf(it.word, it.meaning)).get();
      const clues = d.exists ? d.data()?.clues : null;
      if (ok(clues, it.word, lang)) { riddles[it.word] = clues; return; }
    } catch { /* write it below */ }
    need.push(it);
  }));

  if (need.length && process.env.OPENAI_API_KEY && (await takeDaily(user.userId, "riddles", DAILY_CAP)) === "ok") {
    try {
      const he = lang === "he";
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
        body: JSON.stringify({
          model: TEXT_MODEL_FAST,
          temperature: 0.4,
          max_completion_tokens: 1500,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: `You write "Who am I?" riddles for children, in ${LANG_NAME[lang]}. For each numbered word and its definition, write exactly 3 short clues in the FIRST PERSON, spoken by the thing itself, from general to specific, so that the third clue makes the word clear. Use only what the definition says or what every child knows. Never write the word itself or any form of it, and never hint at its letters. Each clue at most 12 simple words.${he ? " Match the grammatical gender of the word in the first person (for a feminine noun: \"אני גדלה\", for a masculine one: \"אני גדל\"). No niqqud." : " Where the language marks grammatical gender in the first person, match the word's gender."} Reply as JSON: {"1":["...","...","..."]}`,
            },
            { role: "user", content: need.map((n, i) => `${i + 1}. ${n.word}: ${n.meaning}`).join("\n") },
          ],
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const u = usageFrom(json);
        void logAiUsage({ feature: "play_riddles", model: TEXT_MODEL_FAST, tokensIn: u.tokensIn, tokensOut: u.tokensOut, plan: user.plan });
        let map: Record<string, unknown> = {};
        try { map = JSON.parse(json.choices?.[0]?.message?.content ?? "{}"); } catch { /* nothing usable */ }
        await Promise.all(need.map(async (n, i) => {
          const clues = map[String(i + 1)];
          if (!ok(clues, n.word, lang)) return;
          const clean = clues.map((c) => c.trim());
          riddles[n.word] = clean;
          try { await db.collection("riddles").doc(keyOf(n.word, n.meaning)).set({ lang, word: n.word, meaning: n.meaning, clues: clean, at: new Date().toISOString() }); } catch { /* ignore */ }
        }));
      }
    } catch (e) {
      console.error("[play/riddles]", e);
    }
  }
  return NextResponse.json({ riddles });
}
