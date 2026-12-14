"use client";

/**
 * "Choose the right one" (2026-12-12, the council's engine for the
 * Mehadedim-inspired games, wave 1): a sentence with one blank and a few
 * options, only one of which fits. After the pick, the whole sentence is
 * shown and read aloud with one line on why. One screen for several
 * datasets: connectives first; opposites, word forms and letter pairs later.
 *
 * A dataset gives rounds already checked; this screen only plays them.
 */
import { useState, type ReactNode } from "react";
import { sfx } from "@/lib/game-sfx";
import { useNiqqud } from "@/lib/niqqud-display";
import { dirForLang } from "@/lib/play-engine";
import { TTSButton } from "@/components/design/TTSButton";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";
import { QText } from "./QText";

export type ChooseRound = {
  /** The sentence with "____" for the blank. */
  sentence: string;
  options: string[];
  /** Index of the right option. */
  correct: number;
  /** The sentence with the right option in place, shown and read after the pick. */
  filled: string;
  /** One line on why the right option fits. */
  note: string;
  /** This round's question, when rounds of one game ask different things. */
  prompt?: string;
};

export function GameChoose({ title, prompt, rounds, contentLang, onExit, onReplay, lang, t, footer }: {
  title: string;
  prompt: string;
  rounds: ChooseRound[];
  /** The language of the sentences (for direction and the read-aloud). */
  contentLang: string;
  onExit: () => void;
  onReplay: () => void;
  lang: string;
  t: PlayT;
  /** Shown under the question while playing (a game's print button and sheet). */
  footer?: ReactNode;
}) {
  const { nq } = useNiqqud();
  const dir = dirForLang(contentLang);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<Array<{ word: string; meaning: string }>>([]);

  if (idx >= rounds.length) {
    return (
      <GameResult
        data={{ title, score, total: rounds.length, missed }}
        onExit={onExit}
        onReplay={onReplay}
        lang={lang}
        t={t}
      />
    );
  }

  const r = rounds[idx];
  const parts = r.sentence.split("____");
  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === r.correct) { sfx.correct(); setScore((s) => s + 1); }
    else {
      sfx.wrong();
      const right = r.options[r.correct];
      setMissed((m) => [...m, { word: right, meaning: r.note.startsWith(`${right}:`) ? r.note.slice(right.length + 1).trim() : r.note }]);
    }
  };
  const next = () => { setIdx((n) => n + 1); setPicked(null); };

  return (
    <div className="wb-play-stage">
      <style>{CH_CSS}</style>
      <PlayHeader title={title} progress={`${idx + 1}/${rounds.length}`} score={score} onExit={onExit} t={t} />
      <div className="wb-play-question">
        <div className="wb-play-question-eyebrow">{r.prompt ?? prompt}</div>
        <div className="wb-play-prompt wb-play-prompt-sentence" lang={contentLang} dir={dir}>
          {parts.map((part, i) => (
            <span key={i}>
              <QText text={nq(part)} skip={r.options} context={r.filled} />
              {i < parts.length - 1 && <span className="wb-play-blank" aria-label="blank" />}
            </span>
          ))}
        </div>
      </div>
      <div className="wb-play-options">
        {r.options.map((opt, i) => {
          let cls = "wb-play-option";
          if (picked !== null) cls += i === r.correct ? " is-correct" : i === picked ? " is-wrong" : " is-dimmed";
          return (
            <button
              key={i}
              type="button"
              className={cls}
              onClick={() => pick(i)}
              // Inert, not `disabled`, once answered (a disabled button eats taps on its words).
              aria-disabled={picked !== null || undefined}
              lang={contentLang}
              dir={dir}
            >
              {nq(opt)}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <>
          <div className="wb-play-explain wb-ch-explain" lang={contentLang} dir={dir}>
            <div className="wb-ch-filled">
              <span><QText text={nq(r.filled)} wordLang={contentLang} /></span>
              <TTSButton text={r.filled} audioLang={contentLang} useOpenAI ariaLabel={r.filled} className="wb-word-act-icon wb-play-speak" />
            </div>
            <div className="wb-ch-note">{nq(r.note)}</div>
          </div>
          <button type="button" className="wb-play-next" onClick={next}>
            {idx + 1 >= rounds.length ? t.playFinish : t.playNext}
          </button>
        </>
      )}
      {footer}
    </div>
  );
}

const CH_CSS = `
.wb-ch-explain { display: grid; gap: 6px; }
.wb-ch-filled { display: inline-flex; align-items: center; gap: 8px; font-weight: 700; font-size: 18px; }
.wb-ch-note { font-size: 16px; }
`;
