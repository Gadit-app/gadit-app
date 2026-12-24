/**
 * Alphabet order (סדר האלף-בית, 2026-12-13, wave 4, from a teacher's lesson:
 * "learn the order of the letters from א to ת, then from ת to א, and answer
 * which letter comes after a given letter, before it, and between two
 * letters"; the first step to finding a word in a dictionary quickly).
 *
 * A session is 10 rounds, easy to hard: 3 "after", 3 "before", 2 "between",
 * then sorting 4 letters from first to last, and 4 more from last to first.
 * Only the 22 letters א to ת, no final forms. Pure functions, no React.
 *
 * Every other interface language (2026-12-25) plays the same session on its
 * own alphabet (lib/play-content/alphabets.ts): abcRounds(rand, alphabet).
 * Hebrew passes nothing and gets ABC, exactly as before.
 */

/** The name of each letter as the voice is asked to say it, copied from
 *  GameLetterPairs (keep the two in step). Vav is spelled with a bet: written
 *  with two vavs the voice said "wow" (Gadi 2026-11-14, checked by ear). */
export const LETTER_NAMES: Record<string, string> = {
  א: "אָלֶף", ב: "בֵּית", ג: "גִּימֶל", ד: "דָּלֶת", ה: "הֵא", ו: "וָב", ז: "זַיִן", ח: "חֵית", ט: "טֵית", י: "יוֹד",
  כ: "כָּף", ל: "לָמֶד", מ: "מֵם", נ: "נוּן", ס: "סָמֶךְ", ע: "עַיִן", פ: "פֵּא", צ: "צָדִי", ק: "קוֹף", ר: "רֵישׁ", ש: "שִׁין", ת: "תָּו",
  ך: "כָּף סוֹפִית", ם: "מֵם סוֹפִית", ן: "נוּן סוֹפִית", ף: "פֵּא סוֹפִית", ץ: "צָדִי סוֹפִית",
};

/** The 22 letters in order, א first. */
export const ABC = [..."אבגדהוזחטיכלמנסעפצקרשת"];

export type AbcPickKind = "after" | "before" | "between";
export type AbcSortKind = "sortUp" | "sortDown";
/** One question with four letter options. `asked` is [X] for after and
 *  before, [X, Y] for between (X comes first). */
export type AbcPickRound = { kind: AbcPickKind; asked: string[]; options: string[]; answer: string };
/** Four letters to tap in order: `letters` as shown (shuffled), `answer` the
 *  order to tap them in (א toward ת for sortUp, ת toward א for sortDown). */
export type AbcSortRound = { kind: AbcSortKind; letters: string[]; answer: string[] };
export type AbcRound = AbcPickRound | AbcSortRound;

/** The plan of a session, in the order the rounds are played. */
export const ABC_PLAN: AbcRound["kind"][] = ["after", "after", "after", "before", "before", "before", "between", "between", "sortUp", "sortDown"];

type Rand = () => number;
const pick = <T,>(a: T[], rand: Rand): T => a[Math.floor(rand() * a.length)];
const shuffle = <T,>(a: T[], rand: Rand): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/** The name to say for a letter. */
export const letterName = (l: string): string => LETTER_NAMES[l] ?? l;

/**
 * Three letters close to the answer (within 3 places, wider only at the ends
 * of the alphabet), never a letter the question names. For "after" the letter
 * before X comes in first, and for "before" the letter after X: the child who
 * mixes up the two directions meets that choice.
 */
function distractors(kind: AbcPickKind, askedIdx: number[], ans: number, rand: Rand, N: number): number[] {
  const out: number[] = [];
  const bad = new Set([ans, ...askedIdx]);
  const mirror = kind === "after" ? askedIdx[0] - 1 : kind === "before" ? askedIdx[0] + 1 : -1;
  if (mirror >= 0 && mirror < N && !bad.has(mirror)) out.push(mirror);
  for (let radius = 3; out.length < 3 && radius < N; radius++) {
    const near: number[] = [];
    for (let i = Math.max(0, ans - radius); i <= Math.min(N - 1, ans + radius); i++) if (!bad.has(i) && !out.includes(i)) near.push(i);
    for (const i of shuffle(near, rand)) { if (out.length < 3) out.push(i); }
  }
  return out;
}

