"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useLang } from "@/lib/lang-context";
import { useHref } from "@/lib/href";
import { classroomCopy } from "@/lib/classroom-i18n";
import { CLASSROOM_BLOCKED_ROUTES, CLASSROOM_HUB_PATH, CLASSROOM_LOGIN_PATH, isClassroomDenial, type ClassroomDenial } from "@/lib/classroom-account";
import { CLASSROOM_API_EVENT, clearDevice, installClassroomFetch, readDevice, type ClassroomApiDetail } from "@/lib/classroom-client";

// The device headers go on every /api call from the first one on, before any
// page effect runs (lib/classroom-client.ts).
installClassroomFetch();

const LANGS = new Set(["he", "ar", "ru", "es", "pt", "fr", "de", "cs", "sk", "it", "ja", "hi", "am", "en", "uk", "tr", "pl", "fa", "id", "nl", "el", "zu", "vi", "fil", "af", "sw", "zh-CN", "zh-TW", "ko", "th", "bn", "da", "hu", "xh", "nso", "tn", "st", "ts", "ss", "ve", "nr"]);

/** How often an open classroom screen asks whether its computer is still approved. */
const RECHECK_MS = 3 * 60_000;

/**
 * The school's classroom account in the browser (2026-12-13):
 *   - marks <html data-classroom="1">, which hides every buying surface (.gd-buy);
 *   - keeps it off the family, child, coach, account and sales pages (to the hub);
 *   - checks the computer on load, every few minutes and whenever the tab comes
 *     back, and whenever the server refuses a call. A classroom session without
 *     this computer's credentials, or refused by the server, gets a full-screen
 *     notice and is signed out. The server refuses it anyway on every call
 *     (lib/classroom-device.ts); this is what the teacher sees.
 */
export function ClassroomGuard() {
  const { user, loading, classroom, logout } = useAuth();
  const { lang, dir } = useLang();
  const href = useHref();
  const router = useRouter();
  const pathname = usePathname();
  const [blocked, setBlocked] = useState<ClassroomDenial | null>(null);
  const busy = useRef(false);
  const blockedRef = useRef(false);
  const lastCheck = useRef(0);

  useEffect(() => {
    const el = document.documentElement;
    if (classroom) el.setAttribute("data-classroom", "1");
    else el.removeAttribute("data-classroom");
  }, [classroom]);

  const block = useCallback(async (reason: ClassroomDenial) => {
    if (blockedRef.current) return;
    blockedRef.current = true;
    setBlocked(reason);
    // A computer that lost its approval forgets its credentials; outside the
    // school hours it keeps them and signs in again without a code.
    if (reason === "classroom_device") clearDevice();
    try { await logout(); } catch { /* signed out already */ }
  }, [logout]);

  const check = useCallback(async (soon = false) => {
    // A refused call asks at most every 20 seconds (a 401 of its own must not loop).
    if (!user || busy.current || (soon && Date.now() - lastCheck.current < 20_000)) return;
    busy.current = true;
    lastCheck.current = Date.now();
    try {
      const r = await fetch("/api/classroom/hub", { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
      if (r.status === 403) {
        const j = (await r.json().catch(() => ({}))) as { error?: unknown };
        if (isClassroomDenial(j.error)) void block(j.error);
      }
    } catch { /* offline: the next call decides */ } finally {
      busy.current = false;
    }
  }, [user, block]);

  // On load, every few minutes, and when the tab comes back.
  useEffect(() => {
    if (loading || !user || !classroom) return;
    blockedRef.current = false;
    if (!readDevice()) { void block("classroom_device"); return; }
    void check();
    const t = window.setInterval(() => void check(), RECHECK_MS);
    const onVis = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { window.clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [loading, user, classroom, check, block]);

  // A refused API call: the reason when the server gave it, else ask.
  useEffect(() => {
    if (!user || !classroom) return;
    const on = (e: Event) => {
      const d = (e as CustomEvent<ClassroomApiDetail>).detail;
      if (d?.error) void block(d.error);
      else void check(true);
    };
    window.addEventListener(CLASSROOM_API_EVENT, on);
    return () => window.removeEventListener(CLASSROOM_API_EVENT, on);
  }, [user, classroom, block, check]);

  // The family, child, coach, account and sales pages are not for a classroom.
  useEffect(() => {
    if (loading || !user || !classroom) return;
    const segs = pathname.split("/").filter(Boolean);
    const first = segs[LANGS.has(segs[0] ?? "") ? 1 : 0];
    if (first && CLASSROOM_BLOCKED_ROUTES.has(first)) router.replace(href(CLASSROOM_HUB_PATH));
  }, [loading, user, classroom, pathname, router, href]);

  if (!blocked) return null;
  const c = classroomCopy(lang);
  const hours = blocked === "classroom_hours";
  return (
    <div className="cg-wrap" role="alertdialog" aria-modal="true" aria-labelledby="cg-title" dir={dir}>
      <style>{CSS}</style>
      <div className="cg-card">
        <div className="cg-icon" aria-hidden>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {hours
              ? (<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>)
              : (<><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>)}
          </svg>
        </div>
        <h2 id="cg-title" className="cg-title">{hours ? c.hoursTitle : c.deviceTitle}</h2>
        <p className="cg-body">{hours ? c.hoursBody : c.deviceBody}</p>
        <div className="cg-actions">
          <button type="button" className="cg-btn" onClick={() => { setBlocked(null); router.replace(href(CLASSROOM_LOGIN_PATH)); }}>
            {c.toLogin}
          </button>
          <button type="button" className="cg-ghost" onClick={() => { setBlocked(null); router.replace(href("/")); }}>
            {c.close}
          </button>
        </div>
      </div>
    </div>
  );
}

const CSS = `
.cg-wrap{position:fixed;inset:0;z-index:2147483000;background:rgba(11,18,32,.72);display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(3px)}
.cg-card{max-width:520px;width:100%;background:var(--surface,#fff);color:var(--ink,#111827);border-radius:20px;padding:30px 28px 24px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.3)}
.cg-icon{width:64px;height:64px;margin:0 auto 14px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#E0F6F4;color:#0E7490}
.cg-title{font-size:clamp(20px,2.6vw,26px);font-weight:800;margin:0 0 10px;line-height:1.3;text-wrap:balance}
.cg-body{font-size:16px;line-height:1.6;color:var(--ink-muted,#4B5563);margin:0 0 22px}
.cg-actions{display:flex;flex-direction:column;gap:10px;align-items:center}
.cg-btn{border:none;background:#0EA5A5;color:#fff;font:inherit;font-weight:800;font-size:16px;padding:12px 26px;border-radius:12px;cursor:pointer;min-width:240px}
.cg-ghost{border:none;background:transparent;color:var(--ink-muted,#4B5563);font:inherit;font-size:14.5px;padding:6px 12px;cursor:pointer;text-decoration:underline}
`;
