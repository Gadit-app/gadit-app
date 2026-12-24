"use client";

/**
 * Word search, תפזורת (Gadi 2026-11-11; the idea started with Osher wanting
 * to do a crossword). The child's own practice words hidden in a grid, in any
 * language written in letters (2026-12-24; Hebrew, Arabic and Persian read
 * right to left); a finger dragged along a word finds it.
 * Kids Mode: a smaller grid, words only in reading directions. Grown-ups:
 * 10×10 with words also backwards and upwards. When the notebook has too few
 * single words, the bank of the UI language fills in, so the game always
 * has a puzzle. A found word shows its meaning for a moment.
 */

import { inventedBy } from "@/lib/game-inventors";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sfx } from "@/lib/game-sfx";
import type { PlayWord } from "@/lib/play-engine";
import { dirForLang, shuffle } from "@/lib/play-engine";
import { ensureEnglishT, hasEnglishT, translationCandidates } from "@/lib/play-content/english-bank-remote";
import TRANS_LANGS from "./transsearch-langs.json";
import { RTL_GRID, lineBetween, makeWordSearch, matchLine, type Cell } from "@/lib/puzzles/word-search";
import { useNiqqud } from "@/lib/niqqud-display";
import { GameResult } from "./GameResult";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { QText } from "./QText";
import { LEVEL_CSS, LevelChip, LevelChooser, gridLangFor, languageLetters, levelCopy, searchBank, searchBankFor, searchOwn, usePuzzleLevel, useStarterBank, type PuzzleLevel } from "./puzzle-levels";
import { WaitText } from "@/components/WaitText";
import { hasPuzzleText, pzFill, pzText } from "./puzzles-i18n";
import { TTSButton } from "@/components/design/TTSButton";
import { PrintButton, PrintSheet, usePrintOpen } from "./PrintSheet";

type Copy = { title: string; desc: string; prompt: string; found: (n: number, of: number) => string; hint: string; done: string; wordsToFind: string };
const COPY: Record<string, Copy> = {
  he: { title: "תפזורות", desc: "המילים שלכם מוסתרות בלוח. גוררים אצבע על מילה כדי למצוא אותה", prompt: "גוררים אצבע על מילה שמצאתם בלוח", found: (n, of) => `נמצאו ${n} מתוך ${of}`, hint: "רמז", done: "מצאתם את כל המילים", wordsToFind: "המילים שמסתתרות" },
  en: { title: "Word Searches", desc: "Your words are hidden in the grid. Drag a finger along a word to find it", prompt: "Drag your finger along a word you spot in the grid", found: (n, of) => `Found ${n} of ${of}`, hint: "Hint", done: "You found every word", wordsToFind: "Hidden words" },
  ar: { title: "البحث عن الكلمات", desc: "كلماتك مخفية في الشبكة. اسحب إصبعك على كلمة لتجدها", prompt: "اسحب إصبعك على كلمة تراها في الشبكة", found: (n, of) => `وجدت ${n} من ${of}`, hint: "تلميح", done: "وجدت كل الكلمات", wordsToFind: "الكلمات المخفية" },
  ru: { title: "Найди слово", desc: "Твои слова спрятаны в сетке. Проведи пальцем по слову, чтобы найти его", prompt: "Проведи пальцем по слову, которое заметил в сетке", found: (n, of) => `Найдено ${n} из ${of}`, hint: "Подсказка", done: "Ты нашёл все слова", wordsToFind: "Спрятанные слова" },
};
/** The other UI languages, from puzzles-i18n. */
const MORE = new Map<string, Copy>();
export const wordSearchCopy = (lang: string): Copy => {
  if (COPY[lang]) return COPY[lang];
  if (!hasPuzzleText(lang, "wsTitle")) return COPY.en;
  let c = MORE.get(lang);
  if (!c) {
    const x = (k: Parameters<typeof pzText>[1]) => pzText(lang, k);
    c = { title: x("wsTitle"), desc: x("wsDesc"), prompt: x("wsPrompt"), found: (n, of) => pzFill(x("wsFound"), n, of), hint: x("hint"), done: x("wsDone"), wordsToFind: x("wsWords") };
    MORE.set(lang, c);
  }
  return c;
};

/**
 * The translation word search (תפזורת תרגום, 2026-12-14, from the scan of
 * nirim4kids.com): the list is in the child's language and the words hidden
 * in the grid are their English translations, from the built-in English bank.
 */
