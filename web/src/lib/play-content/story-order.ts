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
 *
 * Every other UI language (Gadi 2026-12-24: every game in every language)
 * has its own stories, written natively (not translated) by
 * scripts/sort-story-build.mjs into public/play-content/<lang>/story-order.json
 * (the same shape and the same number of sentences per band) and
 * registered here by story-order-remote.ts before the game starts.
 */
import bank from "./story-order-he.json";
import type { Band } from "@/lib/grade-bands";

export type StoryBand = "g12" | "g34" | "g56";
export type Story = { t: string; e: string; s: string[] };

const BANKS: Record<string, Record<StoryBand, Story[]>> = { he: bank as unknown as Record<StoryBand, Story[]> };
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

const BANDS: StoryBand[] = ["g12", "g34", "g56"];
/** The sentences in a story of each band (as in the Hebrew bank). */
export const STORY_SENTENCES: Record<StoryBand, number> = { g12: 4, g34: 5, g56: 5 };
const okStory = (s: unknown, b: StoryBand): s is Story => {
  if (!s || typeof s !== "object") return false;
  const x = s as Story;
  return typeof x.t === "string" && typeof x.e === "string" && Array.isArray(x.s)
    && x.s.length === STORY_SENTENCES[b] && x.s.every((y) => typeof y === "string" && y.trim().length > 0);
};

/** Register a language's native stories (the file: { g12, g34, g56 }); a bad story is left out. */
export function registerStories(lang: string, file: unknown): void {
  if (lang === "he" || !file || typeof file !== "object") return;
  const raw = file as Record<string, unknown>;
  const out = {} as Record<StoryBand, Story[]>;
  for (const b of BANDS) out[b] = Array.isArray(raw[b]) ? (raw[b] as unknown[]).filter((s): s is Story => okStory(s, b)) : [];
  if (BANDS.every((b) => out[b].length > 0)) BANKS[lang] = out;
}

/** Whether `lang` has stories (Hebrew always; another language once its file is registered). */
export const hasStoryBank = (lang: string): boolean => !!BANKS[lang];

/** The bank's band for a games band. A grown-up with no band plays the fifth and sixth grade stories. */
export function storyBandOf(band: Band | null | undefined): StoryBand {
  if (band === "pre1" || band === "g12") return "g12";
  if (band === "g34") return "g34";
  return "g56";
}

/** A session's stories. */
export function pickStories(band: Band | null | undefined, n: number, lang = "he"): Story[] {
  const b = BANKS[lang] ?? BANKS.he;
  return shuffle(b[storyBandOf(band)]).slice(0, n);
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
