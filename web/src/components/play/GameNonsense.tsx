"use client";

/**
 * Made-up words (מילים מומצאות, game id "nonsense", 2026-12-16, wave 7, the
 * course's exercise 6: hear words that mean nothing and say them back
 * exactly). The logic and the bank are lib/play-content/nonsense.ts.
 *
 * A level on the start screen (קל, בינוני, קשה), then eight rounds. Each
 * round: a tap on "להקשיב" plays the word, or a row of two or three; the
 * child says it aloud; then picks what was heard out of four written rows
 * (with niqqud). One more listen is allowed while choosing.
 */
import { useState } from "react";
import { sfx } from "@/lib/game-sfx";
import {
  NONSENSE_LEVELS, NONSENSE_ROUNDS, nextRun, nonsenseClip, nonsenseRound,
  type NonsenseLevel, type NonsenseRound,
} from "@/lib/play-content/nonsense";
import { useClipPlayer } from "./clip-player";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";

type Copy = {
  title: string; desc: string; how: string; dir: "rtl" | "ltr";
  levels: Record<NonsenseLevel, string>;
  sample: Record<NonsenseLevel, string>;
  words: (n: number) => string;
  listen: string; listening: string; say: string; said: string; pick: string; again: string;
  right: string; wrong: string; next: string; noSound: string; soundHint: string;
  head: (r: number, n: number) => string;
  reached: (n: number) => string;
};
const COPY: Record<string, Copy> = {
  he: {
    title: "מילים מומצאות",
    desc: "שומעים מילים שאין להן פירוש, אומרים אותן בקול ומוצאים בדיוק מה ששמעתם",
    how: "מקשיבים, אומרים בקול, ובוחרים מה שמעתם בדיוק",
    dir: "rtl",
    levels: { easy: "קל", medium: "בינוני", hard: "קשה" },
    sample: { easy: "לַשׁ", medium: "לֶרֶת", hard: "פַּחְלַץ" },
    words: (n) => (n === 1 ? "מילה אחת" : n === 2 ? "שתי מילים ברצף" : "שלוש מילים ברצף"),
    listen: "להקשיב",
    listening: "מקשיבים",
    say: "עכשיו אמרו את זה בקול",
    said: "אמרתי",
    pick: "מה שמעתם?",
    again: "עוד פעם",
    right: "בדיוק!",
    wrong: "זה מה ששמעתם:",
    next: "הלאה",
    noSound: "לא הצלחנו להשמיע. לחצו שוב על להקשיב",
    soundHint: "צריך קול: הגבירו את הרמקול",
    head: (r, n) => `${r} מתוך ${n} בדיוק`,
    reached: (n) => (n >= 3 ? "הגעתם עד שלוש מילים ברצף" : n === 2 ? "הגעתם עד שתי מילים ברצף" : "מילה אחת בכל פעם, וממשיכים להתאמן"),
  },
  en: {
    title: "Made-up words",
    desc: "Hear words that mean nothing, say them aloud and find exactly what you heard",
    how: "Listen, say it aloud, then pick exactly what you heard",
    dir: "ltr",
    levels: { easy: "Easy", medium: "Medium", hard: "Hard" },
    sample: { easy: "לַשׁ", medium: "לֶרֶת", hard: "פַּחְלַץ" },
    words: (n) => (n === 1 ? "One word" : `${n} words in a row`),
    listen: "Listen",
    listening: "Listening",
    say: "Now say it aloud",
    said: "I said it",
    pick: "What did you hear?",
    again: "Once more",
    right: "Exactly!",
    wrong: "This is what you heard:",
    next: "Next",
    noSound: "The sound did not play. Tap Listen again",
    soundHint: "Sound is needed: turn the volume up",
    head: (r, n) => `${r} of ${n} exactly right`,
    reached: (n) => (n >= 3 ? "You got up to three words in a row" : n === 2 ? "You got up to two words in a row" : "One word at a time, and keep practising"),
  },
};
export const nonsenseCopy = (lang: string): Copy => COPY[lang] ?? COPY.en;

type Phase = "start" | "ready" | "listen" | "say" | "pick" | "shown" | "end";