const TRANS_COPY: Record<string, Copy> = {
  he: { title: "תפזורת תרגום", desc: "הרשימה בעברית, והמילים בלוח באנגלית", prompt: "מוצאים בלוח את המילה באנגלית וגוררים עליה אצבע", found: (n, of) => `נמצאו ${n} מתוך ${of}`, hint: "רמז", done: "מצאתם את כל המילים באנגלית", wordsToFind: "מה מחפשים באנגלית" },
  en: { title: "Translation word search", desc: "The list in your language, the words in the grid in English", prompt: "Find the English word in the grid and drag your finger along it", found: (n, of) => `Found ${n} of ${of}`, hint: "Hint", done: "You found every English word", wordsToFind: "Find in English" },
};
/**
 * Every other interface language but English (2026-12-25): the list in the
 * screen language, from the English bank's translations of that language
 * (lib/play-content/english-bank-remote.ts); the copy is transsearch-langs.json.
 */
type TransRow = Record<"title" | "desc" | "prompt" | "found" | "hint" | "done" | "wordsToFind", string>;
const TRANS_ROWS = TRANS_LANGS as Record<string, TransRow>;
const TRANS_MORE = new Map<string, Copy>();
export const transSearchCopy = (lang: string): Copy => {
  if (TRANS_COPY[lang]) return TRANS_COPY[lang];
  const r = TRANS_ROWS[lang];
  if (!r) return TRANS_COPY.en;
  let c = TRANS_MORE.get(lang);
  if (!c) {
    c = { title: r.title, desc: r.desc, prompt: r.prompt, found: (n, of) => pzFill(r.found, n, of), hint: r.hint, done: r.done, wordsToFind: r.wordsToFind };
    TRANS_MORE.set(lang, c);
  }
  return c;
};
/** The translation word search plays in `lang` (never English: it would be English to English). */
export const transSearchOpen = (lang: string): boolean => lang === "he" || (lang !== "en" && !!TRANS_ROWS[lang] && hasEnglishT(lang));

/** English words of the bank with a one-word translation in the UI language, by level. */
function translationItems(ui: string, level: PuzzleLevel, maxLen: number, n: number): Item[] {
  const maxD = level === "easy" ? 1 : level === "medium" ? 2 : 3;
  // Hebrew as it always was; another language: its translation, shown only when it is in that language's script and not the English word.
  const fits = translationCandidates(ui, maxD, maxLen);
  // One translation shows once (two English words with the same Hebrew would be a riddle with two answers).
  const seen = new Set<string>();
  return shuffle(fits).filter((x) => !seen.has(x.meaning) && seen.add(x.meaning)).slice(0, n);
}

type Item = { word: string; meaning: string; lang: string };

/**
 * Single words of one language from the pool (the language with the most), else the bank of the
 * UI language: the built-in Hebrew or English one, or the language's own starter words.
 * `kids`: the starter words of the kids list only.
 */
function pickItems(pool: PlayWord[], ui: string, maxLen: number, n: number, bankOnly: boolean, kids: boolean): Item[] {
  const groups = searchOwn(bankOnly ? [] : pool, maxLen);
  let best: Item[] = [];
  for (const [l, g] of groups) if (g.length > best.length || (g.length === best.length && l === ui)) best = g;
  if (best.length >= 5) return shuffle(best).slice(0, n);
  // The bank of the UI language, child-friendly words. When the child has a few words, the bank
  // fills in in THEIR language where this interface has a bank of it (a grid holds one script),
  // else the UI language's; never a word that is already there (found words are counted by their text).
  const of = searchBankFor(ui, best[0]?.lang);
  if (best[0] && best[0].lang !== of) best = groups.get(of) ?? [];
  const have = new Set(best.map((x) => x.word.toLowerCase()));
  const fits: Item[] = searchBank(ui, of, maxLen, bankOnly, kids).filter((x) => !have.has(x.word.toLowerCase())).map((x) => ({ word: x.word, meaning: x.clue, lang: x.lang }));
  return shuffle([...best, ...shuffle(fits).slice(0, n)]).slice(0, n);
}

const COLORS = ["#0EA5A5", "#F59E0B", "#8B5CF6", "#EC4899", "#22C55E", "#3B82F6", "#EF4444", "#14B8A6", "#F97316", "#6366F1"];

