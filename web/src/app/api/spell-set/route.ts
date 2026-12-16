/**
 * POST /api/spell-set  — body { topic, uiLang } → { safe, title, words: [{en, he}] }
 *
 * "Create your own set" for the spelling trainer (/spell): a kid types a TOPIC
 * they want to practice (e.g. "aliens", "dinosaurs", "space") and Gadit
 * instantly generates ~10 English/Hebrew word pairs on that topic to practice.
 *
 * CHILD SAFETY: the topic is FREE TEXT typed by a child, so the model must
 * refuse anything not appropriate for a young child (violence, adult, drugs,
 * hate, self-harm, etc.) → returns { safe: false }. The client then asks for a
 * different topic. Output is a fixed word list, never chat. Gadi 2026-09-19.
 *
 * Cached per (lang, topic) so a repeat topic is free. Signed-in only.
 */
import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { logAiUsage, usageFrom, TEXT_MODEL_FAST } from "@/lib/ai-cost";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const LANG_NAME: Record<string, string> = {
  en: "English", he: "Hebrew", ar: "Arabic", ru: "Russian", es: "Spanish",
  pt: "Portuguese", fr: "French", de: "German", cs: "Czech", sk: "Slovak",
  it: "Italian", ja: "Japanese", hi: "Hindi", am: "Amharic", uk: "Ukrainian",
  tr: "Turkish", pl: "Polish", fa: "Persian", id: "Indonesian", nl: "Dutch",
  el: "Greek", zu: "Zulu", vi: "Vietnamese", fil: "Filipino", af: "Afrikaans",
  sw: "Swahili", "zh-CN": "Simplified Chinese", "zh-TW": "Traditional Chinese",
  ko: "Korean", th: "Thai", bn: "Bengali", da: "Danish", hu: "Hungarian", xh: "Xhosa (isiXhosa)", nso: "Northern Sotho (Sepedi)", tn: "Tswana (Setswana)", st: "Southern Sotho (Sesotho)", ts: "Tsonga (Xitsonga)", ss: "Swati (siSwati)", ve: "Venda (Tshivenda)", nr: "South Ndebele (isiNdebele)",
};

type Pair = { en: string; he: string };

/** The items of a word LIST written in the child's own letters (a Hebrew
 *  dictation list, photographed or pasted): one word or short phrase per
 *  line, numbers and bullets dropped. Null for a page of running text or a
 *  list in Latin letters. Chemda 2026-12-16: the pairing step rewrote her
 *  son's photographed list (מחשב became מחשבים, new words appeared). */
