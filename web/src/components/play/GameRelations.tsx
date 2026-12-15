"use client";

/**
 * Opposites and synonyms (הפכים ונרדפות), Hebrew (2026-12-12, wave 2 of the
 * council's plan): the "choose the right one" screen on the relations bank,
 * by the player's grade band. An opposite round ends on a sentence that
 * holds both words; a synonym round ends on the same sentence with the
 * synonym in place of the word, so the child hears that it means the same.
 */
import { useState } from "react";
import type { Band } from "@/lib/grade-bands";
import { SESSION_SIZE } from "@/lib/play-engine";
import { connectiveBandOf } from "@/lib/play-content/connectives";
import { pickRelations } from "@/lib/play-content/relations";
import { GameChoose, type ChooseRound } from "./GameChoose";
import type { PlayT } from "./GameQuiz";

type Copy = { title: string; desc: string; askOpp: string; askSyn: string; noteOpp: (w: string, a: string) => string; noteSyn: (w: string, a: string) => string };
const COPY: Record<string, Copy> = {
  he: {
    title: "מילים מנוגדות ונרדפות",
    desc: "מוצאים את ההפך, ואת המילה שאומרת כמעט אותו דבר",
    askOpp: "מה ההפך של המילה?",
    askSyn: "איזו מילה אומרת כמעט אותו דבר?",
    noteOpp: (w, a) => `ההפך של ${w}: ${a}`,
    noteSyn: (w, a) => `${w} ו${a}: כמעט אותו דבר`,
  },
  en: {
    title: "Opposites and synonyms",
    desc: "Find the opposite, and the word that means almost the same",
    askOpp: "What is the opposite of the word?",
    askSyn: "Which word means almost the same?",
    noteOpp: (w, a) => `The opposite of ${w}: ${a}`,
    noteSyn: (w, a) => `${w} and ${a}: almost the same`,
  },
};
export const relationsCopy = (lang: string): Copy => COPY[lang] ?? COPY.en;

function makeRounds(band: Band | null, c: Copy): ChooseRound[] {
  return pickRelations(connectiveBandOf(band), SESSION_SIZE.opposites).map((it) => {
    const options = [it.a, ...it.d];
    for (let i = options.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [options[i], options[j]] = [options[j], options[i]]; }
    const opp = it.kind === "opp";
    return {
      sentence: it.w,
      options,
      correct: options.indexOf(it.a),
      // The example sentence as written (QA 2026-12-14: with the synonym swapped in, gender and number
      // often broke, "המכונית נסעה בדרך הראשי"); the note under it pairs the two words.
      filled: it.ex,
      note: opp ? c.noteOpp(it.w, it.a) : c.noteSyn(it.w, it.a),
      prompt: opp ? c.askOpp : c.askSyn,
    };
  });
}

export function GameRelations({ band, onExit, lang, t }: { band: Band | null; onExit: () => void; lang: string; t: PlayT }) {
  const c = relationsCopy(lang);
  const [rounds, setRounds] = useState(() => makeRounds(band, c));
  const [round, setRound] = useState(0);
  return (
    <GameChoose
      key={round}
      title={c.title}
      prompt={c.askOpp}
      rounds={rounds}
      contentLang="he"
      onExit={onExit}
      onReplay={() => { setRounds(makeRounds(band, c)); setRound((n) => n + 1); }}
      lang={lang}
      t={t}
    />
  );
}
