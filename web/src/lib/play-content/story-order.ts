/**
 * A story in order (סיפור ברצף, 2026-12-14, from the scan of nirim4kids.com:
 * their workbooks give a short story cut into sentences to put back in
 * order). The child taps the sentences in the order they happened.
 *
 * The bank (story-order-he.json) was written once by a script, per grade
 * band, and a story was kept only when it passed checks in code (the number
 * of sentences, their length, Hebrew letters and punctuation only), two
 * blind solvers, each given the sentences in another mixed order, both
 * rebuilt the exact order, and an editor passed its Hebrew (full spelling,
 * grammar, agreement), its facts and its fit for the age.
 */
import bank from "./story-order-he.json";
import type { Band } from "@/lib/grade-bands";

export type StoryBand = "g12" | "g34" | "g56";
export type Story = { t: string; e: string; s: string[] };

const BANK = bank as unknown as Record<StoryBand, Story[]>;
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/** The bank's band for a games band. A grown-up with no band plays the fifth and sixth grade stories. */
export function storyBandOf(band: Band | null | undefined): StoryBand {
  if (band === "pre1" || band === "g12") return "g12";
  if (band === "g34") return "g34";
  return "g56";
}

/** A session's stories. */
export function pickStories(band: Band | null | undefined, n: number): Story[] {
  return shuffle(BANK[storyBandOf(band)]).slice(0, n);
}

/** The sentences' indexes in a mixed order that is never the story's own order. */
export function mixedOrder(count: number): number[] {
  const straight = Array.from({ length: count }, (_, i) => i);
  for (let k = 0; k < 20; k++) {
    const m = shuffle(straight);
    // Not the right order, and not with the first sentence still first (too easy a start).
    if (m.some((x, i) => x !== i) && m[0] !== 0) return m;
  }
  return [...straight.slice(1), 0];
}
