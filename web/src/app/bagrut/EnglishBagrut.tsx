"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useHref } from "@/lib/href";
import { QText } from "@/components/play/QText";
import { WaitText } from "@/components/WaitText";
import { examLabel, fmtPoints, type BagrutChapter, type BagrutExam, type BagrutTopic, type EnFormat } from "@/lib/bagrut/catalog";

/**
 * English Bagrut prep (Gadi 2026-12-30): the unseen text, the writing task or
 * the vocabulary items are Gadit's own, in the module's style, length and
 * formats. The English parts are left to right and every English word can be
 * tapped; the page around them stays Hebrew. Answers are written in English;
 * feedback is in Hebrew, with a hint before any answer.
 */

type Item = { id: string; n: number; format: EnFormat; points: number; stem: string; options: string[]; lead: string; parts: number };
type Pub =
  | { kind: "reading"; title: string; paragraphs: string[]; glossary: Array<{ w: string; he: string }>; items: Item[] }
  | { kind: "writing"; task: string; words: [number, number] }
  | { kind: "vocab"; questions: Array<{ id: string; n: number; items: string[]; defs: string[] }> };
type Gen = { id: string; round: number; en: Pub };
type Level = "full" | "partial" | "minimal" | "missing";

export const EN_CSS = `
.en-ltr{direction:ltr;text-align:left;font-family:Inter,Arial,sans-serif}
.en-text{font-size:17.5px;line-height:1.75}
.en-title{font-weight:800;font-size:18.5px;letter-spacing:.03em;text-align:center;margin:0 0 12px}
.en-par{display:grid;grid-template-columns:34px 1fr;gap:4px;margin:0 0 12px}
.en-num{font-weight:800;opacity:.55;font-size:14.5px;padding-top:3px}
.en-gloss{direction:rtl;text-align:start;font-family:Rubik,Heebo,Arial,sans-serif;border-top:1px dashed var(--rule,#E5E7EB);margin-top:6px;padding-top:10px;font-size:15.5px;line-height:1.7}
.en-stem{font-size:17px;line-height:1.6;font-weight:600}
.en-how{font-size:14px;opacity:.75;margin:4px 0 6px}
.en-opts{display:grid;gap:8px;margin-top:8px}
.en-opt{display:flex;gap:8px;align-items:flex-start;width:100%;box-sizing:border-box;min-height:44px;padding:8px 12px;border-radius:12px;border:1.5px solid var(--rule,#E5E7EB);background:var(--surface,#fff);color:inherit;font:inherit;font-size:16px;line-height:1.5;cursor:pointer;direction:ltr;text-align:left;font-family:Inter,Arial,sans-serif}
.en-opt.on{border-color:var(--teal-deep,#0F766E);background:color-mix(in srgb,var(--teal-deep,#0F766E) 9%,var(--surface,#fff))}
.en-opt.ok{border-color:#15803D;box-shadow:inset 0 0 0 1.5px #15803D}
.en-opt i{font-style:normal;font-weight:800;opacity:.6;min-width:30px}
.en-opt:focus-visible{outline:3px solid var(--teal-deep,#0F766E);outline-offset:2px}
.en-line{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin-top:8px;font-size:16.5px}
.en-line .bg-in{direction:ltr;text-align:left}
.en-ta{direction:ltr;text-align:left;font-family:Inter,Arial,sans-serif;min-height:64px}
.en-ta.long{min-height:240px}
.en-count{font-size:14px;margin-top:4px;opacity:.8}
.en-count.ok{color:#15803D;opacity:1;font-weight:700}
.en-vq{display:grid;grid-template-columns:1fr 1.5fr;gap:10px 20px;margin-top:6px}
@media (max-width:560px){.en-vq{grid-template-columns:1fr}}
.en-items{margin:0;padding:0;list-style:none;display:grid;gap:6px;font-size:16.5px}
.en-def{display:flex;gap:10px;align-items:center;margin-bottom:8px;font-size:16px;line-height:1.45}
.en-def select{min-height:42px;min-width:58px;border-radius:10px;border:1.5px solid var(--rule,#D1D5DB);font:inherit;font-size:16px;background:var(--surface,#fff);color:inherit;flex:none}
.en-def.ok select{border-color:#15803D;box-shadow:inset 0 0 0 1px #15803D}
.en-def.bad select{border-color:#B91C1C;box-shadow:inset 0 0 0 1px #B91C1C}
.en-key{font-size:14px;font-weight:700;color:#15803D;flex:none}
.en-fixes{margin:8px 0 0;padding:0;list-style:none;display:grid;gap:4px;font-size:15px}
.bg-ic.minimal{background:#C2410C}
`;

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const SMALL = ["i", "ii", "iii", "iv", "v", "vi"];
const MAX_ROUND = 11;

