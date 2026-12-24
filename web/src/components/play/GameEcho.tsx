"use client";

/**
 * Sequence memory (זוכרים את הרצף, game id "echo", 2026-12-13, wave 5, from a
 * teacher's lesson on duplication, שכפול: the child repeats exactly what they
 * see and hear, and a daily memory sequence is the first exercise).
 *
 * Four big tiles, each with its own colour and its own picture or syllable,
 * light up one after another, each with its sound. The child taps them back
 * in the same order, and every correct repeat adds one new step (up to 20).
 *
 * Two modes on a small start screen:
 *   "צלילים": four animals from the sound games' bank, a note each, made here
 *   with Web Audio (the context is opened by the start tap) and silent when
 *   the header's sound switch is off.
 *   "הברות": one letter with four vowels (מָ מִ מוֹ מוּ), said by the app's
 *   voice through useSpeech. The four sounds are fetched before the first
 *   sequence; when the voice cannot be had (no account voice, no network),
 *   each tile plays a note instead and the syllable stays on it.
 *
 * Nothing turns red: a wrong tap is a soft pop and a wobble, and the same
 * sequence is shown once more. A second wrong tap at the same length ends
 * the game, after the tile that was next glows. The score is the longest
 * sequence repeated; the best of each mode is kept on this device.
 * The logic is lib/play-content/echo.ts.
 *
 * Every other interface language (2026-12-25): the sounds as they are, and
 * the syllables from that language's sound-games bank, said by its own voice
 * (told the language, so a lone syllable is not read as English); the copy
 * is echo-langs.json. A language with no syllables (Persian) has the sounds.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { User } from "firebase/auth";
import { useAuth } from "@/lib/auth-context";
import { sfx, sfxOn } from "@/lib/game-sfx";
import {
  ECHO_CAP, ECHO_MODES, ECHO_WAIT, PICTURE_TILES, TONE_HZ,
  firstSequence, growSequence, hasOtherSyllables, judgeTap, otherSyllableSet, pickLetter, stepTiming, syllableSet,
  type EchoMode, type SyllableTile,
} from "@/lib/play-content/echo";
import { dirForLang } from "@/lib/play-engine";
import { ensureSounds } from "@/lib/play-content/sounds-remote";
import { useSpeech } from "./GameSyllables";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";
import ECHO_LANGS from "./echo-langs.json";

type Copy = {
  title: string; desc: string; how: string; dir: "rtl" | "ltr";
  modes: Record<EchoMode, string>;
  /** The picture tiles' names, in PICTURE_TILES order (for screen readers). */
  names: string[];
  best: (n: number) => string;
  reached: (n: number) => string;
  newBestIs: (n: number) => string;
  prep: string; watch: string; turn: string; again: string; good: string; newBest: string; wasNext: string;
};
const COPY: Record<string, Copy> = {
  he: {
    title: "זוכרים את הרצף",
    desc: "צלילים ואורות נדלקים אחד אחרי השני: חוזרים על הרצף, וכל פעם הוא מתארך",
    how: "הקשיבו והסתכלו, ואז לחצו באותו הסדר",
    dir: "rtl",
    modes: { tones: "צלילים", syllables: "הברות" },
    names: ["פיל", "כלב", "חתול", "ציפור"],
    best: (n) => `השיא שלכם: ${n}`,
    reached: (n) => `זכרתם רצף של ${n}`,
    newBestIs: (n) => `שיא חדש: ${n}!`,
    prep: "מתכוננים",
    watch: "הקשיבו והסתכלו",
    turn: "תורכם",
    again: "עוד פעם, הסתכלו שוב",
    good: "כל הכבוד!",
    newBest: "שיא חדש!",
    wasNext: "זה היה הבא בתור",
  },
  en: {
    title: "Remember the sequence",
    desc: "Sounds and lights come on one after another: repeat the sequence, and every time it gets longer",
    how: "Watch and listen, then tap them in the same order",
    dir: "ltr",
    modes: { tones: "Sounds", syllables: "Syllables" },
    names: ["elephant", "dog", "cat", "bird"],
    best: (n) => `Your best: ${n}`,
    reached: (n) => `You remembered a sequence of ${n}`,
    newBestIs: (n) => `New best: ${n}!`,
    prep: "Getting ready",
    watch: "Watch and listen",
    turn: "Your turn",
    again: "Once more, watch again",
    good: "Well done!",
    newBest: "New best!",
    wasNext: "This one was next",
  },
};
type Row = Record<"title" | "desc" | "how" | "modeTones" | "modeSyllables" | "best" | "reached" | "newBestIs" | "prep" | "watch" | "turn" | "again" | "good" | "newBest" | "wasNext", string> & { names: string[] };
const ROWS = ECHO_LANGS as Record<string, Row>;
const built: Record<string, Copy> = {};
export const echoCopy = (lang: string): Copy => {
  if (COPY[lang]) return COPY[lang];
  const r = ROWS[lang];
  if (!r) return COPY.en;
  const n = (s: string) => (x: number) => s.replace("{n}", String(x));
  return (built[lang] ??= {
    title: r.title, desc: r.desc, how: r.how, dir: dirForLang(lang),
    modes: { tones: r.modeTones, syllables: r.modeSyllables }, names: r.names,
    best: n(r.best), reached: n(r.reached), newBestIs: n(r.newBestIs),
    prep: r.prep, watch: r.watch, turn: r.turn, again: r.again, good: r.good, newBest: r.newBest, wasNext: r.wasNext,
  });
};
/** "Remember the sequence" plays in `lang`: Hebrew, and every language with its copy (the sounds need no words). */
export const echoOpen = (lang: string): boolean => lang === "he" || lang === "en" || !!ROWS[lang];

