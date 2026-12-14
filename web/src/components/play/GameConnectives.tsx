"use client";

/**
 * Connectives (מילות קישור), Hebrew (2026-12-12, wave 1 of the council's
 * plan): the "choose the right one" screen on the connectives bank, by the
 * player's grade band. Wording approved by Gadi 2026-12-12.
 */
import { useState } from "react";
import type { Band } from "@/lib/grade-bands";
import { SESSION_SIZE } from "@/lib/play-engine";
import { connectiveBandOf, fillConnective, pickConnectives, ROLE_NOTE } from "@/lib/play-content/connectives";
import { GameChoose, type ChooseRound } from "./GameChoose";
import type { PlayT } from "./GameQuiz";
import { PrintButton, PrintSheet, usePrintOpen } from "./PrintSheet";

type Copy = { title: string; desc: string; prompt: string };
const COPY: Record<string, Copy> = {
  he: { title: "מילות קישור", desc: "בוחרים את המילה שמחברת את המשפט", prompt: "איזו מילה מחברת את המשפט?" },
  en: { title: "Connecting words", desc: "Pick the word that joins the sentence", prompt: "Which word joins the sentence?" },
};
export const connectivesCopy = (lang: string): Copy => COPY[lang] ?? COPY.en;

function makeRounds(band: Band | null): ChooseRound[] {
  const b = connectiveBandOf(band);
  return pickConnectives(b, SESSION_SIZE.connect).map((it) => {
    const right = it.o[it.a];
    // The role's name is a school term; the youngest see only what it does.
    const note = `${right}: ${ROLE_NOTE[it.role]}${b === "g12" ? "" : ` (${it.role})`}`;
    return { sentence: it.s, options: it.o, correct: it.a, filled: fillConnective(it.s, right), note };
  });
}

export function GameConnectives({ band, onExit, lang, t }: { band: Band | null; onExit: () => void; lang: string; t: PlayT }) {
  const [rounds, setRounds] = useState(() => makeRounds(band));
  const [round, setRound] = useState(0);
  const c = connectivesCopy(lang);
  const printOpen = usePrintOpen(lang);
  return (
    <GameChoose
      key={round}
      title={c.title}
      prompt={c.prompt}
      rounds={rounds}
      contentLang="he"
      onExit={onExit}
      onReplay={() => { setRounds(makeRounds(band)); setRound((n) => n + 1); }}
      lang={lang}
      t={t}
      footer={printOpen && (
        <>
          <PrintButton lang={lang} />
          <PrintSheet
            title={c.title}
            game="connect"
            lang={lang}
            dir="rtl"
            puzzle={<ChoosePrint rounds={rounds} prompt={c.prompt} answers={false} />}
            answers={<ChoosePrint rounds={rounds} prompt={c.prompt} answers />}
          />
        </>
      )}
    />
  );
}

/**
 * This session's sentences on paper (2026-12-14): each with a line for the
 * blank and its four words to circle; the answers page has the sentences
 * whole with the right word underlined.
 */
function ChoosePrint({ rounds, prompt, answers }: { rounds: ChooseRound[]; prompt: string; answers: boolean }) {
  return (
    <>
      {!answers && <p className="gp-sub">{prompt}</p>}
      <ol className="gp-choose" lang="he">
        {rounds.map((r, i) => {
          const parts = r.sentence.split("____");
          const right = r.options[r.correct];
          const joins = / [שו]$/.test(right);
          return (
            <li key={i}>
              <div className="gp-sent">
                <b>{i + 1}.</b>{" "}
                {parts.map((p, k) => (
                  <span key={k}>
                    {/* "למרות ש" and "הואיל ו" join the next word, as fillConnective writes it */}
                    {answers && k > 0 && joins ? p.replace(/^\s+/, "") : p}
                    {k < parts.length - 1 && (answers ? <span className="gp-right">{right}</span> : <span className="gp-blank" />)}
                  </span>
                ))}
              </div>
              {!answers && <div className="gp-opts">{r.options.map((o) => <span key={o}>{o}</span>)}</div>}
            </li>
          );
        })}
      </ol>
    </>
  );
}
