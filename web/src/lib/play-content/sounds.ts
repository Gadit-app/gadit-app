/**
 * Sound games before reading (משחקי צלילים, 2026-12-13, the Mehadedim scan:
 * their readiness pages "צליל פותח", "צליל סוגר", "חרוזים", "כמה צלילים?";
 * wave 3 of the council's plan). Pictures and voice only; no reading.
 *
 * The bank (sounds-he.json) is built by a script from the Hebrew learning
 * bank: concrete words that have a house-style picture, whose sounds are
 * computed in code from their niqqud (consonant classes: כּ=ק, ח=כ, ט=ת,
 * ס=שׂ, ב=ו; the vowels by sound) and kept only when Dicta's niqqud gives the
 * same sounds, an independent check. A word that opens with a vowel sound is
 * left out of "first sound", one that ends with a vowel sound out of "last
 * sound", and one with a sheva out of "how many syllables".
 *
 * The opening sound is the first consonant WITH its vowel (תִּינוֹק opens with
 * "תִּי", as Israeli kindergartens teach it), and the closing sound the last
 * vowel with the consonant after it (תִּינוֹק closes with "וֹק"). The match shares
 * that whole sound; the two others start (or end) with another consonant
 * altogether, so the answer is right however the sound is taught (Irit
 * 2026-12-14: "תוכי" was offered as opening like "תינוק").
 */
import bank from "./sounds-he.json";

export type SoundWord = {
  w: string; nq: string; en: string; topic: string; d: number;
  /** the first and last consonant alone */
  first: string | null; last: string | null;
  /** the opening sound (consonant + vowel) and the closing sound (vowel + consonant) */
  fcv: string | null; lvc: string | null;
  rhyme: string | null; syl: number | null;
};
export type SoundMode = "first" | "last" | "rhyme" | "count";
export type SoundRound =
  | { mode: "first" | "last" | "rhyme"; target: SoundWord; options: SoundWord[]; answer: string }
  | { mode: "count"; target: SoundWord; options: number[]; answer: number };

const WORDS = bank as SoundWord[];
/** The bank's words (the odd-one-out game shares them). */
export const soundBankWords = (): SoundWord[] => WORDS;
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const keyOf = (w: SoundWord, mode: "first" | "last" | "rhyme") => (mode === "first" ? w.fcv : mode === "last" ? w.lvc : w.rhyme);
/** The consonant alone: the others must not share even that, so no teacher would count them as a match. */
const consonantOf = (w: SoundWord, mode: "first" | "last" | "rhyme") => (mode === "first" ? w.first : w.last);

/** `count` rounds of a mode; every word is used once per session. */
export function soundRounds(mode: SoundMode, count: number): SoundRound[] {
  const used = new Set<string>();
  const out: SoundRound[] = [];
  if (mode === "count") {
    for (const t of shuffle(WORDS.filter((w) => w.syl))) {
      if (out.length >= count) break;
      out.push({ mode, target: t, options: [1, 2, 3, 4], answer: t.syl as number });
    }
    return out;
  }
  const withKey = WORDS.filter((w) => keyOf(w, mode));
  // Two passes: first no word twice in a session; then, if the session is short, a match may come back.
  for (const strict of [true, false]) {
    for (const t of shuffle(withKey)) {
      if (out.length >= count) break;
      if (used.has(t.w)) continue;
      const k = keyOf(t, mode);
      // The match shares the sound; for a rhyme it must not also share the first sound (that is not a rhyme lesson).
      const match = shuffle(withKey).find((m) => m.w !== t.w && (!strict || !used.has(m.w)) && keyOf(m, mode) === k && (mode !== "rhyme" || m.first !== t.first));
      if (!match) continue;
      // Two others that clearly do not share it: another consonant altogether (for a rhyme, not even the last sound); they may repeat across rounds.
      const others = shuffle(withKey).filter((o) => o.w !== t.w && o.w !== match.w && keyOf(o, mode) !== k && consonantOf(o, mode) !== consonantOf(t, mode));
      const pick: SoundWord[] = [];
      for (const o of others) { if (pick.length < 2 && !pick.some((p) => consonantOf(p, mode) === consonantOf(o, mode))) pick.push(o); }
      if (pick.length < 2) continue;
      used.add(t.w); used.add(match.w);
      out.push({ mode, target: t, options: shuffle([match, ...pick]), answer: match.w });
    }
  }
  return out;
}
