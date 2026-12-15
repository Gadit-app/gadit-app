"use client";

/**
 * The "what's new" bell (Gadi 2026-12-15): a round button in the top bar,
 * next to help, with a small dot while something is unseen. A press opens a
 * short list: the account's own notices first, then the news of the last
 * weeks in the interface language. Opening it marks everything as seen. No
 * pop-up ever opens by itself. See lib/whats-new.ts.
 */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useLang } from "@/lib/lang-context";
import { useHref } from "@/lib/href";
import { useKidsMode } from "@/lib/use-kids-mode";
import { PREVIEW_LOCAL } from "@/lib/preview-games";
import { NEWS_OPEN, newsFor } from "@/lib/whats-new";
import { newsChrome } from "@/lib/whats-new-i18n";
import { newsTime, useNewsSeen, usePersonalNotices } from "@/lib/whats-new-client";

const CSS = `
.gd-news { position: relative; display: inline-flex; }
.gd-news-btn { position: relative; display: inline-grid; place-items: center; cursor: pointer; }
/* On a narrow phone the share button leaves the top bar (globals.css); the bell takes its place. */
.wordbook .wb-shell-topbar:has(.wb-shell-lang-mobile-trigger.is-compact) .wb-shell-mobile-identity .wb-shell-share.gd-news-btn { display: inline-grid; }
/* A phone holds no more buttons than before (Gadi 2026-12-15): beside the bell the grown-up's rank badge leaves the top bar (it stays on the home page and in the word collection). */
@media (max-width: 430px) { .wordbook .wb-shell-topbar .wb-shell-mobile-identity:has(.gd-news-btn) .wb-rank-badge { display: none !important; } }
.gd-news-dot { position: absolute; top: 4px; inset-inline-end: 4px; width: 9px; height: 9px; border-radius: 50%; background: #E11D48; box-shadow: 0 0 0 2px var(--surface, #fff); }
.gd-news-panel { position: absolute; top: calc(100% + 8px); inset-inline-end: 0; width: min(360px, calc(100vw - 24px)); max-height: 70vh; overflow: auto; z-index: 1000; background: var(--surface, #fff); color: var(--ink, #0B1220); border: 1px solid var(--rule, #E5E7EB); border-radius: 16px; box-shadow: 0 18px 44px rgba(11,18,32,.22); padding: 10px; text-align: start; }
@media (max-width: 600px) { .gd-news-panel { position: fixed; top: 64px; left: 12px; right: 12px; width: auto; } }
.gd-news-head { display: flex; align-items: center; justify-content: space-between; padding: 4px 6px 8px; font-size: 16px; }
.gd-news-x { border: 0; background: transparent; font-size: 18px; cursor: pointer; color: inherit; width: 36px; height: 36px; border-radius: 50%; }
.gd-news-x:hover { background: color-mix(in srgb, var(--ink, #000) 8%, transparent); }
.gd-news-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.gd-news-item { display: grid; grid-template-columns: 64px 1fr; gap: 10px; align-items: start; padding: 8px; border-radius: 12px; background: color-mix(in srgb, var(--ink, #000) 4%, transparent); }
.gd-news-item.is-fresh { background: color-mix(in srgb, #0EA5A5 12%, transparent); }
.gd-news-item.no-img { grid-template-columns: 1fr; }
.gd-news-item img { width: 64px; height: 44px; object-fit: cover; border-radius: 8px; }
.gd-news-t { font-weight: 700; font-size: 14.5px; line-height: 1.35; }
.gd-news-d { font-size: 12px; font-weight: 600; opacity: .65; margin-bottom: 1px; }
.gd-news-b { font-size: 13.5px; line-height: 1.45; opacity: .85; margin-top: 2px; }
.gd-news-go { display: inline-block; margin-top: 6px; font-size: 13.5px; font-weight: 700; color: var(--teal-deep, #0F766E); text-decoration: none; }
.gd-news-go:hover { text-decoration: underline; }
.gd-news-me { display: inline-block; font-size: 11.5px; font-weight: 700; color: #fff; background: #0F766E; border-radius: 999px; padding: 1px 8px; margin-inline-end: 6px; vertical-align: 1px; }
.gd-news-empty { margin: 8px 6px 10px; opacity: .8; font-size: 14px; }
`;

