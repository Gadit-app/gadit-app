"use client";

/**
 * Sound games before reading (משחקי צלילים, 2026-12-13, wave 3 of the
 * council's plan, from the Mehadedim scan's readiness pages). For a child
 * who cannot read yet: pictures and voice only. Four games behind one card:
 * the first sound, the last sound, a rhyme, and how many syllables (claps).
 *
 * Every question and every word is said aloud (the app's Hebrew voice, the
 * same as "קוראים בהברות"). Nothing turns red: a wrong picture says its own
 * word and the child tries again; after a second miss the answer glows.
 * The words and their sounds come from lib/play-content/sounds.ts.
 *
 * Every other interface language since 2026-12-24: the language's own bank
 * (lib/play-content/sounds-remote.ts), the same pictures, its own voice
 * (/api/tts in that language), and only the parts the language can play
 * (Japanese and Korean have no rhymes, Chinese no last sound).
 */
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { sfx } from "@/lib/game-sfx";
import { syllabify } from "@/lib/hebrew-syllables";
import { dirForLang } from "@/lib/play-engine";
import { soundModes, soundRounds, type SoundMode, type SoundRound, type SoundWord } from "@/lib/play-content/sounds";
import { ensureSounds, hasSounds } from "@/lib/play-content/sounds-remote";
import { useSpeech } from "./GameSyllables";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";
import SOUNDS_LANGS from "./sounds-langs.json";

const ROUNDS = 6;
type Copy = {
  title: string; desc: string; pick: string; modes: Record<SoundMode, string>;
  ask: Record<SoundMode, (w: string) => string>;
  right: Record<"first" | "last" | "rhyme", (a: string, b: string) => string>;
  sylls: (n: number) => string; hear: string;
};
const COPY: Record<string, Copy> = {
  he: {
    title: "משחקי צלילים",
    desc: "שומעים מילים ומחפשים צלילים: בהתחלה, בסוף, בחרוז ובמחיאות כפיים",
    pick: "מה משחקים?",
    modes: { first: "צליל פותח", last: "צליל סוגר", rhyme: "חרוזים", count: "כמה הברות?" },
    ask: {
      first: (w) => `מה מתחיל באותו צליל כמו ${w}?`,
      last: (w) => `מה נגמר באותו צליל כמו ${w}?`,
      rhyme: (w) => `מה מתחרז עם ${w}?`,
      count: (w) => `כמה הברות יש במילה ${w}? מוחאים כפיים וסופרים`,
    },
    right: {
      first: (a, b) => `המילים ${a} ו${b} מתחילות באותו צליל`,
      last: (a, b) => `המילים ${a} ו${b} נגמרות באותו צליל`,
      rhyme: (a, b) => `המילים ${a} ו${b} מתחרזות`,
    },
    sylls: (n) => (n === 1 ? "הברה אחת" : `${n} הברות`),
    hear: "לשמוע שוב",
  },
  en: {
    title: "Sound games",
    desc: "Hear words and look for sounds: at the start, at the end, in a rhyme and in claps",
    pick: "What shall we play?",
    modes: { first: "First sound", last: "Last sound", rhyme: "Rhymes", count: "How many syllables?" },
    ask: {
      first: (w) => `What starts with the same sound as ${w}?`,
      last: (w) => `What ends with the same sound as ${w}?`,
      rhyme: (w) => `What rhymes with ${w}?`,
      count: (w) => `How many syllables are in ${w}? Clap and count`,
    },
    right: {
      first: (a, b) => `${a} and ${b} start with the same sound`,
      last: (a, b) => `${a} and ${b} end with the same sound`,
      rhyme: (a, b) => `${a} and ${b} rhyme`,
    },
    sylls: (n) => (n === 1 ? "one syllable" : `${n} syllables`),
    hear: "Hear again",
  },
};
/** The other 39 interface languages (scripts/sound-games-copy.mjs, 2026-12-24); {w}, {a}, {b}, {n} are filled in. */
type CopyRow = Record<"title" | "desc" | "pick" | "modeFirst" | "modeLast" | "modeRhyme" | "modeCount" | "askFirst" | "askLast" | "askRhyme" | "askCount" | "rightFirst" | "rightLast" | "rightRhyme" | "hear", string> & { sylls: Record<string, string> };
const ROWS = SOUNDS_LANGS as Record<string, CopyRow>;
const fill = (s: string, v: Record<string, string>) => s.replace(/\{([a-z]+)\}/g, (m, k: string) => v[k] ?? m);
const built: Record<string, Copy> = {};
export const soundsCopy = (lang: string): Copy => {
  if (COPY[lang]) return COPY[lang];
  const r = ROWS[lang];
  if (!r) return COPY.en;
  let plural: Intl.PluralRules | null = null;
  try { plural = new Intl.PluralRules(lang); } catch { /* "other" below */ }
  return (built[lang] ??= {
    title: r.title, desc: r.desc, pick: r.pick, hear: r.hear,
    modes: { first: r.modeFirst, last: r.modeLast, rhyme: r.modeRhyme, count: r.modeCount },
    ask: { first: (w) => fill(r.askFirst, { w }), last: (w) => fill(r.askLast, { w }), rhyme: (w) => fill(r.askRhyme, { w }), count: (w) => fill(r.askCount, { w }) },
    right: { first: (a, b) => fill(r.rightFirst, { a, b }), last: (a, b) => fill(r.rightLast, { a, b }), rhyme: (a, b) => fill(r.rightRhyme, { a, b }) },
    sylls: (n) => fill(r.sylls[plural?.select(n) ?? "other"] ?? r.sylls.other, { n: String(n) }),
  });
};

