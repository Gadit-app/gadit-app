"use client";

/**
 * The reading ladder (מדרגות קריאה, 2026-12-13, wave 3 of the council's
 * plan, from the Mehadedim scan's first-grade pages). The child picks the
 * vowels already learned; then reads with those only, in three steps:
 *   1. word or nonsense: read a vowelized word and decide if it is a real word;
 *   2. makes sense or silly: read a short sentence and decide;
 *   3. a short story, then two questions.
 * The child reads first; the voice is there after the answer (and for the
 * story on request). Nothing turns red: a wrong answer shows the right one
 * calmly. The content and its checks are in lib/play-content/ladder.ts.
 */
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { sfx } from "@/lib/game-sfx";
import { ladderSession, ladderStages, type LadderStage } from "@/lib/play-content/ladder";
import { useSpeech } from "./GameSyllables";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";

const STAGE_KEY = "gadit-ladder-stage";
type Copy = {
  title: string; desc: string; pick: string; stages: Record<LadderStage, [label: string, sample: string]>;
  steps: [string, string, string]; word: string; nonsense: string; isWord: string; noWord: string;
  sensible: string; silly: string; canHappen: string; isSilly: string; listen: string; next: string;
};
const COPY: Record<string, Copy> = {
  he: {
    title: "מדרגות קריאה",
    desc: "קוראים רק עם התנועות שכבר למדתם: מילים, משפטים וסיפור קצר",
    pick: "אילו תנועות כבר למדתם?",
    stages: { 1: ["קמץ ופתח", "בָּ בַּ"], 2: ["וגם חיריק", "בִּ"], 3: ["וגם חולם", "בֹּ"], 4: ["וגם סגול וצירה", "בֶּ בֵּ"], 5: ["כל התנועות", "בֻּ בּוּ"] },
    steps: ["מילה או קשקוש?", "הגיוני או מצחיק?", "סיפור קצר"],
    word: "מילה", nonsense: "קשקוש", isWord: "זו מילה", noWord: "אין מילה כזאת",
    sensible: "הגיוני", silly: "מצחיק", canHappen: "זה יכול לקרות", isSilly: "זה לא יכול לקרות, וזה מצחיק",
    listen: "לשמוע", next: "הלאה",
  },
  en: {
    title: "Reading ladder",
    desc: "Read with the vowels you already know: words, sentences and a short story",
    pick: "Which vowels have you learned?",
    stages: { 1: ["Kamatz and patach", "בָּ בַּ"], 2: ["And chirik", "בִּ"], 3: ["And cholam", "בֹּ"], 4: ["And segol and tzere", "בֶּ בֵּ"], 5: ["All the vowels", "בֻּ בּוּ"] },
    steps: ["Word or nonsense?", "Makes sense or silly?", "A short story"],
    word: "A word", nonsense: "Nonsense", isWord: "It is a word", noWord: "There is no such word",
    sensible: "Makes sense", silly: "Silly", canHappen: "This can happen", isSilly: "This cannot happen, and it is funny",
    listen: "Listen", next: "Next",
  },
};
export const ladderCopy = (lang: string): Copy => COPY[lang] ?? COPY.en;

const readStage = (): LadderStage | null => { try { const n = Number(localStorage.getItem(STAGE_KEY)); return n >= 1 && n <= 5 ? (n as LadderStage) : null; } catch { return null; } };

