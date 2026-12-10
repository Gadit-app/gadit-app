/** Types and helpers of the Reader's whole-text study that the browser also uses
 *  (lib/reader-study.ts is server-only: it reaches the model and the cost log). */
export type StudyWord = { w: string; m: string };
export type StudyLine = { i: number; plain: string; source: string; words: StudyWord[] };
export type StudyAbout = { kind: string; title: string; author: string; era: string; about: string; literary: boolean };
export type Study = { v: 1; about: StudyAbout; lines: StudyLine[]; checked: boolean; fixes: number[]; cut: boolean };
/** "What to take from this text" (Gadi 2026-12-11): the message, what to understand, where it meets the student's life, and a question back. */
export type Takeaway = { message: string; understand: string[]; life: string[]; ask: string };

/** Hebrew vowel marks and punctuation off, for matching a tapped word to a study word. */
export function studyKey(w: string): string {
  return w
    .normalize("NFC")
    .replace(/[֑-ׇ]/g, "")
    .replace(/[^\p{L}\p{N}'"׳״]/gu, "")
    .replace(/['"׳״]/g, "")
    .toLowerCase();
}
