"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth-context";
import { useLang } from "@/lib/lang-context";
import { useHref } from "@/lib/href";
import { ToolPage } from "@/components/design/ToolPage";
import { QText } from "@/components/play/QText";
import { WaitText } from "@/components/WaitText";
import { ocrForm } from "@/lib/ocr-upload";
import { BAGRUT_TERMS } from "@/lib/bagrut/terms";
import { EN_LEVELS, EXAMS, STREAMS, SUBJECTS, examById, examLabel, fmtPoints, type BagrutChapter, type BagrutExam, type BagrutTopic } from "@/lib/bagrut/catalog";
import { EN_CSS, EnTopicView, enRule } from "./EnglishBagrut";

/**
 * Bagrut prep (Gadi 2026-12-16): stream → subject → questionnaire → chapter →
 * work. The student brings the work's text from her own book (photo or paste),
 * Gadit writes its own questions in that chapter's exact style, and every
 * answer is checked component by component, with a hint before a model answer.
 * Hebrew only. Testers and users/{uid}.bagrut until BAGRUT_OPEN.
 * English (2026-12-30): stream (optional) → English → level (3, 4, 5 units) →
 * questionnaire → chapter → topic; Gadit writes the text itself (EnglishBagrut.tsx).
 */

type Comp = { name: string; points: number; need?: string };
type Part = { id: string; label: string; text: string; points: number; terms: string[]; components: Comp[] };
type Question = { id: string; parts: Part[] };
type Checked = {
  score: number; max: number; low: number; high: number; hint: string;
  components: Array<{ name: string; points: number; level: "full" | "partial" | "missing"; got: number; evidence: string; fix: string }>;
  quotes: { found: string[]; missing: string[] };
};
type Nav = { s?: string; sub?: string; u?: string; e?: string; c?: string; w?: string; title?: string };

