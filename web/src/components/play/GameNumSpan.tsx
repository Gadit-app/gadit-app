"use client";

/**
 * Repeat the numbers (חוזרים על המספרים, game id "numspan", 2026-12-16, wave 7,
 * from the course on teaching language skills: the duplication check and
 * exercise 7). The logic is lib/play-content/numspan.ts.
 *
 * Two modes on the start screen:
 *   "בדיקה": the course's four steps, played once. Two misses at a step end
 *   the climb, and the check goes down a step until the child repeats one,
 *   so it always ends on a success. The step reached is saved on this device
 *   and practice starts from it.
 *   "אימון": ten rounds from that step; two right in a row climb a step (up to
 *   five numbers), two misses in a row go down one.
 *
 * Each round starts with a tap on "להקשיב": the numbers are said once, the
 * way the course says it (one more listen only in practice). The child types
 * them on a big keypad into one box per number, and checks.
 */
import { useEffect, useRef, useState } from "react";
import { sfx } from "@/lib/game-sfx";
import {
  CHECK_TOP, LADDER, PRACTICE_ROUNDS, checkMove, checkStart, clampStep, numClip, practiceFromCheck,
  practiceMove, practiceStart, roundNumbers, sameNumbers, stepIndex,
  type CheckState, type NumStepId, type PracticeState,
} from "@/lib/play-content/numspan";
import { useClipPlayer } from "./clip-player";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";

type Mode = "check" | "practice";
type Copy = {
  title: string; desc: string; how: string; dir: "rtl" | "ltr";
  modes: Record<Mode, [string, string]>;
  step: Record<NumStepId, string>;
  stepHow: Partial<Record<NumStepId, string>>;
  did: Record<NumStepId, string>;
  listen: string; listening: string; again: string; type: string; check: string; erase: string;
  right: string; heard: string; typed: string; next: string; noSound: string; soundHint: string;
  fromStep: (s: string) => string;
  allSteps: string; allNote: string;
  stuck: (s: string) => string;
  none: string; noneNote: string;
  practiceHead: (right: number, total: number) => string;
  practiceNote: (s: string) => string;
};
const COPY: Record<string, Copy> = {
  he: {
    title: "חוזרים על המספרים",
    desc: "שומעים מספרים פעם אחת וחוזרים עליהם בדיוק: בודקים עד איפה מגיעים, ומתאמנים כמה דקות ביום",
    how: "שומעים את המספרים פעם אחת, ומקלידים אותם בדיוק באותו הסדר",
    dir: "rtl",
    modes: { check: ["בדיקה", "פעם אחת, ארבעה צעדים"], practice: ["אימון", "כמה דקות ביום"] },
    step: { one: "מספר אחד", two: "שני מספרים", a: "צעד א'", b: "צעד ב'", c: "צעד ג'", d: "צעד ד'", four: "ארבעה מספרים", five: "חמישה מספרים" },
    stepHow: {
      a: "שלושה מספרים זוגיים",
      b: "שני מספרים זוגיים ואחד אי-זוגי",
      c: "מספר זוגי אחד ושניים אי-זוגיים",
      d: "שלושה מספרים אי-זוגיים",
    },
    did: {
      one: "חזרתם על מספר אחד בדיוק",
      two: "חזרתם על שני מספרים בדיוק",
      a: "עברתם את צעד א'",
      b: "עברתם עד צעד ב'",
      c: "עברתם עד צעד ג'",
      d: "עברתם את כל ארבעת הצעדים",
      four: "חזרתם על ארבעה מספרים בדיוק",
      five: "חזרתם על חמישה מספרים בדיוק",
    },
    listen: "להקשיב",
    listening: "מקשיבים",
    again: "עוד פעם",
    type: "עכשיו הקלידו את המספרים",
    check: "בדיקה",
    erase: "מחיקה",
    right: "בדיוק!",
    heard: "שמעתם:",
    typed: "הקלדתם:",
    next: "הלאה",
    noSound: "לא הצלחנו להשמיע. לחצו שוב על להקשיב",
    soundHint: "צריך קול: הגבירו את הרמקול",
    fromStep: (s) => `מתחילים מ${s}`,
    allSteps: "עברתם את כל ארבעת הצעדים",
    allNote: "חוזרים על מספרים בדיוק. באימון ממשיכים לארבעה ולחמישה מספרים.",
    stuck: (s) => `${s} עוד קשה. כמה דקות אימון בכל יום עוזרות, והאימון יתחיל משם.`,
    none: "התחלנו, וזה הצעד הראשון",
    noneNote: "כמה דקות אימון בכל יום עוזרות. האימון מתחיל ממספר אחד.",
    practiceHead: (r, n) => `${r} מתוך ${n} בדיוק`,
    practiceNote: (s) => `הגעתם עד ${s}`,
  },
  en: {
    title: "Repeat the numbers",
    desc: "Hear numbers once and say them back exactly: check how far you get, and practise a few minutes a day",
    how: "Hear the numbers once, then type them in exactly the same order",
    dir: "ltr",
    modes: { check: ["Check", "Once, four steps"], practice: ["Practice", "A few minutes a day"] },
    step: { one: "One number", two: "Two numbers", a: "Step 1", b: "Step 2", c: "Step 3", d: "Step 4", four: "Four numbers", five: "Five numbers" },
    stepHow: {
      a: "Three even numbers",
      b: "Two even numbers and one odd",
      c: "One even number and two odd",
      d: "Three odd numbers",
    },
    did: {
      one: "You repeated one number exactly",
      two: "You repeated two numbers exactly",
      a: "You passed step 1",
      b: "You got up to step 2",
      c: "You got up to step 3",
      d: "You passed all four steps",
      four: "You repeated four numbers exactly",
      five: "You repeated five numbers exactly",
    },
    listen: "Listen",
    listening: "Listening",
    again: "Once more",
    type: "Now type the numbers",
    check: "Check",
    erase: "Delete",
    right: "Exactly!",
    heard: "You heard:",
    typed: "You typed:",
    next: "Next",
    noSound: "The sound did not play. Tap Listen again",
    soundHint: "Sound is needed: turn the volume up",
    fromStep: (s) => `Starting from ${s}`,
    allSteps: "You passed all four steps",
    allNote: "You repeat numbers exactly. Practice goes on to four and five numbers.",
    stuck: (s) => `${s} is still hard. A few minutes of practice a day help, and practice will start there.`,
    none: "We started, and this is the first step",
    noneNote: "A few minutes of practice a day help. Practice starts from one number.",
    practiceHead: (r, n) => `${r} of ${n} exactly right`,
    practiceNote: (s) => `You got up to ${s}`,
  },
};
export const numSpanCopy = (lang: string): Copy => COPY[lang] ?? COPY.en;

