/**
 * Guide words (מילים מנחות, 2026-12-13, wave 4, from a teacher's lesson on
 * using a dictionary). Words in a dictionary stand in the order of the
 * alef-bet; when two words start with the same letter the second letter
 * decides, and when the first two are the same the third decides. At the top
 * of each page there are two guide words: the one on the right is the first
 * word on the page, the one on the left is the last, so a glance tells if the
 * word we want is on this page.
 *
 * A session is 9 rounds, rising: 5 "which comes first" (2 where the first
 * letters differ, 2 where the second letter decides, 1 where the third does),
 * 3 dictionary pages (before this page, on it, or after it), and 1 sort of
 * four words. No word comes twice in a session.
 *
 * The words are the sound games' bank (sounds-he.json: concrete children's
 * words, niqqud checked against Dicta); only words written with Hebrew letters
 * alone are used. Order is by `w`; `nq` is for the voice. Pure functions, no
 * React; `rand` can be passed in so a check can run many sessions.
 *
 * Every other interface language with an alphabetical dictionary (2026-12-24,
 * "every game in every language"): the words are that language's sound bank
 * (lib/play-content/sounds.ts, registered from /play-content/<lang>/sounds.json),
 * one word of letters only. A letter is a grapheme (Intl.Segmenter); two
 * letters are the same when the language's collation says so at base level
 * (e and é in French, H and h in German), and the alphabet is the bank's
 * letters in the language's collation order. A pair of words is used only when
 * letter-by-letter order agrees with the language's own collation of the whole
 * words, so a letter the language sorts on its own (Czech ch, Hungarian sz,
 * Danish aa, Filipino ng, Vietnamese ch and nh) never makes a wrong explanation; words with such
 * letters are left out altogether. Japanese, Chinese and Thai (no letter-by-
 * letter alphabetical order a child is taught this way) have no guide words.
 */
import bank from "./sounds-he.json";
import { soundBankWords } from "./sounds";

export type GuideWord = { w: string; nq: string; en: string };
/** Two words; `answer` comes first in the dictionary. `at` is where they part
 *  (0 = first letter) and `letters` the two letters there, the earlier first. */
export type FirstRound = { kind: "first"; options: [GuideWord, GuideWord]; answer: string; later: string; at: number; letters: [string, string] };
export type PageOutcome = "before" | "here" | "after";
/** A dictionary page from `first` (right guide word) to `last` (left guide word). */
export type PageRound = { kind: "page"; target: GuideWord; first: GuideWord; last: GuideWord; answer: PageOutcome };
/** Four words as shown (`words`) and in dictionary order (`order`, by `w`). */
export type SortRound = { kind: "sort"; words: GuideWord[]; order: string[] };
export type GuideRound = FirstRound | PageRound | SortRound;
type Rand = () => number;

const ALEF_BET = "אבגדהוזחטיכלמנסעפצקרשת";
const FINAL: Record<string, string> = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };

/** A final form as its regular letter (ך is כ in the dictionary). */
export const plainLetter = (ch: string): string => FINAL[ch] ?? ch;
export const isFinalForm = (ch: string): boolean => ch in FINAL;
/** Hebrew letters only: no geresh, quotes, spaces or hyphens. */
export const isPureHebrew = (w: string): boolean => /^[א-ת]+$/.test(w);
const heRank = (ch: string): number => ALEF_BET.indexOf(plainLetter(ch));

/** Dictionary order (Hebrew): letter by letter, final forms as regular letters; a word
 *  that is the start of another comes first. Below 0 when `a` comes first. */
export function dictCompare(a: string, b: string): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const d = heRank(a[i]) - heRank(b[i]);
    if (d) return d;
  }
  return a.length - b.length;
}

/** Where two Hebrew words part: the index of the first letter that differs; or, when
 *  one word is the start of the other, `prefix` (at = the shorter length).
 *  Null for the same word. */
