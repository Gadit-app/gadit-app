"use client";

/**
 * "קופצים למילה" (Word Jump), 2026-12-15: Hodaya's idea ("מריו"), a side
 * view run-and-jump game on the player's words. The question (a definition)
 * stays at the top; the road brings a row of word blocks, and the player
 * jumps and hits the block of the right word from below. The engine is in
 * ./jump/engine.ts; this file builds the rounds, the header and the result.
 *
 * One control, the jump: a press anywhere on the screen, or Space / Up. A
 * longer press jumps higher. No arrows on the screen (Gadi's rule for games).
 *
 * The letters door, "קופצים לאותיות" (2026-12-27, Uriya's idea "סופר מריו
 * אותיות", game id "jumpletters"): the same road, but each row holds letters,
 * and the player spells the word by hitting its letters in order (./jump/letters.ts).
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PlayWord } from "@/lib/play-engine";
import { SESSION_SIZE, dirForLang } from "@/lib/play-engine";
import type { Band } from "@/lib/grade-bands";
import { sfx } from "@/lib/game-sfx";
import { reportAnswer } from "@/lib/learn/report";
import { NiqqudToggle, useNiqqud } from "@/lib/niqqud-display";
import { inventedBy } from "@/lib/game-inventors";
import { TTSButton } from "@/components/design/TTSButton";
import { GameResult, type GameResultData } from "./GameResult";
import type { PlayT } from "./GameQuiz";
import { useFrozenPool } from "./use-frozen-pool";
import { SKY_CLEAR, startJump, type JumpHandle, type JumpRound, type JumpWorld } from "./jump/engine";
import { buildLetterSteps, buildLetterWords } from "./jump/letters";
import JUMP_LANGS from "./jump-langs.json";

type Copy = { title: string; desc: string; ask: string; startHow: string; startBtn: string; right: (w: string) => string; wrong: (w: string) => string; hearts: string; stars: string };
const COPY: Record<string, Copy> = {
  he: {
    title: "קופצים למילה",
    desc: "רצים, קופצים ופוגעים בקובייה עם המילה הנכונה",
    ask: "איזו מילה מתאימה?",
    startHow: "כדי לקפוץ לוחצים על המסך או על מקש הרווח.\nלחיצה ארוכה מקפיצה גבוה יותר.\nפוגעים מלמטה בקובייה של המילה הנכונה.",
    startBtn: "מתחילים",
    right: (w) => `נכון! ${w}`,
    wrong: (w) => `המילה הנכונה: ${w}`,
    hearts: "לבבות",
    stars: "כוכבים",
  },
  en: {
    title: "Word Jump",
    desc: "Run, jump and hit the block with the right word",
    ask: "Which word fits?",
    startHow: "To jump, tap the screen or press Space.\nA longer press jumps higher.\nHit the block with the right word from below.",
    startBtn: "Start",
    right: (w) => `Right! ${w}`,
    wrong: (w) => `The right word: ${w}`,
    hearts: "Hearts",
    stars: "Stars",
  },
};
/** The other 39 interface languages (scripts/games-copy-langs.mjs, 2026-12-24): {w} is the word. */
type CopyRow = Record<"title" | "desc" | "ask" | "startHow" | "startBtn" | "right" | "wrong" | "hearts" | "stars", string>;
const ROWS = JUMP_LANGS as Record<string, CopyRow>;
const built: Record<string, Copy> = {};
export const jumpCopy = (lang: string): Copy => {
  if (COPY[lang]) return COPY[lang];
  const r = ROWS[lang];
  if (!r) return COPY.en;
  return (built[lang] ??= { ...r, right: (w) => r.right.replace("{w}", () => w), wrong: (w) => r.wrong.replace("{w}", () => w) });
};