const CSS = `
.bg{font-family:Rubik,Heebo,Arial,sans-serif;color:var(--ink,#0B1220)}
.bg-note{background:var(--surface,#fff);border:1px solid var(--rule,#E5E7EB);border-radius:16px;padding:12px 16px;margin:0 0 16px;font-size:15.5px;line-height:1.6}
.bg-crumbs{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 14px;font-size:14.5px}
.bg-crumbs button{background:none;border:0;color:var(--teal-deep,#0F766E);font:inherit;font-weight:700;cursor:pointer;padding:4px 0}
.bg-crumbs .sep{opacity:.5}
.bg-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.bg-card{display:block;width:100%;box-sizing:border-box;text-align:start;background:var(--surface,#fff);border:1px solid var(--rule,#E5E7EB);border-radius:18px;padding:14px 16px;cursor:pointer;font:inherit;color:inherit;box-shadow:0 1px 2px rgba(16,44,38,.05)}
.bg-card:hover{border-color:var(--teal-deep,#0F766E)}
.bg-card:focus-visible,.bg-chip:focus-visible,.bg-go:focus-visible,.bg-ghost:focus-visible{outline:3px solid var(--teal-deep,#0F766E);outline-offset:2px}
.bg-card[disabled]{opacity:.55;cursor:default}
.bg-card-t{font-size:20px;font-weight:800;line-height:1.25}
.bg-card-s{font-size:14.5px;opacity:.75;margin-top:3px}
.bg-card-m{font-size:13.5px;margin-top:8px;color:var(--teal-deep,#0F766E);font-weight:700}
.bg-h{font-size:clamp(24px,5vw,32px);font-weight:800;line-height:1.15;margin:0 0 4px}
.bg-sub{opacity:.75;margin:0 0 14px}
.bg-ch{background:var(--surface,#fff);border:1px solid var(--rule,#E5E7EB);border-radius:18px;padding:14px 16px;margin-bottom:12px}
.bg-ch h3{margin:0;font-size:19px;font-weight:800}
.bg-rule{font-size:14px;opacity:.75;margin:2px 0 10px}
.bg-chips{display:flex;flex-wrap:wrap;gap:8px}
.bg-chip{min-height:40px;padding:6px 14px;border-radius:999px;border:1.5px solid color-mix(in srgb,var(--teal-deep,#0F766E) 35%,transparent);background:var(--surface,#fff);color:inherit;font:inherit;font-size:15px;font-weight:600;cursor:pointer}
.bg-chip.on{background:var(--teal-deep,#0F766E);color:#fff;border-color:var(--teal-deep,#0F766E)}
.bg-chip small{opacity:.7;font-weight:500}
.bg-other{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.bg-in{flex:1 1 200px;min-height:44px;padding:8px 12px;border-radius:12px;border:1.5px solid var(--rule,#D1D5DB);font:inherit;font-size:16px;background:var(--surface,#fff);color:inherit}
.bg-acts{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.bg-go{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:8px 16px;border-radius:12px;background:var(--teal-deep,#0F766E);color:#fff;font-weight:800;text-decoration:none;border:0;cursor:pointer;font:inherit;font-size:15.5px}
.bg-go[disabled]{opacity:.55;cursor:default}
.bg-ghost{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:8px 16px;border-radius:12px;background:var(--surface,#fff);color:inherit;font-weight:700;border:1.5px solid var(--rule,#E5E7EB);cursor:pointer;font:inherit;font-size:15.5px;text-decoration:none}
.bg-box{background:var(--surface,#fff);border:1px solid var(--rule,#E5E7EB);border-radius:18px;padding:14px 16px;margin-bottom:14px}
.bg-ta{width:100%;box-sizing:border-box;min-height:140px;margin-top:8px;padding:12px;border-radius:12px;border:1.5px solid var(--rule,#D1D5DB);font:inherit;font-size:16px;line-height:1.7;background:var(--surface,#fff);color:inherit;resize:vertical}
.bg-poem{font-size:20px;line-height:1.95}
.bg-stanza{margin:0 0 14px}
.bg-h2{font-size:21px;font-weight:800;margin:22px 0 10px}
.bg-q{background:var(--surface,#fff);border:1px solid var(--rule,#E5E7EB);border-radius:18px;padding:14px 16px;margin-bottom:14px}
.bg-qh{font-weight:800;margin-bottom:8px}
.bg-part{border-top:1px solid var(--rule,#E5E7EB);padding-top:12px;margin-top:12px}
.bg-part:first-of-type{border-top:0;padding-top:0;margin-top:0}
.bg-ptext{font-size:17px;line-height:1.6;font-weight:600;white-space:pre-line}
.bg-pts{font-size:14px;opacity:.7;font-weight:500}
.bg-term{background:color-mix(in srgb,var(--teal-deep,#0F766E) 8%,var(--surface,#fff));border-radius:14px;padding:10px 14px;margin-top:10px;font-size:15.5px;line-height:1.6}
.bg-res{margin-top:12px;border-radius:14px;padding:12px 14px;background:color-mix(in srgb,var(--teal-deep,#0F766E) 7%,var(--surface,#fff))}
.bg-score{font-size:20px;font-weight:800}
.bg-bar{height:10px;border-radius:99px;background:var(--rule,#E5E7EB);overflow:hidden;margin:6px 0 10px}
.bg-bar i{display:block;height:100%;background:var(--teal-deep,#0F766E);border-radius:99px}
.bg-comp{display:grid;grid-template-columns:28px 1fr auto;gap:4px 8px;align-items:start;padding:6px 0;border-top:1px dashed var(--rule,#E5E7EB)}
.bg-comp:first-of-type{border-top:0}
.bg-ic{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:800;color:#fff}
.bg-ic.full{background:#15803D}.bg-ic.partial{background:#B45309}.bg-ic.missing{background:#B91C1C}
.bg-comp b{font-weight:700}
.bg-ev{grid-column:2 / 4;font-size:14px;opacity:.8}
.bg-fix{grid-column:2 / 4;font-size:15px}
.bg-hint{margin-top:10px;font-weight:700}
.bg-model{margin-top:10px;border:1.5px dashed color-mix(in srgb,var(--teal-deep,#0F766E) 45%,transparent);border-radius:14px;padding:12px 14px;white-space:pre-line;font-size:16px;line-height:1.7}
.bg-err{color:#B91C1C;font-size:15px;margin-top:8px}
.bg-small{font-size:14px;opacity:.75}
`;

const OLD_POEMS: Record<string, string> = {
  "karachem-av": "כרחם אב", "tfilat-hameshorer": "תפילת המשורר", "mamlechet-dimyon": "ממלכת דמיון", "yetzer-halev": "יצר הלב",
  "baal-teshuva": "בעל תשובה", adama: "אדמה", erga: "ערגה", tzror: "צרור",
};

