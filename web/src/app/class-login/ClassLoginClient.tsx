"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signInWithCustomToken } from "firebase/auth";
import { auth as firebaseAuth } from "@/lib/firebase-auth";
import { useAuth } from "@/lib/auth-context";
import { useLang } from "@/lib/lang-context";
import { useHref } from "@/lib/href";
import { classroomCopy } from "@/lib/classroom-i18n";
import { CLASSROOM_HUB_PATH } from "@/lib/classroom-account";
import { readDevice, saveDevice, clearDevice, type DeviceCreds } from "@/lib/classroom-client";

type Status = "idle" | "busy" | "error" | "hours";

/**
 * /class-login: a classroom computer signs in to the school's Gadit
 * (2026-12-13). A new computer types the school's code from the principal's
 * dashboard (8 digits, permanent since 2026-12-28; an older 6 digit one-time
 * code still works) and an optional name, "כיתה ד1"; our server approves it and
 * returns a custom token for the school's classroom account plus this
 * computer's id and secret, kept in localStorage. A computer approved before
 * signs in again with one tap, no code.
 */
export function ClassLoginClient() {
  const { user, loading, classroom } = useAuth();
  const { lang, dir } = useLang();
  const href = useHref();
  const router = useRouter();
  const c = classroomCopy(lang);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [err, setErr] = useState("");
  const [known, setKnown] = useState<DeviceCreds | null>(null);
  const [withCode, setWithCode] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the device
    setKnown(readDevice());
  }, []);

  // Already signed in on an approved computer: straight to the hub.
  useEffect(() => {
    if (!loading && user && classroom && readDevice()) router.replace(href(CLASSROOM_HUB_PATH));
  }, [loading, user, classroom, router, href]);

  const errorText = (e: string) =>
    e === "code_not_found" || e === "invalid_code" ? c.errNotFound
      : e === "code_expired" ? c.errExpired
        : e === "too_many_attempts" ? c.errTooMany
          : c.errGeneric;

  async function finish(token: string) {
    await signInWithCustomToken(firebaseAuth, token);
    router.replace(href(CLASSROOM_HUB_PATH));
  }

  async function submitCode(e?: React.FormEvent) {
    e?.preventDefault();
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6 && digits.length !== 8) { setErr(c.errNotFound); setStatus("error"); return; }
    setStatus("busy");
    setErr("");
    try {
      const r = await fetch("/api/classroom/device-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: digits, name: name.trim() }),
      });
      const j = (await r.json().catch(() => ({}))) as { token?: string; deviceId?: string; secret?: string; schoolId?: string; error?: string };
      if (j.deviceId && j.secret && j.schoolId) {
        const creds = { schoolId: j.schoolId, deviceId: j.deviceId, secret: j.secret, name: name.trim() };
        saveDevice(creds);
        setKnown(creds);
      }
      if (r.ok && j.token) { await finish(j.token); return; }
      if (j.error === "classroom_hours") { setStatus("hours"); return; }
      setErr(errorText(j.error ?? ""));
      setStatus("error");
    } catch {
      setErr(c.errGeneric);
      setStatus("error");
    }
  }

  async function signInKnown() {
    const d = readDevice();
    if (!d) { setKnown(null); return; }
    setStatus("busy");
    setErr("");
    try {
      const r = await fetch("/api/classroom/device-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schoolId: d.schoolId, deviceId: d.deviceId, secret: d.secret }),
      });
      const j = (await r.json().catch(() => ({}))) as { token?: string; error?: string };
      if (r.ok && j.token) { await finish(j.token); return; }
      if (j.error === "classroom_hours") { setStatus("hours"); return; }
      if (j.error === "classroom_device") { clearDevice(); setKnown(null); setWithCode(true); setErr(c.deviceBody); setStatus("error"); return; }
      setErr(errorText(j.error ?? ""));
      setStatus("error");
    } catch {
      setErr(c.errGeneric);
      setStatus("error");
    }
  }

  const showKnown = !!known && !withCode;
  return (
    <div className="wordbook cl" dir={dir}>
      <style>{CSS}</style>
      <main className="cl-main">
        <div className="cl-card">
          <div className="cl-icon" aria-hidden>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg>
          </div>
          {status === "hours" ? (
            <>
              <h1 className="cl-h1">{c.hoursTitle}</h1>
              <p className="cl-sub">{c.hoursBody}</p>
            </>
          ) : showKnown ? (
            <>
              <h1 className="cl-h1">{c.knownTitle}</h1>
              <p className="cl-sub">{c.knownSub}</p>
              <button type="button" className="cl-btn" onClick={() => void signInKnown()} disabled={status === "busy"}>
                {status === "busy" ? c.signingIn : c.knownBtn}
              </button>
              {err && <p className="cl-err" role="alert">{err}</p>}
              <button type="button" className="cl-link" onClick={() => { setWithCode(true); setErr(""); setStatus("idle"); }}>{c.useCode}</button>
            </>
          ) : (
            <>
              <h1 className="cl-h1">{c.loginTitle}</h1>
              <p className="cl-sub">{c.loginSub}</p>
              <form onSubmit={(e) => void submitCode(e)} className="cl-form">
                <label className="cl-label">
                  {c.codeLabel}
                  <input
                    className="cl-code"
                    dir="ltr"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={9}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
                    placeholder="0000 0000"
                    autoFocus
                  />
                </label>
                <label className="cl-label">
                  {c.nameLabel}
                  <input className="cl-input" dir="rtl" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder={c.namePh} />
                </label>
                <button type="submit" className="cl-btn" disabled={status === "busy" || ![6, 8].includes(code.replace(/\D/g, "").length)}>
                  {status === "busy" ? c.signingIn : c.submit}
                </button>
                {err && <p className="cl-err" role="alert">{err}</p>}
              </form>
              <p className="cl-foot">{c.principalNote}</p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

const CSS = `
.cl{min-height:100dvh;background:var(--paper,#F7F5F0);color:var(--ink,#111827);display:flex}
.cl-main{flex:1;display:flex;align-items:center;justify-content:center;padding:28px 18px 80px}
.cl-card{width:100%;max-width:460px;background:var(--surface,#fff);border:1px solid var(--rule,#E5E7EB);border-radius:22px;padding:30px 26px 24px;text-align:center;box-shadow:0 10px 30px rgba(11,18,32,.06)}
.cl-icon{width:64px;height:64px;margin:0 auto 14px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#E0F6F4;color:#0E7490}
.cl-h1{font-size:clamp(22px,3vw,28px);font-weight:800;margin:0 0 8px;text-wrap:balance}
.cl-sub{font-size:15.5px;line-height:1.6;color:var(--ink-muted,#4B5563);margin:0 0 20px}
.cl-form{display:flex;flex-direction:column;gap:14px;text-align:start}
.cl-label{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:700;color:var(--ink-soft,#374151)}
.cl-code{font:inherit;font-size:32px;font-weight:800;letter-spacing:.2em;text-align:center;padding:12px;border:1.5px solid var(--rule,#D1D5DB);border-radius:14px;background:var(--surface,#fff);color:var(--ink,#111827);font-variant-numeric:tabular-nums}
.cl-input{font:inherit;font-size:16px;padding:12px 14px;border:1.5px solid var(--rule,#D1D5DB);border-radius:12px;background:var(--surface,#fff);color:var(--ink,#111827)}
.cl-code:focus,.cl-input:focus{outline:none;border-color:#0EA5A5;box-shadow:0 0 0 3px rgba(14,165,165,.15)}
.cl-btn{border:none;background:#0EA5A5;color:#fff;font:inherit;font-weight:800;font-size:17px;padding:14px 22px;border-radius:14px;cursor:pointer;min-height:52px;width:100%}
.cl-btn:disabled{opacity:.55;cursor:default}
.cl-err{color:#B91C1C;font-size:14.5px;margin:4px 0 0;text-align:center}
.cl-link{margin-top:14px;border:none;background:transparent;font:inherit;font-size:14.5px;color:#0E7490;text-decoration:underline;cursor:pointer}
.cl-foot{margin:18px 0 0;font-size:13px;line-height:1.5;color:var(--ink-faint,#6B7280)}
`;