/** The letters door (2026-12-27): Hebrew and English first; the other languages once Gadi approves the wording. */
type LettersCopy = Copy & { hear: string };
const LETTERS_COPY: Record<string, LettersCopy> = {
  he: {
    title: "קופצים לאותיות",
    desc: "רצים, קופצים ובונים את המילה אות אחרי אות",
    ask: "איזו אות באה עכשיו?",
    startHow: "כדי לקפוץ לוחצים על המסך או על מקש הרווח.\nלחיצה ארוכה מקפיצה גבוה יותר.\nפוגעים מלמטה באותיות של המילה, לפי הסדר.",
    startBtn: "מתחילים",
    right: (w) => `נכון! ${w}`,
    wrong: (w) => `כך כותבים: ${w}`,
    hearts: "לבבות",
    stars: "כוכבים",
    hear: "להשמיע את המילה",
  },
  en: {
    title: "Letter Jump",
    desc: "Run, jump and build the word letter by letter",
    ask: "Which letter comes next?",
    startHow: "To jump, tap the screen or press Space.\nA longer press jumps higher.\nHit the letters of the word from below, in order.",
    startBtn: "Start",
    right: (w) => `Right! ${w}`,
    wrong: (w) => `The right spelling: ${w}`,
    hearts: "Hearts",
    stars: "Stars",
    hear: "Hear the word",
  },
};
export const jumpLettersCopy = (lang: string): LettersCopy => LETTERS_COPY[lang] ?? LETTERS_COPY.en;

/** Each run takes place in one of the illustrated worlds, with its own things on the road. */
const WORLDS: JumpWorld[] = ([
  { dir: "jungle", obstacles: ["bush", "log", "rock"], grass: "#5DBB3F", soil: "#8B5A2B", soilDark: "#5C3A1A" },
  { dir: "forest", obstacles: ["stump", "mushroom"], grass: "#6BBF59", soil: "#7A4E2D", soilDark: "#4F3119" },
  { dir: "castle", obstacles: ["chest", "cauldron"], grass: "#A8B0BA", soil: "#6B7280", soilDark: "#3F4651" },
  { dir: "city", obstacles: ["trashcan", "mailbox"], grass: "#C9CED6", soil: "#5B616B", soilDark: "#363B43" },
  { dir: "space", obstacles: ["crate", "moonrock"], grass: "#C4B5FD", soil: "#5B4A8B", soilDark: "#2E2452" },
  { dir: "stadium", obstacles: ["cones", "ballbag"], grass: "#4CAF50", soil: "#2E7D32", soilDark: "#1B4D1F" },
  { dir: "ninja", obstacles: ["barrel", "lantern"], grass: "#D6B77A", soil: "#8A6538", soilDark: "#5A4022" },
] as Array<{ dir: string; obstacles: string[]; grass: string; soil: string; soilDark: string }>).map((w): JumpWorld => ({
  far: `/worlds/${w.dir}/bg-far.webp?v=3`,
  mid: `/worlds/${w.dir}/bg-mid.webp?v=3`,
  gate: `/worlds/${w.dir}/gate.webp?v=3`,
  obstacles: w.obstacles.map((o) => `/worlds/${w.dir}/${o}.webp?v=3`),
  grass: w.grass, soil: w.soil, soilDark: w.soilDark,
}));
const SPRITES = { run: "/play/jump/run.webp?v=1", jump: "/play/jump/jump.webp?v=1", blob: "/play/jump/blob.webp?v=1" };

const scriptOf = (s: string) => (/[֐-׿]/.test(s) ? "he" : /[؀-ۿ]/.test(s) ? "ar" : /[Ѐ-ӿ]/.test(s) ? "ru" : /[぀-ヿ一-鿿가-힯]/.test(s) ? "cjk" : "latin");
const lang0 = (s: string) => { const k = scriptOf(s); return k === "latin" || k === "cjk" ? "en" : k; };
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/** A definition short enough to read while running: the first sentence, at most about 110 letters. */
function shortMeaning(m: string): string {
  const s = m.replace(/\s+/g, " ").trim();
  if (s.length <= 110) return s;
  const cut = s.slice(0, 110);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "), cut.lastIndexOf("."));
  if (end > 40) return cut.slice(0, end + 1);
  return cut.slice(0, cut.lastIndexOf(" ")) + "…";
}

type Round = JumpRound & { word: string; full: string; lang: string };