export function decider(a: string, b: string): { at: number; prefix: boolean } | null {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (heRank(a[i]) !== heRank(b[i])) return { at: i, prefix: false };
  return a.length === b.length ? null : { at: n, prefix: true };
}

/** The interface languages with no guide words (no letter-by-letter alphabetical order taught this way). */
export const NO_GUIDE_LANGS = new Set(["ja", "zh-CN", "zh-TW", "th"]);
/** Letters some languages sort as one letter of their own: words with them are left out. */
const OWN_LETTERS: Record<string, RegExp> = {
  cs: /ch/i, sk: /ch|dz|dž/i, hu: /cs|dz|gy|ly|ny|sz|ty|zs/i, da: /aa/i, fil: /ng/i, nl: /ij/i,
  // Vietnamese dictionaries give these their own sections (ch after c, nh after ng).
  vi: /ch|gh|gi|kh|ng|nh|ph|qu|th|tr/i,
};
// Letters a Hebrew child can mix up at a glance: a pair parting on one of these makes the child look.
const LOOKALIKE_HE = ["בכ", "בפ", "כפ", "דר", "הח", "חת", "הת", "וז", "וי", "זי", "גנ", "טמ", "סט", "עצ", "שע"];
const LOOKALIKE_LATIN = ["bd", "pq", "mn", "nu", "il", "ce", "ao", "hn", "vw"];

/** A word in the bank with its letters. */
type Entry = GuideWord & { g: string[] };
type Pair = { a: Entry; b: Entry; at: number; score: number };
type Lang = {
  words: Entry[];
  /** The place of a letter in the alphabet (the same number for letters that count as one). */
  rank: (ch: string) => number;
  /** The letter as the explanation names it. */
  plain: (ch: string) => string;
  /** Not to be the deciding letter (Hebrew final forms). */
  noDecide: (ch: string) => boolean;
  lookalike: (x: string, y: string) => boolean;
  /** Whether the letter-by-letter order of two words is the language's own order of them. */
  agrees: (a: Entry, b: Entry) => boolean;
  pairs: Pair[] | null;
};

const LANGS = new Map<string, Lang>();
const segmenters = new Map<string, Intl.Segmenter>();
/** The letters of a word (graphemes; one code point each in Hebrew). */
export function wordLetters(w: string, lang: string = "he"): string[] {
  if (lang === "he") return [...w];
  let s = segmenters.get(lang);
  if (!s) {
    try { s = new Intl.Segmenter(lang, { granularity: "grapheme" }); } catch { s = new Intl.Segmenter(undefined, { granularity: "grapheme" }); }
    segmenters.set(lang, s);
  }
  return [...s.segment(w)].map((x) => x.segment);
}

function hebrew(): Lang {
  const seen = new Set<string>();
  const words: Entry[] = [];
  for (const x of bank as Array<{ w: string; nq: string; en: string }>) {
    if (!isPureHebrew(x.w) || !x.nq || seen.has(x.w)) continue;
    seen.add(x.w);
    words.push({ w: x.w, nq: x.nq, en: x.en, g: [...x.w] });
  }
  return {
    words, rank: heRank, plain: plainLetter, noDecide: isFinalForm,
    lookalike: (x, y) => LOOKALIKE_HE.some((p) => (p[0] === x && p[1] === y) || (p[0] === y && p[1] === x)),
    agrees: () => true, pairs: null,
  };
}