const MODE_ICON: Record<SoundMode, string> = { first: "🔈", last: "🔚", rhyme: "🎵", count: "👏" };
/** The syllables of a word as said (Hebrew: split from its niqqud). */
const syllablesOf = (w: SoundWord, lang: string): string[] => (lang === "he" || !w.sy?.length ? syllabify(w.nq) : w.sy);

export function GameSounds({ onExit, lang, t }: { onExit: () => void; lang: string; t: PlayT }) {
  const c = soundsCopy(lang);
  const [mode, setMode] = useState<SoundMode | null>(null);
  // The bank of a language beyond Hebrew loads as a file (the card waits for it; this covers a direct link).
  const [ready, setReady] = useState(() => hasSounds(lang));
  useEffect(() => {
    if (ready) return;
    let alive = true;
    void ensureSounds(lang).then((ok) => { if (!alive) return; if (ok) setReady(true); else onExit(); });
    return () => { alive = false; };
  }, [lang, ready, onExit]);
  if (!ready) return <div className="wb-play-stage"><PlayHeader title={c.title} progress="" onExit={onExit} t={t} /></div>;
  if (!mode) {
    return (
      <div className="wb-play-stage">
        <style>{SG_CSS}</style>
        <PlayHeader title={c.title} progress="" onExit={onExit} t={t} />
        <div className="wb-play-question">
          <div className="wb-play-question-eyebrow">{c.pick}</div>
          <div className="sg-modes">
            {soundModes(lang).map((m) => (
              <button key={m} type="button" className="sg-mode" onClick={() => { sfx.tap(); setMode(m); }}>
                <span aria-hidden="true">{MODE_ICON[m]}</span>
                <b>{c.modes[m]}</b>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }
  return <SoundRounds key={mode} mode={mode} c={c} onExit={onExit} onPickAgain={() => setMode(null)} lang={lang} t={t} />;
}

function SoundRounds({ mode, c, onExit, onPickAgain, lang, t }: { mode: SoundMode; c: Copy; onExit: () => void; onPickAgain: () => void; lang: string; t: PlayT }) {
  const { user } = useAuth();
  const speech = useSpeech(lang);
  const dir = dirForLang(lang);
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => soundRounds(mode, ROUNDS, lang), [mode, seed, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pics, setPics] = useState<Record<string, string>>({});
  const [idx, setIdx] = useState(0);
  const [tries, setTries] = useState<Array<string | number>>([]);
  const [solved, setSolved] = useState(false);
  const [score, setScore] = useState(0);

  // The pictures of the session's words.
  useEffect(() => {
    if (!user || !rounds.length) return;
    let alive = true;
    const words = [...new Set(rounds.flatMap((r) => [r.target.en, ...(r.mode === "count" ? [] : r.options.map((o) => o.en))]))];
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

  const r: SoundRound | undefined = rounds[idx];
  const say = speech.speak;
  // Each round opens by saying the question, then the words of the pictures, one by one.
  useEffect(() => {
    if (!r) return;
    let alive = true;
    void (async () => {
      const ok = await say(c.ask[r.mode](r.target.nq));
      if (!alive || !ok || r.mode === "count") return;
      for (const o of r.options) { if (!alive) return; const done = await say(o.nq); if (!done) return; }
    })();
    return () => { alive = false; };
  }, [r, say, c]);
  const warm = speech.warm;
  useEffect(() => { const n = rounds[idx + 1]; if (n) warm([c.ask[n.mode](n.target.nq), ...(n.mode === "count" ? [] : n.options.map((o) => o.nq))]); }, [idx, rounds, warm, c]);

  if (!rounds.length || idx >= rounds.length) {
    return (
      <GameResult
        data={{ title: `${c.title}: ${c.modes[mode]}`, score, total: rounds.length }}
        onExit={onExit}
        onReplay={() => { setSeed((s) => s + 1); setIdx(0); setTries([]); setSolved(false); setScore(0); }}
        lang={lang}
        t={t}
      />
    );
  }
  const round = r as SoundRound;
  const pic = (en: string) => pics[en.toLowerCase()];
  const choose = (v: string | number, word?: string) => {
    if (solved || tries.includes(v)) return;
    if (v === round.answer) {
      sfx.correct();
      if (tries.length === 0) setScore((s) => s + 1);
      setSolved(true);
      if (round.mode === "count") void say(syllablesOf(round.target, lang).join(" · "));
      else if (word) void say(word);
      return;
    }
    sfx.tap();
    const next = [...tries, v];
    setTries(next);
    if (word) void say(word);
    if (next.length >= 2) setSolved(true); // the answer glows; nothing turns red
  };
  const next = () => { speech.stop(); setIdx((n) => n + 1); setTries([]); setSolved(false); };
  const rightLine = solved && round.mode !== "count"
    ? c.right[round.mode](round.target.w, round.options.find((o) => o.w === round.answer)?.w ?? "")
    : solved && round.mode === "count" ? `${syllablesOf(round.target, lang).join(" · ")}: ${c.sylls(round.answer)}` : "";

  return (
    <div className="wb-play-stage">
      <style>{SG_CSS}</style>
      <PlayHeader title={c.modes[mode]} progress={`${idx + 1}/${rounds.length}`} score={score} onExit={() => { speech.stop(); onPickAgain(); }} t={t} />
      <div className="wb-play-question">
        <div className="wb-play-question-eyebrow" dir={dir}>{c.ask[round.mode](round.target.w)}</div>
        <button type="button" className="sg-target" onClick={() => void say(c.ask[round.mode](round.target.nq))} aria-label={c.hear}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {pic(round.target.en) ? <img src={pic(round.target.en)} alt="" width={160} height={160} /> : <span className="sg-noimg">{round.target.nq}</span>}
          <b lang={lang}>{round.target.nq}</b>
          <span className="sg-speaker" aria-hidden="true">🔊</span>
        </button>
      </div>
      {round.mode === "count" ? (
        <div className="sg-claps">
          {round.options.map((n) => {
            const cls = `sg-clap${solved && n === round.answer ? " is-right" : ""}${tries.includes(n) ? " is-tried" : ""}`;
            return (
              <button key={n} type="button" className={cls} onClick={() => choose(n)} aria-label={String(n)}>
                <span aria-hidden="true">{"👏".repeat(n)}</span>
                <b>{n}</b>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="sg-options">
          {round.options.map((o) => {
            const cls = `sg-option${solved && o.w === round.answer ? " is-right" : ""}${tries.includes(o.w) ? " is-tried" : ""}${solved && o.w !== round.answer ? " is-dim" : ""}`;
            return (
              <button key={o.w} type="button" className={cls} onClick={() => choose(o.w, o.nq)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {pic(o.en) ? <img src={pic(o.en)} alt="" width={120} height={120} /> : <span className="sg-noimg">{o.nq}</span>}
                <b lang={lang}>{o.nq}</b>
              </button>
            );
          })}
        </div>
      )}
      {solved && (
        <>
          <div className="wb-play-explain" dir={dir} lang={lang}>{rightLine}</div>
          <button type="button" className="wb-play-next" onClick={next}>{idx + 1 >= rounds.length ? t.playFinish : t.playNext}</button>
        </>
      )}
    </div>
  );
}

const SG_CSS = `
.sg-modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 12px; }
.sg-mode { font: inherit; display: grid; justify-items: center; gap: 6px; padding: 18px 10px; border-radius: 18px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; }
.sg-mode span { font-size: 34px; }
.sg-mode b { font-size: 18px; }
.sg-target { font: inherit; display: grid; justify-items: center; gap: 6px; margin: 12px auto 0; padding: 10px 18px; border-radius: 18px; border: 2px solid #0a7472; background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; position: relative; }
.sg-target img { width: 160px; height: 160px; object-fit: contain; border-radius: 14px; }
.sg-target b { font-size: 26px; }
.sg-speaker { position: absolute; inset-inline-end: 8px; top: 6px; font-size: 18px; }
.sg-options { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-top: 16px; }
.sg-option { font: inherit; display: grid; justify-items: center; gap: 4px; padding: 8px 6px; border-radius: 16px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; transition: transform 150ms, opacity 150ms; }
.sg-option img { width: 100%; max-width: 120px; aspect-ratio: 1; object-fit: contain; border-radius: 12px; }
.sg-option b { font-size: 20px; }
.sg-option.is-right, .sg-clap.is-right { border-color: #10B981; box-shadow: 0 0 0 4px #10B98133; }
.sg-option.is-tried, .sg-clap.is-tried { animation: sg-wobble 360ms ease; opacity: 0.6; }
.sg-option.is-dim { opacity: 0.45; }
.sg-noimg { font-size: 22px; font-weight: 800; padding: 20px 0; }
.sg-claps { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 16px; }
.sg-clap { font: inherit; display: grid; justify-items: center; gap: 4px; padding: 12px 6px; border-radius: 16px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; }
.sg-clap span { font-size: 24px; letter-spacing: 2px; }
.sg-clap b { font-size: 22px; }
@keyframes sg-wobble { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@media (prefers-reduced-motion: reduce) { .sg-option.is-tried, .sg-clap.is-tried { animation: none; } }
`;
