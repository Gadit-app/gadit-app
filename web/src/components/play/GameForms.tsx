"use client";

/**
 * Word forms (צורות המילה), Hebrew (2026-12-12, wave 2 of the council's
 * plan): the "choose the right one" screen on the forms bank, by the
 * player's grade band. The reveal names what the sentence decided: when,
 * how many, masculine or feminine, or who.
 */
import { useState } from "react";
import type { Band } from "@/lib/grade-bands";
import { SESSION_SIZE } from "@/lib/play-engine";
import { connectiveBandOf } from "@/lib/play-content/connectives";
import { CAT_NOTE, pickForms } from "@/lib/play-content/forms";
import { GameChoose, type ChooseRound } from "./GameChoose";
import type { PlayT } from "./GameQuiz";

type Copy = { title: string; desc: string; prompt: string };
const COPY: Record<string, Copy> = {
  he: { title: "צורות המילה", desc: "בוחרים את הצורה של המילה שמתאימה למשפט", prompt: "איזו צורה מתאימה למשפט?" },
  en: { title: "Word forms", desc: "Pick the form of the word that fits the sentence", prompt: "Which form fits the sentence?" },
};
export const formsCopy = (lang: string): Copy => COPY[lang] ?? COPY.en;

function makeRounds(band: Band | null): ChooseRound[] {
  const b = connectiveBandOf(band);
  return pickForms(b, SESSION_SIZE.forms).map((it) => {
    const right = it.o[it.a];
    // The category's name is a school term; the youngest see only what it asks.
    const note = `${right}: ${CAT_NOTE[it.cat]}${b === "g12" ? "" : ` (${it.cat})`}`;
    return { sentence: it.s, options: it.o, correct: it.a, filled: it.s.replace("____", right), note };
  });
}

export function GameForms({ band, onExit, lang, t }: { band: Band | null; onExit: () => void; lang: string; t: PlayT }) {
  const [rounds, setRounds] = useState(() => makeRounds(band));
  const [round, setRound] = useState(0);
  const c = formsCopy(lang);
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
