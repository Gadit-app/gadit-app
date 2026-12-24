"use client";

/**
 * Connectives (מילות קישור), Hebrew (2026-12-12, wave 1 of the council's
 * plan): the "choose the right one" screen on the connectives bank, by the
 * player's grade band. Wording approved by Gadi 2026-12-12.
 *
 * Every UI language (Gadi 2026-12-24): the bank in the player's own language,
 * with that language's own connecting words (lib/play-content/relations-remote.ts
 * loads it before the first round); the screen, what each role does and the
 * role's school name in it too (choose-copy-langs.json, written by
 * scripts/choose-games-build.mjs); direction, read-aloud and print by the bank's language.
 */
import { useEffect, useState } from "react";
import type { Band } from "@/lib/grade-bands";
import { SESSION_SIZE, dirForLang } from "@/lib/play-engine";
import { connectiveBandOf, fillConnective, pickConnectives, ROLE_NOTE, type ConnectiveRole } from "@/lib/play-content/connectives";
import { bankLangFor, bankLangNow } from "@/lib/play-content/relations-remote";
import { WaitText } from "@/components/WaitText";
import { GameChoose, type ChooseRound } from "./GameChoose";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { PrintButton, PrintSheet, usePrintOpen } from "./PrintSheet";
import COPY_LANGS from "./choose-copy-langs.json";

type Copy = { title: string; desc: string; prompt: string; loading: string };
const COPY: Record<string, Copy> = {
  he: { title: "מילות קישור", desc: "בוחרים את המילה שמחברת את המשפט", prompt: "איזו מילה מחברת את המשפט?", loading: "מכינים את המשפטים" },
  en: { title: "Connecting words", desc: "Pick the word that joins the sentence", prompt: "Which word joins the sentence?", loading: "Getting the sentences ready" },
};
/** What each role does and its school name, in English (the Hebrew ones are the bank's own). */
const EN_NOTE: Record<ConnectiveRole, string> = {
  "הוספה": "adds one more thing",
  "ניגוד": "joins two opposite things",
  "ויתור": "something happened, even though something could have stopped it",
  "סיבה": "says why",
  "תוצאה": "says what happened because of it",
  "תכלית": "says what for",
  "תנאי": "says what has to happen first",
  "זמן": "says when",
  "ברירה": "choosing one of two",
};
const EN_NAME: Record<ConnectiveRole, string> = {
  "הוספה": "addition", "ניגוד": "contrast", "ויתור": "concession", "סיבה": "cause", "תוצאה": "result",
  "תכלית": "purpose", "תנאי": "condition", "זמן": "time", "ברירה": "choice",
};

/** The other 39 interface languages. A text that is missing stays English. */
type Row = Partial<Record<keyof Copy, string>> & { notes?: Partial<Record<ConnectiveRole, string>>; names?: Partial<Record<ConnectiveRole, string>> };
const ROWS = COPY_LANGS as Record<string, { connectives?: Row }>;
const built: Record<string, Copy> = {};
export const connectivesCopy = (lang: string): Copy => {
  if (COPY[lang]) return COPY[lang];
  const r = ROWS[lang]?.connectives;
  if (!r) return COPY.en;
  const en = COPY.en;
  return (built[lang] ??= { title: r.title ?? en.title, desc: r.desc ?? en.desc, prompt: r.prompt ?? en.prompt, loading: r.loading ?? en.loading });
};
const roleNote = (lang: string, role: ConnectiveRole) =>
  lang === "he" ? ROLE_NOTE[role] : ROWS[lang]?.connectives?.notes?.[role] ?? EN_NOTE[role];
const roleName = (lang: string, role: ConnectiveRole) =>
  lang === "he" ? role : ROWS[lang]?.connectives?.names?.[role] ?? EN_NAME[role];

function makeRounds(band: Band | null, lang: string, bankLang: string): ChooseRound[] {
  const b = connectiveBandOf(band);
  return pickConnectives(b, SESSION_SIZE.connect, bankLang).map((it) => {
    const right = it.o[it.a];
    // The role's name is a school term; the youngest see only what it does.
    const note = `${right}: ${roleNote(lang, it.role)}${b === "g12" ? "" : ` (${roleName(lang, it.role)})`}`;
    return { sentence: it.s, options: it.o, correct: it.a, filled: fillConnective(it.s, right, bankLang), note };
  });
}

type Play = { bankLang: string; rounds: ChooseRound[] };

export function GameConnectives({ band, onExit, lang, t }: { band: Band | null; onExit: () => void; lang: string; t: PlayT }) {
  // The bank is in memory for Hebrew (and a language played before); the others load first.
  const [play, setPlay] = useState<Play | null>(() => {
    const now = bankLangNow("connectives", lang);
    return now ? { bankLang: now, rounds: makeRounds(band, lang, now) } : null;
  });
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (play) return;
    let alive = true;
    void bankLangFor("connectives", lang).then((bankLang) => {
      if (alive) setPlay({ bankLang, rounds: makeRounds(band, lang, bankLang) });
    });
    return () => { alive = false; };
  }, [play, lang, band]);
  const c = connectivesCopy(lang);
  const printOpen = usePrintOpen(lang);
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
      footer={printOpen && (
        <>
          <PrintButton lang={lang} />
          <PrintSheet
            title={c.title}
            game="connect"
            lang={lang}
            dir={dirForLang(bankLang)}
            puzzle={<ChoosePrint rounds={rounds} prompt={c.prompt} answers={false} bankLang={bankLang} />}
            answers={<ChoosePrint rounds={rounds} prompt={c.prompt} answers bankLang={bankLang} />}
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
function ChoosePrint({ rounds, prompt, answers, bankLang }: { rounds: ChooseRound[]; prompt: string; answers: boolean; bankLang: string }) {
  return (
    <>
      {!answers && <p className="gp-sub">{prompt}</p>}
      <ol className="gp-choose" lang={bankLang} dir={dirForLang(bankLang)}>
        {rounds.map((r, i) => {
          const parts = r.sentence.split("____");
          const right = r.options[r.correct];
          const joins = / [שו]$/.test(right);
          // the word as the filled sentence writes it (a capital at the start of a sentence)
          const shown = !joins && /^[\s¿¡"'«„“(]*$/.test(parts[0]) ? fillConnective("____", right, bankLang) : right;
          return (
            <li key={i}>
              <div className="gp-sent">
                <b>{i + 1}.</b>{" "}
                {parts.map((p, k) => (
                  <span key={k}>
                    {/* "למרות ש" and "הואיל ו" join the next word, as fillConnective writes it */}
                    {answers && k > 0 && joins ? p.replace(/^\s+/, "") : p}
                    {k < parts.length - 1 && (answers ? <span className="gp-right">{shown}</span> : <span className="gp-blank" />)}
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
