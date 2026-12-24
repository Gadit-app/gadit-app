/**
 * Word-search (תפזורת) grids, in any language whose words are written in
 * letters (Gadi 2026-11-11, an idea that started with Osher wanting to do a
 * crossword; every UI language since 2026-12-24).
 *
 * Words are hidden in straight lines; in Hebrew, Arabic and Persian a word
 * reads right to left, so its "forward" directions run leftwards. Words may
 * share a letter where they cross. The rest of the grid is filled with
 * letters that look like the words' own, so a hidden word does not stand out.
 *
 * A grid cell holds one letter as the eye sees it (a grapheme: Hindi कि,
 * Thai น้ำ, Korean 고 stay whole). Japanese and Chinese are written in
 * characters, not letters, and get no grid (as the letter games, lib/world/letters.ts).
 */

export type Cell = [row: number, col: number];
export type PlacedWord = { word: string; cells: Cell[] };
export type WordSearch = { size: number; grid: string[][]; placed: PlacedWord[] };

const HEBREW_LETTERS = "אבגדהוזחטיכלמנסעפצקרשת".split("");
const ENGLISH_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const ARABIC_LETTERS = "ابتثجحخدذرزسشصضطظعغفقكلمنهوي".split("");
const PERSIAN_LETTERS = "ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی".split("");
const NIQQUD = /[\u0591-\u05C7]/g;
/** Arabic vowel signs and the stretching tatweel: not letters of the grid. */
const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
/** Joiners (Persian half-space and the like) sit between letters, never in a cell. */
const JOINERS = /[\u200B-\u200D\u2060\uFEFF]/g;

/** UI languages with no letter grid (characters, not letters). */
export const NO_GRID_LANGS = new Set(["ja", "zh-CN", "zh-TW", "zh"]);
/** Can the puzzles be played in this language? */
export const gridLangOk = (lang: string) => !NO_GRID_LANGS.has(lang);
/** The /play games built on a letter grid; their cards are not offered where there is none.
 *  The translation word search is not one of them (2026-12-25): its grid is English in every
 *  interface language, so Japanese and Chinese play it too. */
const GRID_GAMES = new Set(["wordsearch", "crossword", "arrowword"]);
export const gridGameHidden = (game: string, lang: string) => GRID_GAMES.has(game) && !gridLangOk(lang);
/** Grids that read right to left. */
export const RTL_GRID = new Set(["he", "ar", "fa", "yi"]);

const seg = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

/** One grapheme per item; without Intl.Segmenter, combining marks stay with their letter. */
export function graphemes(s: string): string[] {
  if (seg) return Array.from(seg.segment(s), (x) => x.segment);
  const out: string[] = [];
  for (const ch of s) {
    if (out.length && /[\p{M}]/u.test(ch)) out[out.length - 1] += ch; else out.push(ch);
  }
  return out;
}

/** The grid's language from the legacy flag: true is Hebrew, false English. */
const langOf = (l: string | boolean) => (l === true ? "he" : l === false ? "en" : l);

/**
 * The letters of a word as grid cells. `lang` is the word's language (or,
 * as before 2026-12-24, true for Hebrew and false for English). Hebrew: no
 * vowel signs, final letters kept; English: capitals A to Z; Arabic and
 * Persian: no vowel signs; every other language: capitals where the script
 * has them (by the language's own rules: Turkish İ, Greek without accents,
 * German ß as SS), one grapheme per cell, letters only.
 */
export function gridLetters(word: string, lang: string | boolean): string[] {
  const l = langOf(lang);
  if (l === "he" || l === "yi") return [...word.normalize("NFC").replace(NIQQUD, "")].filter((ch) => /[א-ת]/.test(ch));
  if (l === "en") return [...word.toUpperCase()].filter((ch) => /[A-Z]/.test(ch));
  let w = word.normalize("NFC").replace(JOINERS, "");
  if (l === "ar" || l === "fa") w = w.replace(TASHKEEL, "");
  else { try { w = w.toLocaleUpperCase(l); } catch { w = w.toUpperCase(); } }
  return graphemes(w.normalize("NFC")).filter((g) => /^\p{L}/u.test(g));
}

/** Scripts whose cells hold whole syllables (Korean blocks, Amharic syllables, Hindi and Bengali
 *  joined letters): their words are short in cells, so two cells make a word there. */
const SYLLABLE_GRID = new Set(["ko", "am", "hi", "bn"]);
/** The fewest cells of a word in a puzzle of this language. */
export const minLetters = (lang: string) => (SYLLABLE_GRID.has(lang) ? 2 : 3);
/** Is this a language whose words cross rarely (cells are syllables, or the letters many)? Its puzzles get more words to choose from. */
export const sparseGrid = (lang: string) => lang !== "he" && lang !== "en";

/** A word that can go in a grid: one word, letters (and their marks) only. */
export function gridWord(word: string): boolean {
  return /^[\p{L}\p{M}\u0591-\u05C7\u200C\u200D]+$/u.test(word.trim());
}

