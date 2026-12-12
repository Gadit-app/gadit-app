"use client";

/**
 * My own sentence (משפט משלי, 2026-12-13, the Mehadedim scan's writing pages;
 * wave 3 of the council's plan). A word from the child's notebook and its
 * definition; the child writes a sentence of their own with it, and gets a
 * short warm hint: used in this definition, used in another one, or one idea
 * to make it clearer. Never a flat "wrong". The page checks that the
 * sentence holds the word before asking the server (/api/play/my-sentence).
 */
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { sfx } from "@/lib/game-sfx";
import { dirForLang, shuffle, wordLangOf, type PlayWord } from "@/lib/play-engine";
import { WaitText } from "@/components/WaitText";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";
import { QText } from "./QText";

const ROUNDS = 4;
type Copy = {
  title: string; desc: string; ask: string; placeholder: string; check: string; checking: string;
  needWord: (w: string) => string; good: string; other: string; unclear: string; again: string; limit: string; failed: string;
};
const COPY: Record<string, Copy> = {
  he: {
    title: "משפט משלי", desc: "כותבים משפט משלכם עם מילה מהמחברת, ומקבלים משוב",
    ask: "כתבו משפט משלכם עם המילה:", placeholder: "המשפט שלי...", check: "בדיקה", checking: "בודקים",
    needWord: (w) => `המשפט צריך לכלול את המילה ${w}`,
    good: "מצוין!", other: "המילה נכונה, אבל בהגדרה אחרת", unclear: "עוד קצת", again: "לנסות שוב",
    limit: "לבדיקות של היום הגענו. נמשיך מחר", failed: "לא הצלחנו לבדוק עכשיו. נסו שוב עוד מעט.",
  },
  en: {
    title: "My own sentence", desc: "Write a sentence of your own with a word from your notebook, and get feedback",
    ask: "Write a sentence of your own with the word:", placeholder: "My sentence...", check: "Check", checking: "Checking",
    needWord: (w) => `The sentence needs the word ${w}`,
    good: "Excellent!", other: "The word is right, but in another definition", unclear: "Almost there", again: "Try again",
    limit: "That is all the checks for today. More tomorrow", failed: "We could not check right now. Try again soon.",
  },
};
export const mySentenceCopy = (lang: string): Copy => COPY[lang] ?? COPY.en;

/** Words with a definition, in the biggest language group of Hebrew and English. */
function pickWords(pool: PlayWord[]): { lang: string; words: PlayWord[] } {
  const groups = new Map<string, PlayWord[]>();
  for (const p of pool) {
    const w = p.word.trim();
    if (!w || !p.meaning.trim() || /\s/.test(w)) continue;
    const l = wordLangOf(p);
    if (l !== "he" && l !== "en") continue;
    const g = groups.get(l) ?? [];
    if (!g.some((x) => x.word === w)) g.push(p);
    groups.set(l, g);
  }
  let best = { lang: "", words: [] as PlayWord[] };
  for (const [l, g] of groups) if (g.length > best.words.length) best = { lang: l, words: g };
  return best;
}
export const mySentenceWordCount = (pool: PlayWord[]) => pickWords(pool).words.length;

