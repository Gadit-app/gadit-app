import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getAdminDb } from "@/lib/firebase-admin";
import { logAiUsage, usageFrom, TEXT_MODEL_FAST } from "@/lib/ai-cost";
import { limitBump, requestIp } from "@/lib/rate-limit";

/**
 * Quick-define — the lightweight popover sibling of /api/define.
 *
 * Used by the tap-any-word popover in a definition. We don't need the
 * full result (etymology, idioms, all meanings, image, kids explanation)
 * — just the headword + first meaning so the popover can render fast.
 *
 * Strategy: cache only. If the word is already in our Firestore cache,
 * return its first meaning instantly. If not, return 404 so the popover
 * can offer a 'open full definition' link that routes through the real
 * /api/define on the result page. We deliberately do NOT trigger a
 * fresh OpenAI generation here — that would let any visitor flood
 * /api/quick-define with rare words and run up our bill in a hover-y
 * UI that's supposed to feel free.
 *
 * USAGE:
 *   GET /api/quick-define?word=חלום&lang=he
 *
 * Anonymous-friendly. The endpoint is read-only on a Firestore collection
 * the user already populated by searching normally.
 *
 * Response (200):
 *   { word, language, meaning, hasMore }   ← cache hit
 * Response (404):
 *   { error: 'not_cached' }                ← caller falls back to /word/X
 */

export const maxDuration = 30;


const UI_LANG_NAMES: Record<string, string> = {
  he: "Hebrew",
  en: "English",
  ar: "Arabic",
  ru: "Russian",
  es: "Spanish",
  pt: "Portuguese",
  fr: "French",
  de: "German",
  cs: "Czech",
  sk: "Slovak",
  it: "Italian",
  ja: "Japanese",
  hi: "Hindi",
  am: "Amharic",
  uk: "Ukrainian",
  tr: "Turkish",
  pl: "Polish",
  fa: "Persian",
  id: "Indonesian",
  nl: "Dutch",
  el: "Greek",
  zu: "Zulu",
  vi: "Vietnamese",
  fil: "Filipino",
  af: "Afrikaans",
  sw: "Swahili",
  "zh-CN": "Simplified Chinese",
  "zh-TW": "Traditional Chinese",
  ko: "Korean",
  th: "Thai",
  bn: "Bengali",
  da: "Danish",
  hu: "Hungarian",
  xh: "Xhosa (isiXhosa)",
  nso: "Northern Sotho (Sepedi)",
  tn: "Tswana (Setswana)",
  st: "Southern Sotho (Sesotho)",
  ts: "Tsonga (Xitsonga)",
  ss: "Swati (siSwati)",
  ve: "Venda (Tshivenda)",
  nr: "South Ndebele (isiNdebele)",
};

// Every UI language (it was 14, so reader taps in the other 27 came back 400).
// The query value is matched case-blind and mapped back to its code ("zh-cn" -> "zh-CN").
const LANG_BY_LOWER = new Map(Object.keys(UI_LANG_NAMES).map((c) => [c.toLowerCase(), c]));

// On-the-fly micro-definition for popovers when the cache misses.
// Uses gpt-4o-mini (cheap, fast) and asks for nothing more than a
// short meaning + a one-sentence example. Capped to ~80 tokens out
// per call. The result is NOT written back to the main /api/define
// cache — that cache demands a full schema (etymology, idioms, kids
// explanation, etc.) and this stripped reply would corrupt it.
// Future improvement: a separate "preview" cache collection.
async function generatePreview(
  word: string,
  langCode: string,
  context?: string,
  feature = "quick_define",
  kids = false,
): Promise<{ meaning: string; example: string; translation: string } | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const langName = UI_LANG_NAMES[langCode] ?? "English";
  // Kids Mode: the popover must speak the child's language too (Romi 2026-09-15).
  // Same word, same sense — just simple words a child of about 8 understands.
  const kidsClause = kids
    ? ` Write it for a child about 8 years old: very simple, warm, everyday words, short sentences, no difficult or abstract vocabulary.`
    : "";
  // With a context sentence (the Reader / "Every Word" taps a word inside a
  // passage), define the word AS USED IN THIS SENTENCE — that is Gadit's whole
  // promise, the RIGHT meaning for the context, not the generic first one.
  const systemPrompt = context
    ? `You are a fast dictionary. Define the given word AS IT IS USED IN THE PROVIDED SENTENCE: choose the sense that fits this exact context and IGNORE the word's other meanings. Define ONLY the given word: never define, translate or use any other word of the sentence in its place, and never complete the sentence. Return STRICT JSON: {"meaning":"15-25 word definition of the word in THIS context","example":"one short sentence using the word in the SAME sense","translation":"ONLY if the word is NOT in ${langName}: its equivalent in ${langName} as used in this sentence, one word or a very short phrase in the matching form (English 'hesitated' for Hebrew = 'היסס'); empty string when the word is already in ${langName}"}. Write meaning and example in ${langName}.${kidsClause} Keep the word itself in its original script. No markdown, no extra keys, no preamble.`
    : `You are a fast dictionary. For the given word, return STRICT JSON: {"meaning":"15-25 word definition","example":"one short sentence using the word","translation":"ONLY if the word is NOT in ${langName}: its most common equivalent in ${langName}, one word or a very short phrase; empty string when the word is already in ${langName}"}. Write meaning and example in ${langName}.${kidsClause} Keep the word itself in its original script if multilingual. No markdown, no extra keys, no preamble.`;
  const userMsg = context ? `Word: ${word}\nSentence: ${context}` : `Word: ${word}`;
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: TEXT_MODEL_FAST,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMsg },
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
        max_completion_tokens: 160,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const u = usageFrom(data);
    void logAiUsage({ feature, model: TEXT_MODEL_FAST, tokensIn: u.tokensIn, tokensOut: u.tokensOut });
    const raw = data.choices?.[0]?.message?.content ?? "";
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { meaning?: string; example?: string; translation?: string };
    const tr = typeof parsed.translation === "string" ? parsed.translation.trim().slice(0, 60) : "";
    return {
      meaning: typeof parsed.meaning === "string" ? parsed.meaning : "",
      example: typeof parsed.example === "string" ? parsed.example : "",
      // Never echo the word back as its own "translation".
      translation: tr && tr.toLowerCase() !== word.toLowerCase() ? tr : "",
    };
  } catch (e) {
    console.warn("[quick-define] live generation failed:", e);
    return null;
  }
}

