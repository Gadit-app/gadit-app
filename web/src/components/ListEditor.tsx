"use client";
/**
 * ListEditor: fix the words of a saved list (Ziv's request through Gat, Gadi
 * 2027-01-02: "in the word cards lists, an option to edit the list, so a word
 * we wrote wrong can be changed to the right word").
 *
 * Opens over any screen. Used in Homework ("My practice", the pencil) and in
 * the word cards game (the saved sets, and during a game on a saved list).
 * The child can rename the list, change a word or its translation, remove a
 * row and add a word. A word left without a translation gets one from
 * /api/play/pairs (the define cache first, else one small call, cached per
 * word); if none comes back, the child is asked to write it.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useAuth } from "@/lib/auth-context";
import { ml } from "@/lib/my-lists-i18n";
import type { WordPair } from "@/lib/dictation-sets";
import { WaitText } from "@/components/WaitText";

type Row = { k: number; en: string; he: string };
const RTL = ["he", "ar", "fa"];
const TEAL = "#0EA5A5";
const squash = (s: string) => s.replace(/\s+/g, " ").trim();

export function ListEditor({ setId, lang, onClose, onSaved }: {
  setId: string;
  lang: string;
  onClose: () => void;
  onSaved: (r: { title: string; words: WordPair[] }) => void;
}) {
  const { user } = useAuth();
  const dir = RTL.includes(lang) ? "rtl" : "ltr";
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const nextK = useRef(0);
  const focusK = useRef<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // Load the list as it is saved now.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/dictation-sets?id=" + encodeURIComponent(setId), { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        const data = res.ok ? ((await res.json()) as { set?: { title?: string; words?: WordPair[] } }) : {};
        if (cancelled) return;
        const words = Array.isArray(data.set?.words) ? data.set.words : [];
        if (!words.length) { onClose(); return; }
        setTitle(data.set?.title ?? "");
        setRows(words.map((w) => ({ k: nextK.current++, en: w.en ?? "", he: w.he ?? "" })));
        setLoading(false);
      } catch {
        if (!cancelled) onClose();
      }
    })();
    return () => { cancelled = true; };
    // onClose is a fresh function on every render of the parent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setId, user]);

  // No page scroll behind the sheet; Escape closes it.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [onClose]);

  // A new row gets the cursor.
  useEffect(() => {
    if (focusK.current === null) return;
    const el = boxRef.current?.querySelector<HTMLInputElement>(`input[data-k="${focusK.current}"]`);
    focusK.current = null;
    el?.focus();
    el?.scrollIntoView({ block: "nearest" });
  }, [rows.length]);

  const setRow = (k: number, side: "en" | "he", v: string) => {
    setErr("");
    setRows((rs) => rs.map((r) => (r.k === k ? { ...r, [side]: v } : r)));
  };
  const addRow = () => {
    if (rows.length >= 50) return;
    const k = nextK.current++;
    focusK.current = k;
    setRows((rs) => [...rs, { k, en: "", he: "" }]);
  };
  const removeRow = (k: number) => { setErr(""); setRows((rs) => rs.filter((r) => r.k !== k)); };

  async function save() {
    if (!user || saving) return;
    setErr("");
    let list = rows.map((r) => ({ k: r.k, en: squash(r.en), he: squash(r.he) })).filter((r) => r.en);
    if (list.length < 2) { setErr(ml("needTwo", lang)); return; }
    setSaving(true);
    try {
      const token = await user.getIdToken();
      const missing = list.filter((r) => !r.he);
      if (missing.length) {
        const res = await fetch("/api/play/pairs", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ uiLang: lang, items: missing.slice(0, 20).map((r) => ({ word: r.en, language: /[A-Za-z]/.test(r.en) ? "English" : "" })) }),
        });
        const data = res.ok ? ((await res.json()) as { pairs?: Record<string, { pair?: string }> }) : {};
        list = list.map((r) => (r.he ? r : { ...r, he: squash(data.pairs?.[r.en]?.pair ?? "") }));
        // Show what was filled in, so the child sees it before it is used.
        setRows((rs) => rs.map((r) => {
          const got = list.find((x) => x.k === r.k);
          return got && !squash(r.he) && got.he ? { ...r, he: got.he } : r;
        }));
        const still = list.find((r) => !r.he);
        if (still) { setErr(ml("noMeaning", lang, { w: still.en })); return; }
      }
      const name = squash(title);
      const words = list.map(({ en, he }) => ({ en: en.slice(0, 40), he: he.slice(0, 40) }));
      const res = await fetch("/api/dictation-sets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ setId, ...(name ? { title: name } : {}), words }),
      });
      if (!res.ok) throw new Error(String(res.status));
      onSaved({ title: name, words });
    } catch {
      setErr(ml("saveErr", lang));
    } finally {
      setSaving(false);
    }
  }

  const field: CSSProperties = {
    width: "100%", minWidth: 0, padding: "9px 10px", fontSize: 16, fontFamily: "inherit", borderRadius: 10,
    border: "1px solid var(--hairline,#E5E7EB)", background: "var(--paper,#F9FAFB)", color: "var(--ink,#0B1220)",
  };
  const label: CSSProperties = { fontSize: 12.5, fontWeight: 700, color: "var(--ink-muted,#6B7280)" };

  return (
    <div role="presentation" onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(11,18,32,.45)", display: "grid", placeItems: "center", padding: 12 }}>
      <div ref={boxRef} role="dialog" aria-modal="true" aria-labelledby="gd-list-edit-h" dir={dir} onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(560px, 100%)", maxHeight: "88dvh", display: "flex", flexDirection: "column", overflow: "hidden",
          background: "var(--surface,#fff)", color: "var(--ink,#0B1220)", borderRadius: 18, boxShadow: "0 20px 50px rgba(11,18,32,.3)",
        }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 16px 10px" }}>
          <h2 id="gd-list-edit-h" style={{ margin: 0, flex: 1, fontSize: 18, fontWeight: 800 }}>{ml("editList", lang)}</h2>
          <button type="button" onClick={onClose} aria-label={ml("cancel", lang)}
            style={{ width: 40, height: 40, borderRadius: 12, border: "1px solid var(--hairline,#E5E7EB)", background: "transparent", color: "var(--ink,#0B1220)", fontSize: 20, lineHeight: 1, cursor: "pointer" }}>×</button>
        </div>

        {loading ? (
          <div style={{ padding: "26px 16px 32px", textAlign: "center", color: "var(--ink-muted,#6B7280)" }}><WaitText text={ml("loadingList", lang)} /></div>
        ) : (
          <>
            <div style={{ overflowY: "auto", padding: "0 16px 8px", display: "flex", flexDirection: "column", gap: 8 }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={label}>{ml("listName", lang)}</span>
                <input value={title} maxLength={60} dir="auto" onChange={(e) => setTitle(e.target.value)} style={field} />
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr) 40px", gap: 6, marginTop: 6 }}>
                <span style={label}>{ml("colWord", lang)}</span>
                <span style={label}>{ml("colMeaning", lang)}</span>
                <span />
              </div>
              {rows.map((r, idx) => (
                <div key={r.k} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr) 40px", gap: 6, alignItems: "center" }}>
                  <input data-k={r.k} value={r.en} maxLength={40} dir="auto" autoCapitalize="off" autoCorrect="off" spellCheck={false}
                    aria-label={`${ml("colWord", lang)} ${idx + 1}`}
                    onChange={(e) => setRow(r.k, "en", e.target.value)} style={field} />
                  <input value={r.he} maxLength={40} dir="auto"
                    aria-label={`${ml("colMeaning", lang)} ${idx + 1}`}
                    onChange={(e) => setRow(r.k, "he", e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && idx === rows.length - 1) { e.preventDefault(); addRow(); } }}
                    style={field} />
                  <button type="button" onClick={() => removeRow(r.k)} aria-label={`${ml("delWord", lang)}: ${r.en || idx + 1}`} title={ml("delWord", lang)}
                    style={{ width: 40, height: 40, borderRadius: 10, border: "1px solid var(--hairline,#E5E7EB)", background: "transparent", color: "#B91C1C", cursor: "pointer", display: "grid", placeItems: "center" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></svg>
                  </button>
                </div>
              ))}
              {rows.length < 50 && (
                <button type="button" onClick={addRow}
                  style={{ alignSelf: "flex-start", marginTop: 2, padding: "9px 14px", borderRadius: 999, border: `1.5px dashed ${TEAL}`, background: "transparent", color: "var(--teal-deep,#0A7472)", fontWeight: 700, fontSize: 14.5, fontFamily: "inherit", cursor: "pointer" }}>
                  + {ml("addWord", lang)}
                </button>
              )}
            </div>
            <div style={{ borderTop: "1px solid var(--hairline,#E5E7EB)", padding: "10px 16px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
              {err && <div role="alert" style={{ fontSize: 14, fontWeight: 600, color: "#B45309" }}>{err}</div>}
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" onClick={() => void save()} disabled={saving}
                  style={{ flex: 1, padding: "11px 16px", borderRadius: 12, border: "none", background: TEAL, color: "#fff", fontWeight: 800, fontSize: 15.5, fontFamily: "inherit", cursor: saving ? "default" : "pointer", opacity: saving ? 0.7 : 1 }}>
                  {saving ? "…" : ml("save", lang)}
                </button>
                <button type="button" onClick={onClose}
                  style={{ padding: "11px 16px", borderRadius: 12, border: "1px solid var(--hairline,#E5E7EB)", background: "transparent", color: "var(--ink,#0B1220)", fontWeight: 700, fontSize: 15.5, fontFamily: "inherit", cursor: "pointer" }}>
                  {ml("cancel", lang)}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
