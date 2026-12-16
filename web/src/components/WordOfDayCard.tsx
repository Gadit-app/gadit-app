"use client";

/**
 * The child's word of the day on the kid home (lib/word-of-day.ts): the word,
 * a button to hear it, and one question with three meanings. After the answer
 * the meaning shows, the word is in the notebook, and a link opens the word's
 * full page. One word a day; tomorrow brings the next.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useLang } from "@/lib/lang-context";
import { useHref } from "@/lib/href";
import { PREVIEW_LOCAL } from "@/lib/preview-games";
import { TTSButton } from "@/components/design/TTSButton";
import { WOD_LANGS, WOD_OPEN, wodCopy } from "@/lib/word-of-day-copy";

const CSS = `
.gd-wod { position: relative; box-sizing: border-box; width: 100%; margin: 22px 0 0; padding: 14px 16px 16px; border-radius: 20px; background: var(--surface, #fff); border: 2px solid color-mix(in srgb, var(--teal-deep, #0F766E) 30%, transparent); }
.gd-wod-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.gd-wod-k { font-size: 13px; font-weight: 800; color: var(--teal-deep, #0F766E); letter-spacing: .01em; }
.gd-wod-w { font-size: clamp(30px, 8vw, 40px); font-weight: 900; line-height: 1.15; margin: 2px 0 10px; }
.gd-wod-ask { font-size: 15px; font-weight: 700; margin-bottom: 8px; }
.gd-wod-ch { display: grid; gap: 8px; }
.gd-wod-ch button { text-align: start; font: inherit; font-size: 15.5px; line-height: 1.4; padding: 10px 14px; border-radius: 14px; border: 1.5px solid color-mix(in srgb, currentColor 22%, transparent); background: color-mix(in srgb, var(--surface, #fff) 85%, var(--teal-deep, #0F766E) 15%); color: inherit; cursor: pointer; }
.gd-wod-ch button:disabled { cursor: default; opacity: .7; }
.gd-wod-res { font-size: 16px; font-weight: 800; margin-bottom: 4px; }
.gd-wod-m { font-size: 15.5px; line-height: 1.5; }
.gd-wod-s { font-size: 13.5px; opacity: .8; margin-top: 8px; }
.gd-wod-go { display: inline-block; margin-top: 10px; padding: 8px 18px; border-radius: 999px; background: var(--teal-deep, #0F766E); color: #fff; font-weight: 800; font-size: 14.5px; text-decoration: none; }
`;

type State = { word: string; choices: string[]; answered: boolean; correct?: boolean; answer?: number; meaning?: string; day: string };

const localDay = () => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export function WordOfDayCard() {
  const { user, tester, classroom, familyRole } = useAuth();
  const { lang, dir } = useLang();
  const href = useHref();
  const c = wodCopy(lang);
  const on = !!user && !classroom && familyRole === "kid" && WOD_LANGS.has(lang) && (WOD_OPEN || tester || PREVIEW_LOCAL);
  const [s, setS] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!on || !user) return;
    let alive = true;
    void (async () => {
      try {
        const day = localDay();
        const r = await fetch(`/api/word-of-day?ui=${lang}&day=${day}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        const d = (await r.json()) as Partial<State> & { word?: string | null };
        if (alive && d.word && Array.isArray(d.choices)) setS({ word: d.word, choices: d.choices, answered: !!d.answered, correct: d.correct, answer: d.answer, meaning: d.meaning, day: d.day || day });
      } catch { /* no card today */ }
    })();
    return () => { alive = false; };
  }, [on, user, lang]);

  if (!on || !s) return null;

  const pick = async (i: number) => {
    if (busy || s.answered || !user) return;
    setBusy(true);
    try {
      const r = await fetch("/api/word-of-day", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ ui: lang, day: s.day, choice: i }) });
      const d = (await r.json()) as { correct?: boolean; answer?: number; meaning?: string };
      if (typeof d.answer === "number") setS({ ...s, answered: true, correct: !!d.correct, answer: d.answer, meaning: d.meaning });
    } catch { /* try again */ }
    setBusy(false);
  };

  return (
    <div className="gd-wod" dir={dir}>
      <style>{CSS}</style>
      <div className="gd-wod-top">
        <span className="gd-wod-k">{c.kicker}</span>
        <TTSButton text={s.word} audioLang={lang === "he" ? "he-IL" : "en-US"} useOpenAI={lang === "he"} ariaLabel={c.hear} rate={0.85} />
      </div>
      <div className="gd-wod-w">{s.word}</div>
      {!s.answered ? (
        <>
          <div className="gd-wod-ask">{c.ask}</div>
          <div className="gd-wod-ch">
            {s.choices.map((m, i) => (
              <button key={i} type="button" disabled={busy} onClick={() => void pick(i)}>{m}</button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="gd-wod-res">{s.correct ? c.right : c.almost}</div>
          <div className="gd-wod-m">{s.meaning}</div>
          <div className="gd-wod-s">{c.saved} {c.tomorrow}</div>
          <Link className="gd-wod-go" href={href(`/word/${encodeURIComponent(s.word)}`)}>{c.open}</Link>
        </>
      )}
    </div>
  );
}