/** One attempt at a whole session; null when the letters ran out (the caller tries again). */
function tryBuild(rand: Rand, strict: boolean, ABC: string[]): AbcRound[] | null {
  const N = ABC.length;
  // Letters a question has already named, and (strict) letters already an answer.
  const asked = new Set<number>();
  const taken = new Set<number>();
  const free = (i: number) => i >= 0 && i < N && !asked.has(i) && !(strict && taken.has(i));
  const picks = new Map<AbcPickKind, AbcPickRound[]>([["after", []], ["before", []], ["between", []]]);

  // The rounds that need the most room are built first; the play order is ABC_PLAN.
  const build: AbcPickKind[] = ["between", "between", "after", "after", "after", "before", "before", "before"];
  for (const kind of build) {
    const cands: Array<{ askedIdx: number[]; ans: number }> = [];
    for (let i = 0; i < N; i++) {
      if (kind === "after" && free(i) && free(i + 1)) cands.push({ askedIdx: [i], ans: i + 1 });
      if (kind === "before" && free(i) && free(i - 1)) cands.push({ askedIdx: [i], ans: i - 1 });
      if (kind === "between" && free(i) && free(i + 1) && free(i + 2)) cands.push({ askedIdx: [i, i + 2], ans: i + 1 });
    }
    if (!cands.length) return null;
    const c = pick(cands, rand);
    c.askedIdx.forEach((i) => asked.add(i));
    taken.add(c.ans);
    const options = shuffle([c.ans, ...distractors(kind, c.askedIdx, c.ans, rand, N)], rand).map((i) => ABC[i]);
    picks.get(kind)!.push({ kind, asked: c.askedIdx.map((i) => ABC[i]), options, answer: ABC[c.ans] });
  }

  // Sorting: four letters inside a window of 8 (first to last 4 to 7 places
  // apart, so they are not just a run), the two sorts never sharing a letter.
  // Strict: none of them was named by an earlier question.
  const sorts: AbcSortRound[] = [];
  const inSort = new Set<number>();
  for (const kind of ["sortUp", "sortDown"] as AbcSortKind[]) {
    const ok = (i: number) => !inSort.has(i) && !(strict && asked.has(i));
    const windows: number[][] = [];
    for (let lo = 0; lo + 4 < N; lo++) {
      for (let hi = lo + 4; hi <= Math.min(N - 1, lo + 7); hi++) {
        if (!ok(lo) || !ok(hi)) continue;
        const mid: number[] = [];
        for (let i = lo + 1; i < hi; i++) if (ok(i)) mid.push(i);
        if (mid.length >= 2) windows.push([lo, hi, ...mid]);
      }
    }
    if (!windows.length) return null;
    const [lo, hi, ...mid] = pick(windows, rand);
    const four = [lo, hi, ...shuffle(mid, rand).slice(0, 2)].sort((a, b) => a - b);
    four.forEach((i) => inSort.add(i));
    const order = kind === "sortUp" ? four : [...four].reverse();
    let shown = shuffle(four, rand);
    // Never shown already in the order to tap: then it moves one place over.
    if (shown.every((v, k) => v === order[k])) shown = [...shown.slice(1), shown[0]];
    sorts.push({ kind, letters: shown.map((i) => ABC[i]), answer: order.map((i) => ABC[i]) });
  }

  const out: AbcRound[] = [...picks.get("after")!, ...picks.get("before")!, ...picks.get("between")!, ...sorts];
  return out;
}

/**
 * The 10 rounds of a session, in ABC_PLAN order. Every letter a question names
 * is named once per session; when it can, no letter is an answer twice either
 * and the sorts avoid the letters the questions named. Empty only if no
 * session could be built at all (never seen; the game then shows its result).
 */
export function abcRounds(rand: Rand = Math.random, alphabet: string[] = ABC): AbcRound[] {
  for (let a = 0; a < 400; a++) { const s = tryBuild(rand, true, alphabet); if (s) return s; }
  for (let a = 0; a < 4000; a++) { const s = tryBuild(rand, false, alphabet); if (s) return s; }
  return [];
}

/** True for a round with four letter options (after, before, between). */
export const isPick = (r: AbcRound): r is AbcPickRound => r.kind === "after" || r.kind === "before" || r.kind === "between";
