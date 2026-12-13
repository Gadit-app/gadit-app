/**
 * The school's classroom account (Gadi 2026-12-13: "a clear separation
 * between Gadit for the school and Gadit for the teachers: teachers must not
 * be able to use the school's Gadit at home").
 *
 * One Firebase Auth user per school, made by our server, never with a
 * password: uid `class-<schoolId>`, email `classroom+<schoolId>@gadit.app`
 * (an internal address, so it is left out of every count and every mail).
 * It signs in only with a custom token our server mints for a computer the
 * principal approved (a 6 digit code from the dashboard), and every API call
 * from it must carry that computer's device id and secret (lib/classroom-device.ts
 * checks them inside the shared token check, lib/firebase-admin.ts).
 *
 * This file is shared by the browser and the server: names, headers, storage
 * keys and the school hours test. No secrets live here.
 */

export const CLASSROOM_UID_PREFIX = "class-";

/** True for the classroom account of any school. Firebase never makes a uid
 *  with a dash, so no ordinary account can look like one. */
export function isClassroomUid(uid: string | null | undefined): boolean {
  return typeof uid === "string" && uid.startsWith(CLASSROOM_UID_PREFIX) && uid.length > CLASSROOM_UID_PREFIX.length;
}

export function classroomUidFor(schoolId: string): string {
  return `${CLASSROOM_UID_PREFIX}${schoolId}`;
}

export function schoolIdOfClassroomUid(uid: string): string {
  return isClassroomUid(uid) ? uid.slice(CLASSROOM_UID_PREFIX.length) : "";
}

export function classroomEmailFor(schoolId: string): string {
  return `classroom+${schoolId.toLowerCase()}@gadit.app`;
}

/** Request headers the browser adds to every same-origin /api call on an
 *  approved computer (lib/classroom-client.ts). */
export const HDR_DEVICE = "x-gadit-device";
export const HDR_DEVICE_KEY = "x-gadit-device-key";
/** The class picked in the hub, so what the class practised is logged per class. */
export const HDR_CLASS = "x-gadit-class";

/** What the server answers when a classroom account is refused. */
export type ClassroomDenial = "classroom_device" | "classroom_hours";
export const isClassroomDenial = (v: unknown): v is ClassroomDenial => v === "classroom_device" || v === "classroom_hours";

/** localStorage keys on the classroom computer. */
export const DEVICE_STORE_KEY = "gadit-classroom-device";
export const HUB_STORE_KEY = "gadit-classroom-hub";

export const DEVICE_ID_RE = /^[A-Za-z0-9_-]{12,40}$/;
export const DEVICE_SECRET_RE = /^[A-Za-z0-9_-]{32,80}$/;
export const CLASS_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** School hours for the classroom computers (off unless the principal turns
 *  them on). Days 0 = Sunday .. 5 = Friday; minutes since midnight, Israel time. */
export type ClassroomHours = { enabled: boolean; days: number[]; startMinute: number; endMinute: number };
export const CLASSROOM_HOURS_TZ = "Asia/Jerusalem";
export const DEFAULT_CLASSROOM_HOURS: ClassroomHours = { enabled: false, days: [0, 1, 2, 3, 4, 5], startMinute: 7 * 60 + 30, endMinute: 16 * 60 };

/** A stored value made safe (bad or missing fields fall back to the default). */
export function cleanClassroomHours(raw: unknown): ClassroomHours {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const days = Array.isArray(r.days)
    ? [...new Set(r.days.map((d) => Number(d)).filter((d) => Number.isInteger(d) && d >= 0 && d <= 5))].sort()
    : DEFAULT_CLASSROOM_HOURS.days;
  const minute = (v: unknown, def: number) => {
    const n = Number(v);
    return Number.isInteger(n) && n >= 0 && n <= 24 * 60 ? n : def;
  };
  const startMinute = minute(r.startMinute, DEFAULT_CLASSROOM_HOURS.startMinute);
  const endMinute = minute(r.endMinute, DEFAULT_CLASSROOM_HOURS.endMinute);
  return { enabled: r.enabled === true, days, startMinute, endMinute: Math.max(startMinute, endMinute) };
}

/** Day of week and minute of day in Israel at a moment. */
export function israelDayMinute(at: Date): { day: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: CLASSROOM_HOURS_TZ, weekday: "short", hour: "numeric", minute: "numeric", hour12: false }).formatToParts(at);
  const wd = parts.find((p) => p.type === "weekday")?.value ?? "Sun";
  const hour = parseInt(parts.find((p) => p.type === "hour")?.value ?? "0", 10) % 24;
  const min = parseInt(parts.find((p) => p.type === "minute")?.value ?? "0", 10);
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(wd);
  return { day: day < 0 ? 0 : day, minute: hour * 60 + min };
}

/** True when the computers may be used now (always, when the hours are off). */
export function insideClassroomHours(hours: ClassroomHours, at: Date = new Date()): boolean {
  if (!hours.enabled) return true;
  const { day, minute } = israelDayMinute(at);
  return hours.days.includes(day) && minute >= hours.startMinute && minute < hours.endMinute;
}

/** "07:30" from minutes since midnight, and back. */
export const minuteToHHMM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export function hhmmToMinute(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const h = Number(m[1]), mm = Number(m[2]);
  if (h > 24 || mm > 59 || (h === 24 && mm > 0)) return null;
  return h * 60 + mm;
}

/** Paths (first segment after any language prefix) a classroom account never
 *  opens: family, child profiles, coaching, buying, account and the sales pages.
 *  They go to the classroom hub instead. */
export const CLASSROOM_BLOCKED_ROUTES = new Set([
  "family", "kids", "coach", "join", "invite", "homework",
  "account", "delete-account", "pricing", "checkout", "subscribe", "renew", "refer",
  "partner", "partners", "affiliate", "affiliates", "families", "families-v2", "individuals",
  "features", "tokushoho", "schools", "tester", "classroom",
]);

/** The hub of the classroom account (the computer lands here after signing in). */
export const CLASSROOM_HUB_PATH = "/class";
export const CLASSROOM_LOGIN_PATH = "/class-login";
