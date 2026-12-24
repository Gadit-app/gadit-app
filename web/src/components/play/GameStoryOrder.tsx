"use client";

/**
 * A story in order (סיפור ברצף, 2026-12-14, from the scan of nirim4kids.com).
 * A short story's sentences come mixed; the child taps them in the order
 * they happened, and each one tapped takes the next number. A tap on a
 * numbered sentence sends it back. When all are numbered, "check": the
 * sentences in their place stay, the others go back to try again. A story
 * put right at the first check counts. Each sentence can be heard.
 * The stories come from lib/play-content/story-order.ts; on paper, the
 * sentences mixed with a box for each number.
 */
import { useEffect, useMemo, useState } from "react";
import type { Band } from "@/lib/grade-bands";
import { sfx } from "@/lib/game-sfx";
import { useNiqqud } from "@/lib/niqqud-display";
import { SESSION_SIZE } from "@/lib/play-engine";
import { hasStoryBank, mixedOrder, pickStories, type Story } from "@/lib/play-content/story-order";
import { ensureStoryOrder } from "@/lib/play-content/story-order-remote";
import { useLangSpeech } from "./use-lang-speech";
import STORY_LANGS from "./story-order-langs.json";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";
import { PrintButton, PrintSheet, usePrintOpen } from "./PrintSheet";

type Copy = { title: string; desc: string; ask: string; check: string; again: string; retry: string; done: string; hear: string; printAsk: string; dir: "rtl" | "ltr" };
const COPY: Record<string, Copy> = {
  he: {
    title: "סיפור ברצף",
    desc: "מסדרים את משפטי הסיפור לפי הסדר שבו הדברים קרו",
    ask: "מה קרה קודם? הקישו על המשפטים לפי הסדר",
    check: "בדיקה",
    again: "המשפטים שבמקום נשארו. נסו לסדר את השאר",
    retry: "נסו שוב: מה קרה קודם?",
    done: "הסיפור מסודר",
    hear: "לשמוע את המשפט",
    printAsk: "כתבו בכל משבצת את מספר המשפט לפי סדר הסיפור",
    dir: "rtl",
  },
  en: {
    title: "A story in order",
    desc: "Put the story's sentences in the order things happened",
    ask: "What happened first? Tap the sentences in order",
    check: "Check",
    again: "The sentences in place stayed. Try to order the rest",
    retry: "Try again: what happened first?",
    done: "The story is in order",
    hear: "Hear the sentence",
    printAsk: "Write in each box the sentence's number in the story",
    dir: "ltr",
  },
};
/** The writing direction of a language. */
const dirOf = (lang: string): "rtl" | "ltr" => (lang === "he" || lang === "ar" || lang === "fa" ? "rtl" : "ltr");
/** The other 39 interface languages (scripts/sort-story-build.mjs copy, 2026-12-24). A missing text stays English. */
type CopyKey = "title" | "desc" | "ask" | "check" | "again" | "retry" | "done" | "hear" | "printAsk";
const ROWS = STORY_LANGS as Record<string, Partial<Record<CopyKey, string>>>;
const built: Record<string, Copy> = {};
export const storyOrderCopy = (lang: string): Copy => {
  if (COPY[lang]) return COPY[lang];
  const r = ROWS[lang];
  if (!r) return COPY.en;
  const en = COPY.en;
  const pick = (k: CopyKey) => r[k] || en[k];
  return (built[lang] ??= {
    title: pick("title"), desc: pick("desc"), ask: pick("ask"), check: pick("check"), again: pick("again"),
    retry: pick("retry"), done: pick("done"), hear: pick("hear"), printAsk: pick("printAsk"), dir: dirOf(lang),
  });
};

type Props = { band: Band | null; onExit: () => void; lang: string; t: PlayT };

