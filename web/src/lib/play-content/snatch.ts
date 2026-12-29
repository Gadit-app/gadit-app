/**
 * The snatch game (משחק החטיפות, game id "snatch", 2026-12-16, wave 7, from the
 * course on teaching language skills: lesson 4 plays it on key words, and the
 * practice sheet, part 3ב, plays it on question words: four cards, the adult
 * says what one of them means, and whoever grabs the right card first takes
 * it, until the child understands every question word).
 *
 * Pure logic, no React. The board is components/play/GameSnatch.tsx.
 *
 * Question words: each has a line that says when it is asked, and a short
 * question with its answer and the word left out. A line with the word left
 * out is read from a recording made once and checked by transcription (`say`, a file
 * in public/play/snatch/he): the voice that reads on the fly filled the gap
 * with the answer ("למה ירד גשם?", Irit 2026-12-29). Until a word has its
 * recording, only its first line is used. Words that ask the same
 * thing (מדוע and למה, היכן and איפה, כיצד and איך) share a group and never
 * sit on the same board, so every line has exactly one right card.
 */

export type SnatchCard = { w: string; group: string; clues: string[]; say?: string };

export const QUESTION_WORDS: SnatchCard[] = [
  { w: "מדוע", group: "why", clues: ["שואלים את זה כשרוצים לדעת את הסיבה", "____ ירד גשם? כי היו עננים כבדים."], say: "madua" },
  { w: "למה", group: "why", clues: ["שואלים את זה כשרוצים לדעת את הסיבה", "____ הלכת לישון מוקדם? כי הייתי עייף."], say: "lama" },
  { w: "כיצד", group: "how", clues: ["שואלים את זה כשרוצים לדעת את הדרך שבה עושים משהו", "____ מכינים עוגה? מערבבים קמח, ביצים וסוכר."], say: "keitzad" },
  { w: "איך", group: "how", clues: ["שואלים את זה כשרוצים לדעת את הדרך שבה עושים משהו", "____ מגיעים לים? נוסעים באוטובוס."], say: "eich" },
  { w: "האם", group: "yesno", clues: ["שואלים את זה כשהתשובה היא כן או לא", "____ סיימת את שיעורי הבית? כן."], say: "haim" },
  { w: "היכן", group: "where", clues: ["שואלים את זה כשרוצים לדעת את המקום", "____ הכלב? מתחת לשולחן."], say: "heichan" },
  { w: "איפה", group: "where", clues: ["שואלים את זה כשרוצים לדעת את המקום", "____ המפתחות? על השולחן."], say: "eifo" },
  { w: "מתי", group: "when", clues: ["שואלים את זה כשרוצים לדעת את הזמן", "____ מתחיל הטיול? מחר בבוקר."] },
  { w: "מי", group: "who", clues: ["שואלים את זה כשרוצים לדעת על אדם", "____ צייר את הציור? דנה."] },
  { w: "מה", group: "what", clues: ["שואלים את זה כשרוצים לדעת על דבר", "____ יש בתיק? ספר ומחברת."] },
  { w: "כמה", group: "howmany", clues: ["שואלים את זה כשרוצים לדעת מספר או כמות", "____ ילדים יש בכיתה? שלושים."] },
  { w: "איזה", group: "which", clues: ["שואלים את זה כשבוחרים אחד מתוך כמה", "____ משחק נשחק? מחבואים."] },
  { w: "לאן", group: "whereto", clues: ["שואלים את זה כשרוצים לדעת לאיזה מקום הולכים", "____ אתם נוסעים? לסבתא."], say: "lean" },
  { w: "מאין", group: "wherefrom", clues: ["שואלים את זה כשרוצים לדעת מאיזה מקום מישהו בא", "____ באתם? מהגן."] },
];

/**
 * Groups that are too close to share a board: "איפה אתם נוסעים?" is how many
 * say "לאן", and "מה" also asks for a choice.
 */
