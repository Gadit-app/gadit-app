"use client";

/**
 * Word forms (צורות המילה), Hebrew (2026-12-12, wave 2 of the council's
 * plan): the "choose the right one" screen on the forms bank, by the
 * player's grade band. The reveal names what the sentence decided: when,
 * how many, masculine or feminine, or who.
 *
 * Every UI language whose words change form (2026-12-26): the bank in the
 * player's own language (lib/play-content/forms-remote.ts loads it before the
 * first round), with only that language's categories (the cases where its
 * schools teach them, no gender in English); the screen, each category's
 * note and school name in it too (forms-langs.json, written by
 * scripts/forms-build.mjs); direction and read-aloud by the bank's language.
 */
import { useEffect, useState } from "react";
import type { Band } from "@/lib/grade-bands";
import { SESSION_SIZE } from "@/lib/play-engine";
import { connectiveBandOf } from "@/lib/play-content/connectives";
import { FORMS_LANGS, formCatText, pickForms } from "@/lib/play-content/forms";
import { formsBankLang, formsBankLangNow } from "@/lib/play-content/forms-remote";
import { WaitText } from "@/components/WaitText";
import { GameChoose, type ChooseRound } from "./GameChoose";
import { PlayHeader, type PlayT } from "./GameQuiz";

type Copy = { title: string; desc: string; prompt: string; loading: string };
const COPY: Record<string, Copy> = {
  he: { title: "צורות המילה", desc: "בוחרים את הצורה של המילה שמתאימה למשפט", prompt: "איזו צורה מתאימה למשפט?", loading: "מכינים את המשפטים" },
  en: { title: "Word forms", desc: "Pick the form of the word that fits the sentence", prompt: "Which form fits the sentence?", loading: "Getting the sentences ready" },
};
/** The other languages with a bank. A text that is missing stays English. */
const built: Record<string, Copy> = {};
export const formsCopy = (lang: string): Copy => {
  if (COPY[lang]) return COPY[lang];
  const r = FORMS_LANGS[lang];
  if (!r) return COPY.en;
  const en = COPY.en;
  return (built[lang] ??= { title: r.title ?? en.title, desc: r.desc ?? en.desc, prompt: r.prompt ?? en.prompt, loading: r.loading ?? en.loading });
};

function makeRounds(band: Band | null, lang: string, bankLang: string): ChooseRound[] {
  const b = connectiveBandOf(band);
  return pickForms(b, SESSION_SIZE.forms, bankLang).map((it) => {
    const right = it.o[it.a];
    const { name, note } = formCatText(lang, it.cat);
    // The category's name is a school term; the youngest see only what it asks.
    const text = `${right}: ${note}${b === "g12" ? "" : ` (${name})`}`;
    return { sentence: it.s, options: it.o, correct: it.a, filled: it.s.replace("____", () => right), note: text };
  });
}

type Play = { bankLang: string; rounds: ChooseRound[] };

export function GameForms({ band, onExit, lang, t }: { band: Band | null; onExit: () => void; lang: string; t: PlayT }) {
  // The bank is in memory for Hebrew (and a language played before); the others load first.
  const [play, setPlay] = useState<Play | null>(() => {
    const now = formsBankLangNow(lang);
    return now ? { bankLang: now, rounds: makeRounds(band, lang, now) } : null;
  });
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (play) return;
    let alive = true;
    void formsBankLang(lang).then((bankLang) => {
      if (alive) setPlay({ bankLang, rounds: makeRounds(band, lang, bankLang) });
    });
    return () => { alive = false; };
  }, [play, lang, band]);
  const c = formsCopy(lang);
  if (!play) {
    return (
      <div className="wb-play-stage">
        <PlayHeader title={c.title} progress="" onExit={onExit} t={t} />
        <div className="wb-play-question"><WaitText text={c.loading} live /></div>
      </div>
    );
  }
  const { rounds, bankLang } = play;
  return (
    <GameChoose
      key={round}
      title={c.title}
      prompt={c.prompt}
      rounds={rounds}
      contentLang={bankLang}
      onExit={onExit}
      onReplay={() => { setPlay({ bankLang, rounds: makeRounds(band, lang, bankLang) }); setRound((n) => n + 1); }}
      lang={lang}
      t={t}
    />
  );
}
