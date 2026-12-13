"use client";

/**
 * A strong or a weak letter (דגושה או רפויה?, 2026-12-13, from a teacher's
 * lesson: a letter with a dagesh is said strongly; the sign is a dot inside
 * the letter, and it changes how ב, כ, פ are said). A picture and its word in
 * niqqud, with one of ב, כ, פ hidden in a box; the word is said aloud, and
 * the child picks the letter with the dot or without. Nothing turns red:
 * with only two choices, a wrong tap wobbles and the answer shows at once.
 * After each round the word is whole again, said again, and one line says
 * why. The rounds come from lib/play-content/dagesh.ts.
 */
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { sfx } from "@/lib/game-sfx";
import { dageshGlyph, dageshRounds, type DageshRound } from "@/lib/play-content/dagesh";
import { useSpeech } from "./GameSyllables";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";

const ROUNDS = 8;
type Copy = {
  title: string; desc: string; ask: string; strong: string; weak: string; hear: string; missing: string;
  dir: "rtl" | "ltr";
  explain: (glyph: string, strong: boolean) => string;
};
const COPY: Record<string, Copy> = {
  he: {
    title: "דגושה או רפויה?",
    desc: "בּ או ב, כּ או כ, פּ או פ: שומעים את המילה ובוחרים את האות",
    ask: "איזו אות חסרה? הקשיבו למילה",
    strong: "דגושה",
    weak: "רפויה",
    hear: "לשמוע את המילה",
    missing: "האות החסרה",
    dir: "rtl",
    explain: (g, strong) => (strong ? `${g} דגושה: יש בה נקודה, ואומרים אותה חזק` : `${g} רפויה: אין בה נקודה, ואומרים אותה חלש`),
  },
  en: {
    title: "Strong or weak letter?",
    desc: "בּ or ב, כּ or כ, פּ or פ: hear the word and pick the letter",
    ask: "Which letter is missing? Listen to the word",
    strong: "Strong",
    weak: "Weak",
    hear: "Hear the word",
    missing: "The missing letter",
    dir: "ltr",
    explain: (g, strong) => (strong ? `${g} is strong: it has a dot inside, and we say it strongly` : `${g} is weak: it has no dot, and we say it softly`),
  },
};
export const dageshCopy = (lang: string): Copy => COPY[lang] ?? COPY.en;

export function GameDagesh({ onExit, lang, t }: { onExit: () => void; lang: string; t: PlayT }) {
  const c = dageshCopy(lang);
  const { user } = useAuth();
  const speech = useSpeech();
  const say = speech.speak;
  const warm = speech.warm;
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => dageshRounds(ROUNDS), [seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pics, setPics] = useState<Record<string, string>>({});
  const [idx, setIdx] = useState(0);
  // The choice tapped wrong (by its dot), or null.
  const [tried, setTried] = useState<boolean | null>(null);
  const [solved, setSolved] = useState(false);
  const [score, setScore] = useState(0);

  // The pictures of the session's words.
  useEffect(() => {
    if (!user || !rounds.length) return;
    let alive = true;
    const words = [...new Set(rounds.map((r) => r.en))];
    void (async () => {
      try {
        const res = await fetch("/api/play/images", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
          body: JSON.stringify({ words, pick: true }),
        });
        const got = res.ok ? (((await res.json()) as { images?: Record<string, string> }).images ?? {}) : {};
        if (!alive) return;
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(got)) out[k.toLowerCase()] = v;
        setPics(out);
      } catch { /* the words are still said */ }
    })();
    return () => { alive = false; };
  }, [user, rounds]);

  const r: DageshRound | undefined = rounds[idx];
  // Each round opens with the question, then the word.
  useEffect(() => {
    if (!r) return;
    let alive = true;
    warm([r.nq]);
    void (async () => {
      const ok = await say(c.ask);
      if (alive && ok) await say(r.nq);
    })();
    return () => { alive = false; };
  }, [r, say, warm, c]);
  useEffect(() => { const n = rounds[idx + 1]; if (n) warm([n.nq]); }, [idx, rounds, warm]);

  if (!r) {
    return (
      <GameResult
        data={{ title: c.title, score, total: rounds.length }}
        onExit={onExit}
        onReplay={() => { setSeed((s) => s + 1); setIdx(0); setTried(null); setSolved(false); setScore(0); }}
        lang={lang}
        t={t}
      />
    );
  }

  const choose = (dagesh: boolean) => {
    if (solved) return;
    if (dagesh === r.dagesh) {
      sfx.correct();
      // A wrong tap ends the round (two choices), so a right tap is always the first one.
      setScore((s) => s + 1);
    } else {
      sfx.tap();
      setTried(dagesh);
    }
    // Either way the word is whole again, and said again.
    setSolved(true);
    void say(r.nq);
  };
  const next = () => { speech.stop(); setIdx((n) => n + 1); setTried(null); setSolved(false); };
  const pic = pics[r.en.toLowerCase()];

  return (
    <div className="wb-play-stage">
      <style>{DG_CSS}</style>
      <PlayHeader title={c.title} progress={`${idx + 1}/${rounds.length}`} score={score} onExit={() => { speech.stop(); onExit(); }} t={t} />
      <div className="wb-play-question dg-card">
        <button type="button" className="dg-ask" onClick={() => void say(c.ask)}>{c.ask}</button>
        <button type="button" className="dg-pic" onClick={() => void say(r.nq)} aria-label={c.hear}>
          {/* The word itself never stands in for a missing picture: it would show the letter. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {pic ? <img src={pic} alt="" width={150} height={150} /> : <span className="dg-noimg" aria-hidden="true">🔊</span>}
        </button>
        <div className="dg-word-row">
          {/* One right-to-left run: the box stands in for the letter and its marks, as one unit. */}
          <span className="dg-word" dir="rtl" lang="he">
            {r.before}
            {solved ? <span className="dg-hit">{r.target}</span> : <span className="dg-box" role="img" aria-label={c.missing} />}
            {r.after}
          </span>
          <button type="button" className="dg-hear" onClick={() => void say(r.nq)} aria-label={c.hear}>🔊</button>
        </div>
      </div>
      <div className="dg-choices">
        {r.choices.map((ch) => {
          const right = solved && ch.dagesh === r.dagesh;
          const cls = `dg-choice${right ? " is-right" : ""}${tried === ch.dagesh ? " is-tried" : ""}${solved && !right && tried !== ch.dagesh ? " is-dim" : ""}`;
          const name = ch.dagesh ? c.strong : c.weak;
          return (
            <button key={ch.glyph} type="button" className={cls} onClick={() => choose(ch.dagesh)} aria-label={`${ch.glyph} ${name}`}>
              <span className="dg-glyph" lang="he">{ch.glyph}</span>
              <span className="dg-cap">{name}</span>
            </button>
          );
        })}
      </div>
      {solved && (
        <>
          <div className="wb-play-explain dg-explain" dir={c.dir} lang={lang === "he" ? "he" : undefined}>{(() => {
            // The letter itself is drawn large, so the dot (or no dot) is plain to see.
            const g = dageshGlyph(r.letter, r.dagesh);
            const line = c.explain(g, r.dagesh);
            return line.startsWith(g) ? <><span className="dg-exglyph">{g}</span>{line.slice(g.length)}</> : line;
          })()}</div>
          <button type="button" className="wb-play-next" onClick={next}>{idx + 1 >= rounds.length ? t.playFinish : t.playNext}</button>
        </>
      )}
    </div>
  );
}

