"use client";

/**
 * One "what's new" card on a child's home (Gadi 2026-12-15): the newest item
 * the child has not seen yet, with its picture. Opening it or closing it marks
 * it seen, so the card never comes back for it. At most one card at a time.
 * See lib/whats-new.ts.
 */
import Link from "next/link";
import { useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { useLang } from "@/lib/lang-context";
import { useHref } from "@/lib/href";
import { PREVIEW_LOCAL } from "@/lib/preview-games";
import { NEWS_OPEN, newsFor } from "@/lib/whats-new";
import { newsChrome } from "@/lib/whats-new-i18n";
import { newsTime, useNewsSeen } from "@/lib/whats-new-client";

const CSS = `
.gd-newscard { position: relative; box-sizing: border-box; width: 100%; display: grid; grid-template-columns: 112px 1fr; gap: 14px; align-items: center; margin: 22px 0 0; padding: 12px 14px; border-radius: 18px; background: var(--surface, #fff); color: var(--ink, #0B1220); border: 1px solid var(--rule, #E5E7EB); box-shadow: 0 1px 2px rgba(16,44,38,.05), 0 12px 26px -16px rgba(16,44,38,.18); text-align: start; }
.gd-newscard img { width: 112px; height: 76px; object-fit: cover; border-radius: 12px; }
.gd-newscard-k { font-size: 12.5px; font-weight: 800; color: var(--teal-deep, #0F766E); }
.gd-newscard-t { font-size: 16.5px; font-weight: 800; line-height: 1.3; margin-top: 2px; padding-inline-end: 28px; }
.gd-newscard-b { font-size: 14px; line-height: 1.45; opacity: .85; margin-top: 2px; }
.gd-newscard-go { display: inline-block; margin-top: 8px; padding: 7px 16px; border-radius: 999px; background: var(--teal-deep, #0F766E); color: #fff; font-weight: 800; font-size: 14px; text-decoration: none; }
.gd-newscard-x { position: absolute; top: 6px; inset-inline-end: 6px; width: 34px; height: 34px; border-radius: 50%; border: 0; background: transparent; color: inherit; font-size: 16px; cursor: pointer; }
@media (max-width: 420px) { .gd-newscard { grid-template-columns: 84px 1fr; } .gd-newscard img { width: 84px; height: 60px; } }
`;

export function NewsCard() {
  const { user, tester, classroom } = useAuth();
  const { lang, dir } = useLang();
  const href = useHref();
  const c = newsChrome(lang);
  const items = useMemo(() => newsFor(lang, true), [lang]);
  const { ready, since, seen, markSeen } = useNewsSeen();
  if (!user || classroom || !(NEWS_OPEN || tester || PREVIEW_LOCAL) || !ready) return null;
  const n = items.find((x) => x.image && newsTime(x) >= since && !seen.has(x.id));
  if (!n) return null;
  const done = () => markSeen([n.id]);
  return (
    <div className="gd-newscard" dir={dir}>
      <style>{CSS}</style>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={n.image} alt="" />
      <div>
        <div className="gd-newscard-k">{c.title}</div>
        <div className="gd-newscard-t">{n.t.title}</div>
        <div className="gd-newscard-b">{n.t.body}</div>
        <Link className="gd-newscard-go" href={href(n.href)} onClick={done}>{c.open}</Link>
      </div>
      <button type="button" className="gd-newscard-x" onClick={done} aria-label={c.close}>✕</button>
    </div>
  );
}
