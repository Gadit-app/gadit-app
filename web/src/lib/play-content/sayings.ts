/**
 * The hidden saying of an arrowword (הפתגם הנסתר, 2026-12-14, from the scan
 * of nirim4kids.com: their booklet "תשחצונים ופתגמים" ends every puzzle
 * with a saying spelled by its marked squares; Gadi: "תבנה את התשחצים
 * הפתגם הנסתר"). On a medium or hard Hebrew board, when the board's letters
 * allow it, numbered squares spell a well-known saying instead of the
 * hidden word; when it is complete, its meaning shows in simple words.
 *
 * The bank (sayings-he.json) is short and hand-written: sayings Israeli
 * children meet at school (from Pirkei Avot, Kohelet, Mishlei and everyday
 * Hebrew), in the Academy's full spelling, each with a one-line meaning for
 * a child. `b` is the youngest band it suits: g34 for the medium board,
 * every saying for the hard one.
 *
 * Every other UI language whose arrowword is written in letters (2026-12-26):
 * a native bank of the language's own well-known sayings, never translated
 * from Hebrew (scripts/sayings-build.mjs: each one completed blind from its
 * first words and passed by a judge), shipped as
 * /play-content/<lang>/sayings.json and registered here by sayings-remote.ts.
 * sayings-langs.json says, without loading anything, which languages have one,
 * and holds the box's wording in each. A saying's letters are the board's own
 * squares (lib/puzzles/word-search gridLetters: capitals, accents and letter
 * forms as the grid keeps them, a syllable or a letter with its signs in one
 * square), so a square is read as exactly the letter the child typed in it.
 */
import bank from "./sayings-he.json";
import LANGS from "./sayings-langs.json";
import { gridLetters } from "@/lib/puzzles/word-search";

export type Saying = { p: string; m: string; b: "g34" | "g56" };
const SAYINGS = (bank as unknown as { items: Saying[] }).items;

/** The box's wording in a language beyond Hebrew (the Hebrew is in the game). */
export type SayingCopy = { saying: string; sayingLine: string; meaning: string };
const ROWS = (LANGS as unknown as { langs: Record<string, Partial<SayingCopy> & { n?: number }> }).langs;

/** The banks of the other languages, once loaded. */
const OTHER = new Map<string, Saying[]>();

/** Does this language have sayings (without loading anything)? */
export const hasSayings = (lang: string): boolean => lang === "he" || !!ROWS[lang];
/** Are its sayings in memory (Hebrew always)? */
export const sayingsReady = (lang: string): boolean => lang === "he" || OTHER.has(lang);

/** Registers a language's bank (the JSON of /play-content/<lang>/sayings.json); true when it holds sayings. */
export function registerSayings(lang: string, data: unknown): boolean {
  const d = data as { items?: unknown } | null;
  if (lang === "he" || !d || !Array.isArray(d.items)) return false;
  const items = (d.items as Partial<Saying>[]).filter((s): s is Saying =>
    !!s && typeof s.p === "string" && typeof s.m === "string" && !!s.p.trim() && !!s.m.trim() && (s.b === "g34" || s.b === "g56") && sayingLetters(s.p, lang).length > 0);
  if (!items.length) return false;
  OTHER.set(lang, items);
  return true;
}

/** The box's wording in `lang` beyond Hebrew; what is missing stays as the game has it. */
export function sayingCopy(lang: string): Partial<SayingCopy> {
  if (lang === "he") return {};
  const r = ROWS[lang];
  if (!r) return {};
  const out: Partial<SayingCopy> = {};
  if (r.saying) out.saying = r.saying;
  if (r.sayingLine) out.sayingLine = r.sayingLine;
  if (r.meaning) out.meaning = r.meaning;
  return out;
}

const FINAL: Record<string, string> = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
const base = (ch: string) => FINAL[ch] ?? ch;

/**
 * The saying's letters, in reading order, with no spaces or punctuation: Hebrew
 * letter by letter (final forms kept), another language as its grid squares.
 */
export const sayingLetters = (p: string, lang = "he"): string[] => (lang === "he" ? [...p].filter((ch) => /[א-ת]/.test(ch)) : gridLetters(p, lang));
/** The number of letters in each of its words (for the boxes under the board). */
export const sayingGroups = (p: string, lang = "he"): number[] => p.split(/\s+/).map((w) => sayingLetters(w, lang).length).filter((n) => n > 0);

/** The saying as a sentence, for the result screen: its own end mark, else the language's (Thai writes none). */
export function sayingEnd(p: string, lang = "he"): string {
  if (lang === "he") return /[.?!]$/.test(p) ? p : `${p}.`;
  if (/[.?!;:…。！？؟।॥።፧]$/.test(p) || lang === "th") return p;
  return `${p}${lang === "am" ? "።" : lang === "hi" || lang === "bn" ? "।" : "."}`;
}

/** The sayings a board of this level may hide (medium: the simpler ones). */
export const sayingsFor = (level: "easy" | "medium" | "hard", lang = "he"): Saying[] => {
  const all = lang === "he" ? SAYINGS : OTHER.get(lang) ?? [];
  return level === "hard" ? all : level === "medium" ? all.filter((s) => s.b === "g34") : [];
};

/**
 * A saying whose letters can each be read from a different square of the
 * board, and those squares in reading order. `cells` are the board's letter
 * squares (each once) with their letter; `seed` (from the board) orders the
 * list, so the same board always hides the same saying. `lang` is the board's
 * language: Hebrew reads a final letter as its regular one; another language
 * matches its grid squares exactly.
 */
export function placeSaying(cells: Array<{ k: string; ch: string }>, level: "easy" | "medium" | "hard", seed: number, lang = "he"): { saying: Saying; cells: string[] } | null {
  // The board's own order of the list (QA 2026-12-14: walking the list from one point gave the same few short
  // sayings again and again); a hard board tries the harder sayings first.
  const hash = (i: number) => { let h = Math.imul((i + 1) ^ Math.imul(seed, 0x9e3779b1), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; };
  const mix = (a: Saying[]) => a.map((s, i) => ({ s, r: hash(i) })).sort((x, y) => x.r - y.r).map((x) => x.s);
  const all = sayingsFor(level, lang);
  const list = level === "hard" ? [...mix(all.filter((s) => s.b === "g56")), ...mix(all.filter((s) => s.b === "g34"))] : mix(all);
  if (!list.length) return null;
  const key = lang === "he" ? base : (ch: string) => ch;
  const count = new Map<string, number>();
  for (const c of cells) count.set(key(c.ch), (count.get(key(c.ch)) ?? 0) + 1);
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    const letters = sayingLetters(s.p, lang).map(key);
    const need = new Map<string, number>();
    for (const ch of letters) need.set(ch, (need.get(ch) ?? 0) + 1);
    if ([...need].some(([ch, n]) => (count.get(ch) ?? 0) < n)) continue;
    // Spread the squares over the board: each letter takes the square of its kind that comes next in a stride.
    const used = new Set<string>();
    const out: string[] = [];
    for (const ch of letters) {
      const pool = cells.filter((x) => key(x.ch) === ch && !used.has(x.k));
      const pick = pool[(out.length * 7 + seed) % pool.length];
      used.add(pick.k);
      out.push(pick.k);
    }
    return { saying: s, cells: out };
  }
  return null;
}