export function GameLadder({ onExit, lang, t }: { onExit: () => void; lang: string; t: PlayT }) {
  const c = ladderCopy(lang);
  const [stage, setStage] = useState<LadderStage | null>(null);
  const [last] = useState(readStage);
  if (!stage) {
    return (
      <div className="wb-play-stage">
        <style>{LD_CSS}</style>
        <PlayHeader title={c.title} progress="" onExit={onExit} t={t} />
        <div className="wb-play-question">
          <div className="wb-play-question-eyebrow">{c.pick}</div>
          <div className="ld-stages">
            {ladderStages().map((s) => (
              <button key={s} type="button" className={`ld-stage${s === last ? " is-last" : ""}`} onClick={() => { sfx.tap(); try { localStorage.setItem(STAGE_KEY, String(s)); } catch { /* this visit only */ } setStage(s); }}>
                <span lang="he">{c.stages[s][1]}</span>
                <b>{c.stages[s][0]}</b>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }
  return <LadderRun key={stage} stage={stage} c={c} onExit={onExit} onStages={() => setStage(null)} lang={lang} t={t} />;
}

type Item =
  | { kind: "word"; nq: string; real: boolean; en?: string }
  | { kind: "sentence"; nq: string; silly: boolean }
  | { kind: "story"; nq: string }
  | { kind: "question"; q: string; o: string[]; a: number };

function LadderRun({ stage, c, onExit, onStages, lang, t }: { stage: LadderStage; c: Copy; onExit: () => void; onStages: () => void; lang: string; t: PlayT }) {
  const { user } = useAuth();
  const speech = useSpeech();
  const say = speech.speak;
  const [seed, setSeed] = useState(0);
  const items = useMemo((): Item[] => {
    const s = ladderSession(stage);
    return [
      ...s.words.map((w) => ({ kind: "word" as const, ...w })),
      ...s.sentences.map((x) => ({ kind: "sentence" as const, ...x })),
      ...(s.story ? [{ kind: "story" as const, nq: s.story.nq }, ...s.story.q.map((q) => ({ kind: "question" as const, ...q }))] : []),
    ];
  }, [stage, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = items.filter((x) => x.kind !== "story").length;
  const [idx, setIdx] = useState(0);
  const [answer, setAnswer] = useState<boolean | number | null>(null);
  const [score, setScore] = useState(0);
  const [pics, setPics] = useState<Record<string, string>>({});
  const story = items.find((x) => x.kind === "story") as { nq: string } | undefined;

  useEffect(() => {
    const ens = items.flatMap((x) => (x.kind === "word" && x.en ? [x.en] : []));
    if (!user || !ens.length) return;
    let alive = true;
    void (async () => {
      try {
        const res = await fetch("/api/play/images", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ words: ens, pick: true }) });
        const got = res.ok ? (((await res.json()) as { images?: Record<string, string> }).images ?? {}) : {};
        if (!alive) return;
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(got)) out[k.toLowerCase()] = v;
        setPics(out);
      } catch { /* the words still play */ }
    })();
    return () => { alive = false; };
  }, [user, items]);

  const it = items[idx];
  // A question is read aloud as it opens: the child read the story, the question is about it.
  // The answers are read too, one after another (QA 2026-12-14: they may use vowels not learned yet).
  useEffect(() => {
    if (it?.kind !== "question") return;
    let alive = true;
    void (async () => {
      if (!(await say(it.q)) || !alive) return;
      for (const o of it.o) { if (!alive || !(await say(o))) return; }
    })();
    return () => { alive = false; };
  }, [it, say]);

  if (!it) {
    return (
      <GameResult
        data={{ title: `${c.title}: ${c.stages[stage][0]}`, score, total }}
        onExit={onExit}
        onReplay={() => { setSeed((s) => s + 1); setIdx(0); setAnswer(null); setScore(0); }}
        lang={lang}
        t={t}
      />
    );
  }
  const stepOf = (x: Item) => (x.kind === "word" ? 0 : x.kind === "sentence" ? 1 : 2);
  const pick = (v: boolean | number) => {
    if (answer !== null) return;
    // A tap ends the reading of the answers (QA 2026-12-14: the rest kept being read after the choice).
    if (it.kind === "question") speech.stop();
    setAnswer(v);
    const right = it.kind === "word" ? v === it.real : it.kind === "sentence" ? v === it.silly : it.kind === "question" ? v === it.a : true;
    if (right) { sfx.correct(); setScore((s) => s + 1); } else sfx.tap();
    if (it.kind === "word" && it.real) void say(it.nq);
    if (it.kind === "sentence") void say(it.nq);
  };
  const next = () => { speech.stop(); setIdx((n) => n + 1); setAnswer(null); };
  const done = answer !== null || it.kind === "story";

  return (
    <div className="wb-play-stage">
      <style>{LD_CSS}</style>
      <PlayHeader title={c.steps[stepOf(it)]} progress={`${Math.min(items.slice(0, idx + 1).filter((x) => x.kind !== "story").length || 1, total)}/${total}`} score={score} onExit={() => { speech.stop(); onStages(); }} t={t} />
      <div className="wb-play-question">
        {it.kind === "word" && <div className="ld-text ld-word" lang="he" dir="rtl">{it.nq}</div>}
        {it.kind === "sentence" && <div className="ld-text" lang="he" dir="rtl">{it.nq}</div>}
        {(it.kind === "story" || it.kind === "question") && story && (
          <div className="ld-story" lang="he" dir="rtl">
            {story.nq.split(/(?<=[.!?])\s+/).map((line, i) => <p key={i}>{line}</p>)}
            <button type="button" className="ld-listen" onClick={() => void say(story.nq)}>🔊 {c.listen}</button>
          </div>
        )}
        {it.kind === "question" && <div className="ld-q" lang="he" dir="rtl">{it.q}</div>}
      </div>
      {it.kind === "word" && (
        <div className="ld-two">
          <button type="button" className={`ld-btn${answer !== null && it.real ? " is-right" : ""}`} onClick={() => pick(true)}>{c.word}</button>
          <button type="button" className={`ld-btn${answer !== null && !it.real ? " is-right" : ""}`} onClick={() => pick(false)}>{c.nonsense}</button>
        </div>
      )}
      {it.kind === "sentence" && (
        <div className="ld-two">
          <button type="button" className={`ld-btn${answer !== null && !it.silly ? " is-right" : ""}`} onClick={() => pick(false)}>{c.sensible}</button>
          <button type="button" className={`ld-btn${answer !== null && it.silly ? " is-right" : ""}`} onClick={() => pick(true)}>{c.silly}</button>
        </div>
      )}
      {it.kind === "question" && (
        <div className="ld-opts">
          {it.o.map((o, i) => (
            <button key={i} type="button" className={`ld-btn${answer !== null && i === it.a ? " is-right" : ""}${answer === i && i !== it.a ? " is-tried" : ""}`} onClick={() => pick(i)} lang="he">{o}</button>
          ))}
        </div>
      )}
      {done && (
        <>
          {it.kind === "word" && (
            <div className="wb-play-explain ld-explain" dir="rtl">
              {it.real && it.en && pics[it.en.toLowerCase()] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pics[it.en.toLowerCase()]} alt="" width={96} height={96} />
              )}
              <span>{it.real ? c.isWord : c.noWord}</span>
            </div>
          )}
          {it.kind === "sentence" && <div className="wb-play-explain" dir="rtl">{it.silly ? `😄 ${c.isSilly}` : c.canHappen}</div>}
          <button type="button" className="wb-play-next" onClick={next}>{idx + 1 >= items.length ? t.playFinish : it.kind === "story" ? c.next : t.playNext}</button>
        </>
      )}
    </div>
  );
}

