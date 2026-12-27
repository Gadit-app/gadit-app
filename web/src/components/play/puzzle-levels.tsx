"use client";

/**
 * Levels for the puzzles: word search, crossword, arrowword (Gadi 2026-11-11:
 * "טקט" in a child's crossword is too hard; puzzles go by age). Three levels,
 * chosen on a small screen before the puzzle; the suggested one follows the
 * member's age, the last choice is remembered per person, and a chip above
 * the grid leads back to the choice.
 *   easy   (6-8):  first words of the bank only, 3-4 letters, the PICTURE is the clue
 *   medium (9-11): the child's words + the bank, up to 6 letters, the clue in simple words
 *   hard   (12+):  the puzzles as they were
 * Also here: the words a clue puzzle is built from, per level, their pictures
 * (looked up before the grid is drawn, so a word with no clue at all is never
 * placed), and the sentence-with-a-gap used by the second hint.
 *
 * Every UI language written in letters (2026-12-24): the bank is the built-in
 * Hebrew or English one on those interfaces, and on every other interface the
 * language's own starter words (public/play-content/<lang>/play-words.json),
 * their definition the clue. The child's own words play in any such language.
 */

import { useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import { useAuth } from "@/lib/auth-context";
import type { PlayWord } from "@/lib/play-engine";
import { dirForLang, shuffle, wordLangOf } from "@/lib/play-engine";
import { readKidsMode } from "@/lib/use-kids-mode";
import { HEBREW_BANK } from "@/lib/learn/hebrew-bank";
import { ENGLISH_BANK } from "@/lib/learn/english-bank";
import { getCuratedPlayPool } from "@/lib/play-content/curated-play-words";
import { ensurePlayWords } from "@/lib/play-content/remote";
import { gridLangOk, gridLetters, gridWord, minLetters, sparseGrid } from "@/lib/puzzles/word-search";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { hasPuzzleText, pzFill, pzText } from "./puzzles-i18n";

export type PuzzleLevel = "easy" | "medium" | "hard";
const LEVELS: PuzzleLevel[] = ["easy", "medium", "hard"];

type LCopy = { pick: string; level: string; change: string; names: Record<PuzzleLevel, string>; ages: Record<PuzzleLevel, string>; clueLines: Record<PuzzleLevel, string>; searchLines: Record<PuzzleLevel, string>; hints: (n: number) => string; building: string; sentence: string; clueEasyWords: string };
const L: Record<string, LCopy> = {
  he: {
    pick: "באיזו רמה משחקים?", level: "רמה", change: "החלפת רמה",
    names: { easy: "קל", medium: "בינוני", hard: "קשה" },
    ages: { easy: "גיל 6 עד 8", medium: "גיל 9 עד 11", hard: "גיל 12 ומעלה" },
    clueLines: { easy: "מילים קצרות, וההגדרה היא תמונה", medium: "המילים שלכם, עם הסבר במילים פשוטות", hard: "מילים ארוכות יותר והגדרות מלאות" },
    searchLines: { easy: "לוח קטן ומילים קצרות", medium: "לוח בינוני, המילים בכיוון הקריאה", hard: "לוח גדול, מילים גם הפוך" },
    hints: (n) => (n === 0 ? "פתרתם בלי רמזים" : n === 1 ? "פתרתם עם רמז אחד" : `פתרתם עם ${n} רמזים`),
    building: "מכינים את הלוח", sentence: "המילה חסרה במשפט", clueEasyWords: "מילים קצרות, עם הגדרות במילים פשוטות",
  },
  en: {
    pick: "Which level?", level: "Level", change: "Change level",
    names: { easy: "Easy", medium: "Medium", hard: "Hard" },
    ages: { easy: "Ages 6 to 8", medium: "Ages 9 to 11", hard: "Ages 12 and up" },
    clueLines: { easy: "Short words, and the clue is a picture", medium: "Your words, explained in simple words", hard: "Longer words and full clues" },
    searchLines: { easy: "A small grid and short words", medium: "A medium grid, words in reading direction", hard: "A big grid, words backwards too" },
    hints: (n) => (n === 0 ? "Solved with no hints" : n === 1 ? "Solved with 1 hint" : `Solved with ${n} hints`),
    building: "Setting up the grid", sentence: "The word is missing from the sentence", clueEasyWords: "Short words, with clues in simple words",
  },
  ar: {
    pick: "أي مستوى؟", level: "المستوى", change: "تغيير المستوى",
    names: { easy: "سهل", medium: "متوسط", hard: "صعب" },
    ages: { easy: "من 6 إلى 8 سنوات", medium: "من 9 إلى 11 سنة", hard: "من 12 سنة فما فوق" },
    clueLines: { easy: "كلمات قصيرة، والتعريف صورة", medium: "كلماتكم، مع شرح بكلمات بسيطة", hard: "كلمات أطول وتعريفات كاملة" },
    searchLines: { easy: "شبكة صغيرة وكلمات قصيرة", medium: "شبكة متوسطة، الكلمات باتجاه القراءة", hard: "شبكة كبيرة، والكلمات بالعكس أيضًا" },
    hints: (n) => (n === 0 ? "الحل بدون تلميحات" : n === 1 ? "الحل بتلميح واحد" : `عدد التلميحات: ${n}`),
    building: "نجهّز الشبكة", sentence: "الكلمة ناقصة في الجملة", clueEasyWords: pzText("ar", "clueEasyWords"),
  },
  ru: {
    pick: "Какой уровень?", level: "Уровень", change: "Сменить уровень",
    names: { easy: "Лёгкий", medium: "Средний", hard: "Сложный" },
    ages: { easy: "6-8 лет", medium: "9-11 лет", hard: "12 лет и старше" },
    clueLines: { easy: "Короткие слова, подсказка в картинке", medium: "Ваши слова с объяснением простыми словами", hard: "Слова длиннее и полные определения" },
    searchLines: { easy: "Маленькая сетка и короткие слова", medium: "Средняя сетка, слова в направлении чтения", hard: "Большая сетка, слова и задом наперёд" },
    hints: (n) => (n === 0 ? "Решено без подсказок" : n === 1 ? "Решено с 1 подсказкой" : `Решено с подсказками: ${n}`),
    building: "Готовим сетку", sentence: "В предложении не хватает слова", clueEasyWords: pzText("ru", "clueEasyWords"),
  },
};
/** The other UI languages, from puzzles-i18n. */
function levelCopyOf(lang: string): LCopy {
  const x = (k: Parameters<typeof pzText>[1]) => pzText(lang, k);
  return {
    pick: x("pick"), level: x("level"), change: x("change"),
    names: { easy: x("easy"), medium: x("medium"), hard: x("hard") },
    ages: { easy: x("ageEasy"), medium: x("ageMedium"), hard: x("ageHard") },
    clueLines: { easy: x("clueEasyWords"), medium: x("clueMedium"), hard: x("clueHard") },
    searchLines: { easy: x("searchEasy"), medium: x("searchMedium"), hard: x("searchHard") },
    hints: (n) => (n === 0 ? x("hints0") : n === 1 ? x("hints1") : pzFill(x("hintsN"), n)),
    building: x("building"), sentence: x("sentence"), clueEasyWords: x("clueEasyWords"),
  };
}
const MORE = new Map<string, LCopy>();
export const levelCopy = (lang: string): LCopy => {
  if (L[lang]) return L[lang];
  if (!hasPuzzleText(lang, "pick")) return L.en;
  let c = MORE.get(lang);
  if (!c) { c = levelCopyOf(lang); MORE.set(lang, c); }
  return c;
};

/** The level suggested for this player: by age, else by Kids Mode. */
export function defaultLevel(age: number | null, kids: boolean): PuzzleLevel {
  if (typeof age === "number") return age <= 8 ? "easy" : age <= 11 ? "medium" : "hard";
  return kids ? "medium" : "hard";
}
const keyFor = (uid: string | undefined) => `gadit-puzzle-level:${uid ?? "anon"}`;
function readLevel(uid: string | undefined): PuzzleLevel | null {
  try { const v = window.localStorage.getItem(keyFor(uid)); return v === "easy" || v === "medium" || v === "hard" ? v : null; } catch { return null; }
}
function writeLevel(uid: string | undefined, l: PuzzleLevel) { try { window.localStorage.setItem(keyFor(uid), l); } catch { /* not remembered */ } }

/** The level of this sitting: null until picked on the chooser; `reopen` leads back to it. */
export function usePuzzleLevel() {
  const { user, memberAge } = useAuth();
  const [kids] = useState(() => readKidsMode());
  const [picked, setPicked] = useState<PuzzleLevel | null>(null);
  const [reopened, setReopened] = useState(false);
  const uid = user?.uid;
  const stored = useMemo(() => readLevel(uid), [uid]);
  const suggested = picked ?? stored ?? defaultLevel(memberAge, kids);
  // The question is asked only when nothing answers it (the council, 2026-11-30): a level chosen
  // before, or the child's age, starts the puzzle straight away; the chip above the grid changes it.
  const known = stored ?? (typeof memberAge === "number" ? defaultLevel(memberAge, kids) : null);
  const level = reopened ? null : picked ?? known;
  const choose = (l: PuzzleLevel) => { writeLevel(uid, l); setPicked(l); setReopened(false); };
  return { level, suggested, kids, choose, reopen: () => { setPicked(null); setReopened(true); } };
}

/** about: one line that says what this puzzle is (the council, 2026-11-29: the crossword and the arrowword opened on the same screen). */
export function LevelChooser({ title, about, kind, suggested, onPick, onExit, lang, t, lines: own }: { title: string; about?: string; kind: "clue" | "search"; suggested: PuzzleLevel; onPick: (l: PuzzleLevel) => void; onExit: () => void; lang: string; t: PlayT; lines?: Record<PuzzleLevel, string> }) {
  const c = levelCopy(lang);
  // A puzzle that differs from the usual (a topic arrowword) says what its own levels are.
  // The easy clue is a picture where the bank has pictures (the Hebrew and English banks); elsewhere simple words.
  const lines = own ?? (kind === "clue" ? (PIC_BANK.has(lang) ? c.clueLines : { ...c.clueLines, easy: c.clueEasyWords }) : c.searchLines);
  return (
    <div className="wb-play-stage pz-levels">
      <style>{LEVEL_CSS}</style>
      <PlayHeader title={title} onExit={onExit} t={t} />
      <div className="wb-play-question pz-levels-q" dir={dirForLang(lang)}>
        {about ? <p className="pz-levels-about">{about}</p> : null}
        <div className="pz-levels-title">{c.pick}</div>
        {LEVELS.map((l) => (
          <button key={l} type="button" className={`pz-level is-${l}${l === suggested ? " is-suggested" : ""}`} data-level={l} onClick={() => onPick(l)}>
            <b>{c.names[l]}</b>
            <span className="pz-level-age">{c.ages[l]}</span>
            <span className="pz-level-line">{lines[l]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Above the grid: the level being played; a tap leads back to the chooser. */
export function LevelChip({ level, onChange, lang }: { level: PuzzleLevel; onChange: () => void; lang: string }) {
  const c = levelCopy(lang);
  return (
    <button type="button" className="pz-chip" onClick={onChange} aria-label={c.change} dir={dirForLang(lang)}>
      {c.level}: <b>{c.names[level]}</b> <span aria-hidden="true">⇄</span>
    </button>
  );
}

// ─── The words of a clue puzzle (crossword, arrowword) ──────────

export type ClueItem = {
  /** lang: the word's language (any language written in letters). */
  word: string; lang: string; clue: string; pic?: string; example?: string;
  /** Easy level only: one of the child's own words, kept aside for when the pictures do not come. */
  spare?: boolean;
  /** A word of the built-in bank or of the language's starter words (its clue is its definition already). */
  bank?: boolean;
};

/** The first clause of a definition, short enough for a clue (the full stops and commas of every script: Hindi ।, Arabic ،, Amharic ።). */
export function shortClue(meaning: string): string {
  const m = meaning.replace(/\s+/g, " ").trim();
  const first = m.split(/[.;:!?;。．！？।॥؛؟።፤]/)[0].trim();
  // A first sentence that already fits stays whole: cut at its comma, "Так говорят о том, что..." left
  // "Так говорят о том" (night QA 2026-12-27).
  if (first.split(" ").length <= 12) return first;
  // At a comma only when what comes before it says enough ("Это место, где дети учатся" stays whole).
  const parts = first.split(/([,،፣、，] )/);
  let cut = parts[0];
  for (let i = 1; i + 1 < parts.length && cut.split(" ").length < 3; i += 2) cut += parts[i] + parts[i + 1];
  cut = cut.trim();
  const words = cut.split(" ");
  return words.length > 12 ? words.slice(0, 12).join(" ") + "…" : cut;
}

const NIQQUD = /[֑-ׇ]/g;
/** An example sentence of the word with the word left out, for the second hint. Only a stored example. */
export function blankExample(word: string, examples: string[] | undefined): string | undefined {
  const w = word.replace(NIQQUD, "").toLowerCase();
  if (w.length < 2) return undefined;
  for (const ex of examples ?? []) {
    const plain = ex.replace(NIQQUD, "");
    const at = plain.toLowerCase().indexOf(w);
    if (at < 0 || plain.length > 140) continue;
    // The whole word only: "cat" inside "category" gave the hint "____egory". A Hebrew
    // word may carry a prefix letter before it (בבית), never more letters after it.
    const letter = /[\p{L}\p{M}]/u;
    const before = plain[at - 1] ?? " ", after = plain[at + w.length] ?? " ";
    if (letter.test(after) || (letter.test(before) && !/[א-ת]/.test(w))) continue;
    const out = plain.slice(0, at) + "____" + plain.slice(at + w.length);
    if (!out.toLowerCase().includes(w)) return out;
  }
  return undefined;
}

export type ClueSettings = { maxLen: number; n: number; maxSide: number };
/** Grid and word sizes per level. `hardSide` is the grown-up grid of the game. */
export function clueSettings(level: PuzzleLevel, kids: boolean, hardSide: number): ClueSettings {
  if (level === "easy") return { maxLen: 4, n: 4, maxSide: 6 };
  if (level === "medium" || kids) return { maxLen: 6, n: 5, maxSide: 8 };
  return { maxLen: hardSide, n: 8, maxSide: hardSide };
}

/** UI languages whose bank words come with a picture (the built-in Hebrew and English banks). */
const PIC_BANK = new Set(["he", "en"]);

/** The language a puzzle's words are in when nothing else decides: the UI language. */
export const gridLangFor = (ui: string) => ui;

/** May the bank of `of` fill a puzzle on this interface? The UI language's own bank always; the
 *  Hebrew and English interfaces also each other's (English learning, as before); never a language
 *  the child did not look the word up in otherwise (Gadi 2026-12-24). */
const bankAllowed = (ui: string, of: string) => of === ui || (ui === "he" && of === "en") || (ui === "en" && of === "he");

/**
 * The starter words of a language beyond he/en (loaded by useStarterBank): the kids list in Kids
 * Mode, both lists for grown-ups. Only words that are really in that language (while a file is
 * missing the pool falls back to English, which is no bank for another language).
 */
export function starterWords(lang: string, kids: boolean): PlayWord[] {
  if (lang === "he" || lang === "en" || !gridLangOk(lang)) return [];
  const list = kids ? getCuratedPlayPool(lang, true) : [...getCuratedPlayPool(lang, true), ...getCuratedPlayPool(lang, false)];
  const seen = new Set<string>();
  return list.filter((p) => wordLangOf(p) === lang && !seen.has(p.word) && !!seen.add(p.word));
}

/** Every letter (grid cell) the starter words of a language use: the fill of a word search, the keys of a keyboard. */
const LETTERS = new Map<string, string[]>();
export function languageLetters(lang: string): string[] {
  const hit = LETTERS.get(lang);
  if (hit) return hit;
  const words = starterWords(lang, false);
  const out = [...new Set(words.flatMap((p) => gridLetters(p.word, lang)))];
  if (words.length) LETTERS.set(lang, out);
  return out;
}

/**
 * The bank words of `of` that fit (3 to maxLen letters). maxD caps the built-in banks' difficulty;
 * starter words have none, so a short list is let up to two letters longer (`cap`), as Indic and
 * Amharic words are short in letters and long ones are few in the kids list.
 */
function bankItems(ui: string, maxD: number, maxLen: number, of: string = gridLangFor(ui), kids = false, cap = maxLen): ClueItem[] {
  if (!bankAllowed(ui, of) || !gridLangOk(of)) return [];
  const sized = (all: ClueItem[], top: number) => all.filter((x) => { const k = gridLetters(x.word, x.lang).length; return k >= minLetters(x.lang) && k <= top; });
  if (of === "he" || of === "en") {
    const all: ClueItem[] = of === "he"
      ? HEBREW_BANK.filter((x) => !/[\s-]/.test(x.w) && x.en && x.d <= maxD).map((x) => ({ word: x.w, lang: "he", clue: "", pic: x.en, bank: true }))
      : ENGLISH_BANK.filter((x) => !/[\s'-]/.test(x.w) && x.d <= maxD).map((x) => ({ word: x.w, lang: "en", clue: ui === "ar" ? x.ar : ui === "ru" ? x.ru : ui === "he" ? x.he : "", pic: x.w, bank: true }));
    return sized(all, maxLen);
  }
  // The easy level asks for short first words: the kids list.
  const all: ClueItem[] = starterWords(of, kids || maxD <= 2)
    .filter((p) => gridWord(p.word))
    .map((p) => ({ word: p.word.trim(), lang: of, clue: shortClue(p.meaning || ""), example: blankExample(p.word, p.examples), bank: true }))
    .filter((x) => x.clue);
  let out = sized(all, maxLen);
  for (let top = maxLen + 1; out.length < 10 && top <= cap; top++) out = sized(all, top);
  return out;
}

/** The child's own words that fit the grid, by language, each with its clue in words and its picture word. */
function ownItems(pool: PlayWord[], simple: boolean, maxLen: number, ui: string): Map<string, ClueItem[]> {
  const groups = new Map<string, ClueItem[]>();
  // A starter word that came in with the pool is a bank word (its clue is its definition already).
  const starters = new Set(starterWords(ui, false).map((p) => p.word.trim().toLowerCase()));
  for (const p of pool) {
    const w = p.word.trim();
    const l = wordLangOf(p);
    if (!gridWord(w) || !gridLangOk(l)) continue;
    const len = gridLetters(w, l).length;
    if (len < minLetters(l) || len > maxLen) continue;
    const clue = shortClue((simple && p.simple) || p.meaning || "");
    const pic = p.picWord ?? (l === "en" ? w : undefined);
    if (!clue && !pic) continue;
    const g = groups.get(l) ?? [];
    if (!g.some((x) => x.word.toLowerCase() === w.toLowerCase())) g.push({ word: w, lang: l, clue, pic, example: blankExample(w, p.examples), bank: l === ui && starters.has(w.toLowerCase()) ? true : undefined });
    groups.set(l, g);
  }
  return groups;
}

/** Candidate words for a clue puzzle, more than the grid needs: some may have no picture or not cross in. */
export function clueCandidates(pool: PlayWord[], ui: string, level: PuzzleLevel, s: ClueSettings, kids = false): ClueItem[] {
  if (!gridLangOk(ui)) return [];
  if (level === "easy") {
    const bank = shuffle(bankItems(ui, 2, s.maxLen, gridLangFor(ui), true, s.maxSide)).slice(0, 48);
    // When the pictures do not come (the lookup failed), a bank word has nothing to show as
    // its clue. The child's own short words stand by with their meaning in simple words, so
    // the puzzle is built from words that have a clue (Gadi 2026-11-12).
    const have = new Set(bank.map((x) => x.word.toLowerCase()));
    const own = (ownItems(pool, true, s.maxLen, ui).get(bank[0]?.lang ?? gridLangFor(ui)) ?? [])
      .filter((x) => x.clue && !have.has(x.word.toLowerCase()))
      .map((x): ClueItem => ({ ...x, pic: undefined, spare: true }));
    return [...bank, ...shuffle(own).slice(0, 12)];
  }
  const groups = ownItems(pool, level === "medium", s.maxLen, ui);
  let best: ClueItem[] = [];
  for (const [l, g] of groups) if (g.length > best.length || (g.length === best.length && l === ui)) best = g;
  // Words of most languages cross less often than Hebrew and English ones (syllables in a cell, more letters): more to choose from.
  if (best.length >= 5) return shuffle(best).slice(0, sparseGrid(best[0].lang) ? 40 : s.n + 6);
  // Too few of the child's words: the bank fills in, in the language of those words (a grid
  // holds one language), and never a word that is already there (a double could not be finished).
  // No bank in that language on this interface: the UI language's words and its bank.
  const maxD = level === "medium" ? 3 : 5;
  let fits = best[0] ? bankItems(ui, maxD, s.maxLen, best[0].lang, kids, s.maxSide) : [];
  if (!fits.length) { best = groups.get(gridLangFor(ui)) ?? []; fits = bankItems(ui, maxD, s.maxLen, gridLangFor(ui), kids, s.maxSide); }
  const have = new Set(best.map((x) => x.word.toLowerCase()));
  return [...shuffle(best), ...shuffle(fits.filter((x) => !have.has(x.word.toLowerCase()))).slice(0, sparseGrid(fits[0]?.lang ?? "en") ? 40 : 24)];
}

/** The bank words of a word search (no clue needed): `easy` keeps to the first, short words. */
export function searchBank(ui: string, of: string, maxLen: number, easy: boolean, kids: boolean): ClueItem[] {
  return bankItems(ui, easy ? 2 : 99, maxLen, of, kids || easy, maxLen + (easy ? 2 : 0));
}

/** The child's own words of a word search, by language (any language written in letters). */
export function searchOwn(pool: PlayWord[], maxLen: number): Map<string, Array<{ word: string; meaning: string; lang: string }>> {
  const groups = new Map<string, Array<{ word: string; meaning: string; lang: string }>>();
  for (const p of pool) {
    const w = p.word.trim();
    const l = wordLangOf(p);
    if (!gridWord(w) || !gridLangOk(l)) continue;
    const k = gridLetters(w, l).length;
    if (k < minLetters(l) || k > maxLen) continue;
    const g = groups.get(l) ?? [];
    if (!g.some((x) => x.word.toLowerCase() === w.toLowerCase())) g.push({ word: w, meaning: p.meaning, lang: l });
    groups.set(l, g);
  }
  return groups;
}

/** May a word search on this interface fill in with the bank of `of`? */
export const searchBankFor = (ui: string, of: string | undefined) => (of && bankAllowed(ui, of) ? of : gridLangFor(ui));

/**
 * The starter words of the UI language have loaded (at once on the Hebrew and English interfaces,
 * whose banks are built in). The puzzles wait for them, so no English shows in their place.
 */
export function useStarterBank(lang: string): boolean {
  const builtIn = lang === "he" || lang === "en" || !gridLangOk(lang);
  const [loaded, setLoaded] = useState<string | null>(null);
  useEffect(() => {
    if (builtIn) return;
    let alive = true;
    void ensurePlayWords(lang).then(() => { if (alive) setLoaded(lang); });
    return () => { alive = false; };
  }, [lang, builtIn]);
  return builtIn || loaded === lang;
}

// ─── The on-screen keyboard of the crossword and the arrowword ──────────

export const HE_KEYS = ["קראטופ", "שדגכעיחל", "זסבהנמצת"];
export const EN_KEYS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];

/** Keys in rows of about the same length, at most 11 a row. */
function rowsOf(keys: string[], most = 11): string[][] {
  if (!keys.length) return [];
  const n = Math.ceil(keys.length / most);
  const per = Math.ceil(keys.length / n);
  return Array.from({ length: n }, (_, i) => keys.slice(i * per, (i + 1) * per));
}

/**
 * The keyboard of a puzzle in `lang`, row by row, `letters` the letters of its words.
 * Hebrew and English: their keyboards. A Latin-script language: the English keyboard and a
 * row of its own letters (Ñ, Ä, Ç...). A script of a few dozen letters (Cyrillic, Greek,
 * Arabic): the whole alphabet in its order. A script whose letters are syllables or joined
 * signs (Hindi, Bengali, Thai, Amharic, Korean), hundreds of them: the board's own letters and
 * a few others of the language, in its order.
 */
export function keyRows(lang: string, letters: string[]): string[][] {
  if (lang === "he") return HE_KEYS.map((r) => [...r]);
  if (lang === "en") return EN_KEYS.map((r) => [...r]);
  const own = [...new Set(letters)];
  const all = [...new Set([...languageLetters(lang), ...own])];
  let order: (a: string, b: string) => number;
  try { const coll = new Intl.Collator(lang); order = coll.compare; } catch { order = (a, b) => a.localeCompare(b); }
  // A few letters of the language beside the board's own, the same ones for the same board:
  // a run of neighbours in the alphabet's order (कि की कु), so they look like the right ones.
  const others = (n: number) => {
    const pool = all.filter((ch) => !own.includes(ch)).sort(order);
    if (pool.length <= n) return pool;
    let h = 0;
    for (const ch of own.join("")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return Array.from({ length: n }, (_, i) => pool[(h + i) % pool.length]);
  };
  if (own.length && own.every((ch) => /^\p{Script=Latin}/u.test(ch))) {
    const latin = all.filter((ch) => /^\p{Script=Latin}/u.test(ch));
    const extra = latin.filter((ch) => !/^[A-Z]$/.test(ch));
    const ownExtra = own.filter((ch) => !/^[A-Z]$/.test(ch));
    const row = (extra.length <= 20 ? extra : [...new Set([...ownExtra, ...extra.filter((ch) => !ownExtra.includes(ch)).slice(0, Math.max(0, 12 - ownExtra.length))])]).sort(order);
    return [...EN_KEYS.map((r) => [...r]), ...rowsOf(row, 10)];
  }
  if (all.length <= 40) return rowsOf(all.sort(order));
  return rowsOf([...own, ...others(Math.max(6, 18 - own.length))].sort(order));
}

/** The words the grid is built from: only words that have a clue to show (easy: a picture). */
export function clueItems(cands: ClueItem[], pics: Record<string, string>, level: PuzzleLevel, n: number): ClueItem[] {
  const hasPic = (x: ClueItem) => !!x.pic && !!pics[x.pic.toLowerCase()];
  const withPic = cands.filter((x) => !x.spare && hasPic(x));
  // Easy without (enough) pictures: every word that has a clue in words, never a word with no clue at all.
  const usable = level === "easy" && withPic.length >= 3 ? withPic : cands.filter((x) => x.clue || hasPic(x));
  // Never back to all the candidates: that placed words with nothing to go on. A small puzzle is fine.
  const from = usable;
  const one = from[0]?.lang;
  // The grid keeps at most n + 3 of them (puzzleMax); where words cross less often it gets more to choose from.
  const room = one && sparseGrid(one) ? 40 : n + 3;
  // No answer inside another word's clue (QA 2026-12-14: "שפה" was the answer and "...בשפה" another clue),
  // as the topic puzzles already guard: a word that would give one away, or be given away, is left out.
  const fold = (t: string) => t.toLowerCase().replace(/[ךםןףץ]/g, (c) => ({ "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" })[c] ?? c);
  const kept: ClueItem[] = [];
  for (const x of from.filter((y) => y.lang === one)) {
    const w = fold(x.word), c = fold(x.clue ?? "");
    // Nor a clue that holds its own answer (a definition that repeats its word).
    if (w.length >= 3 && c.includes(w)) continue;
    const leaks = kept.some((k) => (w.length >= 3 && fold(k.clue ?? "").includes(w)) || (k.word.length >= 3 && c.includes(fold(k.word))));
    if (!leaks) kept.push(x);
    if (kept.length >= room) break;
  }
  return kept;
}

/** The most words a clue puzzle places (the grid gets more candidates than that in some languages, clueItems). */
export const puzzleMax = (n: number) => n + 3;

/** Pictures of the candidate words (a read-only lookup). `ready` turns true when they arrived, or could not. */
export function useCluePics(user: User | null, cands: ClueItem[]): { pics: Record<string, string>; ready: boolean } {
  const [state, setState] = useState<{ for: ClueItem[] | null; pics: Record<string, string> }>({ for: null, pics: {} });
  const want = useMemo(() => [...new Set(cands.map((x) => x.pic).filter((x): x is string => !!x))].slice(0, 60), [cands]);
  useEffect(() => {
    let alive = true;
    // Once only: an answer that arrives after the 6s give-up must not redraw a grid being solved.
    let settled = false;
    const done = (pics: Record<string, string>) => { if (alive && !settled) { settled = true; setState({ for: cands, pics }); } };
    if (!user || !want.length) { done({}); return; }
    const giveUp = setTimeout(() => done({}), 6000);
    void (async () => {
      try {
        const r = await fetch("/api/play/images", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ words: want }) });
        const got = r.ok ? (((await r.json()) as { images?: Record<string, string> }).images ?? {}) : {};
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(got)) out[k.toLowerCase()] = v;
        clearTimeout(giveUp); done(out);
      } catch { clearTimeout(giveUp); done({}); }
    })();
    return () => { alive = false; clearTimeout(giveUp); };
  }, [user, cands, want]);
  return { pics: state.for === cands ? state.pics : {}, ready: state.for === cands };
}

export const LEVEL_CSS = `
.pz-levels-about { margin: 0 0 6px; font-size: 15px; line-height: 1.45; text-align: center; color: #33424f; }
.pz-levels .pz-levels-q { display: grid; gap: 12px; justify-items: stretch; width: min(92vw, 420px); margin-inline: auto; }
.pz-levels-title { text-align: center; font-size: 22px; font-weight: 800; color: #14202b; }
.pz-level { display: grid; gap: 2px; text-align: start; padding: 14px 18px; border-radius: 18px; border: 2px solid #d9d2c0; background: #fffdf6; color: #14202b; font: inherit; cursor: pointer; box-shadow: 0 3px 0 #0001; }
.pz-level b { font-size: 21px; font-weight: 800; }
.pz-level.is-easy b { color: #0a7a3d; }
.pz-level.is-medium b { color: #b45309; }
.pz-level.is-hard b { color: #b3261e; }
.pz-level-age { font-size: 14px; font-weight: 700; color: #374151; }
.pz-level-line { font-size: 15px; color: #374151; }
.pz-level.is-suggested { border-color: #0a7472; background: #e6f6f4; box-shadow: 0 3px 0 #0a747233; }
.pz-level:active { transform: translateY(1px); box-shadow: none; }
.pz-chip { font: inherit; font-size: 14px; font-weight: 600; padding: 5px 14px; border-radius: 999px; border: 1.5px solid #0a7472; background: #ffffff; color: #0a7472; cursor: pointer; }
.pz-chip b { font-weight: 800; }
.pz-wait { min-height: 200px; display: grid; place-items: center; font-size: 18px; font-weight: 600; color: #14202b; }
.pz-hintbox { display: grid; justify-items: center; gap: 4px; padding: 8px 14px; border-radius: 14px; background: #fff7d6; border: 1.5px solid #f2b705; color: #14202b; font-size: 16px; line-height: 1.5; max-width: 52ch; text-align: center; }
.pz-hintbox small { font-size: 12px; font-weight: 700; color: #7a5326; }
.pz-hintbox img { width: 110px; height: 110px; border-radius: 14px; object-fit: cover; }
`;
