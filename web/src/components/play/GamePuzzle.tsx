"use client";

/**
 * פאזל (Puzzle, game id "puzzle"), Shilat's idea "פזל" (grade 5, 2026-12-30;
 * Gadi: "תבנה"). One jigsaw game with four doors, chosen by age:
 *   syllables (Hebrew, 5-7): the syllables of a bank word, with niqqud
 *   letters   (6-9):         the letters of a word
 *   sentence  (8-12):        the words of an example sentence of a notebook word
 *   pairs     (10+):         each word joins its definition (or its translation)
 * The pieces interlock: each has a tab on the side of the next piece and a
 * notch on the side of the one before. At the easy and medium levels the tab
 * sits at a different height at every joint, so the shape itself says where a
 * piece goes; at the hard level every joint is the same and only reading helps.
 * A piece that lands in its place uncovers one part of the word's picture
 * (the house-style pictures of /api/play/images, read-only), and the finished
 * picture comes with the word read aloud. Drag a piece with the mouse or a
 * finger, or tap it: in a chain it tries the next empty place; in the pairs
 * board a tap picks the definition and a tap on a word puts it there.
 * No on-screen arrows (Gadi's rule for games).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "firebase/auth";
import { useAuth } from "@/lib/auth-context";
import { sfx } from "@/lib/game-sfx";
import { dirForLang, shuffle, usableFillBlankExamples, wordLangOf, type PlayWord } from "@/lib/play-engine";
import { HEBREW_BANK } from "@/lib/learn/hebrew-bank";
import { ENGLISH_BANK } from "@/lib/learn/english-bank";
import { syllabify } from "@/lib/hebrew-syllables";
import { gridLetters, gridWord } from "@/lib/puzzles/word-search";
import { sentenceTiles, SENTENCE_END } from "@/lib/sentence-tiles";
import { reportAnswer } from "@/lib/learn/report";
import { inventedBy } from "@/lib/game-inventors";
import { GameResult } from "./GameResult";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { QText } from "./QText";
import { sentenceFor, useSpeech } from "./GameSyllables";
import { LEVEL_CSS, LevelChip, LevelChooser, shortClue, usePuzzleLevel, type PuzzleLevel } from "./puzzle-levels";

type Door = "syllables" | "letters" | "sentence" | "pairs";
const DOORS: Door[] = ["syllables", "letters", "sentence", "pairs"];

/** One chain puzzle: the pieces in their right order, and what the finished picture shows and says. */
type Chain = { word: string; lang: string; pieces: string[]; joiner: string; pic?: string; say: string; clue: string; sentence?: string; own?: boolean };
/** One pairs board: words and their definitions (or translations). `own`: the child's words (their progress is reported). */
type Pairs = { lang: string; defLang: string; own: boolean; items: Array<{ word: string; def: string; pic?: string }> };

const CHAIN_ROUNDS = 4;
const PAIR_ROUNDS = 3;

// ─── Copy (Hebrew and English while testers play it) ─────────────

type Copy = {
  title: string; desc: string; pick: string;
  doors: Record<Door, { name: string; ages: string; line: string }>;
  levels: Record<Door, Record<PuzzleLevel, string>>;
  dragChain: string; dragPairs: string; tapWord: string; preparing: string; done: string; donePairs: string; hear: string;
  mistakes: (n: number) => string; none: string;
};
const HE: Copy = {
  title: "פאזל",
  desc: "מחברים את החלקים, והתמונה של המילה נבנית",
  pick: "איזה פאזל עושים?",
  doors: {
    syllables: { name: "הברות", ages: "גיל 5 עד 7", line: "מחברים הברות למילה" },
    letters: { name: "אותיות", ages: "גיל 6 עד 9", line: "מחברים אותיות למילה" },
    sentence: { name: "משפט", ages: "גיל 8 עד 12", line: "מסדרים את המילים של המשפט" },
    pairs: { name: "מילה והגדרה", ages: "גיל 10 ומעלה", line: "מחברים כל מילה להגדרה שלה" },
  },
  levels: {
    syllables: { easy: "מילים של שתי הברות", medium: "מילים של שתיים או שלוש הברות", hard: "מילים ארוכות, וכל החלקים באותה צורה" },
    letters: { easy: "מילים של 3 או 4 אותיות", medium: "מילים של 4 עד 6 אותיות", hard: "מילים ארוכות, וכל החלקים באותה צורה" },
    sentence: { easy: "משפטים של 3 או 4 מילים", medium: "משפטים של 4 עד 6 מילים", hard: "משפטים ארוכים, וכל החלקים באותה צורה" },
    pairs: { easy: "3 מילים בכל לוח", medium: "4 מילים בכל לוח", hard: "5 מילים, וכל החלקים באותה צורה" },
  },
  dragChain: "גוררים כל חלק למקום שלו, או לוחצים על החלק שבא עכשיו",
  dragPairs: "גוררים כל הגדרה למילה שלה, או לוחצים על הגדרה ואז על המילה",
  tapWord: "עכשיו לוחצים על המילה שמתאימה",
  preparing: "מכינים את הפאזל",
  done: "התמונה שלמה!",
  donePairs: "כל המילים מחוברות!",
  hear: "לשמוע שוב",
  mistakes: (n) => (n === 0 ? "בלי אף טעות" : n === 1 ? "עם טעות אחת" : `עם ${n} טעויות`),
  none: "אין עדיין מספיק מילים לפאזל הזה",
};
const EN: Copy = {
  title: "Puzzle",
  desc: "Join the pieces and the word's picture appears",
  pick: "Which puzzle?",
  doors: {
    syllables: { name: "Syllables", ages: "Ages 5 to 7", line: "Join syllables into a word" },
    letters: { name: "Letters", ages: "Ages 6 to 9", line: "Join letters into a word" },
    sentence: { name: "Sentence", ages: "Ages 8 to 12", line: "Put the words of the sentence in order" },
    pairs: { name: "Word and definition", ages: "Ages 10 and up", line: "Join each word to its definition" },
  },
  levels: {
    syllables: { easy: "Two-syllable words", medium: "Words of two or three syllables", hard: "Long words, and every piece has the same shape" },
    letters: { easy: "Words of 3 or 4 letters", medium: "Words of 4 to 6 letters", hard: "Long words, and every piece has the same shape" },
    sentence: { easy: "Sentences of 3 or 4 words", medium: "Sentences of 4 to 6 words", hard: "Long sentences, and every piece has the same shape" },
    pairs: { easy: "3 words on each board", medium: "4 words on each board", hard: "5 words, and every piece has the same shape" },
  },
  dragChain: "Drag each piece to its place, or tap the piece that comes next",
  dragPairs: "Drag each definition to its word, or tap a definition and then the word",
  tapWord: "Now tap the word it belongs to",
  preparing: "Getting the puzzle ready",
  done: "The picture is complete!",
  donePairs: "Every word is joined!",
  hear: "Hear it again",
  mistakes: (n) => (n === 0 ? "with no mistakes" : n === 1 ? "with 1 mistake" : `with ${n} mistakes`),
  none: "There are not enough words for this puzzle yet",
};
export const puzzleCopy = (lang: string): Copy => (lang === "he" ? HE : EN);

