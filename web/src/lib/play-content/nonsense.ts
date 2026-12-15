/**
 * Made-up words (מילים מומצאות, game id "nonsense", 2026-12-16, wave 7, from
 * the course on teaching language skills: exercise 6, the adult reads words
 * that mean nothing, from easy to hard, and the child says them back
 * exactly; deck slide 43 and practice sheet part 1ד).
 *
 * The bank (nonsense-he.json) has the course's three levels: one short
 * syllable (לַשׁ), two syllables (לֶרֶת), and two syllables with a cluster
 * (פַּחְלַץ). Each word carries three look-alikes made by hand: one sound
 * changed, or two consonants swapped, never to the same sound (ט and ת) and
 * never to a real word. Every word has a recorded clip,
 * public/play/voice/nonsense/<id>.mp3, checked by transcription.
 *
 * A round plays one word, and as the child gets two right in a row, two and
 * then three words in a row (the course reads them in rows of three). The
 * child says them aloud, then picks what was heard out of four: the
 * look-alikes, and with two or three words also the same words in another
 * order.
 */
import bank from "./nonsense-he.json";

export type NonsenseLevel = "easy" | "medium" | "hard";
export const NONSENSE_LEVELS: NonsenseLevel[] = ["easy", "medium", "hard"];
export type NonsenseWord = { id: string; level: NonsenseLevel; w: string; d: string[] };
export const NONSENSE_BANK = bank as NonsenseWord[];
export const nonsenseClip = (id: string) => `/play/voice/nonsense/${id}.mp3`;
export const NONSENSE_ROUNDS = 8;
export const NONSENSE_MAX_RUN = 3;

/** One round: the words played, and four options (each a row of words), one of them right. */
export type NonsenseRound = { ids: string[]; words: string[]; options: string[][]; correct: number };

const key = (xs: string[]) => xs.join(" ");

export function nonsenseRound(level: NonsenseLevel, count: number, avoid: Set<string>, rand: () => number = Math.random): NonsenseRound {
  const pick = <T,>(xs: T[]): T => xs[Math.min(xs.length - 1, Math.floor(rand() * xs.length))];
  const all = NONSENSE_BANK.filter((b) => b.level === level);
  const fresh = all.filter((b) => !avoid.has(b.id));
  const from = fresh.length >= count ? fresh : all;
  const chosen: NonsenseWord[] = [];
  const left = [...from];
  while (chosen.length < count && left.length) chosen.push(left.splice(Math.floor(rand() * left.length), 1)[0]);
  const words = chosen.map((b) => b.w);
  const seen = new Set<string>([key(words)]);
  const options: string[][] = [words];
  const add = (o: string[]) => { if (!seen.has(key(o))) { seen.add(key(o)); options.push(o); } };
  // Another order of the same words, for a row.
  if (count >= 2) {
    const o = [...words];
    const i = Math.floor(rand() * (count - 1));
    [o[i], o[i + 1]] = [o[i + 1], o[i]];
    add(o);
  }
  // One word changed to a look-alike, a different word or look-alike each time.
  for (let guard = 0; options.length < 4 && guard < 40; guard++) {
    const i = Math.floor(rand() * count);
    const o = [...words];
    o[i] = pick(chosen[i].d);
    add(o);
  }
  // Shuffle, and remember where the right one went.
  const order = options.map((_, i) => i).sort(() => rand() - 0.5);
  return { ids: chosen.map((b) => b.id), words, options: order.map((i) => options[i]), correct: order.indexOf(0) };
}

/** Two right in a row add a word (up to three); a miss takes one away. */
export const nextRun = (count: number, streak: number, right: boolean): { count: number; streak: number } => {
  if (!right) return { count: Math.max(1, count - 1), streak: 0 };
  if (streak + 1 >= 2) return { count: Math.min(NONSENSE_MAX_RUN, count + 1), streak: 0 };
  return { count, streak: streak + 1 };
};
