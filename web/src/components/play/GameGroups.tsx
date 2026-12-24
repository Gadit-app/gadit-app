"use client";

/**
 * Sort into groups (מיון לקבוצות, 2026-12-14, from the scan of nirim4kids.com).
 * Two or three baskets, each a group with its emoji; one word at a time,
 * with its picture when the house has one. The child taps the basket it
 * belongs in. A right tap drops it in; a wrong tap wobbles, the right basket
 * lights up and the word goes there. A word put right at the first tap
 * counts. A session is two sorts of the child's band. On paper, the words
 * and a column for each group.
 */
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import type { Band } from "@/lib/grade-bands";
import { sfx } from "@/lib/game-sfx";
import { useNiqqud } from "@/lib/niqqud-display";
import { hasGroupsBank, makeRound, perGroup, setsFor, type GroupRound } from "@/lib/play-content/groups";
import { ensureGroups } from "@/lib/play-content/groups-remote";
import { useLangSpeech } from "./use-lang-speech";
import GROUPS_LANGS from "./groups-langs.json";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";
import { PrintButton, PrintSheet, usePrintOpen } from "./PrintSheet";

const SORTS = 2;
type Copy = { title: string; desc: string; ask: string; hear: string; wrong: (g: string) => string; printAsk: string; bank: string };
const COPY: Record<string, Copy> = {
  he: {
    title: "מיון לקבוצות",
    desc: "ממיינים כל מילה לקבוצה שלה",
    ask: "לאיזו קבוצה שייכת המילה?",
    hear: "לשמוע את המילה",
    wrong: (g) => `המילה שייכת לקבוצה: ${g}`,
    printAsk: "כתבו כל מילה בעמודה של הקבוצה שלה",
    bank: "המילים",
  },
  en: {
    title: "Sort into groups",
    desc: "Put each word in its group",
    ask: "Which group does the word belong to?",
    hear: "Hear the word",
    wrong: (g) => `The word belongs to: ${g}`,
    printAsk: "Write each word in its group's column",
    bank: "The words",
  },
};
/** The other 39 interface languages (scripts/sort-story-build.mjs copy, 2026-12-24): {g} is the group's name. A missing text stays English. */
type CopyRow = Partial<Record<"title" | "desc" | "ask" | "hear" | "wrong" | "printAsk" | "bank", string>>;
const ROWS = GROUPS_LANGS as Record<string, CopyRow>;
const built: Record<string, Copy> = {};
export const groupsCopy = (lang: string): Copy => {
  if (COPY[lang]) return COPY[lang];
  const r = ROWS[lang];
  if (!r) return COPY.en;
  const en = COPY.en;
  return (built[lang] ??= {
    title: r.title || en.title, desc: r.desc || en.desc, ask: r.ask || en.ask, hear: r.hear || en.hear,
    wrong: r.wrong ? (g) => r.wrong!.replace("{g}", () => g) : en.wrong,
    printAsk: r.printAsk || en.printAsk, bank: r.bank || en.bank,
  });
};

/** The words' writing direction. */
const dirOf = (lang: string): "rtl" | "ltr" => (lang === "he" || lang === "ar" || lang === "fa" ? "rtl" : "ltr");

function makeSession(band: Band | null, lang: string): GroupRound[] {
  return setsFor(band, lang).slice(0, SORTS).map((s) => makeRound(s, perGroup(band, s.cats.length)));
}

type Props = { band: Band | null; onExit: () => void; lang: string; t: PlayT };

