/**
 * "Reading in syllables" beyond Hebrew (2026-12-25, "every game in every
 * language"): the picture words of a language's sound-games bank
 * (public/play-content/<lang>/sounds.json, registered by sounds-remote.ts),
 * whose `sy` holds the syllables as said: kana (morae) in Japanese, blocks in
 * Korean, characters in Chinese, written syllables in Vietnamese. Hebrew
 * splits its own bank's niqqud in code (components/play/GameSyllables.tsx).
 * Pure functions, no React.
 */
import { soundBankWords } from "./sounds";

export type SyllableItem = { w: string; nq: string; en: string; syl: string[]; level: number; sentence?: string };

/** Vietnamese writes each syllable apart: there a word's syllables are joined by a space. */
const SPACED = new Set(["vi"]);

/**
 * The words of `lang`'s bank that read in syllables (after the bank is
 * registered): two syllables or more, the syllables spelling the word exactly
 * as it is shown, and a picture word. The level is the number of syllables
 * (two is level 1, six or more level 5).
 */
export function syllableItemsOf(lang: string): SyllableItem[] {
  const out: SyllableItem[] = [];
  const seen = new Set<string>();
  for (const x of soundBankWords(lang)) {
    const sy = x.sy;
    if (!sy || sy.length < 2 || !x.en || seen.has(x.nq)) continue;
    const joined = sy.join(SPACED.has(lang) ? " " : "").normalize("NFC");
    if (joined !== x.nq.normalize("NFC") || (!SPACED.has(lang) && /\s/.test(x.nq))) continue;
    seen.add(x.nq);
    out.push({ w: x.w, nq: x.nq, en: x.en, syl: sy, level: Math.min(5, sy.length - 1) });
  }
  return out;
}

/** The fewest words a language needs for the game: enough for sessions that do not repeat at once. */
export const MIN_SYLLABLE_ITEMS = 30;
const OPEN = new Map<string, boolean>();
/** The bank of `lang` (not Hebrew) has enough words for the game (after it is registered). */
export function hasSyllableBank(lang: string): boolean {
  let v = OPEN.get(lang);
  if (v === undefined) {
    v = syllableItemsOf(lang).length >= MIN_SYLLABLE_ITEMS;
    if (soundBankWords(lang).length) OPEN.set(lang, v);
  }
  return v;
}