/** The game, once the stories of the interface language are loaded (a link straight into the game included). */
export function GameStoryOrder(props: Props) {
  const { lang } = props;
  const [ready, setReady] = useState(() => hasStoryBank(lang));
  useEffect(() => {
    if (hasStoryBank(lang)) return;
    let alive = true;
    void ensureStoryOrder(lang).then(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, [lang]);
  if (!ready && !hasStoryBank(lang)) return <div className="wb-play-stage" aria-busy="true" />;
  return <StoryGame key={lang} {...props} />;
}

function StoryGame({ band, onExit, lang, t }: Props) {
  const c = storyOrderCopy(lang);
  // The stories' language: the interface language once its stories are loaded (story-order-remote.ts), else Hebrew.
  const cl = hasStoryBank(lang) ? lang : "he";
  const [seed, setSeed] = useState(0);
  const stories = useMemo(() => pickStories(band, SESSION_SIZE.storyorder, cl), [seed, band, cl]); // eslint-disable-line react-hooks/exhaustive-deps
  const mixes = useMemo(() => stories.map((s) => mixedOrder(s.s.length)), [stories]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const printOpen = usePrintOpen(lang);

  if (idx >= stories.length) {
    return (
      <GameResult
        data={{ title: c.title, score, total: stories.length }}
        onExit={onExit}
        onReplay={() => { setSeed((s) => s + 1); setIdx(0); setScore(0); }}
        lang={lang}
        t={t}
      />
    );
  }
  return (
    <div className="wb-play-stage">
      <style>{SO_CSS}</style>
      <PlayHeader title={c.title} progress={`${idx + 1}/${stories.length}`} score={score} onExit={onExit} t={t} />
      <StoryBoard
        key={`${seed}-${idx}`}
        story={stories[idx]}
        mix={mixes[idx]}
        c={c}
        cl={cl}
        onSolved={(first) => { if (first) setScore((s) => s + 1); }}
        onNext={() => setIdx((n) => n + 1)}
        last={idx + 1 >= stories.length}
        t={t}
      />
      {printOpen && (
        <div className="so-print">
          <PrintButton lang={lang} />
          <PrintSheet
            title={c.title}
            game="storyorder"
            lang={lang}
            dir={dirOf(cl)}
            puzzle={<SoPrint stories={stories} mixes={mixes} ask={c.printAsk} answers={false} lang={cl} />}
            answers={<SoPrint stories={stories} mixes={mixes} ask={c.printAsk} answers lang={cl} />}
          />
        </div>
      )}
    </div>
  );
}

function StoryBoard({ story, mix, c, cl, onSolved, onNext, last, t }: {
  story: Story; mix: number[]; c: Copy; cl: string; onSolved: (first: boolean) => void; onNext: () => void; last: boolean; t: PlayT;
}) {
  const { nq } = useNiqqud();
  const speech = useLangSpeech(cl);
  const dir = dirOf(cl);
  // The sentences tapped so far, in the order tapped (indexes into story.s); the ones locked in place after a check.
  const [placed, setPlaced] = useState<number[]>([]);
  const [locked, setLocked] = useState<Set<number>>(new Set());
  const [checks, setChecks] = useState(0);
  const [wrongFlash, setWrongFlash] = useState<Set<number>>(new Set());
  const [solved, setSolved] = useState(false);
  const n = story.s.length;
  const left = mix.filter((i) => !placed.includes(i));

  const place = (i: number) => { if (solved) return; sfx.tap(); setWrongFlash(new Set()); setPlaced((p) => [...p, i]); };
  const unplace = (pos: number) => {
    if (solved || locked.has(pos)) return;
    sfx.tap();
    // Only the sentences after the last locked one can go back, and with them the ones after it.
    setPlaced((p) => p.slice(0, pos));
  };
  const check = () => {
    const right = placed.map((i, pos) => i === pos);
    const nextChecks = checks + 1;
    setChecks(nextChecks);
    if (right.every(Boolean)) {
      sfx.correct();
      setSolved(true);
      onSolved(nextChecks === 1);
      return;
    }
    sfx.wrong();
    // The right ones from the start stay; from the first wrong one on, all go back.
    const firstWrong = right.indexOf(false);
    setLocked(new Set(Array.from({ length: firstWrong }, (_, k) => k)));
    setWrongFlash(new Set(placed.slice(firstWrong).filter((i, k) => i !== firstWrong + k)));
    setPlaced((p) => p.slice(0, firstWrong));
  };

  return (
    <>
      <div className="wb-play-question so-card">
        <div className="so-title" dir={dir} lang={cl}><span aria-hidden="true">{story.e}</span> {nq(story.t)}</div>
        <div className="wb-play-question-eyebrow">{solved ? c.done : checks > 0 && placed.length < n ? (locked.size ? c.again : c.retry) : c.ask}</div>
        <ol className="so-slots" dir={dir} lang={cl}>
          {Array.from({ length: n }, (_, pos) => {
            const i = placed[pos];
            const has = i !== undefined;
            return (
              <li key={pos} className={`so-slot${has ? " is-full" : ""}${locked.has(pos) || solved ? " is-right" : ""}`}>
                <span className="so-num">{pos + 1}</span>
                {has ? (
                  <button type="button" className="so-sent" onClick={() => unplace(pos)}>{nq(story.s[i])}</button>
                ) : <span className="so-empty" />}
              </li>
            );
          })}
        </ol>
      </div>
      {!solved && left.length > 0 && (
        <div className="so-pool" dir={dir} lang={cl}>
          {left.map((i) => (
            <div key={i} className={`so-card-row${wrongFlash.has(i) ? " is-back" : ""}`}>
              <button type="button" className="so-pick" onClick={() => place(i)}>{nq(story.s[i])}</button>
              <button type="button" className="so-hear" onClick={() => void speech.speak(story.s[i])} aria-label={c.hear}>🔊</button>
            </div>
          ))}
        </div>
      )}
      {!solved && left.length === 0 && (
        <button type="button" className="wb-play-next" onClick={check}>{c.check}</button>
      )}
      {solved && (
        <button type="button" className="wb-play-next" onClick={() => { speech.stop(); onNext(); }}>{last ? t.playFinish : t.playNext}</button>
      )}
    </>
  );
}

/** The session's stories on paper: the sentences mixed, a box before each for its number; the answers page has them in order. */
function SoPrint({ stories, mixes, ask, answers, lang }: { stories: Story[]; mixes: number[][]; ask: string; answers: boolean; lang: string }) {
  return (
    <>
      <p className="gp-sub">{ask}</p>
      {stories.map((st, k) => (
        <section key={st.t} className="gp-story" dir={dirOf(lang)} lang={lang}>
          <h2>{st.t}</h2>
          <ul>
            {(answers ? st.s.map((_, i) => i) : mixes[k]).map((i) => (
              <li key={i}><span className="gp-box">{answers ? i + 1 : ""}</span>{st.s[i]}</li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

const SO_CSS = `
.wordbook .wb-play-question.so-card { display: grid; gap: 10px; padding: 14px 12px 16px; }
.so-title { font-size: 20px; font-weight: 800; text-align: center; color: var(--wb-ink, #0f172a); }
.so-slots { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.so-slot { display: flex; align-items: stretch; gap: 8px; min-height: 48px; }
.so-num { flex: none; display: grid; place-items: center; width: 34px; border-radius: 12px; background: #e0f2f1; color: #0a7472; font-weight: 800; font-size: 18px; }
.so-empty { flex: 1; border: 2px dashed var(--wb-border, #cbd5e1); border-radius: 14px; }
.so-sent { flex: 1; font: inherit; font-size: 18px; font-weight: 600; line-height: 1.5; text-align: start; padding: 8px 12px; border-radius: 14px; border: 2px solid #94a3b8; background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; }
.so-slot.is-right .so-sent { border-color: #10B981; background: #ecfdf5; cursor: default; }
.so-slot.is-right .so-num { background: #10B981; color: #fff; }
.so-pool { display: grid; gap: 8px; margin-top: 14px; }
.so-card-row { display: flex; gap: 8px; align-items: stretch; }
.so-card-row.is-back { animation: so-back 420ms ease; }
.so-pick { flex: 1; font: inherit; font-size: 18px; font-weight: 600; line-height: 1.5; text-align: start; padding: 10px 14px; border-radius: 16px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; box-shadow: 0 2px 0 #0001; }
.so-pick:active { transform: scale(0.98); }
.so-hear { flex: none; width: 44px; border: 0; border-radius: 14px; background: #e0f2f1; color: #0a7472; font-size: 18px; cursor: pointer; }
.so-print { display: flex; justify-content: center; margin-top: 14px; }
@keyframes so-back { 30% { transform: translateX(-5px); } 60% { transform: translateX(5px); } }
@media (prefers-reduced-motion: reduce) { .so-card-row.is-back { animation: none; } }
`;
