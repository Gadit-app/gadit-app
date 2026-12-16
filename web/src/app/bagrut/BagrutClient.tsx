"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { useLang } from "@/lib/lang-context";
import { useHref } from "@/lib/href";
import { ToolPage } from "@/components/design/ToolPage";
import { QText } from "@/components/play/QText";
import { WaitText } from "@/components/WaitText";
import { BAGRUT_EXAM_NOTE, BAGRUT_POEMS, BAGRUT_TERMS, type BagrutPart, type BagrutPoem, type BagrutQuestion } from "@/lib/bagrut/content";

/**
 * Bagrut prep, literature (Gadi 2026-12-16): pick a poem, read it with its
 * niqqud (every word opens), learn the words the Ministry's questions use,
 * then answer Bagrut questions and have them checked like a Bagrut checker.
 * Hebrew only. Testers and users/{uid}.bagrut until BAGRUT_OPEN.
 */

type Check = { score: number; max: number; good: string[]; missing: string[]; tip: string };

const CSS = `
.bg-wrap{font-family:Rubik,Heebo,Arial,sans-serif;color:var(--ink,#0B1220)}
.bg-note{background:var(--surface,#fff);border:1px solid var(--rule,#E5E7EB);border-radius:16px;padding:12px 16px;margin:0 0 18px;font-size:15.5px;line-height:1.6}
.bg-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.bg-card{display:block;text-align:start;background:var(--surface,#fff);border:1px solid var(--rule,#E5E7EB);border-radius:18px;padding:14px 16px;cursor:pointer;font:inherit;color:inherit;box-shadow:0 1px 2px rgba(16,44,38,.05)}
.bg-card:hover{border-color:var(--teal-deep,#0F766E)}
.bg-card:focus-visible{outline:3px solid var(--teal-deep,#0F766E);outline-offset:2px}
.bg-card-t{font-size:21px;font-weight:800;line-height:1.2}
.bg-card-p{font-size:14.5px;opacity:.75;margin-top:2px}
.bg-card-m{font-size:13.5px;margin-top:8px;color:var(--teal-deep,#0F766E);font-weight:700}
.bg-back{background:none;border:0;color:var(--teal-deep,#0F766E);font:inherit;font-weight:700;cursor:pointer;padding:6px 0;margin-bottom:6px}
.bg-h{font-size:clamp(26px,5vw,34px);font-weight:800;line-height:1.15;margin:0}
.bg-by{opacity:.75;margin:2px 0 12px}
.bg-acts{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}
.bg-go{display:inline-flex;align-items:center;min-height:44px;padding:8px 16px;border-radius:12px;background:var(--teal-deep,#0F766E);color:#fff;font-weight:800;text-decoration:none;border:0;cursor:pointer;font:inherit;font-size:15.5px}
.bg-go[disabled]{opacity:.55;cursor:default}
.bg-ghost{display:inline-flex;align-items:center;min-height:44px;padding:8px 16px;border-radius:12px;background:var(--surface,#fff);color:inherit;font-weight:700;border:1.5px solid var(--rule,#E5E7EB);cursor:pointer;font:inherit;font-size:15.5px}
.bg-poem{background:var(--surface,#fff);border:1px solid var(--rule,#E5E7EB);border-radius:18px;padding:16px 20px;font-size:21px;line-height:1.95}
.bg-stanza{margin:0 0 16px}
.bg-stanza:last-child{margin-bottom:0}
.bg-h2{font-size:22px;font-weight:800;margin:26px 0 10px}
.bg-chips{display:flex;flex-wrap:wrap;gap:8px}
.bg-chip{min-height:38px;padding:6px 14px;border-radius:999px;border:1.5px solid color-mix(in srgb,var(--teal-deep,#0F766E) 35%,transparent);background:var(--surface,#fff);color:inherit;font:inherit;font-size:15px;font-weight:700;cursor:pointer}
.bg-chip.on{background:var(--teal-deep,#0F766E);color:#fff;border-color:var(--teal-deep,#0F766E)}
.bg-term{background:color-mix(in srgb,var(--teal-deep,#0F766E) 8%,var(--surface,#fff));border-radius:14px;padding:10px 14px;margin-top:10px;font-size:15.5px;line-height:1.6}
.bg-term b{font-weight:800}
.bg-q{background:var(--surface,#fff);border:1px solid var(--rule,#E5E7EB);border-radius:18px;padding:14px 16px;margin-bottom:14px}
.bg-src{display:inline-block;font-size:13px;font-weight:800;border-radius:8px;padding:2px 9px;background:#FBF0D9;color:#7A4A0E;margin-bottom:8px}
.bg-src.ours{background:color-mix(in srgb,var(--teal-deep,#0F766E) 12%,transparent);color:var(--teal-deep,#0F766E)}
.bg-part{border-top:1px solid var(--rule,#E5E7EB);padding-top:12px;margin-top:12px}
.bg-part:first-of-type{border-top:0;padding-top:0;margin-top:0}
.bg-ptext{font-size:17px;line-height:1.6;font-weight:600}
.bg-pts{font-size:14px;opacity:.7;font-weight:500}
.bg-ta{width:100%;box-sizing:border-box;min-height:130px;margin-top:10px;padding:12px;border-radius:12px;border:1.5px solid var(--rule,#D1D5DB);font:inherit;font-size:16px;line-height:1.6;background:var(--surface,#fff);color:inherit;resize:vertical}
.bg-ta:focus{outline:3px solid color-mix(in srgb,var(--teal-deep,#0F766E) 40%,transparent);outline-offset:1px}
.bg-res{margin-top:12px;border-radius:14px;padding:12px 14px;background:color-mix(in srgb,var(--teal-deep,#0F766E) 7%,var(--surface,#fff))}
.bg-score{font-size:20px;font-weight:800}
.bg-bar{height:10px;border-radius:99px;background:var(--rule,#E5E7EB);overflow:hidden;margin:6px 0 10px}
.bg-bar i{display:block;height:100%;background:var(--teal-deep,#0F766E);border-radius:99px}
.bg-res h4{margin:8px 0 2px;font-size:15px}
.bg-res ul{margin:0;padding-inline-start:20px}
.bg-res li{margin:2px 0;font-size:15.5px;line-height:1.55}
.bg-model{margin-top:10px;border:1.5px dashed color-mix(in srgb,var(--teal-deep,#0F766E) 45%,transparent);border-radius:14px;padding:12px 14px;white-space:pre-line;font-size:16px;line-height:1.7}
.bg-err{color:#B91C1C;font-size:15px;margin-top:8px}
.bg-wide{display:flex;justify-content:center;width:100%;box-sizing:border-box;text-decoration:none}
`;

