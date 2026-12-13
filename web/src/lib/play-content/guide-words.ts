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
 */
import bank from "./sounds-he.json";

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
const rank = (ch: string): number => ALEF_BET.indexOf(plainLetter(ch));

/** Dictionary order: letter by letter, final forms as regular letters; a word
 *  that is the start of another comes first. Below 0 when `a` comes first. */
export function dictCompare(a: string, b: string): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const d = rank(a[i]) - rank(b[i]);
    if (d) return d;
  }
  return a.length - b.length;
}

/** Where two words part: the index of the first letter that differs; or, when
 *  one word is the start of the other, `prefix` (at = the shorter length).
 *  Null for the same word. */
export function decider(a: string, b: string): { at: number; prefix: boolean } | null {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (rank(a[i]) !== rank(b[i])) return { at: i, prefix: false };
  return a.length === b.length ? null : { at: n, prefix: true };
}

/** The lesson covers the first three letters: a pair that parts later, or
 *  where one word is the start of the other, is left out of every round. */
const taught = (a: string, b: string): boolean => {
  const d = decider(a, b);
  return !!d && !d.prefix && d.at <= 2;
};

const WORDS: GuideWord[] = (() => {
  const seen = new Set<string>();
  const out: GuideWord[] = [];
  for (const x of bank as Array<{ w: string; nq: string; en: string }>) {
    if (!isPureHebrew(x.w) || !x.nq || seen.has(x.w)) continue;
    seen.add(x.w);
    out.push({ w: x.w, nq: x.nq, en: x.en });
  }
  return out;
})();
/** The words the game may use. */
export const guideBankWords = (): GuideWord[] => WORDS;

const shuffle = <T,>(a: readonly T[], rand: Rand): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};
const firstRank = (g: GuideWord): number => rank(g.w[0]);

// Letters a child can mix up at a glance: a pair parting on one of these makes the child look.
const LOOKALIKE = ["בכ", "בפ", "כפ", "דר", "הח", "חת", "הת", "וז", "וי", "זי", "גנ", "טמ", "סט", "עצ", "שע"];
const lookalike = (x: string, y: string) => LOOKALIKE.some((p) => (p[0] === x && p[1] === y) || (p[0] === y && p[1] === x));

/** How alike two words look around the letter that decides (higher = closer). */
function closeness(a: string, b: string, at: number): number {
  const x = plainLetter(a[at]), y = plainLetter(b[at]);
  let s = 0;
  if (lookalike(x, y)) s += 2;
  if (Math.abs(rank(x) - rank(y)) <= 2) s += 1;
  if (a.length === b.length) s += 1;
  if (at === 0 && a.length > 1 && b.length > 1 && rank(a[1]) === rank(b[1])) s += 1;
  return s;
}

type Pair = { a: GuideWord; b: GuideWord; at: number; score: number };
/** The least closeness a pair needs, by where it parts: two words that part at
 *  the first letter are many and mostly unalike, so only close ones are drawn;
 *  third-letter pairs are few and all are used. */
const MIN_CLOSE = [2, 1, 0];
let PAIRS: Pair[] | null = null;
/** Every pair for a "which comes first" round: parts at letter 1, 2 or 3, and
 *  the deciding letter is not a final form in either word (the explanation
 *  names that letter, and ץ named as צ would puzzle a child). */
function firstPairs(): Pair[] {
  if (PAIRS) return PAIRS;
  const out: Pair[] = [];
  for (let i = 0; i < WORDS.length; i++) {
    for (let j = i + 1; j < WORDS.length; j++) {
      const a = WORDS[i], b = WORDS[j];
      const d = decider(a.w, b.w);
      if (!d || d.prefix || d.at > 2) continue;
      if (isFinalForm(a.w[d.at]) || isFinalForm(b.w[d.at])) continue;
      out.push({ a, b, at: d.at, score: closeness(a.w, b.w, d.at) });
    }
  }
  PAIRS = out;
  return out;
}