/** The game, once the bank of the interface language is loaded (a link straight into the game included). */
export function GameGroups(props: Props) {
  const { lang } = props;
  const [ready, setReady] = useState(() => hasGroupsBank(lang));
  useEffect(() => {
    if (hasGroupsBank(lang)) return;
    let alive = true;
    void ensureGroups(lang).then(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, [lang]);
  if (!ready && !hasGroupsBank(lang)) return <div className="wb-play-stage" aria-busy="true" />;
  return <GroupsBoard key={lang} {...props} />;
}

function GroupsBoard({ band, onExit, lang, t }: Props) {
  const c = groupsCopy(lang);
  // The words' language: the interface language once its bank is loaded (groups-remote.ts), else Hebrew.
  const cl = hasGroupsBank(lang) ? lang : "he";
  const dir = dirOf(cl);
  const { user } = useAuth();
  const { nq } = useNiqqud();
  const speech = useLangSpeech(cl);
  const [seed, setSeed] = useState(0);
  const session = useMemo(() => makeSession(band, cl), [seed, band, cl]); // eslint-disable-line react-hooks/exhaustive-deps
  const [sortIdx, setSortIdx] = useState(0);
  const [wordIdx, setWordIdx] = useState(0);
  // The words already in each basket (of this sort), and the basket a wrong tap lit up.
  const [inBasket, setInBasket] = useState<string[][]>([]);
  const [shown, setShown] = useState<{ right: number; tried: number } | null>(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<Array<{ word: string; meaning: string }>>([]);
  const [pics, setPics] = useState<Record<string, string>>({});
  const printOpen = usePrintOpen(lang);
  const total = session.reduce((a, r) => a + r.words.length, 0);

  // Pictures for the younger sorts (house pictures only; never drawn here).
  useEffect(() => {
    if (!user || !session.length) return;
    let alive = true;
    const words = [...new Set(session.flatMap((r) => r.words.map((w) => w.en)).filter(Boolean))];
    if (!words.length) return;
    void (async () => {
      try {
        const res = await fetch("/api/play/images", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
          body: JSON.stringify({ words, pick: true }),
        });
        const got = res.ok ? (((await res.json()) as { images?: Record<string, string> }).images ?? {}) : {};
        if (!alive) return;
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(got)) out[k.toLowerCase()] = v;
        setPics(out);
      } catch { /* the words still show */ }
    })();
    return () => { alive = false; };
  }, [user, session]);

  const round = session[sortIdx];
  if (!round) {
    return (
      <GameResult
        data={{ title: c.title, score, total, missed }}
        onExit={onExit}
        onReplay={() => { setSeed((s) => s + 1); setSortIdx(0); setWordIdx(0); setInBasket([]); setShown(null); setScore(0); setMissed([]); }}
        lang={lang}
        t={t}
      />
    );
  }
  const word = round.words[wordIdx];
  const baskets = round.set.cats.map((_, g) => inBasket[g] ?? []);
  const done = wordIdx >= round.words.length;

  const drop = (g: number) => {
    if (!word || shown) return;
    const right = word.g;
    const add = () => setInBasket((b) => { const nb = round.set.cats.map((_, k) => [...(b[k] ?? [])]); nb[right].push(word.w); return nb; });
    if (g === right) {
      sfx.correct();
      setScore((s) => s + 1);
      add();
      setWordIdx((n) => n + 1);
    } else {
      sfx.wrong();
      setMissed((m) => [...m, { word: word.w, meaning: round.set.cats[right][0] }]);
      setShown({ right, tried: g });
    }
  };
  const goOn = () => {
    if (!word || !shown) return;
    setInBasket((b) => { const nb = round.set.cats.map((_, k) => [...(b[k] ?? [])]); nb[word.g].push(word.w); return nb; });
    setShown(null);
    setWordIdx((n) => n + 1);
  };
  const nextSort = () => { speech.stop(); setSortIdx((n) => n + 1); setWordIdx(0); setInBasket([]); setShown(null); };
  const pic = word?.en ? pics[word.en.toLowerCase()] : undefined;

  return (
    <div className="wb-play-stage">
      <style>{GR_CSS}</style>
      <PlayHeader title={c.title} progress={`${Math.min(wordIdx + 1, round.words.length)}/${round.words.length}`} score={score} onExit={() => { speech.stop(); onExit(); }} t={t} />
      <div className="wb-play-question gr-card">
        {!done && word && (
          <>
            <div className="wb-play-question-eyebrow">{c.ask}</div>
            {pic && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="gr-pic" src={pic} alt="" width={110} height={110} />
            )}
            <div className="gr-word-row">
              <span className="gr-word" dir={dir} lang={cl}>{nq(word.w)}</span>
              <button type="button" className="gr-hear" onClick={() => void speech.speak(word.w)} aria-label={c.hear}>🔊</button>
            </div>
            {shown && <div className="gr-why">{c.wrong(round.set.cats[shown.right][0])}</div>}
          </>
        )}
        {done && <div className="gr-done" aria-live="polite">✔</div>}
      </div>
      <div className={`gr-baskets is-${round.set.cats.length}`} dir={dir} lang={cl}>
        {round.set.cats.map(([name, emoji], g) => {
          const cls = `gr-basket${shown?.right === g ? " is-right" : ""}${shown?.tried === g ? " is-tried" : ""}`;
          return (
            <button key={name} type="button" className={cls} onClick={() => drop(g)} aria-disabled={done || !!shown || undefined}>
              <span className="gr-emoji" aria-hidden="true">{emoji}</span>
              <span className="gr-name">{name}</span>
              <span className="gr-in">{baskets[g].map((w) => <span key={w}>{nq(w)}</span>)}</span>
            </button>
          );
        })}
      </div>
      {shown && <button type="button" className="wb-play-next" onClick={goOn}>{t.playNext}</button>}
      {done && <button type="button" className="wb-play-next" onClick={nextSort}>{sortIdx + 1 >= session.length ? t.playFinish : t.playNext}</button>}
      {printOpen && (
        <div className="gr-print">
          <PrintButton lang={lang} />
          <PrintSheet
            title={c.title}
            game="groups"
            lang={lang}
            dir={dir}
            puzzle={<GrPrint session={session} ask={c.printAsk} bank={c.bank} answers={false} lang={cl} />}
            answers={<GrPrint session={session} ask={c.printAsk} bank={c.bank} answers lang={cl} />}
          />
        </div>
      )}
    </div>
  );
}

