"use client";

/**
 * Guide words (מילים מנחות, 2026-12-13, wave 4, from a teacher's lesson on
 * using a dictionary). Nine rounds, rising: which of two words comes first in
 * the dictionary (the first letter decides, then the second, then the third);
 * a dictionary page with its two guide words, and is the word before it, on
 * it, or after it; then four words to put in order. Every question is said
 * aloud and every word says itself when tapped. Nothing turns red: a wrong tap
 * wobbles and dims, and after a second miss the answer glows. The rounds come
 * from lib/play-content/guide-words.ts.
 */
import { useEffect, useMemo, useState } from "react";
import { sfx } from "@/lib/game-sfx";
import { dirForLang } from "@/lib/play-engine";
import { guideRounds, wordLetters, type GuideRound, type GuideWord, type PageOutcome } from "@/lib/play-content/guide-words";
import { ensureSounds, hasGuide } from "@/lib/play-content/sounds-remote";
import { useSpeech } from "./GameSyllables";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";
import GUIDE_LANGS from "./guide-langs.json";

type Copy = {
  title: string;
  desc: string;
  /** Shown above the two words. */
  askFirst: string;
  /** Said as the two-word round opens (the words with niqqud). */
  sayFirst: (a: string, b: string) => string;
  /** Which letter decided: the first, the second, the third. */
  lead: [string, string, string];
  why: (lead: string, earlyLetter: string, lateLetter: string, early: string, late: string) => string;
  askWhere: (word: string) => string;
  pageName: string;
  firstOnPage: string;
  lastOnPage: string;
  outcome: Record<PageOutcome, string>;
  whyHere: (word: string, first: string, last: string) => string;
  whyBefore: (word: string, first: string) => string;
  whyAfter: (word: string, last: string) => string;
  askSort: string;
  sortHint: string;
  sortDone: (words: string[]) => string;
};
const COPY: Record<string, Copy> = {
  he: {
    title: "מילים מנחות",
    desc: "איזו מילה באה קודם במילון, ובאיזה עמוד מחפשים אותה",
    askFirst: "איזו מילה תבוא קודם במילון?",
    sayFirst: (a, b) => `איזו מילה תבוא קודם במילון, ${a} או ${b}?`,
    lead: ["האות הראשונה מחליטה", "האות השנייה מחליטה", "האות השלישית מחליטה"],
    why: (lead, la, lb, a, b) => `${lead}: ${la} באה לפני ${lb}, ולכן המילה ${a} באה לפני ${b}`,
    askWhere: (x) => `איפה נמצאת המילה ${x}?`,
    pageName: "עמוד במילון",
    firstOnPage: "הראשונה בעמוד",
    lastOnPage: "האחרונה בעמוד",
    outcome: { before: "בעמוד שלפני", here: "בעמוד הזה", after: "בעמוד שאחרי" },
    whyHere: (x, a, b) => `המילה ${x} באה אחרי ${a} ולפני ${b}, ולכן היא בעמוד הזה`,
    whyBefore: (x, a) => `המילה ${x} באה לפני ${a}, ולכן היא בעמוד שלפני`,
    whyAfter: (x, b) => `המילה ${x} באה אחרי ${b}, ולכן היא בעמוד שאחרי`,
    askSort: "סדרו את המילים לפי הסדר במילון",
    sortHint: "לחצו על המילים מהראשונה עד האחרונה",
    sortDone: (ws) => `זה הסדר במילון: ${ws.join(", ")}`,
  },
  en: {
    title: "Guide words",
    desc: "Which word comes first in the dictionary, and on which page to look for it",
    askFirst: "Which word comes first in the dictionary?",
    sayFirst: (a, b) => `Which word comes first in the dictionary, ${a} or ${b}?`,
    lead: ["The first letter decides", "The second letter decides", "The third letter decides"],
    why: (lead, la, lb, a, b) => `${lead}: ${la} comes before ${lb}, so ${a} comes before ${b}`,
    askWhere: (x) => `Where is the word ${x}?`,
    pageName: "A dictionary page",
    firstOnPage: "First on the page",
    lastOnPage: "Last on the page",
    outcome: { before: "On the page before", here: "On this page", after: "On the page after" },
    whyHere: (x, a, b) => `${x} comes after ${a} and before ${b}, so it is on this page`,
    whyBefore: (x, a) => `${x} comes before ${a}, so it is on the page before`,
    whyAfter: (x, b) => `${x} comes after ${b}, so it is on the page after`,
    askSort: "Put the words in dictionary order",
    sortHint: "Tap the words from the first to the last",
    sortDone: (ws) => `This is the dictionary order: ${ws.join(", ")}`,
  },
};
/** The other 39 interface languages (scripts/sound-games-copy.mjs, 2026-12-24): {a}, {b}, {x}, {y}, {lead}, {list} are filled in. */
type CopyRow = Record<"title" | "desc" | "askFirst" | "sayFirst" | "lead1" | "lead2" | "lead3" | "why" | "askWhere" | "pageName" | "firstOnPage" | "lastOnPage" | "before" | "here" | "after" | "whyHere" | "whyBefore" | "whyAfter" | "askSort" | "sortHint" | "sortDone", string>;
const ROWS = GUIDE_LANGS as Record<string, CopyRow>;
const fill = (s: string, v: Record<string, string>) => s.replace(/\{([a-z]+)\}/g, (m, k: string) => v[k] ?? m);
const built: Record<string, Copy> = {};
export const guideCopy = (lang: string): Copy => {
  if (COPY[lang]) return COPY[lang];
  const r = ROWS[lang];
  if (!r) return COPY.en;
  const comma = lang === "ar" || lang === "fa" ? "، " : lang === "am" ? "፣ " : ", ";
  return (built[lang] ??= {
    title: r.title, desc: r.desc, askFirst: r.askFirst, pageName: r.pageName, firstOnPage: r.firstOnPage, lastOnPage: r.lastOnPage, askSort: r.askSort, sortHint: r.sortHint,
    sayFirst: (a, b) => fill(r.sayFirst, { a, b }),
    lead: [r.lead1, r.lead2, r.lead3],
    why: (lead, x, y, a, b) => fill(r.why, { lead, x, y, a, b }),
    askWhere: (x) => fill(r.askWhere, { x }),
    outcome: { before: r.before, here: r.here, after: r.after },
    whyHere: (x, a, b) => fill(r.whyHere, { x, a, b }),
    whyBefore: (x, a) => fill(r.whyBefore, { x, a }),
    whyAfter: (x, b) => fill(r.whyAfter, { x, b }),
    sortDone: (ws) => fill(r.sortDone, { list: ws.join(comma) }),
  });
};

