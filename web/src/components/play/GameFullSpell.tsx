"use client";

/**
 * From niqqud to full spelling (מניקוד לכתיב מלא, 2026-12-14, from the scan
 * of nirim4kids.com). A picture and a word as a children's book prints it
 * with niqqud (שֻׁלְחָן); the word is said aloud, and the child picks how it
 * is written without niqqud (שולחן) of three. After the pick the right
 * spelling shows with the added ו or י coloured, and one line says what it
 * stands for. The rounds come from lib/play-content/fullspell.ts; on paper,
 * the same words with a line to write each one.
 */
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import type { Band } from "@/lib/grade-bands";
import { sfx } from "@/lib/game-sfx";
import { SESSION_SIZE } from "@/lib/play-engine";
import { fullSpellRounds, type FullSpellKind, type FullSpellRound } from "@/lib/play-content/fullspell";
import { useSpeech } from "./GameSyllables";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";
import { PrintButton, PrintSheet, usePrintOpen } from "./PrintSheet";

type Copy = {
  title: string; desc: string; ask: string; hear: string; dir: "rtl" | "ltr";
  why: Record<FullSpellKind, (letter: string) => string>;
  printAsk: string;
};
const COPY: Record<string, Copy> = {
  he: {
    title: "מניקוד לכתיב מלא",
    desc: "רואים מילה מנוקדת ובוחרים איך כותבים אותה בלי ניקוד",
    ask: "איך כותבים את המילה בלי ניקוד?",
    hear: "לשמוע את המילה",
    dir: "rtl",
    why: {
      kubutz: (l) => `בלי ניקוד, הקֻבּוּץ כאן נכתב עם ${l}`,
      holam: (l) => `בלי ניקוד, החוֹלָם כאן נכתב עם ${l}`,
      hiriq: (l) => `בלי ניקוד, החִירִיק כאן נכתב עם ${l}`,
    },
    printAsk: "כתבו כל מילה בלי ניקוד",
  },
  en: {
    title: "From niqqud to full spelling",
    desc: "See a word with niqqud and pick how it is written without it",
    ask: "How is the word written without niqqud?",
    hear: "Hear the word",
    dir: "ltr",
    why: {
      kubutz: (l) => `Without niqqud, the kubutz here is written with ${l}`,
      holam: (l) => `Without niqqud, the holam here is written with ${l}`,
      hiriq: (l) => `Without niqqud, the hiriq here is written with ${l}`,
    },
    printAsk: "Write each word without niqqud",
  },
};
export const fullSpellCopy = (lang: string): Copy => COPY[lang] ?? COPY.en;

export function GameFullSpell({ band, onExit, lang, t }: { band: Band | null; onExit: () => void; lang: string; t: PlayT }) {
  const c = fullSpellCopy(lang);
  const { user } = useAuth();
  const speech = useSpeech();
  const say = speech.speak;
  const warm = speech.warm;
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => fullSpellRounds(SESSION_SIZE.fullspell, band), [seed, band]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pics, setPics] = useState<Record<string, string>>({});
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<Array<{ word: string; meaning: string }>>([]);
  const printOpen = usePrintOpen(lang);

  // The pictures of the session's words (house pictures only; never drawn here).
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
      } catch { /* the words are still shown and said */ }
    })();
    return () => { alive = false; };
  }, [user, rounds]);

  const r: FullSpellRound | undefined = rounds[idx];
  useEffect(() => { if (r) void say(r.hq); }, [r, say]);
  useEffect(() => { const n = rounds[idx + 1]; if (n) warm([n.hq]); }, [idx, rounds, warm]);

  if (!r) {
    return (
      <GameResult
        data={{ title: c.title, score, total: rounds.length, missed }}
        onExit={onExit}
        onReplay={() => { setSeed((s) => s + 1); setIdx(0); setPicked(null); setScore(0); setMissed([]); }}
        lang={lang}
        t={t}
      />
    );
  }

  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === r.correct) { sfx.correct(); setScore((s) => s + 1); }
    else { sfx.wrong(); setMissed((m) => [...m, { word: r.w, meaning: r.hq }]); }
  };
  const next = () => { speech.stop(); setIdx((n) => n + 1); setPicked(null); };
  const pic = pics[r.en.toLowerCase()];
  const added = new Set(r.adds.map((a) => a.at));
  const kinds = [...new Map(r.adds.map((a) => [a.t + a.letter, a])).values()];

  return (
    <div className="wb-play-stage">
      <style>{FS_CSS}</style>
      <PlayHeader title={c.title} progress={`${idx + 1}/${rounds.length}`} score={score} onExit={() => { speech.stop(); onExit(); }} t={t} />
      <div className="wb-play-question fs-card">
        <div className="wb-play-question-eyebrow">{c.ask}</div>
        {pic && (
          <button type="button" className="fs-pic" onClick={() => void say(r.hq)} aria-label={c.hear}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pic} alt="" width={120} height={120} />
          </button>
        )}
        <div className="fs-word-row">
          <span className="fs-word" dir="rtl" lang="he">{r.hq}</span>
          <button type="button" className="fs-hear" onClick={() => void say(r.hq)} aria-label={c.hear}>🔊</button>
        </div>
      </div>
      <div className="fs-options">
        {r.options.map((opt, i) => {
          let cls = "fs-option";
          if (picked !== null) cls += i === r.correct ? " is-right" : i === picked ? " is-wrong" : " is-dim";
          return (
            <button key={opt} type="button" className={cls} onClick={() => pick(i)} aria-disabled={picked !== null || undefined} lang="he" dir="rtl">
              {opt}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <>
          <div className="wb-play-explain fs-explain" dir={c.dir}>
            <div className="fs-answer" dir="rtl" lang="he">
              {[...r.w].map((ch, i) => <span key={i} className={added.has(i) ? "fs-added" : undefined}>{ch}</span>)}
            </div>
            {kinds.map((a) => <div key={a.t + a.letter} className="fs-why">{c.why[a.t](a.letter)}</div>)}
          </div>
          <button type="button" className="wb-play-next" onClick={next}>{idx + 1 >= rounds.length ? t.playFinish : t.playNext}</button>
        </>
      )}
      {printOpen && (
        <div className="fs-print">
          <PrintButton lang={lang} />
          <PrintSheet
            title={c.title}
            game="fullspell"
            lang={lang}
            dir="rtl"
            puzzle={<FsPrint rounds={rounds} ask={c.printAsk} answers={false} />}
            answers={<FsPrint rounds={rounds} ask={c.printAsk} answers />}
          />
        </div>
      )}
    </div>
  );
}

