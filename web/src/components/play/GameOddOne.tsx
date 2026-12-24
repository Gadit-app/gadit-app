"use client";

/**
 * Odd one out (מה לא שייך?, 2026-12-13, wave 3 of the council's plan, from
 * the Mehadedim scan). Four pictures; the child finds the one that does not
 * belong, then names the group of the other three. Every question and word
 * is said aloud, and nothing turns red: a wrong tap says its word and the
 * child tries again (after a second miss the answer glows). The rounds come
 * from lib/play-content/oddone.ts.
 */
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { sfx } from "@/lib/game-sfx";
import { dirForLang } from "@/lib/play-engine";
import { oddRounds } from "@/lib/play-content/oddone";
import { ensureSounds, hasOddOne } from "@/lib/play-content/sounds-remote";
import { useSpeech } from "./GameSyllables";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";
import ODDONE_LANGS from "./oddone-langs.json";

const ROUNDS = 6;
type Copy = { title: string; desc: string; ask: string; askGroup: string; right: (odd: string, group: string) => string };
const COPY: Record<string, Copy> = {
  he: {
    title: "מה לא שייך?",
    desc: "ארבע תמונות, ואחת לא שייכת. מוצאים אותה, ונותנים שם לקבוצה",
    ask: "מה לא שייך?",
    askGroup: "איך קוראים לשלוש האחרות?",
    right: (odd, group) => `כל השאר: ${group}. ${odd} לא מהקבוצה`,
  },
  en: {
    title: "Odd one out",
    desc: "Four pictures, and one does not belong. Find it, then name the group",
    ask: "Which one does not belong?",
    askGroup: "What do we call the other three?",
    right: (odd, group) => `The rest: ${group}. ${odd} is not in the group`,
  },
};
/** The other 39 interface languages (scripts/sound-games-copy.mjs, 2026-12-24): {odd} and {group} are filled in; `groups` names the groups. */
type CopyRow = Record<"title" | "desc" | "ask" | "askGroup" | "right", string> & { groups: Record<string, string> };
const ROWS = ODDONE_LANGS as Record<string, CopyRow>;
const built: Record<string, Copy & { groups?: Record<string, string> }> = {};
export const oddOneCopy = (lang: string): Copy & { groups?: Record<string, string> } => {
  if (COPY[lang]) return COPY[lang];
  const r = ROWS[lang];
  if (!r) return COPY.en;
  return (built[lang] ??= { ...r, right: (odd, group) => r.right.replace(/\{(odd|group)\}/g, (_m, k: string) => (k === "odd" ? odd : group)) });
};

/** The bank of a language beyond Hebrew loads as a file first (the card waits for it; this covers a direct link). */
export function GameOddOne({ onExit, lang, t }: { onExit: () => void; lang: string; t: PlayT }) {
  const [ready, setReady] = useState(() => hasOddOne(lang));
  useEffect(() => {
    if (ready) return;
    let alive = true;
    void ensureSounds(lang).then((ok) => { if (!alive) return; if (ok && hasOddOne(lang)) setReady(true); else onExit(); });
    return () => { alive = false; };
  }, [lang, ready, onExit]);
  if (!ready) return <div className="wb-play-stage"><PlayHeader title={oddOneCopy(lang).title} progress="" onExit={onExit} t={t} /></div>;
  return <OddRounds onExit={onExit} lang={lang} t={t} />;
}