function nativeListItems(list: string): string[] | null {
  if (/[A-Za-z]/.test(list)) return null;
  const items = list.split(/\r?\n/)
    .map((l) => l.replace(/^\s*[\d٠-٩]+\s*[.)\-:]?\s*/, "").replace(/^[\s•·*\-]+/, "").replace(/[\s.,;:!?"'()]+$/, "").trim())
    .filter((l) => l && /\p{L}/u.test(l));
  if (items.length < 2) return null;
  const short = items.filter((l) => l.split(/\s+/).length <= 4).length;
  return short / items.length >= 0.7 ? items : null;
}
/** Hebrew spelled loosely: no niqqud, no yod/vav, plain final letters, so a pointed short spelling meets its full spelling. */
const loose = (s: string) => s.replace(/[\u0591-\u05C7]/g, "").replace(/[^\p{L}]/gu, "").replace(/[וי]/g, "")
  .replace(/ך/g, "כ").replace(/ם/g, "מ").replace(/ן/g, "נ").replace(/ף/g, "פ").replace(/ץ/g, "צ");

function hashKey(lang: string, topic: string): string {
  return crypto.createHash("sha256").update("ss1:" + lang + ":" + topic.toLowerCase()).digest("hex").slice(0, 40);
}

async function generate(topic: string, uiLangName: string, nativeLangName: string): Promise<{ safe: boolean; title: string; words: Pair[] }> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: TEXT_MODEL_FAST,
      temperature: 0.4,
      max_completion_tokens: 500,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You build a short spelling-practice word set for a child about 8 to 10 years old, on a topic the CHILD typed. The child reads ${uiLangName} and is learning English.

CHILD SAFETY FIRST. The topic is free text typed by a child. If it is NOT appropriate for a young child — anything involving violence, weapons, sex or adult content, drugs, alcohol, gambling, hate, self-harm, gore, or otherwise unsafe — return {"safe": false, "title": "", "words": []}. When unsure, refuse.

If the topic IS safe, return {"safe": true, "title": "<the topic as a short clean label in ${uiLangName}>", "words": [ up to 10 items ]}. Each word item is {"en": "<a common English word on this topic>", "he": "<its ${nativeLangName} translation>"}. IMPORTANT: the "he" field must hold the ${nativeLangName} translation (NOT necessarily Hebrew — the field is named "he" for legacy reasons). Pick simple, common, concrete words a child would actually learn for this topic (nouns first). English words in lowercase (proper nouns keep their capital). Write the "he" field in ${nativeLangName}. No phrases longer than 2 words. No duplicates. Output ONLY the JSON object.`,
        },
        { role: "user", content: topic },
      ],
    }),
  });
  if (!res.ok) throw new Error("openai_" + res.status);
  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const u = usageFrom(json);
  void logAiUsage({ feature: "spell_set", model: TEXT_MODEL_FAST, tokensIn: u.tokensIn, tokensOut: u.tokensOut });

  const content = json.choices?.[0]?.message?.content ?? "{}";
  let parsed: { safe?: unknown; title?: unknown; words?: unknown } = {};
  try { parsed = JSON.parse(content); } catch { /* fall through */ }
  if (parsed.safe === false) return { safe: false, title: "", words: [] };

  const words: Pair[] = Array.isArray(parsed.words)
    ? parsed.words
        .map((w) => {
          const o = (w ?? {}) as { en?: unknown; he?: unknown };
          return {
            en: typeof o.en === "string" ? o.en.trim().slice(0, 40) : "",
            he: typeof o.he === "string" ? o.he.trim().slice(0, 40) : "",
          };
        })
        .filter((w) => w.en && w.he)
        .slice(0, 10)
    : [];
  const title = typeof parsed.title === "string" ? parsed.title.trim().slice(0, 40) : "";
  if (words.length < 3) return { safe: false, title: "", words: [] };
  return { safe: true, title, words };
}

// A pasted list: each line is a single word (Hebrew or English) OR a
// "word - translation" pair. Return {en, he} for each, filling the missing
// language, child-safe. Gadi 2026-09-19 ("paste your own list").
async function generateList(list: string, uiLangName: string, nativeLangName: string, fromPhoto = false): Promise<{ safe: boolean; title: string; words: Pair[] }> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: TEXT_MODEL_FAST,
      temperature: 0.2,
      max_completion_tokens: 2500,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `A user pasted a spelling-practice word list for a child who reads ${uiLangName} and is learning English. Turn it into English / ${nativeLangName} pairs.

Return STRICT JSON: {"safe": true, "title": "My list", "words": [{"en":"...","he":"..."}]}.
- Each input line is either a single word (in English OR ${nativeLangName}) or a "word - translation" pair (separated by -, =, tab, or a dash). For each line, output one item with BOTH "en" (the English word) and "he" (the ${nativeLangName} word) filled: translate the missing side; if a pair is given, keep it.
- IMPORTANT: the "he" field must hold the ${nativeLangName} word (NOT necessarily Hebrew — the field is named "he" for legacy reasons), written in ${nativeLangName} letters: never copy the English word into it (zebra → the ${nativeLangName} word for zebra).
- Keep the user's own words; only add the translation. English lowercase (proper nouns keep their capital). Skip empty lines, numbers-only lines, and duplicates. Keep EVERY word of the list (up to ${CHUNK_WORDS + 10}), never shorten it.
${fromPhoto ? `- This text was PHOTOGRAPHED from a school workbook page (read by OCR), so it may hold instructions, exercise numbers, sentences and page furniture. If the text is already a list (one word or short phrase per line, maybe numbered), keep EVERY word of it exactly as written: the same word, the same form (never singular for plural or the reverse), never a synonym, never a new word. Only when the page is running text, pick the vocabulary words the page is teaching (a word bank, highlighted or new words), or the key words of the passage. Fix a misspelling only when the OCR plainly broke a word. Ignore instructions such as "read", "circle", "fill in". The heading or title of the list (for example "מילים של חנוכה", "Spelling words", "Week 5") is NOT a word of the list: never output it or a part of it (a word that appears both in the heading and as its own line of the list stays, once). Hebrew words may arrive with niqqud in short spelling (חֲנֻכִּיָּה, סֻפְגָּנִיָּה): read each one by its niqqud, and write the "he" field WITHOUT niqqud, in the usual full spelling (חנוכייה, סופגנייה).
` : ""}- CHILD SAFETY: skip any single word not appropriate for a young child. If the WHOLE list is inappropriate (violence, adult, drugs, hate, etc.), return {"safe": false, "title": "", "words": []}.
Output ONLY the JSON object.`,
        },
        { role: "user", content: list },
      ],
    }),
  });
  if (!res.ok) throw new Error("openai_" + res.status);
  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const u = usageFrom(json);
  void logAiUsage({ feature: "spell_set_list", model: TEXT_MODEL_FAST, tokensIn: u.tokensIn, tokensOut: u.tokensOut });
  const content = json.choices?.[0]?.message?.content ?? "{}";
  let parsed: { safe?: unknown; title?: unknown; words?: unknown } = {};
  try { parsed = JSON.parse(content); } catch { /* fall through */ }
  if (parsed.safe === false) return { safe: false, title: "", words: [] };
  const words: Pair[] = Array.isArray(parsed.words)
    ? parsed.words.map((w) => {
        const o = (w ?? {}) as { en?: unknown; he?: unknown };
        return { en: typeof o.en === "string" ? o.en.trim().slice(0, 40) : "", he: typeof o.he === "string" ? o.he.trim().slice(0, 40) : "" };
      }).filter((w) => w.en && w.he).slice(0, CHUNK_WORDS + 10)
    : [];
  if (words.length < 2) return { safe: false, title: "", words: [] };
  // A list in the child's own letters keeps exactly its own words, in its own
  // order (Chemda 2026-12-16): a word the model changed or invented is dropped,
  // a word it lost comes back as written, and only its English is asked for.
  const items = nativeListItems(list);
  if (items) {
    const pool = [...words];
    const kept: Pair[] = [];
    items.forEach((it, idx) => {
      const i = pool.findIndex((w) => loose(w.he) === loose(it));
      if (i >= 0) { kept.push(pool[i]); pool.splice(i, 1); return; }
      // The list's heading ("מילים לחנוכה") is not a word of the list.
      if (idx === 0 && it.split(/\s+/).length >= 2) return;
      kept.push({ he: it.replace(/[\u0591-\u05C7]/g, "").slice(0, 40), en: "" });
    });
    const lost = kept.filter((w) => !w.en);
    if (lost.length) {
      try {
        const r3 = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
          body: JSON.stringify({
            model: TEXT_MODEL_FAST,
            temperature: 0,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: `Translate each ${nativeLangName} word or phrase into English, the common word a child knows, lowercase. Reply as JSON {"t": {"<word as given>": "<english>"}}.` },
              { role: "user", content: lost.map((w) => w.he).join("\n") },
            ],
          }),
        });
        const j3 = await r3.json();
        const u3 = usageFrom(j3);
        void logAiUsage({ feature: "spell_set_list", model: TEXT_MODEL_FAST, tokensIn: u3.tokensIn, tokensOut: u3.tokensOut });
        const map3 = (JSON.parse(j3.choices?.[0]?.message?.content ?? "{}").t ?? {}) as Record<string, string>;
        for (const w of lost) { const v = map3[w.he]; if (typeof v === "string" && v.trim()) w.en = v.trim().slice(0, 40); }
      } catch { /* the word stays, with itself as its hint */ }
      for (const w of lost) if (!w.en) w.en = w.he;
    }
    if (kept.length >= 2) words.splice(0, words.length, ...kept);
  }
  // A word the model left untranslated (e.g. "zebra" → "zebra" for Hebrew):
  // ask once more for just those words (Gadi 2026-10-11).
  if (nativeLangName !== "English") {
    const stuck = words.filter((w) => w.he.toLowerCase() === w.en.toLowerCase());
    if (stuck.length) {
      try {
        const r2 = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
          body: JSON.stringify({
            model: TEXT_MODEL_FAST,
            temperature: 0,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: `Translate each English word into ${nativeLangName}, the common word a child knows, in ${nativeLangName} letters. Reply as JSON {"t": {"<english>": "<${nativeLangName}>"}}.` },
              { role: "user", content: stuck.map((w) => w.en).join("\n") },
            ],
          }),
        });
        const j2 = await r2.json();
        const u2 = usageFrom(j2);
        void logAiUsage({ feature: "spell_set_list", model: TEXT_MODEL_FAST, tokensIn: u2.tokensIn, tokensOut: u2.tokensOut });
        const map = (JSON.parse(j2.choices?.[0]?.message?.content ?? "{}").t ?? {}) as Record<string, string>;
        for (const w of stuck) { const v = map[w.en]; if (typeof v === "string" && v.trim()) w.he = v.trim().slice(0, 40); }
      } catch { /* keep the list as it is */ }
    }
  }
  const t = typeof parsed.title === "string" ? parsed.title.trim().slice(0, 40) : "";
  return { safe: true, title: t || (uiLangName === "Hebrew" ? "הרשימה שלי" : "My list"), words };
}

/** A long list (a mother photographed a 283-word school list, Gadi
 *  2026-10-27) is paired in pieces of about this many words, side by side,
 *  so every word comes back and the answer stays fast. */
const CHUNK_WORDS = 40;
const MAX_LIST_WORDS = 300;

/** Split a pasted or photographed list into pieces of about CHUNK_WORDS
 *  words, on line breaks (a "word - translation" line is never cut). */
function chunkList(list: string): string[] {
  const out: string[] = [];
  let cur: string[] = [];
  let n = 0;
  // A long comma list on one line is cut between its words.
  const lines = list.split(/\r?\n/).flatMap((l) => {
    const items = l.split(/[,;،、，]/).filter((x) => x.trim());
    return items.length > CHUNK_WORDS ? items.map((x) => x.trim()) : [l];
  });
  for (const line of lines) {
    if (!line.trim()) continue;
    const w = Math.max(1, line.split(/[,;،、，]/).filter((x) => x.trim()).length);
    if (n && n + w > CHUNK_WORDS) { out.push(cur.join("\n")); cur = []; n = 0; }
    cur.push(line);
    n += w;
  }
  if (cur.length) out.push(cur.join("\n"));
  return out;
}

async function generateLongList(list: string, uiLangName: string, nativeLangName: string, fromPhoto = false): Promise<{ safe: boolean; title: string; words: Pair[] }> {
  const chunks = chunkList(list);
  if (chunks.length <= 1) return generateList(list, uiLangName, nativeLangName, fromPhoto);
  const parts = await Promise.all(chunks.map((c) => generateList(c, uiLangName, nativeLangName, fromPhoto).catch(() => null)));
  if (parts.every((p) => p === null)) throw new Error("generate_failed");
  // A piece judged unsafe is left out; the list is unsafe only when nothing is left.
  const seen = new Set<string>();
  const words: Pair[] = [];
  for (const p of parts) {
    if (!p?.safe) continue;
    for (const w of p.words) {
      const k = w.en.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      words.push(w);
    }
  }
  if (words.length < 2) return { safe: false, title: "", words: [] };
  const title = parts.find((p) => p?.safe)?.title ?? "";
  return { safe: true, title, words: words.slice(0, MAX_LIST_WORDS) };
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const idToken = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  if (!idToken) return NextResponse.json({ error: "login_required" }, { status: 401 });
  try {
    await getAdminAuth().verifyIdToken(idToken);
  } catch {
    return NextResponse.json({ error: "login_required" }, { status: 401 });
  }

  let topic = "";
  let list = "";
  let lang = "he";
  // The NON-English side of every pair is the learner's own language. Defaults
  // to uiLang; English UI falls back to Hebrew (there's no en↔en dictation).
  let nativeLang = "he";
  let fromPhoto = false;
  // A fixed list we ship (the Ministry's Band sets) can be cached like a topic.
  let cacheId = "";
  try {
    const b = (await req.json()) as { topic?: unknown; list?: unknown; uiLang?: unknown; nativeLang?: unknown; fromPhoto?: unknown; cacheId?: unknown };
    if (typeof b.cacheId === "string" && /^[a-z0-9-]{3,60}$/.test(b.cacheId)) cacheId = b.cacheId;
    if (typeof b.topic === "string") topic = b.topic.trim().slice(0, 40);
    fromPhoto = b.fromPhoto === true;
    // A photographed page carries more text around the words.
    if (typeof b.list === "string") list = b.list.trim().slice(0, 4000);
    if (typeof b.uiLang === "string" && LANG_NAME[b.uiLang]) lang = b.uiLang;
    if (typeof b.nativeLang === "string" && LANG_NAME[b.nativeLang]) nativeLang = b.nativeLang;
    else nativeLang = lang === "en" ? "he" : lang;
  } catch {
    return NextResponse.json({ error: "bad_body" }, { status: 400 });
  }
  const nativeName = LANG_NAME[nativeLang] ?? "Hebrew";

  // Pasted-list path (not cached, lists are one-off and varied), except our
  // own fixed lists, which carry a cacheId (Gadi 2026-10-12).
  if (list) {
    if (list.length < 2) return NextResponse.json({ error: "list_too_short" }, { status: 400 });
    const cref = cacheId ? getAdminDb().collection("spellSets").doc(hashKey(nativeLang + ":" + lang, "list:" + cacheId)) : null;
    if (cref) {
      try {
        const snap = await cref.get();
        if (snap.exists) {
          const d = snap.data() as { safe?: boolean; title?: string; words?: Pair[] };
          return NextResponse.json({ safe: d.safe ?? false, title: d.title ?? "", words: d.words ?? [], cached: true });
        }
      } catch { /* cache read best-effort */ }
    }
    try {
      const out = await generateLongList(list, LANG_NAME[lang], nativeName, fromPhoto);
      if (cref && out.safe) { try { await cref.set({ lang, nativeLang, cacheId, ...out, at: new Date().toISOString() }); } catch { /* ignore */ } }
      return NextResponse.json(out);
    } catch {
      return NextResponse.json({ error: "generate_failed" }, { status: 502 });
    }
  }

  if (topic.length < 2) return NextResponse.json({ error: "topic_too_short" }, { status: 400 });

  const db = getAdminDb();
  // Cache key includes nativeLang: the same topic yields different word pairs
  // per learner language (colors → red/אדום for he, red/rojo for es).
  const ref = db.collection("spellSets").doc(hashKey(nativeLang + ":" + lang, topic));
  try {
    const snap = await ref.get();
    if (snap.exists) {
      const d = snap.data() as { safe?: boolean; title?: string; words?: Pair[] };
      return NextResponse.json({ safe: d.safe ?? false, title: d.title ?? "", words: d.words ?? [], cached: true });
    }
  } catch { /* cache read best-effort */ }

  try {
    const out = await generate(topic, LANG_NAME[lang], nativeName);
    try { await ref.set({ lang, nativeLang, topic, ...out, at: new Date().toISOString() }); } catch { /* ignore */ }
    return NextResponse.json(out);
  } catch {
    return NextResponse.json({ error: "generate_failed" }, { status: 502 });
  }
}