const CLASH: Array<[string, string]> = [["where", "whereto"], ["where", "wherefrom"], ["what", "which"]];
const clashes = (a: string, groups: Set<string>) => CLASH.some(([x, y]) => (a === x && groups.has(y)) || (a === y && groups.has(x)));

export const SNATCH_BOARDS = 3;
export const SNATCH_SIZE = 4;
/** Seconds before Gadit grabs the card, counted from the end of the read-aloud. */
export const SNATCH_WAIT = { words: 9, questions: 8 };

/** One board: four cards and the order their clues come in. */
export type SnatchBoard = { cards: Array<{ w: string; clue: string; say?: string }>; order: number[] };
/** The recording of a line with the word left out (the line after the gap). */
export const snatchSayUrl = (say: string) => `/play/snatch/he/${say}.mp3?v=1`;
/** The part of a line after its gap: what the recording says. */
export const afterGap = (clue: string) => clue.replace(/^\s*_+\s*/, "");

const shuffle = <T,>(xs: T[], rand: () => number): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

/** Boards of question words: four groups per board, each card with one of its two lines, words seen least so far first. */
export function questionBoards(rand: () => number = Math.random): SnatchBoard[] {
  const used = new Map<string, number>();
  const boards: SnatchBoard[] = [];
  for (let b = 0; b < SNATCH_BOARDS; b++) {
    const pool = shuffle(QUESTION_WORDS, rand).sort((x, y) => (used.get(x.w) ?? 0) - (used.get(y.w) ?? 0));
    const groups = new Set<string>();
    const cards: Array<{ w: string; clue: string; say?: string }> = [];
    for (const q of pool) {
      if (cards.length >= SNATCH_SIZE) break;
      if (groups.has(q.group) || clashes(q.group, groups)) continue;
      groups.add(q.group);
      used.set(q.w, (used.get(q.w) ?? 0) + 1);
      const usable = q.clues.filter((c) => !c.includes("____") || q.say);
      const clue = usable[Math.floor(rand() * usable.length)];
      cards.push({ w: q.w, clue, ...(clue.includes("____") && q.say ? { say: q.say } : {}) });
    }
    boards.push({ cards, order: shuffle(cards.map((_, i) => i), rand) });
  }
  return boards;
}

/**
 * Boards from the child's own words: a word and its meaning (the simple one
 * when there is one). Words that look alike or share a meaning are kept off
 * the same board. Empty when there are fewer than four usable words.
 */
export function wordBoards(words: Array<{ word: string; meaning: string }>, rand: () => number = Math.random): SnatchBoard[] {
  const norm = (s: string) => s.trim().toLowerCase().replace(/[\u0591-\u05C7]/g, "").replace(/[-\u05BE]/g, " ");
  const seen = new Set<string>();
  const usable = shuffle(words, rand).filter((x) => {
    const w = norm(x.word); const m = norm(x.meaning);
    // A meaning that holds the word, or a part of it ("אי שוויון" in "אי שוויון קווי"), gives the card away.
    const leaks = m.includes(w) || w.split(/\s+/).some((part) => part.length >= 3 && m.includes(part));
    if (!w || !m || m.length < 4 || seen.has(w) || leaks) return false;
    seen.add(w);
    return true;
  });
  if (usable.length < SNATCH_SIZE) return [];
  const boards: SnatchBoard[] = [];
  let at = 0;
  for (let b = 0; b < SNATCH_BOARDS; b++) {
    const cards: Array<{ w: string; clue: string }> = [];
    const meanings = new Set<string>();
    for (let k = 0; k < usable.length && cards.length < SNATCH_SIZE; k++) {
      const x = usable[(at + k) % usable.length];
      if (cards.some((c) => c.w === x.word) || meanings.has(norm(x.meaning))) continue;
      meanings.add(norm(x.meaning));
      cards.push({ w: x.word, clue: x.meaning.trim() });
    }
    at += SNATCH_SIZE;
    if (cards.length === SNATCH_SIZE) boards.push({ cards, order: shuffle(cards.map((_, i) => i), rand) });
  }
  return boards;
}