/**
 * Persistent preview cache. The reader's tap-any-word previews used to live
 * only in a 10-minute CDN cache, so re-tapping the same word (or a second
 * reader hitting the same passage) re-billed gpt-4o-mini every time. Store
 * each (word, lang, context) preview in Firestore forever so a repeat tap is
 * a free cache read, not a paid generation. Gadi 2026-09-07 (cost cut).
 */
async function cachedPreview(
  word: string,
  lang: string,
  context: string | undefined,
  feature: string,
  kids = false,
  ip = "",
): Promise<{ meaning: string; example: string; translation: string } | null> {
  const db = getAdminDb();
  const key = crypto
    .createHash("sha256")
    .update(`pv2:${kids ? "k:" : ""}${lang}:${word.toLowerCase()}:${context ?? ""}`)
    .digest("hex")
    .slice(0, 40);
  const ref = db.collection("previewCache").doc(key);
  try {
    const snap = await ref.get();
    if (snap.exists) {
      const d = snap.data() as { meaning?: string; example?: string; translation?: string } | undefined;
      if (d && (d.meaning || d.example)) return { meaning: d.meaning ?? "", example: d.example ?? "", translation: d.translation ?? "" };
    }
  } catch { /* cache read best-effort */ }
  // This endpoint is open, and every new (word, context) pair is a paid model
  // call plus a stored document. A saved preview stays free; NEW ones are
  // capped per address per day, far above a full class reading together
  // (night QA 2026-11-13).
  if (ip && (await limitBump("qdef", ip, 86400)) > 800) return null;
  const preview = await generatePreview(word, lang, context, feature, kids);
  if (preview && (preview.meaning || preview.example)) {
    try {
      await ref.set({ word, lang, context: context ?? "", meaning: preview.meaning, example: preview.example, translation: preview.translation, at: new Date().toISOString() });
    } catch { /* cache write best-effort */ }
    return preview;
  }
  return null;
}

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const word = (url.searchParams.get("word") ?? "").trim();
  const lang = LANG_BY_LOWER.get((url.searchParams.get("lang") ?? "").trim().toLowerCase()) ?? "";
  // Context sentence (the Reader passes the phrase around the tapped word).
  // Gap marks (a game's "___") are dropped: with them in the sentence the
  // model filled the gap instead of defining the tapped word, and showed the
  // game's answer ("rain" came back as "asleep", Sigal 2026-12-30).
  const context = (url.searchParams.get("context") ?? "")
    .replace(/_{2,}/g, " ")
    .replace(/\s+([.,!?;:،؟)»”])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 300);
  // Kids Mode: the popover must answer in child-friendly language too.
  const kids = url.searchParams.get("kids") === "1";
  const ip = requestIp(req);

  if (!word) {
    return NextResponse.json({ error: "word_required" }, { status: 400 });
  }
  // A tapped word or short phrase, never a paragraph: no paid generation for
  // arbitrary long strings from an open endpoint.
  if (word.length > 60) {
    return NextResponse.json({ error: "word_too_long" }, { status: 400 });
  }
  if (!lang) {
    return NextResponse.json({ error: "invalid_lang" }, { status: 400 });
  }

  // Context-aware path: the context-free cache holds only the word's FIRST/most
  // common meaning, which is wrong for a polysemous word inside a passage
  // (e.g. Hebrew התפשט = "spread" generically, but "undressed" in its story
  // sentence). When a context sentence is provided, resolve the sense that fits
  // it directly, bypassing the cache. gpt-4o-mini keeps this cheap; the response
  // is CDN-cached per (word, context) so re-taps don't re-bill.
  if (context) {
    const preview = await cachedPreview(word, lang, context, "reader_word_tap", kids, ip);
    if (preview && (preview.meaning || preview.example)) {
      return NextResponse.json(
        { word, language: "", meaning: preview.meaning, example: preview.example, translation: preview.translation, hasMore: false, generated: true, contextual: true },
        { headers: { "Cache-Control": "public, max-age=600" } },
      );
    }
    // Fall through to the cache/generic path if the contextual call failed.
  }

  // Kids Mode, no context: prefer the already-generated kids-tier cache (full,
  // high-quality kids explanation) if the word has been looked up by a paid
  // kids-mode user before. Otherwise fall through to a generated kids preview.
  if (kids) {
    try {
      const kidsSnap = await getAdminDb().collection("cache").doc(`auto2_${lang}_kids_${word.toLowerCase()}`).get();
      if (kidsSnap.exists) {
        const kd = kidsSnap.data() as
          | { word?: string; language?: string; meanings?: Array<{ kidsExplanation?: { explanation?: string; examples?: string[] } }> }
          | undefined;
        const km = Array.isArray(kd?.meanings) ? kd!.meanings[0] : undefined;
        const kMeaning = typeof km?.kidsExplanation?.explanation === "string" ? km.kidsExplanation.explanation : "";
        const kExample = Array.isArray(km?.kidsExplanation?.examples) && typeof km!.kidsExplanation!.examples![0] === "string"
          ? km!.kidsExplanation!.examples![0]
          : "";
        if (kMeaning) {
          return NextResponse.json(
            { word: kd?.word ?? word, language: kd?.language ?? "", meaning: kMeaning, example: kExample, hasMore: (kd?.meanings?.length ?? 0) > 1 },
            { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
          );
        }
      }
    } catch { /* fall through to generation */ }
    const preview = await cachedPreview(word, lang, undefined, "quick_define_kids", true, ip);
    if (preview && (preview.meaning || preview.example)) {
      return NextResponse.json(
        { word, language: "", meaning: preview.meaning, example: preview.example, translation: preview.translation, hasMore: false, generated: true },
        { headers: { "Cache-Control": "public, max-age=300" } },
      );
    }
    // If generation failed, fall through to the adult cache path as a safety net.
  }

  // The main /api/define route builds cache keys as either
  //   `auto2_<lang>_<tier>_<word>`  (no context sentence)
  //   `ctx2_<lang>_<tier>_<word>_<snippet>`  (with context sentence)
  // We only check the auto2_ family, base tier — that's the most general
  // result, identical for free and paid users at first-meaning level.
  //
  // Prefix moved from auto_ to auto2_ on 2026-06-07 in lockstep with
  // /api/define to invalidate cross-language wrong-language entries.
  // While the auto2_ cache is filling up popovers will return 404 for
  // recently-defined words; the WordPopover gracefully falls back to
  // routing through /api/define for the full result, so the UX
  // degradation is one extra click, not a broken state.
  const key = `auto2_${lang}_base_${word.toLowerCase()}`;

  try {
    const snap = await getAdminDb().collection("cache").doc(key).get();
    if (!snap.exists) {
      // Cache miss: fall through to a cheap on-the-fly micro-definition
      // so the popover never shows up empty. Earlier this returned 404
      // and the popover surfaced an awkward "Tap below to see the full
      // definition" — a real user (Eyal, June 2026) read it as a bug
      // because the popover was supposed to BE the definition. The
      // generated reply is intentionally short (no etymology, idioms,
      // examples > 1) — anyone wanting depth taps "Open full".
      const preview = await cachedPreview(word, lang, undefined, "quick_define_miss", false, ip);
      if (preview && (preview.meaning || preview.example)) {
        return NextResponse.json(
          {
            word,
            language: "",
            meaning: preview.meaning,
            translation: preview.translation,
            example: preview.example,
            hasMore: false,
            generated: true,
          },
          { headers: { "Cache-Control": "public, max-age=300" } },
        );
      }
      return NextResponse.json(
        { error: "not_cached" },
        {
          status: 404,
          headers: { "Cache-Control": "public, max-age=60" },
        },
      );
    }
    const data = snap.data() as
      | {
          word?: string;
          language?: string;
          meanings?: Array<{ meaning?: string; examples?: string[] }>;
          translation?: string | null;
        }
      | undefined;
    const meanings = Array.isArray(data?.meanings) ? data!.meanings : [];
    const firstMeaning =
      typeof meanings[0]?.meaning === "string" ? meanings[0].meaning : "";
    const firstExample =
      Array.isArray(meanings[0]?.examples) && typeof meanings[0]!.examples![0] === "string"
        ? meanings[0]!.examples![0]
        : "";

    return NextResponse.json(
      {
        word: data?.word ?? word,
        language: data?.language ?? "",
        meaning: firstMeaning,
        example: firstExample,
        translation: typeof data?.translation === "string" ? data.translation : "",
        hasMore: meanings.length > 1,
      },
      {
        // 1-hour CDN cache — quick-define is essentially a dictionary
        // lookup of an already-cached word, so the answer doesn't change
        // until the underlying cache entry does.
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      },
    );
  } catch (err) {
    console.error("[quick-define] failed:", err);
    return NextResponse.json(
      { error: "internal", details: String(err) },
      { status: 500 },
    );
  }
}
