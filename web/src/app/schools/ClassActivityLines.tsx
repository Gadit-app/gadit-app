"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { classroomCopy } from "@/lib/classroom-i18n";

/**
 * One line per class on the principal's home tab (2026-12-13): what each
 * class practised on the school's classroom computers in the last 30 days
 * (games played, words practised, texts read) and when it last did.
 * Nothing shows until a classroom computer was used. Data:
 * /api/schools/class-activity.
 */

type Row = { id: string; name: string; games: number; reads: number; words: number; lastAt: string };

export function ClassActivityLines({ lang, dir }: { lang: string; dir: "rtl" | "ltr" }) {
  const { user } = useAuth();
  const c = classroomCopy(lang);
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    void (async () => {
      try {
        const r = await fetch("/api/schools/class-activity", { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        const j = r.ok ? ((await r.json()) as { classes?: Row[] }) : { classes: [] };
        if (alive) setRows(j.classes ?? []);
      } catch {
        if (alive) setRows([]);
      }
    })();
    return () => { alive = false; };
  }, [user]);
  if (!rows?.length) return null;
  const fmt = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(lang === "he" ? "he-IL" : "en-GB", { day: "numeric", month: "numeric" });
  };
  return (
    <section dir={dir} style={S.box}>
      <h2 style={S.h2}>{c.actTitle}</h2>
      <p style={S.sub}>{c.actSub}</p>
      <ul style={S.list}>
        {rows.map((r) => (
          <li key={r.id} style={S.row}>
            <span style={S.name}>{r.id === "_school" ? c.actNoClass : r.name || "?"}</span>
            <span style={S.nums}>{c.actLine(r.games, r.words, r.reads)}</span>
            {r.lastAt && <span style={S.last}>{c.actLast} {fmt(r.lastAt)}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

const S: Record<string, React.CSSProperties> = {
  box: { background: "var(--surface,#fff)", border: "1px solid var(--rule,#E5E7EB)", borderRadius: 18, padding: "18px 20px", margin: "16px 0 24px" },
  h2: { fontSize: 18, fontWeight: 800, margin: "0 0 2px" },
  sub: { fontSize: 13.5, color: "var(--ink-muted,#6B7280)", margin: "0 0 12px" },
  list: { listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 },
  row: { display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "4px 14px", borderTop: "1px solid var(--rule,#F3F4F6)", paddingTop: 8 },
  name: { fontWeight: 800, fontSize: 15.5, minWidth: 90 },
  nums: { fontSize: 14.5, color: "var(--ink,#111827)" },
  last: { fontSize: 13, color: "var(--ink-muted,#6B7280)" },
};
