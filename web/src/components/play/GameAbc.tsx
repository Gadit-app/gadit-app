"use client";

/**
 * Alphabet order (סדר האלף-בית, 2026-12-13, wave 4, from a teacher's lesson:
 * the order of the letters from א to ת and back, which letter comes after,
 * before and between; the first step to finding a word in a dictionary).
 * Ten rounds, easy to hard: three "after", three "before", two "between",
 * then sorting four letters from first to last, and four from last to first.
 *
 * Every question is said aloud with the letters' names, and every letter
 * tile says its name when tapped. Nothing turns red: a wrong tile wobbles and
 * dims, and after a second miss the answer glows (in a sort, the next tile
 * glows). The hint shows the whole alphabet with the asked letters lit; a
 * round scores only when solved at once and without the hint. The rounds
 * come from lib/play-content/abc.ts.
 *
 * Every other interface language with an alphabet (2026-12-25): its own
 * letters in its own order (lib/play-content/alphabets.ts; Japanese plays the
 * あいうえお order, Chinese has no game), its copy in abc-langs.json, and its
 * own voice. A lone Latin, Cyrillic or Greek letter is not said on a tap
 * there (the voice would read it as an English letter); the question and the
 * line after the answer, which hold the letters, are.
 */
import { useEffect, useMemo, useState } from "react";
import { sfx } from "@/lib/game-sfx";
import { dirForLang } from "@/lib/play-engine";
import { ABC, abcRounds, isPick, letterName, type AbcRound } from "@/lib/play-content/abc";
import { LETTER_TILES_SPEAK, alphabetFor, spokenLetter } from "@/lib/play-content/alphabets";
import { useSpeech } from "./GameSyllables";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";
import ABC_LANGS from "./abc-langs.json";

type Copy = {
  title: string; desc: string; dir: "rtl" | "ltr";
  after: (x: string) => string;
  before: (x: string) => string;
  between: (x: string, y: string) => string;
  sortUp: string; sortDown: string;
  hint: string; hear: string; alphabet: string;
  saidAfter: (x: string, a: string) => string;
  saidBefore: (x: string, a: string) => string;
  saidBetween: (x: string, y: string, a: string) => string;
  orderUp: (list: string) => string;
  orderDown: (list: string) => string;
};
const COPY: Record<string, Copy> = {
  he: {
    title: "סדר האלף-בית",
    desc: "איזו אות באה אחרי, לפני ובאמצע? ומסדרים אותיות לפי הסדר",
    dir: "rtl",
    after: (x) => `איזו אות באה אחרי ${x}?`,
    before: (x) => `איזו אות באה לפני ${x}?`,
    between: (x, y) => `איזו אות נמצאת בין ${x} לבין ${y}?`,
    sortUp: "סדרו את האותיות לפי סדר האלף-בית",
    sortDown: "עכשיו הפוך: סדרו את האותיות מהסוף להתחלה",
    hint: "רמז",
    hear: "לשמוע שוב",
    alphabet: "האלף-בית",
    saidAfter: (x, a) => `אחרי ${x} באה ${a}`,
    saidBefore: (x, a) => `לפני ${x} באה ${a}`,
    saidBetween: (x, y, a) => `בין ${x} לבין ${y} נמצאת ${a}`,
    orderUp: (list) => `הסדר: ${list}`,
    orderDown: (list) => `הסדר מהסוף: ${list}`,
  },
  en: {
    title: "Alphabet order",
    desc: "Which letter comes after, before and in between? Then put letters in order",
    dir: "ltr",
    after: (x) => `Which letter comes after ${x}?`,
    before: (x) => `Which letter comes before ${x}?`,
    between: (x, y) => `Which letter is between ${x} and ${y}?`,
    sortUp: "Put the letters in alphabet order",
    sortDown: "Now backwards: put the letters from the end to the start",
    hint: "Hint",
    hear: "Hear again",
    alphabet: "The alphabet",
    saidAfter: (x, a) => `After ${x} comes ${a}`,
    saidBefore: (x, a) => `Before ${x} comes ${a}`,
    saidBetween: (x, y, a) => `Between ${x} and ${y} is ${a}`,
    orderUp: (list) => `The order: ${list}`,
    orderDown: (list) => `From the end: ${list}`,
  },
};
type Row = Record<"title" | "desc" | "after" | "before" | "between" | "sortUp" | "sortDown" | "hint" | "hear" | "alphabet" | "saidAfter" | "saidBefore" | "saidBetween" | "orderUp" | "orderDown", string>;
const ROWS = ABC_LANGS as Record<string, Row>;
const fill = (s: string, v: Record<string, string>) => s.replace(/\{([a-z]+)\}/g, (m, k: string) => v[k] ?? m);
const built: Record<string, Copy> = {};
export const abcCopy = (lang: string): Copy => {
  if (COPY[lang]) return COPY[lang];
  const r = ROWS[lang];
  if (!r) return COPY.en;
  return (built[lang] ??= {
    title: r.title, desc: r.desc, dir: dirForLang(lang),
    after: (x) => fill(r.after, { x }), before: (x) => fill(r.before, { x }), between: (x, y) => fill(r.between, { x, y }),
    sortUp: r.sortUp, sortDown: r.sortDown, hint: r.hint, hear: r.hear, alphabet: r.alphabet,
    saidAfter: (x, a) => fill(r.saidAfter, { x, a }), saidBefore: (x, a) => fill(r.saidBefore, { x, a }), saidBetween: (x, y, a) => fill(r.saidBetween, { x, y, a }),
    orderUp: (list) => fill(r.orderUp, { list }), orderDown: (list) => fill(r.orderDown, { list }),
  });
};
/** Alphabet order plays in `lang`: Hebrew, and every language with an alphabet and its own copy (not Chinese). */
export const abcOpen = (lang: string): boolean => lang === "he" || (!!alphabetFor(lang) && (lang === "en" || !!ROWS[lang]));
/** Two or three letters that are one letter (CH, DZS, NG): a smaller size on a tile. */
const isLong = (l: string) => (l.match(/\p{Lu}/gu) ?? []).length >= 2;

