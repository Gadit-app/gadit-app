/**
 * A strong or a weak letter (דגושה או רפויה?, 2026-12-13, from a teacher's
 * lesson: "דגש means strong: a letter with a dagesh is said strongly. The
 * sign is a dot inside the letter, and it changes how ב, כ, פ are said").
 * The child hears a word, sees its picture and the word in niqqud with one
 * of ב, כ, פ hidden, and picks the letter with the dot (בּ, כּ, פּ) or without.
 *
 * The words are the picture words of the sound games' bank (house-style
 * pictures, niqqud checked against Dicta). A letter is strong when the dagesh
 * (U+05BC) is among the marks right after it, in any order. The final forms
 * ך and ף are never asked. A word with two such letters (כּוֹכָב) gives a
 * question for each, and a session asks about one of them at most: no word
 * comes twice in a session.
 */
import { soundBankWords } from "./sounds";

export type DageshLetter = "ב" | "כ" | "פ";
export type DageshQuestion = {
  w: string;
  nq: string;
  en: string;
  letter: DageshLetter;
  /** True when the letter carries the dagesh (said strongly: b, k, p). */
  dagesh: boolean;
  /** The word around the asked letter: before + target + after is exactly nq. */
  before: string;
  /** The letter with all its marks, as one unit (the box hides all of it). */
  target: string;
  after: string;
};
export type DageshChoice = { glyph: string; dagesh: boolean };
/** A round: the question and its two choices, already in their random sides. */
export type DageshRound = DageshQuestion & { choices: [DageshChoice, DageshChoice] };

export const DAGESH = "ּ";
const LETTERS: DageshLetter[] = ["ב", "כ", "פ"];
// The Hebrew combining marks (cantillation, vowels, dagesh, rafe, shin and sin dots), not maqaf or sof pasuq.
const MARK = /[֑-ׇֽֿׁׂׅׄ]/;
// A geresh after the letter makes a borrowed sound (פ׳ for f); not this lesson.
const GERESH = /['׳]/;
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/** The letter as the choice shows it: with the dot or without. */
export const dageshGlyph = (letter: DageshLetter, dagesh: boolean): string => (dagesh ? letter + DAGESH : letter);

/** Every ב, כ, פ of one word, each as its own question. */
export function questionsOf(word: { w: string; nq: string; en: string }): DageshQuestion[] {
  const s = word.nq;
  const out: DageshQuestion[] = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch !== "ב" && ch !== "כ" && ch !== "פ") continue;
    let j = i + 1;
    while (j < s.length && MARK.test(s[j])) j++;
    if (j < s.length && GERESH.test(s[j])) continue;
    const target = s.slice(i, j);
    out.push({ w: word.w, nq: s, en: word.en, letter: ch, dagesh: target.includes(DAGESH), before: s.slice(0, i), target, after: s.slice(j) });
  }
  return out;
}

let all: DageshQuestion[] | null = null;
/** Every question the bank holds (computed once). */
export function dageshQuestions(): DageshQuestion[] {
  if (!all) all = soundBankWords().filter((w) => w.nq && w.en).flatMap((w) => questionsOf(w));
  return all;
}

/**
 * A session of `count` rounds: half strong and half weak (an odd count gives
 * the extra round to either), and each half spread over ב, כ, פ (every letter
 * once, then again in a new order). No word comes twice.
 */
export function dageshRounds(count = 8, pool: DageshQuestion[] = dageshQuestions()): DageshRound[] {
  const bucket = (l: DageshLetter, d: boolean) => pool.filter((q) => q.letter === l && q.dagesh === d);
  const strong = count % 2 === 0 ? count / 2 : Math.random() < 0.5 ? Math.floor(count / 2) : Math.ceil(count / 2);
  const spread = (n: number): DageshLetter[] => { const out: DageshLetter[] = []; while (out.length < n) out.push(...shuffle(LETTERS)); return out.slice(0, n); };
  const slots = [...spread(strong).map((l) => ({ l, d: true })), ...spread(count - strong).map((l) => ({ l, d: false }))];
  // The scarce kinds (a weak כ or פ: 5 and 6 in the bank) choose first, so the words they need are still free.
  const order = shuffle(slots).sort((a, b) => bucket(a.l, a.d).length - bucket(b.l, b.d).length);
  const used = new Set<string>();
  const free = (qs: DageshQuestion[]) => shuffle(qs.filter((q) => !used.has(q.w)));
  const picked: DageshQuestion[] = [];
  for (const s of order) {
    const q = free(bucket(s.l, s.d))[0]
      // That kind ran out: the same half with another letter, and only then anything left.
      ?? free(pool.filter((x) => x.dagesh === s.d))[0]
      ?? free(pool)[0];
    if (!q) break;
    used.add(q.w);
    picked.push(q);
  }
  return shuffle(picked).map((q) => ({
    ...q,
    choices: shuffle([{ glyph: dageshGlyph(q.letter, true), dagesh: true }, { glyph: dageshGlyph(q.letter, false), dagesh: false }]) as [DageshChoice, DageshChoice],
  }));
}
