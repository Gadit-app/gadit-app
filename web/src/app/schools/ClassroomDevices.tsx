"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { useAuth } from "@/lib/auth-context";
import { classroomCopy } from "@/lib/classroom-i18n";
import { DEFAULT_CLASSROOM_HOURS, hhmmToMinute, minuteToHHMM, type ClassroomHours } from "@/lib/classroom-account";

/**
 * "מחשבי הכיתות" on the principal's dashboard (2026-12-13): approve a
 * classroom computer with a 6 digit code (single use, 15 minutes), see the
 * approved computers and remove one, and the optional school hours (Israel
 * time) outside which the computers do not open. Data:
 * /api/schools/classroom-devices.
 */

type Device = { id: string; name: string; createdAt: string; lastSeenAt: string | null };

async function devicesApi(user: User | null, method: "GET" | "POST", body?: unknown): Promise<Record<string, unknown>> {
  if (!user) throw new Error("no_user");
  const r = await fetch("/api/schools/classroom-devices", {
    method,
    headers: { Authorization: `Bearer ${await user.getIdToken()}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(String((j as { error?: string }).error ?? r.status));
  return j as Record<string, unknown>;
}

export function ClassroomDevices({ lang, dir }: { lang: string; dir: "rtl" | "ltr" }) {
  const { user } = useAuth();
  const c = classroomCopy(lang);
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [hours, setHours] = useState<ClassroomHours>(DEFAULT_CLASSROOM_HOURS);
  const [code, setCode] = useState<{ code: string; expiresAt: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [savedNote, setSavedNote] = useState(false);
  const [from, setFrom] = useState(minuteToHHMM(DEFAULT_CLASSROOM_HOURS.startMinute));
  const [to, setTo] = useState(minuteToHHMM(DEFAULT_CLASSROOM_HOURS.endMinute));

  const call = useCallback((method: "GET" | "POST", body?: unknown) => devicesApi(user, method, body), [user]);

  // The list and the hours; again (reloadN) while a code waits to be used.
  const [reloadN, setReloadN] = useState(0);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    void (async () => {
      try {
        const j = await devicesApi(user, "GET");
        if (!alive) return;
        setDevices((j.devices as Device[]) ?? []);
        const h = (j.hours as ClassroomHours) ?? DEFAULT_CLASSROOM_HOURS;
        setHours(h);
        setFrom(minuteToHHMM(h.startMinute));
        setTo(minuteToHHMM(h.endMinute));
      } catch {
        if (alive) setDevices([]);
      }
    })();
    return () => { alive = false; };
  }, [user, reloadN]);

  // The code's countdown, and the list again once it was used.
  useEffect(() => {
    if (!code) return;
    const t = window.setInterval(() => setNow(Date.now()), 15_000);
    const r = window.setInterval(() => setReloadN((n) => n + 1), 20_000);
    return () => { window.clearInterval(t); window.clearInterval(r); };
  }, [code]);

  async function newCode() {
    setBusy(true);
    setErr("");
    try {
      const j = await call("POST", { action: "code" });
      setCode({ code: String(j.code), expiresAt: Number(j.expiresAt) });
      setNow(Date.now());
    } catch {
      setErr(c.error);
    } finally {
      setBusy(false);
    }
  }

  async function remove(d: Device) {
    if (!window.confirm(c.removeConfirm(d.name || c.unnamed))) return;
    try {
      await call("POST", { action: "remove", deviceId: d.id });
      setDevices((cur) => (cur ?? []).filter((x) => x.id !== d.id));
    } catch {
      setErr(c.error);
    }
  }

  async function saveHours(next: ClassroomHours) {
    setErr("");
    setSavedNote(false);
    try {
      const j = await call("POST", { action: "hours", hours: next });
      setHours((j.hours as ClassroomHours) ?? next);
      setSavedNote(true);
      window.setTimeout(() => setSavedNote(false), 2500);
    } catch {
      setErr(c.error);
    }
  }

  const fmt = (iso: string | null) => {
    if (!iso) return "";
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleString(lang === "he" ? "he-IL" : "en-GB", { day: "numeric", month: "numeric", year: "2-digit", hour: "2-digit", minute: "2-digit" });
  };
  const minsLeft = code ? Math.ceil((code.expiresAt - now) / 60_000) : 0;
  const startM = hhmmToMinute(from);
  const endM = hhmmToMinute(to);
  const hoursValid = startM !== null && endM !== null && endM > startM && hours.days.length > 0;

  return (
    <section className="cd" dir={dir}>
      <style>{CSS}</style>
      <h2 className="cd-h2">{c.devTitle}</h2>
      <p className="cd-sub">{c.devSub}</p>

      <div className="cd-approve">
        <button type="button" className="cd-btn" onClick={() => void newCode()} disabled={busy}>{c.approveBtn}</button>
        {code && (minsLeft > 0 ? (
          <div className="cd-code-box">
            <div className="cd-code" dir="ltr">{code.code.slice(0, 3)} {code.code.slice(3)}</div>
            <p className="cd-code-how">{c.codeHow}</p>
            <p className="cd-code-left">{c.codeLeft(minsLeft)}</p>
          </div>
        ) : (
          <p className="cd-code-left">{c.codeGone}</p>
        ))}
      </div>

      <h3 className="cd-h3">{c.listTitle}</h3>
      {devices === null ? null : devices.length === 0 ? (
        <p className="cd-empty">{c.noDevices}</p>
      ) : (
        <ul className="cd-list">
          {devices.map((d) => (
            <li key={d.id} className="cd-row">
              <div className="cd-row-main">
                <div className="cd-name">{d.name || c.unnamed}</div>
                <div className="cd-meta">
                  {c.approvedOn} {fmt(d.createdAt)}
                  {d.lastSeenAt ? <> · {c.lastSeen} {fmt(d.lastSeenAt)}</> : null}
                </div>
              </div>
              <button type="button" className="cd-remove" onClick={() => void remove(d)}>{c.remove}</button>
            </li>
          ))}
        </ul>
      )}

      <h3 className="cd-h3">{c.hoursHead}</h3>
      <p className="cd-sub small">{c.hoursExplain}</p>
      <label className="cd-toggle">
        <input type="checkbox" checked={hours.enabled} onChange={(e) => {
          const next = { ...hours, enabled: e.target.checked, startMinute: startM ?? hours.startMinute, endMinute: endM ?? hours.endMinute };
          setHours(next);
          if (!next.enabled || hoursValid) void saveHours(next);
        }} />
        <span>{c.hoursToggle}</span>
      </label>
      {hours.enabled && (
        <div className="cd-hours">
          <div className="cd-days">
            {c.dayNames.map((n, i) => (
              <label key={i} className={"cd-day" + (hours.days.includes(i) ? " on" : "")}>
                <input type="checkbox" checked={hours.days.includes(i)} onChange={(e) => {
                  const days = e.target.checked ? [...hours.days, i].sort() : hours.days.filter((x) => x !== i);
                  setHours({ ...hours, days });
                }} />
                {n}
              </label>
            ))}
          </div>
          <div className="cd-times">
            <label>{c.from} <input type="time" dir="ltr" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
            <label>{c.to} <input type="time" dir="ltr" value={to} onChange={(e) => setTo(e.target.value)} /></label>
            <button type="button" className="cd-save" disabled={!hoursValid} onClick={() => void saveHours({ ...hours, startMinute: startM ?? 0, endMinute: endM ?? 0 })}>{c.save}</button>
            {savedNote && <span className="cd-saved">{c.saved}</span>}
          </div>
        </div>
      )}
      {err && <p className="cd-err" role="alert">{err}</p>}
    </section>
  );
}

const CSS = `
.cd{background:var(--surface,#fff);border:1px solid var(--rule,#E5E7EB);border-radius:18px;padding:20px 20px 18px;margin:0 0 26px}
.cd-h2{font-size:20px;font-weight:800;margin:0 0 6px}
.cd-h3{font-size:16px;font-weight:800;margin:20px 0 8px}
.cd-sub{color:var(--ink-muted,#4B5563);font-size:15px;line-height:1.55;margin:0 0 14px}
.cd-sub.small{font-size:14px;margin-bottom:10px}
.cd-approve{display:flex;flex-wrap:wrap;align-items:flex-start;gap:16px}
.cd-btn{border:none;background:#0EA5A5;color:#fff;font:inherit;font-weight:800;font-size:15.5px;padding:12px 20px;border-radius:12px;cursor:pointer}
.cd-btn:disabled{opacity:.6}
.cd-code-box{background:#F0FDFA;border:1.5px dashed #0EA5A5;border-radius:14px;padding:12px 18px}
.cd-code{font-size:34px;font-weight:800;letter-spacing:.12em;font-variant-numeric:tabular-nums;color:#0E7490;text-align:center}
.cd-code-how{font-size:14px;margin:6px 0 2px;color:var(--ink,#111827)}
.cd-code-left{font-size:13.5px;color:var(--ink-muted,#4B5563);margin:0}
.cd-empty{color:var(--ink-muted,#6B7280);font-size:14.5px;margin:0}
.cd-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.cd-row{display:flex;align-items:center;gap:12px;border:1px solid var(--rule,#E5E7EB);border-radius:12px;padding:10px 14px}
.cd-row-main{flex:1;min-width:0}
.cd-name{font-weight:700;font-size:15.5px}
.cd-meta{font-size:13px;color:var(--ink-muted,#6B7280)}
.cd-remove{border:1px solid #FCA5A5;background:transparent;color:#B91C1C;font:inherit;font-size:14px;font-weight:700;padding:6px 12px;border-radius:10px;cursor:pointer}
.cd-toggle{display:flex;align-items:center;gap:10px;font-size:15px;font-weight:700;cursor:pointer}
.cd-toggle input{width:20px;height:20px;accent-color:#0EA5A5}
.cd-hours{margin-top:12px;display:flex;flex-direction:column;gap:12px}
.cd-days{display:flex;flex-wrap:wrap;gap:6px}
.cd-day{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--rule,#D1D5DB);border-radius:999px;padding:6px 12px;font-size:14px;cursor:pointer}
.cd-day.on{background:#E0F6F4;border-color:#0EA5A5;color:#0E7490;font-weight:700}
.cd-day input{accent-color:#0EA5A5}
.cd-times{display:flex;flex-wrap:wrap;align-items:center;gap:12px;font-size:14.5px}
.cd-times input{font:inherit;padding:6px 8px;border:1px solid var(--rule,#D1D5DB);border-radius:8px;margin-inline-start:6px}
.cd-save{border:none;background:var(--ink,#111827);color:#fff;font:inherit;font-weight:700;font-size:14px;padding:8px 16px;border-radius:10px;cursor:pointer}
.cd-save:disabled{opacity:.5}
.cd-saved{color:#15803D;font-weight:700;font-size:14px}
.cd-err{color:#B91C1C;font-size:14px;margin:12px 0 0}
`;