type Phase = "start" | "prep" | "watch" | "repeat" | "pause" | "again" | "over" | "end";

const BEST_KEY = "gadit-echo-best";
function readBest(m: EchoMode): number {
  try {
    const n = Math.floor(Number(localStorage.getItem(`${BEST_KEY}:${m}`)));
    return Number.isFinite(n) && n > 0 ? Math.min(ECHO_CAP, n) : 0;
  } catch { return 0; }
}
function writeBest(m: EchoMode, n: number) {
  try { localStorage.setItem(`${BEST_KEY}:${m}`, String(n)); } catch { /* this visit only */ }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Whether the app's voice answers for all four syllables (it is for paid
 * plans, and needs the network). Each text is sent exactly as useSpeech sends
 * it (sayAs leaves these syllables as they are: no soft ב or כ, none in its
 * list), so the first call also stores the sound on the server and the warm
 * call after it is a cache hit.
 */
async function voiceReady(user: User | null, texts: string[], lang: string = "he"): Promise<boolean> {
  if (!user) return false;
  const ctl = new AbortController();
  const tm = setTimeout(() => ctl.abort(), ECHO_WAIT.probe);
  try {
    const token = await user.getIdToken();
    const oks = await Promise.all(texts.map(async (text) => {
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          // Beyond Hebrew, the body useSpeech sends (the language told), so the warm call after it is a cache hit.
          body: JSON.stringify(lang === "he" ? { text, lang: "he" } : { text, lang, inLang: true }),
          signal: ctl.signal,
        });
        void res.body?.cancel().catch(() => {});
        return res.ok;
      } catch { return false; }
    }));
    return oks.every(Boolean);
  } catch {
    return false;
  } finally {
    clearTimeout(tm);
  }
}

