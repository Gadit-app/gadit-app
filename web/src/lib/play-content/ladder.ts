/**
 * The reading ladder (מדרגות קריאה, 2026-12-13, the Mehadedim scan: first
 * grade there is built by vowel, words then sentences then short stories,
 * using only the vowels learned so far; wave 3 of the council's plan).
 *
 * Five stages: קמץ ופתח; and חיריק; and חולם; and סגול וצירה; all vowels.
 * The bank (ladder-he.json) is built by a script:
 *   words     bank words whose sounds, computed in code from niqqud and checked
 *             against Dicta, use only the stage's vowels;
 *   nonsense  a bank word with one consonant changed, kept only when it is in
 *             no Hebrew word list we have and a strict reader calls it no word;
 *   sentences written by the model, vowelized by Dicta (an independent tool,
 *             qamats katan marked), kept only when every word reads with the
 *             stage's vowels and a judge confirms "makes sense" or "silly";
 *   stories   the same, with a small plot and two questions a judge checked.
 */
import bank from "./ladder-he.json";

export type LadderStage = 1 | 2 | 3 | 4 | 5;
export type LadderWord = { w: string; nq: string; en: string; pic: boolean };
export type LadderSentence = { nq: string; silly: boolean };
export type LadderStory = { nq: string; q: Array<{ q: string; o: string[]; a: number }> };
type StageBank = { words: LadderWord[]; nonsense: string[]; sentences: LadderSentence[]; stories: LadderStory[] };

const BANK = bank as unknown as Record<string, StageBank>;
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export type LadderSession = {
  words: Array<{ nq: string; real: boolean; en?: string }>;
  sentences: LadderSentence[];
  story: LadderStory | null;
};

/** A session of the stage: 6 words (3 real, 3 nonsense), 4 sentences (2 and 2 when there are), one story. */
export function ladderSession(stage: LadderStage): LadderSession {
  const b = BANK[String(stage)];
  if (!b) return { words: [], sentences: [], story: null };
  const reals = shuffle(b.words).slice(0, 3).map((x) => ({ nq: x.nq, real: true, en: x.pic ? x.en : undefined }));
  const fakes = shuffle(b.nonsense).slice(0, 3).map((nq) => ({ nq, real: false }));
  const sensible = shuffle(b.sentences.filter((s) => !s.silly)).slice(0, 2);
  const silly = shuffle(b.sentences.filter((s) => s.silly)).slice(0, 2);
  return { words: shuffle([...reals, ...fakes]), sentences: shuffle([...sensible, ...silly]), story: shuffle(b.stories)[0] ?? null };
}
export const ladderStages = (): LadderStage[] => ([1, 2, 3, 4, 5] as LadderStage[]).filter((s) => (BANK[String(s)]?.words.length ?? 0) > 0);