const DG_CSS = `
.wordbook .wb-play-question.dg-card { display: grid; justify-items: center; gap: 10px; padding: 14px 12px 16px; }
.dg-ask { font: inherit; font-size: 18px; font-weight: 800; line-height: 1.5; color: var(--wb-ink, #0f172a); background: none; border: 0; padding: 0 4px; cursor: pointer; }
.dg-pic { font: inherit; display: grid; place-items: center; width: 160px; height: 160px; padding: 4px; border-radius: 18px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); cursor: pointer; }
.dg-pic img { width: 100%; height: 100%; object-fit: contain; border-radius: 14px; }
.dg-noimg { font-size: 54px; }
.dg-word-row { display: flex; align-items: center; justify-content: center; gap: 12px; }
.dg-word { font-family: var(--wb-font-display, inherit); font-size: clamp(36px, 10vw, 46px); font-weight: 800; line-height: 1.7; color: var(--wb-ink, #0f172a); white-space: nowrap; }
.dg-box { display: inline-block; width: 0.66em; height: 0.92em; margin: 0 0.06em; vertical-align: -0.14em; box-sizing: border-box; border: 3px dashed #F59E0B; border-radius: 10px; background: #FEF3C7; animation: dg-glow 1.6s ease-in-out infinite; }
.dg-hit { color: #0a7472; background: #ccfbf1; border-radius: 8px; animation: dg-pop 320ms cubic-bezier(0.23, 1, 0.32, 1); }
.dg-hear { flex: none; width: 48px; height: 48px; border: 0; border-radius: 50%; background: #0a7472; color: #fff; font-size: 22px; cursor: pointer; box-shadow: 0 3px 0 #075452; }
.dg-choices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 14px; }
.dg-choice { font: inherit; display: grid; justify-items: center; gap: 2px; padding: 10px 8px 12px; border-radius: 20px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; transition: opacity 200ms, transform 120ms; }
.dg-choice:active { transform: scale(0.97); }
.dg-glyph { font-family: var(--wb-font-display, inherit); font-size: 52px; font-weight: 800; line-height: 1.35; }
.dg-cap { font-size: 18px; font-weight: 800; color: var(--wb-ink-soft, #475569); }
.dg-choice.is-right { border-color: #10B981; box-shadow: 0 0 0 4px #10B98133; }
.dg-choice.is-tried { animation: dg-wobble 360ms ease; opacity: 0.6; }
.dg-choice.is-dim { opacity: 0.45; }
.dg-explain { font-size: 17px; font-weight: 700; text-align: center; }
.dg-exglyph { font-size: 32px; line-height: 1; vertical-align: middle; margin-inline-end: 2px; }
@keyframes dg-wobble { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@keyframes dg-glow { 50% { box-shadow: 0 0 0 5px #F59E0B33; } }
@keyframes dg-pop { from { opacity: 0.4; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .dg-box, .dg-hit, .dg-choice.is-tried { animation: none; } .dg-choice { transition: none; } }
`;