const OUTCOMES: PageOutcome[] = ["before", "here", "after"];
/** What the voice says as a round opens: the words inside it with niqqud. */
const spokenAsk = (r: GuideRound, c: Copy) => (r.kind === "first" ? c.sayFirst(r.options[0].nq, r.options[1].nq) : r.kind === "page" ? c.askWhere(r.target.nq) : c.askSort);
const shownAsk = (r: GuideRound, c: Copy) => (r.kind === "first" ? c.askFirst : r.kind === "page" ? c.askWhere(r.target.w) : c.askSort);

/** Letters joined into one shape (Arabic, Persian): a mark inside the word would break the joins, so the word stays whole. */
const JOINED = new Set(["ar", "fa"]);
/** A word with the letter that decided marked. */
function Marked({ w, at, lang }: { w: string; at: number; lang: string }) {
  if (JOINED.has(lang)) return <>{w}</>;
  const g = wordLetters(w, lang);
  return <>{g.slice(0, at).join("")}<span className="gw-key">{g[at]}</span>{g.slice(at + 1).join("")}</>;
}

/** The bank of a language beyond Hebrew loads as a file first (the card waits for it; this covers a direct link). */
export function GameGuideWords({ onExit, lang, t }: { onExit: () => void; lang: string; t: PlayT }) {
  const [ready, setReady] = useState(() => hasGuide(lang));
  useEffect(() => {
    if (ready) return;
    let alive = true;
    void ensureSounds(lang).then((ok) => { if (!alive) return; if (ok && hasGuide(lang)) setReady(true); else onExit(); });
    return () => { alive = false; };
  }, [lang, ready, onExit]);
  if (!ready) return <div className="wb-play-stage"><PlayHeader title={guideCopy(lang).title} progress="" onExit={onExit} t={t} /></div>;
  return <GuideSession onExit={onExit} lang={lang} t={t} />;
}

