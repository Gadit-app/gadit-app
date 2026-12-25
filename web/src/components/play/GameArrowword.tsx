"use client";

/**
 * Arrowword, תשחץ (Gadi 2026-11-11, Osher's idea). Like the crossword, but
 * the clues sit inside the grid: a shaded cell next to each word's first
 * letter holds a short clue and an arrow showing where the word runs, the
 * way Israeli newspapers print them. The short clues are written once per
 * word by /api/play/arrow-clues (1-4 words, never the word itself) and kept;
 * until they arrive, or for words that got none, the first words of the
 * meaning stand in. Tapping a clue cell (or any letter of the word) selects
 * the word and shows the full clue and picture in the panel. Typing, the
 * on-screen keyboard, the gentle checking and the hint are the crossword's.
 * Any language written in letters (2026-12-24): the starter words of a
 * language beyond he/en bring their definition, whose first words stand in
 * the cell, so they cost no clue writing; the child's own words get theirs.
 */

import { inventedBy } from "@/lib/game-inventors";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { sfx } from "@/lib/game-sfx";
import type { PlayWord } from "@/lib/play-engine";
import { dirForLang } from "@/lib/play-engine";
import type { Entry } from "@/lib/puzzles/crossword";
import { makeArrowword, type ArrowKind, type Arrowword } from "@/lib/puzzles/arrowword";
import { useNiqqud } from "@/lib/niqqud-display";
import { GameResult } from "./GameResult";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { QText } from "./QText";
import { LEVEL_CSS, LevelChip, LevelChooser, clueCandidates, clueItems, clueSettings, gridLangFor, keyRows, levelCopy, puzzleMax, useCluePics, usePuzzleLevel, useStarterBank, type ClueItem, type PuzzleLevel } from "./puzzle-levels";
import { RTL_GRID, gridLetters, minLetters } from "@/lib/puzzles/word-search";
import { hasPuzzleText, pzFill, pzText } from "./puzzles-i18n";
import { WaitText } from "@/components/WaitText";
import { PrintButton, PrintSheet, usePrintOpen } from "./PrintSheet";
import { THEME_GROUPS, arrowTheme, hasThemeBank, pickThemeEntries, themeSettings, themesFor, type ArrowTheme, type ThemeEntry, type ThemeGroup, themeEntries, givesAway, loadThemeSets, themeSetsReady } from "@/lib/play-content/arrowword-themes";
import { ensureThemeBank } from "@/lib/play-content/arrowword-themes-remote";
import THEME_LANGS from "./arrowword-themes-langs.json";
import { ARROW_SAYINGS_OPEN, ARROW_THEMES_OPEN, PREVIEW_LOCAL } from "@/lib/preview-games";
import { hasSayings, placeSaying, sayingCopy, sayingEnd, sayingGroups, sayingLetters, type Saying } from "@/lib/play-content/sayings";
import { useSayingsSettled } from "@/lib/play-content/sayings-remote";

type Copy = { title: string; desc: string; hint: string; done: string; solved: (n: number, of: number) => string; picClue: string; tap: string; bank: string; erase: string };
const COPY: Record<string, Copy> = {
  he: { title: "תשחצים", desc: "ההגדרות בתוך הלוח, עם חץ לכיוון המילה. כמו בעיתון, עם המילים שלכם", hint: "רמז", done: "פתרתם את התשחץ", solved: (n, of) => `${n} מתוך ${of}`, picClue: "מה רואים בתמונה?", tap: "לוחצים על הגדרה או על משבצת", bank: "מאגר מילים", erase: "מחיקת אות" },
  en: { title: "Arrowwords", desc: "The clues sit inside the grid, with an arrow to the word. Like a newspaper, with your words", hint: "Hint", done: "You solved the arrowword", solved: (n, of) => `${n} of ${of}`, picClue: "What is in the picture?", tap: "Tap a clue or a square", bank: "Word bank", erase: "Erase a letter" },
  ar: { title: "الكلمات المسهّمة", desc: "التعريفات داخل الشبكة، مع سهم نحو الكلمة. كما في الجريدة، بكلماتك", hint: "تلميح", done: "حللت اللغز", solved: (n, of) => `${n} من ${of}`, picClue: "ماذا ترى في الصورة؟", tap: "اضغط على تعريف أو مربع", bank: pzText("ar", "bank"), erase: pzText("ar", "erase") },
  ru: { title: "Сканворд", desc: "Подсказки внутри сетки, со стрелкой к слову. Как в газете, с твоими словами", hint: "Подсказка", done: "Ты решил сканворд", solved: (n, of) => `${n} из ${of}`, picClue: "Что на картинке?", tap: "Нажми на подсказку или клетку", bank: pzText("ru", "bank"), erase: pzText("ru", "erase") },
};
/** The other UI languages, from puzzles-i18n. */
const MORE = new Map<string, Copy>();
export const arrowwordCopy = (lang: string): Copy => {
  if (COPY[lang]) return COPY[lang];
  if (!hasPuzzleText(lang, "awTitle")) return COPY.en;
  let c = MORE.get(lang);
  if (!c) {
    const x = (k: Parameters<typeof pzText>[1]) => pzText(lang, k);
    c = { title: x("awTitle"), desc: x("awDesc"), hint: x("hint"), done: x("awDone"), solved: (n, of) => pzFill(x("solved"), n, of), picClue: x("picClue"), tap: x("tap"), bank: x("bank"), erase: x("erase") };
    MORE.set(lang, c);
  }
  return c;
};

const FINAL: Record<string, string> = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
const base = (ch: string) => FINAL[ch] ?? ch.toUpperCase();

/** What fits in a clue cell: the arrowword clue, else the first words of the meaning (a script with no spaces, Thai: its first letters). */
const cellClue = (short: string | undefined, clue: string) => {
  if (short) return short;
  const cut = clue.split(" ").slice(0, 3).join(" ");
  const chars = Array.from(cut);
  return !cut.includes(" ") && chars.length > 14 ? `${chars.slice(0, 12).join("")}…` : cut;
};

const cellKey = (r: number, c: number) => `${r},${c}`;
const cellsOf = (e: Entry) => e.letters.map((_, k) => (e.dir === "across" ? cellKey(e.row, e.col + k) : cellKey(e.row + k, e.col)));