const KEY = "gadit-numspan";
type Saved = { from: number; checked?: boolean };
function readSaved(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}") as Partial<Saved>;
    return { from: clampStep(Number(v.from ?? stepIndex("a"))), checked: !!v.checked };
  } catch { return { from: stepIndex("a") }; }
}
function writeSaved(s: Saved) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* this visit only */ } }

type Phase = "start" | "ready" | "listen" | "answer" | "shown" | "end";

export function GameNumSpan({ onExit, lang, t }: { onExit: () => void; lang: string; t: PlayT }) {
  const c = numSpanCopy(lang);
  const clips = useClipPlayer();
  const [mode, setMode] = useState<Mode | null>(null);
  const [phase, setPhase] = useState<Phase>("start");
  const [saved, setSaved] = useState<Saved>(readSaved);
  const [check, setCheck] = useState<CheckState>(checkStart);
  const [prac, setPrac] = useState<PracticeState>(() => practiceStart(stepIndex("a")));
  const [nums, setNums] = useState<number[]>([]);
  const [typed, setTyped] = useState<string[]>([]);
  const [heardAt, setHeardAt] = useState(-1);
  const [replays, setReplays] = useState(0);
  const [failed, setFailed] = useState(false);
  const [last, setLast] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const busy = useRef(false);

  const stepIdx = mode === "check" ? check.idx : prac.idx;
  const step = LADDER[stepIdx];

  const newRound = (idx: number) => {
    const n = roundNumbers(LADDER[idx]);
    setNums(n);
    setTyped(Array.from({ length: n.length }, () => ""));
    setReplays(0); setFailed(false); setHeardAt(-1); setLast(null);
    clips.preload(n.map(numClip));
    setPhase("ready");
  };

  const start = (m: Mode) => {
    sfx.tap();
    setMode(m);
    setScore(0);
    if (m === "check") {
      const s = checkStart();
      setCheck(s);
      newRound(s.idx);
    } else {
      const p = practiceStart(saved.from);
      setPrac(p);
      newRound(p.idx);
    }
  };

  const listen = async () => {
    if (busy.current) return;
    busy.current = true;
    setPhase("listen"); setFailed(false);
    const ok = await clips.playList(nums.map(numClip), 600, (i) => setHeardAt(i));
    busy.current = false;
    setHeardAt(-1);
    if (!ok) { setFailed(true); setPhase("ready"); return; }
    setPhase("answer");
  };

  const replay = async () => {
    if (mode !== "practice" || replays >= 1 || busy.current) return;
    setReplays(1);
    await listen();
  };

  // Typing: digits fill the boxes in order, two digits each.
  const cur = typed.findIndex((x) => x.length < 2);
  const full = cur === -1 && typed.length > 0;
  const press = (d: string) => {
    if (phase !== "answer") return;
    if (cur === -1) return;
    sfx.letter(cur);
    setTyped((xs) => xs.map((x, i) => (i === cur ? x + d : x)));
  };
  const erase = () => {
    if (phase !== "answer") return;
    setTyped((xs) => {
      const i = [...xs].map((x, k) => (x.length ? k : -1)).filter((k) => k >= 0).pop();
      if (i === undefined) return xs;
      return xs.map((x, k) => (k === i ? x.slice(0, -1) : x));
    });
  };

  const submit = () => {
    if (phase !== "answer" || !full) return;
    const right = sameNumbers(nums, typed);
    setLast(right);
    setTimeout(() => (right ? sfx.correct() : sfx.wrong()), 120);
    if (right) setScore((s) => s + 1);
    setPhase("shown");
  };

  const next = () => {
    if (last === null) return;
    if (mode === "check") {
      const s = checkMove(check, last);
      setCheck(s);
      if (s.done) {
        const from = practiceFromCheck(s);
        const sv = { from, checked: true };
        writeSaved(sv); setSaved(sv);
        setPhase("end");
        return;
      }
      newRound(s.idx);
    } else {
      const p = practiceMove(prac, last);
      setPrac(p);
      if (p.round >= PRACTICE_ROUNDS) {
        const sv = { ...saved, from: p.idx };
        writeSaved(sv); setSaved(sv);
        setPhase("end");
        return;
      }
      newRound(p.idx);
    }
  };

  // A computer keyboard types too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase === "answer") {
        if (/^[0-9]$/.test(e.key)) { e.preventDefault(); press(e.key); }
        else if (e.key === "Backspace") { e.preventDefault(); erase(); }
        else if (e.key === "Enter") { e.preventDefault(); submit(); }
      } else if (phase === "shown" && e.key === "Enter") { e.preventDefault(); next(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const backToStart = () => { clips.stop(); busy.current = false; setPhase("start"); setMode(null); };

  if (phase === "end" && mode) {
    let headline: string; let note: string; let total: number; let sc: number;
    if (mode === "check") {
      const courseSteps = [stepIndex("a"), stepIndex("b"), stepIndex("c"), stepIndex("d")];
      sc = courseSteps.filter((i) => i <= check.top).length;
      total = 4;
      if (check.top < 0) { headline = c.none; note = c.noneNote; }
      else if (check.stoppedAt < 0 && check.top >= CHECK_TOP) { headline = c.allSteps; note = c.allNote; }
      else {
        headline = c.did[LADDER[check.top].id];
        note = check.stoppedAt >= 0 ? c.stuck(c.step[LADDER[check.stoppedAt].id]) : c.allNote;
      }
    } else {
      sc = prac.right; total = PRACTICE_ROUNDS;
      headline = c.practiceHead(prac.right, PRACTICE_ROUNDS);
      note = c.practiceNote(c.step[LADDER[Math.max(0, prac.best)].id]);
    }
    return (
      <GameResult
        data={{ title: `${c.title}: ${c.modes[mode][0]}`, score: sc, total, headline, note }}
        onExit={onExit}
        onReplay={backToStart}
        lang={lang}
        t={t}
      />
    );
  }

  if (!mode || phase === "start") {
    return (
      <div className="wb-play-stage">
        <style>{NS_CSS}</style>
        <PlayHeader title={c.title} onExit={onExit} t={t} />
        <div className="wb-play-question" dir={c.dir}>
          <p className="ns-how">{c.how}</p>
          <div className="ns-modes">
            {(["check", "practice"] as Mode[]).map((m) => (
              <button key={m} type="button" className={`ns-mode ns-m-${m}`} onClick={() => start(m)}>
                <span className="ns-mini" aria-hidden="true" dir="ltr">{m === "check" ? "52 · 60 · 94" : "63 · 79"}</span>
                <b>{c.modes[m][0]}</b>
                <small>{m === "practice" && saved.checked ? c.fromStep(c.step[LADDER[saved.from].id]) : c.modes[m][1]}</small>
              </button>
            ))}
          </div>
          <p className="ns-hint">🔊 {c.soundHint}</p>
        </div>
      </div>
    );
  }

  const progress = mode === "practice" ? `${Math.min(prac.round + 1, PRACTICE_ROUNDS)}/${PRACTICE_ROUNDS}` : undefined;
  return (
    <div className="wb-play-stage">
      <style>{NS_CSS}</style>
      <PlayHeader title={c.title} progress={progress} score={score} onExit={backToStart} t={t} />
      <div className="wb-play-question ns-panel" dir={c.dir}>
        <div className="ns-step"><b>{c.step[step.id]}</b>{c.stepHow[step.id] && <span>{c.stepHow[step.id]}</span>}</div>

        {(phase === "ready" || phase === "listen") && (
          <div className="ns-listen">
            <button type="button" className={`ns-ear${phase === "listen" ? " is-on" : ""}`} onClick={() => void listen()} disabled={phase === "listen"}>
              <span aria-hidden="true">🎧</span>
              <b>{phase === "listen" ? c.listening : c.listen}</b>
            </button>
            <div className="ns-dots" aria-hidden="true">
              {nums.map((_, i) => <span key={i} className={phase === "listen" && i <= heardAt ? "is-on" : undefined} />)}
            </div>
            {failed && <p className="ns-warn" role="status">{c.noSound}</p>}
          </div>
        )}

        {(phase === "answer" || phase === "shown") && (
          <>
            {phase === "answer" && <p className="ns-type">{c.type}</p>}
            <div className="ns-slots" dir={c.dir}>
              {typed.map((x, i) => {
                const bad = phase === "shown" && x !== String(nums[i]);
                return (
                  <span key={i} className={`ns-slot${i === cur && phase === "answer" ? " is-cur" : ""}${phase === "shown" ? (bad ? " is-bad" : " is-ok") : ""}`} dir="ltr">
                    {x.padEnd(2, "_").split("").map((ch, k) => <i key={k} className={ch === "_" ? "is-empty" : undefined}>{ch === "_" ? "" : ch}</i>)}
                  </span>
                );
              })}
            </div>
            {phase === "shown" && (
              <div className="ns-verdict" role="status">
                {last ? <b className="ns-right">{c.right}</b> : (
                  <p className="ns-heard"><span>{c.heard}</span> <bdi dir="ltr">{nums.join("  ")}</bdi></p>
                )}
                <button type="button" className="wb-play-next" onClick={next}>{c.next}</button>
              </div>
            )}
          </>
        )}
      </div>

      {phase === "answer" && (
        <div className="ns-pad-wrap">
          <div className="ns-pad" dir="ltr">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <button key={d} type="button" className="ns-key" onClick={() => press(d)} disabled={full}>{d}</button>
            ))}
            <button type="button" className="ns-key ns-erase" onClick={erase} aria-label={c.erase}>⌫</button>
            <button type="button" className="ns-key" onClick={() => press("0")} disabled={full}>0</button>
            <button type="button" className="ns-key ns-go" onClick={submit} disabled={!full}>{c.check}</button>
          </div>
          {mode === "practice" && replays < 1 && (
            <button type="button" className="ns-again" onClick={() => void replay()}>🎧 {c.again}</button>
          )}
        </div>
      )}
    </div>
  );
}

