/**
 * Sequence memory (זוכרים את הרצף, game id "echo", 2026-12-13, wave 5, from a
 * teacher's lesson on duplication, שכפול: the child repeats exactly what they
 * saw and heard, and a daily memory sequence is the first exercise).
 *
 * Pure logic, no React: the four tiles of each mode, how a sequence grows,
 * how a tap is judged and how fast a sequence is shown. The board is
 * components/play/GameEcho.tsx.
 *
 * "tones": four picture tiles from the sound games' bank (sounds-he.json,
 * house-style pictures), each with its own note. The notes go up as the
 * animal gets smaller (the elephant lowest, the bird highest) and all come
 * from one major pentatonic chord, so any order sounds pleasant.
 *
 * "syllables": one letter with four vowels (kamatz, hiriq, holam male,
 * shuruk), shown large and said aloud; every game draws a letter from a short
 * list of letters that are easy to hear. ד and ג carry the dagesh a word
 * opens with (as in דָּג, גַּג), and בּ is the strong one. The marks are put in
 * the bank's order (NFC: the vowel, then the dagesh or the shin dot).
 *
 * Every other interface language (2026-12-25): "tones" as it is (pictures
 * and notes need no language), and "syllables" from the syllables of that
 * language's sound-games bank (`sy` in public/play-content/<lang>/sounds.json,
 * registered by sounds-remote.ts): four short, common syllables that each
 * start with another letter, so no two sound alike. Persian has no split.
 */
import { soundBankWords } from "./sounds";

export type EchoMode = "tones" | "syllables";
export const ECHO_MODES: EchoMode[] = ["tones", "syllables"];
/** The longest sequence; repeating it ends the game. */
export const ECHO_CAP = 20;
export const TILES = 4;

/** A picture tile: the bank word (w, en as in sounds-he.json) and a picture while the real one loads. */
export type PictureTile = { w: string; en: string; emoji: string };
export const PICTURE_TILES: PictureTile[] = [
  { w: "פיל", en: "elephant", emoji: "🐘" },
  { w: "כלב", en: "dog", emoji: "🐶" },
  { w: "חתול", en: "cat", emoji: "🐱" },
  { w: "ציפור", en: "bird", emoji: "🐦" },
];
/** One note per tile (G4, C5, E5, G5): high enough for a phone speaker, far enough apart to tell. */
export const TONE_HZ: number[] = [392.0, 523.25, 659.25, 783.99];

const KAMATZ = "ָ";
const HIRIQ = "ִ";
const HOLAM = "ֹ";
const DAGESH = "ּ";
const SHIN_DOT = "ׁ";
const VAV = "ו";
const YOD = "י";

/** The letters a game can draw, each with its own dot when it has one. */
export const ECHO_LETTERS: string[] = ["מ", "ל", "ס", "נ", "ר", "ד" + DAGESH, "ג" + DAGESH, "ש" + SHIN_DOT, "ב" + DAGESH];

export type Vowel = "a" | "i" | "o" | "u";
/** `shown` is on the tile; `spoken` is what the voice is asked to say. */
export type SyllableTile = { vowel: Vowel; shown: string; spoken: string };

/**
 * The four syllables of one letter: מָ מִ מוֹ מוּ. A lone hiriq is said through
 * its full spelling (מִי), the way the syllable game says צִ as צִי: alone, the
 * voice may swallow a short i. It sounds the same.
 */
export function syllableSet(letter: string): SyllableTile[] {
  const nfc = (s: string) => s.normalize("NFC");
  const a = nfc(letter + KAMATZ);
  const i = nfc(letter + HIRIQ);
  const o = nfc(letter + VAV + HOLAM);
  const u = nfc(letter + VAV + DAGESH);
  return [
    { vowel: "a", shown: a, spoken: a },
    { vowel: "i", shown: i, spoken: i + YOD },
    { vowel: "o", shown: o, spoken: o },
    { vowel: "u", shown: u, spoken: u },
  ];
}

const seg = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
const graphemesOf = (s: string): string[] => (seg ? Array.from(seg.segment(s), (x) => x.segment) : [...s]);
const POOLS = new Map<string, string[]>();
/**
 * The short syllables of `lang`'s sound bank, the most common first: one to
 * three letters as the eye sees them (a kana, a Hangul block, a Chinese
 * character, "ma", "kvě"), letters and their marks only. Empty before the
 * bank is registered, and for a bank with no syllables.
 */
