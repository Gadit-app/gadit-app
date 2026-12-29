"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  GUIDE_LESSONS, GUIDE_READY, GUIDE_SECTIONS, GUIDE_STORE_KEY, guideOrder, guidePoster, guideVideo,
  type GuideLesson, type GuideWho,
} from "@/lib/school-guide";

/**
 * The staff guide as a short course (Gadi 2026-12-28): a player on top with
 * the current video, "next video", and the lessons below in the order the work
 * happens. Watched videos are ticked in this browser (localStorage), so a
 * teacher picks up where they stopped. Used by the principal's dashboard tab
 * (who "principal", with a box to share the link with the teachers) and by the
 * open page /school-guide (who "teacher").
 */

const COPY = {
  title: "מדריך לצוות",
  intro: "סרטונים קצרים שמלמדים איך עובדים עם Gadit בבית הספר, לפי הסדר. כל סרטון כדקה.",
  progress: (n: number, total: number) => (n === 0 ? `${total} סרטונים במדריך` : `צפיתם ב-${n} מתוך ${total} סרטונים`),
  next: "לסרטון הבא",
  allDone: "צפיתם בכל הסרטונים. אפשר לחזור לכל סרטון מהרשימה.",
  soon: "בקרוב",
  watched: "נצפה",
  now: "עכשיו",
  shareTitle: "המדריך פתוח גם למורים",
  shareBody: "שלחו למורים את הקישור. אפשר לפתוח אותו גם ממסך הכיתה, בלי חשבון.",
  copy: "העתקת הקישור",
  copied: "הקישור הועתק",
};

const SHARE_URL = "https://www.gadit.app/he/school-guide";

const mmss = (s: number) => (s > 0 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : "");

