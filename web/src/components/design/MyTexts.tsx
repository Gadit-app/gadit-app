"use client";

import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { misc } from "@/lib/misc-i18n";

/**
 * "My texts" under the empty Every Word page (Gadi 2026-12-16): every text the
 * reader opened is kept on the account (/api/reader-texts), so a poem or a
 * chapter opens again in one tap instead of being photographed or pasted again.
 */

const TITLE: Record<string, string> = {
  en: "My texts", he: "הטקסטים שלי", ar: "نصوصي", ru: "Мои тексты", es: "Mis textos", pt: "Meus textos", fr: "Mes textes", de: "Meine Texte",
  cs: "Moje texty", sk: "Moje texty", it: "I miei testi", ja: "マイテキスト", hi: "मेरे टेक्स्ट", am: "የእኔ ጽሑፎች", uk: "Мої тексти", tr: "Metinlerim",
  pl: "Moje teksty", fa: "متن‌های من", id: "Teks saya", nl: "Mijn teksten", el: "Τα κείμενά μου", zu: "Imibhalo yami", xh: "Imibhalo yam",
  nso: "Mengwalo ya ka", tn: "Mekwalo ya me", st: "Mengolo ya ka", ts: "Matsalwa ya mina", ss: "Imibhalo yami", ve: "Maṅwalwa anga", nr: "Imitlolo yami",
  vi: "Văn bản của tôi", fil: "Mga teksto ko", af: "My tekste", sw: "Maandishi yangu", "zh-CN": "我的文本", "zh-TW": "我的文本", ko: "내 텍스트",
  th: "ข้อความของฉัน", bn: "আমার লেখা", da: "Mine tekster", hu: "Saját szövegeim",
};
const REMOVE: Record<string, string> = {
  en: "Remove", he: "הסרה", ar: "إزالة", ru: "Удалить", es: "Quitar", pt: "Remover", fr: "Retirer", de: "Entfernen", cs: "Odebrat", sk: "Odstrániť",
  it: "Rimuovi", ja: "削除", hi: "हटाएं", am: "አስወግድ", uk: "Видалити", tr: "Kaldır", pl: "Usuń", fa: "حذف", id: "Hapus", nl: "Verwijderen",
  el: "Αφαίρεση", zu: "Susa", xh: "Susa", nso: "Tloša", tn: "Tlosa", st: "Tlosa", ts: "Susa", ss: "Susa", ve: "Bvisa", nr: "Susa", vi: "Xóa",
  fil: "Alisin", af: "Verwyder", sw: "Ondoa", "zh-CN": "删除", "zh-TW": "刪除", ko: "삭제", th: "ลบ", bn: "সরান", da: "Fjern", hu: "Eltávolítás",
};

type Item = { id: string; title: string; n: number; at: number };

/** Saves the open text to the account, once per text per visit. */
const savedThisVisit = new Set<string>();
export async function rememberText(user: User, text: string) {
  const key = text.trim();
  if (key.length < 3 || savedThisVisit.has(key)) return;
  savedThisVisit.add(key);
  try {
    await fetch("/api/reader-texts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify({ text: key }),
    });
  } catch { savedThisVisit.delete(key); }
}

export function MyTexts({ user, lang, onOpen }: { user: User; lang: string; onOpen: (text: string) => void }) {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState("");
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const r = await fetch("/api/reader-texts", { headers: { Authorization: `Bearer ${await user.getIdToken()}` }, cache: "no-store" });
        const d = (await r.json()) as { items?: Item[] };
        if (alive && Array.isArray(d.items)) setItems(d.items);
      } catch { /* no list */ }
    })();
    return () => { alive = false; };
  }, [user]);
  if (!items.length) return null;

  async function open(id: string) {
    if (busy) return;
    setBusy(id);
    try {
      const r = await fetch(`/api/reader-texts?id=${id}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
      const d = (await r.json()) as { text?: string };
      if (d.text) onOpen(d.text);
    } catch { /* stays on the list */ } finally { setBusy(""); }
  }
  async function remove(id: string) {
    setItems((l) => l.filter((x) => x.id !== id));
    try { await fetch(`/api/reader-texts?id=${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${await user.getIdToken()}` } }); } catch { /* gone here */ }
  }

  const removeLabel = REMOVE[lang] ?? REMOVE.en;
  return (
    <section style={{ marginTop: 22 }}>
      <h2 style={{ fontSize: 18, fontWeight: 800, margin: "0 0 8px" }}>{TITLE[lang] ?? TITLE.en}</h2>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
        {items.slice(0, 12).map((it) => (
          <li key={it.id} style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--surface,#fff)", border: "1px solid var(--rule,#E5E7EB)", borderRadius: 14, padding: "4px 6px 4px 12px" }}>
            <button
              type="button"
              onClick={() => void open(it.id)}
              style={{ flex: 1, minWidth: 0, textAlign: "start", background: "none", border: 0, padding: "8px 4px", font: "inherit", color: "inherit", cursor: "pointer", opacity: busy === it.id ? 0.6 : 1 }}
            >
              <span style={{ display: "block", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.title}</span>
              <span style={{ fontSize: 13.5, opacity: 0.7 }}>{it.n} {misc("words", lang)}</span>
            </button>
            <button type="button" onClick={() => void remove(it.id)} aria-label={removeLabel} title={removeLabel}
              style={{ width: 40, height: 40, borderRadius: 10, border: 0, background: "transparent", color: "inherit", cursor: "pointer", fontSize: 18, opacity: 0.6 }}>
              ×
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
