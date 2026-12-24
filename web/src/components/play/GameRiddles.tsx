"use client";

/**
 * "Who am I?" (מי אני?, 2026-12-12, the Mehadedim scan: their "מי אני?"
 * reading riddles; wave 2 of the council's plan). A word from the child's
 * notebook speaks in the first person: one clue at a time, from general to
 * specific, and four words to choose from. The riddles are written from the
 * notebook's own definitions by /api/play/riddles and kept, so a word is
 * written once.
 */
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { sfx } from "@/lib/game-sfx";
import { useNiqqud } from "@/lib/niqqud-display";
import { dirForLang, shuffle, wordLangOf, SESSION_SIZE, type PlayWord } from "@/lib/play-engine";
import { WaitText } from "@/components/WaitText";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";
import { QText } from "./QText";
import RIDDLES_LANGS from "./riddles-langs.json";

type Copy = { title: string; desc: string; ask: string; more: string; loading: string; none: string };
const COPY: Record<string, Copy> = {
  he: { title: "מי אני?", desc: "המילים שלכם מספרות על עצמן, ומנחשים מי מדבר", ask: "מי אני?", more: "עוד רמז", loading: "כותבים חידות", none: "לא הצלחנו לכתוב חידות הפעם. נסו שוב עוד מעט." },
  en: { title: "Who am I?", desc: "Your words talk about themselves, and you guess who is speaking", ask: "Who am I?", more: "Another clue", loading: "Writing riddles", none: "We could not write riddles this time. Try again soon." },
};
/** The other 39 interface languages (scripts/sound-games-copy.mjs, 2026-12-24). */
const ROWS = RIDDLES_LANGS as Record<string, Copy>;
export const riddlesCopy = (lang: string): Copy => COPY[lang] ?? ROWS[lang] ?? COPY.en;

/** Every interface language (2026-12-24): /api/play/my-sentence and /api/play/riddles know them all. */
const GAME_LANGS = new Set(["he", "en", "ar", "ru", "es", "pt", "fr", "de", "cs", "sk", "it", "ja", "hi", "am", "uk", "tr", "pl", "fa", "id", "nl", "el", "zu", "vi", "fil", "af", "sw", "zh-CN", "zh-TW", "ko", "th", "bn", "da", "hu", "xh", "nso", "tn", "st", "ts", "ss", "ve", "nr"]);

type Round = { word: string; meaning: string; clues: string[]; options: string[] };

/** The biggest language group of words with a definition, one word each. */
function pickWords(pool: PlayWord[]): { lang: string; words: PlayWord[] } {
  const groups = new Map<string, PlayWord[]>();
  for (const p of pool) {
    if (!p.word.trim() || !p.meaning.trim() || /\s/.test(p.word.trim())) continue;
    const l = wordLangOf(p);
    if (!GAME_LANGS.has(l)) continue;
    const g = groups.get(l) ?? [];
    if (!g.some((x) => x.word === p.word)) g.push(p);
    groups.set(l, g);
  }
  let best = { lang: "", words: [] as PlayWord[] };
  for (const [l, g] of groups) if (g.length > best.words.length) best = { lang: l, words: g };
  return best;
}
export const riddleWordCount = (pool: PlayWord[]) => pickWords(pool).words.length;

