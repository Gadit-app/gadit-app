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
 *
 * Every other UI language written in letters (2026-12-24, Gadi: every game in
 * every language): a smaller native bank of general topics per language
 * (scripts/arrow-themes-build.mjs, public/play-content/<lang>/arrow-themes.json,
 * the topic list and the words in one file), loaded once per visit by
 * arrowword-themes-remote.ts and registered here. arrow-themes-banks.json says,
 * without loading anything, which languages have one. The functions below take
 * the language last and default to Hebrew, so the Hebrew game reads exactly as before.
 */
import bank from "./arrowword-themes-he.json";
import BANKS from "./arrow-themes-banks.json";
import type { PuzzleLevel } from "@/components/play/puzzle-levels";

export type ThemeGroup = "topics" | "holidays" | "knowledge" | "language";
export type ArrowTheme = { k: string; g: ThemeGroup; i: string; t: string };
/** One entry: the answer, the short clue for the cell, the fuller clue for the panel. */
export type ThemeEntry = { w: string; c: string; f: string };

type Sets = Record<string, [string, string, string][]>;
let SETS: Sets | null = null;
let loading: Promise<void> | null = null;

export const ARROW_THEMES: ArrowTheme[] = (bank as unknown as { themes: ArrowTheme[] }).themes;

/** The banks of the other languages, once loaded. */
const OTHER = new Map<string, { themes: ArrowTheme[]; sets: Sets; blend: boolean }>();
const HAS_BANK = new Set((BANKS as { langs?: string[] }).langs ?? []);

/** Does `lang` have arrowwords by topic (Hebrew built in; another language, a bank file)? Nothing loads. */
export const hasThemeBank = (lang: string): boolean => (lang === "he" ? ARROW_THEMES.length > 0 : HAS_BANK.has(lang));

/** The topics of `lang` (another language's after its bank is loaded). */
export function themesFor(lang = "he"): ArrowTheme[] {
  return lang === "he" ? ARROW_THEMES : OTHER.get(lang)?.themes ?? [];
}

/** True once the topics' words are loaded. */
export const themeSetsReady = (lang = "he"): boolean => (lang === "he" ? SETS !== null : OTHER.has(lang));

/** Loads the topics' words (once; later calls share the same load). Hebrew; the other languages load by arrowword-themes-remote.ts. */
export function loadThemeSets(): Promise<void> {
  if (SETS) return Promise.resolve();
  loading ??= import("./arrowword-sets-he.json").then((m) => { SETS = (m.default ?? m) as unknown as Sets; });
  return loading;
}

const GROUPS = new Set<string>(["topics", "holidays", "knowledge", "language"]);
/** A language's bank as fetched: kept when it has topics and their words (true), else ignored. */
export function registerThemeBank(lang: string, data: unknown): boolean {
  const d = data as { themes?: unknown; sets?: unknown; blend?: unknown } | null;
  if (lang === "he" || !d || !Array.isArray(d.themes) || !d.sets || typeof d.sets !== "object") return false;
  const sets: Sets = {};
  for (const [k, list] of Object.entries(d.sets as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue;
    sets[k] = list.filter((e): e is [string, string, string] => Array.isArray(e) && e.length >= 3 && e.every((x) => typeof x === "string" && x.length > 0));
  }
  const themes = (d.themes as Partial<ArrowTheme>[]).filter((t): t is ArrowTheme =>
    !!t && typeof t.k === "string" && typeof t.t === "string" && typeof t.i === "string" && GROUPS.has(String(t.g)) && (sets[`${t.k}-easy`]?.length ?? 0) > 0);
  if (!themes.length) return false;
  OTHER.set(lang, { themes, sets, blend: d.blend === true });
  return true;
}
export const THEME_GROUPS: ThemeGroup[] = ["topics", "holidays", "knowledge", "language"];

export function arrowTheme(key: string | null | undefined, lang = "he"): ArrowTheme | undefined {
  return key ? themesFor(lang).find((x) => x.k === key) : undefined;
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
const normHe = (s: string) => [...s].map((ch) => FINAL[ch] ?? ch).join("");
/** For comparing a word with a clue: Hebrew final letters read as regular ones; another language, without case. */
const normFor = (lang: string) => (lang === "he" ? normHe : (s: string) => s.normalize("NFC").toLowerCase());

/** All the checked entries of a topic at a level. */
export function themeEntries(key: string, level: PuzzleLevel, lang = "he"): ThemeEntry[] {
  const sets = lang === "he" ? SETS : OTHER.get(lang)?.sets;
  return (sets?.[`${key}-${level}`] ?? []).map(([w, c, f]) => ({ w, c, f }));
}

/** True when `text` gives the answer `w` away (Hebrew final letters read as regular ones; other languages without case). */
export function givesAway(text: string, w: string, lang = "he"): boolean {
  const norm = normFor(lang);
  return norm(text).includes(norm(w));
}

/**
 * A bank marked "blend" (the build marks the languages whose grid squares are
 * syllables or letters with their vowel or tone signs, Korean, Amharic, Hindi,
 * Bengali, Thai, Vietnamese, where a topic's words rarely share one, and the
 * languages with fewer checked entries a level): a board also takes the
 * topic's words of the levels beside its own, after its own (measured on the
 * banks 2026-12-24: Hindi 3.6 words a board from its own level, 8.1 with
 * these; Thai 6.2 and 10.5; Vietnamese 6.2 and 13.6).
 */
const BLEND: Record<PuzzleLevel, PuzzleLevel[]> = { easy: ["medium"], medium: ["easy", "hard"], hard: ["medium", "easy"] };
const blends = (lang: string) => lang !== "he" && !!OTHER.get(lang)?.blend;

function shuffled<T>(all: T[]): T[] {
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

/**
 * Words for one puzzle, shuffled. Never two entries where one gives the
 * other away: an answer inside another entry's clue ("הפך של חם" next to
 * the answer חם, "בירת צרפת" next to the answer צרפת) keeps only one of them.
 */
export function pickThemeEntries(key: string, level: PuzzleLevel, n: number, lang = "he"): ThemeEntry[] {
  const norm = normFor(lang);
  const blend = blends(lang);
  const own = shuffled(themeEntries(key, level, lang));
  const all = blend ? [...own, ...shuffled(BLEND[level].flatMap((l) => themeEntries(key, l, lang)))] : own;
  if (blend) n = Math.max(n, 40);
  // A harder level puts first the words the easier levels do not have (QA 2026-12-14: a medium board
  // reused 6 of the easy board's 10 words); the shared ones still fill in when the new ones run out.
  const lower = new Set((level === "hard" ? ["easy", "medium"] : level === "medium" ? ["easy"] : []).flatMap((l) => themeEntries(key, l as PuzzleLevel, lang).map((e) => norm(e.w))));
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