function other(lang: string): Lang | null {
  if (NO_GUIDE_LANGS.has(lang)) return null;
  let coll: Intl.Collator;
  try { coll = new Intl.Collator(lang, { sensitivity: "base", usage: "sort" }); } catch { return null; }
  const own = OWN_LETTERS[lang];
  const seen = new Set<string>();
  const words: Entry[] = [];
  for (const x of soundBankWords(lang)) {
    const w = x.w.trim();
    if (!/^\p{L}[\p{L}\p{M}]*$/u.test(w) || (own && own.test(w))) continue;
    const key = w.toLocaleLowerCase(lang);
    if (seen.has(key)) continue;
    seen.add(key);
    words.push({ w, nq: x.nq || w, en: x.en, g: wordLetters(w, lang) });
  }
  if (!words.length) return null;
  // The alphabet: the bank's letters in the language's order, letters the collation counts as one sharing a place.
  const letters = [...new Set(words.flatMap((e) => e.g))].sort((p, q) => coll.compare(p, q));
  const place = new Map<string, number>();
  let n = -1, prev = "";
  for (const ch of letters) { if (n < 0 || coll.compare(prev, ch) !== 0) n++; place.set(ch, n); prev = ch; }
  const rank = (ch: string) => place.get(ch) ?? -1;
  const latin = /\p{Script=Latin}/u.test(words[0].w);
  const byLetters = (a: Entry, b: Entry) => {
    const m = Math.min(a.g.length, b.g.length);
    for (let i = 0; i < m; i++) { const d = rank(a.g[i]) - rank(b.g[i]); if (d) return d; }
    return a.g.length - b.g.length;
  };
  const fold = (ch: string) => ch.toLocaleLowerCase(lang).normalize("NFD").replace(/\p{M}/gu, "");
  return {
    words, rank, plain: (ch) => ch, noDecide: () => false,
    lookalike: (x, y) => latin && LOOKALIKE_LATIN.some((p) => (p[0] === fold(x) && p[1] === fold(y)) || (p[0] === fold(y) && p[1] === fold(x))),
    agrees: (a, b) => Math.sign(byLetters(a, b)) === Math.sign(coll.compare(a.w, b.w)),
    pairs: null,
  };
}

function langOf(lang: string): Lang | null {
  const hit = LANGS.get(lang);
  if (hit && (lang === "he" || hit.words.length)) return hit;
  const made = lang === "he" ? hebrew() : other(lang);
  if (made) LANGS.set(lang, made);
  return made;
}

/** The words the game may use in `lang`. */
export const guideBankWords = (lang: string = "he"): GuideWord[] => (langOf(lang)?.words ?? []).map(({ w, nq, en }) => ({ w, nq, en }));

const shuffle = <T,>(a: readonly T[], rand: Rand): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};

function partsOf(L: Lang, a: Entry, b: Entry): { at: number; prefix: boolean } | null {
  const n = Math.min(a.g.length, b.g.length);
  for (let i = 0; i < n; i++) if (L.rank(a.g[i]) !== L.rank(b.g[i])) return { at: i, prefix: false };
  return a.g.length === b.g.length ? null : { at: n, prefix: true };
}
const cmp = (L: Lang, a: Entry, b: Entry): number => {
  const n = Math.min(a.g.length, b.g.length);
  for (let i = 0; i < n; i++) { const d = L.rank(a.g[i]) - L.rank(b.g[i]); if (d) return d; }
  return a.g.length - b.g.length;
};

/** The lesson covers the first three letters: a pair that parts later, or
 *  where one word is the start of the other, is left out of every round; so is
 *  a pair whose order by letters is not the language's own. */
const taught = (L: Lang, a: Entry, b: Entry): boolean => {
  const d = partsOf(L, a, b);
  return !!d && !d.prefix && d.at <= 2 && L.agrees(a, b);
};
const firstRank = (L: Lang, g: Entry): number => L.rank(g.g[0]);

/** How alike two words look around the letter that decides (higher = closer). */
function closeness(L: Lang, a: Entry, b: Entry, at: number): number {
  const x = L.plain(a.g[at]), y = L.plain(b.g[at]);
  let s = 0;
  if (L.lookalike(x, y)) s += 2;
  if (Math.abs(L.rank(x) - L.rank(y)) <= 2) s += 1;
  if (a.g.length === b.g.length) s += 1;
  if (at === 0 && a.g.length > 1 && b.g.length > 1 && L.rank(a.g[1]) === L.rank(b.g[1])) s += 1;
  return s;
}