/** The question, with the letters as `name` gives them (the glyph on screen, the name aloud). */
function askLine(c: Copy, r: AbcRound, name: (l: string) => string): string {
  switch (r.kind) {
    case "after": return c.after(name(r.asked[0]));
    case "before": return c.before(name(r.asked[0]));
    case "between": return c.between(name(r.asked[0]), name(r.asked[1]));
    case "sortUp": return c.sortUp;
    case "sortDown": return c.sortDown;
  }
}
/** The line after a round is solved: "אחרי ג באה ד", "הסדר: ב, ג, ד, ה". */
function explainLine(c: Copy, r: AbcRound, name: (l: string) => string): string {
  switch (r.kind) {
    case "after": return c.saidAfter(name(r.asked[0]), name(r.answer));
    case "before": return c.saidBefore(name(r.asked[0]), name(r.answer));
    case "between": return c.saidBetween(name(r.asked[0]), name(r.asked[1]), name(r.answer));
    case "sortUp": return c.orderUp(r.answer.map(name).join(", "));
    case "sortDown": return c.orderDown(r.answer.map(name).join(", "));
  }
}
const glyph = (l: string) => l;
const roundLetters = (r: AbcRound): string[] => (isPick(r) ? [...r.asked, ...r.options] : r.letters);

export function GameAbc({ onExit, lang, t }: { onExit: () => void; lang: string; t: PlayT }) {
  const c = abcCopy(lang);
  // Hebrew exactly as before; another language: its alphabet, its voice, its letter names where it has them.
  const he = lang === "he";
  const abc = useMemo(() => (he ? ABC : alphabetFor(lang) ?? ABC), [he, lang]);
  const name = useMemo(() => (he ? letterName : (l: string) => spokenLetter(lang, l)), [he, lang]);
  const tilesSpeak = he || LETTER_TILES_SPEAK.has(lang);
  const tx: { dir: "rtl" | "ltr"; lang: string } = he ? { dir: "rtl", lang: "he" } : { dir: c.dir, lang };
  const speech = useSpeech(he ? "he" : lang, { inLang: !he });
  const say = speech.speak;
  const warm = speech.warm;
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => (he ? abcRounds() : abcRounds(Math.random, abc)), [seed, he, abc]); // eslint-disable-line react-hooks/exhaustive-deps
  const [idx, setIdx] = useState(0);
  const [tries, setTries] = useState<string[]>([]); // a question: the wrong letters tapped
  const [placed, setPlaced] = useState<string[]>([]); // a sort: the letters in the row so far
  const [misses, setMisses] = useState(0); // a sort: wrong taps
  const [shake, setShake] = useState<{ l: string; n: number } | null>(null);
  const [hint, setHint] = useState(false);
  const [solved, setSolved] = useState(false);
  const [score, setScore] = useState(0);

  const r: AbcRound | undefined = rounds[idx];
  useEffect(() => { if (r) void say(askLine(c, r, name)); }, [r, say, c, name]);
  // The round's letter names and its closing line, and the next question, are fetched ahead.
  useEffect(() => {
    const cur = rounds[idx];
    const nxt = rounds[idx + 1];
    const texts: string[] = [];
    if (cur) texts.push(...(tilesSpeak ? roundLetters(cur).map(name) : []), explainLine(c, cur, name));
    if (nxt) texts.push(askLine(c, nxt, name));
    warm(texts);
  }, [idx, rounds, warm, c, name, tilesSpeak]);

  const reset = () => { setTries([]); setPlaced([]); setMisses(0); setShake(null); setHint(false); setSolved(false); };
  if (!r) {
    return (
      <GameResult
        data={{ title: c.title, score, total: rounds.length }}
        onExit={onExit}
        onReplay={() => { setSeed((s) => s + 1); setIdx(0); reset(); setScore(0); }}
        lang={lang}
        t={t}
      />
    );
  }

  const sayName = (l: string) => { if (tilesSpeak) void say(name(l)); };
  /** Says `a`, then `b` when `a` was heard to the end. */
  const sayThen = (a: string, b: string) => { void (async () => { if (await say(a)) await say(b); })(); };
  /** The letter's name and then `b`; where a lone letter is not said, `b` alone. */
  const sayLetterThen = (l: string, b: string) => { if (tilesSpeak) sayThen(name(l), b); else void say(b); };
  const spokenExplain = explainLine(c, r, name);

  const choose = (l: string) => {
    if (!isPick(r)) return;
    if (solved || tries.includes(l)) { sayName(l); return; }
    if (l === r.answer) {
      sfx.correct();
      if (tries.length === 0 && !hint) setScore((s) => s + 1);
      setSolved(true);
      void say(spokenExplain);
      return;
    }
    sfx.tap();
    const next = [...tries, l];
    setTries(next);
    // After a second miss the answer glows and is said.
    if (next.length >= 2) { setSolved(true); sayLetterThen(l, spokenExplain); }
    else sayName(l);
  };

  const place = (l: string) => {
    if (isPick(r) || solved || placed.includes(l)) return;
    const want = r.answer[placed.length];
    if (l === want) {
      const row = [...placed, l];
      setPlaced(row);
      if (row.length === r.answer.length) {
        sfx.correct();
        if (misses === 0 && !hint) setScore((s) => s + 1);
        setSolved(true);
        sayLetterThen(l, spokenExplain);
      } else {
        sfx.letter(row.length - 1);
        sayName(l);
      }
      return;
    }
    // A wrong tile wobbles and stays where it is.
    sfx.tap();
    sayName(l);
    setMisses((m) => m + 1);
    setShake((s) => ({ l, n: (s?.n ?? 0) + 1 }));
  };

  const openHint = () => { sfx.tap(); setHint(true); };
  const next = () => { speech.stop(); setIdx((n) => n + 1); reset(); };
  const lit = new Set(isPick(r) ? r.asked : r.letters);
  // A hyphen that never breaks: "האלף-בית" stays on one line (the voice still gets the plain hyphen).
  const askText = askLine(c, r, glyph).replace(/-/g, "\u2011");

  return (
    <div className="wb-play-stage">
      <style>{AB_CSS}</style>
      <PlayHeader title={c.title} progress={`${idx + 1}/${rounds.length}`} score={score} onExit={() => { speech.stop(); onExit(); }} t={t} />
      <div className="wb-play-question">
        <button type="button" className="ab-ask" dir={c.dir} onClick={() => void say(askLine(c, r, name))} title={c.hear}>
          <span aria-hidden="true">🔊</span> <span>{askText}</span>
        </button>
        {isPick(r) ? (
          // The question as a picture: the asked letters with an empty place for the answer.
          <div className="ab-row" {...tx}>
            {(r.kind === "after" ? [r.asked[0], "?"] : r.kind === "before" ? ["?", r.asked[0]] : [r.asked[0], "?", r.asked[1]]).map((l, i) =>
              l === "?" ? (
                <span key={`gap${i}`} className={`ab-cell is-gap${solved ? " is-right" : ""}${solved && !he && isLong(r.answer) ? " is-long" : ""}`}>{solved ? r.answer : "?"}</span>
              ) : (
                <button key={l} type="button" className={`ab-cell${!he && isLong(l) ? " is-long" : ""}`} onClick={() => sayName(l)}>{l}</button>
              ),
            )}
          </div>
        ) : (
          <div className={`ab-slots${solved ? " is-done" : ""}`} {...tx}>
            {r.answer.map((_, i) => {
              const l = placed[i];
              return l
                ? <button key={i} type="button" className={`ab-slot is-full${!he && isLong(l) ? " is-long" : ""}`} onClick={() => sayName(l)}>{l}</button>
                : <span key={i} className="ab-slot" aria-hidden="true" />;
            })}
          </div>
        )}
      </div>

      {!solved && !hint && (
        <div className="ab-tools">
          <button type="button" className="ab-hint-btn" dir={c.dir} onClick={openHint}>💡 {c.hint}</button>
        </div>
      )}
      {hint && (
        <div
          className={he ? "ab-strip" : "ab-strip is-wide"}
          {...tx}
          role="group"
          aria-label={c.alphabet}
          // Another alphabet: as many columns as make even rows of at most 12.
          style={he ? undefined : { gridTemplateColumns: `repeat(${Math.ceil(abc.length / Math.ceil(abc.length / 12))}, minmax(0, 1fr))` }}
        >
          {abc.map((l) => (
            <button key={l} type="button" className={[lit.has(l) ? "is-on" : "", !he && isLong(l) ? "is-long" : ""].filter(Boolean).join(" ") || undefined} onClick={() => sayName(l)}>{l}</button>
          ))}
        </div>
      )}

      <div className="ab-tiles" {...tx}>
        {isPick(r)
          ? r.options.map((l) => {
              const cls = `ab-tile${solved && l === r.answer ? " is-right" : ""}${tries.includes(l) ? " is-tried" : ""}${solved && l !== r.answer ? " is-dim" : ""}${!he && isLong(l) ? " is-long" : ""}`;
              return <button key={l} type="button" className={cls} onClick={() => choose(l)}>{l}</button>;
            })
          : r.letters.map((l) => {
              const shaking = shake?.l === l;
              const glow = !solved && misses >= 2 && l === r.answer[placed.length];
              const cls = `ab-tile${placed.includes(l) ? " is-placed" : ""}${glow ? " is-glow" : ""}${shaking ? " is-shake" : ""}${!he && isLong(l) ? " is-long" : ""}`;
              // A new key on each miss starts the wobble again.
              return <button key={shaking ? `${l}:${shake.n}` : l} type="button" className={cls} onClick={() => place(l)} tabIndex={placed.includes(l) ? -1 : undefined}>{l}</button>;
            })}
      </div>

      {solved && (
        <>
          <div className="wb-play-explain" {...tx}>{explainLine(c, r, glyph)}</div>
          <button type="button" className="wb-play-next" onClick={next}>{idx + 1 >= rounds.length ? t.playFinish : t.playNext}</button>
        </>
      )}
    </div>
  );
}