function readWatched(): Set<string> {
  try {
    const raw = localStorage.getItem(GUIDE_STORE_KEY);
    const ids = raw ? (JSON.parse(raw) as { watched?: unknown }).watched : null;
    return new Set(Array.isArray(ids) ? ids.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

function saveWatched(s: Set<string>) {
  try {
    localStorage.setItem(GUIDE_STORE_KEY, JSON.stringify({ watched: [...s] }));
  } catch {
    /* private mode: the ticks last for this visit */
  }
}

export function StaffGuide({ who, share = false }: { who: GuideWho; share?: boolean }) {
  const ordered = useMemo(() => {
    const out: Array<{ section: string; lessons: GuideLesson[] }> = [];
    for (const sec of guideOrder(who)) {
      out.push({ section: GUIDE_SECTIONS[sec].title, lessons: GUIDE_LESSONS.filter((l) => l.section === sec) });
    }
    return out;
  }, [who]);
  const flat = useMemo(() => ordered.flatMap((s) => s.lessons), [ordered]);
  const ready = useMemo(() => flat.filter((l) => GUIDE_READY.has(l.id)), [flat]);
  const numOf = useMemo(() => new Map(flat.map((l, i) => [l.id, i + 1])), [flat]);

  const [watched, setWatched] = useState<Set<string>>(() => new Set());
  const [currentId, setCurrentId] = useState<string>(() => ready[0]?.id ?? "");
  const [copied, setCopied] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const player = useRef<HTMLDivElement | null>(null);

  // The ticks from this browser, and the first video not watched yet.
  useEffect(() => {
    const w = readWatched();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the browser
    setWatched(w);
    const first = ready.find((l) => !w.has(l.id)) ?? ready[0];
    if (first) setCurrentId(first.id);
  }, [ready]);

  const current = flat.find((l) => l.id === currentId) ?? null;
  const nextReady = (() => {
    const i = ready.findIndex((l) => l.id === currentId);
    return i >= 0 ? ready[i + 1] ?? null : null;
  })();
  const done = ready.length > 0 && ready.every((l) => watched.has(l.id));

  const markWatched = (id: string) => {
    setWatched((cur) => {
      if (cur.has(id)) return cur;
      const n = new Set(cur);
      n.add(id);
      saveWatched(n);
      return n;
    });
  };

  const open = (id: string, play: boolean) => {
    if (!GUIDE_READY.has(id)) return;
    setCurrentId(id);
    player.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (play) window.setTimeout(() => void videoRef.current?.play().catch(() => {}), 120);
  };

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(SHARE_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      /* the link is on the screen to read */
    }
  }

  return (
    <div className="sg" dir="rtl" lang="he">
      <style>{CSS}</style>
      <div className="sg-head">
        <h2 className="sg-h">{COPY.title}</h2>
        <p className="sg-intro">{COPY.intro}</p>
        <p className="sg-progress">{COPY.progress(ready.filter((l) => watched.has(l.id)).length, ready.length || flat.length)}</p>
      </div>

      {current && GUIDE_READY.has(current.id) && (
        <div className="sg-player" ref={player}>
          <video
            key={current.id}
            ref={videoRef}
            className="sg-video"
            src={guideVideo(current.id)}
            poster={guidePoster(current.id)}
            controls
            playsInline
            preload="metadata"
            onEnded={() => markWatched(current.id)}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (v.duration && v.currentTime / v.duration > 0.9) markWatched(current.id);
            }}
          />
          <div className="sg-now">
            <div>
              <div className="sg-now-title">{current.title}</div>
              <div className="sg-now-sub">{current.sub}</div>
            </div>
            {nextReady ? (
              <button type="button" className="sg-next" onClick={() => open(nextReady.id, true)}>{COPY.next}</button>
            ) : done ? (
              <p className="sg-done">{COPY.allDone}</p>
            ) : null}
          </div>
        </div>
      )}

      {share && (
        <div className="sg-share">
          <div>
            <div className="sg-share-title">{COPY.shareTitle}</div>
            <div className="sg-share-body">{COPY.shareBody}</div>
            <div className="sg-share-url" dir="ltr">{SHARE_URL.replace("https://www.", "")}</div>
          </div>
          <button type="button" className="sg-next" onClick={() => void copyLink()}>{copied ? COPY.copied : COPY.copy}</button>
        </div>
      )}

      {ordered.map((s) => (
        <section key={s.section} className="sg-sec">
          <h3 className="sg-sec-h">{s.section}</h3>
          <ol className="sg-list">
            {s.lessons.map((l) => {
              const isReady = GUIDE_READY.has(l.id);
              const isNow = l.id === currentId && isReady;
              const isWatched = watched.has(l.id);
              return (
                <li key={l.id}>
                  <button
                    type="button"
                    className={"sg-row" + (isNow ? " now" : "") + (isReady ? "" : " soon")}
                    onClick={() => open(l.id, true)}
                    disabled={!isReady}
                    aria-current={isNow ? "true" : undefined}
                  >
                    <span className={"sg-num" + (isWatched ? " done" : "")} aria-hidden>
                      {isWatched ? (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg>
                      ) : numOf.get(l.id)}
                    </span>
                    <span className="sg-row-main">
                      <span className="sg-row-title">{l.title}</span>
                      <span className="sg-row-sub">{l.sub}</span>
                    </span>
                    <span className="sg-row-meta">
                      {!isReady ? COPY.soon : isNow ? COPY.now : isWatched ? COPY.watched : mmss(l.secs)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

const CSS = `
.sg{display:flex;flex-direction:column;gap:18px}
.sg-h{font-size:clamp(24px,3vw,30px);font-weight:800;margin:0 0 6px}
.sg-intro{color:var(--ink-muted,#4B5563);font-size:16px;line-height:1.6;margin:0 0 6px}
.sg-progress{font-size:14.5px;font-weight:700;color:#0E7490;margin:0}
.sg-player{background:var(--surface,#fff);border:1px solid var(--rule,#E5E7EB);border-radius:18px;overflow:hidden;scroll-margin-top:80px}
.sg-video{display:block;width:100%;aspect-ratio:16/9;background:#0B1220}
.sg-now{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;padding:16px 18px}
.sg-now-title{font-size:19px;font-weight:800}
.sg-now-sub{font-size:15px;color:var(--ink-muted,#4B5563);margin-top:2px}
.sg-next{border:none;background:#0EA5A5;color:#fff;font:inherit;font-weight:800;font-size:15.5px;padding:12px 20px;border-radius:12px;cursor:pointer;min-height:46px;white-space:nowrap}
.sg-next:focus-visible,.sg-row:focus-visible{outline:3px solid rgba(14,165,165,.45);outline-offset:2px}
.sg-done{margin:0;font-size:15px;font-weight:700;color:#15803D}
.sg-share{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;background:#F0FDFA;border:1.5px dashed #0EA5A5;border-radius:16px;padding:14px 18px}
.sg-share-title{font-weight:800;font-size:16px;color:#0E7490}
.sg-share-body{font-size:14.5px;color:var(--ink,#111827);margin-top:2px}
.sg-share-url{font-size:15px;font-weight:700;margin-top:4px;text-align:end}
.sg-sec-h{font-size:16px;font-weight:800;margin:6px 0 8px;color:var(--ink-soft,#374151)}
.sg-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.sg-row{width:100%;display:flex;align-items:center;gap:14px;text-align:start;font:inherit;color:var(--ink,#111827);background:var(--surface,#fff);border:1px solid var(--rule,#E5E7EB);border-radius:14px;padding:12px 14px;cursor:pointer;min-height:64px}
.sg-row:hover:not(:disabled){border-color:#0EA5A5}
.sg-row.now{border-color:#0EA5A5;box-shadow:0 0 0 2px rgba(14,165,165,.18)}
.sg-row.soon{cursor:default;opacity:.6}
.sg-num{flex:none;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#E0F6F4;color:#0E7490;font-weight:800;font-size:15px}
.sg-num.done{background:#0EA5A5;color:#fff}
.sg-row-main{flex:1;display:flex;flex-direction:column;gap:2px}
.sg-row-title{font-weight:800;font-size:16px}
.sg-row-sub{font-size:14px;color:var(--ink-muted,#6B7280)}
.sg-row-meta{flex:none;font-size:13.5px;font-weight:700;color:var(--ink-muted,#6B7280)}
.sg-row.now .sg-row-meta{color:#0E7490}
@media (prefers-reduced-motion: reduce){.sg-player{scroll-behavior:auto}}
`;
