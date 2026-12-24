"use client";

/**
 * "Build a sentence" (Gadi 2026-10-11, from Ziv's English workbook: "my
 * grandmother / is / She"). The words of a sentence from the child's own
 * workbook come shuffled; tapping puts them in order. One try per sentence,
 * then the right sentence is shown and read aloud.
 *
 * The full stop (or ? / !) is not on a tile, it gave the last word away: it
 * waits at the end of the line. A lesson may list other right word orders
 * (`alt`), since Hebrew allows several (2026-11-12).
 *
 * The standalone game (2026-12-12, משפט מבולבל) plays the example sentences
 * of the child's own words, which list no other orders: `checkAlt` asks the
 * server whether a different order is also a right sentence before the
 * child is told it is wrong.
 *
 * `listen` (2026-12-16, wave 7, "שומעים ובונים את המשפט", the course's
 * exercise 8: the adult says a whole sentence and the child repeats it
 * exactly): each sentence is first heard, not seen. A tap plays it in the
 * app's voice, once more if asked, and only then the tiles come. With no
 * voice at all (no app voice and no Hebrew voice on the device), the
 * sentence shows for three seconds and hides again.
 */
import { useMemo, useState } from "react";
import { deviceHasVoice, useSpeech } from "../GameSyllables";
import { sfx } from "@/lib/game-sfx";
import { useNiqqud } from "@/lib/niqqud-display";
import { dirForLang, shuffle } from "@/lib/play-engine";
import { PlayHeader, type PlayT } from "../GameQuiz";
import { GameResult } from "../GameResult";
import { TTSButton } from "@/components/design/TTSButton";
import { lessonCopy } from "./lesson-i18n";
import { QText } from "@/components/play/QText";
import { sentenceKey, sentenceTiles, SENTENCE_END } from "@/lib/sentence-tiles";
import SENTENCE_LANGS from "../sentence-games-langs.json";

type Round = { sentence: string; end: string; joiner: string; tiles: Array<{ id: number; w: string }> };

type HearCopy = { prompt: string; listen: string; again: string; build: string; peek: string };
const HB_COPY: Record<string, HearCopy> = {
  // The other 39 interface languages (scripts/sound-games-copy.mjs, 2026-12-24).
  ...(SENTENCE_LANGS as Record<string, HearCopy>),
  he: { prompt: "שומעים את המשפט, ואז בונים אותו בדיוק", listen: "להקשיב למשפט", again: "עוד פעם", build: "לבנות את המשפט", peek: "קראו את המשפט: הוא ייעלם עוד רגע" },
  en: { prompt: "Hear the sentence, then build it exactly", listen: "Listen to the sentence", again: "Once more", build: "Build the sentence", peek: "Read the sentence: it disappears in a moment" },
};
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
function makeRounds(sentences: string[], lang: string): Round[] {
  // One sentence per round: a workbook line with two sentences is split,
  // and very short or very long ones are left out. Japanese, Chinese and Thai
  // are cut into words by the browser (lib/sentence-tiles.ts).
  const single = [...new Set(sentences.flatMap((x) => x.split(/(?<=[.!?])\s+/)))]
    .map((x) => x.trim())
    .filter((x) => { const n = sentenceTiles(x, lang).tiles.length; return n >= 3 && n <= 8; });
  return shuffle(single.length >= 4 ? single : sentences).slice(0, 8).map((sentence) => {
    // The closing punctuation leaves the last tile and is shown on its own.
    const end = sentence.trim().match(SENTENCE_END)?.[0] ?? "";
    const { tiles: words, joiner } = sentenceTiles(sentence, lang);
    const tiles = words.map((w, id) => ({ id, w }));
    let mixed = shuffle(tiles);
    for (let k = 0; k < 5 && mixed.every((t, i) => t.id === i); k++) mixed = shuffle(tiles);
    return { sentence, end, joiner, tiles: mixed };
  });
}