/** `count` rounds: a definition and three words of the same script, one of them right. */
export function buildJumpRounds(pool: PlayWord[], count: number, kid: boolean): Round[] {
  const seen = new Set<string>();
  const ok = pool.filter((p) => {
    const w = p.word?.trim();
    if (!w || !p.meaning || w.length > 18 || w.split(/\s+/).length > 3) return false;
    const k = w.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const out: Round[] = [];
  for (const target of shuffle(ok)) {
    if (out.length >= count) break;
    const sc = scriptOf(target.word);
    const meaningText = kid && target.simple ? target.simple : target.meaning;
    // A definition that holds the word itself gives the answer away.
    if (meaningText.includes(target.word) || target.meaning.includes(target.word)) continue;
    const others = shuffle(ok.filter((p) => p !== target && scriptOf(p.word) === sc && p.meaning !== target.meaning && !meaningText.includes(p.word)));
    if (others.length < 2) continue;
    const options = shuffle([target.word, others[0].word, others[1].word]);
    out.push({ meaning: shortMeaning(meaningText), options, correct: options.indexOf(target.word), word: target.word, full: target.meaning, lang: target.language || lang0(target.word) });
  }
  return out;
}

const CSS = `
.gj-slots { display: flex; justify-content: center; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.gj-slot { min-width: 40px; height: 46px; padding: 0 6px; border-radius: 12px; background: #F3F4F6; border: 2px dashed #CBD5E1; display: grid; place-items: center; font-size: 27px; font-weight: 800; color: #111827; line-height: 1; }
.gj-slot.is-guide { color: #C7CDD6; }
.gj-slot.is-now { border: 2px solid #F59E0B; background: #FFF7D6; animation: gj-pulse 1s ease-in-out infinite; }
.gj-slot.is-right { background: #DCFCE7; border: 2px solid #22C55E; color: #15803D; }
.gj-slot.is-wrong { background: #FFEDD5; border: 2px solid #F97316; color: #C2410C; }
@keyframes gj-pulse { 50% { transform: scale(1.08); } }
@media (prefers-reduced-motion: reduce) { .gj-slot.is-now { animation: none; } }
@media (max-width: 560px) { .gj-slot { min-width: 34px; height: 40px; font-size: 23px; } }
.gj-root { position: fixed; inset: 0; z-index: 950; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; background: #BFE6FF; }
.gj-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.gj-top { position: absolute; top: 0; left: 0; right: 0; padding: 10px 12px 0; display: flex; flex-direction: column; align-items: center; gap: 8px; pointer-events: none; }
.gj-bar { width: min(760px, 100%); display: flex; align-items: center; gap: 8px; pointer-events: auto; }
.gj-pill { background: rgba(255,255,255,.92); border-radius: 999px; padding: 6px 14px; font-weight: 800; font-size: 15px; color: #1F2937; box-shadow: 0 2px 10px rgba(0,0,0,.12); display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.gj-title { margin-inline-end: auto; }
.gj-exit { width: 40px; height: 40px; border-radius: 50%; border: 0; background: rgba(255,255,255,.92); box-shadow: 0 2px 10px rgba(0,0,0,.12); font-size: 20px; cursor: pointer; color: #1F2937; display: grid; place-items: center; }
.gj-q { width: min(760px, 100%); background: rgba(255,255,255,.95); border-radius: 18px; padding: 10px 16px 12px; box-shadow: 0 6px 22px rgba(0,0,0,.14); text-align: center; pointer-events: auto; border: 3px solid transparent; transition: border-color .2s, transform .25s ease; }
.gj-q.is-right { border-color: #22C55E; } .gj-q.is-wrong { border-color: #F97316; }
.gj-ask { font-size: 14px; font-weight: 700; color: #0F766E; margin-bottom: 2px; }
.gj-meaning { font-size: clamp(17px, 2.6vw, 22px); font-weight: 700; color: #111827; line-height: 1.35; display: inline; }
.gj-fb { margin-top: 4px; font-size: 16px; font-weight: 800; }
.gj-fb.is-right { color: #15803D; } .gj-fb.is-wrong { color: #C2410C; }
.gj-start { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(15,23,42,.35); }
.gj-card { width: min(420px, 90vw); background: #fff; border-radius: 22px; padding: 22px 22px 20px; text-align: center; box-shadow: 0 18px 50px rgba(0,0,0,.25); }
.gj-card img { display: block; margin: 0 auto; width: 96px; height: auto; }
.gj-card h2 { margin: 6px 0 8px; font-size: 24px; color: #111827; }
.gj-card p { white-space: pre-line; margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6; }
.gj-go { font: inherit; font-weight: 800; font-size: 18px; padding: 12px 34px; border-radius: 999px; border: 0; background: #0F766E; color: #fff; cursor: pointer; box-shadow: 0 6px 0 #0B5550; }
.gj-go:active { transform: translateY(3px); box-shadow: 0 3px 0 #0B5550; }
.gj-by { font-size: 13px; color: #6B7280; margin-top: 10px; }
@media (max-width: 560px) { .gj-title, .gj-ok { display: none; } .gj-bar { justify-content: space-between; gap: 6px; } .gj-pill { padding: 5px 10px; font-size: 14px; } .gj-q { padding: 8px 12px 10px; } }
`;

export function GameJump({ pool, onExit, lang, t, band, kid, mode = "words" }: { pool: PlayWord[]; onExit: () => void; lang: string; t: PlayT; band: Band | null; kid: boolean; mode?: "words" | "letters" }) {
  const letters = mode === "letters";
  const c: Copy & { hear?: string } = letters ? jumpLettersCopy(lang) : jumpCopy(lang);
  const dir = dirForLang(lang);
  const { nq } = useNiqqud();
  const { pool: startPool, touch } = useFrozenPool(pool);
  const [run, setRun] = useState(0);
  const young = band === "pre1" || band === "g12";
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const wordRounds = useMemo(() => (letters ? [] : buildJumpRounds(startPool, SESSION_SIZE.jump, kid)), [startPool, kid, run, letters]);
  const spell = useMemo(
    () => (letters ? buildLetterSteps(buildLetterWords(startPool, SESSION_SIZE.jumpletters, kid, young, lang0)) : { words: [], steps: [] }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [startPool, kid, young, run, letters],
  );
  const rounds: JumpRound[] = letters ? spell.steps : wordRounds;
  const total = letters ? spell.words.length : rounds.length;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const world = useMemo(() => WORLDS[Math.floor(Math.random() * WORLDS.length)], [run]);
  const [started, setStarted] = useState(false);
  const [qi, setQi] = useState(-1);
  const [fb, setFb] = useState<null | { right: boolean; word: string }>(null);
  const [hearts, setHearts] = useState(3);
  const [coins, setCoins] = useState(0);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<GameResultData | null>(null);
  /** The letters door: right or wrong for each letter of the word on the road. */
  const [marks, setMarks] = useState<boolean[]>([]);
  const wordOk = useRef<boolean[]>([]);
  const missed = useRef<Array<{ word: string; meaning: string }>>([]);
  const scoreRef = useRef(0);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const top = useRef<HTMLDivElement | null>(null);
  const handle = useRef<JumpHandle | null>(null);
  const qRef = useRef<HTMLDivElement | null>(null);
  const qDrop = useRef(0);
  const nqRef = useRef(nq);
  nqRef.current = nq;

  // The engine runs while the game is on; a new run builds a new road.
  useEffect(() => {
    if (!started || !canvas.current || rounds.length === 0) return;
    let alive = true;
    const font = getComputedStyle(document.body).fontFamily || "sans-serif";
    const h = startJump(canvas.current, {
      rounds,
      world,
      sprites: SPRITES,
      font,
      speed: young ? 190 : 225,
      // A letter block shows the bare letter; niqqud is for whole words.
      show: letters ? (s) => s : (s) => nqRef.current(s),
      topInset: () => (top.current ? top.current.getBoundingClientRect().bottom + 12 : 160),
      block: letters ? { min: 96, font: 38, gap: 64 } : undefined,
      ev: {
        onQuestion: (i) => {
          if (!letters) { setQi(i); setFb(null); return; }
          const st = spell.steps[i];
          if (st.li > 0) { setQi(i); return; }
          // A new word: the one just spelled stays on the banner a moment.
          const next = () => { if (alive) { setQi(i); setMarks([]); setFb(null); } };
          if (i === 0) next(); else window.setTimeout(next, 1200);
        },
        onAnswer: (i, right, picked) => {
          void picked;
          if (letters) {
            const st = spell.steps[i];
            const w = spell.words[st.wi];
            setMarks((m) => { const n = [...m]; n[st.li] = right; return n; });
            if (!right) wordOk.current[st.wi] = false;
            if (st.li === w.letters.length - 1) {
              const ok = wordOk.current[st.wi] !== false;
              reportAnswer(w.word, ok);
              if (ok) { scoreRef.current += 1; setScore(scoreRef.current); }
              else missed.current.push({ word: w.word, meaning: w.full });
              setFb({ right: ok, word: w.word });
            }
            return;
          }
          const r = wordRounds[i];
          reportAnswer(r.word, right);
          if (right) { scoreRef.current += 1; setScore(scoreRef.current); }
          else missed.current.push({ word: r.word, meaning: r.full });
          setFb({ right, word: r.word });
        },
        onHearts: setHearts,
        onCoins: setCoins,
        onFinish: () => {
          window.setTimeout(() => {
            setResult({ title: c.title, score: scoreRef.current, total, missed: [...missed.current] });
          }, 1700);
        },
        sound: (k) => {
          if (k === "jump") sfx.jump();
          else if (k === "coin") sfx.star();
          else if (k === "right") sfx.correct();
          else if (k === "wrong") sfx.wrong();
          else if (k === "hurt") sfx.whoosh();
          else if (k === "stomp") sfx.tap();
          else if (k === "gate") sfx.win();
        },
      },
    });
    handle.current = h;
    return () => { alive = false; h.stop(); handle.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, run, rounds, world]);

  // The question sits just above the highest jump, near the blocks it asks
  // about (Gadi 2026-12-27: on a tall phone it stayed at the top of the
  // screen, far from the answers, and the eyes went up and down all the
  // time). Its bottom is anchored there: a longer definition or the
  // feedback line grows it upwards. On a short screen it stays under the bar.
  const placeQ = () => {
    const q = qRef.current, h = handle.current, cv = canvas.current, box = top.current;
    if (!q || !h || !cv || !box) return;
    // Layout offsets ignore the transform (and its transition), so this is where the card would be.
    const natural = box.getBoundingClientRect().top + q.offsetTop + q.offsetHeight;
    const road = cv.getBoundingClientRect().top + h.road();
    const d = Math.max(0, Math.round(road - SKY_CLEAR * h.scale() - natural));
    if (d === qDrop.current) return;
    qDrop.current = d;
    q.style.transform = d ? `translateY(${d}px)` : "";
  };
  useLayoutEffect(placeQ);
  useEffect(() => {
    if (!started) return;
    let raf = 0;
    // After the engine has fitted the new size (its own ResizeObserver).
    const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => requestAnimationFrame(placeQ)); };
    later();
    window.addEventListener("resize", later);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", later); };
  }, [started, run]);

  // Space / Up / W jump; a held key jumps higher.
  useEffect(() => {
    if (!started || result) return;
    const isJump = (e: KeyboardEvent) => e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW";
    const down = (e: KeyboardEvent) => { if (!isJump(e)) return; e.preventDefault(); if (!e.repeat) handle.current?.press(); };
    const up = (e: KeyboardEvent) => { if (!isJump(e)) return; e.preventDefault(); handle.current?.release(); };
    const vis = () => handle.current?.pause(document.hidden);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    document.addEventListener("visibilitychange", vis);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); document.removeEventListener("visibilitychange", vis); };
  }, [started, result]);

  const replay = () => {
    missed.current = []; scoreRef.current = 0; wordOk.current = [];
    setScore(0); setHearts(3); setCoins(0); setQi(-1); setFb(null); setResult(null); setMarks([]);
    setRun((n) => n + 1);
  };

  if (result) return <GameResult data={result} onExit={onExit} onReplay={replay} lang={lang} t={t} />;
  if (rounds.length === 0) return <GameResult data={{ title: c.title, score: 0, total: 0, missed: [] }} onExit={onExit} onReplay={replay} lang={lang} t={t} />;

  const r = letters ? null : wordRounds[Math.max(0, qi)];
  const cw = letters ? spell.words[spell.steps[Math.max(0, qi)]?.wi ?? 0] : null;
  const shownIndex = letters ? (spell.steps[Math.max(0, qi)]?.wi ?? 0) : Math.max(0, qi);
  const by = inventedBy(letters ? "jumpletters" : "jump", lang);
  const onDown = (e: React.PointerEvent) => {
    touch();
    // The question card sits over the sky above the road, so a tap on it jumps; its buttons do not.
    if ((e.target as HTMLElement).closest("[data-nojump], button, a")) return;
    if (!started) return;
    handle.current?.press();
  };
  const onUp = () => handle.current?.release();
  return (
    <div className="gj-root" dir={dir} style={{ backgroundImage: `url(${world.far})`, backgroundSize: "cover", backgroundPosition: "center bottom" }} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={onUp} onContextMenu={(e) => e.preventDefault()}>
      <style>{CSS}</style>
      <canvas ref={canvas} className="gj-canvas" />
      <div className="gj-top" ref={top}>
        <div className="gj-bar" data-nojump>
          <button type="button" className="gj-exit" onClick={onExit} aria-label={t.exit}>✕</button>
          <span className="gj-pill gj-title">{c.title}</span>
          <span className="gj-pill" aria-label={c.hearts}>{"❤️".repeat(Math.max(0, hearts))}{"🤍".repeat(Math.max(0, 3 - hearts))}</span>
          <span className="gj-pill" aria-label={c.stars}>⭐ {coins}</span>
          <span className="gj-pill"><bdi>{shownIndex + 1}/{total}</bdi><span className="gj-ok"> · ✓ {score}</span></span>
          <NiqqudToggle />
        </div>
        {started && cw && (
          <div ref={qRef} className={`gj-q${fb ? (fb.right ? " is-right" : " is-wrong") : ""}`}>
            <div className="gj-ask">{c.ask}</div>
            <div className="gj-meaning" dir="auto">{nq(shortMeaning(cw.meaning))}</div>{" "}
            <TTSButton text={cw.word} audioLang={cw.lang} useOpenAI ariaLabel={c.hear ?? cw.word} className="wb-word-act-icon wb-play-speak" />
            <div className="gj-slots" dir={cw.rtl ? "rtl" : "ltr"}>
              {cw.letters.map((g, k) => {
                const m = marks[k];
                const now = m === undefined && k === marks.length && !fb;
                // The youngest players see the letters to match; the others spell from the sound and the definition.
                return (
                  <span key={k} className={`gj-slot${m === true ? " is-right" : m === false ? " is-wrong" : now ? " is-now" : ""}${m === undefined && young ? " is-guide" : ""}`}>
                    {m !== undefined || young ? g : ""}
                  </span>
                );
              })}
            </div>
            {fb && <div className={`gj-fb ${fb.right ? "is-right" : "is-wrong"}`}>{fb.right ? c.right(nq(fb.word)) : c.wrong(nq(fb.word))}</div>}
          </div>
        )}
        {started && r && (
          <div ref={qRef} className={`gj-q${fb ? (fb.right ? " is-right" : " is-wrong") : ""}`}>
            <div className="gj-ask">{c.ask}</div>
            <div className="gj-meaning" dir="auto">{nq(r.meaning)}</div>{" "}
            <TTSButton text={r.meaning} audioLang={r.lang} useOpenAI ariaLabel={r.meaning} className="wb-word-act-icon wb-play-speak" />
            {fb && <div className={`gj-fb ${fb.right ? "is-right" : "is-wrong"}`}>{fb.right ? c.right(nq(fb.word)) : c.wrong(nq(fb.word))}</div>}
          </div>
        )}
      </div>
      {!started && (
        <div className="gj-start" data-nojump>
          <div className="gj-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={SPRITES.jump} alt="" />
            <h2>{c.title}</h2>
            <p>{c.startHow}</p>
            <button type="button" className="gj-go" onClick={() => { sfx.tap(); setStarted(true); }}>{c.startBtn}</button>
            {by && <div className="gj-by">{by}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