/** The least closeness a pair needs, by where it parts: two words that part at
 *  the first letter are many and mostly unalike, so only close ones are drawn;
 *  third-letter pairs are few and all are used. */
const MIN_CLOSE = [2, 1, 0];
/** Every pair for a "which comes first" round: parts at letter 1, 2 or 3, and
 *  the deciding letter is not a final form in either word (the explanation
 *  names that letter, and ץ named as צ would puzzle a child). */
function firstPairs(L: Lang): Pair[] {
  if (L.pairs) return L.pairs;
  const out: Pair[] = [];
  const W = L.words;
  for (let i = 0; i < W.length; i++) {
    for (let j = i + 1; j < W.length; j++) {
      const a = W[i], b = W[j];
      const d = partsOf(L, a, b);
      if (!d || d.prefix || d.at > 2 || !L.agrees(a, b)) continue;
      if (L.noDecide(a.g[d.at]) || L.noDecide(b.g[d.at])) continue;
      out.push({ a, b, at: d.at, score: closeness(L, a, b, d.at) });
    }
  }
  L.pairs = out;
  return out;
}

const plainWord = ({ w, nq, en }: Entry): GuideWord => ({ w, nq, en });

function firstRound(L: Lang, at: number, used: Set<string>, rand: Rand): FirstRound | null {
  const free = firstPairs(L).filter((p) => p.at === at && !used.has(p.a.w) && !used.has(p.b.w));
  const close = free.filter((p) => p.score >= (MIN_CLOSE[at] ?? 0));
  const cands = close.length ? close : free;
  if (!cands.length) return null;
  // Pairs that look alike are drawn more often, so the child has to read the letters.
  const weight = (p: Pair) => 1 + p.score * p.score;
  let r = rand() * cands.reduce((s, p) => s + weight(p), 0);
  let p = cands[cands.length - 1];
  for (const c of cands) { r -= weight(c); if (r < 0) { p = c; break; } }
  used.add(p.a.w); used.add(p.b.w);
  const [early, late] = cmp(L, p.a, p.b) < 0 ? [p.a, p.b] : [p.b, p.a];
  return {
    kind: "first",
    options: rand() < 0.5 ? [plainWord(early), plainWord(late)] : [plainWord(late), plainWord(early)],
    answer: early.w,
    later: late.w,
    at,
    letters: [L.plain(early.g[at]), L.plain(late.g[at])],
  };
}

/**
 * A page whose guide words are close (their first letters the same or next to
 * each other in the alef-bet). In the strict pass the word to find starts with
 * the same letter as the guide word it is measured against, so the child has
 * to look past the first letter; the relaxed pass allows the next letter.
 */
function pageRound(L: Lang, outcome: PageOutcome, used: Set<string>, rand: Rand, strict: boolean): PageRound | null {
  const free = L.words.filter((x) => !used.has(x.w));
  const near = (t: Entry, g: Entry) => (strict ? firstRank(L, t) === firstRank(L, g) : Math.abs(firstRank(L, t) - firstRank(L, g)) <= 1);
  for (const f of shuffle(free, rand)) {
    const lasts = shuffle(free.filter((l) => cmp(L, f, l) < 0 && Math.abs(firstRank(L, l) - firstRank(L, f)) <= 1 && taught(L, f, l)), rand);
    for (const l of lasts) {
      const targets = free.filter((t) => {
        if (t === f || t === l || !taught(L, t, f) || !taught(L, t, l)) return false;
        if (outcome === "here") return cmp(L, f, t) < 0 && cmp(L, t, l) < 0 && (near(t, f) || near(t, l));
        if (outcome === "before") return cmp(L, t, f) < 0 && near(t, f);
        return cmp(L, l, t) < 0 && near(t, l);
      });
      if (!targets.length) continue;
      const t = targets[Math.floor(rand() * targets.length)];
      used.add(f.w); used.add(l.w); used.add(t.w);
      return { kind: "page", target: plainWord(t), first: plainWord(f), last: plainWord(l), answer: outcome };
    }
  }
  return null;
}