const LS = (p: string, q: string, part: string) => `gadit-bagrut-${p}-${q}-${part}`;

export default function BagrutClient() {
  const { user, loading, tester } = useAuth();
  const { lang } = useLang();
  const href = useHref();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [poemId, setPoemId] = useState<string>("");

  useEffect(() => {
    const read = () => setPoemId(new URLSearchParams(window.location.search).get("p") ?? "");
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

  const open = (id: string) => {
    const u = new URL(window.location.href);
    if (id) u.searchParams.set("p", id); else u.searchParams.delete("p");
    window.history.pushState(null, "", u.toString());
    setPoemId(id);
    window.scrollTo({ top: 0 });
  };

  const poem = BAGRUT_POEMS.find((p) => p.id === poemId);

  let body: ReactNode;
  if (loading || (user && !tester && allowed === null)) body = <p><WaitText text="טוענים" live /></p>;
  else if (!user) body = <p className="bg-note">כדי להתכונן לבגרות צריך להיכנס ל-Gadit.</p>;
  else if (!allowed && !tester) body = <p className="bg-note">האזור הזה עוד בהכנה, ונפתח בקרוב.</p>;
  else if (lang !== "he") body = <p className="bg-note">ההכנה לבגרות בספרות זמינה בעברית.</p>;
  else if (poem) body = <PoemView poem={poem} onBack={() => open("")} readHref={href("/read")} />;
  else body = (
    <>
      <p className="bg-note">{BAGRUT_EXAM_NOTE} בחרו שיר: קוראים אותו עם ניקוד, לומדים את המילים של השאלות, ועונים על שאלות כמו בבגרות. כל תשובה נבדקת כמו בבחינה, עם ניקוד ומה חסר.</p>
      <div className="bg-list">
        {BAGRUT_POEMS.map((p) => {
          const real = p.questions.filter((q) => q.source).length;
          return (
            <button key={p.id} type="button" className="bg-card" onClick={() => open(p.id)}>
              <div className="bg-card-t">{p.title}</div>
              <div className="bg-card-p">{p.poet}</div>
              <div className="bg-card-m">{p.questions.length} שאלות{real ? `, ${real} מתוך בחינות בגרות` : ""}</div>
            </button>
          );
        })}
      </div>
    </>
  );

  return (
    <ToolPage active="spell" width={820} title="הכנה לבגרות בספרות" sub="שירה חדשה, שאלון 10281">
      <style>{CSS}</style>
      <div className="bg-wrap" dir="rtl">
        {body}
        {!poem && <p style={{ marginTop: 12 }}><Link href={href("/read")} className="bg-ghost bg-wide">{"שיר אחר? פותחים אותו ב\"כל מילה\""}</Link></p>}
      </div>
    </ToolPage>
  );
}

function PoemView({ poem, onBack, readHref }: { poem: BagrutPoem; onBack: () => void; readHref: string }) {
  const stanzas = useMemo(() => poem.text.split(/\n\s*\n/).map((s) => s.split("\n").filter((l) => l.trim())), [poem.text]);
  const termIds = useMemo(() => [...new Set(poem.questions.flatMap((q) => q.parts.flatMap((p) => p.terms)))], [poem]);
  const [term, setTerm] = useState<string>("");
  const readLink = `${readHref}#text=${encodeURIComponent(`${poem.title} / ${poem.poet}\n\n${poem.text}`)}`;
  return (
    <>
      <button type="button" className="bg-back" onClick={onBack}>→ כל השירים</button>
      <h2 className="bg-h">{poem.title}</h2>
      <p className="bg-by">{poem.poet}</p>
      <div className="bg-acts">
        <a className="bg-go" href={readLink}>{"פתיחה ב\"כל מילה\""}</a>
        <a className="bg-ghost" href="#bg-questions">לשאלות</a>
      </div>
      <div className="bg-poem">
        {stanzas.map((lines, si) => (
          <div key={si} className="bg-stanza">
            {lines.map((l, li) => <div key={li}><QText text={l} context={lines.join(" ")} wordLang="he" /></div>)}
          </div>
        ))}
      </div>

      <h3 className="bg-h2">המילים של השאלות</h3>
      <div className="bg-chips">
        {termIds.map((id) => (
          <button key={id} type="button" className={"bg-chip" + (term === id ? " on" : "")} onClick={() => setTerm(term === id ? "" : id)}>
            {BAGRUT_TERMS[id]?.name ?? id}
          </button>
        ))}
      </div>
      {term && BAGRUT_TERMS[term] && <TermBox id={term} />}

      <h3 className="bg-h2" id="bg-questions">שאלות כמו בבגרות</h3>
      {poem.questions.map((q) => <QuestionCard key={q.id} poem={poem} q={q} />)}
    </>
  );
}

function TermBox({ id }: { id: string }) {
  const t = BAGRUT_TERMS[id];
  return (
    <div className="bg-term">
      <b>{t.name}:</b> {t.simple}
      {t.example && <div style={{ marginTop: 4, opacity: 0.85 }}>לדוגמה: {t.example}</div>}
    </div>
  );
}

function QuestionCard({ poem, q }: { poem: BagrutPoem; q: BagrutQuestion }) {
  return (
    <div className="bg-q">
      <span className={"bg-src" + (q.source ? "" : " ours")}>{q.source ? `מתוך ${q.source}` : "בסגנון הבגרות"}</span>
      {q.parts.map((p) => <PartBox key={p.id} poem={poem} q={q} part={p} />)}
    </div>
  );
}

function PartBox({ poem, q, part }: { poem: BagrutPoem; q: BagrutQuestion; part: BagrutPart }) {
  const { user } = useAuth();
  const key = LS(poem.id, q.id, part.id);
  const [answer, setAnswer] = useState("");
  const [term, setTerm] = useState("");
  const [busy, setBusy] = useState<"" | "check" | "model">("");
  const [res, setRes] = useState<Check | null>(null);
  const [model, setModel] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the saved draft once
    try { setAnswer(localStorage.getItem(key) ?? ""); } catch { /* storage blocked */ }
  }, [key]);
  const save = (v: string) => { setAnswer(v); try { localStorage.setItem(key, v); } catch { /* storage blocked */ } };

  async function call(mode: "check" | "model") {
    if (!user || busy) return;
    if (mode === "check" && answer.trim().length < 15) { setErr("כתבו תשובה של כמה משפטים, ואז בודקים."); return; }
    setBusy(mode); setErr("");
    try {
      const r = await fetch("/api/bagrut", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ poem: poem.id, q: q.id, part: part.id, mode, ...(mode === "check" ? { answer } : {}) }),
      });
      const d = await r.json();
      if (!r.ok) { setErr(r.status === 429 ? "הגעתם למספר הבדיקות להיום. נמשיך מחר." : "משהו השתבש. נסו שוב בעוד רגע."); return; }
      if (mode === "check") setRes(d as Check); else setModel(String(d.answer ?? ""));
    } catch {
      setErr("משהו השתבש. נסו שוב בעוד רגע.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="bg-part">
      <div className="bg-ptext">
        {part.label && <b>{part.label}. </b>}<QText text={part.text} wordLang="he" /> <span className="bg-pts">({part.points} נקודות)</span>
      </div>
      <div className="bg-chips" style={{ marginTop: 8 }}>
        {part.terms.map((id) => (
          <button key={id} type="button" className={"bg-chip" + (term === id ? " on" : "")} onClick={() => setTerm(term === id ? "" : id)}>
            {BAGRUT_TERMS[id]?.name ?? id}
          </button>
        ))}
      </div>
      {term && BAGRUT_TERMS[term] && <TermBox id={term} />}
      <textarea className="bg-ta" dir="rtl" value={answer} onChange={(e) => save(e.target.value)} placeholder="כתבו כאן את התשובה. ציטוט מהשיר שמים במירכאות, ואחריו הסבר." aria-label={`תשובה לסעיף ${part.label || ""}`} />
      <div className="bg-acts" style={{ marginTop: 10, marginBottom: 0 }}>
        <button type="button" className="bg-go" disabled={!!busy} onClick={() => void call("check")}>
          {busy === "check" ? <WaitText text="בודקים" live /> : "בדיקה כמו בבגרות"}
        </button>
        {res && !model && (
          <button type="button" className="bg-ghost" disabled={!!busy} onClick={() => void call("model")}>
            {busy === "model" ? <WaitText text="כותבים" live /> : "תשובה לדוגמה"}
          </button>
        )}
      </div>
      {err && <p className="bg-err">{err}</p>}
      {res && (
        <div className="bg-res" aria-live="polite">
          <div className="bg-score">{res.score} מתוך {res.max} נקודות</div>
          <div className="bg-bar"><i style={{ width: `${res.max ? (res.score / res.max) * 100 : 0}%` }} /></div>
          {res.good.length > 0 && (<><h4>מה טוב</h4><ul>{res.good.map((g, i) => <li key={i}>{g}</li>)}</ul></>)}
          {res.missing.length > 0 && (<><h4>מה חסר לניקוד מלא</h4><ul>{res.missing.map((g, i) => <li key={i}>{g}</li>)}</ul></>)}
          {res.tip && <p style={{ margin: "8px 0 0", fontWeight: 700 }}>{res.tip}</p>}
        </div>
      )}
      {model && <div className="bg-model"><b>תשובה לדוגמה</b>{"\n"}{model}</div>}
    </div>
  );
}