export function syllablePool(lang: string): string[] {
  const hit = POOLS.get(lang);
  if (hit) return hit;
  const n = new Map<string, number>();
  for (const w of soundBankWords(lang)) {
    for (const raw of w.sy ?? []) {
      // In lower case: a German noun's "Ge" is the syllable "ge".
      let sy = raw.normalize("NFC").trim();
      try { sy = sy.toLocaleLowerCase(lang); } catch { sy = sy.toLowerCase(); }
      const g = graphemesOf(sy);
      if (!sy || g.length > 3 || !/^[\p{L}\p{M}]+$/u.test(sy)) continue;
      n.set(sy, (n.get(sy) ?? 0) + 1);
    }
  }
  const out = [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length).map(([sy]) => sy);
  if (out.length) POOLS.set(lang, out);
  return out;
}
/** The 24 most common syllables a game draws from, four that start with four different letters. */
const TOP = 24;
const firstOf = (sy: string) => graphemesOf(sy.toLowerCase())[0] ?? sy;
/** Whether `lang` (not Hebrew) has four syllables for the "syllables" mode (after its bank is registered). */
export const hasOtherSyllables = (lang: string): boolean => new Set(syllablePool(lang).slice(0, TOP).map(firstOf)).size >= TILES;
/**
 * Four tiles for a game beyond Hebrew: common syllables of the language, each
 * starting with another letter, and not the same four as the game before when
 * there is a choice. `vowel` is only the tile's position here (a React key).
 * Null when the language has too few.
 */
export function otherSyllableSet(lang: string, prev?: string | null, rand: () => number = Math.random): SyllableTile[] | null {
  const pool = syllablePool(lang).slice(0, TOP);
  const keys: Vowel[] = ["a", "i", "o", "u"];
  for (let attempt = 0; attempt < 12; attempt++) {
    const picked: string[] = [];
    const firsts = new Set<string>();
    const order = [...pool];
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const sy of order) {
      if (picked.length >= TILES) break;
      const f = firstOf(sy);
      if (firsts.has(f)) continue;
      firsts.add(f); picked.push(sy);
    }
    if (picked.length < TILES) return null;
    if (picked.join("|") === prev && attempt < 11) continue;
    return picked.map((sy, k) => ({ vowel: keys[k], shown: sy, spoken: sy }));
  }
  return null;
}

/** A letter for a new game, never the one just played when there is a choice. */
export function pickLetter(prev?: string | null, rand: () => number = Math.random): string {
  const pool = ECHO_LETTERS.filter((l) => l !== prev);
  const from = pool.length ? pool : ECHO_LETTERS;
  return from[Math.min(from.length - 1, Math.floor(rand() * from.length))];
}

/** A random tile, 0 to 3. */
export function randomTile(rand: () => number = Math.random): number {
  return Math.min(TILES - 1, Math.max(0, Math.floor(rand() * TILES)));
}
/** A new game opens with one step. */
export function firstSequence(rand: () => number = Math.random): number[] {
  return [randomTile(rand)];
}
/** After a correct repeat: the old steps stay, one new random step is added (never past the cap). */
export function growSequence(seq: readonly number[], rand: () => number = Math.random): number[] {
  return seq.length >= ECHO_CAP ? [...seq] : [...seq, randomTile(rand)];
}

export type TapResult = "next" | "done" | "wrong";
/** A tap on `tile` while the child is at step `pos` of `seq`. */
export function judgeTap(seq: readonly number[], pos: number, tile: number): TapResult {
  if (pos < 0 || pos >= seq.length || seq[pos] !== tile) return "wrong";
  return pos + 1 >= seq.length ? "done" : "next";
}

/**
 * How a sequence is shown, in ms: `lead` before the first step, each step lit
 * for `on`, and `gap` dark between two steps. Slower at the start (650 lit,
 * 250 dark) and a little faster as it grows, never below 380 lit. A syllable
 * has to be heard to its end, so the syllables never go below 520.
 */
export type StepTiming = { lead: number; on: number; gap: number };
const SPEED: Record<EchoMode, { on: number; onMin: number; onStep: number; gap: number; gapMin: number; gapStep: number }> = {
  tones: { on: 650, onMin: 380, onStep: 20, gap: 250, gapMin: 150, gapStep: 6 },
  syllables: { on: 650, onMin: 520, onStep: 10, gap: 250, gapMin: 200, gapStep: 4 },
};
export const LEAD_MS = 650;
export function stepTiming(length: number, mode: EchoMode): StepTiming {
  const s = SPEED[mode];
  const k = Math.max(0, Math.min(ECHO_CAP, Math.floor(length) || 1) - 1);
  return { lead: LEAD_MS, on: Math.max(s.onMin, s.on - s.onStep * k), gap: Math.max(s.gapMin, s.gap - s.gapStep * k) };
}

/** The other waits of a game, in ms. */
export const ECHO_WAIT = {
  /** After a correct repeat, before the longer sequence. */
  correct: 1000,
  /** After a first wrong tap, before the same sequence is shown again. */
  again: 1200,
  /** After the second wrong tap: the right tile glows, then the result. */
  end: 1500,
  /** How long a tapped tile stays lit. */
  flash: 280,
  /** The syllables: after the voice answered, before the first sequence. */
  settle: 500,
  /** The syllables: the longest wait for the voice before playing with notes. */
  probe: 8000,
} as const;