/** The chapter's rule as the paper states it. */
export function enRule(c: BagrutChapter): string {
  const s = c.en;
  if (!s) return "";
  if (s.kind === "reading") return `קטע אחד ו-${s.items.length} שאלות · ${fmtPoints(c.points)} נקודות`;
  if (s.kind === "writing") return `${s.words[0]}-${s.words[1]} מילים · ${fmtPoints(c.points)} נקודות`;
  return `${s.questions} שאלות התאמה, ${s.perMatch} נקודות לכל התאמה · ${fmtPoints(c.points)} נקודות`;
}

async function post(user: { getIdToken: () => Promise<string> }, body: Record<string, unknown>) {
  const r = await fetch("/api/bagrut", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
    body: JSON.stringify(body),
  });
  return { r, d: (await r.json().catch(() => ({}))) as Record<string, unknown> };
}
const store = {
  get: <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? "null") as T | null; } catch { return null; } },
  set: (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } },
};

export function EnTopicView({ exam, chapter, topic }: { exam: BagrutExam; chapter: BagrutChapter; topic: BagrutTopic }) {
  const { user } = useAuth();
  const href = useHref();
  const spec = chapter.en;
  const key = `gadit-bagrut-en:${exam.id}:${chapter.id}:${topic.id === "other" ? "other:" + topic.title : topic.id}`;
  const [gen, setGen] = useState<Gen | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    const g = store.get<Gen>(key);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the saved unit once
    setGen(g?.id && g.en ? g : null);
  }, [key]);

  async function load(round: number) {
    if (!user || busy) return;
    setBusy(true); setErr("");
    try {
      const { r, d } = await post(user, { action: "questions", exam: exam.id, chapter: chapter.id, topic: topic.id, title: topic.title, round });
      if (!r.ok || typeof d.gen !== "string" || !d.en) { setErr(r.status === 429 ? "הגעתם למספר השאלות להיום. נמשיך מחר." : "לא הצלחנו לכתוב את זה הפעם. נסו שוב."); return; }
      const g: Gen = { id: d.gen, round, en: d.en as Pub };
      setGen(g); store.set(key, g);
      window.scrollTo({ top: 0 });
    } catch {
      setErr("משהו השתבש. נסו שוב.");
    } finally { setBusy(false); }
  }
  if (!spec) return null;

  const mod = exam.name.split(":")[0].trim();
  const what = spec.kind === "reading" ? "לקטע ולשאלות" : spec.kind === "writing" ? "למשימה" : "לשאלות";
  const wait = spec.kind === "reading" ? "כותבים קטע ושאלות" : spec.kind === "writing" ? "כותבים משימה" : "כותבים שאלות";
  const again = spec.kind === "reading" ? "קטע אחר" : spec.kind === "writing" ? "משימה אחרת" : "שאלות אחרות";
  return (
    <>
      <h2 className="bg-h">{chapter.name}</h2>
      <p className="bg-sub">{examLabel(exam)} · {mod} · {topic.id === "all" ? (spec.kind === "vocab" ? "כל הרשימות" : "נושא לבחירת Gadit") : topic.title} · {enRule(chapter)}</p>

      {!gen ? (
        <div className="bg-box">
          <p style={{ margin: "0 0 10px" }}>
            {spec.kind === "reading" && <>Gadit כותב קטע חדש באנגלית, בסגנון ובאורך של {mod}, ושאלות כמו בבחינה: אותם סוגי שאלות ואותה חלוקת נקודות. עונים באנגלית, וכל תשובה נבדקת לפי רכיבים.</>}
            {spec.kind === "writing" && <>Gadit כותב משימת כתיבה חדשה בסגנון של {mod}. כותבים באנגלית, והבדיקה היא לפי תחומי המחוון: תוכן וארגון, אוצר מילים ושימוש בשפה.</>}
            {spec.kind === "vocab" && <>בכל שאלה שש מילים ושלוש הגדרות, כמו בחלק אוצר המילים של {examLabel(exam)}. מתאימים לכל הגדרה את המילה שלה. המילים מרשימות Band III של משרד החינוך.</>}
          </p>
          {spec.kind === "reading" && spec.noDictionary && <p className="bg-small" style={{ margin: "0 0 10px" }}>בשאלון הזה אין מילון בבחינה. כאן אפשר ללחוץ על מילה ולראות את ההגדרה שלה, אבל כדאי לנסות קודם בלי.</p>}
          <button type="button" className="bg-go" disabled={busy} onClick={() => void load(0)}>{busy ? <WaitText text={wait} live /> : what}</button>
          {busy && spec.kind === "reading" && <p className="bg-small" style={{ margin: "8px 0 0" }}>זה לוקח בערך דקה.</p>}
          {err && <p className="bg-err">{err}</p>}
        </div>
      ) : (
        <>
          {gen.en.kind === "reading" && <Reading gen={gen.id} unit={gen.en} noDictionary={spec.kind === "reading" && !!spec.noDictionary} readHref={href("/read")} />}
          {gen.en.kind === "writing" && <Writing gen={gen.id} unit={gen.en} paragraphs={spec.kind === "writing" && spec.paragraphs} />}
          {gen.en.kind === "vocab" && <Vocab gen={gen.id} unit={gen.en} />}
          {gen.round < MAX_ROUND && (
            <button type="button" className="bg-ghost" style={{ marginTop: 6 }} disabled={busy} onClick={() => void load(gen.round + 1)}>{busy ? <WaitText text={wait} live /> : again}</button>
          )}
          {err && <p className="bg-err">{err}</p>}
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------- reading

function Reading({ gen, unit, noDictionary, readHref }: { gen: string; unit: Extract<Pub, { kind: "reading" }>; noDictionary: boolean; readHref: string }) {
  const readLink = `${readHref}#text=${encodeURIComponent(`${unit.title}\n\n${unit.paragraphs.join("\n\n")}`)}`;
  return (
    <>
      <div className="bg-box en-ltr en-text" dir="ltr" lang="en">
        <div className="en-title">{unit.title}</div>
        {unit.paragraphs.map((p, i) => (
          <div key={i} className="en-par"><span className="en-num">{ROMAN[i]}</span><span><QText text={p} context={p} wordLang="en" /></span></div>
        ))}
        {unit.glossary.length > 0 && (
          <div className="en-gloss" dir="rtl" lang="he">
            <b>מילון קטן</b>
            {unit.glossary.map((g, i) => <div key={i}><span dir="ltr" lang="en">{g.w}</span>: {g.he}</div>)}
          </div>
        )}
      </div>
      <div className="bg-acts">
        <a className="bg-ghost" href={readLink}>{"פתיחה ב\"כל מילה\""}</a>
      </div>
      {noDictionary && <p className="bg-small">בבחינה עצמה אין מילון בשאלון הזה. כדאי לנסות לענות קודם בלי ללחוץ על מילים.</p>}
      <h3 className="bg-h2">שאלות כמו בבגרות</h3>
      <p className="bg-small en-ltr" dir="ltr" lang="en" style={{ margin: "-4px 0 12px" }}>Answer the questions in English according to the text.</p>
      {unit.items.map((q) => <ItemCard key={gen + q.id} gen={gen} item={q} />)}
    </>
  );
}

const HOW: Record<EnFormat, [string, string]> = {
  mc: ["Choose the correct answer.", "בחרו את התשובה הנכונה."],
  two: ["PUT A ✓ BY THE TWO CORRECT ANSWERS.", "בחרו את שתי התשובות הנכונות."],
  complete: ["COMPLETE THE SENTENCE.", "השלימו את המשפט באנגלית."],
  answer: ["ANSWER:", "ענו באנגלית, בכמה מילים או במשפט אחד."],
  two_answers: ["Give TWO answers.", "כתבו שתי תשובות שונות, באנגלית."],
};
type ItemSaved = { picks: number[]; texts: string[]; n: number };
type ChoiceRes = { kind: "choice"; score: number; max: number; got: number; of: number; hint: string };
type OpenRes = { kind: "open"; score: number; max: number; hint: string; components: Array<{ name: string; points: number; level: Level; got: number; evidence: string; fix: string }> };
const ICON: Record<Level, string> = { full: "✓", partial: "½", minimal: "¼", missing: "✗" };

function ItemCard({ gen, item }: { gen: string; item: Item }) {
  const { user } = useAuth();
  const k = `gadit-bagrut-en-ans:${gen}:${item.id}`;
  const choice = item.format === "mc" || item.format === "two";
  const need = item.format === "two" ? 2 : 1;
  const [picks, setPicks] = useState<number[]>([]);
  const [texts, setTexts] = useState<string[]>(["", ""]);
  const [checks, setChecks] = useState(0);
  const [busy, setBusy] = useState<"" | "check" | "model">("");
  const [res, setRes] = useState<ChoiceRes | OpenRes | null>(null);
  const [shown, setShown] = useState<{ answer: string; correct: number[] } | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    const s = store.get<ItemSaved>(k);
    if (!s) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the saved answer once
    setPicks(Array.isArray(s.picks) ? s.picks : []);
    setTexts(Array.isArray(s.texts) ? [s.texts[0] ?? "", s.texts[1] ?? ""] : ["", ""]);
    setChecks(Number(s.n) || 0);
  }, [k]);
  const save = (p: number[], t: string[], n: number) => store.set(k, { picks: p, texts: t, n });

  function toggle(i: number) {
    const next = item.format === "mc" ? [i] : picks.includes(i) ? picks.filter((x) => x !== i) : [...picks, i].slice(-need);
    setPicks(next); save(next, texts, checks);
  }
  function type(i: number, v: string) {
    const next = [...texts]; next[i] = v;
    setTexts(next); save(picks, next, checks);
  }
  async function call(action: "check" | "model") {
    if (!user || busy) return;
    if (action === "check") {
      if (choice && picks.length < need) { setErr(need === 2 ? "בחרו שתי תשובות, ואז בודקים." : "בחרו תשובה, ואז בודקים."); return; }
      if (!choice && !texts.slice(0, item.parts).some((x) => x.trim().length >= 2)) { setErr("כתבו תשובה באנגלית, ואז בודקים."); return; }
    }
    setBusy(action); setErr("");
    try {
      const answer = choice ? picks : item.parts === 2 ? texts.slice(0, 2) : texts[0];
      const { r, d } = await post(user, { action, gen, q: item.id, ...(action === "check" ? { answer } : {}) });
      if (!r.ok) { setErr(r.status === 429 ? "הגעתם למספר הבדיקות להיום. נמשיך מחר." : "משהו השתבש. נסו שוב בעוד רגע."); return; }
      if (action === "check") {
        setRes(d as unknown as ChoiceRes | OpenRes);
        const n = checks + 1; setChecks(n); save(picks, texts, n);
      } else setShown({ answer: String(d.answer ?? ""), correct: Array.isArray(d.correct) ? (d.correct as number[]) : [] });
    } catch {
      setErr("משהו השתבש. נסו שוב בעוד רגע.");
    } finally { setBusy(""); }
  }

  const full = !!res && res.score >= res.max;
  const lead = item.lead.replace(/\s*(\.\.\.|…)\s*$/, "");
  return (
    <div className="bg-q">
      <div className="bg-qh">שאלה {item.n} <span className="bg-pts">({fmtPoints(item.points)} נקודות)</span></div>
      <div className="en-stem en-ltr" dir="ltr" lang="en"><QText text={item.stem} wordLang="en" /></div>
      <div className="en-how"><span className="en-ltr" dir="ltr" lang="en">{HOW[item.format][0]}</span> {HOW[item.format][1]}</div>
      {choice ? (
        <div className="en-opts" role="group" aria-label={`תשובות לשאלה ${item.n}`}>
          {item.options.map((o, i) => (
            <button key={i} type="button" lang="en" aria-pressed={picks.includes(i)}
              className={"en-opt" + (picks.includes(i) ? " on" : "") + (shown?.correct.includes(i) ? " ok" : "")} onClick={() => toggle(i)}>
              <i>{SMALL[i]})</i><span style={{ flex: 1, minWidth: 0 }}><QText text={o} context={item.stem} wordLang="en" /></span>
            </button>
          ))}
        </div>
      ) : item.format === "complete" ? (
        <div className="en-line en-ltr" dir="ltr" lang="en">
          <span><QText text={lead} context={item.stem} wordLang="en" /></span>
          <input className="bg-in" dir="ltr" lang="en" value={texts[0]} onChange={(e) => type(0, e.target.value)} aria-label={`השלמה לשאלה ${item.n}`} />
        </div>
      ) : (
        Array.from({ length: item.parts }, (_, i) => (
          <textarea key={i} className="bg-ta en-ta" dir="ltr" lang="en" value={texts[i]} onChange={(e) => type(i, e.target.value)}
            placeholder={item.parts === 2 ? `(${i + 1})` : "ANSWER:"} aria-label={item.parts === 2 ? `תשובה ${i + 1} לשאלה ${item.n}` : `תשובה לשאלה ${item.n}`} />
        ))
      )}
      <div className="bg-acts">
        <button type="button" className="bg-go" disabled={!!busy} onClick={() => void call("check")}>{busy === "check" ? <WaitText text="בודקים" live /> : checks ? "בדיקה נוספת" : "בדיקה כמו בבגרות"}</button>
        {checks >= 2 && !full && !shown && (
          <button type="button" className="bg-ghost" disabled={!!busy} onClick={() => void call("model")}>{busy === "model" ? <WaitText text="רגע" live /> : choice ? "להראות את התשובה" : "תשובה לדוגמה"}</button>
        )}
      </div>
      {err && <p className="bg-err">{err}</p>}
      {res && (
        <div className="bg-res" aria-live="polite">
          <div className="bg-score">{fmtPoints(res.score)} מתוך {fmtPoints(res.max)} נקודות</div>
          <div className="bg-bar"><i style={{ width: `${res.max ? (res.score / res.max) * 100 : 0}%` }} /></div>
          {res.kind === "choice" && (
            <p style={{ margin: "0 0 6px" }}>{res.got === res.of ? "נכון." : res.of === 2 && res.got === 1 ? "אחת משתי התשובות שבחרתם נכונה." : res.of === 2 ? "שתי התשובות שבחרתם לא נכונות." : "התשובה לא נכונה."}</p>
          )}
          {res.kind === "open" && res.components.map((c, i) => (
            <div key={i} className="bg-comp">
              <span className={"bg-ic " + c.level} aria-hidden>{ICON[c.level]}</span>
              <b>{c.name}</b>
              <span className="bg-pts">{fmtPoints(c.got)} מתוך {fmtPoints(c.points)}</span>
              {c.evidence && <div className="bg-ev">כתבתם: &quot;<span dir="ltr" lang="en">{c.evidence}</span>&quot;</div>}
              {c.fix && <div className="bg-fix">{c.fix}</div>}
            </div>
          ))}
          {res.hint && <p className="bg-hint">רמז: {res.hint}</p>}
          {checks < 2 && !full && <p className="bg-small">{choice ? "נסו שוב לפי הרמז. אחרי הבדיקה השנייה אפשר לראות את התשובה." : "תקנו לפי מה שחסר ובדקו שוב. אחרי הבדיקה השנייה אפשר לראות תשובה לדוגמה."}</p>}
        </div>
      )}
      {shown && !choice && shown.answer && <div className="bg-model"><b>תשובה לדוגמה</b>{"\n"}<span dir="ltr" lang="en" className="en-ltr" style={{ display: "block" }}>{shown.answer}</span></div>}
      {shown && choice && <p className="bg-small">התשובה הנכונה מסומנת במסגרת ירוקה.</p>}
    </div>
  );
}