/** Three page outcomes for a session: always one "here", never all the same. */
function pageOutcomes(rand: Rand): PageOutcome[] {
  const all: PageOutcome[] = ["before", "here", "after"];
  for (let k = 0; k < 20; k++) {
    const o: PageOutcome[] = ["here", all[Math.floor(rand() * 3)], all[Math.floor(rand() * 3)]];
    if (new Set(o).size >= 2) return shuffle(o, rand);
  }
  return shuffle(all, rand);
}

/**
 * Four words to sort. At least two start with the same letter; every two of
 * them part within the first three letters; in the strict pass their first
 * letters lie within four places of the alef-bet, so they look related.
 */
function sortRound(L: Lang, used: Set<string>, rand: Rand, strict: boolean): SortRound | null {
  const free = L.words.filter((x) => !used.has(x.w));
  for (const a of shuffle(free, rand)) {
    const pool = shuffle(free.filter((x) => x !== a && taught(L, x, a) && (!strict || Math.abs(firstRank(L, x) - firstRank(L, a)) <= 3)), rand);
    const twin = pool.find((x) => firstRank(L, x) === firstRank(L, a));
    if (!twin) continue;
    const pick = [a, twin];
    for (const x of pool) {
      if (pick.length >= 4) break;
      if (pick.includes(x) || !pick.every((p) => taught(L, p, x))) continue;
      if (strict) {
        const rs = [...pick, x].map((e) => firstRank(L, e));
        if (Math.max(...rs) - Math.min(...rs) > 3) continue;
      }
      pick.push(x);
    }
    if (pick.length < 4) continue;
    const order = [...pick].sort((p, q) => cmp(L, p, q)).map((p) => p.w);
    let words = shuffle(pick, rand);
    // Never shown already in order.
    for (let k = 0; k < 10 && words.every((p, i) => p.w === order[i]); k++) words = shuffle(pick, rand);
    if (words.every((p, i) => p.w === order[i])) words = [...words].reverse();
    for (const p of pick) used.add(p.w);
    return { kind: "sort", words: words.map(plainWord), order };
  }
  return null;
}

export const GUIDE_ROUNDS = 9;

/** A session: 2 first-letter rounds, 2 second-letter, 1 third-letter (another
 *  second-letter one when the bank has no pair left), 3 pages, 1 sort. The
 *  scarce kinds are drawn first; the rounds are shown in rising order.
 *  `lang` is Hebrew by default; another language plays its registered sound bank. */
export function guideRounds(rand: Rand = Math.random, lang: string = "he"): GuideRound[] {
  const L = langOf(lang);
  if (!L) return [];
  const used = new Set<string>();
  const third = firstRound(L, 2, used, rand) ?? firstRound(L, 1, used, rand);
  const pages = pageOutcomes(rand).map((o) => pageRound(L, o, used, rand, true) ?? pageRound(L, o, used, rand, false));
  const sort = sortRound(L, used, rand, true) ?? sortRound(L, used, rand, false);
  const second = [firstRound(L, 1, used, rand), firstRound(L, 1, used, rand)];
  const first = [firstRound(L, 0, used, rand), firstRound(L, 0, used, rand)];
  return [...first, ...second, third, ...pages, sort].filter((r): r is GuideRound => !!r);
}

/** Whether `lang` (its sound bank registered) plays a full session: 7 rounds or more, a page and a sort among them. */
export function hasGuideRounds(lang: string): boolean {
  if (lang === "he") return true;
  if (NO_GUIDE_LANGS.has(lang)) return false;
  for (let k = 0; k < 5; k++) {
    const r = guideRounds(Math.random, lang);
    if (r.length < 7 || !r.some((x) => x.kind === "page") || !r.some((x) => x.kind === "sort")) return false;
  }
  return true;
}