// ─── Rounds ──────────────────────────────────────────────────────

const NIQQUD = /[֑-ׇ]/g;
const fold = (s: string) => s.toLowerCase().replace(NIQQUD, "").replace(/[ךםןףץ]/g, (ch) => ({ "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" })[ch] ?? ch);
/** One word, letters only (no space, hyphen or apostrophe). */
const oneWord = (w: string) => !!w && !/[\s\-'"׳״.]/.test(w.trim());
const picOf = (p: PlayWord, lang: string) => p.picWord ?? (lang === "en" ? p.word.trim() : undefined);
const clueOf = (p: PlayWord) => shortClue(p.simple || p.meaning || "");
/** A definition that does not give its word away. */
const fairClue = (word: string, clue: string) => !!clue && clue.length <= 90 && !(fold(word).length >= 3 && fold(clue).includes(fold(word)));

/** The letters of a word as the grids write them (one grapheme a piece), small letters where the script has them. */
function lettersOf(word: string, lang: string): string[] {
  const g = gridLetters(word, lang);
  if (lang === "he" || lang === "yi" || lang === "ar" || lang === "fa") return g;
  return g.map((ch) => { try { return ch.toLocaleLowerCase(lang); } catch { return ch.toLowerCase(); } });
}

/** The biggest language group of the child's words, after `keep`. */
function biggestGroup<T>(items: Array<T & { lang: string }>, prefer: string): Array<T & { lang: string }> {
  const groups = new Map<string, Array<T & { lang: string }>>();
  for (const it of items) groups.set(it.lang, [...(groups.get(it.lang) ?? []), it]);
  let best: Array<T & { lang: string }> = [];
  for (const [l, g] of groups) if (g.length > best.length || (g.length === best.length && l === prefer)) best = g;
  return best;
}

const SIZES: Record<Exclude<Door, "pairs">, Record<PuzzleLevel, [number, number]>> = {
  syllables: { easy: [2, 2], medium: [2, 3], hard: [3, 6] },
  letters: { easy: [3, 4], medium: [4, 6], hard: [5, 8] },
  sentence: { easy: [3, 4], medium: [4, 6], hard: [5, 8] },
};
const PAIRS_N: Record<PuzzleLevel, number> = { easy: 3, medium: 4, hard: 5 };

/** Candidates for a chain door: more than the session needs, so words with a picture can go first. */
function chainCandidates(door: Exclude<Door, "pairs">, pool: PlayWord[], ui: string, level: PuzzleLevel): Chain[] {
  const [min, max] = SIZES[door][level];
  const inSize = (n: number) => n >= min && n <= max;
  if (door === "syllables") {
    if (ui !== "he") return [];
    const maxD = level === "easy" ? 2 : level === "medium" ? 3 : 5;
    return shuffle(HEBREW_BANK.filter((x) => x.nq && x.en && oneWord(x.nq) && x.d <= maxD)
      .map((x) => ({ x, syl: syllabify(x.nq) }))
      .filter((o) => inSize(o.syl.length)))
      .slice(0, 16)
      .map(({ x, syl }) => ({ word: x.w, lang: "he", pieces: syl, joiner: "", pic: x.en, say: x.nq, clue: "" }));
  }
  if (door === "letters") {
    const own = biggestGroup(pool.filter((p) => oneWord(p.word) && gridWord(p.word)).map((p) => ({ p, lang: wordLangOf(p) })), ui)
      .map(({ p, lang }): Chain => ({ word: p.word.trim(), lang, pieces: lettersOf(p.word.trim(), lang), joiner: "", pic: picOf(p, lang), say: p.word.trim(), clue: clueOf(p), own: true }))
      .filter((r) => inSize(r.pieces.length));
    const maxD = level === "easy" ? 2 : level === "medium" ? 3 : 5;
    const bank: Chain[] = ui === "he"
      ? HEBREW_BANK.filter((x) => oneWord(x.w) && x.en && x.d <= maxD).map((x) => ({ word: x.w, lang: "he", pieces: lettersOf(x.w, "he"), joiner: "", pic: x.en, say: x.nq || x.w, clue: "" }))
      : ui === "en"
        ? ENGLISH_BANK.filter((x) => oneWord(x.w) && x.d <= maxD).map((x) => ({ word: x.w, lang: "en", pieces: lettersOf(x.w, "en"), joiner: "", pic: x.w, say: x.w, clue: "" }))
        : [];
    const sized = bank.filter((r) => inSize(r.pieces.length));
    // The youngest get the bank first (short words, pictures drawn for children); the others their own words first.
    const lang = own[0]?.lang ?? ui;
    const fill = shuffle(sized.filter((r) => r.lang === lang && !own.some((o) => fold(o.word) === fold(r.word))));
    return level === "easy" ? [...fill.slice(0, 10), ...shuffle(own).slice(0, 6)] : [...shuffle(own).slice(0, 12), ...fill.slice(0, 8)];
  }
  // sentence: an example of each notebook word that holds the word, min..max words, one sentence only.
  const out: Chain[] = [];
  const own = biggestGroup(pool.map((p) => ({ p, lang: wordLangOf(p) })), ui);
  for (const { p, lang } of shuffle(own)) {
    const ok = usableFillBlankExamples(p).map((s) => s.trim()).filter((s) => {
      const body = s.replace(SENTENCE_END, "");
      return s.length <= 90 && inSize(sentenceTiles(s, lang).tiles.length) && !/[.!?…؟]\s+\S/u.test(body);
    });
    if (!ok.length) continue;
    const s = shuffle(ok)[0];
    const { tiles, joiner } = sentenceTiles(s, lang);
    out.push({ word: p.word.trim(), lang, pieces: tiles, joiner, pic: picOf(p, lang), say: s, clue: clueOf(p), sentence: s, own: true });
    if (out.length >= 14) break;
  }
  // Too few of the child's own on a Hebrew screen: the lessons' sentences of the Hebrew bank words.
  if (out.length < CHAIN_ROUNDS && ui === "he") {
    for (const x of shuffle(HEBREW_BANK.filter((y) => oneWord(y.w) && y.en))) {
      const s = sentenceFor(x.w);
      if (!s || out.some((o) => o.sentence === s)) continue;
      const { tiles, joiner } = sentenceTiles(s, "he");
      if (!inSize(tiles.length)) continue;
      out.push({ word: x.w, lang: "he", pieces: tiles, joiner, pic: x.en, say: s, clue: "", sentence: s });
      if (out.length >= CHAIN_ROUNDS + 6) break;
    }
  }
  return out;
}

/** Boards for the pairs door: the child's words with their definitions, else bank words with their translation. */
function pairBoards(pool: PlayWord[], ui: string, level: PuzzleLevel): Pairs[] {
  const n = PAIRS_N[level];
  type It = { word: string; def: string; pic?: string; lang: string };
  const own: It[] = biggestGroup(pool.filter((p) => oneWord(p.word)).map((p) => ({ p, lang: wordLangOf(p) })), ui)
    .map(({ p, lang }) => ({ word: p.word.trim(), def: clueOf(p), pic: picOf(p, lang), lang }))
    .filter((x) => fairClue(x.word, x.def));
  let items: It[] = shuffle(own);
  let defLang = ui;
  let mine = true;
  if (items.length < n) {
    mine = false;
    // Translations: English words on a Hebrew (Arabic, Russian) screen, Hebrew words on an English one.
    const maxD = level === "easy" ? 1 : level === "medium" ? 2 : 4;
    items = ui === "en"
      ? shuffle(HEBREW_BANK.filter((x) => oneWord(x.w) && x.en && x.d <= maxD)).map((x) => ({ word: x.w, def: x.en, pic: x.en, lang: "he" }))
      : ui === "he" || ui === "ar" || ui === "ru"
        ? shuffle(ENGLISH_BANK.filter((x) => oneWord(x.w) && x.d <= maxD)).map((x) => ({ word: x.w, def: ui === "he" ? x.he : ui === "ar" ? x.ar : x.ru, pic: x.w, lang: "en" }))
        : [];
    defLang = ui;
  }
  // No two definitions alike on one board, and none that holds another word of the board.
  const boards: Pairs[] = [];
  let cur: It[] = [];
  for (const it of items) {
    if (cur.some((c) => fold(c.def) === fold(it.def) || fold(c.word) === fold(it.word) || (fold(it.word).length >= 3 && fold(c.def).includes(fold(it.word))) || (fold(c.word).length >= 3 && fold(it.def).includes(fold(c.word))))) continue;
    cur.push(it);
    if (cur.length === n) { boards.push({ lang: cur[0].lang, defLang, own: mine, items: cur }); cur = []; if (boards.length >= PAIR_ROUNDS) break; }
  }
  return boards;
}

// ─── Pictures (a read-only lookup, as the other puzzles do) ──────

function usePictures(user: User | null, words: string[]): { pics: Record<string, string>; ready: boolean } {
  const key = words.join("|");
  const [state, setState] = useState<{ key: string | null; pics: Record<string, string> }>({ key: null, pics: {} });
  useEffect(() => {
    let alive = true;
    let settled = false;
    const done = (pics: Record<string, string>) => { if (alive && !settled) { settled = true; setState({ key, pics }); } };
    const want = key ? key.split("|").slice(0, 60) : [];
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
  }, [user, key]);
  return { pics: state.key === key ? state.pics : {}, ready: state.key === key };
}
const picUrl = (pics: Record<string, string>, w?: string) => (w ? pics[w.toLowerCase()] : undefined);

// ─── Shapes ──────────────────────────────────────────────────────

const COLORS = ["#7CC6B8", "#F6B26B", "#9FC5E8", "#F4A7B9", "#B4A7D6", "#FFD966", "#A8D5A2", "#F9CB9C"];
const HEIGHTS = [30, 50, 70];
/** The height (in %) of the tab at each joint: varied at easy and medium, the same at hard. */
function jointHeights(n: number, level: PuzzleLevel): number[] {
  if (level === "hard") return Array.from({ length: Math.max(0, n - 1) }, () => 50);
  const out: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const opts = HEIGHTS.filter((h) => h !== out[i - 1]);
    out.push(opts[Math.floor(Math.random() * opts.length)]);
  }
  return out;
}
/** A shuffled order that is not already the answer. */
function trayOrder(n: number, same: (a: number, b: number) => boolean): number[] {
  const ids = Array.from({ length: n }, (_, i) => i);
  if (n < 2) return ids;
  for (let k = 0; k < 8; k++) {
    const s = shuffle(ids);
    if (s.some((v, i) => !same(v, i))) return s;
  }
  return [...ids].reverse();
}