export function GameRiddles({ pool, onExit, lang, t }: { pool: PlayWord[]; onExit: () => void; lang: string; t: PlayT }) {
  const c = riddlesCopy(lang);
  const { user } = useAuth();
  const { nq } = useNiqqud();
  const [seed, setSeed] = useState(0);
  const [rounds, setRounds] = useState<Round[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [wordLang, setWordLang] = useState("he");
  const [idx, setIdx] = useState(0);
  const [shown, setShown] = useState(1);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<Array<{ word: string; meaning: string }>>([]);
  // The pool as it was when the game opened (a notebook refresh must not rewrite the riddles).
  const [startPool] = useState(pool);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { lang: wl, words } = pickWords(startPool);
      const chosen = shuffle(words).slice(0, SESSION_SIZE.riddles);
      try {
        const r = await fetch("/api/play/riddles", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
          body: JSON.stringify({ lang: wl, items: chosen.map((w) => ({ word: w.word, meaning: w.meaning })) }),
        });
        const got = r.ok ? ((await r.json()).riddles as Record<string, string[]>) : {};
        const made: Round[] = chosen.filter((w) => got[w.word]).map((w) => {
          const others = shuffle(words.filter((x) => x.word !== w.word)).slice(0, 3).map((x) => x.word);
          return { word: w.word, meaning: w.meaning, clues: got[w.word], options: shuffle([w.word, ...others]) };
        });
        if (cancelled) return;
        setWordLang(wl);
        if (made.length) setRounds(made); else setFailed(true);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => { cancelled = true; };
  }, [user, startPool, seed]);

  if (failed) {
    return (
      <div className="wb-play-stage">
        <PlayHeader title={c.title} progress="" onExit={onExit} t={t} />
        <div className="wb-play-question"><div className="wb-play-question-eyebrow">{c.none}</div></div>
      </div>
    );
  }
  if (!rounds) {
    return (
      <div className="wb-play-stage">
        <PlayHeader title={c.title} progress="" onExit={onExit} t={t} />
        <div className="wb-play-question"><WaitText text={c.loading} live /></div>
      </div>
    );
  }
  if (idx >= rounds.length) {
    return (
      <GameResult
        data={{ title: c.title, score, total: rounds.length, missed }}
        onExit={onExit}
        onReplay={() => { setRounds(null); setIdx(0); setShown(1); setPicked(null); setScore(0); setMissed([]); setSeed((s) => s + 1); }}
        lang={lang}
        t={t}
      />
    );
  }

  const r = rounds[idx];
  const dir = dirForLang(wordLang);
  const pick = (w: string) => {
    if (picked) return;
    setPicked(w);
    setShown(r.clues.length);
    if (w === r.word) { sfx.correct(); setScore((s) => s + 1); }
    else { sfx.wrong(); setMissed((m) => [...m, { word: r.word, meaning: r.meaning }]); }
  };
  const next = () => { setIdx((n) => n + 1); setShown(1); setPicked(null); };

  return (
    <div className="wb-play-stage">
      <style>{RD_CSS}</style>
      <PlayHeader title={c.title} progress={`${idx + 1}/${rounds.length}`} score={score} onExit={onExit} t={t} />
      <div className="wb-play-question">
        <div className="wb-play-question-eyebrow">{c.ask}</div>
        <ol className="rd-clues" lang={wordLang} dir={dir}>
          {r.clues.slice(0, shown).map((cl, i) => <li key={i}><QText text={nq(cl)} wordLang={wordLang} /></li>)}
        </ol>
        {!picked && shown < r.clues.length && (
          <button type="button" className="rd-more" onClick={() => { sfx.tap(); setShown((n) => n + 1); }}>{c.more}</button>
        )}
      </div>
      <div className="wb-play-options">
        {r.options.map((o) => {
          let cls = "wb-play-option";
          if (picked) cls += o === r.word ? " is-correct" : o === picked ? " is-wrong" : " is-dimmed";
          return (
            <button key={o} type="button" className={cls} onClick={() => pick(o)} aria-disabled={!!picked || undefined} lang={wordLang} dir={dir}>{nq(o)}</button>
          );
        })}
      </div>
      {picked && (
        <>
          <div className="wb-play-explain" lang={wordLang} dir={dir}>
            <b>{nq(r.word)}</b>: <QText text={nq(r.meaning)} wordLang={wordLang} />
          </div>
          <button type="button" className="wb-play-next" onClick={next}>{idx + 1 >= rounds.length ? t.playFinish : t.playNext}</button>
        </>
      )}
    </div>
  );
}

const RD_CSS = `
.rd-clues { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 8px; }
.rd-clues li { font-size: 19px; font-weight: 700; line-height: 1.45; padding: 8px 12px; border-radius: 12px; background: var(--surface, #fff); border: 1px solid var(--wb-border, #e5e7eb); }
.rd-more { margin-top: 10px; font: inherit; font-weight: 700; padding: 8px 18px; border-radius: 999px; border: 1.5px solid #0a7472; background: transparent; color: #0a7472; cursor: pointer; }
`;