// ---------------------------------------------------------------- writing

type WriteRes = {
  score: number; max: number; low: number; high: number; words: number; wordsMin: number; wordsMax: number;
  deduction: number; deductionEst: boolean; rubricEst: boolean; hint: string;
  criteria: Array<{ id: string; name: string; en: string; points: number; level: Level; got: number; evidence: string; fix: string }>;
  errors: Array<{ wrong: string; right: string; why: string }>;
};
const countWords = (s: string) => (s.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? []).length;

function Writing({ gen, unit, paragraphs }: { gen: string; unit: Extract<Pub, { kind: "writing" }>; paragraphs: boolean }) {
  const { user } = useAuth();
  const k = `gadit-bagrut-en-ans:${gen}:task`;
  const [text, setText] = useState("");
  const [checks, setChecks] = useState(0);
  const [busy, setBusy] = useState<"" | "check" | "model">("");
  const [res, setRes] = useState<WriteRes | null>(null);
  const [model, setModel] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    const s = store.get<{ text: string; n: number }>(k);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the saved draft once
    setText(s?.text ?? "");
    setChecks(Number(s?.n) || 0);
  }, [k]);
  const [w0, w1] = unit.words;
  const n = countWords(text);

  async function call(action: "check" | "model") {
    if (!user || busy) return;
    if (action === "check" && n < 10) { setErr("כתבו קודם כמה משפטים באנגלית, ואז בודקים."); return; }
    setBusy(action); setErr("");
    try {
      const { r, d } = await post(user, { action, gen, q: "task", ...(action === "check" ? { answer: text } : {}) });
      if (!r.ok) { setErr(r.status === 429 ? "הגעתם למספר הבדיקות להיום. נמשיך מחר." : "משהו השתבש. נסו שוב בעוד רגע."); return; }
      if (action === "check") {
        setRes(d as unknown as WriteRes);
        const c = checks + 1; setChecks(c); store.set(k, { text, n: c });
      } else setModel(String(d.answer ?? ""));
    } catch {
      setErr("משהו השתבש. נסו שוב בעוד רגע.");
    } finally { setBusy(""); }
  }

  return (
    <>
      <div className="bg-box">
        <p style={{ margin: "0 0 8px", fontWeight: 700 }}>כתבו {w0}-{w1} מילים באנגלית על הנושא הבא.{paragraphs ? " כתבו בפסקאות: פתיחה, גוף וסיום." : ""}</p>
        <div className="en-stem en-ltr" dir="ltr" lang="en"><QText text={unit.task} wordLang="en" /></div>
      </div>
      <textarea className="bg-ta en-ta long" dir="ltr" lang="en" value={text} onChange={(e) => { setText(e.target.value); store.set(k, { text: e.target.value, n: checks }); }}
        placeholder="Write here in English." aria-label="מה שכתבתם" />
      <div className={"en-count" + (n >= w0 && n <= w1 ? " ok" : "")}>{n} מילים, המשימה: {w0}-{w1} מילים</div>
      <div className="bg-acts">
        <button type="button" className="bg-go" disabled={!!busy} onClick={() => void call("check")}>{busy === "check" ? <WaitText text="בודקים" live /> : checks ? "בדיקה נוספת" : "בדיקה כמו בבגרות"}</button>
        {checks >= 2 && !model && (
          <button type="button" className="bg-ghost" disabled={!!busy} onClick={() => void call("model")}>{busy === "model" ? <WaitText text="כותבים" live /> : "תשובה לדוגמה"}</button>
        )}
      </div>
      {err && <p className="bg-err">{err}</p>}
      {res && (
        <div className="bg-res" aria-live="polite">
          <div className="bg-score">{res.low !== res.high ? "בערך " : ""}{fmtPoints(res.score)} מתוך {fmtPoints(res.max)} נקודות</div>
          <div className="bg-bar"><i style={{ width: `${res.max ? (res.score / res.max) * 100 : 0}%` }} /></div>
          {res.low !== res.high && <p className="bg-small" style={{ margin: "0 0 6px" }}>הבדיקה לא בטוחה בכתיבה הזו: בין {fmtPoints(res.low)} ל-{fmtPoints(res.high)} נקודות.</p>}
          {res.criteria.map((c) => (
            <div key={c.id} className="bg-comp">
              <span className={"bg-ic " + c.level} aria-hidden>{ICON[c.level]}</span>
              <b>{c.name} <span className="bg-pts" dir="ltr" lang="en">{c.en}</span></b>
              <span className="bg-pts">{fmtPoints(c.got)} מתוך {fmtPoints(c.points)}</span>
              {c.evidence && <div className="bg-ev">כתבתם: &quot;<span dir="ltr" lang="en">{c.evidence}</span>&quot;</div>}
              {c.fix && <div className="bg-fix">{c.fix}</div>}
            </div>
          ))}
          <p className="bg-small" style={{ margin: "8px 0 0" }}>
            {res.words} מילים, המשימה: {res.wordsMin}-{res.wordsMax} מילים.
            {res.deduction > 0 ? ` הורדה על אורך: ${fmtPoints(res.deduction)} נקודות${res.deductionEst ? " (הערכה שלנו)" : ""}.` : ""}
          </p>
          {res.errors.length > 0 && (
            <>
              <p className="bg-hint" style={{ marginBottom: 0 }}>תיקוני שפה</p>
              <ul className="en-fixes">
                {res.errors.map((e, i) => (
                  <li key={i}><b dir="ltr" lang="en">{e.right}</b> במקום <s dir="ltr" lang="en">{e.wrong}</s>{e.why ? ` · ${e.why}` : ""}</li>
                ))}
              </ul>
            </>
          )}
          {res.hint && <p className="bg-hint">רמז: {res.hint}</p>}
          {res.rubricEst && <p className="bg-small">חלוקת הנקודות בין שלושת התחומים היא הערכה שלנו.</p>}
          {checks < 2 && res.score < res.max && <p className="bg-small">תקנו לפי מה שחסר ובדקו שוב. אחרי הבדיקה השנייה אפשר לראות תשובה לדוגמה.</p>}
        </div>
      )}
      {model && <div className="bg-model"><b>תשובה לדוגמה</b>{"\n"}<span dir="ltr" lang="en" className="en-ltr" style={{ display: "block", whiteSpace: "pre-line" }}>{model}</span></div>}
    </>
  );
}