function readNav(): Nav {
  const q = new URLSearchParams(window.location.search);
  const old = q.get("p");
  if (old && OLD_POEMS[old]) {
    const ch = examById("lit-10281")?.chapters.find((c) => c.id === "modern");
    const topic = ch?.topics.find((x) => x.title === OLD_POEMS[old]);
    if (topic) return { s: "haredi", sub: "literature", e: "lit-10281", c: "modern", w: topic.id };
  }
  const n: Nav = {};
  for (const k of ["s", "sub", "u", "e", "c", "w", "title"] as const) { const v = q.get(k); if (v) n[k] = v; }
  return n;
}

/** The chapter's rule as the exam states it; unknown parts (0, or our estimate) are left out. */
const ruleOf = (c: BagrutChapter) => {
  if (c.en) return enRule(c);
  const bits: string[] = [];
  if (c.answer && c.outOf && c.answer !== c.outOf) bits.push(`עונים על ${c.answer} מתוך ${c.outOf}`);
  else if (c.answer) bits.push(c.answer === 1 && c.outOf === 1 ? "שאלה אחת, חובה" : `עונים על ${c.answer}`);
  if (!c.est) bits.push(`${fmtPoints(c.perQuestion)} נקודות לשאלה`);
  if (c.points) bits.push(`${fmtPoints(c.points)} נקודות לפרק`);
  return bits.join(" · ");
};
const hours = (m: number) => (m === 75 ? "שעה ורבע" : m === 150 ? "שעתיים וחצי" : m === 180 ? "שלוש שעות" : m === 120 ? "שעתיים" : m === 90 ? "שעה וחצי" : m === 105 ? "שעה ושלושה רבעים" : `${m} דקות`);

