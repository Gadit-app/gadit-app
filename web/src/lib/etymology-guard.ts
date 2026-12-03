/**
 * The etymology must say where the word came from, not what it means
 * (Gadi 2026-10-14: "גרב" came back with originalMeaning "כיסוי לרגל או
 * דלקת של כלי דם בעור", the two definitions again). When the model's
 * originalMeaning mostly repeats the words of the definitions, one dedicated
 * call (gpt-5.4, which knew the roots far better in a side-by-side test)
 * rewrites the source fields. It only runs in that case, about a cent.
 */
import { logAiUsage, usageFrom, SMART_MODEL } from "@/lib/ai-cost";

type Ety = { sourceLanguage?: string; originalWord?: string; breakdown?: string; originalMeaning?: string; historyNote?: string; kidsExplanation?: string };
type Result = { meanings?: Array<{ meaning?: string }>; etymology?: Ety | null };

const STOP = new Set(["של", "או", "את", "על", "עם", "גם", "כמו", "זה", "זו", "the", "of", "or", "and", "a", "an", "to", "in"]);

function words(s: string): string[] {
  return (s || "")
    .normalize("NFD")
    .replace(/[֑-ׇ]/g, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 1 && !STOP.has(w));
}

/** True when originalMeaning is the definition again: most of its words
 *  appear in the definitions, or (Hebrew) it names neither a root like
 *  ג.ר.ב nor a source word in Latin letters, which is what "כיסוי לרגל" for
 *  "גרב" looked like (the definition said "המכסה את כף הרגל"). */
export function repeatsDefinition(r: Result): boolean {
  const raw = r?.etymology?.originalMeaning ?? "";
  const orig = words(raw);
  if (orig.length < 1) return false;
  const hebrew = /[א-ת]/.test(raw);
  const namesSource = /[א-ת]["'׳]?\.[א-ת]["'׳]?\.[א-ת]/.test(raw) || /[A-Za-zÀ-ɏ]{3,}/.test(raw);
  // A borrowed word shows its source word on its own line ("motto"), so a
  // plain gloss of that word ("אמרה, מילה") IS the origin (Gadi 2026-12-03,
  // "מוטו": the line was dropped and the origin said nothing about what the
  // source word means). Only the overlap test below applies to it.
  const borrowed = /[A-Za-zÀ-ɏ]{2,}/.test(String(r?.etymology?.originalWord ?? ""));
  if (hebrew && !namesSource && !borrowed) return true;
  const defs = new Set(words((r.meanings ?? []).map((m) => m?.meaning ?? "").join(" ")));
  if (!defs.size) return false;
  const hit = orig.filter((w) => defs.has(w)).length;
  return hit / orig.length >= 0.6;
}

/** The result with a repeated originalMeaning removed (the history note stays). */
export function dropRepeatedOrigin<T>(result: T): T {
  const r = result as unknown as Result;
  if (!r?.etymology) return result;
  return { ...(r as object), etymology: { ...r.etymology, originalMeaning: "" } } as unknown as T;
}

/** Latin-letter words in the origin sentences that are not the source word,
 *  a transliteration in brackets, or a language name in brackets. */
function leaksEnglish(e: Ety, source?: string): boolean {
  const ok = new Set(words(String(source ?? "")));
  const text = [e.originalMeaning, e.historyNote].join(" ").replace(/\([^)]*\)/g, " ");
  const latin = text.match(/[A-Za-z]{4,}/g) ?? [];
  const common = /^(attested|meaning|from|word|which|that|with|english|democracy|derived|literally|originally)$/i;
  return latin.some((w) => common.test(w) && !ok.has(w.toLowerCase()));
}

const strip = (s: unknown) => String(s ?? "").normalize("NFC").replace(/[֑-ׇ]/g, "").replace(/[–—]/g, ",").trim();

/** True when the origin line is empty and no repair was tried yet: entries
 *  whose repeated origin was dropped before the repair could name a root. */
export function needsOriginRepair(result: unknown): boolean {
  const r = result as Result & { etyChecked?: boolean };
  return !!r?.etymology && !String(r.etymology.originalMeaning ?? "").trim() && r.etyChecked !== true;
}

/** Rewrites a repeated (or, with force, a missing) origin. The result is
 *  marked etyChecked so a word is repaired at most once. */
export async function fixEtymology<T>(result: T, word: string, uiLangName: string, opts: { force?: boolean; strict?: boolean } = {}): Promise<T> {
  const r = result as unknown as Result;
  if (!r?.etymology || (!opts.force && !repeatsDefinition(r))) return result;
  return { ...(await repairEtymology(r, word, uiLangName, opts.strict === true) as object), etyChecked: true } as unknown as T;
}