const NS_CSS = `
.ns-how { margin: 0; font-size: 18px; font-weight: 700; line-height: 1.45; color: var(--wb-ink, #0f172a); }
.ns-hint { margin: 14px 0 0; font-size: 14px; color: var(--wb-ink-soft, #6b7280); }
.ns-modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 16px; }
.ns-mode { font: inherit; display: grid; justify-items: center; gap: 8px; padding: 16px 10px 14px; border-radius: 22px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; box-shadow: 0 4px 0 #0000001a; transition: transform 140ms ease; }
.ns-mode:active { transform: translateY(2px); }
.ns-mode b { font-size: 22px; font-weight: 800; }
.ns-mode small { font-size: 14px; font-weight: 700; color: #0a7472; }
.ns-mini { font-size: 16px; font-weight: 800; white-space: nowrap; padding: 6px 10px; border-radius: 12px; background: #e6f4f1; color: #075452; }
.ns-m-practice .ns-mini { background: #fff1db; color: #8a4b00; }
.ns-panel { padding-block: 16px; }
.ns-step { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: center; gap: 4px 10px; font-size: 16px; color: var(--wb-ink-soft, #475569); }
.ns-step b { font-size: 20px; font-weight: 800; color: #0a7472; }
.ns-listen { display: grid; justify-items: center; gap: 14px; margin-top: 14px; }
.ns-ear { font: inherit; display: inline-flex; align-items: center; gap: 10px; min-height: 64px; padding: 0 28px; border-radius: 999px; border: 0; background: #0a7472; color: #fff; font-size: 22px; font-weight: 800; cursor: pointer; box-shadow: 0 5px 0 #075452; }
.ns-ear span { font-size: 28px; }
.ns-ear.is-on { background: #0e9f82; box-shadow: 0 0 0 6px #0e9f8233, 0 5px 0 #075452; }
.ns-ear:disabled { cursor: default; }
.ns-dots { display: flex; gap: 10px; min-height: 16px; }
.ns-dots span { width: 16px; height: 16px; border-radius: 50%; background: #d7d2c6; transition: background-color 150ms, transform 150ms; }
.ns-dots span.is-on { background: #0a7472; transform: scale(1.15); }
.ns-warn { margin: 0; font-size: 15px; font-weight: 700; color: #b45309; }
.ns-type { margin: 12px 0 0; text-align: center; font-size: 17px; font-weight: 700; color: var(--wb-ink, #0f172a); }
.ns-slots { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 12px; }
.ns-slot { display: inline-flex; gap: 3px; padding: 5px; border-radius: 14px; border: 3px solid var(--wb-border, #d1d5db); background: var(--surface, #fff); }
.ns-slot i { width: 34px; height: 48px; display: grid; place-items: center; font-style: normal; font-size: 30px; font-weight: 800; color: var(--wb-ink, #0f172a); border-radius: 9px; background: #f4f6f8; }
.ns-slot i.is-empty { background: #eef1f4; }
.ns-slot.is-cur { border-color: #0a7472; box-shadow: 0 0 0 4px #0a747222; }
.ns-slot.is-ok { border-color: #10b981; background: #ecfdf5; }
.ns-slot.is-bad { border-color: #f59e0b; background: #fffbeb; }
.ns-verdict { display: grid; justify-items: center; gap: 12px; margin-top: 14px; }
.ns-right { font-size: 22px; color: #047857; }
.ns-heard { margin: 0; font-size: 18px; font-weight: 700; color: var(--wb-ink, #0f172a); }
.ns-heard bdi { font-size: 24px; font-weight: 800; color: #0a7472; letter-spacing: 1px; }
.ns-pad-wrap { display: grid; justify-items: center; gap: 12px; margin-top: 14px; }
.ns-pad { display: grid; grid-template-columns: repeat(3, 76px); gap: 10px; }
.ns-key { font: inherit; height: 64px; border-radius: 16px; border: 2px solid var(--wb-border, #d1d5db); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); font-size: 28px; font-weight: 800; cursor: pointer; box-shadow: 0 3px 0 #0000001a; touch-action: manipulation; }
.ns-key:active { transform: translateY(2px); }
.ns-key:disabled { opacity: 0.45; cursor: default; }
.ns-erase { font-size: 24px; }
.ns-go { background: #0a7472; border-color: #0a7472; color: #fff; font-size: 18px; }
.ns-go:disabled { background: #94a3b8; border-color: #94a3b8; opacity: 0.6; }
.ns-again { font: inherit; border: 0; background: none; color: #0a7472; font-weight: 800; font-size: 16px; cursor: pointer; padding: 6px 10px; }
html[data-theme="dark"] .ns-slot i, html:is([data-theme="space"],[data-theme="ocean"],[data-theme="jungle"],[data-theme="neon"],[data-theme="sunset"],[data-theme="aurora"],[data-theme="cosmos"],[data-theme="lava"],[data-theme="royal"]) .wb-kid-area .ns-slot i { background: #ffffff14; color: #fff; }
@media (prefers-reduced-motion: reduce) { .ns-mode, .ns-mode:active, .ns-key:active { transition: none; transform: none; } }
`;
