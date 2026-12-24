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
 *
 * Every UI language (Gadi 2026-12-24): the bank in the player's own language
 * (lib/play-content/relations-remote.ts loads it before the first round),
 * the screen texts in it too (choose-copy-langs.json, written by
 * scripts/choose-games-build.mjs), direction and read-aloud by the bank's language.
 */
import { useEffect, useState } from "react";
import type { Band } from "@/lib/grade-bands";
import { SESSION_SIZE } from "@/lib/play-engine";
import { connectiveBandOf } from "@/lib/play-content/connectives";
import { pickRelations } from "@/lib/play-content/relations";
import { bankLangFor, bankLangNow } from "@/lib/play-content/relations-remote";
import { WaitText } from "@/components/WaitText";
import { GameChoose, type ChooseRound } from "./GameChoose";
import { PlayHeader, type PlayT } from "./GameQuiz";
import COPY_LANGS from "./choose-copy-langs.json";

type Copy = { title: string; desc: string; askOpp: string; askSyn: string; noteOpp: (w: string, a: string) => string; noteSyn: (w: string, a: string) => string; loading: string };
const COPY: Record<string, Copy> = {
  he: {
    title: "מילים מנוגדות ונרדפות",
    desc: "מוצאים את ההפך, ואת המילה שאומרת כמעט אותו דבר",
    askOpp: "מה ההפך של המילה?",
    askSyn: "איזו מילה אומרת כמעט אותו דבר?",
    noteOpp: (w, a) => `ההפך של ${w}: ${a}`,
    noteSyn: (w, a) => `${w} ו${a}: כמעט אותו דבר`,
    loading: "מכינים את המילים",
  },
  en: {
    title: "Opposites and synonyms",
    desc: "Find the opposite, and the word that means almost the same",
    askOpp: "What is the opposite of the word?",
    askSyn: "Which word means almost the same?",
    noteOpp: (w, a) => `The opposite of ${w}: ${a}`,
    noteSyn: (w, a) => `${w} and ${a}: almost the same`,
    loading: "Getting the words ready",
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

/** The other 39 interface languages: {w} is the word, {a} the answer. A text that is missing stays English. */
type Row = Partial<Record<"title" | "desc" | "askOpp" | "askSyn" | "noteOpp" | "noteSyn" | "oppTitle" | "oppDesc" | "synTitle" | "synDesc" | "loading", string>>;
const ROWS = COPY_LANGS as Record<string, { relations?: Row }>;
const pair = (tpl: string | undefined, fb: (w: string, a: string) => string) =>
  tpl ? (w: string, a: string) => tpl.replace("{w}", () => w).replace("{a}", () => a) : fb;
const built: Record<string, Copy> = {};
function baseCopy(lang: string): Copy {
  if (COPY[lang]) return COPY[lang];
  const r = ROWS[lang]?.relations;
  if (!r) return COPY.en;
  const en = COPY.en;
  return (built[lang] ??= {
    title: r.title ?? en.title,
    desc: r.desc ?? en.desc,
    askOpp: r.askOpp ?? en.askOpp,
    askSyn: r.askSyn ?? en.askSyn,
    noteOpp: pair(r.noteOpp, en.noteOpp),
    noteSyn: pair(r.noteSyn, en.noteSyn),
    loading: r.loading ?? en.loading,
  });
}
function oneCopy(lang: string, mode: "opp" | "syn"): { title: string; desc: string } {
  const own = ONE[mode][lang];
  if (own) return own;
  const r = ROWS[lang]?.relations;
  const en = ONE[mode].en;
  if (!r) return en;
  return mode === "opp" ? { title: r.oppTitle ?? en.title, desc: r.oppDesc ?? en.desc } : { title: r.synTitle ?? en.title, desc: r.synDesc ?? en.desc };
}
export const relationsCopy = (lang: string, mode: RelationsMode = "both"): Copy => {
  const c = baseCopy(lang);
  return mode === "both" ? c : { ...c, ...oneCopy(lang, mode) };
};

function makeRounds(band: Band | null, c: Copy, mode: RelationsMode, bankLang: string): ChooseRound[] {
  return pickRelations(connectiveBandOf(band), SESSION_SIZE.opposites, mode === "both" ? undefined : mode, bankLang).map((it) => {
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

type Play = { bankLang: string; rounds: ChooseRound[] };

export function GameRelations({ band, onExit, lang, t, mode = "both" }: { band: Band | null; onExit: () => void; lang: string; t: PlayT; mode?: RelationsMode }) {
  const c = relationsCopy(lang, mode);
  // The bank is in memory for Hebrew (and a language played before); the others load first.
  const [play, setPlay] = useState<Play | null>(() => {
    const now = bankLangNow("relations", lang);
    return now ? { bankLang: now, rounds: makeRounds(band, c, mode, now) } : null;
  });
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (play) return;
    let alive = true;
    void bankLangFor("relations", lang).then((bankLang) => {
      if (alive) setPlay({ bankLang, rounds: makeRounds(band, relationsCopy(lang, mode), mode, bankLang) });
    });
    return () => { alive = false; };
  }, [play, lang, band, mode]);

  if (!play) {
    return (
      <div className="wb-play-stage">
        <PlayHeader title={c.title} progress="" onExit={onExit} t={t} />
        <div className="wb-play-question"><WaitText text={c.loading} live /></div>
      </div>
    );
  }
  return (
    <GameChoose
      key={round}
      title={c.title}
      prompt={mode === "syn" ? c.askSyn : c.askOpp}
      rounds={play.rounds}
      contentLang={play.bankLang}
      onExit={onExit}
      onReplay={() => { setPlay({ bankLang: play.bankLang, rounds: makeRounds(band, c, mode, play.bankLang) }); setRound((n) => n + 1); }}
      lang={lang}
      t={t}
    />
  );
}
