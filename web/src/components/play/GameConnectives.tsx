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
    />
  );
}