/** The session's words on paper: each pointed word with a line to write it without niqqud; the answers page has them written. */
function FsPrint({ rounds, ask, answers }: { rounds: FullSpellRound[]; ask: string; answers: boolean }) {
  return (
    <>
      <p className="gp-sub">{ask}</p>
      <ol className="gp-fs" dir="rtl" lang="he">
        {rounds.map((r) => (
          <li key={r.w}>
            <span className="gp-fs-nq">{r.hq}</span>
            <span className="gp-fs-line">{answers ? r.w : ""}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

const FS_CSS = `
.wordbook .wb-play-question.fs-card { display: grid; justify-items: center; gap: 10px; padding: 14px 12px 16px; }
.fs-pic { font: inherit; display: grid; place-items: center; width: 130px; height: 130px; padding: 4px; border-radius: 18px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); cursor: pointer; }
.fs-pic img { width: 100%; height: 100%; object-fit: contain; border-radius: 14px; }
.fs-word-row { display: flex; align-items: center; justify-content: center; gap: 12px; }
.fs-word { font-family: var(--wb-font-display, inherit); font-size: clamp(40px, 11vw, 54px); font-weight: 800; line-height: 1.6; color: var(--wb-ink, #0f172a); }
.fs-hear { flex: none; width: 48px; height: 48px; border: 0; border-radius: 50%; background: #0a7472; color: #fff; font-size: 22px; cursor: pointer; box-shadow: 0 3px 0 #075452; }
.fs-options { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-top: 14px; }
.fs-option { font: inherit; font-family: var(--wb-font-display, inherit); font-size: clamp(24px, 6.5vw, 32px); font-weight: 800; padding: 14px 6px; border-radius: 18px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; transition: opacity 200ms, transform 120ms; }
.fs-option:active { transform: scale(0.97); }
.fs-option.is-right { border-color: #10B981; box-shadow: 0 0 0 4px #10B98133; }
.fs-option.is-wrong { border-color: #EF4444; animation: fs-wobble 360ms ease; }
.fs-option.is-dim { opacity: 0.45; }
.fs-explain { display: grid; justify-items: center; gap: 4px; text-align: center; }
.fs-answer { font-family: var(--wb-font-display, inherit); font-size: 36px; font-weight: 800; letter-spacing: 1px; }
.fs-added { color: #0a7472; background: #ccfbf1; border-radius: 6px; padding: 0 2px; }
.fs-why { font-size: 17px; font-weight: 700; }
.fs-print { display: flex; justify-content: center; margin-top: 14px; }
@keyframes fs-wobble { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@media (prefers-reduced-motion: reduce) { .fs-option { transition: none; } .fs-option.is-wrong { animation: none; } }
`;