export default function BagrutClient() {
  const { user, loading, tester } = useAuth();
  const { lang } = useLang();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [nav, setNavState] = useState<Nav>({});

  useEffect(() => {
    const read = () => setNavState(readNav());
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  useEffect(() => {
    if (!user || tester) return;
    let alive = true;
    void (async () => {
      try {
        const r = await fetch("/api/bagrut", { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        const d = (await r.json()) as { allowed?: boolean };
        if (alive) setAllowed(d.allowed === true);
      } catch { if (alive) setAllowed(false); }
    })();
    return () => { alive = false; };
  }, [user, tester]);

  const go = (n: Nav) => {
    const u = new URL(window.location.href);
    u.search = "";
    u.hash = "";
    for (const [k, v] of Object.entries(n)) if (v) u.searchParams.set(k, v);
    window.history.pushState(null, "", u.toString());
    setNavState(n);
    window.scrollTo({ top: 0 });
  };

  const stream = STREAMS.find((x) => x.id === nav.s);
  const subject = SUBJECTS.find((x) => x.id === nav.sub);
  const exam = nav.e ? examById(nav.e) : undefined;
  const chapter = exam?.chapters.find((c) => c.id === nav.c);
  const topic: BagrutTopic | undefined = chapter
    ? chapter.topics.find((x) => x.id === nav.w) ?? (nav.w === "other" && nav.title ? { id: "other", title: nav.title } : nav.w === "all" ? { id: "all", title: chapter.name } : undefined)
    : undefined;

  let body: ReactNode;
  const ok = tester || allowed;
  if (loading || (user && !tester && allowed === null)) body = <p><WaitText text="טוענים" live /></p>;
  else if (!user) body = <p className="bg-note">כדי להתכונן לבגרות צריך להיכנס ל-Gadit.</p>;
  else if (!ok) body = <p className="bg-note">האזור הזה עוד בהכנה, ונפתח בקרוב.</p>;
  else if (lang !== "he") body = <p className="bg-note">ההכנה לבגרות זמינה בעברית.</p>;
  else {
    const crumbs: Array<[string, Nav]> = [["הכנה לבגרות", {}]];
    const sj = subject ?? SUBJECTS.find((x) => x.id === exam?.subject);
    // English: the same papers in every stream, so the stream is only kept when chosen.
    const english = sj?.id === "english";
    const st = stream ?? (english ? undefined : STREAMS.find((x) => exam?.streams.includes(x.id)));
    const units = Number(nav.u) || exam?.units?.[0] || 0;
    const lv = english ? EN_LEVELS.find((x) => x.units === units) : undefined;
    if (st) crumbs.push([st.name, { s: st.id }]);
    if (sj && (st || english)) crumbs.push([sj.name, { s: st?.id, sub: sj.id }]);
    if (lv) crumbs.push([lv.name, { s: st?.id, sub: "english", u: String(lv.units) }]);
    if (exam) crumbs.push([examLabel(exam), { s: st?.id, sub: exam.subject, u: lv ? String(lv.units) : undefined, e: exam.id }]);
    const head = crumbs.length > 1 ? (
      <nav className="bg-crumbs" aria-label="מיקום">
        {crumbs.map(([label, n], i) => (
          <span key={i} style={{ display: "contents" }}>
            {i > 0 && <span className="sep" aria-hidden>‹</span>}
            <button type="button" onClick={() => go(n)}>{label}</button>
          </span>
        ))}
      </nav>
    ) : null;

    if (exam && chapter && topic) {
      body = <>{head}{chapter.en
        ? <EnTopicView key={exam.id + chapter.id + topic.id + topic.title} exam={exam} chapter={chapter} topic={topic} />
        : <TopicView key={exam.id + chapter.id + topic.id + topic.title} exam={exam} chapter={chapter} topic={topic} />}</>;
    } else if (exam) body = <>{head}<ExamView exam={exam} onTopic={(c, w, title) => go({ s: nav.s ?? (english ? undefined : exam.streams[0]), sub: exam.subject, u: english && units ? String(units) : undefined, e: exam.id, c, w, title })} /></>;
    else if (english && lv) {
      const list = EXAMS.filter((x) => x.subject === "english" && x.units?.includes(lv.units));
      body = (
        <>{head}
          <h2 className="bg-h">אנגלית, {lv.name}</h2>
          <p className="bg-sub">בחרו את השאלון שאתם ניגשים אליו.</p>
          <div className="bg-grid">
            {list.map((x) => (
              <button key={x.id} type="button" className="bg-card" disabled={!x.ready} onClick={() => go({ s: nav.s, sub: "english", u: String(lv.units), e: x.id })}>
                <div className="bg-card-t">{examLabel(x)}</div>
                <div className="bg-card-s">{x.name}</div>
                <div className="bg-card-m">{x.ready ? x.track : "בהכנה"}</div>
              </button>
            ))}
          </div>
        </>
      );
    } else if (english) {
      body = (
        <>{head}
          <h2 className="bg-h">אנגלית</h2>
          <p className="bg-sub">בחרו את הרמה שאתם ניגשים אליה. השאלונים באנגלית זהים בכל הזרמים.</p>
          <div className="bg-grid">
            {EN_LEVELS.map((l) => {
              const n = EXAMS.filter((e) => e.subject === "english" && e.units?.includes(l.units) && e.ready).length;
              return (
                <button key={l.units} type="button" className="bg-card" onClick={() => go({ s: nav.s, sub: "english", u: String(l.units) })}>
                  <div className="bg-card-t">{l.name}</div>
                  <div className="bg-card-s">{l.sub}</div>
                  <div className="bg-card-m">{n === 1 ? "שאלון אחד" : `${n} שאלונים`}</div>
                </button>
              );
            })}
          </div>
        </>
      );
    } else if (stream && subject) {
      const list = EXAMS.filter((x) => x.streams.includes(stream.id) && x.subject === subject.id);
      body = (
        <>{head}
          <h2 className="bg-h">{subject.name}, {stream.name}</h2>
          <p className="bg-sub">בחרו את השאלון שאתם ניגשים אליו.</p>
          {list.length ? (
            <div className="bg-grid">
              {list.map((x) => (
                <button key={x.id} type="button" className="bg-card" disabled={!x.ready} onClick={() => go({ s: stream.id, sub: x.subject, e: x.id })}>
                  <div className="bg-card-t">שאלון {x.code}</div>
                  <div className="bg-card-s">{x.name}</div>
                  <div className="bg-card-m">{x.ready ? x.track : "בהכנה"}</div>
                </button>
              ))}
            </div>
          ) : <p className="bg-note">השאלונים של המקצוע הזה נכנסים בקרוב.</p>}
        </>
      );
    } else if (stream) {
      body = (
        <>{head}
          <h2 className="bg-h">{stream.name}</h2>
          <p className="bg-sub">בחרו מקצוע.</p>
          <div className="bg-grid">
            {SUBJECTS.filter((x) => EXAMS.some((e) => e.streams.includes(stream.id) && e.subject === x.id)).map((x) => {
              const n = EXAMS.filter((e) => e.streams.includes(stream.id) && e.subject === x.id && e.ready).length;
              return (
                <button key={x.id} type="button" className="bg-card" disabled={!n} onClick={() => go({ s: stream.id, sub: x.id })}>
                  <div className="bg-card-t">{x.name}</div>
                  <div className="bg-card-m">{n ? (n === 1 ? "שאלון אחד" : `${n} שאלונים`) : "בהכנה"}</div>
                </button>
              );
            })}
          </div>
        </>
      );
    } else {
      body = (
        <>
          <p className="bg-note">בוחרים זרם, מקצוע ושאלון, ואז פרק ויצירה או נושא. ביצירה מהספר שלכם, מעלים אותה בצילום או בהדבקה. Gadit כותב שאלות חדשות בסגנון של אותו פרק בבחינה, וכל תשובה נבדקת כמו בבגרות: נקודות לכל רכיב, מה חסר, ורמז לפני תשובה לדוגמה. באנגלית בוחרים רמה, ו-Gadit כותב גם את הקטע עצמו.</p>
          <div className="bg-grid">
            {STREAMS.map((x) => (
              <button key={x.id} type="button" className="bg-card" onClick={() => go({ s: x.id, ...(nav.sub && EXAMS.some((e) => e.streams.includes(x.id) && e.subject === nav.sub) ? { sub: nav.sub } : {}) })}>
                <div className="bg-card-t">{x.name}</div>
                <div className="bg-card-s">{x.sub}</div>
              </button>
            ))}
          </div>
        </>
      );
    }
  }

  return (
    <ToolPage active="spell" width={820} title="הכנה לבגרות" sub="שאלות כמו בבחינה, על החומר שלכם">
      <style>{CSS + EN_CSS}</style>
      <div className="bg" dir="rtl">{body}</div>
    </ToolPage>
  );
}

function ExamView({ exam, onTopic }: { exam: BagrutExam; onTopic: (chapter: string, w: string, title?: string) => void }) {
  const [other, setOther] = useState<Record<string, string>>({});
  return (
    <>
      <h2 className="bg-h">{examLabel(exam)}</h2>
      <p className="bg-sub">{exam.name} · {exam.track}{exam.minutes ? ` · ${hours(exam.minutes)}` : ""}</p>
      {exam.note && <p className="bg-small" style={{ margin: "-6px 0 14px" }}>{exam.note}</p>}
      {exam.chapters.map((c) => (
        <section key={c.id} className="bg-ch">
          <h3>{c.name}</h3>
          <p className="bg-rule">{ruleOf(c)}</p>
          {(c.topics.length > 0 || c.textFrom !== "student") && (
            <div className="bg-chips">
              {c.topics.map((x) => (
                <button key={x.id} type="button" className="bg-chip" onClick={() => onTopic(c.id, x.id)}>
                  {x.title}{x.by ? <small> · {x.by}</small> : null}
                </button>
              ))}
              {c.textFrom !== "student" && (
                <button type="button" className="bg-chip" onClick={() => onTopic(c.id, "all")}>{c.en ? (c.en.kind === "vocab" ? "כל הרשימות" : "נושא לבחירת Gadit") : c.topics.length ? "כל הפרק" : "שאלות על הפרק"}</button>
              )}
            </div>
          )}
          {c.en?.kind !== "vocab" && <form className="bg-other" onSubmit={(e) => { e.preventDefault(); const v = (other[c.id] ?? "").trim(); if (v.length >= 2) onTopic(c.id, "other", v); }}>
            <input className="bg-in" dir="rtl" value={other[c.id] ?? ""} onChange={(e) => setOther((o) => ({ ...o, [c.id]: e.target.value }))}
              placeholder={c.textFrom === "student" ? (c.topics.length ? "יצירה אחרת? כתבו את שמה" : "כתבו את שם היצירה שלמדתם") : "נושא אחר? כתבו אותו"}
              aria-label={`${c.textFrom === "student" ? "יצירה אחרת" : "נושא אחר"} בפרק ${c.name}`} />
            <button type="submit" className="bg-ghost">המשך</button>
          </form>}
        </section>
      ))}
    </>
  );
}

const topicKeyOf = (exam: string, chapter: string, topic: BagrutTopic) =>
  `${exam}:${topic.id === "other" ? `other:${chapter}:${topic.title}` : topic.id === "all" ? `all:${chapter}` : topic.id}`;

function TopicView({ exam, chapter, topic }: { exam: BagrutExam; chapter: BagrutChapter; topic: BagrutTopic }) {
  const { user } = useAuth();
  const href = useHref();
  const tk = topicKeyOf(exam.id, chapter.id, topic);
  const needText = chapter.textFrom === "student";
  const lit = exam.subject === "literature";
  const [text, setText] = useState("");
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<"" | "ocr" | "q">("");
  const [err, setErr] = useState("");
  const [gen, setGen] = useState<{ id: string; round: number; questions: Question[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      let t = localStorage.getItem("gadit-bagrut-text:" + tk) ?? "";
      // A link can carry the work's text (#text=...), e.g. a teacher's or Gadi's page of poems
      // ready for the exam: it becomes this topic's saved text, and the hash is cleared.
      const h = window.location.hash;
      if (h.startsWith("#text=")) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        let fromLink = "";
        try { fromLink = decodeURIComponent(h.slice(6)).trim().slice(0, 15000); } catch { /* bad link */ }
        if (fromLink.length >= 20) { t = fromLink; localStorage.setItem("gadit-bagrut-text:" + tk, t); }
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read the saved text once
      setText(t);
      setEditing(!t && chapter.textFrom === "student");
      const g = JSON.parse(localStorage.getItem("gadit-bagrut-gen:" + tk) ?? "null") as { id: string; round: number; questions: Question[]; text: string } | null;
      if (g && g.text === t && Array.isArray(g.questions)) setGen({ id: g.id, round: g.round, questions: g.questions });
    } catch { /* storage blocked */ }
  }, [tk, chapter.textFrom]);

  const stanzas = useMemo(() => text.split(/\n\s*\n/).map((s) => s.split("\n").filter((l) => l.trim())), [text]);

  async function readPhoto(f: File) {
    if (!user) return;
    setBusy("ocr"); setErr("");
    try {
      const fd = await ocrForm(f);
      fd.append("kind", "poem");
      const r = await fetch("/api/ocr", { method: "POST", headers: { Authorization: `Bearer ${await user.getIdToken()}` }, body: fd });
      const j = (await r.json().catch(() => ({}))) as { text?: string };
      const t = (j.text ?? "").trim();
      if (!r.ok || t.length < 10) { setErr("לא הצלחנו לקרוא את התמונה. צלמו קרוב יותר, ישר מעל הדף ובאור טוב, או הדביקו את הטקסט."); return; }
      setDraft((d) => (d.trim() ? d.trim() + "\n\n" : "") + t);
      setEditing(true);
    } catch {
      setErr("משהו השתבש. נסו שוב.");
    } finally { setBusy(""); }
  }
  function saveText() {
    const t = draft.trim();
    if (t.length < 20) { setErr(needText ? "הטקסט קצר מדי. הדביקו או צלמו את היצירה כולה." : "הטקסט קצר מדי."); return; }
    setText(t); setEditing(false); setErr(""); setGen(null);
    try { localStorage.setItem("gadit-bagrut-text:" + tk, t); localStorage.removeItem("gadit-bagrut-gen:" + tk); } catch { /* storage blocked */ }
  }
  async function loadQuestions(round: number) {
    if (!user || busy) return;
    setBusy("q"); setErr("");
    try {
      const r = await fetch("/api/bagrut", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ action: "questions", exam: exam.id, chapter: chapter.id, topic: topic.id, title: topic.title, by: topic.by ?? "", text, round }),
      });
      const d = (await r.json().catch(() => ({}))) as { gen?: string; questions?: Question[] };
      if (!r.ok || !d.gen || !d.questions?.length) { setErr(r.status === 429 ? "הגעתם למספר השאלות להיום. נמשיך מחר." : "לא הצלחנו לכתוב שאלות הפעם. נסו שוב."); return; }
      const g = { id: d.gen, round, questions: d.questions };
      setGen(g);
      try { localStorage.setItem("gadit-bagrut-gen:" + tk, JSON.stringify({ ...g, text })); } catch { /* storage blocked */ }
    } catch {
      setErr("משהו השתבש. נסו שוב.");
    } finally { setBusy(""); }
  }

  const readLink = `${href("/read")}#text=${encodeURIComponent(`${topic.title}${topic.by ? " / " + topic.by : ""}\n\n${text}`)}`;
  return (
    <>
      <h2 className="bg-h">{topic.title}</h2>
      <p className="bg-sub">{topic.by ? `${topic.by} · ` : ""}{topic.id === "all" ? `שאלון ${exam.code}` : chapter.name}{ruleOf(chapter) ? ` · ${ruleOf(chapter)}` : ""}</p>

      {editing ? (
        <div className="bg-box">
          <b>{needText ? "העלו את היצירה מהספר שלכם" : "הוספת טקסט מהספר (לא חובה)"}</b>
          <p className="bg-small" style={{ margin: "4px 0 0" }}>{needText ? "צלמו את העמוד, או הדביקו את הטקסט. אם יש ניקוד בספר, הוא נשמר. אפשר לצלם כמה עמודים, אחד אחרי השני." : "עם הטקסט שלמדתם, השאלות נכתבות בדיוק עליו. צלמו את העמוד או הדביקו."}</p>
          <div className="bg-acts">
            <button type="button" className="bg-go" disabled={!!busy} onClick={() => camRef.current?.click()}>{busy === "ocr" ? <WaitText text="קוראים את העמוד" live /> : "צלמו עמוד"}</button>
            <button type="button" className="bg-ghost" disabled={!!busy} onClick={() => fileRef.current?.click()}>העלו תמונה</button>
            <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void readPhoto(f); }} />
            <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void readPhoto(f); }} />
          </div>
          <textarea className="bg-ta" dir="rtl" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="או הדביקו כאן את הטקסט. בדקו שהכול נכון לפני השמירה." aria-label="הטקסט" />
          <div className="bg-acts">
            <button type="button" className="bg-go" onClick={saveText}>שמירה</button>
            {(text || !needText) && <button type="button" className="bg-ghost" onClick={() => { setEditing(false); setDraft(""); setErr(""); }}>ביטול</button>}
          </div>
          {err && <p className="bg-err">{err}</p>}
        </div>
      ) : (
        <>
          {text ? (
            <>
              <div className="bg-box bg-poem">
                {stanzas.map((lines, i) => (
                  <div key={i} className="bg-stanza">{lines.map((l, j) => <div key={j}><QText text={l} context={lines.join(" ")} wordLang="he" /></div>)}</div>
                ))}
              </div>
              <div className="bg-acts">
                <a className="bg-ghost" href={readLink}>{"פתיחה ב\"כל מילה\""}</a>
                <button type="button" className="bg-ghost" onClick={() => { setDraft(text); setEditing(true); }}>החלפת הטקסט</button>
              </div>
            </>
          ) : chapter.textFrom === "optional" ? (
            <div className="bg-acts"><button type="button" className="bg-ghost" onClick={() => { setDraft(""); setEditing(true); }}>הוספת טקסט מהספר (לא חובה)</button></div>
          ) : null}

          <h3 className="bg-h2">שאלות כמו בבגרות</h3>
          {!gen ? (
            <>
              <p className="bg-small">Gadit כותב שאלות חדשות {text ? (lit ? "על היצירה" : "על הטקסט") : "על הנושא"}, בסגנון ובחלוקת הנקודות של הפרק הזה בשאלון {exam.code}.</p>
              <button type="button" className="bg-go" disabled={!!busy} onClick={() => void loadQuestions(0)}>{busy === "q" ? <WaitText text="כותבים שאלות" live /> : "לשאלות"}</button>
            </>
          ) : (
            <>
              {gen.questions.map((q, i) => <QuestionCard key={gen.id + q.id} gen={gen.id} n={i + 1} q={q} withText={!!text} />)}
              {gen.round < 5 && (
                <button type="button" className="bg-ghost" disabled={!!busy} onClick={() => void loadQuestions(gen.round + 1)}>{busy === "q" ? <WaitText text="כותבים שאלות" live /> : text ? (lit ? "שאלות אחרות על היצירה" : "שאלות אחרות על הטקסט") : "שאלות אחרות על הנושא"}</button>
              )}
            </>
          )}
          {err && <p className="bg-err">{err}</p>}
        </>
      )}
    </>
  );
}