/** strict: a failed call (no key, an error from the model, a timeout) throws
 *  instead of counting as "tried", so a sweep can try that word again. */
async function repairEtymology<T>(result: T, word: string, uiLangName: string, strict = false): Promise<T> {
  const r = result as unknown as Result;
  if (!r?.etymology) return result;
  // Whatever happens below, the definition is never shown again as the origin.
  // The history note stays: gpt-4o's were weak (for "גרב" it cited a verse in
  // Isaiah that is not there), but gpt-5.4's are sound (the Proverbs verse for
  // "חרולים"), and it is the main model since 2026-10-14.
  const dropped = dropRepeatedOrigin(result);
  if (!process.env.OPENAI_API_KEY) { if (strict) throw new Error("no_key"); return dropped; }
  const defs = (r.meanings ?? []).map((m) => m?.meaning ?? "").filter(Boolean).join("; ");
  const sys = `You are an etymologist. The user gives a word and its current definitions. Explain WHERE THE WORD CAME FROM, not what it means today. All text in ${uiLangName}. Return JSON only:
{"sourceLanguage": "<the language the word came from, e.g. Persian, Arabic, Aramaic, Biblical Hebrew, Greek, written in ${uiLangName}>",
 "originalWord": "<the source word in Latin transliteration when the source language differs from the word's own language; else empty>",
 "originalMeaning": "<one sentence: the source word or the ROOT (for Hebrew/Arabic in dotted form, e.g. ס.מ.ר) and its original concrete sense, and the path it took. NEVER repeat or paraphrase the current definitions>",
 "historyNote": "<1-3 sentences: first appearance (Bible, Mishnah, Talmud, a coiner) and sister-language cognates. Never a law, a school subject or today's usage. Empty if unknown>",
 "confidence": "<high: the etymology standard dictionaries (Even-Shoshan, Klein, Wiktionary) give. medium: the accepted scholarly view or the clearly likely one, and then the originalMeaning says so ('כנראה' / 'probably'). low: a guess>"}
No niqqud. Never invent: a guessed origin is worse than none, so a guess is low.
Write every sentence fully in ${uiLangName}: the only foreign words allowed are the source word itself and its transliteration (never an English word like "attested" or "democracy" inside the sentence).
Name a cognate in another language only when standard dictionaries list it as a cognate; if unsure, leave it out.
Known traps: "understand" is under (= between, among) + stand, never "stand under"; the science word "atom" is Greek atomos "uncuttable", never the Hebrew root א.ט.ם; the Arabic root of "zero" (ṣifr) is ص.ف.ر, never ס.פ.ר.`;
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ model: SMART_MODEL, reasoning_effort: "low", response_format: { type: "json_object" }, messages: [{ role: "system", content: sys }, { role: "user", content: `Word: ${word}\nCurrent definitions (do not repeat): ${defs}` }] }),
    });
    if (!res.ok) { if (strict) throw new Error("upstream_" + res.status); return dropped; }
    const data = await res.json();
    const u = usageFrom(data);
    void logAiUsage({ feature: "etymology_fix", model: SMART_MODEL, tokensIn: u.tokensIn, tokensOut: u.tokensOut });
    const j = JSON.parse(data.choices?.[0]?.message?.content ?? "{}") as Ety & { confidence?: string };
    // A guess: show no origin rather than a guessed one (the definition repeat
    // goes too). "medium" is kept (Gadi 2026-10-15, "שרשרת": gpt-5.4 gave the
    // right root ש.ר.ש.ר but marked it low when only high was accepted).
    if (!["high", "medium"].includes(String(j.confidence ?? "").toLowerCase())) {
      return dropped;
    }
    const fixed: Ety = {
      ...r.etymology,
      sourceLanguage: strip(j.sourceLanguage) || r.etymology.sourceLanguage,
      originalWord: strip(j.originalWord),
      originalMeaning: strip(j.originalMeaning),
      historyNote: strip(j.historyNote),
    };
    // An English word inside a Hebrew or Arabic sentence (2026-11-07: "attested"
    // in a Hebrew origin): show no rewrite rather than a broken one.
    if (/^(Hebrew|Arabic|Persian)/i.test(uiLangName) && leaksEnglish(fixed, j.originalWord)) {
      return dropped;
    }
    // Still a repeat, or empty: keep the source language, drop the repeat.
    if (!fixed.originalMeaning || repeatsDefinition({ meanings: r.meanings, etymology: fixed })) {
      return dropped;
    }
    console.info(`[define] etymology rewritten for "${word}" (repeated the definition)`);
    return { ...(r as object), etymology: fixed } as unknown as T;
  } catch (e) {
    if (strict) throw e;
    return dropped;
  }
}