/** Fill letters for a grid of this language: the alphabet where it is built in, else none (the words' own letters fill). */
function alphabetOf(lang: string): string[] {
  if (lang === "he" || lang === "yi") return HEBREW_LETTERS;
  if (lang === "en") return ENGLISH_LETTERS;
  if (lang === "ar") return ARABIC_LETTERS;
  if (lang === "fa") return PERSIAN_LETTERS;
  return [];
}

/** Reading-direction steps: [dRow, dCol]. Hebrew reads leftwards. */
function directions(rtl: boolean, backwards: boolean): Cell[] {
  const across = rtl ? -1 : 1;
  const fwd: Cell[] = [[0, across], [1, 0], [1, across]];
  if (!backwards) return fwd;
  return [...fwd, [0, -across], [-1, 0], [-1, -across], [1, -across], [-1, across]];
}

const rnd = (n: number) => Math.floor(Math.random() * n);

/**
 * Hides as many of `words` as fit (longest first) in a size×size grid.
 * `words` are plain strings; letters are taken with gridLetters(). Returns
 * the grid and where each hidden word is; words that did not fit are left out.
 */
export function makeWordSearch(words: string[], size: number, opts: { rtl: boolean; backwards: boolean; lang?: string; alphabet?: string[] }): WordSearch {
  const lang = opts.lang ?? (opts.rtl ? "he" : "en");
  const dirs = directions(opts.rtl, opts.backwards);
  const grid: string[][] = Array.from({ length: size }, () => Array<string>(size).fill(""));
  const placed: PlacedWord[] = [];
  const items = words
    .map((w) => ({ word: w, letters: gridLetters(w, lang) }))
    .filter((x) => x.letters.length >= 2 && x.letters.length <= size)
    .sort((a, b) => b.letters.length - a.letters.length);

  for (const it of items) {
    let done = false;
    for (let attempt = 0; attempt < 200 && !done; attempt++) {
      const [dr, dc] = dirs[rnd(dirs.length)];
      const n = it.letters.length;
      const r0 = rnd(size), c0 = rnd(size);
      const rEnd = r0 + dr * (n - 1), cEnd = c0 + dc * (n - 1);
      if (rEnd < 0 || rEnd >= size || cEnd < 0 || cEnd >= size) continue;
      const cells: Cell[] = [];
      let ok = true, overlaps = 0;
      for (let k = 0; k < n; k++) {
        const r = r0 + dr * k, c = c0 + dc * k;
        const cur = grid[r][c];
        if (cur && cur !== it.letters[k]) { ok = false; break; }
        if (cur) overlaps++;
        cells.push([r, c]);
      }
      if (!ok || overlaps === n) continue; // a word fully on top of another is not hidden
      for (let k = 0; k < n; k++) grid[cells[k][0]][cells[k][1]] = it.letters[k];
      placed.push({ word: it.word, cells });
      done = true;
    }
  }
  // Fill: mostly the words' own letters, with the alphabet mixed in (for the languages
  // with no built-in alphabet, the letters of that language's word bank, from the caller).
  const alphabet = opts.alphabet?.length ? opts.alphabet : alphabetOf(lang);
  const own = placed.flatMap((p) => gridLetters(p.word, lang)).filter((ch) => !/[ךםןףץ]/.test(ch));
  const pool = [...own, ...own, ...alphabet];
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (!grid[r][c]) grid[r][c] = pool[rnd(pool.length)];
  return { size, grid, placed };
}

/** The straight line of cells from a to b, or null when they are not aligned. */
export function lineBetween(a: Cell, b: Cell): Cell[] | null {
  const dr = Math.sign(b[0] - a[0]), dc = Math.sign(b[1] - a[1]);
  const len = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
  if (dr !== 0 && dc !== 0 && Math.abs(b[0] - a[0]) !== Math.abs(b[1] - a[1])) return null;
  const out: Cell[] = [];
  for (let k = 0; k <= len; k++) out.push([a[0] + dr * k, a[1] + dc * k]);
  return out;
}

const key = (cells: Cell[]) => cells.map((c) => `${c[0]},${c[1]}`).join("|");

/**
 * The hidden word whose cells are exactly this line (either way round), or null.
 * With the grid, also a hidden word that the line spells somewhere else (the fill letters
 * and the other words can spell it a second time); it comes back with the cells of the line.
 */
export function matchLine(cells: Cell[], placed: PlacedWord[], grid?: string[][]): PlacedWord | null {
  const k = key(cells), kr = key(cells.slice().reverse());
  const exact = placed.find((p) => { const pk = key(p.cells); return pk === k || pk === kr; });
  if (exact || !grid) return exact ?? null;
  const read = (cs: Cell[]) => cs.map(([r, c]) => grid[r][c]).join("|");
  const s = read(cells), sr = read(cells.slice().reverse());
  const twin = placed.find((p) => { const ps = read(p.cells); return ps === s || ps === sr; });
  return twin ? { word: twin.word, cells } : null;
}