export function GameWordSearch(props: { pool: PlayWord[]; onExit: () => void; lang: string; t: PlayT; translate?: boolean }) {
  const lv = usePuzzleLevel();
  const copy = props.translate ? transSearchCopy(props.lang) : wordSearchCopy(props.lang);
  if (!lv.level) return <LevelChooser title={copy.title} about={copy.desc} kind="search" suggested={lv.suggested} onPick={lv.choose} onExit={props.onExit} lang={props.lang} t={props.t} />;
  return <WordSearchBoard key={lv.level} {...props} level={lv.level} kids={lv.kids} onLevel={lv.reopen} />;
}

function WordSearchBoard({ pool, onExit, lang, t, level, kids, onLevel, translate = false }: { pool: PlayWord[]; onExit: () => void; lang: string; t: PlayT; level: PuzzleLevel; kids: boolean; onLevel: () => void; translate?: boolean }) {
  const c = translate ? transSearchCopy(lang) : wordSearchCopy(lang);
  const { nq } = useNiqqud();
  // The starter words of the UI language (its bank) load first; the translation search, the
  // translations of the screen language too (Hebrew has them built in).
  const starterReady = useStarterBank(lang);
  const [trReady, setTrReady] = useState(() => !translate || hasEnglishT(lang));
  useEffect(() => {
    if (trReady) return;
    let alive = true;
    void ensureEnglishT(lang).then((ok) => { if (!alive) return; if (ok) setTrReady(true); else onExit(); });
    return () => { alive = false; };
  }, [lang, trReady, onExit]);
  const ready = starterReady && trReady;
  // easy: a small grid of short first words; medium: the kids grid; hard: the big grid, words backwards too
  const size = level === "easy" ? 6 : level === "medium" ? 8 : 10;
  const count = level === "easy" ? 4 : level === "medium" ? 6 : 8;
  const [seed, setSeed] = useState(0);
  // The pool as it was when the game opened: a notebook refresh mid-game must not redraw the grid.
  const [startPool] = useState(pool);
  const puzzle = useMemo(() => {
    const items = !ready ? [] : translate ? translationItems(lang, level, level === "easy" ? 5 : size, count) : pickItems(startPool, lang, level === "easy" ? 4 : size, count, level === "easy", kids);
    const wl = items[0]?.lang ?? gridLangFor(lang);
    const rtl = RTL_GRID.has(wl);
    // Fill letters: the built-in alphabet of Hebrew, English, Arabic, Persian; else the letters of the language's words.
    const ws = makeWordSearch(items.map((x) => x.word), size, { rtl, backwards: level === "hard", lang: wl, alphabet: wl === "ar" || wl === "fa" ? undefined : languageLetters(wl) });
    const byWord = new Map(items.map((x) => [x.word, x]));
    return { ...ws, rtl, wl, items: ws.placed.map((p) => byWord.get(p.word)!).filter(Boolean) };
  }, [ready, startPool, lang, size, count, level, kids, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const [found, setFound] = useState<Map<string, { ci: number; cells: Cell[] }>>(new Map()); // word → colour index, and the cells it was traced on
  const [path, setPath] = useState<Cell[]>([]);
  const [flash, setFlash] = useState<Item | null>(null);
  const [hintCell, setHintCell] = useState<Cell | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const start = useRef<Cell | null>(null);
  // The line under the finger, also kept outside React state: pointerup can
  // arrive before the last move has rendered.
  const pathRef = useRef<Cell[]>([]);
  const wordLang = puzzle.wl;
  const printOpen = usePrintOpen(lang);

  // Geometry from the first and last cells (the grid has padding and gaps).
  const cellAt = useCallback((x: number, y: number): Cell | null => {
    const el = gridRef.current; if (!el || el.children.length < 2) return null;
    const first = el.children[0].getBoundingClientRect();
    const last = el.children[el.children.length - 1].getBoundingClientRect();
    const stepX = (last.left - first.left) / (size - 1), stepY = (last.top - first.top) / (size - 1);
    const col = Math.floor((x - first.left) / stepX), row = Math.floor((y - first.top) / stepY);
    if (row < 0 || col < 0 || row >= size || col >= size) return null;
    return [row, col];
  }, [size]);

  const onDown = (e: React.PointerEvent) => {
    const cell = cellAt(e.clientX, e.clientY); if (!cell) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    start.current = cell; pathRef.current = [cell]; setPath([cell]); sfx.tap();
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    const cell = cellAt(e.clientX, e.clientY); if (!cell) return;
    const line = lineBetween(start.current, cell);
    if (line) { pathRef.current = line; setPath(line); }
  };
  const onUp = () => {
    if (!start.current) return;
    const line = pathRef.current;
    const hit = line.length >= 2 ? matchLine(line, puzzle.placed, puzzle.grid) : null;
    start.current = null; pathRef.current = []; setPath([]);
    if (!hit || found.has(hit.word)) return;
    sfx.correct();
    const idx = found.size % COLORS.length;
    setFound((m) => new Map(m).set(hit.word, { ci: idx, cells: hit.cells }));
    // A hint still glowing has done its job (or points at the word just found).
    setHintCell(null);
    const it = puzzle.items.find((x) => x.word === hit.word) ?? null;
    setFlash(it);
  };
  useEffect(() => { if (!flash) return; const tm = setTimeout(() => setFlash(null), 3500); return () => clearTimeout(tm); }, [flash]);

  const hint = () => {
    const left = puzzle.placed.filter((p) => !found.has(p.word));
    if (!left.length) return;
    const p = left[Math.floor(Math.random() * left.length)];
    setHintCell(p.cells[0]); sfx.tick();
  };
  // The hint glows for 1.8s. The timer lives in an effect (2026-11-12): started in the click
  // it was never cleared, so a second hint was put out early by the first one's timer, a hint
  // stayed on a word already found, and the timer still ran after the game was closed.
  useEffect(() => { if (!hintCell) return; const tm = setTimeout(() => setHintCell(null), 1800); return () => clearTimeout(tm); }, [hintCell]);

  const total = puzzle.placed.length;
  if (!ready || total === 0) return (
    <div className="wb-play-stage ws">
      <style>{WS_CSS + LEVEL_CSS}</style>
      <PlayHeader by={inventedBy("wordsearch", lang)} title={c.title} onExit={onExit} t={t} />
      <div className="wb-play-question ws-q">
        {ready && <LevelChip level={level} onChange={onLevel} lang={lang} />}
        <div className="pz-wait" dir={dirForLang(lang)}>{ready ? t.notEnoughWords : <WaitText text={levelCopy(lang).building} live />}</div>
      </div>
    </div>
  );
  if (total > 0 && found.size === total) {
    return (
      <GameResult
        data={{ title: c.title, score: total, total, headline: c.done }}
        onExit={onExit}
        onReplay={() => { setFound(new Map()); setHintCell(null); setFlash(null); setSeed((s) => s + 1); }}
        lang={lang}
        t={t}
      />
    );
  }
  const colorOf = new Map<string, number>();
  for (const f of found.values()) for (const [r, cc] of f.cells) colorOf.set(`${r},${cc}`, f.ci);
  const inPath = new Set(path.map(([r, cc]) => `${r},${cc}`));
  return (
    <div className="wb-play-stage ws">
      <style>{WS_CSS + LEVEL_CSS}</style>
      <PlayHeader by={inventedBy("wordsearch", lang)} title={c.title} progress={c.found(found.size, total)} onExit={onExit} t={t} />
      <div className="wb-play-question ws-q">
        <LevelChip level={level} onChange={onLevel} lang={lang} />
        <div className="wb-play-question-eyebrow">{c.prompt}</div>
        <div
          ref={gridRef}
          className="ws-grid"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
          dir="ltr"
          lang={wordLang}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        >
          {puzzle.grid.map((row, r) => row.map((ch, cc) => {
            const k = `${r},${cc}`;
            const ci = colorOf.get(k);
            const cls = `ws-cell${inPath.has(k) ? " is-path" : ""}${ci !== undefined ? " is-found" : ""}${hintCell && hintCell[0] === r && hintCell[1] === cc ? " is-hint" : ""}`;
            return <span key={k} className={cls} style={ci !== undefined ? { background: COLORS[ci] } : undefined}>{ch}</span>;
          }))}
        </div>
        <div className={`ws-flash${flash ? " is-on" : ""}`} dir={dirForLang(lang)} aria-live="polite">
          {flash && (
            <>
              <b lang={wordLang} dir={dirForLang(wordLang)}>{nq(flash.word)}</b>
              <TTSButton text={flash.word} audioLang={wordLang === "he" ? "he-IL" : wordLang === "en" ? "en-US" : wordLang} ariaLabel={flash.word} className="wb-word-act-icon wb-play-speak" rate={0.85} />
              {flash.meaning && <span><QText text={nq(flash.meaning)} /></span>}
            </>
          )}
        </div>
        <div className="ws-words" dir={dirForLang(translate ? lang : wordLang)} lang={translate ? lang : wordLang}>
          <span className="ws-words-label">{c.wordsToFind}:</span>
          {puzzle.items.map((it) => {
            const ci = found.get(it.word)?.ci;
            return <span key={it.word} className={`ws-chip${ci !== undefined ? " is-found" : ""}`} style={ci !== undefined ? { background: COLORS[ci] } : undefined} lang={translate ? lang : undefined} dir={translate ? dirForLang(lang) : undefined}>{translate ? <>{nq(it.meaning)}{ci !== undefined && <i className="ws-chip-en" lang="en" dir="ltr">{it.word}</i>}</> : nq(it.word)}</span>;
          })}
        </div>
        <button type="button" className="ws-hint" onClick={hint}>💡 {c.hint}</button>
        {printOpen && (
          <>
            <PrintButton lang={lang} />
            <PrintSheet
              title={c.title}
              game={translate ? "transsearch" : "wordsearch"}
              lang={lang}
              dir={dirForLang(lang)}
              puzzle={<WsPrint grid={puzzle.grid} words={puzzle.items.map((x) => nq(translate ? x.meaning : x.word))} wordLang={translate ? lang : wordLang} />}
              answers={<WsPrint grid={puzzle.grid} words={[]} wordLang={wordLang} on={new Set(puzzle.placed.flatMap((p) => p.cells.map(([r, cc]) => `${r},${cc}`)))} />}
            />
          </>
        )}
      </div>
    </div>
  );
}

/** The grid and the words, black on white, for the printed page (answers: the words' cells shaded). */
function WsPrint({ grid, words, wordLang, on }: { grid: string[][]; words: string[]; wordLang: string; on?: Set<string> }) {
  return (
    <>
      <table className="gp-grid" lang={wordLang}>
        <tbody>
          {grid.map((row, r) => (
            <tr key={r}>{row.map((ch, cc) => <td key={cc} className={on?.has(`${r},${cc}`) ? "is-on" : undefined}>{ch}</td>)}</tr>
          ))}
        </tbody>
      </table>
      {words.length > 0 && <div className="gp-words" dir={dirForLang(wordLang)} lang={wordLang}>{words.map((w) => <span key={w}>{w}</span>)}</div>}
    </>
  );
}

const WS_CSS = `
/* On a phone the board is as wide as the panel lets it be: sized in vw it was wider than the panel and its far side was cut off. */
.ws .ws-q { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; justify-items: center; }
html body .wordbook .wst .ws-q { padding-inline: 10px; }
.ws-grid { display: grid; gap: 3px; width: min(100%, 460px); aspect-ratio: 1; touch-action: none; user-select: none; -webkit-user-select: none; padding: 8px; border-radius: 16px; background: #e9e3d4; box-shadow: inset 0 2px 8px #0002; }
.ws-cell { display: grid; place-items: center; border-radius: 8px; background: #fffdf6; font-family: var(--wb-font-display, inherit); font-weight: 800; font-size: clamp(16px, 4.2vw, 26px); color: #2b2418; line-height: 1; transition: background 120ms, transform 120ms; }
.ws-cell.is-path { background: #ffe58a; transform: scale(0.94); }
.ws-cell.is-found { color: #fff; }
.ws-cell.is-hint { animation: ws-blink 0.45s ease-in-out 4; }
@keyframes ws-blink { 50% { background: #ffd23f; transform: scale(1.1); } }
.ws-flash { min-height: 44px; display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 18px; color: #14202b; opacity: 0; transition: opacity 200ms; max-width: 60ch; text-align: center; }
.ws-flash.is-on { opacity: 1; }
.ws-flash b { font-size: 24px; }
.ws-words { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; max-width: 520px; }
.ws-words-label { align-self: center; font-size: 14px; color: #4b5563; font-weight: 700; }
.ws-chip { padding: 6px 12px; border-radius: 999px; background: #fff; color: #14202b; border: 1px solid #cfc8b8; font-weight: 700; font-size: 16px; color: #14202b; }
.ws-chip.is-found { color: #fff; border-color: transparent; text-decoration: line-through; opacity: 0.85; }
.ws-chip-en { font-style: normal; font-weight: 600; display: inline-block; margin-right: 8px; }
.ws-hint { font: inherit; font-weight: 700; padding: 8px 18px; border-radius: 999px; border: 1.5px solid #0a7472; background: transparent; color: #0a7472; cursor: pointer; }
@media (prefers-reduced-motion: reduce) { .ws-cell { transition: none; } .ws-cell.is-hint { animation: none; background: #ffd23f; } }
`;