function firstRound(at: number, used: Set<string>, rand: Rand): FirstRound | null {
  const free = firstPairs().filter((p) => p.at === at && !used.has(p.a.w) && !used.has(p.b.w));
  const close = free.filter((p) => p.score >= (MIN_CLOSE[at] ?? 0));
  const cands = close.length ? close : free;
  if (!cands.length) return null;
  // Pairs that look alike are drawn more often, so the child has to read the letters.
  const weight = (p: Pair) => 1 + p.score * p.score;
  let r = rand() * cands.reduce((s, p) => s + weight(p), 0);
  let p = cands[cands.length - 1];
  for (const c of cands) { r -= weight(c); if (r < 0) { p = c; break; } }
  used.add(p.a.w); used.add(p.b.w);
  const [early, late] = dictCompare(p.a.w, p.b.w) < 0 ? [p.a, p.b] : [p.b, p.a];
  return {
    kind: "first",
    options: rand() < 0.5 ? [early, late] : [late, early],
    answer: early.w,
    later: late.w,
    at,
    letters: [plainLetter(early.w[at]), plainLetter(late.w[at])],
  };
}

/**
 * A page whose guide words are close (their first letters the same or next to
 * each other in the alef-bet). In the strict pass the word to find starts with
 * the same letter as the guide word it is measured against, so the child has
 * to look past the first letter; the relaxed pass allows the next letter.
 */
function pageRound(outcome: PageOutcome, used: Set<string>, rand: Rand, strict: boolean): PageRound | null {
  const free = WORDS.filter((x) => !used.has(x.w));
  const near = (t: GuideWord, g: GuideWord) => (strict ? firstRank(t) === firstRank(g) : Math.abs(firstRank(t) - firstRank(g)) <= 1);
  for (const f of shuffle(free, rand)) {
    const lasts = shuffle(free.filter((l) => dictCompare(f.w, l.w) < 0 && Math.abs(firstRank(l) - firstRank(f)) <= 1 && taught(f.w, l.w)), rand);
    for (const l of lasts) {
      const targets = free.filter((t) => {
        if (t === f || t === l || !taught(t.w, f.w) || !taught(t.w, l.w)) return false;
        if (outcome === "here") return dictCompare(f.w, t.w) < 0 && dictCompare(t.w, l.w) < 0 && (near(t, f) || near(t, l));
        if (outcome === "before") return dictCompare(t.w, f.w) < 0 && near(t, f);
        return dictCompare(l.w, t.w) < 0 && near(t, l);
      });
      if (!targets.length) continue;
      const t = targets[Math.floor(rand() * targets.length)];
      used.add(f.w); used.add(l.w); used.add(t.w);
      return { kind: "page", target: t, first: f, last: l, answer: outcome };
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
function sortRound(used: Set<string>, rand: Rand, strict: boolean): SortRound | null {
  const free = WORDS.filter((x) => !used.has(x.w));
  for (const a of shuffle(free, rand)) {
    const pool = shuffle(free.filter((x) => x !== a && taught(x.w, a.w) && (!strict || Math.abs(firstRank(x) - firstRank(a)) <= 3)), rand);
    const twin = pool.find((x) => firstRank(x) === firstRank(a));
    if (!twin) continue;
    const pick = [a, twin];
    for (const x of pool) {
      if (pick.length >= 4) break;
      if (pick.includes(x) || !pick.every((p) => taught(p.w, x.w))) continue;
      if (strict) {
        const rs = [...pick, x].map(firstRank);
        if (Math.max(...rs) - Math.min(...rs) > 3) continue;
      }
      pick.push(x);
    }
    if (pick.length < 4) continue;
    const order = [...pick].sort((p, q) => dictCompare(p.w, q.w)).map((p) => p.w);
    let words = shuffle(pick, rand);
    // Never shown already in order.
    for (let k = 0; k < 10 && words.every((p, i) => p.w === order[i]); k++) words = shuffle(pick, rand);
    if (words.every((p, i) => p.w === order[i])) words = [...words].reverse();
    for (const p of pick) used.add(p.w);
    return { kind: "sort", words, order };
  }
  return null;
}

export const GUIDE_ROUNDS = 9;

/** A session: 2 first-letter rounds, 2 second-letter, 1 third-letter (another
 *  second-letter one when the bank has no pair left), 3 pages, 1 sort. The
 *  scarce kinds are drawn first; the rounds are shown in rising order. */
export function guideRounds(rand: Rand = Math.random): GuideRound[] {
  const used = new Set<string>();
  const third = firstRound(2, used, rand) ?? firstRound(1, used, rand);
  const pages = pageOutcomes(rand).map((o) => pageRound(o, used, rand, true) ?? pageRound(o, used, rand, false));
  const sort = sortRound(used, rand, true) ?? sortRound(used, rand, false);
  const second = [firstRound(1, used, rand), firstRound(1, used, rand)];
  const first = [firstRound(0, used, rand), firstRound(0, used, rand)];
  return [...first, ...second, third, ...pages, sort].filter((r): r is GuideRound => !!r);
}