/** Where a pointer was let go: the place under it, or the nearest one close by. */
function placeAt(els: Array<HTMLElement | null>, x: number, y: number, free: (i: number) => boolean): number | null {
  let best: number | null = null, bestD = 90;
  els.forEach((el, i) => {
    if (!el || !free(i)) return;
    const r = el.getBoundingClientRect();
    if (x >= r.left - 14 && x <= r.right + 14 && y >= r.top - 14 && y <= r.bottom + 14) { best = i; bestD = -1; return; }
    const d = Math.hypot(x - (r.left + r.right) / 2, y - (r.top + r.bottom) / 2);
    if (bestD >= 0 && d < bestD) { best = i; bestD = d; }
  });
  return best;
}

/** Dragging with the mouse or a finger; a press without a move is a tap. */
function useDrag(onTap: (id: number) => void, onDrop: (id: number, x: number, y: number) => void) {
  const d = useRef<{ id: number; x0: number; y0: number; moved: boolean; el: HTMLElement } | null>(null);
  const down = (id: number) => (e: React.PointerEvent<HTMLElement>) => {
    if (e.button > 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    d.current = { id, x0: e.clientX, y0: e.clientY, moved: false, el: e.currentTarget };
  };
  const move = (e: React.PointerEvent<HTMLElement>) => {
    const s = d.current;
    if (!s) return;
    const dx = e.clientX - s.x0, dy = e.clientY - s.y0;
    if (!s.moved && Math.hypot(dx, dy) < 8) return;
    s.moved = true;
    s.el.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
    s.el.classList.add("is-drag");
  };
  const up = (e: React.PointerEvent<HTMLElement>) => {
    const s = d.current;
    d.current = null;
    if (!s) return;
    s.el.style.transform = "";
    s.el.classList.remove("is-drag");
    if (!s.moved) onTap(s.id);
    else onDrop(s.id, e.clientX, e.clientY);
  };
  const cancel = () => { const s = d.current; d.current = null; if (s) { s.el.style.transform = ""; s.el.classList.remove("is-drag"); } };
  // The keyboard: Enter or Space is a tap.
  const key = (id: number) => (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTap(id); } };
  return { down, move, up, cancel, key };
}

