/** Types and helpers of the Reader's whole-text study that the browser also uses
 *  (lib/reader-study.ts is server-only: it reaches the model and the cost log). */
export type StudyWord = { w: string; m: string };
export type StudyLine = { i: number; plain: string; source: string; words: StudyWord[] };
export type StudyAbout = { kind: string; title: string; author: string; era: string; about: string; literary: boolean };
export type Study = { v: 1; about: StudyAbout; lines: StudyLine[]; checked: boolean; fixes: number[]; cut: boolean };
/** "What to take from this text" (Gadi 2026-12-10): the message, what to understand, where it meets the student's life, and a question back. */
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

/** The study's meaning of each given word HERE (an exact match first, then a
 *  word inside a listed phrase), for the reading check's answer key (Gadi
 *  2026-12-10: the word quiz and the explanation must not disagree). */
export function wordMeanings(lines: { words: StudyWord[] }[], words: string[]): Record<string, string> {
  const exact = new Map<string, string>();
  const part = new Map<string, string>();
  for (const l of lines) {
    for (const w of l.words) {
      const k = studyKey(w.w);
      if (k && !exact.has(k)) exact.set(k, w.m);
      for (const p of w.w.split(/\s+/)) {
        const pk = studyKey(p);
        if (pk && !part.has(pk)) part.set(pk, w.m);
      }
    }
  }
  const out: Record<string, string> = {};
  for (const word of words) {
    const k = studyKey(word);
    const m = exact.get(k) ?? part.get(k);
    if (m) out[word] = m;
  }
  return out;
}