function TermChips({ ids }: { ids: string[] }) {
  const [on, setOn] = useState("");
  if (!ids.length) return null;
  const t = on ? BAGRUT_TERMS[on] : null;
  return (
    <>
      <div className="bg-chips" style={{ marginTop: 8 }}>
        {ids.map((id) => BAGRUT_TERMS[id] && (
          <button key={id} type="button" className={"bg-chip" + (on === id ? " on" : "")} onClick={() => setOn(on === id ? "" : id)}>{BAGRUT_TERMS[id].name}</button>
        ))}
      </div>
      {t && <div className="bg-term"><b>{t.name}:</b> {t.simple}{t.example && <div style={{ marginTop: 4, opacity: 0.85 }}>לדוגמה: {t.example}</div>}</div>}
    </>
  );
}

function QuestionCard({ gen, n, q, withText }: { gen: string; n: number; q: Question; withText: boolean }) {
  const total = q.parts.reduce((a, p) => a + p.points, 0);
  return (
    <div className="bg-q">
      <div className="bg-qh">שאלה {n} <span className="bg-pts">({fmtPoints(total)} נקודות)</span></div>
      {q.parts.map((p) => <PartBox key={p.id} gen={gen} q={q} part={p} withText={withText} />)}
    </div>
  );
}

function PartBox({ gen, q, part, withText }: { gen: string; q: Question; part: Part; withText: boolean }) {
  const { user } = useAuth();
  const key = `gadit-bagrut-ans:${gen}:${q.id}:${part.id}`;
  const [answer, setAnswer] = useState("");
  const [checks, setChecks] = useState(0);
  const [busy, setBusy] = useState<"" | "check" | "model">("");
  const [res, setRes] = useState<Checked | null>(null);
  const [model, setModel] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read the saved draft once
      setAnswer(localStorage.getItem(key) ?? "");
      setChecks(Number(localStorage.getItem(key + ":n")) || 0);
    } catch { /* storage blocked */ }
  }, [key]);
  const save = (v: string) => { setAnswer(v); try { localStorage.setItem(key, v); } catch { /* storage blocked */ } };

  async function call(action: "check" | "model") {
    if (!user || busy) return;
    if (action === "check" && answer.trim().length < 15) { setErr("כתבו תשובה של כמה משפטים, ואז בודקים."); return; }
    setBusy(action); setErr("");
    try {
      const r = await fetch("/api/bagrut", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ action, gen, q: q.id, part: part.id, ...(action === "check" ? { answer } : {}) }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(r.status === 429 ? "הגעתם למספר הבדיקות להיום. נמשיך מחר." : "משהו השתבש. נסו שוב בעוד רגע."); return; }
      if (action === "check") {
        setRes(d as Checked);
        const n = checks + 1; setChecks(n);
        try { localStorage.setItem(key + ":n", String(n)); } catch { /* storage blocked */ }
      } else setModel(String((d as { answer?: string }).answer ?? ""));
    } catch {
      setErr("משהו השתבש. נסו שוב בעוד רגע.");
    } finally { setBusy(""); }
  }

  const icon = { full: "✓", partial: "½", missing: "✗" } as const;
  return (
    <div className="bg-part">
      <div className="bg-ptext">{part.label && <b>{part.label}. </b>}<QText text={part.text.replace(/^[א-ו]['׳]?[.)]\s*/, "")} wordLang="he" /> <span className="bg-pts">({fmtPoints(part.points)} נקודות)</span></div>
      <TermChips ids={part.terms} />
      <textarea className="bg-ta" dir="rtl" value={answer} onChange={(e) => save(e.target.value)} placeholder={withText ? "כתבו כאן את התשובה. ציטוט מהטקסט שמים במירכאות, ואחריו הסבר." : "כתבו כאן את התשובה, במשפטים מלאים."} aria-label={`תשובה לסעיף ${part.label}`} />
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
          {res.low !== res.high && <p className="bg-small" style={{ margin: "0 0 6px" }}>הבדיקה לא בטוחה בתשובה הזו: בין {fmtPoints(res.low)} ל-{fmtPoints(res.high)} נקודות.</p>}
          {res.components.map((c, i) => (
            <div key={i} className="bg-comp">
              <span className={"bg-ic " + c.level} aria-hidden>{icon[c.level]}</span>
              <b>{c.name}</b>
              <span className="bg-pts">{fmtPoints(c.got)} מתוך {fmtPoints(c.points)}</span>
              {c.evidence && <div className="bg-ev">כתבתם: &quot;{c.evidence}&quot;</div>}
              {c.fix && <div className="bg-fix">{c.fix}</div>}
            </div>
          ))}
          {res.quotes.missing.length > 0 && <p className="bg-err">{res.quotes.missing.length === 1 ? "הציטוט" : "הציטוטים"} {res.quotes.missing.map((x) => `"${x}"`).join(", ")} לא {res.quotes.missing.length === 1 ? "נמצא" : "נמצאו"} בטקסט. בדקו שהעתקתם מילה במילה.</p>}
          {res.hint && <p className="bg-hint">רמז: {res.hint}</p>}
          {checks < 2 && res.score < res.max && <p className="bg-small">תקנו לפי מה שחסר ובדקו שוב. אחרי הבדיקה השנייה אפשר לראות תשובה לדוגמה.</p>}
        </div>
      )}
      {model && <div className="bg-model"><b>תשובה לדוגמה</b>{"\n"}{model}</div>}
    </div>
  );
}