/** The session's sorts on paper: the words, then a column for each group with lines (filled on the answers page). */
function GrPrint({ session, ask, bank, answers, lang }: { session: GroupRound[]; ask: string; bank: string; answers: boolean; lang: string }) {
  return (
    <>
      <p className="gp-sub">{ask}</p>
      {session.map((r) => {
        const cols = r.set.cats.map((_, g) => r.words.filter((w) => w.g === g).map((w) => w.w));
        const rows = Math.max(...cols.map((x) => x.length));
        return (
          <section key={r.set.k} className="gp-sort" dir={dirOf(lang)} lang={lang}>
            {!answers && <div className="gp-bank"><b>{bank}:</b> {r.words.map((w) => w.w).join(" · ")}</div>}
            <table>
              <thead><tr>{r.set.cats.map(([name, emoji]) => <th key={name}>{emoji} {name}</th>)}</tr></thead>
              <tbody>
                {Array.from({ length: rows }, (_, k) => (
                  <tr key={k}>{cols.map((col, g) => <td key={g}>{answers ? col[k] ?? "" : ""}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      })}
    </>
  );
}

const GR_CSS = `
.wordbook .wb-play-question.gr-card { display: grid; justify-items: center; gap: 10px; padding: 14px 12px 16px; min-height: 150px; }
.gr-pic { width: 110px; height: 110px; object-fit: contain; border-radius: 16px; }
.gr-word-row { display: flex; align-items: center; gap: 12px; }
.gr-word { font-family: var(--wb-font-display, inherit); font-size: clamp(34px, 9vw, 44px); font-weight: 800; line-height: 1.5; color: var(--wb-ink, #0f172a); }
.gr-hear { flex: none; width: 46px; height: 46px; border: 0; border-radius: 50%; background: #0a7472; color: #fff; font-size: 20px; cursor: pointer; box-shadow: 0 3px 0 #075452; }
.gr-why { font-size: 17px; font-weight: 700; color: #0a7472; }
.gr-done { font-size: 54px; color: #10B981; }
.gr-baskets { display: grid; gap: 10px; margin-top: 14px; }
.gr-baskets.is-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.gr-baskets.is-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.gr-basket { font: inherit; display: grid; justify-items: center; align-content: start; gap: 4px; min-height: 150px; padding: 10px 6px; border-radius: 20px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; transition: transform 120ms; }
.gr-basket:active { transform: scale(0.97); }
.gr-basket.is-right { border-color: #10B981; box-shadow: 0 0 0 4px #10B98133; }
.gr-basket.is-tried { animation: gr-wobble 360ms ease; border-color: #EF4444; }
.gr-emoji { font-size: 34px; line-height: 1.2; }
.gr-name { font-size: 17px; font-weight: 800; text-align: center; }
.gr-in { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; }
.gr-in span { font-size: 13px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: #e0f2f1; color: #0a7472; }
.gr-print { display: flex; justify-content: center; margin-top: 14px; }
@keyframes gr-wobble { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@media (prefers-reduced-motion: reduce) { .gr-basket { transition: none; } .gr-basket.is-tried { animation: none; } }
`;