export function GameSentenceBuilder({ sentences, alt, checkAlt, title, onExit, lang, t, audioLang, listen = false }: {
  sentences: string[];
  /** Other word orders that are also right, as whole sentences. */
  alt?: string[];
  /** Asked when the built order is not the written one: is it right too? */
  checkAlt?: (sentence: string, built: string) => Promise<boolean>;
  /** The header title, when the game is not the lesson's step. */
  title?: string;
  onExit: () => void;
  lang: string;
  t: PlayT;
  /** The language of the sentences, for the read-aloud. */
  audioLang: string;
  /** Hear each sentence before building it, without seeing it (Hebrew sentences). */
  listen?: boolean;
}) {
  const c = lessonCopy(lang);
  const { nq } = useNiqqud();
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => makeRounds(sentences, audioLang), [sentences, seed, audioLang]); // eslint-disable-line react-hooks/exhaustive-deps
  const [idx, setIdx] = useState(0);
  const [placed, setPlaced] = useState<number[]>([]);
  const [verdict, setVerdict] = useState<"right" | "wrong" | "checking" | null>(null);
  /** One spacing for comparing a built sentence with the written ones (no spaces at all in Japanese, Chinese, Thai). */
  const norm = (s: string) => sentenceKey(s, audioLang);
  const accepted = useMemo(() => new Set((alt ?? []).map((s) => sentenceKey(s, audioLang))), [alt, audioLang]);
  // What the child built, when it was right in another order than the workbook's.
  const [builtRight, setBuiltRight] = useState<string | null>(null);
  // Hebrew is built right to left (Gadi's son, 2026-10-17: the sentence came out reversed).
  const textDir = dirForLang(audioLang.split("-")[0]);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<string[]>([]);
  const hb = HB_COPY[lang] ?? HB_COPY.en;
  const { speak, stop: stopSpeech, ready } = useSpeech(audioLang);
  const [heard, setHeard] = useState(!listen);
  const [plays, setPlays] = useState(0);
  const [hearing, setHearing] = useState(false);
  const [peek, setPeek] = useState(false);

  if (idx >= rounds.length) {
    return (
      <GameResult
        data={{ title: title ?? c.buildTitle, score, total: rounds.length, missed: missed.map((m) => ({ word: m, meaning: "" })) }}
        onExit={onExit}
        onReplay={() => { setSeed((x) => x + 1); setIdx(0); setPlaced([]); setVerdict(null); setBuiltRight(null); setScore(0); setMissed([]); setHeard(!listen); setPlays(0); setPeek(false); }}
        lang={lang}
        t={t}
      />
    );
  }

  const r = rounds[idx];
  const byId = new Map(r.tiles.map((x) => [x.id, x.w]));
  const tap = (id: number) => {
    if (verdict) return;
    const next = [...placed, id];
    sfx.letter(placed.length);
    setPlaced(next);
    if (next.length === r.tiles.length) {
      const built = next.map((i) => byId.get(i)).join(r.joiner) + r.end;
      const settle = (ok: boolean) => {
        setVerdict(ok ? "right" : "wrong");
        setBuiltRight(ok ? built : null);
        setTimeout(() => (ok ? sfx.correct() : sfx.wrong()), 200);
        if (ok) setScore((s) => s + 1);
        else setMissed((m) => [...m, r.sentence]);
      };
      const ok = norm(built) === norm(r.sentence) || accepted.has(norm(built));
      if (ok || !checkAlt) { settle(ok); return; }
      setVerdict("checking");
      checkAlt(r.sentence, built).then(settle, () => settle(false));
    }
  };
  const unplace = (pos: number) => {
    if (verdict) return;
    setPlaced(placed.filter((_, i) => i !== pos));
  };
  const next = () => { setIdx((i) => i + 1); setPlaced([]); setVerdict(null); setBuiltRight(null); setHeard(!listen); setPlays(0); setPeek(false); };
  const hear = async () => {
    if (hearing || plays >= 2) return;
    setHearing(true);
    setPlays((n) => n + 1);
    if ((await ready(r.sentence)) || deviceHasVoice(audioLang)) await speak(r.sentence);
    else { setPeek(true); await sleep(3000); setPeek(false); }
    setHearing(false);
  };

  if (!heard) {
    return (
      <div className="wb-play-stage">
        <style>{SB_CSS}</style>
        <PlayHeader title={title ?? c.buildTitle} progress={`${idx + 1}/${rounds.length}`} score={score} onExit={() => { stopSpeech(); onExit(); }} t={t} />
        <div className="wb-play-question wb-sb-hear">
          <div className="wb-play-question-eyebrow">{hb.prompt}</div>
          {peek ? (
            <div className="wb-sb-peek" dir={textDir} lang={audioLang} role="status"><small>{hb.peek}</small><span>{nq(r.sentence)}</span></div>
          ) : (
            <button type="button" className={`wb-sb-ear${hearing ? " is-on" : ""}`} onClick={() => void hear()} disabled={hearing || plays >= 2}>
              <span aria-hidden="true">🎧</span><b>{plays === 0 ? hb.listen : hb.again}</b>
            </button>
          )}
          {plays >= 1 && !hearing && (
            <button type="button" className="wb-play-next" onClick={() => { stopSpeech(); setHeard(true); }}>{hb.build}</button>
          )}
        </div>
      </div>
    );
  }
  const shown = builtRight ?? r.sentence;
  const done = verdict === "right" || verdict === "wrong";

  return (
    <div className="wb-play-stage">
      <style>{SB_CSS}</style>
      <PlayHeader title={title ?? c.buildTitle} progress={`${idx + 1}/${rounds.length}`} score={score} onExit={onExit} t={t} />
      <div className="wb-play-question">
        <div className="wb-play-question-eyebrow">{c.buildPrompt}</div>
        <div className={`wb-sb-line${verdict ? ` is-${verdict}` : ""}`} dir={textDir} lang={audioLang}>
          {placed.length === 0 && <span className="wb-sb-hint">…</span>}
          {placed.map((id, pos) => (
            <button key={id} type="button" className={`wb-sb-tile is-placed${verdict ? ` is-${verdict}` : ""}`} onClick={() => unplace(pos)} disabled={!!verdict}>{nq(byId.get(id) ?? "")}</button>
          ))}
          {r.end && <span className="wb-sb-end" aria-hidden="true">{r.end}</span>}
        </div>
      </div>
      {!verdict && (
        <div className="wb-sb-pool" dir={textDir} lang={audioLang}>
          {r.tiles.filter((x) => !placed.includes(x.id)).map((x) => (
            <button key={x.id} type="button" className="wb-sb-tile" onClick={() => tap(x.id)}>{nq(x.w)}</button>
          ))}
        </div>
      )}
      {done && (
        <div className="wb-sb-reveal">
          <div className={verdict === "right" ? "wb-sb-right" : "wb-sb-wrong"}>{verdict === "right" ? c.buildRight : c.buildWrong}</div>
          <div className="wb-sb-answer" dir={textDir} lang={audioLang}>
            <span><QText text={nq(shown)} wordLang={audioLang} /></span>
            <TTSButton text={shown} audioLang={audioLang} useOpenAI ariaLabel={shown} className="wb-word-act-icon wb-play-speak" />
          </div>
          <button type="button" className="wb-play-next" onClick={next}>{c.nextBtn}</button>
        </div>
      )}
    </div>
  );
}