const LD_CSS = `
.ld-stages { display: grid; gap: 10px; margin-top: 12px; }
.ld-stage { font: inherit; display: flex; align-items: center; gap: 14px; padding: 12px 16px; border-radius: 16px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; text-align: start; }
.ld-stage span { font-size: 30px; font-weight: 800; min-width: 64px; text-align: center; }
.ld-stage b { font-size: 18px; }
.ld-stage.is-last { border-color: #0a7472; }
.ld-text { font-size: 30px; font-weight: 800; line-height: 1.6; margin-top: 10px; text-align: center; }
.ld-word { font-size: 44px; }
.ld-story { margin-top: 10px; font-size: 24px; font-weight: 700; line-height: 1.8; text-align: start; }
.ld-story p { margin: 0 0 4px; }
.ld-listen { font: inherit; font-size: 15px; font-weight: 700; margin-top: 6px; padding: 6px 14px; border-radius: 999px; border: 1.5px solid #0a7472; background: transparent; color: #0a7472; cursor: pointer; }
.ld-q { margin-top: 12px; font-size: 22px; font-weight: 800; }
.ld-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 16px; }
.ld-opts { display: grid; gap: 10px; margin-top: 14px; }
.ld-btn { font: inherit; font-size: 22px; font-weight: 800; padding: 14px 10px; border-radius: 16px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; }
.ld-btn.is-right { border-color: #10B981; box-shadow: 0 0 0 4px #10B98133; }
.ld-btn.is-tried { opacity: 0.55; }
.ld-explain { display: flex; align-items: center; justify-content: center; gap: 10px; }
.ld-explain img { width: 96px; height: 96px; object-fit: contain; border-radius: 12px; }
`;