// ---------------------------------------------------------------- vocabulary

function Vocab({ gen, unit }: { gen: string; unit: Extract<Pub, { kind: "vocab" }> }) {
  const { user } = useAuth();
  const k = `gadit-bagrut-en-ans:${gen}:vocab`;
  const [picks, setPicks] = useState<Record<string, number[]>>({});
  const [checks, setChecks] = useState(0);
  const [busy, setBusy] = useState<"" | "check" | "model">("");
  const [res, setRes] = useState<{ score: number; max: number; results: Record<string, boolean[]> } | null>(null);
  const [keys, setKeys] = useState<Record<string, number[]> | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    const s = store.get<{ picks: Record<string, number[]>; n: number }>(k);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the saved matches once
    setPicks(s?.picks ?? {});
    setChecks(Number(s?.n) || 0);
  }, [k]);
  function choose(q: string, i: number, v: number) {
    const row = [...(picks[q] ?? [0, 0, 0])]; row[i] = v;
    const next = { ...picks, [q]: row };
    setPicks(next); store.set(k, { picks: next, n: checks });
  }
  async function call(action: "check" | "model") {
    if (!user || busy) return;
    setBusy(action); setErr("");
    try {
      const { r, d } = await post(user, { action, gen, q: "all", ...(action === "check" ? { answer: picks } : {}) });
      if (!r.ok) { setErr(r.status === 429 ? "הגעתם למספר הבדיקות להיום. נמשיך מחר." : "משהו השתבש. נסו שוב בעוד רגע."); return; }
      if (action === "check") {
        setRes(d as unknown as { score: number; max: number; results: Record<string, boolean[]> });
        const c = checks + 1; setChecks(c); store.set(k, { picks, n: c });
      } else setKeys((d.keys ?? {}) as Record<string, number[]>);
    } catch {
      setErr("משהו השתבש. נסו שוב בעוד רגע.");
    } finally { setBusy(""); }
  }
  const open = checks > 0;
  const full = !!res && res.score >= res.max;
  return (
    <>
      <p className="bg-small">בכל שאלה בוחרים לכל הגדרה את המספר של המילה שמתאימה לה. בבחינה אין מילון, ולכן כאן המילים נפתחות להסבר רק אחרי הבדיקה הראשונה.</p>
      {unit.questions.map((q) => (
        <div key={q.id} className="bg-q">
          <div className="bg-qh">שאלה {q.n} <span className="bg-pts">({fmtPoints(q.defs.length * 2)} נקודות)</span></div>
          <div className="en-vq en-ltr" dir="ltr" lang="en">
            <ol className="en-items">
              {q.items.map((it, i) => <li key={i}><b>{i + 1}.</b> {open ? <QText text={it} wordLang="en" /> : it}</li>)}
            </ol>
            <div>
              {q.defs.map((def, i) => {
                const r = res?.results[q.id]?.[i];
                const right = keys?.[q.id]?.[i];
                return (
                  <div key={i} className={"en-def" + (r === true ? " ok" : r === false ? " bad" : "")}>
                    <select value={picks[q.id]?.[i] ?? 0} onChange={(e) => choose(q.id, i, Number(e.target.value))} aria-label={`המילה להגדרה ${i + 1} בשאלה ${q.n}`}>
                      <option value={0}>?</option>
                      {q.items.map((_, j) => <option key={j} value={j + 1}>{j + 1}</option>)}
                    </select>
                    <span style={{ flex: 1 }}>{open ? <QText text={def} wordLang="en" /> : def}</span>
                    {right && r === false && <span className="en-key">{right}</span>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ))}
      <div className="bg-acts">
        <button type="button" className="bg-go" disabled={!!busy} onClick={() => void call("check")}>{busy === "check" ? <WaitText text="בודקים" live /> : checks ? "בדיקה נוספת" : "בדיקה כמו בבגרות"}</button>
        {checks >= 2 && !full && !keys && (
          <button type="button" className="bg-ghost" disabled={!!busy} onClick={() => void call("model")}>{busy === "model" ? <WaitText text="רגע" live /> : "להראות את התשובות"}</button>
        )}
      </div>
      {err && <p className="bg-err">{err}</p>}
      {res && (
        <div className="bg-res" aria-live="polite">
          <div className="bg-score">{fmtPoints(res.score)} מתוך {fmtPoints(res.max)} נקודות</div>
          <div className="bg-bar"><i style={{ width: `${res.max ? (res.score / res.max) * 100 : 0}%` }} /></div>
          {!full && <p className="bg-small">{keys ? "המספר הנכון מופיע ליד כל הגדרה שלא התאמתם נכון." : checks < 2 ? "ההתאמות במסגרת אדומה לא נכונות. נסו שוב. אחרי הבדיקה השנייה אפשר לראות את התשובות." : "ההתאמות במסגרת אדומה לא נכונות."}</p>}
        </div>
      )}
    </>
  );
}