/** Does the sentence hold the word (Hebrew: also with prefix letters, הכלב / וכלב)? */
function holds(sentence: string, word: string, he: boolean): boolean {
  const toks = sentence.toLowerCase().split(/[^\p{L}\p{M}']+/u).filter(Boolean).map((t) => t.replace(/[֑-ׇ]/g, ""));
  const w = word.toLowerCase().replace(/[֑-ׇ]/g, "");
  return toks.some((t) => t === w || (he ? t.endsWith(w) && /^[והבלמשכ]{1,3}$/.test(t.slice(0, t.length - w.length)) : t.startsWith(w)));
}

export function GameMySentence({ pool, onExit, lang, t }: { pool: PlayWord[]; onExit: () => void; lang: string; t: PlayT }) {
  const c = mySentenceCopy(lang);
  const { user } = useAuth();
  const [seed, setSeed] = useState(0);
  const [startPool] = useState(pool);
  const [set, setSet] = useState(() => { const p = pickWords(startPool); return { lang: p.lang, words: shuffle(p.words).slice(0, ROUNDS) }; });
  const [idx, setIdx] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ verdict: "good" | "other" | "unclear"; hint: string } | null>(null);
  const [note, setNote] = useState("");
  const [score, setScore] = useState(0);

  if (idx >= set.words.length) {
    return (
      <GameResult
        data={{ title: c.title, score, total: set.words.length }}
        onExit={onExit}
        onReplay={() => { const p = pickWords(startPool); setSet({ lang: p.lang, words: shuffle(p.words).slice(0, ROUNDS) }); setSeed((s) => s + 1); setIdx(0); setText(""); setRes(null); setNote(""); setScore(0); }}
        lang={lang}
        t={t}
      />
    );
  }
  const w = set.words[idx];
  const dir = dirForLang(set.lang);
  const check = async () => {
    if (busy || !user) return;
    const s = text.trim();
    if (!holds(s, w.word, set.lang === "he")) { setNote(c.needWord(w.word)); sfx.tap(); return; }
    setNote(""); setBusy(true);
    try {
      const r = await fetch("/api/play/my-sentence", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ lang: set.lang, ui: lang, word: w.word, meaning: w.meaning, sentence: s }),
      });
      if (r.status === 429) { setNote(c.limit); return; }
      const d = r.ok ? await r.json() : null;
      if (!d?.verdict) { setNote(c.failed); return; }
      setRes(d);
      if (d.verdict === "good") { sfx.correct(); if (!res) setScore((n) => n + 1); } else sfx.tap();
    } catch { setNote(c.failed); } finally { setBusy(false); }
  };
  const next = () => { setIdx((n) => n + 1); setText(""); setRes(null); setNote(""); };

  return (
    <div className="wb-play-stage" key={seed}>
      <style>{MS_CSS}</style>
      <PlayHeader title={c.title} progress={`${idx + 1}/${set.words.length}`} score={score} onExit={onExit} t={t} />
      <div className="wb-play-question">
        <div className="wb-play-question-eyebrow">{c.ask}</div>
        <div className="ms-word" lang={set.lang} dir={dir}>{w.word}</div>
        <div className="ms-def" lang={set.lang} dir={dir}><QText text={w.meaning} wordLang={set.lang} /></div>
        <textarea
          className="ms-input"
          dir={dir}
          lang={set.lang}
          rows={3}
          value={text}
          placeholder={c.placeholder}
          aria-label={c.ask}
          onChange={(e) => { setText(e.target.value); if (res && res.verdict !== "good") setRes(null); }}
          disabled={busy || res?.verdict === "good"}
        />
        {note && <div className="ms-note" dir={dirForLang(lang)}>{note}</div>}
        {busy && <WaitText text={c.checking} live />}
        {res && (
          <div className={`ms-res is-${res.verdict}`} dir={dirForLang(lang)}>
            <b>{res.verdict === "good" ? c.good : res.verdict === "other" ? c.other : c.unclear}</b>
            <span>{res.hint}</span>
          </div>
        )}
      </div>
      {res?.verdict === "good" ? (
        <button type="button" className="wb-play-next" onClick={next}>{idx + 1 >= set.words.length ? t.playFinish : t.playNext}</button>
      ) : (
        <div className="ms-row">
          <button type="button" className="wb-play-next" onClick={() => void check()} disabled={busy || text.trim().length < 3}>{c.check}</button>
          {res && <button type="button" className="ms-skip" onClick={next}>{t.playNext}</button>}
        </div>
      )}
    </div>
  );
}

const MS_CSS = `
.ms-word { font-size: 30px; font-weight: 800; margin-top: 8px; text-align: center; }
.ms-def { font-size: 16px; color: var(--wb-ink-soft, #4b5563); text-align: center; margin: 4px auto 10px; max-width: 52ch; }
.ms-input { font: inherit; font-size: 19px; width: 100%; box-sizing: border-box; padding: 12px; border-radius: 14px; border: 2px solid var(--wb-border, #d1d5db); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); resize: vertical; }
.ms-note { margin-top: 8px; font-weight: 700; color: #92400e; }
.ms-res { margin-top: 10px; display: grid; gap: 4px; padding: 10px 12px; border-radius: 14px; border: 2px solid #e5e7eb; }
.ms-res.is-good { border-color: #10B981; }
.ms-res.is-other, .ms-res.is-unclear { border-color: #F59E0B; }
.ms-row { display: flex; gap: 10px; justify-content: center; align-items: center; flex-wrap: wrap; }
.ms-skip { font: inherit; font-weight: 700; padding: 10px 16px; border-radius: 999px; border: 1.5px solid #0a7472; background: transparent; color: #0a7472; cursor: pointer; }
`;