const SB_CSS = `
.wb-sb-line { min-height: 64px; margin-top: 12px; display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; align-items: center; padding: 10px; border-radius: 14px; border: 2px dashed var(--wb-border, #D1D5DB); }
.wb-sb-line.is-right { border-style: solid; border-color: #10B981; }
.wb-sb-line.is-wrong { border-style: solid; border-color: #F43F5E; }
.wb-sb-line.is-checking { border-style: solid; border-color: #60A5FA; animation: wb-sb-think 1s ease-in-out infinite alternate; }
@keyframes wb-sb-think { from { opacity: 1; } to { opacity: 0.55; } }
@media (prefers-reduced-motion: reduce) { .wb-sb-line.is-checking { animation: none; } }
.wb-sb-hint { color: var(--wb-ink-soft, #6B7280); font-size: 20px; }
.wb-sb-end { font-size: 24px; font-weight: 800; color: var(--wb-ink, #0f172a); }
.wb-sb-pool { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; margin-top: 18px; }
.wb-sb-tile { font: inherit; font-size: 19px; font-weight: 700; min-height: 48px; padding: 0 16px; border-radius: 12px; border: 1px solid var(--wb-border, #D1D5DB); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; box-shadow: 0 2px 0 rgba(15,23,42,0.08); }
/* Placed tiles: a calm blue that no kid skin turns pink (pink and red read as a mistake); green when right, red when wrong. */
.wb-sb-tile.is-placed { background: #EFF6FF; border-color: #60A5FA; color: #0f172a; }
.wb-sb-tile.is-placed.is-right { background: #D1FAE5; border-color: #10B981; color: #065F46; }
.wb-sb-tile.is-placed.is-wrong { background: #FFE4E6; border-color: #F43F5E; color: #9F1239; }
.wb-sb-tile:disabled { cursor: default; }
.wb-sb-reveal { display: grid; justify-items: center; gap: 10px; margin-top: 18px; text-align: center; }
.wb-sb-right { font-weight: 800; font-size: 18px; color: #047857; }
.wb-sb-wrong { font-weight: 800; font-size: 16px; color: #BE123C; }
html[data-theme="dark"] .wb-sb-right, html:is([data-theme="space"],[data-theme="ocean"],[data-theme="jungle"],[data-theme="neon"],[data-theme="sunset"],[data-theme="aurora"],[data-theme="cosmos"],[data-theme="lava"],[data-theme="royal"]) .wb-kid-area .wb-sb-right { color: #6EE7B7; }
html[data-theme="dark"] .wb-sb-wrong, html:is([data-theme="space"],[data-theme="ocean"],[data-theme="jungle"],[data-theme="neon"],[data-theme="sunset"],[data-theme="aurora"],[data-theme="cosmos"],[data-theme="lava"],[data-theme="royal"]) .wb-kid-area .wb-sb-wrong { color: #FDA4AF; }
.wb-sb-hear { display: grid; justify-items: center; gap: 16px; text-align: center; }
.wb-sb-ear { font: inherit; display: inline-flex; align-items: center; gap: 10px; min-height: 64px; padding: 0 26px; border-radius: 999px; border: 0; background: #4263eb; color: #fff; font-size: 20px; font-weight: 800; cursor: pointer; box-shadow: 0 5px 0 #2f4bc0; }
.wb-sb-ear span { font-size: 26px; }
.wb-sb-ear.is-on { box-shadow: 0 0 0 6px #4263eb33, 0 5px 0 #2f4bc0; }
.wb-sb-ear:disabled { cursor: default; opacity: 0.85; }
.wb-sb-peek { display: grid; gap: 6px; padding: 12px 16px; border-radius: 16px; background: #eef2ff; }
.wb-sb-peek small { font-size: 14px; font-weight: 700; color: #4263eb; }
.wb-sb-peek span { font-size: 22px; font-weight: 800; color: #0f172a; }
.wb-sb-answer { font-size: 20px; font-weight: 700; color: var(--wb-ink, #0f172a); display: inline-flex; align-items: center; gap: 8px; }
`;
