/**
 * The word tiles of a sentence, for "Build a sentence" and "Hear and build
 * the sentence" in every interface language (2026-12-24). Most languages
 * split on spaces. Japanese, Chinese and Thai write a sentence with no spaces
 * between words: there the browser's word segmenter (Intl.Segmenter) cuts it
 * into words, a comma or other mark stays on the word before it, and the
 * tiles join back with no space. A Japanese sentence written with spaces
 * between its phrases (as books for young children do) keeps those phrases.
 *
 * Shared by the game screen and /api/play/sentence-order, so both read a
 * sentence the same way.
 */

/** The interface languages that write no spaces between words. */
export const NO_SPACE_LANGS = new Set(["ja", "zh-CN", "zh-TW", "zh", "th"]);
/** The closing marks of a sentence, shown at the end of the line and never on a tile. */
export const SENTENCE_END = /[.!?…。！？؟।።]+$/u;

export const isNoSpaceLang = (lang: string): boolean => NO_SPACE_LANGS.has(lang) || lang.startsWith("zh");

/** The tiles of a sentence without its closing marks, and how they join back. */
export function sentenceTiles(sentence: string, lang: string): { tiles: string[]; joiner: string } {
  const body = sentence.trim().replace(SENTENCE_END, "").trim();
  const spaced = body.split(/\s+/).filter(Boolean);
  if (!isNoSpaceLang(lang) || spaced.length >= 3) return { tiles: spaced, joiner: " " };
  let seg: Intl.Segmenter | null = null;
  try { seg = new Intl.Segmenter(lang, { granularity: "word" }); } catch { seg = null; }
  if (!seg) return { tiles: spaced, joiner: " " };
  const tiles: string[] = [];
  let lead = "";
  for (const s of seg.segment(body.replace(/\s+/g, ""))) {
    if (s.isWordLike) { tiles.push(lead + s.segment); lead = ""; }
    else if (tiles.length) tiles[tiles.length - 1] += s.segment;
    else lead += s.segment;
  }
  if (lead) tiles.push(lead);
  return { tiles, joiner: "" };
}

/** A sentence as compared with another built from the same tiles (spacing never counts). */
export const sentenceKey = (s: string, lang: string): string =>
  isNoSpaceLang(lang) ? s.replace(/\s+/g, "") : s.trim().split(/\s+/).join(" ");