/** The arrow drawn in a clue cell: straight along or down, or turning into the word. */
function Arrow({ dir, kind, rtl }: { dir: "across" | "down"; kind: ArrowKind; rtl: boolean }) {
  const s = rtl ? -1 : 1; // across runs leftwards in Hebrew
  const head = (x: number, y: number, dx: number, dy: number) => `M${x - dx * 3 - dy * 3} ${y - dy * 3 + dx * 3} L${x} ${y} L${x - dx * 3 + dy * 3} ${y - dy * 3 - dx * 3}`;
  let d: string;
  if (dir === "across" && kind === "straight") d = `M${12 - 8 * s} 12 L${12 + 8 * s} 12 ${head(12 + 8 * s, 12, s, 0)}`;          // → along the row
  else if (dir === "down" && kind === "straight") d = `M12 4 L12 20 ${head(12, 20, 0, 1)}`;                                        // ↓ down the column
  else if (dir === "across") d = `M12 3 L12 12 L${12 + 8 * s} 12 ${head(12 + 8 * s, 12, s, 0)}`;                                   // from above: down, then along
  else d = `M${12 - 8 * s} 12 L12 12 L12 20 ${head(12, 20, 0, 1)}`;                                                                // from the side: along, then down
  return <svg className={`aw-arrow is-${dir}-${kind}`} viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

/** The topic screen's wording, Hebrew (the other languages: themeCopy). */
const TCOPY = {
  pick: "איזה תשחץ?",
  mine: "מהמילים שלכם",
  mineLine: "תשחץ מהמילים שחיפשתם ושמרתם",
  groups: { topics: "נושאים", holidays: "חגים", knowledge: "ידע כללי", language: "שפה" } as Record<ThemeGroup, string>,
  topic: "נושא",
  hidden: "המילה הנסתרת",
  hiddenLine: "האותיות במשבצות הממוספרות יוצרות עוד מילה מהנושא",
  saying: "הפתגם הנסתר",
  sayingLine: "האותיות במשבצות הממוספרות יוצרות פתגם",
  meaning: "פירוש",
  // A topic puzzle's levels (QA 2026-12-14: the usual lines spoke of pictures and of the player's own words).
  levelLines: { easy: "לוח קטן, מילים קצרות ומאגר מילים מתחת ללוח", medium: "לוח בינוני ומילים ארוכות יותר", hard: "לוח גדול ומילים קשות יותר" } as Record<PuzzleLevel, string>,
};
type TCopy = typeof TCOPY;
const TCOPY_EN: TCopy = {
  pick: "Which arrowword?",
  mine: "From your words",
  mineLine: "An arrowword from the words you looked up and saved",
  groups: { topics: "Topics", holidays: "Holidays", knowledge: "General knowledge", language: "Language" },
  topic: "Topic",
  hidden: "The hidden word",
  hiddenLine: "The letters in the numbered squares make another word of the topic",
  saying: "The hidden saying",
  sayingLine: "The letters in the numbered squares make a saying",
  meaning: "Meaning",
  levelLines: { easy: "A small grid, short words and a word bank under the grid", medium: "A medium grid and longer words", hard: "A big grid and harder words" },
};
/** The other 39 interface languages (scripts/arrow-themes-build.mjs copy, 2026-12-24); a missing text stays English. */
type TRow = Partial<Record<"pick" | "mine" | "mineLine" | "topics" | "topic" | "hidden" | "hiddenLine" | "levelEasy" | "levelMedium" | "levelHard", string>>;
const TROWS = THEME_LANGS as Record<string, TRow>;
const TBUILT = new Map<string, TCopy>();
/** The topic screen's wording in `lang` (the hidden saying's lines come from its bank's wording, lib/play-content/sayings sayingCopy). */
function themeCopy(lang: string): TCopy {
  if (lang === "he") return TCOPY;
  const r = TROWS[lang];
  if (!r) return TCOPY_EN;
  let c = TBUILT.get(lang);
  if (!c) {
    const en = TCOPY_EN;
    c = {
      ...en,
      pick: r.pick || en.pick, mine: r.mine || en.mine, mineLine: r.mineLine || en.mineLine,
      groups: { ...en.groups, topics: r.topics || en.groups.topics },
      topic: r.topic || en.topic, hidden: r.hidden || en.hidden, hiddenLine: r.hiddenLine || en.hiddenLine,
      levelLines: { easy: r.levelEasy || en.levelLines.easy, medium: r.levelMedium || en.levelLines.medium, hard: r.levelHard || en.levelLines.hard },
    };
    TBUILT.set(lang, c);
  }
  return c;
}

/** What the numbered squares spell: a hidden word of the topic, or a saying with its meaning (word lengths for the boxes); `chars`, its letter in each box. */
type Hidden = { word: string; chars: string[]; cells: string[]; saying?: Saying; groups?: number[] };

/** The hidden saying (2026-12-14, from the nirim4kids scan): Hebrew, and every language that has a bank of its own sayings (2026-12-26). */
function useSayingsOpen(lang: string): boolean {
  const { tester } = useAuth();
  return hasSayings(lang) && (tester || PREVIEW_LOCAL || ARROW_SAYINGS_OPEN);
}

/** Arrowwords by topic: Hebrew, and every language that has a bank (2026-12-24); testers until the wording is approved. */
function useThemesOpen(lang: string): boolean {
  const { tester } = useAuth();
  return hasThemeBank(lang) && (tester || PREVIEW_LOCAL || ARROW_THEMES_OPEN);
}

export function GameArrowword(props: { pool: PlayWord[]; onExit: () => void; lang: string; t: PlayT }) {
  const lv = usePuzzleLevel();
  const themesOn = useThemesOpen(props.lang);
  // Beyond Hebrew the topic list comes in the language's bank file, with the words.
  const remote = props.lang !== "he";
  // undefined: not chosen yet; null: the player's own words; a key: that topic.
  // /play?game=arrowword&set=<topic> opens a topic straight away (a link a teacher or a parent can send);
  // beyond Hebrew the key is checked once the bank is in.
  const [themeKey, setThemeKey] = useState<string | null | undefined>(() => {
    try { const k = new URLSearchParams(window.location.search).get("set"); return (remote ? k : arrowTheme(k)) ? k : undefined; } catch { return undefined; }
  });
  const c = arrowwordCopy(props.lang);
  // The topics' words load when a topic is opened, not with the games page (beyond Hebrew, when the game opens).
  const [setsReady, setSetsReady] = useState(() => themeSetsReady(props.lang));
  const wantSets = themesOn && (remote ? themeKey !== null : !!arrowTheme(themeKey));
  const lang = props.lang;
  useEffect(() => {
    if (!wantSets || setsReady) return;
    let alive = true;
    if (remote) void ensureThemeBank(lang).then((ok) => { if (!alive) return; if (ok) setSetsReady(true); else setThemeKey(null); });
    else void loadThemeSets().then(() => { if (alive) setSetsReady(true); }, () => { if (alive) setThemeKey(null); });
    return () => { alive = false; };
  }, [wantSets, setsReady, remote, lang]);
  if (themesOn && remote && !setsReady && themeKey !== null) return (
    <div className="wb-play-stage aw">
      <style>{AW_CSS + LEVEL_CSS}</style>
      <PlayHeader by={inventedBy("arrowword", props.lang)} title={c.title} onExit={props.onExit} t={props.t} />
      <div className="pz-wait" dir={dirForLang(props.lang)}><WaitText text={levelCopy(props.lang).building} live /></div>
    </div>
  );
  const theme = themesOn ? arrowTheme(themeKey, props.lang) : undefined;
  // A link to a topic this language does not have opens the topic screen.
  if (themesOn && (themeKey === undefined || (remote && themeKey !== null && !theme))) return <ThemeChooser onPick={setThemeKey} onExit={props.onExit} lang={props.lang} t={props.t} />;
  if (theme && !setsReady) return (
    <div className="wb-play-stage aw">
      <style>{AW_CSS + LEVEL_CSS}</style>
      <PlayHeader by={inventedBy("arrowword", props.lang)} title={`${c.title}: ${theme.t}`} onExit={props.onExit} t={props.t} />
      <div className="pz-wait" dir={dirForLang(props.lang)}><WaitText text={levelCopy(props.lang).building} live /></div>
    </div>
  );
  if (!lv.level) return <LevelChooser title={theme ? `${c.title}: ${theme.t}` : c.title} about={theme ? undefined : c.desc} kind="clue" lines={theme ? themeCopy(props.lang).levelLines : undefined} suggested={lv.suggested} onPick={lv.choose} onExit={props.onExit} lang={props.lang} t={props.t} />;
  return <ArrowwordBoard key={`${lv.level}-${theme?.k ?? ""}`} {...props} level={lv.level} kids={lv.kids} onLevel={lv.reopen} theme={theme} onTheme={themesOn ? () => setThemeKey(undefined) : undefined} />;
}

/** The first screen when topics are open: the player's own words, or a topic by group. */
function ThemeChooser({ onPick, onExit, lang, t }: { onPick: (k: string | null) => void; onExit: () => void; lang: string; t: PlayT }) {
  const tc = themeCopy(lang);
  const themes = themesFor(lang);
  return (
    <div className="wb-play-stage pz-levels aw-themes">
      <style>{LEVEL_CSS + THEME_CSS}</style>
      <PlayHeader by={inventedBy("arrowword", lang)} title={arrowwordCopy(lang).title} onExit={onExit} t={t} />
      <div className="wb-play-question aw-themes-q" dir={lang === "he" ? "rtl" : dirForLang(lang)}>
        <div className="pz-levels-title">{tc.pick}</div>
        <button type="button" className="aw-mine" data-theme="" onClick={() => onPick(null)}>
          <b>{tc.mine}</b>
          <span>{tc.mineLine}</span>
        </button>
        {THEME_GROUPS.map((g) => {
          const list = themes.filter((x) => x.g === g);
          if (!list.length) return null;
          return (
            <section key={g} className="aw-theme-group">
              <h3>{tc.groups[g]}</h3>
              <div className="aw-theme-grid">
                {list.map((x) => (
                  <button key={x.k} type="button" className="aw-theme" data-theme={x.k} onClick={() => onPick(x.k)}>
                    <span className="aw-theme-icon" aria-hidden="true">{x.i}</span>
                    <span className="aw-theme-name">{x.t}</span>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

const THEME_CSS = `
.aw-themes .aw-themes-q { display: grid; gap: 14px; width: min(94vw, 640px); margin-inline: auto; }
.aw-mine { display: grid; gap: 2px; text-align: start; padding: 14px 18px; border-radius: 18px; border: 2px solid #0a7472; background: #e6f6f4; color: #14202b; font: inherit; cursor: pointer; box-shadow: 0 3px 0 #0a747233; }
.aw-mine b { font-size: 20px; font-weight: 800; color: #0a7472; }
.aw-mine span { font-size: 15px; color: #374151; }
.aw-theme-group h3 { margin: 4px 0 8px; font-size: 17px; font-weight: 800; color: #14202b; }
.aw-theme-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; }
.aw-theme { display: flex; align-items: center; gap: 8px; min-height: 52px; padding: 8px 12px; border-radius: 14px; border: 1.5px solid #d9d2c0; background: #fffdf6; color: #14202b; font: inherit; font-size: 15px; font-weight: 700; text-align: start; cursor: pointer; box-shadow: 0 2px 0 #0001; }
.aw-theme:active, .aw-mine:active { transform: translateY(1px); box-shadow: none; }
.aw-theme-icon { font-size: 24px; line-height: 1; }
.aw-chips { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
.aw-hidden { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center; }
.aw-hidden-label { font-size: 14px; font-weight: 800; color: #7a5326; }
.aw-hidden-boxes { display: flex; gap: 4px; }
.aw-hidden-box { position: relative; width: 30px; height: 30px; display: grid; place-items: center; border-radius: 7px; border: 2px dashed #c9a227; background: #fffdf6; font-weight: 800; font-size: 18px; color: #2b2418; }
.aw-hidden-box i { position: absolute; bottom: 1px; inset-inline-end: 3px; font-style: normal; font-size: 9px; font-weight: 700; color: #a07a1a; }
.aw-hidden-box.is-on { border-style: solid; background: #fff3c4; }
.aw-cell.is-hidden { box-shadow: inset 0 0 0 2px #c9a227; }
.aw-hidden.is-saying { flex-direction: column; gap: 6px; }
.aw-hidden-boxes.is-saying { flex-wrap: wrap; justify-content: center; gap: 6px 14px; max-width: 520px; }
.aw-saying-word { display: flex; flex-wrap: wrap; justify-content: center; gap: 3px; }
.aw-hidden-boxes.is-saying .aw-hidden-box { width: 27px; height: 29px; font-size: 17px; }
.aw-saying-meaning { max-width: 520px; text-align: center; font-size: 15px; font-weight: 600; color: #4a3514; line-height: 1.5; }
.aw-saying-meaning b { display: block; font-weight: 800; font-size: 17px; }
.aw-hid { position: absolute; bottom: 1px; inset-inline-end: 2px; font-style: normal; font-size: 9px; font-weight: 700; color: #a07a1a; line-height: 1; }
.aw-bank { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; align-items: center; max-width: 520px; }
.aw-bank-label { font-size: 13px; font-weight: 800; color: #374151; }
.aw-bank-word { padding: 3px 10px; border-radius: 999px; background: #fff; border: 1.5px solid #d9d2c0; font-weight: 700; font-size: 15px; color: #14202b; }
.aw-bank-word.is-done { text-decoration: line-through; color: #8a8f98; background: #f1f5f9; }
`;

const EMPTY = makeArrowword([], { rtl: false, maxSide: 5 });

function ArrowwordBoard({ pool, onExit, lang, t, level, kids, onLevel, theme, onTheme }: { pool: PlayWord[]; onExit: () => void; lang: string; t: PlayT; level: PuzzleLevel; kids: boolean; onLevel: () => void; theme?: ArrowTheme; onTheme?: () => void }) {
  const c = arrowwordCopy(lang);
  // The saying box's wording in the language of its bank (Hebrew: as in TCOPY).
  const tc = useMemo((): TCopy => ({ ...themeCopy(lang), ...sayingCopy(lang) }), [lang]);
  const title = theme ? `${c.title}: ${theme.t}` : c.title;
  const lc = levelCopy(lang);
  const { user } = useAuth();
  const { nq } = useNiqqud();
  const printOpen = usePrintOpen(lang);
  const sayingsOn = useSayingsOpen(lang);
  // Beyond Hebrew the sayings load with the board, which waits for them (a short file), so a saying never replaces the hidden word mid-game.
  const sayingsSettled = useSayingsSettled(lang, sayingsOn && level !== "easy");
  // one more row and column than the crossword of the level: the clue cells
  const set = useMemo(() => {
    if (theme) { const x = themeSettings(level); return { maxLen: 12, n: x.n, maxSide: x.maxSide + 1 }; }
    const x = clueSettings(level, kids, 12); return { ...x, maxSide: x.maxSide + 1 };
  }, [level, kids, theme]);
  const [seed, setSeed] = useState(0);
  const [startPool] = useState(pool);
  // The starter words of the UI language (its bank) load first.
  const bankReady = useStarterBank(lang);
  // A topic puzzle: its own checked words and clues, more than fit; the layout keeps as many as cross.
  const themedPick = useMemo(() => (theme ? themeLayout(theme.k, level, set, lang) : null), [theme, level, set, seed, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const themed = themedPick?.entries ?? null;
  // A topic's words are in the interface language (Hebrew, or the language of its bank).
  const cands = useMemo(() => (themed ? themed.map((e): ClueItem => ({ word: e.w, lang, clue: e.f })) : bankReady ? clueCandidates(startPool, lang, level, set, kids) : []), [themed, bankReady, startPool, lang, level, set, kids, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const { pics, ready: picsReady } = useCluePics(user, cands);
  const ready = (bankReady || !!themed) && picsReady && sayingsSettled;
  const puzzle = useMemo(() => {
    const none = gridLangFor(lang);
    if (!ready) return { aw: EMPTY, rtl: RTL_GRID.has(none), wl: none, byWord: new Map<string, ClueItem>() };
    const items = themed ? cands : clueItems(cands, pics, level, set.n);
    const wl = items[0]?.lang ?? none;
    const rtl = RTL_GRID.has(wl);
    const aw = themedPick ? themedPick.aw : makeArrowword(items.map((x) => x.word), { rtl, maxSide: set.maxSide, lang: wl, max: puzzleMax(set.n) });
    const byWord = new Map(items.map((x) => [x.word, x]));
    return { aw, rtl, wl, byWord };
  }, [ready, cands, pics, level, set, lang, themed, themedPick]);
  const [stage, setStage] = useState<Map<string, number>>(new Map()); // word → hints asked for it
  const [hintsUsed, setHintsUsed] = useState(0);
  const { aw, rtl } = puzzle;
  const [typed, setTyped] = useState<Map<string, string>>(new Map());
  const [solved, setSolved] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState(0);
  const [cursor, setCursor] = useState<string | null>(null);
  const [shake, setShake] = useState<string | null>(null);
  const [fetched, setShort] = useState<Record<string, string>>({});
  // A topic's short clues come with it; the player's own words get theirs from the server.
  const short = useMemo(() => (themed ? Object.fromEntries(themed.map((e) => [e.w, e.c])) : fetched), [themed, fetched]);
  const wordLang = puzzle.wl;
  // The keyboard of the words' language: for most languages, built from the board's own letters.
  const keys = useMemo(() => keyRows(wordLang, aw.entries.flatMap((e) => e.letters)), [wordLang, aw]);

  // the short in-grid clues, cached on the server
  useEffect(() => {
    if (!user || !ready || themed) return;
    let alive = true;
    // Beyond Hebrew and English, a bank (starter) word's definition is its clue already: only the
    // child's own words are sent, so playing on the starter words never asks for a clue to be written.
    const words = aw.entries.map((e) => e.word).filter((w) => wordLang === "he" || wordLang === "en" || !puzzle.byWord.get(w)?.bank);
    if (!words.length) return;
    void (async () => {
      try {
        const cr = await fetch("/api/play/arrow-clues", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ words, lang: wordLang }) });
        if (alive && cr.ok) setShort(((await cr.json()) as { clues?: Record<string, string> }).clues ?? {});
      } catch { /* the meaning's first words stand in */ }
    })();
    return () => { alive = false; };
  }, [user, ready, aw, wordLang, themed, puzzle]);

  // A new grid starts on its first entry, the cursor on its first cell (set while rendering, not in an effect).
  const [selFor, setSelFor] = useState<Arrowword | null>(null);
  if (selFor !== aw) { setSelFor(aw); const e = aw.entries[0]; if (e) { setSel(0); setCursor(cellsOf(e)[0]); } }

  const entry = aw.entries[sel];
  const entryCells = entry ? cellsOf(entry) : [];
  const lockedCells = useMemo(() => { const s = new Set<string>(); for (const e of aw.entries) if (solved.has(e.word)) for (const k of cellsOf(e)) s.add(k); return s; }, [aw, solved]);
  const shown = (r: number, cc: number) => lockedCells.has(cellKey(r, cc)) ? aw.cells[r][cc] ?? "" : typed.get(cellKey(r, cc)) ?? "";
  // A topic puzzle hides one more word of the topic (the puzzle books' "hidden word"): its letters sit
  // in numbered squares of the grid, and the row under the panel fills as those squares are solved.
  // On a medium or hard board the squares spell a saying instead, when the board's letters allow it (2026-12-14):
  // a saying of the interface language, on a board in that language (its meaning is in the child's own language).
  const hidden = useMemo((): Hidden | null => {
    if (sayingsOn && wordLang === lang && level !== "easy") {
      const s = hideSaying(aw, level, lang);
      if (s) return s;
    }
    return theme && themed ? hideWord([...themed, ...themeEntries(theme.k, level, lang)], aw, themed, lang) : null;
  }, [sayingsOn, wordLang, theme, level, themed, aw, lang]);
  const sayingDone = !!hidden?.saying && hidden.cells.every((k) => lockedCells.has(k));
  const hidNo = useMemo(() => new Map((hidden?.cells ?? []).map((k, i) => [k, i + 1])), [hidden]);
  // The youngest get the answers as a word bank under the panel, crossed out as they are solved (as beginners' puzzle books print).
  const wordBank = useMemo(() => (level === "easy" ? aw.entries.map((e) => e.word).sort((a, b) => a.localeCompare(b, wordLang)) : []), [level, aw, wordLang]);

  const select = (i: number, k?: string) => { setSel(i); setCursor(k ?? cellsOf(aw.entries[i]).find((x) => !lockedCells.has(x)) ?? cellsOf(aw.entries[i])[0]); sfx.tap(); };
  const tapCell = (r: number, cc: number) => {
    const k = cellKey(r, cc);
    const here = aw.entries.map((e, i) => ({ e, i })).filter((x) => cellsOf(x.e).includes(k));
    if (!here.length) return;
    const cur = here.find((x) => x.i === sel);
    const next = cur && here.length > 1 ? here.find((x) => x.i !== sel)! : (cur ?? here[0]);
    select(next.i, k);
  };

  const checkEntry = (e: Entry, letters: Map<string, string>) => {
    const ks = cellsOf(e);
    if (ks.some((k) => !lockedCells.has(k) && !letters.get(k))) return;
    const ok = ks.every((k, i) => lockedCells.has(k) || base(letters.get(k) ?? "") === base(e.letters[i]));
    if (ok) {
      sfx.correct();
      // A crossing word completed by these locked cells is solved too (see the crossword).
      const ns = new Set(solved); ns.add(e.word);
      const nl = new Set<string>();
      for (let grew = true; grew;) {
        grew = false; nl.clear();
        for (const x of aw.entries) if (ns.has(x.word)) for (const k of cellsOf(x)) nl.add(k);
        for (const x of aw.entries) if (!ns.has(x.word) && cellsOf(x).every((k, i) => nl.has(k) || base(letters.get(k) ?? "") === base(x.letters[i]))) { ns.add(x.word); grew = true; }
      }
      setSolved(ns);
      const idx = aw.entries.findIndex((x) => !ns.has(x.word));
      if (idx >= 0) { setSel(idx); setCursor(cellsOf(aw.entries[idx]).find((k) => !nl.has(k)) ?? null); }
    } else { sfx.wrong(); setShake(e.word); setTimeout(() => setShake(null), 500); }
  };
  const type = (ch: string) => {
    if (!entry || !cursor || lockedCells.has(cursor)) return;
    const next = new Map(typed); next.set(cursor, ch); setTyped(next);
    const i = entryCells.indexOf(cursor);
    const after = entryCells.slice(i + 1).find((k) => !lockedCells.has(k) && !next.get(k)) ?? entryCells.slice(i + 1).find((k) => !lockedCells.has(k)) ?? null;
    setCursor(after ?? cursor);
    checkEntry(entry, next);
  };
  const backspace = () => {
    if (!entry || !cursor) return;
    const next = new Map(typed);
    if (next.get(cursor) && !lockedCells.has(cursor)) next.delete(cursor);
    else { const i = entryCells.indexOf(cursor); const prev = entryCells.slice(0, i).reverse().find((k) => !lockedCells.has(k)); if (prev) { next.delete(prev); setCursor(prev); } }
    setTyped(next);
  };
  const hint = () => {
    if (!entry) return;
    // Staged: 1 = the first letter; 2 = the picture, or a sentence with the word left out; then a letter a press.
    const n = (stage.get(entry.word) ?? 0) + 1;
    setStage((m) => new Map(m).set(entry.word, n));
    setHintsUsed((h) => h + 1);
    const it = puzzle.byWord.get(entry.word);
    const hiddenPic = level === "hard" && !!it?.clue && !!it?.pic && !!pics[it.pic.toLowerCase()];
    if (n === 2 && (hiddenPic || it?.example)) { sfx.tick(); return; }
    const ks = cellsOf(entry);
    const wrong = (x: string, i: number) => !lockedCells.has(x) && base(typed.get(x) ?? "") !== base(entry.letters[i]);
    const k = n === 1 ? ks.find(wrong) : (cursor && wrong(cursor, ks.indexOf(cursor))) ? cursor : ks.find(wrong);
    if (!k) return;
    const next = new Map(typed); next.set(k, entry.letters[ks.indexOf(k)]);
    setTyped(next); sfx.tick();
    checkEntry(entry, next);
  };

  const total = aw.entries.length;
  if (total > 0 && solved.size === total) {
    const hiddenNote = hidden?.saying ? `${tc.saying}: ${sayingEnd(hidden.saying.p, lang)} ${tc.meaning}: ${hidden.saying.m} · ` : hidden ? `${tc.hidden}: ${hidden.word} · ` : "";
    return <GameResult data={{ title, score: total, total, headline: c.done, note: `${hiddenNote}${lc.hints(hintsUsed)}` }} onExit={onExit} onReplay={() => { setTyped(new Map()); setSolved(new Set()); setStage(new Map()); setHintsUsed(0); setSeed((s) => s + 1); }} lang={lang} t={t} />;
  }
  if (!ready) return (
    <div className="wb-play-stage aw">
      <style>{AW_CSS + LEVEL_CSS + THEME_CSS}</style>
      <PlayHeader by={inventedBy("arrowword", lang)} title={title} onExit={onExit} t={t} />
      <div className="pz-wait" dir={dirForLang(lang)}><WaitText text={lc.building} live /></div>
    </div>
  );
  // No word has a clue (the pictures did not come, no words of the child's own): a way out and another level, not an empty screen.
  if (!entry) return (
    <div className="wb-play-stage aw">
      <style>{AW_CSS + LEVEL_CSS + THEME_CSS}</style>
      <PlayHeader by={inventedBy("arrowword", lang)} title={title} onExit={onExit} t={t} />
      <div className="wb-play-question aw-q">
        <div className="aw-chips"><LevelChip level={level} onChange={onLevel} lang={lang} />{onTheme && <ThemeChip theme={theme} onChange={onTheme} lang={lang} />}</div>
        <div className="pz-wait" dir={dirForLang(lang)}>{t.notEnoughWords}</div>
      </div>
    </div>
  );
  const item = puzzle.byWord.get(entry.word);
  const picUrl = item?.pic ? pics[item.pic.toLowerCase()] : undefined;
  const asked = stage.get(entry.word) ?? 0;
  const pic = picUrl && (level !== "hard" || !item?.clue || asked >= 2) ? picUrl : undefined;
  const sentence = asked >= 2 && !(level === "hard" && item?.clue && picUrl) ? item?.example : undefined;
  // The panel has room for the full clue; the short one is for the cell (and stands in when there is no full one).
  const panelClue = item?.clue || short[entry.word] || "";
  // On paper the youngest get the picture in the clue cell, as the game shows it first; everyone else the words.
  const printClue = (i: number): PrintClue => {
    const w = aw.entries[i].word;
    const it = puzzle.byWord.get(w);
    const url = it?.pic ? pics[it.pic.toLowerCase()] : undefined;
    const cell = cellClue(short[w], it?.clue ?? "");
    return { cell: nq(cell), full: nq(it?.clue || short[w] || ""), pic: url && (level === "easy" || !cell) ? url : undefined };
  };
  return (
    <div className="wb-play-stage aw">
      <style>{AW_CSS + LEVEL_CSS + THEME_CSS}</style>
      <PlayHeader by={inventedBy("arrowword", lang)} title={title} progress={c.solved(solved.size, total)} onExit={onExit} t={t} />
      <div className="wb-play-question aw-q">
        <div className="aw-chips"><LevelChip level={level} onChange={onLevel} lang={lang} />{onTheme && <ThemeChip theme={theme} onChange={onTheme} lang={lang} />}</div>
        <div className={`aw-panel${level === "easy" && pic ? " is-pic-first" : ""}`} dir={dirForLang(lang)}>
          {panelClue ? <span className="aw-panel-text" lang={wordLang} dir={dirForLang(wordLang)}><QText text={nq(panelClue)} skip={[entry.word]} /></span> : <span className="aw-panel-text">{pic ? c.picClue : c.tap}</span>}
          <span className="aw-panel-len">{entry.letters.length}</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {pic && <img className="aw-pic" src={pic} alt="" width={96} height={96} draggable={false} />}
          {sentence && <span className="pz-hintbox" lang={wordLang} dir={dirForLang(wordLang)}><small dir={dirForLang(lang)}>{lc.sentence}</small>{nq(sentence)}</span>}
        </div>
        {hidden && !hidden.saying && (
          <div className="aw-hidden" dir={rtl ? "rtl" : "ltr"} title={tc.hiddenLine}>
            <span className="aw-hidden-label" dir={lang === "he" ? undefined : dirForLang(lang)}>{tc.hidden}</span>
            <span className="aw-hidden-boxes">
              {hidden.cells.map((k, i) => <span key={i} className={`aw-hidden-box${lockedCells.has(k) ? " is-on" : ""}`}><i>{i + 1}</i>{lockedCells.has(k) ? hidden.chars[i] : ""}</span>)}
            </span>
          </div>
        )}
        {hidden?.saying && (
          <div className="aw-hidden is-saying" dir={rtl ? "rtl" : "ltr"} lang={wordLang} title={tc.sayingLine}>
            <span className="aw-hidden-label">{tc.saying}</span>
            <span className="aw-hidden-boxes is-saying">
              {wordsOf(hidden).map((w, wi) => (
                <span key={wi} className="aw-saying-word">
                  {w.map((i) => { const k = hidden.cells[i]; return <span key={i} className={`aw-hidden-box${lockedCells.has(k) ? " is-on" : ""}`}><i>{i + 1}</i>{lockedCells.has(k) ? hidden.chars[i] : ""}</span>; })}
                </span>
              ))}
            </span>
            {sayingDone && <span className="aw-saying-meaning" aria-live="polite"><b>{hidden.saying.p}</b> {tc.meaning}: {hidden.saying.m}</span>}
          </div>
        )}
        {wordBank.length > 0 && (
          <div className="aw-bank" dir={rtl ? "rtl" : "ltr"} lang={wordLang}>
            <span className="aw-bank-label" dir={dirForLang(lang)}>{c.bank}</span>
            {wordBank.map((w) => <span key={w} className={`aw-bank-word${solved.has(w) ? " is-done" : ""}`}>{nq(w)}</span>)}
          </div>
        )}
        <div className="aw-grid" dir={rtl ? "rtl" : "ltr"} lang={wordLang} style={{ gridTemplateColumns: `repeat(${aw.cols}, minmax(0, 1fr))`, ["--cols" as string]: aw.cols }}>
          {aw.cells.map((row, r) => row.map((ch, cc) => {
            const k = cellKey(r, cc);
            const slots = aw.clueCells.get(k);
            if (ch === null && !slots) return <span key={k} className="aw-void" />;
            if (ch === null && slots) {
              return (
                <span key={k} className={`aw-clue${slots.length > 1 ? " is-two" : ""}`}>
                  {slots.map((s) => {
                    const e = aw.entries[s.entry];
                    const it = puzzle.byWord.get(e.word);
                    const text = cellClue(short[e.word], it?.clue ?? "");
                    const on = s.entry === sel;
                    return (
                      <button key={s.entry} type="button" className={`aw-clue-part${on ? " is-on" : ""}${solved.has(e.word) ? " is-solved" : ""}`} onClick={() => select(s.entry)}>
                        <span className="aw-clue-text">{text || "🖼"}</span>
                        <Arrow dir={s.dir} kind={s.kind} rtl={rtl} />
                      </button>
                    );
                  })}
                </span>
              );
            }
            const inEntry = entryCells.includes(k);
            const cls = `aw-cell${inEntry ? " is-entry" : ""}${cursor === k ? " is-cursor" : ""}${lockedCells.has(k) ? " is-solved" : ""}${shake === entry.word && inEntry ? " is-shake" : ""}`;
            const hn = hidNo.get(k);
            return <button key={k} type="button" className={`${cls}${hn ? " is-hidden" : ""}`} onClick={() => tapCell(r, cc)}><span>{shown(r, cc)}</span>{hn && <i className="aw-hid">{hn}</i>}</button>;
          }))}
        </div>
        <div className="aw-keys" dir={rtl ? "rtl" : "ltr"} lang={wordLang}>
          {keys.map((row, i) => (
            <div key={i} className="aw-keyrow">
              {row.map((ch) => <button key={ch} type="button" className="aw-key" onClick={() => type(ch)}>{ch}</button>)}
              {i === keys.length - 1 && <button type="button" className="aw-key is-wide" onClick={backspace} aria-label={c.erase}>⌫</button>}
            </div>
          ))}
          <div className="aw-keyrow"><button type="button" className="aw-key is-hint" onClick={hint}>💡 {c.hint}</button></div>
        </div>
        {printOpen && (
          <>
            <PrintButton lang={lang} />
            <PrintSheet
              title={title}
              game={theme ? `arrowword&set=${theme.k}` : "arrowword"}
              lang={lang}
              dir={dirForLang(lang)}
              puzzle={<AwPrint aw={aw} rtl={rtl} fill={false} clueOf={printClue} hidden={hidden} bank={wordBank} bankLabel={c.bank} tc={tc} />}
              answers={<AwPrint aw={aw} rtl={rtl} fill clueOf={printClue} hidden={hidden} tc={tc} />}
            />
          </>
        )}
      </div>
    </div>
  );
}

/** The fewest words a topic board should have; below it the layout is tried again with other words. */
const THEME_FLOOR: Record<PuzzleLevel, number> = { easy: 5, medium: 6, hard: 8 };

/**
 * A topic puzzle's words and layout: up to five tries with other words of the
 * topic, keeping the fullest board (measured on the bank 2026-12-14: one draw
 * in a few left only 2 to 4 words that cross).
 */
function themeLayout(key: string, level: PuzzleLevel, set: { n: number; maxSide: number }, lang: string): { entries: ThemeEntry[]; aw: Arrowword } {
  let best: { entries: ThemeEntry[]; aw: Arrowword } | null = null;
  // Hebrew as it was; another language reads its words with its own letters and direction.
  const opts = lang === "he" ? { rtl: true, maxSide: set.maxSide, attempts: 150 } : { rtl: RTL_GRID.has(lang), maxSide: set.maxSide, attempts: 150, lang };
  for (let i = 0; i < 5; i++) {
    const entries = pickThemeEntries(key, level, set.n, lang);
    const aw = makeArrowword(entries.map((x) => x.w), opts);
    if (!best || aw.entries.length > best.aw.entries.length) best = { entries, aw };
    if (aw.entries.length >= THEME_FLOOR[level]) break;
  }
  return best!;
}

/**
 * The hidden word of a topic puzzle: a word of the topic (this puzzle's own
 * words first, then the rest of the level's) that is not in the grid, that
 * no clue on the board gives away, and whose letters can each be read from a
 * different square of the grid.
 */
function hideWord(cands: ThemeEntry[], aw: Arrowword, themed: ThemeEntry[], lang: string): Hidden | null {
  if (aw.entries.length < 3) return null;
  const placed = new Set(aw.entries.map((e) => e.word));
  const onBoard = themed.filter((e) => placed.has(e.w)).map((e) => `${e.c} ${e.f}`).join(" ");
  const cells: Array<{ k: string; ch: string }> = [];
  const seen = new Set<string>();
  for (const e of aw.entries) cellsOf(e).forEach((k, i) => { if (!seen.has(k)) { seen.add(k); cells.push({ k, ch: base(e.letters[i]) }); } });
  const he = lang === "he";
  for (const cand of cands) {
    // Hebrew letter by letter, as before; another language by its grid letters (a syllable or a letter with its marks is one square).
    const chars = he ? [...cand.w] : gridLetters(cand.w, lang);
    const len = he ? cand.w.length : chars.length;
    if (placed.has(cand.w) || len < (he ? 3 : minLetters(lang)) || len > 7 || givesAway(onBoard, cand.w, lang)) continue;
    const used = new Set<string>();
    const out: string[] = [];
    for (const ch of chars) {
      const pool = cells.filter((x) => x.ch === base(ch) && !used.has(x.k));
      if (!pool.length) break;
      const pick = pool[(out.length * 5 + 3) % pool.length];
      used.add(pick.k); out.push(pick.k);
    }
    if (out.length === chars.length) return { word: cand.w, chars, cells: out };
  }
  return null;
}

/** The board's letter squares, each once, with its letter. */
function boardCells(aw: Arrowword): Array<{ k: string; ch: string }> {
  const seen = new Set<string>();
  const out: Array<{ k: string; ch: string }> = [];
  for (const e of aw.entries) cellsOf(e).forEach((k, i) => { if (!seen.has(k)) { seen.add(k); out.push({ k, ch: e.letters[i] }); } });
  return out;
}

/**
 * The hidden saying of a board (lib/play-content/sayings.ts): picked from the
 * board itself, so the same board always hides the same saying.
 */
function hideSaying(aw: Arrowword, level: PuzzleLevel, lang: string): Hidden | null {
  if (aw.entries.length < 3) return null;
  const seed = aw.entries.reduce((a, e) => a + e.word.length * 7 + e.row * 3 + e.col, 0);
  const s = placeSaying(boardCells(aw), level, seed, lang);
  if (!s) return null;
  // One box a grid square (a Hindi syllable or a Thai letter with its signs is one, as on the board).
  const chars = sayingLetters(s.saying.p, lang);
  return { word: chars.join(""), chars, cells: s.cells, saying: s.saying, groups: sayingGroups(s.saying.p, lang) };
}

/** The boxes' indexes, word by word (a saying), or all in one word. */
function wordsOf(h: Hidden): number[][] {
  const groups = h.groups ?? [h.cells.length];
  const out: number[][] = [];
  let at = 0;
  for (const n of groups) { out.push(Array.from({ length: n }, (_, k) => at + k)); at += n; }
  return out;
}

/** Above the grid, next to the level: the topic being played; a tap leads back to the topic screen. */
function ThemeChip({ theme, onChange, lang }: { theme?: ArrowTheme; onChange: () => void; lang: string }) {
  const tc = themeCopy(lang);
  return (
    <button type="button" className="pz-chip" onClick={onChange} dir={lang === "he" ? "rtl" : dirForLang(lang)}>
      {tc.topic}: <b>{theme ? theme.t : tc.mine}</b> <span aria-hidden="true">⇄</span>
    </button>
  );
}

/** A clue on paper: the short text for the cell, the full one for the list under the grid, or the picture. */
type PrintClue = { cell: string; full: string; pic?: string };

/**
 * The arrowword black on white for the printed page (2026-12-14): the clue
 * cells shaded with their clue (the picture, for the youngest) and arrow, the
 * letter cells empty (on the answers page, filled). A word whose clue found
 * no cell in the grid gets a number in its first square and its clue under
 * the grid, as in the game's panel.
 */
function AwPrint({ aw, rtl, fill, clueOf, hidden, bank, bankLabel, tc }: { aw: Arrowword; rtl: boolean; fill: boolean; clueOf: (i: number) => PrintClue; hidden?: Hidden | null; bank?: string[]; bankLabel?: string; tc: TCopy }) {
  const hidNo = new Map((hidden?.cells ?? []).map((k, i) => [k, i + 1]));
  // as wide as the page allows: about 180mm across, never above 17mm a square
  const side = Math.min(17, Math.floor((178 / Math.max(aw.cols, 1)) * 10) / 10);
  const loose = [...aw.panelOnly].sort((a, b) => a - b);
  const looseNo = new Map(loose.map((i, k) => [i, k + 1]));
  const startOf = new Map(loose.map((i) => [cellKey(aw.entries[i].row, aw.entries[i].col), looseNo.get(i)!]));
  return (
    <>
      <table className="gp-grid gp-aw" style={{ direction: rtl ? "rtl" : "ltr", ["--aw-side" as string]: `${side}mm` }}>
        <tbody>
          {aw.cells.map((row, r) => (
            <tr key={r}>
              {row.map((ch, cc) => {
                const k = cellKey(r, cc);
                const slots = aw.clueCells.get(k);
                if (ch === null && !slots) return <td key={cc} className="is-void" />;
                if (ch === null && slots) {
                  return (
                    <td key={cc} className={`is-clue${slots.length > 1 ? " is-two" : ""}`}>
                      {slots.map((sl) => {
                        const x = clueOf(sl.entry);
                        return (
                          <div key={sl.entry} className="gp-aw-part">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {x.pic ? <img src={x.pic} alt="" /> : <span>{x.cell}</span>}
                            <Arrow dir={sl.dir} kind={sl.kind} rtl={rtl} />
                          </div>
                        );
                      })}
                    </td>
                  );
                }
                const n = startOf.get(k);
                const hn = hidNo.get(k);
                return <td key={cc} className={hn ? "is-hid" : undefined}>{n && <i>{n}</i>}{hn && <b className="gp-hid">{hn}</b>}{fill ? ch : ""}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {hidden && (
        <div className="gp-hidden">
          <span>{hidden.saying ? tc.saying : tc.hidden}{fill ? "" : `: ${hidden.saying ? tc.sayingLine : tc.hiddenLine}`}</span>
          {wordsOf(hidden).map((w, wi) => (
            <span key={wi} className="gp-hidden-boxes">{w.map((i) => <span key={i}><i>{i + 1}</i>{fill ? hidden.chars[i] : ""}</span>)}</span>
          ))}
          {fill && hidden.saying && <span className="gp-saying-meaning">{tc.meaning}: {hidden.saying.m}</span>}
        </div>
      )}
      {!fill && bank && bank.length > 0 && <p className="gp-bank"><b>{bankLabel}:</b> {bank.join("  ·  ")}</p>}
      {!fill && loose.length > 0 && (
        <ol className="gp-defs">
          {loose.map((i) => {
            const x = clueOf(i);
            // eslint-disable-next-line @next/next/no-img-element
            return <li key={i}><b>{looseNo.get(i)}.</b> {x.full || (x.pic ? <img className="gp-aw-pic" src={x.pic} alt="" /> : x.cell)} ({aw.entries[i].letters.length})</li>;
          })}
        </ol>
      )}
    </>
  );
}

const AW_CSS = `
/* On a phone the board is as wide as the panel lets it be: sized in vw it was wider than the panel and its far side was cut off. */
.aw .aw-q { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; justify-items: center; }
html body .wordbook .wst .aw-q { padding-inline: 8px; }
.aw-panel { display: flex; align-items: center; justify-content: center; gap: 12px; flex-wrap: wrap; text-align: center; max-width: 56ch; min-height: 40px; }
.aw-panel-text { font-size: 18px; line-height: 1.5; font-weight: 700; color: #14202b; }
.aw-panel-len { font-size: 12px; font-weight: 800; color: #fff; background: #0a7472; border-radius: 999px; padding: 2px 8px; }
.aw-pic { width: 96px; height: 96px; border-radius: 14px; box-shadow: 0 8px 18px #0003; object-fit: cover; }
.aw-grid { display: grid; gap: 2px; width: min(100%, 520px); padding: 6px; border-radius: 14px; background: #e9e3d4; box-shadow: inset 0 2px 8px #0002; }
.aw-void { aspect-ratio: 1; }
.aw-cell { position: relative; aspect-ratio: 1; min-width: 0; min-height: 0; display: grid; place-items: center; padding: 0; border: 0; border-radius: 5px; background: #fffdf6; font-family: var(--wb-font-display, inherit); font-weight: 800; font-size: clamp(13px, calc(58vw / var(--cols)), 26px); color: #2b2418; line-height: 1; cursor: pointer; box-shadow: 0 1px 0 #0001; }
.aw-cell.is-entry { background: #fff3c4; }
.aw-cell.is-cursor { outline: 3px solid #f2b705; outline-offset: -3px; }
.aw-cell.is-solved { background: #d1fae5; color: #065f46; }
.aw-cell.is-shake { animation: aw-shake 0.45s; }
@keyframes aw-shake { 20% { transform: translateX(-4px); } 40% { transform: translateX(4px); } 60% { transform: translateX(-3px); } 80% { transform: translateX(3px); } }
/* a clue cell: shaded, tiny text, the arrow in the corner nearest the word */
.aw-clue { aspect-ratio: 1; min-width: 0; min-height: 0; display: grid; border-radius: 5px; background: #d6ccb6; overflow: hidden; }
.aw-clue.is-two { grid-template-rows: 1fr 1fr; }
.aw-clue-part { position: relative; display: grid; place-items: center; padding: 2px 3px; border: 0; background: transparent; color: #3d2f17; cursor: pointer; min-height: 0; }
.aw-clue.is-two .aw-clue-part + .aw-clue-part { border-top: 1px solid #b9ad92; }
.aw-clue-part.is-on { background: #f2b705; }
.aw-clue-part.is-solved { color: #4f7a5d; }
.aw-clue-text { font-size: clamp(7px, calc(14vw / var(--cols)), 11px); font-weight: 700; line-height: 1.1; text-align: center; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; word-break: break-word; }
.aw-arrow { position: absolute; bottom: 1px; inset-inline-end: 1px; opacity: 0.9; }
.aw-arrow.is-down-straight, .aw-arrow.is-across-bent { bottom: 1px; }
.aw-keys { display: grid; gap: 6px; width: min(100%, 520px); }
.aw-key { min-width: 0; }
.aw-keyrow { display: flex; justify-content: center; gap: 5px; }
.aw-key { flex: 1 1 0; max-width: 46px; min-height: 44px; border: 0; border-radius: 9px; background: #fff; box-shadow: 0 2px 0 #0002; font: inherit; font-weight: 700; font-size: 19px; color: #14202b; cursor: pointer; }
.aw-key:active { transform: translateY(1px); box-shadow: none; }
.aw-key.is-wide { max-width: 70px; }
.aw-key.is-hint { flex: 0 0 auto; max-width: none; padding: 0 18px; background: transparent; box-shadow: none; border: 1.5px solid #0a7472; color: #0a7472; border-radius: 999px; }
@media (prefers-reduced-motion: reduce) { .aw-cell.is-shake { animation: none; } }
`;