// ─── A chain puzzle ──────────────────────────────────────────────

function ChainBoard({ round, level, pic, c, dir, onSolved, speak }: {
  round: Chain; level: PuzzleLevel; pic?: string; c: Copy; dir: "rtl" | "ltr";
  onSolved: (mistakes: number) => void; speak: (text: string) => void;
}) {
  const n = round.pieces.length;
  const same = useCallback((a: number, b: number) => round.pieces[a] === round.pieces[b], [round]);
  const [joints] = useState(() => jointHeights(n, level));
  const [tray, setTray] = useState(() => trayOrder(n, same));
  const [placed, setPlaced] = useState<Array<number | null>>(() => Array(n).fill(null));
  const [shake, setShake] = useState<number | null>(null);
  const mistakes = useRef(0);
  const slots = useRef<Array<HTMLElement | null>>([]);
  const solved = placed.every((p) => p !== null);
  const big = round.joiner === "" && n <= 8;

  const wrong = (id: number) => {
    mistakes.current += 1;
    sfx.wrong();
    setShake(id);
    setTimeout(() => setShake((s) => (s === id ? null : s)), 420);
  };
  const put = (id: number, at: number) => {
    if (placed[at] !== null || !same(id, at)) { wrong(id); return; }
    const next = placed.map((p, i) => (i === at ? id : p));
    sfx.letter(next.filter((p) => p !== null).length - 1);
    setPlaced(next);
    setTray((t) => t.filter((x) => x !== id));
    if (next.every((p) => p !== null)) {
      setTimeout(() => { sfx.correct(); speak(round.say); onSolved(mistakes.current); }, 380);
    }
  };
  const drag = useDrag(
    (id) => { const at = placed.findIndex((p) => p === null); if (at >= 0) put(id, at); },
    (id, x, y) => { const at = placeAt(slots.current, x, y, (i) => placed[i] === null); if (at !== null) put(id, at); },
  );

  // The picture, cut into as many parts as there are pieces: one row up to four, else two.
  const cols = n <= 4 ? n : Math.ceil(n / 2);
  const rows = n <= 4 ? 1 : 2;
  const cells = Array.from({ length: cols * rows }, (_, i) => i);
  const shownCells = (i: number) => (i < n ? placed[i] !== null : solved);

  const piece = (id: number, cls: string, i: number) => {
    const left = i > 0 ? joints[i - 1] : null;
    const right = i < n - 1 ? joints[i] : null;
    return { className: `pzz-piece ${cls}${left !== null ? " has-notch" : ""}${right !== null ? " has-tab" : ""}`, style: { "--c": COLORS[id % COLORS.length], "--pn": `${left ?? 50}%`, "--pt": `${right ?? 50}%` } as React.CSSProperties };
  };

  return (
    <div className="pzz-board" dir={dir}>
      <div className={`pzz-frame${solved ? " is-done" : ""}`}>
        {pic ? <img src={pic} alt={round.word} draggable={false} /> : <div className="pzz-noimg" dir={dirForLang(round.lang)}>{round.sentence ? round.word : round.say}</div>}
        <div className="pzz-cover" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }}>
          {cells.map((i) => <span key={i} className={shownCells(i) ? "is-open" : ""} />)}
        </div>
      </div>
      <div className={`pzz-chain${big ? " is-big" : ""}`} dir={dirForLang(round.lang)}>
        {round.pieces.map((label, i) => {
          const id = placed[i];
          const p = piece(id ?? i, id === null ? "is-slot" : "is-placed", i);
          return (
            <span key={i} ref={(el) => { slots.current[i] = el; }} {...p} style={{ ...p.style, zIndex: 30 - i }} aria-label={id === null ? String(i + 1) : label}>
              {id === null ? "" : round.pieces[id]}
            </span>
          );
        })}
      </div>
      {!solved && (
        <>
          <p className="pzz-hint">{c.dragChain}</p>
          <div className={`pzz-tray${big ? " is-big" : ""}`} dir={dirForLang(round.lang)}>
            {tray.map((id, k) => {
              // A loose piece shows its own shape: the joints it has in the finished chain.
              const p = piece(id, `is-loose${shake === id ? " is-shake" : ""}`, id);
              return (
                <button key={id} type="button" {...p} style={{ ...p.style, rotate: `${((k * 37) % 9) - 4}deg` }}
                  onPointerDown={drag.down(id)} onPointerMove={drag.move} onPointerUp={drag.up} onPointerCancel={drag.cancel} onKeyDown={drag.key(id)}>
                  {round.pieces[id]}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ─── A pairs board ───────────────────────────────────────────────

function PairsBoard({ board, level, pics, c, dir, onSolved, speak }: {
  board: Pairs; level: PuzzleLevel; pics: Record<string, string>; c: Copy; dir: "rtl" | "ltr";
  onSolved: (mistakes: number, missed: string[]) => void; speak: (text: string) => void;
}) {
  const n = board.items.length;
  const [heights] = useState(() => board.items.map((_, i) => (level === "hard" ? 50 : HEIGHTS[(i + Math.floor(Math.random() * 3)) % 3])));
  const [tray, setTray] = useState(() => trayOrder(n, (a, b) => a === b));
  const [done, setDone] = useState<boolean[]>(() => Array(n).fill(false));
  const [picked, setPicked] = useState<number | null>(null);
  const [shake, setShake] = useState<number | null>(null);
  const mistakes = useRef(0);
  const missed = useRef(new Set<string>());
  const slots = useRef<Array<HTMLElement | null>>([]);
  const all = done.every(Boolean);

  const put = (id: number, at: number) => {
    setPicked(null);
    if (done[at]) return;
    if (id !== at) {
      mistakes.current += 1;
      missed.current.add(board.items[at].word);
      sfx.wrong();
      setShake(id);
      setTimeout(() => setShake((s) => (s === id ? null : s)), 420);
      return;
    }
    const next = done.map((d, i) => d || i === at);
    sfx.letter(next.filter(Boolean).length - 1);
    setDone(next);
    setTray((t) => t.filter((x) => x !== id));
    speak(board.items[at].word);
    if (next.every(Boolean)) setTimeout(() => { sfx.correct(); onSolved(mistakes.current, [...missed.current]); }, 600);
  };
  const drag = useDrag(
    (id) => setPicked((p) => (p === id ? null : id)),
    (id, x, y) => { const at = placeAt(slots.current, x, y, (i) => !done[i]); if (at !== null) put(id, at); },
  );
  const style = (i: number, h: number) => ({ "--c": COLORS[i % COLORS.length], "--pt": `${h}%`, "--pn": `${h}%` }) as React.CSSProperties;

  return (
    <div className="pzz-board" dir={dir}>
      <div className="pzz-pairs">
        {board.items.map((it, i) => {
          const url = picUrl(pics, it.pic);
          return (
            <div key={i} className={`pzz-row${done[i] ? " is-done" : ""}`}>
              <span className="pzz-piece is-placed has-tab pzz-word" style={{ ...style(i, heights[i]), zIndex: 2 }} dir={dirForLang(board.lang)}>{it.word}</span>
              <span ref={(el) => { slots.current[i] = el; }} className={`pzz-piece has-notch pzz-def ${done[i] ? "is-placed" : "is-slot"}`} style={{ ...style(i, heights[i]), zIndex: 1 }}
                dir={dirForLang(board.defLang)} onClick={() => { if (picked !== null) put(picked, i); }} role={picked !== null && !done[i] ? "button" : undefined}>
                {done[i] ? it.def : ""}
              </span>
              <span className="pzz-thumb">{done[i] && url ? <img src={url} alt="" draggable={false} /> : null}</span>
            </div>
          );
        })}
      </div>
      {!all && (
        <>
          <p className="pzz-hint">{picked !== null ? c.tapWord : c.dragPairs}</p>
          <div className="pzz-tray">
            {tray.map((id) => (
              <button key={id} type="button" className={`pzz-piece is-loose has-notch pzz-def${picked === id ? " is-picked" : ""}${shake === id ? " is-shake" : ""}`}
                style={style(id, heights[id])} dir={dirForLang(board.defLang)}
                onPointerDown={drag.down(id)} onPointerMove={drag.move} onPointerUp={drag.up} onPointerCancel={drag.cancel} onKeyDown={drag.key(id)}>
                {board.items[id].def}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ─── The session ─────────────────────────────────────────────────

function Session({ door, level, pool, lang, t, c, by, onExit, onLevel, onAgain }: {
  door: Door; level: PuzzleLevel; pool: PlayWord[]; lang: string; t: PlayT; c: Copy; by: string | null;
  onExit: () => void; onLevel: () => void; onAgain: () => void;
}) {
  const { user } = useAuth();
  const chains = useMemo(() => (door === "pairs" ? [] : chainCandidates(door, pool, lang, level)), [door, pool, lang, level]);
  const boards = useMemo(() => (door === "pairs" ? pairBoards(pool, lang, level) : []), [door, pool, lang, level]);
  const words = useMemo(() => [...new Set([...chains.map((r) => r.pic), ...boards.flatMap((b) => b.items.map((x) => x.pic))].filter((x): x is string => !!x))], [chains, boards]);
  const { pics, ready } = usePictures(user, words);
  // Words with a picture first: the picture is the reward.
  const rounds = useMemo(() => {
    if (!ready) return [];
    const withPic = chains.filter((r) => picUrl(pics, r.pic));
    return [...withPic, ...chains.filter((r) => !picUrl(pics, r.pic))].slice(0, CHAIN_ROUNDS);
  }, [chains, pics, ready]);
  const sessionLang = (door === "pairs" ? boards[0]?.lang : rounds[0]?.lang) ?? lang;
  const speech = useSpeech(sessionLang);
  const speak = useCallback((s: string) => { void speech.speak(s); }, [speech]);
  const dir = dirForLang(lang);

  const total = door === "pairs" ? boards.length : rounds.length;
  const [idx, setIdx] = useState(0);
  const [solvedNow, setSolvedNow] = useState(false);
  const [clean, setClean] = useState(0);
  const [mist, setMist] = useState(0);
  const [missed, setMissed] = useState<Array<{ word: string; meaning: string }>>([]);
  const [over, setOver] = useState(false);

  const header = <PlayHeader title={c.title} progress={total ? `${Math.min(idx + 1, total)}/${total}` : undefined} score={clean} onExit={onExit} t={t} by={by} />;
  if (!ready && door !== "pairs") return <div className="wb-play-stage">{header}<div className="pz-wait">{c.preparing}</div></div>;
  if (!total) return <div className="wb-play-stage">{header}<div className="pz-wait">{c.none}</div></div>;
  if (over) {
    return (
      <GameResult
        data={{ title: c.title, score: clean, total, missed, note: c.mistakes(mist) }}
        onExit={onExit} onReplay={onAgain} lang={lang} t={t}
      />
    );
  }

  const next = () => {
    setSolvedNow(false);
    if (idx + 1 >= total) setOver(true);
    else setIdx(idx + 1);
  };
  const chain = door === "pairs" ? null : rounds[idx];
  const board = door === "pairs" ? boards[idx] : null;

  return (
    <div className="wb-play-stage pzz">
      <style>{LEVEL_CSS + CSS}</style>
      {header}
      <div className="pzz-top"><LevelChip level={level} onChange={onLevel} lang={lang} /></div>
      {chain && (
        <ChainBoard key={`c${idx}`} round={chain} level={level} pic={picUrl(pics, chain.pic)} c={c} dir={dir} speak={speak}
          onSolved={(m) => {
            setSolvedNow(true); setMist((x) => x + m);
            if (chain.own) reportAnswer(chain.word, m === 0);
            if (m === 0) setClean((x) => x + 1);
            else setMissed((l) => [...l, { word: chain.word, meaning: chain.clue || chain.sentence || "" }]);
          }} />
      )}
      {board && (
        <PairsBoard key={`p${idx}`} board={board} level={level} pics={pics} c={c} dir={dir} speak={speak}
          onSolved={(m, miss) => {
            setSolvedNow(true); setMist((x) => x + m);
            if (board.own) for (const it of board.items) reportAnswer(it.word, !miss.includes(it.word));
            if (m === 0) setClean((x) => x + 1);
            else setMissed((l) => [...l, ...board.items.filter((it) => miss.includes(it.word)).map((it) => ({ word: it.word, meaning: it.def }))]);
          }} />
      )}
      {solvedNow && (
        <div className="pzz-done" dir={dir}>
          <div className="pzz-done-title">{board ? c.donePairs : c.done}</div>
          {chain && (
            <>
              <div className="pzz-done-word" dir={dirForLang(chain.lang)}>{chain.say === chain.sentence ? chain.word : chain.say}</div>
              {chain.sentence ? <div className="pzz-done-line" dir={dirForLang(chain.lang)}><QText text={chain.sentence} wordLang={chain.lang} /></div> : null}
              {chain.clue ? <div className="pzz-done-line" dir="auto"><QText text={chain.clue} skip={[chain.word]} /></div> : null}
              <button type="button" className="pzz-hear" onClick={() => speak(chain.say)}>{c.hear}</button>
            </>
          )}
          <button type="button" className="wb-play-next" onClick={next}>{idx + 1 >= total ? t.playFinish : t.playNext}</button>
        </div>
      )}
    </div>
  );
}

// ─── The game ────────────────────────────────────────────────────

export function GamePuzzle({ pool, onExit, lang, t }: { pool: PlayWord[]; onExit: () => void; lang: string; t: PlayT }) {
  const { memberAge } = useAuth();
  const c = puzzleCopy(lang);
  const by = inventedBy("puzzle", lang);
  // The words are taken once: a notebook refresh never swaps a puzzle being solved.
  const [words] = useState(pool);
  const [door, setDoor] = useState<Door | null>(null);
  const [seed, setSeed] = useState(0);
  const lv = usePuzzleLevel();
  const doors = DOORS.filter((d) => d !== "syllables" || lang === "he");
  const open = useMemo(() => {
    const out: Partial<Record<Door, boolean>> = {};
    for (const d of doors) out[d] = d === "pairs" ? pairBoards(words, lang, "medium").length > 0 || pairBoards(words, lang, "easy").length > 0 : chainCandidates(d, words, lang, "medium").length > 0 || chainCandidates(d, words, lang, "easy").length > 0;
    return out;
  }, [words, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const age = typeof memberAge === "number" ? memberAge : null;
  const suggested: Door = age === null ? "sentence" : age <= 7 ? (lang === "he" ? "syllables" : "letters") : age <= 9 ? "letters" : age <= 12 ? "sentence" : "pairs";

  if (!door) {
    return (
      <div className="wb-play-stage pz-levels">
        <style>{LEVEL_CSS + CSS}</style>
        <PlayHeader title={c.title} onExit={onExit} t={t} by={by} />
        <div className="wb-play-question pz-levels-q" dir={dirForLang(lang)}>
          <p className="pz-levels-about">{c.desc}</p>
          <div className="pz-levels-title">{c.pick}</div>
          {doors.map((d) => (
            <button key={d} type="button" className={`pz-level pzz-door${d === suggested ? " is-suggested" : ""}`} data-door={d} disabled={!open[d]} onClick={() => setDoor(d)}>
              <b>{c.doors[d].name}</b>
              <span className="pz-level-age">{c.doors[d].ages}</span>
              <span className="pz-level-line">{open[d] ? c.doors[d].line : c.none}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (!lv.level) {
    return <LevelChooser title={c.title} about={c.doors[door].line} kind="clue" lines={c.levels[door]} suggested={lv.suggested} onPick={lv.choose} onExit={() => setDoor(null)} lang={lang} t={t} />;
  }
  return <Session key={`${door}-${lv.level}-${seed}`} door={door} level={lv.level} pool={words} lang={lang} t={t} c={c} by={by} onExit={onExit} onLevel={lv.reopen} onAgain={() => setSeed((s) => s + 1)} />;
}

const CSS = `
.pzz { --bg: #F4F8F7; padding-bottom: 84px; }
.pzz-top { display: flex; justify-content: center; margin: 2px 0 8px; }
.pzz-board { display: grid; justify-items: center; gap: 12px; width: min(94vw, 560px); margin-inline: auto; padding: 12px; border-radius: 22px; background: var(--bg); }
.pzz-frame { position: relative; width: min(86vw, 380px); aspect-ratio: 4 / 3; border-radius: 16px; overflow: hidden; background: #fff; box-shadow: 0 2px 10px #0f2c2614; }
.pzz-frame img { width: 100%; height: 100%; object-fit: cover; display: block; }
.pzz-frame.is-done { box-shadow: 0 0 0 4px #0F766E, 0 2px 10px #0f2c2614; transition: box-shadow .3s; }
.pzz-noimg { width: 100%; height: 100%; display: grid; place-items: center; font-size: 30px; font-weight: 800; color: #0B1220; background: #FFF7DF; padding: 12px; text-align: center; }
.pzz-cover { position: absolute; inset: 0; display: grid; }
.pzz-cover span { background: #DCE7E3; border: 2px solid #fff; transition: opacity .45s ease; position: relative; }
.pzz-cover span::after { content: ""; position: absolute; inset: 14%; border: 2.5px dashed #9DB3AE; border-radius: 10px; }
.pzz-cover span.is-open { opacity: 0; }
.pzz-chain, .pzz-tray { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; }
.pzz-chain { row-gap: 14px; padding: 4px 14px; }
.pzz-tray { gap: 14px 18px; padding: 6px 4px 4px; }
.pzz-hint { margin: 0; font-size: 14.5px; color: #33424f; text-align: center; }
.pzz-piece { --c: #7CC6B8; --pn: 50%; --pt: 50%; position: relative; display: inline-flex; align-items: center; justify-content: center; min-width: 56px; min-height: 54px; padding: 8px 18px; border-radius: 10px; background: var(--c); color: #0B1220; font: inherit; font-size: 20px; font-weight: 800; line-height: 1.2; border: 0; touch-action: none; user-select: none; -webkit-user-select: none; }
.pzz-chain.is-big .pzz-piece, .pzz-tray.is-big .pzz-piece { font-size: 26px; min-width: 62px; min-height: 62px; }
/* the tab: on the side of the next piece; the notch: on the side of the piece before */
.pzz-piece.has-tab::after { content: ""; position: absolute; width: 22px; height: 22px; border-radius: 50%; background: var(--c); inset-inline-end: -11px; top: calc(var(--pt) - 11px); }
.pzz-piece.has-notch::before { content: ""; position: absolute; width: 22px; height: 22px; border-radius: 50%; background: var(--bg); inset-inline-start: -11px; top: calc(var(--pn) - 11px); }
.pzz-chain .pzz-piece + .pzz-piece { margin-inline-start: 0; }
.pzz-piece.is-slot { background: transparent; outline: 2.5px dashed #9DB3AE; outline-offset: -2px; color: transparent; }
.pzz-piece.is-slot.has-tab::after { background: var(--bg); border: 2.5px dashed #9DB3AE; box-sizing: border-box; }
.pzz-piece.is-slot.has-notch::before { border: 2.5px dashed #9DB3AE; box-sizing: border-box; }
.pzz-piece.is-placed { animation: pzz-in .25s ease; }
.pzz-piece.is-loose { cursor: grab; box-shadow: 0 3px 0 #0000001f; }
.pzz-piece.is-drag { cursor: grabbing; z-index: 50 !important; box-shadow: 0 10px 24px #0003; rotate: 0deg !important; transition: none; }
.pzz-piece.is-picked { box-shadow: 0 0 0 3px #0F766E; }
.pzz-piece.is-shake { animation: pzz-shake .4s ease; }
.pzz-piece:focus-visible { outline: 3px solid #0F766E; outline-offset: 2px; }
.pzz-pairs { display: grid; gap: 12px; width: 100%; }
.pzz-row { display: grid; grid-template-columns: minmax(0, 36%) minmax(0, 1fr) 52px; align-items: center; }
/* one column for every word, so the definitions line up */
.pzz-word { width: 100%; font-size: 19px; overflow-wrap: anywhere; }
.pzz-def { font-size: 16px; font-weight: 700; padding: 8px 18px 8px 22px; justify-content: flex-start; text-align: start; }
.pzz-tray .pzz-def { max-width: min(78vw, 320px); }
.pzz-row .pzz-def { min-height: 54px; }
.pzz-thumb { width: 46px; height: 46px; margin-inline-start: 6px; border-radius: 10px; overflow: hidden; }
.pzz-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.pzz-done { display: grid; justify-items: center; gap: 6px; margin: 12px auto 0; width: min(94vw, 520px); text-align: center; }
.pzz-done-title { font-size: 22px; font-weight: 800; color: #0F766E; }
.pzz-done-word { font-size: 34px; font-weight: 800; color: #0B1220; }
.pzz-done-line { font-size: 17px; line-height: 1.5; color: #1f2d38; }
.pzz-hear { font: inherit; font-size: 15px; font-weight: 700; min-height: 44px; padding: 6px 16px; border-radius: 999px; border: 1.5px solid #0F766E; background: #fff; color: #0F766E; cursor: pointer; }
.pzz-door[disabled] { opacity: .55; cursor: default; }
@keyframes pzz-in { from { transform: scale(1.12); } to { transform: scale(1); } }
@keyframes pzz-shake { 0%, 100% { translate: 0 0; } 25% { translate: -7px 0; } 75% { translate: 7px 0; } }
@media (prefers-reduced-motion: reduce) { .pzz-piece.is-placed, .pzz-piece.is-shake { animation: none; } .pzz-cover span { transition: none; } }
`;
