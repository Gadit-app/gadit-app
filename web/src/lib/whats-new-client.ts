"use client";

/**
 * What's new, the reader's side (2026-12-15): which items this browser has
 * already seen, and the personal notices of the signed-in account.
 *
 * Seen state lives in localStorage ("gadit.news.v1": since + seen ids). On a
 * first visit `since` is a week back, so a new subscriber sees the latest
 * week as new and not the whole history. The bell, the child's home card and
 * every tab share it through a same-tab event.
 */
import { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import type { NewsItem } from "./whats-new";

const KEY = "gadit.news.v1";
const EVT = "gadit-news-seen";
type Store = { since: number; seen: string[] };

function readStore(): Store {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null") as Store | null;
    if (s && typeof s.since === "number" && Array.isArray(s.seen)) return s;
  } catch { /* fresh */ }
  const fresh: Store = { since: Date.now() - 7 * 86_400_000, seen: [] };
  try { localStorage.setItem(KEY, JSON.stringify(fresh)); } catch { /* private mode */ }
  return fresh;
}

/** The moment an item opened, for comparing with `since`. */
export const newsTime = (n: Pick<NewsItem, "date">) => Date.parse(`${n.date}T06:00:00Z`);

export function useNewsSeen(): { ready: boolean; since: number; seen: Set<string>; markSeen: (ids: string[]) => void } {
  const [store, setStore] = useState<Store | null>(null);
  useEffect(() => {
    setStore(readStore());
    const on = () => setStore(readStore());
    window.addEventListener(EVT, on);
    window.addEventListener("storage", on);
    return () => { window.removeEventListener(EVT, on); window.removeEventListener("storage", on); };
  }, []);
  const markSeen = useCallback((ids: string[]) => {
    const s = readStore();
    const next: Store = { since: s.since, seen: Array.from(new Set([...s.seen, ...ids])).slice(-200) };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ }
    window.dispatchEvent(new Event(EVT));
  }, []);
  return { ready: store !== null, since: store?.since ?? Date.now(), seen: new Set(store?.seen ?? []), markSeen };
}

export type Notice = { id: string; title: string; body: string; href?: string; image?: string; at: number; read: boolean };

// One request per page load, shared by the bells in the top bar (desktop and phone).
let cached: { uid: string; p: Promise<Notice[]> } | null = null;
function loadNotices(user: User): Promise<Notice[]> {
  if (cached && cached.uid === user.uid) return cached.p;
  const p = (async () => {
    try {
      const r = await fetch("/api/notices", { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
      if (!r.ok) return [];
      return ((await r.json()) as { notices?: Notice[] }).notices ?? [];
    } catch { return []; }
  })();
  cached = { uid: user.uid, p };
  return p;
}

/** The account's own notices (users/{uid}/notices), read once per visit. */
export function usePersonalNotices(user: User | null): { items: Notice[]; markRead: (ids: string[]) => void } {
  const [items, setItems] = useState<Notice[]>([]);
  useEffect(() => {
    if (!user) { setItems([]); return; }
    let alive = true;
    void loadNotices(user).then((n) => { if (alive) setItems(n); });
    return () => { alive = false; };
  }, [user]);
  const markRead = useCallback((ids: string[]) => {
    if (!user || ids.length === 0) return;
    setItems((xs) => xs.map((x) => (ids.includes(x.id) ? { ...x, read: true } : x)));
    if (cached && cached.uid === user.uid) cached = { uid: user.uid, p: cached.p.then((xs) => xs.map((x) => (ids.includes(x.id) ? { ...x, read: true } : x))) };
    void (async () => {
      try {
        await fetch("/api/notices", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ ids }) });
      } catch { /* next visit */ }
    })();
  }, [user]);
  return { items, markRead };
}