/** When an item came: today, yesterday, 3 days ago, then the date (Gadi 2026-12-15: "the date it happened"),
 *  in the interface's language; a numeric date where the browser has no words for that language. */
function whenLabel(ms: number, lang: string): string {
  const day = (t: number) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const days = Math.round((day(Date.now()) - day(ms)) / 86_400_000);
  try {
    const known = Intl.RelativeTimeFormat.supportedLocalesOf([lang]).length > 0;
    if (!known) return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "numeric", year: "numeric" }).format(new Date(ms));
    if (days >= 0 && days < 7) return new Intl.RelativeTimeFormat(lang, { numeric: "auto" }).format(-days, "day");
    return new Intl.DateTimeFormat(lang, { day: "numeric", month: "long" }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}

export function NewsBell() {
  const { user, familyRole, tester, classroom } = useAuth();
  const { lang, dir } = useLang();
  const href = useHref();
  const [kidsOn] = useKidsMode();
  const kid = familyRole === "kid" || kidsOn;
  const show = !!user && !classroom && (NEWS_OPEN || tester || PREVIEW_LOCAL);
  const c = newsChrome(lang);
  const items = useMemo(() => newsFor(lang, kid), [lang, kid]);
  const { ready, since, seen, markSeen } = useNewsSeen();
  const personal = usePersonalNotices(show ? user : null);
  const [open, setOpen] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const ref = useRef<HTMLDivElement | null>(null);

  const unseenNews = ready ? items.filter((n) => newsTime(n) >= since && !seen.has(n.id)) : [];
  const unreadMine = personal.items.filter((p) => !p.read);
  const count = unseenNews.length + unreadMine.length;

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  if (!show) return null;
  const toggle = () => {
    if (open) { setOpen(false); return; }
    // What was new when the list opened stays marked while it is open.
    setFresh(new Set([...unseenNews.map((n) => n.id), ...unreadMine.map((p) => `me:${p.id}`)]));
    markSeen(items.map((n) => n.id));
    personal.markRead(unreadMine.map((p) => p.id));
    setOpen(true);
  };
  const label = count > 0 ? `${c.title} (${c.unseen.replace("{n}", String(count))})` : c.title;
  return (
    <div className="gd-news" ref={ref}>
      <style>{CSS}</style>
      <button type="button" className="wb-shell-share gd-news-btn" aria-label={label} title={label} aria-expanded={open} onClick={toggle}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {count > 0 && <span className="gd-news-dot" />}
      </button>
      {open && (
        <div className="gd-news-panel" dir={dir} role="dialog" aria-label={c.title}>
          <div className="gd-news-head">
            <b>{c.title}</b>
            <button type="button" className="gd-news-x" onClick={() => setOpen(false)} aria-label={c.close}>✕</button>
          </div>
          {personal.items.length + items.length === 0 ? (
            <p className="gd-news-empty">{c.empty}</p>
          ) : (
            <ul className="gd-news-list">
              {personal.items.map((p) => (
                <li key={`me:${p.id}`} className={`gd-news-item${p.image ? "" : " no-img"}${fresh.has(`me:${p.id}`) ? " is-fresh" : ""}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.image && <img src={p.image} alt="" loading="lazy" />}
                  <div>
                    <div className="gd-news-d">{whenLabel(p.at, lang)}</div>
                    <div className="gd-news-t"><span className="gd-news-me">{c.forYou}</span>{p.title}</div>
                    {p.body && <div className="gd-news-b">{p.body}</div>}
                    {p.href && <Link className="gd-news-go" href={href(p.href)} onClick={() => setOpen(false)}>{c.open}</Link>}
                  </div>
                </li>
              ))}
              {items.map((n) => (
                <li key={n.id} className={`gd-news-item${n.image ? "" : " no-img"}${fresh.has(n.id) ? " is-fresh" : ""}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {n.image && <img src={n.image} alt="" loading="lazy" />}
                  <div>
                    <div className="gd-news-d">{whenLabel(newsTime(n), lang)}</div>
                    <div className="gd-news-t">{n.t.title}</div>
                    <div className="gd-news-b">{n.t.body}</div>
                    <Link className="gd-news-go" href={href(n.href)} onClick={() => setOpen(false)}>{c.open}</Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
