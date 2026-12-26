/**
 * German writes every noun with a capital letter (Regenbogen, Schmetterling).
 * Every lookup reaches the model lowercased, and it sometimes keeps the
 * headword that way ("regenbogen"), so the word page and the notebook showed
 * a German noun in small letters (found 2026-12-26). When the first, most
 * common definition is a noun, the headword gets its capital. Applied to
 * fresh answers, to cached ones as they are served, and to the word page's
 * preloaded entry, so entries cached before this fix are shown right too.
 */
const GERMAN = /^(german|deutsch)\b/i;
const NOUN = new Set(["noun", "proper noun"]);

export function withNounCase<T>(result: T): T {
  if (!result || typeof result !== "object") return result;
  const r = result as { word?: unknown; language?: unknown; meanings?: unknown };
  if (typeof r.word !== "string" || !GERMAN.test(String(r.language ?? "").trim())) return result;
  const first = Array.isArray(r.meanings) ? (r.meanings[0] as { pos?: unknown } | undefined) : undefined;
  if (!NOUN.has(String(first?.pos ?? "").trim().toLowerCase())) return result;
  const w = r.word.trim();
  // A phrase ("die Kunst des Lebens") keeps the model's own spelling.
  if (!w || /\s/.test(w)) return result;
  const up = w[0].toLocaleUpperCase("de");
  if (up === w[0]) return result;
  return { ...(result as object), word: up + w.slice(1) } as T;
}
