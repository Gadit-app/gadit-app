/**
 * Arrowwords by topic (תשחצים לפי נושא), Hebrew (2026-12-14, Gadi: "at
 * least 100 arrowwords, on topics and general knowledge"; the formats come
 * from the scan of Israeli puzzle booklets). Each topic has its own words
 * for each level, each word with a short clue for the grid cell and a fuller
 * one for the panel.
 *
 * The bank is written once by a script (the topic list in
 * arrowword-themes-he.json ships with the games page; the words, about 200 KB,
 * in arrowword-sets-he.json load only when a topic is opened) and kept
 * only when an entry passes checks in code (letters only, length by level,
 * the word and its root never inside its clues), the Hebrew lexicon (proper
 * nouns excepted), a blind solve from the clue and the number of letters,
 * and an editor's check of full spelling and facts.
 */
import bank from "./arrowword-themes-he.json";
import type { PuzzleLevel } from "@/components/play/puzzle-levels";

export type ThemeGroup = "topics" | "holidays" | "knowledge" | "language";
export type ArrowTheme = { k: string; g: ThemeGroup; i: string; t: string };
/** One entry: the answer, the short clue for the cell, the fuller clue for the panel. */
export type ThemeEntry = { w: string; c: string; f: string };

type Sets = Record<string, [string, string, string][]>;
let SETS: Sets | null = null;
let loading: Promise<void> | null = null;

export const ARROW_THEMES: ArrowTheme[] = (bank as unknown as { themes: ArrowTheme[] }).themes;

/** True once the topics' words are loaded. */
export const themeSetsReady = (): boolean => SETS !== null;

/** Loads the topics' words (once; later calls share the same load). */
export function loadThemeSets(): Promise<void> {
  if (SETS) return Promise.resolve();
  loading ??= import("./arrowword-sets-he.json").then((m) => { SETS = (m.default ?? m) as unknown as Sets; });
  return loading;
}
export const THEME_GROUPS: ThemeGroup[] = ["topics", "holidays", "knowledge", "language"];

export function arrowTheme(key: string | null | undefined): ArrowTheme | undefined {
  return key ? ARROW_THEMES.find((x) => x.k === key) : undefined;
}

/**
 * A topic puzzle: how many of the topic's words the layout chooses from, and
 * the largest side (the crossword's; the arrowword adds one). Measured on the
 * bank: the topic's words are what limits a puzzle, not the side, so the
 * layout gets many and places as many as cross (2026-12-14).
 */
export function themeSettings(level: PuzzleLevel): { n: number; maxSide: number } {
  if (level === "easy") return { n: 16, maxSide: 8 };
  if (level === "medium") return { n: 18, maxSide: 10 };
  return { n: 22, maxSide: 12 };
}

const FINAL: Record<string, string> = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
const norm = (s: string) => [...s].map((ch) => FINAL[ch] ?? ch).join("");

/** All the checked entries of a topic at a level. */
export function themeEntries(key: string, level: PuzzleLevel): ThemeEntry[] {
  return (SETS?.[`${key}-${level}`] ?? []).map(([w, c, f]) => ({ w, c, f }));
}

/** True when `text` gives the answer `w` away (final letters read as regular ones). */
export function givesAway(text: string, w: string): boolean {
  return norm(text).includes(norm(w));
}

/**
 * Words for one puzzle, shuffled. Never two entries where one gives the
 * other away: an answer inside another entry's clue ("הפך של חם" next to
 * the answer חם, "בירת צרפת" next to the answer צרפת) keeps only one of them.
 */
export function pickThemeEntries(key: string, level: PuzzleLevel, n: number): ThemeEntry[] {
  const all = themeEntries(key, level);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  // A harder level puts first the words the easier levels do not have (QA 2026-12-14: a medium board
  // reused 6 of the easy board's 10 words); the shared ones still fill in when the new ones run out.
  const lower = new Set((level === "hard" ? ["easy", "medium"] : level === "medium" ? ["easy"] : []).flatMap((l) => themeEntries(key, l as PuzzleLevel).map((e) => norm(e.w))));
  if (lower.size) all.sort((a, b) => Number(lower.has(norm(a.w))) - Number(lower.has(norm(b.w))));
  const out: ThemeEntry[] = [];
  const leaks = (a: ThemeEntry, b: ThemeEntry) => norm(`${b.c} ${b.f}`).includes(norm(a.w));
  for (const e of all) {
    if (out.some((x) => norm(x.w) === norm(e.w) || leaks(e, x) || leaks(x, e))) continue;
    out.push(e);
    if (out.length >= n) break;
  }
  return out;
}