function GuideSession({ onExit, lang, t }: { onExit: () => void; lang: string; t: PlayT }) {
  const c = guideCopy(lang);
  const dir = dirForLang(lang);
  const speech = useSpeech(lang);
  const say = speech.speak;
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => guideRounds(Math.random, lang), [seed, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const [idx, setIdx] = useState(0);
  const [tries, setTries] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [score, setScore] = useState(0);
  // The sort round: the words placed so far, the misses, and the word that wobbles now.
  const [placed, setPlaced] = useState<string[]>([]);
  const [misses, setMisses] = useState(0);
  const [shake, setShake] = useState<{ w: string; n: number } | null>(null);

  const r = rounds[idx];
  useEffect(() => { if (r) void say(spokenAsk(r, c)); }, [r, say, c]);

  const reset = () => { setTries([]); setSolved(false); setPlaced([]); setMisses(0); setShake(null); };
  if (!r) {
    return (
      <GameResult
        data={{ title: c.title, score, total: rounds.length }}
        onExit={onExit}
        onReplay={() => { setSeed((s) => s + 1); setIdx(0); setScore(0); reset(); }}
        lang={lang}
        t={t}
      />
    );
  }

  // Two words or a page: a round counts when it is solved with no wrong tap.
  const choose = (v: string, spoken: string, answer: string, answerSpoken: string) => {
    if (solved || tries.includes(v)) return;
    void say(spoken);
    if (v === answer) {
      sfx.correct();
      if (tries.length === 0) setScore((s) => s + 1);
      setSolved(true);
      return;
    }
    sfx.tap();
    const next = [...tries, v];
    setTries(next);
    // After a second miss the answer is shown, and said.
    if (next.length >= 2) { setSolved(true); void say(answerSpoken); }
  };

  // The sort: the right next word moves into its slot; any other wobbles and stays.
  const tapSort = (wd: GuideWord) => {
    if (r.kind !== "sort" || solved || placed.includes(wd.w)) return;
    void say(wd.nq);
    if (wd.w === r.order[placed.length]) {
      const now = [...placed, wd.w];
      setPlaced(now);
      if (now.length < r.order.length) { sfx.letter(now.length - 1); return; }
      sfx.correct();
      if (misses === 0) setScore((s) => s + 1);
      setSolved(true);
      return;
    }
    sfx.tap();
    setMisses((m) => m + 1);
    setShake((s) => ({ w: wd.w, n: (s?.n ?? 0) + 1 }));
  };

  const next = () => { speech.stop(); setIdx((n) => n + 1); reset(); };
  const hint = r.kind === "sort" && !solved && misses >= 2 ? r.order[placed.length] : null;

  let explain = "";
  if (r.kind === "first") explain = c.why(c.lead[r.at],r.letters[0], r.letters[1], r.answer, r.later);
  else if (r.kind === "page") explain = r.answer === "here" ? c.whyHere(r.target.w, r.first.w, r.last.w) : r.answer === "before" ? c.whyBefore(r.target.w, r.first.w) : c.whyAfter(r.target.w, r.last.w);
  else explain = c.sortDone(r.order);

  return (
    <div className="wb-play-stage">
      <style>{GW_CSS}</style>
      <PlayHeader title={c.title} progress={`${idx + 1}/${rounds.length}`} score={score} onExit={() => { speech.stop(); onExit(); }} t={t} />
      <div className="wb-play-question gw-q">
        <button type="button" className="gw-ask" dir={dir} onClick={() => void say(spokenAsk(r, c))}>🔊 {shownAsk(r, c)}</button>
        {r.kind === "page" && (
          <div>
            <button type="button" className="gw-target" lang={lang} dir={dir} onClick={() => void say(r.target.nq)}>{r.target.w}</button>
          </div>
        )}
        {r.kind === "sort" && <div className="gw-sub" dir={dir}>{c.sortHint}</div>}
      </div>

      {r.kind === "first" && (
        <div className="gw-two" dir={dir}>
          {r.options.map((o) => {
            const cls = `gw-word${solved && o.w === r.answer ? " is-right" : ""}${tries.includes(o.w) ? " is-tried" : ""}`;
            const early = r.options.find((x) => x.w === r.answer) ?? r.options[0];
            return (
              <button key={o.w} type="button" className={cls} lang={lang} onClick={() => (solved ? void say(o.nq) : choose(o.w, o.nq, r.answer, early.nq))}>
                {solved ? <Marked w={o.w} at={r.at} lang={lang} /> : o.w}
              </button>
            );
          })}
        </div>
      )}

      {r.kind === "page" && (
        <>
          <div className="gw-page" dir={dir} lang={lang} role="group" aria-label={c.pageName}>
            <div className="gw-page-head">
              <button type="button" className="gw-guide" onClick={() => void say(r.first.nq)}>
                <b>{r.first.w}</b>
                <small dir={dir}>{c.firstOnPage}</small>
              </button>
              <button type="button" className="gw-guide" onClick={() => void say(r.last.nq)}>
                <b>{r.last.w}</b>
                <small dir={dir}>{c.lastOnPage}</small>
              </button>
            </div>
            <div className="gw-lines" aria-hidden="true">
              <i /><i />
              {solved && r.answer === "here" ? <span className="gw-entry">{r.target.w}</span> : <i />}
              <i /><i />
            </div>
          </div>
          {/* The page before stands where a book of this language turns back: on the right in Hebrew, on the left in English. */}
          <div className="gw-three" dir={dir}>
            {OUTCOMES.map((o) => (
              <button
                key={o}
                type="button"
                className={`gw-ans${solved && o === r.answer ? " is-right" : ""}${tries.includes(o) ? " is-tried" : ""}`}
                dir={dir}
                onClick={() => choose(o, c.outcome[o], r.answer, c.outcome[r.answer])}
              >
                {c.outcome[o]}
              </button>
            ))}
          </div>
        </>
      )}

      {r.kind === "sort" && (
        <>
          <div className="gw-slots" dir={dir}>
            {r.order.map((_, i) => (
              <div key={i} className={`gw-slot${placed[i] ? " is-filled" : ""}`}>
                <span className="gw-num">{i + 1}</span>
                {placed[i] && <b lang={lang}>{placed[i]}</b>}
              </div>
            ))}
          </div>
          <div className="gw-pool" dir={dir}>
            {r.words.map((wd) => {
              const isPlaced = placed.includes(wd.w);
              const shaking = shake?.w === wd.w;
              const cls = `gw-chip${isPlaced ? " is-placed" : ""}${hint === wd.w ? " is-hint" : ""}${shaking ? " is-shake" : ""}`;
              return (
                // A new key on each miss starts the wobble again.
                <button key={`${wd.w}-${shaking ? shake.n : 0}`} type="button" className={cls} lang={lang} disabled={isPlaced} aria-hidden={isPlaced || undefined} onClick={() => tapSort(wd)}>
                  {wd.w}
                </button>
              );
            })}
          </div>
        </>
      )}

      {solved && (
        <>
          <div className="wb-play-explain" dir={dir} lang={lang}>{explain}</div>
          <button type="button" className="wb-play-next" onClick={next}>{idx + 1 >= rounds.length ? t.playFinish : t.playNext}</button>
        </>
      )}
    </div>
  );
}

const GW_CSS = `
.gw-q { padding: 16px 14px; }
.gw-ask { font: inherit; font-size: 20px; font-weight: 800; line-height: 1.35; padding: 4px 8px; border: 0; border-radius: 10px; background: none; color: var(--wb-ink, #0f172a); cursor: pointer; }
.gw-ask:focus-visible, .gw-target:focus-visible, .gw-word:focus-visible, .gw-guide:focus-visible, .gw-ans:focus-visible, .gw-chip:focus-visible { outline: 3px solid #0EA5A5; outline-offset: 2px; }
.gw-sub { margin-top: 6px; font-size: 15px; color: var(--wb-ink-soft, #475569); }
.gw-target { font: inherit; margin-top: 10px; min-height: 56px; padding: 4px 24px; font-size: 34px; font-weight: 800; border-radius: 14px; border: 2px dashed #0EA5A5; background: rgba(14, 165, 165, 0.06); color: var(--wb-ink, #0f172a); cursor: pointer; }
.gw-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 14px; }
.gw-word { font: inherit; min-height: 96px; padding: 12px 8px; font-size: 34px; font-weight: 800; border-radius: 18px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; transition: opacity 200ms, box-shadow 200ms, border-color 200ms; }
.gw-key { padding: 0 3px; border-radius: 6px; background: #FEF3C7; color: #B45309; }
.gw-word.is-right, .gw-ans.is-right { border-color: #10B981; box-shadow: 0 0 0 4px #10B98133; }
.gw-word.is-tried, .gw-ans.is-tried { animation: gw-wobble 360ms ease; opacity: 0.6; }
.gw-page { margin: 14px auto 0; max-width: 380px; padding: 12px 12px 16px; border-radius: 6px 6px 14px 14px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); box-shadow: 5px 5px 0 -2px var(--surface, #fff), 5px 5px 0 0 var(--wb-border, #e5e7eb), 0 8px 18px -12px rgba(15, 23, 42, 0.4); }
.gw-page-head { display: flex; justify-content: space-between; align-items: stretch; gap: 10px; padding-bottom: 10px; border-bottom: 2px solid var(--wb-border, #e5e7eb); }
.gw-guide { font: inherit; flex: 1 1 0; min-width: 0; display: grid; justify-items: center; gap: 2px; padding: 8px 6px; border: 0; border-radius: 12px; background: rgba(14, 165, 165, 0.08); color: var(--wb-ink, #0f172a); cursor: pointer; }
.gw-guide b { font-size: 26px; font-weight: 800; line-height: 1.2; }
.gw-guide small { font-size: 13px; font-weight: 700; color: var(--wb-ink-soft, #475569); }
.gw-lines { display: grid; gap: 10px; margin-top: 12px; }
.gw-lines i { display: block; height: 7px; border-radius: 4px; background: var(--wb-border, #e5e7eb); opacity: 0.7; }
.gw-lines i:nth-child(2n) { width: 76%; }
.gw-entry { justify-self: center; padding: 0 12px; font-size: 22px; font-weight: 800; border-radius: 8px; background: #FEF3C7; color: #92400E; animation: gw-pop 240ms ease; }
.gw-three { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 14px; }
.gw-ans { font: inherit; min-height: 64px; padding: 8px 4px; font-size: 17px; font-weight: 800; line-height: 1.2; border-radius: 14px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; transition: opacity 200ms, box-shadow 200ms, border-color 200ms; }
.gw-slots { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin-top: 14px; }
.gw-slot { position: relative; display: grid; place-items: center; min-height: 66px; padding: 18px 2px 8px; border-radius: 12px; border: 2px dashed var(--wb-border, #cbd5e1); }
.gw-slot.is-filled { border-style: solid; border-color: #10B981; background: rgba(16, 185, 129, 0.06); }
.gw-num { position: absolute; top: 3px; inset-inline-start: 7px; font-size: 13px; font-weight: 800; color: var(--wb-ink-soft, #64748b); }
.gw-slot b { font-size: 18px; font-weight: 800; color: var(--wb-ink, #0f172a); overflow-wrap: anywhere; animation: gw-pop 220ms ease; }
.gw-pool { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 14px; }
.gw-chip { font: inherit; min-height: 68px; padding: 8px; font-size: 28px; font-weight: 800; border-radius: 16px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; }
.gw-chip.is-placed { visibility: hidden; }
.gw-chip.is-shake { animation: gw-wobble 360ms ease; }
.gw-chip.is-hint { border-color: #10B981; box-shadow: 0 0 0 4px #10B98133; animation: gw-glow 1.2s ease-in-out infinite; }
@keyframes gw-wobble { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@keyframes gw-pop { from { transform: scale(0.6); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes gw-glow { 50% { box-shadow: 0 0 0 8px #10B98122; } }
@media (prefers-reduced-motion: reduce) {
  .gw-word.is-tried, .gw-ans.is-tried, .gw-chip.is-shake, .gw-chip.is-hint, .gw-slot b, .gw-entry { animation: none; }
  .gw-word, .gw-ans { transition: none; }
}
`;
