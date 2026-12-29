"use client";

/**
 * The snatch game (משחק החטיפות, game id "snatch", 2026-12-16, wave 7, the
 * course's game on key words and on question words). The logic and the
 * question words are lib/play-content/snatch.ts.
 *
 * Four cards. A line says, and the voice reads, what one of them means; the
 * first tap on the right card snatches it. Gadit plays the other side: a bar
 * fills while the child thinks, and when it is full Gadit takes the card.
 * Three boards of four. A board snatched whole with no wrong tap ends with
 * the course's next step: switch, the child explains and the parent snatches.
 *
 * Two modes: question words (מדוע, איך, היכן...), and the child's own words
 * with their meanings (when the notebook has at least four).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { sfx } from "@/lib/game-sfx";
import { useNiqqud } from "@/lib/niqqud-display";
import type { PlayWord } from "@/lib/play-engine";
import { SNATCH_BOARDS, SNATCH_SIZE, SNATCH_WAIT, afterGap, questionBoards, snatchSayUrl, wordBoards, type SnatchBoard } from "@/lib/play-content/snatch";
import { useSpeech } from "./GameSyllables";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";

type Mode = "questions" | "words";
type Copy = {
  title: string; desc: string; how: string; dir: "rtl" | "ltr";
  modes: Record<Mode, [string, string]>;
  needWords: string; me: string; gadit: string; hear: string;
  got: string; took: (w: string) => string;
  boardDone: (n: number) => string; perfect: string; nextBoard: string;
  head: (n: number, total: number) => string; note: string;
};
const COPY: Record<string, Copy> = {
  he: {
    title: "משחק החטיפות",
    desc: "ארבעה כרטיסים ומשפט שמסביר אחד מהם: מי שחוטף ראשון את הכרטיס הנכון לוקח אותו",
    how: "קוראים או שומעים מה המילה עושה, וחוטפים את הכרטיס הנכון לפני ש-Gadit חוטף",
    dir: "rtl",
    modes: { questions: ["מילות שאלה", "מדוע, איך, היכן..."], words: ["המילים שלי", "מהמחברת"] },
    needWords: "צריך לפחות ארבע מילים במחברת",
    me: "אתם",
    gadit: "Gadit",
    hear: "להשמיע",
    got: "חטפתם!",
    took: (w) => `Gadit חטף: ${w}`,
    boardDone: (n) => `חטפתם ${n} מתוך ${SNATCH_SIZE}`,
    perfect: "כל הכבוד! עכשיו מתחלפים: אתם מסבירים מילה, וההורה חוטף",
    nextBoard: "לסיבוב הבא",
    head: (n, total) => `חטפתם ${n} מתוך ${total}`,
    note: "את המילים ש-Gadit חטף כדאי לשחק שוב מחר",
  },
  en: {
    title: "Snatch the card",
    desc: "Four cards and a line that explains one of them: whoever snatches the right card first keeps it",
    how: "Read or hear what the word does, and snatch the right card before Gadit does",
    dir: "ltr",
    modes: { questions: ["Question words", "Why, how, where..."], words: ["My words", "From the notebook"] },
    needWords: "You need at least four words in the notebook",
    me: "You",
    gadit: "Gadit",
    hear: "Play",
    got: "Snatched!",
    took: (w) => `Gadit snatched: ${w}`,
    boardDone: (n) => `You snatched ${n} of ${SNATCH_SIZE}`,
    perfect: "Well done! Now switch: you explain a word, and the parent snatches",
    nextBoard: "Next round",
    head: (n, total) => `You snatched ${n} of ${total}`,
    note: "Play the words Gadit snatched again tomorrow",
  },
};
export const snatchCopy = (lang: string): Copy => COPY[lang] ?? COPY.en;

type Owner = "me" | "gadit" | null;
type Phase = "start" | "clue" | "grabbed" | "between" | "end";

export function GameSnatch({ pool, onExit, lang, t }: { pool: PlayWord[]; onExit: () => void; lang: string; t: PlayT }) {
  const c = snatchCopy(lang);
  const { nq } = useNiqqud();
  const { speak, stop: stopSpeech } = useSpeech();
  // The child's words are read once, when the game opens (the page refreshes its pool in the background).
  const [mine] = useState(() => pool.map((p) => ({ word: p.word, meaning: p.simple || p.meaning })));
  const canWords = useMemo(() => wordBoards(mine).length > 0, [mine]);
  const [mode, setMode] = useState<Mode | null>(null);
  const [boards, setBoards] = useState<SnatchBoard[]>([]);
  const [b, setB] = useState(0);
  const [k, setK] = useState(0);
  const [owners, setOwners] = useState<Owner[]>([]);
  const [phase, setPhase] = useState<Phase>("start");
  const [left, setLeft] = useState(1); // 1 = the bar is empty, 0 = Gadit grabs
  const [running, setRunning] = useState(false);
  const [wobble, setWobble] = useState<{ i: number; n: number } | null>(null);
  const [boardMiss, setBoardMiss] = useState(0);
  const [score, setScore] = useState(0);
  const [lastGrab, setLastGrab] = useState<{ i: number; by: Owner } | null>(null);
  const [lost, setLost] = useState<Array<{ word: string; meaning: string }>>([]);
  const gen = useRef(0);

  const board = boards[b];
  const target = board ? board.order[k] : -1;
  const clue = board && target >= 0 ? board.cards[target].clue : "";
  const wait = (mode === "words" ? SNATCH_WAIT.words : SNATCH_WAIT.questions) * 1000;

  // A line with the word left out plays its recording after a short pop that
  // stands for the gap: the voice asked on the fly read the answer into the gap
  // (Irit 2026-12-29, "יש את התשובה באמירה").
  const sayClue = (card: { clue: string; say?: string }, mine: number): Promise<boolean> => {
    if (!card.say) return speak(card.clue.replace(/_+/g, "…"));
    const say = card.say;
    sfx.tap();
    return new Promise<boolean>((done) => {
      window.setTimeout(() => { if (gen.current !== mine) done(false); else void speak(afterGap(card.clue), snatchSayUrl(say)).then(done); }, 380);
    });
  };
  // Each clue: read aloud, then Gadit's bar starts.
  const showClue = (bs: SnatchBoard[], bi: number, ki: number) => {
    const mine2 = ++gen.current;
    setPhase("clue"); setLeft(1); setRunning(false); setLastGrab(null);
    const bd = bs[bi];
    void sayClue(bd.cards[bd.order[ki]], mine2).finally(() => { if (gen.current === mine2) setRunning(true); });
  };

  function grab(i: number, by: Owner) {
    gen.current++;
    stopSpeech();
    setRunning(false);
    setOwners((os) => os.map((o, n) => (n === i ? by : o)));
    setLastGrab({ i, by });
    setPhase("grabbed");
    if (by === "me") { sfx.correct(); setScore((s) => s + 1); }
    else { sfx.wrong(); setLost((l) => [...l, { word: board.cards[i].w, meaning: board.cards[i].clue }]); }
    const mine2 = gen.current;
    window.setTimeout(() => {
      if (gen.current !== mine2) return;
      if (k + 1 < SNATCH_SIZE) { setK(k + 1); showClue(boards, b, k + 1); }
      else if (b + 1 < boards.length) setPhase("between");
      else setPhase("end");
    }, by === "me" ? 900 : 1500);
  }

  useEffect(() => {
    if (phase !== "clue" || !running) return;
    const mine2 = gen.current;
    const t0 = performance.now();
    const id = window.setInterval(() => {
      if (gen.current !== mine2) { window.clearInterval(id); return; }
      const f = 1 - (performance.now() - t0) / wait;
      if (f <= 0) { window.clearInterval(id); grab(target, "gadit"); return; }
      setLeft(f);
    }, 80);
    return () => window.clearInterval(id);
  }, [phase, running]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = (m: Mode) => {
    sfx.tap();
    const bs = m === "questions" ? questionBoards() : wordBoards(mine);
    if (!bs.length) return;
    setMode(m); setBoards(bs); setB(0); setK(0); setScore(0); setLost([]); setBoardMiss(0);
    setOwners(Array.from({ length: SNATCH_SIZE }, () => null));
    showClue(bs, 0, 0);
  };

  const tap = (i: number) => {
    if (phase !== "clue" || owners[i]) return;
    if (i === target) { grab(i, "me"); return; }
    sfx.wrong();
    setBoardMiss((n) => n + 1);
    setWobble((w) => ({ i, n: (w?.n ?? 0) + 1 }));
  };

  const nextBoard = () => {
    const nb = b + 1;
    setB(nb); setK(0); setBoardMiss(0);
    setOwners(Array.from({ length: SNATCH_SIZE }, () => null));
    showClue(boards, nb, 0);
  };

  const backToStart = () => { gen.current++; stopSpeech(); setPhase("start"); setMode(null); };

  if (phase === "end" && mode) {
    const total = boards.length * SNATCH_SIZE;
    return (
      <GameResult
        data={{ title: `${c.title}: ${c.modes[mode][0]}`, score, total, headline: c.head(score, total), note: lost.length ? c.note : undefined, missed: lost }}
        onExit={onExit}
        onReplay={backToStart}
        lang={lang}
        t={t}
      />
    );
  }

  if (!mode || phase === "start" || !board) {
    return (
      <div className="wb-play-stage">
        <style>{SN_CSS}</style>
        <PlayHeader title={c.title} onExit={onExit} t={t} />
        <div className="wb-play-question" dir={c.dir}>
          <p className="sn-how">{c.how}</p>
          <div className="sn-modes">
            {(["questions", "words"] as Mode[]).map((m) => {
              const off = m === "words" && !canWords;
              return (
                <button key={m} type="button" className={`sn-mode sn-m-${m}`} onClick={() => start(m)} disabled={off}>
                  <span className="sn-mini" aria-hidden="true">{[0, 1, 2, 3].map((n) => <i key={n} />)}</span>
                  <b>{c.modes[m][0]}</b>
                  <small>{off ? c.needWords : c.modes[m][1]}</small>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const myCount = owners.filter((o) => o === "me").length;
  const gaditCount = owners.filter((o) => o === "gadit").length;

  if (phase === "between") {
    return (
      <div className="wb-play-stage">
        <style>{SN_CSS}</style>
        <PlayHeader title={c.title} progress={`${b + 1}/${SNATCH_BOARDS}`} score={score} onExit={backToStart} t={t} />
        <div className="wb-play-question sn-between" dir={c.dir}>
          <b className="sn-done">{c.boardDone(myCount)}</b>
          {myCount === SNATCH_SIZE && boardMiss === 0 && <p className="sn-tip">{c.perfect}</p>}
          <button type="button" className="wb-play-next" onClick={nextBoard}>{c.nextBoard}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="wb-play-stage">
      <style>{SN_CSS}</style>
      <PlayHeader title={c.title} progress={`${b + 1}/${SNATCH_BOARDS}`} score={score} onExit={backToStart} t={t} />
      <div className="wb-play-question sn-panel" dir={c.dir}>
        <div className="sn-piles">
          <span className="sn-pile sn-pile-me"><b>{myCount}</b> {c.me}</span>
          <span className="sn-pile sn-pile-gadit"><b>{gaditCount}</b> {c.gadit}</span>
        </div>
        <div className="sn-clue" lang={mode === "questions" ? "he" : undefined}>
          <p>{nq(clue)}</p>
          <button type="button" className="sn-hear" onClick={() => { if (board && target >= 0) void sayClue(board.cards[target], gen.current); }} aria-label={c.hear}>🔊</button>
        </div>
        <div className="sn-bar" aria-hidden="true"><span style={{ transform: `scaleX(${phase === "clue" ? 1 - left : 1})` }} /></div>
        <p className="sn-status" role="status">
          {phase === "grabbed" && lastGrab ? (lastGrab.by === "me" ? c.got : c.took(board.cards[lastGrab.i].w)) : " "}
        </p>
      </div>
      <div className="sn-grid" dir={c.dir}>
        {board.cards.map((card, i) => {
          const o = owners[i];
          const shaking = wobble?.i === i;
          return (
            <button
              key={shaking ? `${i}:${wobble.n}` : i}
              type="button"
              className={`sn-card sn-c${i}${o ? ` is-${o}` : ""}${shaking ? " is-wobble" : ""}${phase === "grabbed" && lastGrab?.i === i ? " is-just" : ""}`}
              onClick={() => tap(i)}
              disabled={!!o}
            >
              <span lang={mode === "questions" ? "he" : undefined}>{nq(card.w)}</span>
              {o && <small>{o === "me" ? c.me : c.gadit}</small>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const SN_CSS = `
.sn-how { margin: 0; font-size: 18px; font-weight: 700; line-height: 1.45; color: var(--wb-ink, #0f172a); }
.sn-modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 16px; }
.sn-mode { font: inherit; display: grid; justify-items: center; gap: 8px; padding: 16px 10px 14px; border-radius: 22px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; box-shadow: 0 4px 0 #0000001a; }
.sn-mode:disabled { opacity: 0.55; cursor: default; }
.sn-mode b { font-size: 21px; font-weight: 800; }
.sn-mode small { font-size: 14px; font-weight: 700; color: #0a7472; text-align: center; }
.sn-mini { display: grid; grid-template-columns: repeat(2, 30px); gap: 5px; }
.sn-mini i { width: 30px; height: 22px; border-radius: 6px; background: #0a7472; }
.sn-mini i:nth-child(2) { background: #f08c00; } .sn-mini i:nth-child(3) { background: #7048e8; } .sn-mini i:nth-child(4) { background: #e64980; }
.sn-panel { padding-block: 12px; }
.sn-piles { display: flex; justify-content: space-between; gap: 10px; font-size: 15px; font-weight: 700; color: var(--wb-ink-soft, #475569); }
.sn-pile b { font-size: 20px; color: #0a7472; }
.sn-pile-gadit b { color: #b86a00; }
.sn-clue { display: flex; align-items: center; justify-content: center; gap: 10px; margin-top: 10px; min-height: 64px; }
.sn-clue p { margin: 0; font-size: 21px; font-weight: 800; line-height: 1.45; color: var(--wb-ink, #0f172a); text-align: center; }
.sn-hear { font: inherit; flex: none; width: 44px; height: 44px; border-radius: 50%; border: 2px solid var(--wb-border, #d1d5db); background: var(--surface, #fff); font-size: 20px; cursor: pointer; }
.sn-bar { height: 10px; border-radius: 999px; background: #eef1f4; overflow: hidden; margin-top: 12px; }
.sn-bar span { display: block; height: 100%; background: linear-gradient(90deg, #f08c00, #e8590c); transform-origin: right center; transition: transform 80ms linear; }
[dir="ltr"] .sn-bar span { transform-origin: left center; }
.sn-status { margin: 8px 0 0; min-height: 26px; text-align: center; font-size: 17px; font-weight: 800; color: #0a7472; }
.sn-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; max-width: 420px; margin: 12px auto 0; }
.sn-c0 { --c: #0a7472; --d: #075452; } .sn-c1 { --c: #f08c00; --d: #b86a00; } .sn-c2 { --c: #7048e8; --d: #5332b8; } .sn-c3 { --c: #e64980; --d: #b02d5e; }
.sn-card { font: inherit; position: relative; min-height: 104px; display: grid; place-items: center; gap: 2px; padding: 10px; border-radius: 22px; border: 4px solid var(--c); background: color-mix(in srgb, var(--c) 12%, #fff); color: var(--d); box-shadow: 0 6px 0 var(--d); cursor: pointer; touch-action: manipulation; transition: transform 160ms ease, opacity 200ms ease; }
.sn-card span { font-size: clamp(26px, 8vw, 34px); font-weight: 800; line-height: 1.2; }
.sn-card small { font-size: 13px; font-weight: 800; }
.sn-card:active { transform: translateY(3px); }
.sn-card.is-me { background: #d1fae5; border-color: #10b981; color: #065f46; box-shadow: 0 6px 0 #047857; opacity: 0.8; }
.sn-card.is-gadit { background: #ffedd5; border-color: #fb923c; color: #9a3412; box-shadow: 0 6px 0 #c2410c; opacity: 0.8; }
.sn-card.is-just { transform: scale(1.05); opacity: 1; }
.sn-card:disabled { cursor: default; }
.sn-card.is-wobble { animation: sn-wobble 360ms ease; }
@keyframes sn-wobble { 20% { transform: translateX(-6px) rotate(-2deg); } 50% { transform: translateX(5px) rotate(2deg); } 80% { transform: translateX(-3px); } }
.sn-between { display: grid; justify-items: center; gap: 14px; text-align: center; }
.sn-done { font-size: 24px; color: #0a7472; }
.sn-tip { margin: 0; padding: 12px 16px; border-radius: 16px; background: #fff7e6; color: #7c4a03; font-size: 18px; font-weight: 700; line-height: 1.5; }
@media (prefers-reduced-motion: reduce) { .sn-card, .sn-card:active, .sn-card.is-just { transition: none; transform: none; } .sn-card.is-wobble { animation: none; } .sn-bar span { transition: none; } }
`;