function OddRounds({ onExit, lang, t }: { onExit: () => void; lang: string; t: PlayT }) {
  const c = oddOneCopy(lang);
  const dir = dirForLang(lang);
  const { user } = useAuth();
  const speech = useSpeech(lang);
  const say = speech.speak;
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => oddRounds(ROUNDS, lang, c.groups), [seed, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pics, setPics] = useState<Record<string, string>>({});
  const [idx, setIdx] = useState(0);
  const [step, setStep] = useState<1 | 2>(1);
  const [tries, setTries] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [score, setScore] = useState(0);

  useEffect(() => {
    if (!user || !rounds.length) return;
    let alive = true;
    const words = [...new Set(rounds.flatMap((r) => r.pictures.map((p) => p.en)))];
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

  const r = rounds[idx];
  useEffect(() => { if (r) void say(step === 1 ? c.ask : c.askGroup); }, [r, step, say, c]);

  if (!rounds.length || idx >= rounds.length) {
    return (
      <GameResult
        data={{ title: c.title, score, total: rounds.length }}
        onExit={onExit}
        onReplay={() => { setSeed((s) => s + 1); setIdx(0); setStep(1); setTries([]); setSolved(false); setScore(0); }}
        lang={lang}
        t={t}
      />
    );
  }
  const answer = step === 1 ? r.odd : r.group;
  const choose = (v: string, spoken: string) => {
    if (solved || tries.includes(v)) return;
    void say(spoken);
    if (v === answer) {
      sfx.correct();
      // A round counts when the odd one was found at the first tap.
      if (tries.length === 0 && step === 1) setScore((s) => s + 1);
      if (step === 1) { setStep(2); setTries([]); return; }
      setSolved(true);
      return;
    }
    sfx.tap();
    const next = [...tries, v];
    setTries(next);
    if (next.length >= 2) {
      // The answer is shown, and said: the odd picture steps back, or the group glows.
      if (step === 1) { const o = r.pictures.find((p) => p.w === r.odd); if (o) void say(o.nq); setStep(2); setTries([]); }
      else setSolved(true);
    }
  };
  const next = () => { speech.stop(); setIdx((n) => n + 1); setStep(1); setTries([]); setSolved(false); };
  const pic = (en: string) => pics[en.toLowerCase()];

  return (
    <div className="wb-play-stage">
      <style>{OD_CSS}</style>
      <PlayHeader title={c.title} progress={`${idx + 1}/${rounds.length}`} score={score} onExit={() => { speech.stop(); onExit(); }} t={t} />
      <div className="wb-play-question">
        <button type="button" className="wb-play-question-eyebrow od-ask" onClick={() => void say(step === 1 ? c.ask : c.askGroup)}>🔊 {step === 1 ? c.ask : c.askGroup}</button>
      </div>
      <div className="od-grid">
        {r.pictures.map((p) => {
          const isOdd = p.w === r.odd;
          const cls = `od-pic${step === 2 && isOdd ? " is-out" : ""}${step === 1 && tries.includes(p.w) ? " is-tried" : ""}`;
          return (
            <button key={p.w} type="button" className={cls} onClick={() => (step === 1 ? choose(p.w, p.nq) : void say(p.nq))}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {pic(p.en) ? <img src={pic(p.en)} alt="" width={140} height={140} /> : <span className="od-noimg">{p.nq}</span>}
              <b lang={lang}>{p.nq}</b>
            </button>
          );
        })}
      </div>
      {step === 2 && (
        <div className="od-labels" dir={dir} lang={lang}>
          {r.labels.map((l) => (
            <button key={l} type="button" className={`od-label${solved && l === r.group ? " is-right" : ""}${tries.includes(l) ? " is-tried" : ""}`} onClick={() => choose(l, l)}>{l}</button>
          ))}
        </div>
      )}
      {solved && (
        <>
          <div className="wb-play-explain" dir={dir} lang={lang}>{c.right(r.odd, r.group)}</div>
          <button type="button" className="wb-play-next" onClick={next}>{idx + 1 >= rounds.length ? t.playFinish : t.playNext}</button>
        </>
      )}
    </div>
  );
}

const OD_CSS = `
.od-ask { font: inherit; background: none; border: 0; cursor: pointer; }
.od-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 12px; }
.od-pic { font: inherit; display: grid; justify-items: center; gap: 4px; padding: 8px; border-radius: 16px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; transition: opacity 200ms, transform 200ms; }
.od-pic img { width: 100%; max-width: 140px; aspect-ratio: 1; object-fit: contain; border-radius: 12px; }
.od-pic b { font-size: 20px; }
.od-pic.is-out { opacity: 0.35; transform: scale(0.94); }
.od-pic.is-tried, .od-label.is-tried { animation: od-wobble 360ms ease; opacity: 0.6; }
.od-labels { display: grid; gap: 8px; margin-top: 14px; }
.od-label { font: inherit; font-size: 20px; font-weight: 800; padding: 12px; border-radius: 14px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; }
.od-label.is-right { border-color: #10B981; box-shadow: 0 0 0 4px #10B98133; }
.od-noimg { font-size: 22px; font-weight: 800; padding: 24px 0; }
@keyframes od-wobble { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@media (prefers-reduced-motion: reduce) { .od-pic.is-tried, .od-label.is-tried { animation: none; } }
`;
