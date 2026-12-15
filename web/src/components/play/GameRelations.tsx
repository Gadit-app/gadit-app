"use client";

/**
 * Opposites and synonyms (הפכים ונרדפות), Hebrew (2026-12-12, wave 2 of the
 * council's plan): the "choose the right one" screen on the relations bank,
 * by the player's grade band. An opposite round ends on a sentence that
 * holds both words; a synonym round ends on the same sentence with the
 * synonym in place of the word, so the child hears that it means the same.
 *
 * Two more games on the same bank (Gadi 2026-12-15): opposites alone
 * (מילים מנוגדות) and synonyms alone (מילים נרדפות), `mode` "opp" or "syn".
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
export type RelationsMode = "both" | "opp" | "syn";
/** The title and the card line of each of the three games. */
const ONE: Record<"opp" | "syn", Record<string, { title: string; desc: string }>> = {
  opp: {
    he: { title: "מילים מנוגדות", desc: "מוצאים לכל מילה את ההפך שלה" },
    en: { title: "Opposites", desc: "Find the opposite of each word" },
  },
  syn: {
    he: { title: "מילים נרדפות", desc: "מוצאים מילה שאומרת כמעט אותו דבר" },
    en: { title: "Synonyms", desc: "Find a word that means almost the same" },
  },
};
export const relationsCopy = (lang: string, mode: RelationsMode = "both"): Copy => {
  const c = COPY[lang] ?? COPY.en;
  return mode === "both" ? c : { ...c, ...(ONE[mode][lang] ?? ONE[mode].en) };
};

function makeRounds(band: Band | null, c: Copy, mode: RelationsMode): ChooseRound[] {
  return pickRelations(connectiveBandOf(band), SESSION_SIZE.opposites, mode === "both" ? undefined : mode).map((it) => {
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

export function GameRelations({ band, onExit, lang, t, mode = "both" }: { band: Band | null; onExit: () => void; lang: string; t: PlayT; mode?: RelationsMode }) {
  const c = relationsCopy(lang, mode);
  const [rounds, setRounds] = useState(() => makeRounds(band, c, mode));
  const [round, setRound] = useState(0);
  return (
    <GameChoose
      key={round}
      title={c.title}
      prompt={mode === "syn" ? c.askSyn : c.askOpp}
      rounds={rounds}
      contentLang="he"
      onExit={onExit}
      onReplay={() => { setRounds(makeRounds(band, c, mode)); setRound((n) => n + 1); }}
      lang={lang}
      t={t}
    />
  );
}