export function GameEcho({ onExit, lang, t }: { onExit: () => void; lang: string; t: PlayT }) {
  const c = echoCopy(lang);
  const { user } = useAuth();
  const he = lang === "he";
  const { speak, stop: stopSpeech, warm } = useSpeech(he ? "he" : lang, { inLang: !he });
  // Beyond Hebrew the syllables come from the language's sound-games bank, loaded as a file.
  const [bankReady, setBankReady] = useState(he);
  useEffect(() => {
    if (he) return;
    let alive = true;
    void ensureSounds(lang).then((ok) => { if (alive && ok) setBankReady(true); });
    return () => { alive = false; };
  }, [he, lang]);
  const modes: EchoMode[] = he ? ECHO_MODES : bankReady && hasOtherSyllables(lang) ? ECHO_MODES : ["tones"];
  // The four syllables on the start screen's small picture of the mode.
  const sample = useMemo(() => (he ? syllableSet("מ") : bankReady ? otherSyllableSet(lang, null, () => 0.5) ?? [] : []), [he, lang, bankReady]);
  const tl: { lang: string; dir: "rtl" | "ltr" } = he ? { lang: "he", dir: "rtl" } : { lang, dir: dirForLang(lang) };
  const [mode, setMode] = useState<EchoMode | null>(null);
  const [phase, setPhase] = useState<Phase>("start");
  const [seq, setSeq] = useState<number[]>([]);
  const [pos, setPos] = useState(0); // the child's place in the sequence
  const [shown, setShown] = useState(0); // steps shown so far while watching
  const [lit, setLit] = useState<number | null>(null);
  const [glow, setGlow] = useState<number | null>(null);
  const [wobble, setWobble] = useState<{ i: number; n: number } | null>(null);
  const [missed, setMissed] = useState(false); // one wrong tap already at this length
  const [score, setScore] = useState(0);
  const [prevBest, setPrevBest] = useState(0);
  const [bests, setBests] = useState<Record<EchoMode, number>>(() => ({ tones: readBest("tones"), syllables: readBest("syllables") }));
  const [syl, setSyl] = useState<SyllableTile[]>([]);
  const [pics, setPics] = useState<Record<string, string>>({});

  // Every move of the game takes a new number; a wait that finds another number does nothing.
  const gen = useRef(0);
  const flashGen = useRef(0);
  const lastLetter = useRef<string | null>(null);
  const play = useRef<{ mode: EchoMode; voice: boolean; syl: SyllableTile[] }>({ mode: "tones", voice: false, syl: [] });
  const audio = useRef<{ ctx: AudioContext; out: GainNode } | null>(null);

  // The four pictures, ahead of the first tap.
  useEffect(() => {
    if (!user) return;
    let alive = true;
    void (async () => {
      try {
        const res = await fetch("/api/play/images", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
          body: JSON.stringify({ words: PICTURE_TILES.map((p) => p.en), pick: true }),
        });
        const got = res.ok ? (((await res.json()) as { images?: Record<string, string> }).images ?? {}) : {};
        if (!alive) return;
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(got)) out[k.toLowerCase()] = v;
        setPics(out);
      } catch { /* the tiles keep their stand-in pictures */ }
    })();
    return () => { alive = false; };
  }, [user]);

  // Leaving the game stops every wait and closes the notes.
  useEffect(() => {
    const g = gen;
    const a = audio;
    return () => {
      g.current++;
      const cur = a.current;
      a.current = null;
      if (cur) void cur.ctx.close().catch(() => {});
    };
  }, []);

  /** Opens (or wakes) the audio for the notes: called from the start tap, as browsers ask. */
  const ensureAudio = () => {
    try {
      if (!audio.current) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AC();
        const out = ctx.createGain();
        out.gain.value = 0.8;
        out.connect(ctx.destination);
        audio.current = { ctx, out };
      }
      if (audio.current.ctx.state === "suspended") void audio.current.ctx.resume();
    } catch { audio.current = null; }
  };

  /** A soft note for tile `i`: a quick rise from silence and a smooth fade, so it never clicks. */
  const tone = (i: number, ms: number) => {
    const a = audio.current;
    if (!a || !sfxOn()) return;
    try {
      const { ctx, out } = a;
      if (ctx.state === "suspended") void ctx.resume();
      const t0 = ctx.currentTime + 0.005;
      const dur = Math.min(0.6, Math.max(0.2, (ms / 1000) * 0.85));
      const f = TONE_HZ[i] ?? TONE_HZ[0];
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.3, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.12, t0 + dur * 0.45);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      g.connect(out);
      const body = ctx.createOscillator();
      body.type = "sine";
      body.frequency.value = f;
      const shine = ctx.createOscillator();
      shine.type = "triangle";
      shine.frequency.value = f * 2;
      const shineGain = ctx.createGain();
      shineGain.gain.value = 0.12;
      body.connect(g);
      shine.connect(shineGain).connect(g);
      for (const o of [body, shine]) { o.start(t0); o.stop(t0 + dur + 0.03); }
    } catch { /* no sound on this device */ }
  };

  /** The sound of tile `i`: its syllable in the app's voice, or its note. */
  const sound = (i: number, ms: number) => {
    const p = play.current;
    const s = p.syl[i];
    if (p.mode === "syllables" && p.voice && s) { void speak(s.spoken); return; }
    tone(i, ms);
  };

  /** Runs `fn` after `ms`, unless the game moved on in the meantime. */
  const later = (ms: number, fn: () => void) => {
    const my = gen.current;
    setTimeout(() => { if (gen.current === my) fn(); }, ms);
  };

  /** Shows a sequence step by step; taps wait until it ends. */
  const showSequence = async (s: number[]) => {
    const my = ++gen.current;
    flashGen.current++;
    const tm = stepTiming(s.length, play.current.mode);
    setPhase("watch"); setPos(0); setShown(0); setLit(null); setGlow(null);
    await sleep(tm.lead);
    for (let k = 0; k < s.length; k++) {
      if (gen.current !== my) return;
      if (k > 0) { await sleep(tm.gap); if (gen.current !== my) return; }
      setLit(s[k]); setShown(k + 1);
      sound(s[k], tm.on);
      await sleep(tm.on);
      if (gen.current !== my) return;
      setLit(null);
    }
    setPhase("repeat");
  };

  const start = (m: EchoMode) => {
    ensureAudio();
    sfx.tap();
    const my = ++gen.current;
    const first = firstSequence();
    setMode(m); setSeq(first); setScore(0); setMissed(false); setPrevBest(bests[m]);
    setPos(0); setShown(0); setLit(null); setGlow(null); setWobble(null);
    if (m === "tones") {
      play.current = { mode: m, voice: false, syl: [] };
      void showSequence(first);
      return;
    }
    let set: SyllableTile[];
    if (he) {
      const letter = pickLetter(lastLetter.current);
      lastLetter.current = letter;
      set = syllableSet(letter);
    } else {
      set = otherSyllableSet(lang, lastLetter.current) ?? [];
      lastLetter.current = set.map((x) => x.shown).join("|");
    }
    play.current = { mode: m, voice: false, syl: set };
    setSyl(set); setPhase("prep");
    void (async () => {
      const texts = set.map((x) => x.spoken);
      const ok = await voiceReady(user, texts, lang);
      if (gen.current !== my) return;
      if (ok) {
        play.current.voice = true;
        await sleep(ECHO_WAIT.settle);
        if (gen.current !== my) return;
        warm(texts);
      }
      void showSequence(first);
    })();
  };

  const flash = (i: number) => {
    const my = ++flashGen.current;
    setLit(i);
    setTimeout(() => { if (flashGen.current === my) setLit(null); }, ECHO_WAIT.flash);
  };

  const miss = (i: number) => {
    sfx.tap();
    setWobble((w) => ({ i, n: (w?.n ?? 0) + 1 }));
    gen.current++;
    if (missed) {
      // The second miss at this length: the tile that was next glows, then the result.
      setPhase("over"); setGlow(seq[pos] ?? null);
      later(ECHO_WAIT.end, () => { setGlow(null); setPhase("end"); });
      return;
    }
    setMissed(true); setPhase("again");
    later(ECHO_WAIT.again, () => void showSequence(seq));
  };

  const tap = (i: number) => {
    if (phase !== "repeat") return;
    const r = judgeTap(seq, pos, i);
    if (r === "wrong") { miss(i); return; }
    flash(i);
    sound(i, 320);
    if (r === "next") { setPos(pos + 1); return; }
    // The whole sequence, in order.
    const n = seq.length;
    const m = play.current.mode;
    gen.current++;
    setPos(n); setScore(n); setPhase("pause");
    if (n > bests[m]) { writeBest(m, n); setBests((b) => ({ ...b, [m]: n })); }
    later(300, () => sfx.correct());
    if (n >= ECHO_CAP) { later(ECHO_WAIT.end, () => setPhase("end")); return; }
    later(ECHO_WAIT.correct, () => {
      const next = growSequence(seq);
      setSeq(next); setMissed(false);
      void showSequence(next);
    });
  };

  const backToStart = () => {
    gen.current++;
    flashGen.current++;
    stopSpeech();
    setPhase("start"); setMode(null); setLit(null); setGlow(null); setWobble(null);
  };

  if (phase === "end" && mode) {
    // A new best is named; otherwise the best so far.
    const note = score > prevBest ? (prevBest > 0 ? c.newBestIs(score) : c.best(score)) : prevBest > 0 ? c.best(prevBest) : undefined;
    return (
      <GameResult
        // The badge is the sequence reached out of the one missed, and the headline says it in words (it read "perfect" every time, QA 2026-12-14).
        data={{ title: `${c.title}: ${c.modes[mode]}`, score, total: score >= ECHO_CAP ? score : score + 1, headline: c.reached(score), note }}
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
        <style>{EC_CSS}</style>
        <PlayHeader title={c.title} onExit={onExit} t={t} />
        <div className="wb-play-question" dir={c.dir}>
          <p className="ec-how">{c.how}</p>
          <div className="ec-modes">
            {modes.map((m) => (
              <button key={m} type="button" className="ec-mode" onClick={() => start(m)}>
                <span className="ec-mini" aria-hidden="true" dir={tl.dir}>
                  {m === "tones"
                    ? PICTURE_TILES.map((p, i) => <span key={p.en} className={`ec-c${i}`}>{p.emoji}</span>)
                    : sample.map((s, i) => <span key={s.vowel} className={`ec-c${i}`} lang={tl.lang}>{s.shown}</span>)}
                </span>
                <b>{c.modes[m]}</b>
                {bests[m] > 0 && <small>{c.best(bests[m])}</small>}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const icon = phase === "prep" ? "⏳" : phase === "repeat" ? "👆" : phase === "pause" ? "⭐" : phase === "over" ? "💡" : "👀";
  const status =
    phase === "prep" ? c.prep
    : phase === "repeat" ? c.turn
    : phase === "pause" ? (prevBest > 0 && score === prevBest + 1 ? c.newBest : c.good)
    : phase === "over" ? c.wasNext
    : phase === "again" || missed ? c.again
    : c.watch;
  const filled = phase === "watch" ? shown : phase === "pause" ? seq.length : phase === "prep" ? 0 : pos;
  const pic = (en: string) => pics[en.toLowerCase()];

  return (
    <div className="wb-play-stage">
      <style>{EC_CSS}</style>
      <PlayHeader title={c.title} score={score} onExit={backToStart} t={t} />
      <div className="wb-play-question ec-panel" dir={c.dir}>
        <div className="ec-status" aria-live="polite"><span aria-hidden="true">{icon}</span><span>{status}</span></div>
        <div className="ec-dots" aria-hidden="true">
          {seq.map((_, k) => <span key={k} className={k < filled ? "is-on" : undefined} />)}
        </div>
      </div>
      <div className={`ec-grid${phase === "repeat" ? " is-turn" : " is-wait"}`} dir={c.dir}>
        {[0, 1, 2, 3].map((i) => {
          const p = PICTURE_TILES[i];
          const s = syl[i];
          const shaking = wobble?.i === i;
          const cls = `ec-tile ec-c${i}${lit === i ? " is-lit" : ""}${glow === i ? " is-glow" : ""}${shaking ? " is-wobble" : ""}`;
          const src = mode === "tones" ? pic(p.en) : undefined;
          return (
            // A new key on each miss starts the wobble again.
            <button
              key={shaking ? `${i}:${wobble.n}` : i}
              type="button"
              className={cls}
              onClick={() => tap(i)}
              aria-label={mode === "syllables" ? s?.shown : c.names[i]}
              aria-disabled={phase !== "repeat"}
            >
              {mode === "syllables" ? (
                <span className="ec-syl" lang={tl.lang} dir={tl.dir}>{s?.shown}</span>
              ) : src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={src} alt="" width={150} height={150} draggable={false} />
              ) : (
                <span className="ec-emoji" aria-hidden="true">{p.emoji}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const EC_CSS = `
.ec-c0 { --c: #0a7472; --d: #075452; }
.ec-c1 { --c: #f08c00; --d: #b86a00; }
.ec-c2 { --c: #7048e8; --d: #5332b8; }
.ec-c3 { --c: #e64980; --d: #b02d5e; }
.ec-how { margin: 0; font-size: 18px; font-weight: 700; line-height: 1.45; color: var(--wb-ink, #0f172a); }
.ec-modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 16px; }
.ec-mode { font: inherit; display: grid; justify-items: center; gap: 8px; padding: 16px 10px 14px; border-radius: 22px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; box-shadow: 0 4px 0 #0000001a; transition: transform 140ms ease; }
.ec-mode:active { transform: translateY(2px); }
.ec-mode b { font-size: 22px; font-weight: 800; }
.ec-mode small { font-size: 14px; font-weight: 700; color: #0a7472; }
.ec-mini { display: grid; grid-template-columns: repeat(2, 40px); gap: 6px; }
.ec-mini span { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 12px; border: 2px solid var(--c); background: color-mix(in srgb, var(--c) 14%, #fff); color: var(--d); font-size: 20px; font-weight: 800; line-height: 1; }
.ec-panel { padding-block: 16px; }
.ec-status { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 34px; font-size: 22px; font-weight: 800; color: #0a7472; }
.ec-dots { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; min-height: 12px; margin-top: 10px; }
.ec-dots span { width: 12px; height: 12px; border-radius: 50%; background: #d7d2c6; transition: background-color 150ms; }
.ec-dots span.is-on { background: #0a7472; }
.ec-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 158px)); justify-content: center; gap: 16px; }
.ec-tile { font: inherit; position: relative; width: 100%; aspect-ratio: 1; padding: 12px; display: grid; place-items: center; border-radius: 30px; border: 4px solid var(--c); background: color-mix(in srgb, var(--c) 12%, #fff); color: var(--d); box-shadow: 0 6px 0 var(--d), 0 12px 22px #0003; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; transition: transform 140ms ease, box-shadow 160ms ease, background-color 160ms ease, filter 160ms ease; }
.ec-tile:focus { outline: none; }
.ec-tile:focus-visible { outline: 3px solid #0EA5A5; outline-offset: 4px; }
.ec-tile img { width: 100%; height: 100%; object-fit: contain; border-radius: 20px; pointer-events: none; }
.ec-emoji { font-size: 72px; line-height: 1; }
.ec-syl { font-size: clamp(50px, 15vw, 70px); font-weight: 800; line-height: 1; }
.ec-tile.is-lit { background: color-mix(in srgb, var(--c) 42%, #fff); box-shadow: 0 6px 0 var(--d), 0 0 0 7px color-mix(in srgb, var(--c) 38%, transparent), 0 0 38px 8px var(--c); transform: scale(1.07); filter: brightness(1.08) saturate(1.15); }
.ec-tile.is-glow { box-shadow: 0 6px 0 var(--d), 0 0 0 6px #ffd23f, 0 0 26px 4px #ffd23f; }
.ec-tile.is-wobble { animation: ec-wobble 380ms ease; }
.ec-grid.is-wait .ec-tile { cursor: default; }
@keyframes ec-wobble { 20% { transform: translateX(-6px) rotate(-2deg); } 50% { transform: translateX(5px) rotate(2deg); } 80% { transform: translateX(-3px); } }
@media (prefers-reduced-motion: reduce) {
  .ec-tile { transition: box-shadow 160ms ease, background-color 160ms ease; }
  .ec-tile.is-lit { transform: none; }
  .ec-tile.is-wobble { animation: none; }
  .ec-mode, .ec-mode:active { transition: none; transform: none; }
}
`;
