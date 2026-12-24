/**
 * The puzzles' wording (word search, crossword, arrowword, their level
 * chooser and the print sheet) in the UI languages beyond the ones written
 * into the game files (Gadi 2026-12-24: every game in the child's own
 * interface language). Translated from the English and the Hebrew by
 * scripts/puzzles-i18n.mjs into puzzles-i18n.json; {n} and {of} stand for
 * numbers. Japanese and Chinese have the print sheet only: the puzzles need
 * letters, and those are written in characters (lib/puzzles/word-search NO_GRID_LANGS).
 */
import RAW from "./puzzles-i18n.json";

export type PuzzleKey =
  | "pick" | "level" | "change" | "easy" | "medium" | "hard" | "ageEasy" | "ageMedium" | "ageHard"
  | "clueEasyWords" | "clueMedium" | "clueHard" | "searchEasy" | "searchMedium" | "searchHard"
  | "hints0" | "hints1" | "hintsN" | "building" | "sentence" | "hint" | "erase"
  | "wsTitle" | "wsDesc" | "wsPrompt" | "wsFound" | "wsDone" | "wsWords"
  | "cwTitle" | "cwDesc" | "across" | "down" | "cwDone" | "solved" | "tapCell" | "picClue"
  | "awTitle" | "awDesc" | "awDone" | "tap" | "bank"
  | "print" | "name" | "date" | "scan" | "answers";

const DATA = RAW as Record<string, Partial<Record<PuzzleKey, string>>>;

/** The English, for a key a language is still missing. */
const EN: Record<PuzzleKey, string> = {
  pick: "Which level?", level: "Level", change: "Change level", easy: "Easy", medium: "Medium", hard: "Hard",
  ageEasy: "Ages 6 to 8", ageMedium: "Ages 9 to 11", ageHard: "Ages 12 and up",
  clueEasyWords: "Short words, with clues in simple words", clueMedium: "Your words, explained in simple words", clueHard: "Longer words and full clues",
  searchEasy: "A small grid and short words", searchMedium: "A medium grid, words in reading direction", searchHard: "A big grid, words backwards too",
  hints0: "Solved with no hints", hints1: "Solved with 1 hint", hintsN: "Solved with {n} hints",
  building: "Setting up the grid", sentence: "The word is missing from the sentence", hint: "Hint", erase: "Erase a letter",
  wsTitle: "Word Searches", wsDesc: "Your words are hidden in the grid. Drag a finger along a word to find it",
  wsPrompt: "Drag your finger along a word you spot in the grid", wsFound: "Found {n} of {of}", wsDone: "You found every word", wsWords: "Hidden words",
  cwTitle: "Crosswords", cwDesc: "Your words cross each other. The clue is the definition, sometimes a picture",
  across: "Across", down: "Down", cwDone: "You solved the crossword", solved: "{n} of {of}", tapCell: "Tap a square to see its clue", picClue: "What is in the picture?",
  awTitle: "Arrowwords", awDesc: "The clues sit inside the grid, with an arrow to the word. Like a newspaper, with your words",
  awDone: "You solved the arrowword", tap: "Tap a clue or a square", bank: "Word bank",
  print: "Print", name: "Name", date: "Date", scan: "Scan to play on a screen", answers: "Answers",
};

/** Does this language have its own puzzle wording (beyond the game files)? */
export const hasPuzzleText = (lang: string, key: PuzzleKey = "wsTitle") => !!DATA[lang]?.[key];

/** A puzzle text in `lang`, English where that language still lacks it. */
export function pzText(lang: string, key: PuzzleKey): string {
  return DATA[lang]?.[key] || EN[key];
}

/** A text with its numbers put in ({n}, {of}). */
export function pzFill(tpl: string, n: number, of?: number): string {
  return tpl.replace(/\{n\}/g, String(n)).replace(/\{of\}/g, String(of ?? ""));
}
