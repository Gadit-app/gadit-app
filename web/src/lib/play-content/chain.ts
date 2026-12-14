/**
 * A word chain (שרשרת מילים, 2026-12-14, from the scan of nirim4kids.com:
 * their workbooks build chains where each word starts with the letter the
 * one before it ended with, and so practise the final letters). The child
 * sees a word and picks, of three, the word that starts with its last
 * letter; a final letter (ך ם ן ף ץ) is written at the start of a word in
 * its regular form (כ מ נ פ צ).
 *
 * Computed in code, nothing generated: the words are the picture words of
 * the Hebrew learning bank and of the sound games (house-style pictures,
 * niqqud checked against Dicta). A chain is built so that every link has a
 * right word and two wrong ones; after a final letter, one wrong word starts
 * with a letter that looks like it (ן and ו, ם and ס, ך and ר or ד).
 */
import { HEBREW_BANK } from "@/lib/learn/hebrew-bank";
import sounds from "./sounds-he.json";
import type { Band } from "@/lib/grade-bands";

export type ChainWord = { w: string; nq: string; en: string; d: number };
export type ChainLink = {
  /** The word whose last letter starts the next one. */
  from: ChainWord;
  /** Its last letter as written (ן) and as written at the start of a word (נ). */
  last: string;
  first: string;
  options: ChainWord[];
  correct: number;
};

export const FINAL_TO_REGULAR: Record<string, string> = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
/** Letters that look like a final letter, for the wrong word after it. */
const LOOKS_LIKE: Record<string, string[]> = { "ן": ["ו", "ז"], "ם": ["ס"], "ך": ["ר", "ד"], "ף": ["ק"], "ץ": ["ע"] };

const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const MARKS = /[֑-ׇ]/g;

/** Things a picture can show (no greetings, questions, verbs, feelings or time words). */
const PICTURE_TOPICS = new Set(["family", "colors", "numbers", "body", "food", "clothes", "home", "school", "animals", "nature", "weather", "places", "transport", "jobs", "play", "community"]);

let POOL: ChainWord[] | null = null;
/** One word each, letters only, its niqqud spelled with the same letters (so the last letter shown is the last letter written). */
function pool(): ChainWord[] {
  if (POOL) return POOL;
  const seen = new Set<string>();
  const out: ChainWord[] = [];
  const add = (w: string, nq: string, en: string, d: number, topic: string) => {
    if (!w || seen.has(w) || !/^[א-ת]{2,7}$/.test(w) || !en || !PICTURE_TOPICS.has(topic)) return;
    if (nq.replace(MARKS, "") !== w) return;
    if (/[ךםןףץ]/.test(w.slice(0, -1))) return;
    seen.add(w);
    out.push({ w, nq, en, d });
  };
  for (const x of sounds as Array<{ w: string; nq: string; en: string; d?: number; topic: string }>) add(x.w, x.nq, x.en, x.d ?? 1, x.topic);
  for (const x of HEBREW_BANK) add(x.w, x.nq, x.en, x.d, x.topic);
  POOL = out;
  return out;
}

const regular = (ch: string) => FINAL_TO_REGULAR[ch] ?? ch;

/** The words a child of this band meets: the first words for the youngest. */
function wordsFor(band: Band | null | undefined): ChainWord[] {
  const maxD = band === "pre1" || band === "g12" ? 2 : band === "g34" ? 3 : 4;
  return pool().filter((x) => x.d <= maxD);
}

/**
 * A chain of `n` links. Each link's right word is unused, starts with the
 * regular form of the last letter, and leaves a way on (its own last letter
 * starts at least two unused words). About half the links end in a final letter.
 */
export function makeChain(n: number, band: Band | null | undefined): ChainLink[] {
  const words = wordsFor(band);
  const byFirst = new Map<string, ChainWord[]>();
  for (const x of words) { const k = x.w[0]; byFirst.set(k, [...(byFirst.get(k) ?? []), x]); }
  const startsOf = (ch: string) => byFirst.get(regular(ch)) ?? [];
  for (let attempt = 0; attempt < 40; attempt++) {
    const used = new Set<string>();
    const ways = (x: ChainWord) => startsOf(x.w[x.w.length - 1]).filter((y) => !used.has(y.w)).length;
    let cur = shuffle(words.filter((x) => /[ךםןףץ]$/.test(x.w)))[0];
    if (!cur) return [];
    used.add(cur.w);
    const links: ChainLink[] = [];
    while (links.length < n) {
      const last = cur.w[cur.w.length - 1];
      const first = regular(last);
      const right = shuffle(startsOf(last).filter((y) => !used.has(y.w)));
      if (!right.length) break;
      // Prefer a word that goes on, and a final letter at the end every other link.
      const wantFinal = links.length % 2 === 1;
      right.sort((a, b) => {
        const score = (y: ChainWord) => (ways(y) >= 2 ? 2 : 0) + (/[ךםןףץ]$/.test(y.w) === wantFinal ? 1 : 0);
        return score(b) - score(a);
      });
      const next = right[0];
      used.add(next.w);
      // The wrong words: one that starts like the final letter looks, when there is one, and another letter.
      const others = words.filter((y) => y.w[0] !== first && !used.has(y.w) && y.w !== cur.w);
      const look = LOOKS_LIKE[last] ?? [];
      const lookAlike = shuffle(others.filter((y) => look.includes(y.w[0])))[0];
      const rest = shuffle(others.filter((y) => y !== lookAlike && (!lookAlike || y.w[0] !== lookAlike.w[0])));
      const wrong: ChainWord[] = [];
      if (lookAlike) wrong.push(lookAlike);
      for (const y of rest) { if (wrong.length >= 2) break; if (!wrong.some((z) => z.w[0] === y.w[0])) wrong.push(y); }
      if (wrong.length < 2) break;
      const options = shuffle([next, ...wrong]);
      links.push({ from: cur, last, first, options, correct: options.indexOf(next) });
      cur = next;
    }
    if (links.length === n) return links;
  }
  return [];
}

/** The final letters' names, for the line after a link that ends in one. */
export const FINAL_NAME: Record<string, string> = { "ך": "כף סופית", "ם": "מם סופית", "ן": "נון סופית", "ף": "פא סופית", "ץ": "צדי סופית" };