const AB_CSS = `
.ab-ask { font: inherit; display: inline-flex; align-items: center; gap: 6px; padding: 0; background: none; border: 0; cursor: pointer; font-size: 20px; font-weight: 800; line-height: 1.35; color: var(--wb-ink, #0f172a); }
.ab-row { display: flex; justify-content: center; gap: 8px; margin-top: 14px; }
.ab-cell { font: inherit; width: 64px; height: 72px; padding: 0; display: grid; place-items: center; font-size: 44px; font-weight: 800; line-height: 1; border-radius: 14px; border: 2px solid #0a7472; background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; }
.ab-cell.is-gap { border-style: dashed; border-color: var(--wb-border, #e5e7eb); color: var(--wb-ink-soft, #64748b); cursor: default; }
.ab-cell.is-gap.is-right { border-style: solid; border-color: #10B981; box-shadow: 0 0 0 4px #10B98133; color: var(--wb-ink, #0f172a); }
.ab-tools { display: flex; justify-content: center; margin-top: 12px; }
.ab-hint-btn { font: inherit; font-size: 15px; font-weight: 700; min-height: 40px; padding: 6px 18px; border-radius: 999px; border: 1.5px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; }
.ab-strip { display: grid; grid-template-columns: repeat(11, minmax(0, 1fr)); gap: 4px; margin-top: 12px; }
.ab-strip button { font: inherit; font-size: 20px; font-weight: 600; line-height: 1; padding: 7px 0; border-radius: 8px; border: 1.5px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; }
.ab-strip button.is-on { font-weight: 800; border-color: #0a7472; background: #0EA5A522; box-shadow: 0 0 0 2px #0EA5A533; }
.ab-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-top: 16px; }
.ab-tile { font: inherit; min-height: 76px; padding: 0; display: grid; place-items: center; font-size: 44px; font-weight: 800; line-height: 1; border-radius: 16px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; transition: opacity 200ms, transform 150ms; }
.ab-tile:active { transform: scale(0.96); }
.ab-tile.is-right, .ab-tile.is-glow { border-color: #10B981; box-shadow: 0 0 0 4px #10B98133; }
.ab-tile.is-tried { animation: ab-wobble 360ms ease; opacity: 0.6; }
.ab-tile.is-shake { animation: ab-wobble 360ms ease; }
.ab-tile.is-dim { opacity: 0.45; }
.ab-tile.is-placed { visibility: hidden; }
.ab-slots { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-top: 14px; }
.ab-slot { font: inherit; min-height: 76px; padding: 0; display: grid; place-items: center; font-size: 44px; font-weight: 800; line-height: 1; border-radius: 16px; border: 2px dashed var(--wb-border, #cbd5e1); background: none; color: var(--wb-ink, #0f172a); }
.ab-slot.is-full { border-style: solid; border-color: #0a7472; background: var(--surface, #fff); cursor: pointer; animation: ab-pop 220ms ease; }
.ab-slots.is-done .ab-slot { border-color: #10B981; box-shadow: 0 0 0 4px #10B98133; }
@keyframes ab-wobble { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@keyframes ab-pop { from { transform: scale(0.85); opacity: 0.4; } to { transform: scale(1); opacity: 1; } }
/* Another alphabet (2026-12-25): up to 12 letters a row, and a letter of two or three (CH, DZS) a size smaller. */
.ab-strip.is-wide button { font-size: 17px; }
.ab-strip.is-wide button.is-long { font-size: 12px; }
.ab-tile.is-long, .ab-slot.is-long, .ab-cell.is-long { font-size: 28px; }
@media (prefers-reduced-motion: reduce) { .ab-tile, .ab-slot, .ab-cell { transition: none; animation: none !important; } }
`;