export function GameNonsense({ onExit, lang, t }: { onExit: () => void; lang: string; t: PlayT }) {
  const c = nonsenseCopy(lang);
  const clips = useClipPlayer();
  const [level, setLevel] = useState<NonsenseLevel | null>(null);
  const [phase, setPhase] = useState<Phase>("start");
  const [round, setRound] = useState<NonsenseRound | null>(null);
  const [idx, setIdx] = useState(0);
  const [run, setRun] = useState({ count: 1, streak: 0 });
  const [best, setBest] = useState(1);
  const [score, setScore] = useState(0);
  const [used, setUsed] = useState<Set<string>>(() => new Set());
  const [heardAt, setHeardAt] = useState(-1);
  const [replayed, setReplayed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [missed, setMissed] = useState<string[]>([]);

  const begin = (lv: NonsenseLevel, count: number, avoid: Set<string>) => {
    const r = nonsenseRound(lv, count, avoid);
    setRound(r);
    setUsed(new Set([...avoid, ...r.ids]));
    setPicked(null); setReplayed(false); setFailed(false); setHeardAt(-1);
    clips.preload(r.ids.map(nonsenseClip));
    setPhase("ready");
  };

  const start = (lv: NonsenseLevel) => {
    sfx.tap();
    setLevel(lv); setIdx(0); setScore(0); setMissed([]); setBest(1);
    setRun({ count: 1, streak: 0 });
    begin(lv, 1, new Set());
  };

  const play = async (after: Phase) => {
    if (!round) return;
    setPhase("listen"); setFailed(false);
    const ok = await clips.playList(round.ids.map(nonsenseClip), 500, (i) => setHeardAt(i));
    setHeardAt(-1);
    if (!ok) { setFailed(true); setPhase(after === "say" ? "ready" : "pick"); return; }
    setPhase(after);
  };

  const choose = (i: number) => {
    if (phase !== "pick" || !round) return;
    const right = i === round.correct;
    setPicked(i);
    setTimeout(() => (right ? sfx.correct() : sfx.wrong()), 120);
    if (right) setScore((s) => s + 1);
    else setMissed((m) => [...m, round.words.join(" ")]);
    if (right) setBest((b) => Math.max(b, round.words.length));
    setPhase("shown");
  };

  const next = () => {
    if (!round || picked === null || !level) return;
    const r = nextRun(run.count, run.streak, picked === round.correct);
    setRun(r);
    if (idx + 1 >= NONSENSE_ROUNDS) { setPhase("end"); return; }
    setIdx((n) => n + 1);
    begin(level, r.count, used);
  };

  const backToStart = () => { clips.stop(); setPhase("start"); setLevel(null); };

  if (phase === "end" && level) {
    return (
      <GameResult
        data={{
          title: `${c.title}: ${c.levels[level]}`, score, total: NONSENSE_ROUNDS,
          headline: c.head(score, NONSENSE_ROUNDS), note: c.reached(best),
          missed: missed.map((w) => ({ word: w, meaning: "" })),
        }}
        onExit={onExit}
        onReplay={backToStart}
        lang={lang}
        t={t}
      />
    );
  }

  if (!level || phase === "start" || !round) {
    return (
      <div className="wb-play-stage">
        <style>{NW_CSS}</style>
        <PlayHeader title={c.title} onExit={onExit} t={t} />
        <div className="wb-play-question" dir={c.dir}>
          <p className="nw-how">{c.how}</p>
          <div className="nw-levels">
            {NONSENSE_LEVELS.map((lv) => (
              <button key={lv} type="button" className={`nw-level nw-l-${lv}`} onClick={() => start(lv)}>
                <span className="nw-sample" lang="he" dir="rtl">{c.sample[lv]}</span>
                <b>{c.levels[lv]}</b>
              </button>
            ))}
          </div>
          <p className="nw-hint">🔊 {c.soundHint}</p>
        </div>
      </div>
    );
  }

  const row = (ws: string[]) => (
    <span className="nw-row" lang="he" dir="rtl">
      {ws.map((w, k) => <span key={k}>{w}</span>)}
    </span>
  );

  return (
    <div className="wb-play-stage">
      <style>{NW_CSS}</style>
      <PlayHeader title={c.title} progress={`${idx + 1}/${NONSENSE_ROUNDS}`} score={score} onExit={backToStart} t={t} />
      <div className="wb-play-question nw-panel" dir={c.dir}>
        <div className="nw-count">{c.words(round.words.length)}</div>
        {(phase === "ready" || phase === "listen") && (
          <div className="nw-listen">
            <button type="button" className={`nw-ear${phase === "listen" ? " is-on" : ""}`} onClick={() => void play("say")} disabled={phase === "listen"}>
              <span aria-hidden="true">🎧</span><b>{phase === "listen" ? c.listening : c.listen}</b>
            </button>
            <div className="nw-dots" aria-hidden="true">
              {round.ids.map((_, i) => <span key={i} className={phase === "listen" && i <= heardAt ? "is-on" : undefined} />)}
            </div>
            {failed && <p className="nw-warn" role="status">{c.noSound}</p>}
          </div>
        )}
        {phase === "say" && (
          <div className="nw-say">
            <p><span aria-hidden="true">🗣️</span> {c.say}</p>
            <button type="button" className="wb-play-next" onClick={() => setPhase("pick")}>{c.said}</button>
          </div>
        )}
        {(phase === "pick" || phase === "shown") && (
          <>
            <p className="nw-pick">{phase === "shown" ? (picked === round.correct ? c.right : c.wrong) : c.pick}</p>
            <div className="nw-opts">
              {round.options.map((o, i) => {
                const cls = phase === "shown" ? (i === round.correct ? " is-right" : i === picked ? " is-wrong" : " is-dim") : "";
                return (
                  <button key={i} type="button" className={`nw-opt${cls}`} onClick={() => choose(i)} disabled={phase !== "pick"}>
                    {row(o)}
                  </button>
                );
              })}
            </div>
            {phase === "pick" && !replayed && (
              <button type="button" className="nw-again" onClick={() => { setReplayed(true); void play("pick"); }}>🎧 {c.again}</button>
            )}
            {phase === "shown" && (
              <div className="nw-after">
                {picked !== round.correct && (
                  <button type="button" className="nw-again" onClick={() => void clips.playList(round.ids.map(nonsenseClip), 500)}>🎧 {c.again}</button>
                )}
                <button type="button" className="wb-play-next" onClick={next}>{c.next}</button>
              </div>
            )}
            {failed && <p className="nw-warn" role="status">{c.noSound}</p>}
          </>
        )}
      </div>
    </div>
  );
}

const NW_CSS = `
.nw-how { margin: 0; font-size: 18px; font-weight: 700; line-height: 1.45; color: var(--wb-ink, #0f172a); }
.nw-hint { margin: 14px 0 0; font-size: 14px; color: var(--wb-ink-soft, #6b7280); }
.nw-levels { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-top: 16px; }
.nw-level { font: inherit; display: grid; justify-items: center; gap: 8px; padding: 16px 6px 14px; border-radius: 22px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; box-shadow: 0 4px 0 #0000001a; }
.nw-level:active { transform: translateY(2px); }
.nw-level b { font-size: 20px; font-weight: 800; }
.nw-sample { font-size: 26px; font-weight: 800; padding: 4px 12px; border-radius: 12px; }
.nw-l-easy .nw-sample { background: #e6f4f1; color: #075452; }
.nw-l-medium .nw-sample { background: #fff1db; color: #8a4b00; }
.nw-l-hard .nw-sample { background: #efe7fb; color: #5332b8; }
.nw-panel { padding-block: 16px; }
.nw-count { text-align: center; font-size: 16px; font-weight: 700; color: var(--wb-ink-soft, #475569); }
.nw-listen { display: grid; justify-items: center; gap: 14px; margin-top: 14px; }
.nw-ear { font: inherit; display: inline-flex; align-items: center; gap: 10px; min-height: 64px; padding: 0 28px; border-radius: 999px; border: 0; background: #7048e8; color: #fff; font-size: 22px; font-weight: 800; cursor: pointer; box-shadow: 0 5px 0 #5332b8; }
.nw-ear span { font-size: 28px; }
.nw-ear.is-on { background: #845ef7; box-shadow: 0 0 0 6px #7048e833, 0 5px 0 #5332b8; }
.nw-ear:disabled { cursor: default; }
.nw-dots { display: flex; gap: 10px; min-height: 16px; }
.nw-dots span { width: 16px; height: 16px; border-radius: 50%; background: #d7d2c6; }
.nw-dots span.is-on { background: #7048e8; }
.nw-warn { margin: 8px 0 0; text-align: center; font-size: 15px; font-weight: 700; color: #b45309; }
.nw-say { display: grid; justify-items: center; gap: 14px; margin-top: 14px; }
.nw-say p { margin: 0; font-size: 22px; font-weight: 800; color: var(--wb-ink, #0f172a); }
.nw-pick { margin: 12px 0 0; text-align: center; font-size: 19px; font-weight: 800; color: var(--wb-ink, #0f172a); }
.nw-opts { display: grid; gap: 10px; margin-top: 12px; }
.nw-opt { font: inherit; min-height: 62px; padding: 8px 14px; border-radius: 18px; border: 2px solid var(--wb-border, #d1d5db); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; box-shadow: 0 3px 0 #0000001a; }
.nw-opt:disabled { cursor: default; }
.nw-opt.is-right { border-color: #10b981; background: #ecfdf5; }
.nw-opt.is-wrong { border-color: #f59e0b; background: #fffbeb; }
.nw-opt.is-dim { opacity: 0.55; }
.nw-row { display: inline-flex; flex-wrap: wrap; justify-content: center; gap: 6px 22px; font-size: 30px; font-weight: 700; line-height: 1.5; }
.nw-again { font: inherit; display: block; margin: 12px auto 0; border: 0; background: none; color: #7048e8; font-weight: 800; font-size: 16px; cursor: pointer; padding: 6px 10px; }
.nw-after { display: grid; justify-items: center; gap: 8px; margin-top: 8px; }
@media (prefers-reduced-motion: reduce) { .nw-level:active { transform: none; } }
`;
