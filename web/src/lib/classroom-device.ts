import "server-only";
import crypto from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import {
  CLASS_ID_RE, DEVICE_ID_RE, DEVICE_SECRET_RE, HDR_CLASS, HDR_DEVICE, HDR_DEVICE_KEY,
  classroomEmailFor, classroomUidFor, cleanClassroomHours, insideClassroomHours, isClassroomUid,
  schoolIdOfClassroomUid, type ClassroomDenial, type ClassroomHours,
} from "@/lib/classroom-account";

/**
 * Approved classroom computers (Gadi 2026-12-13). Server side of
 * lib/classroom-account.ts:
 *
 *   classroomLoginCodes/{code}       a 6 digit code from the dashboard, single
 *                                    use, 15 minutes: { schoolId, expiresAt }
 *   schools/{sid}/devices/{deviceId} an approved computer: { name, secretHash,
 *                                    createdAt, lastSeenAt }. Only a SHA-256
 *                                    of its secret is stored.
 *   schools/{sid}.classroomHours     optional school hours (Israel time)
 *   schools/{sid}.classroomCode      the school's code (8 digits, permanent)
 *   classroomSchoolCodes/{code}      { schoolId, createdAt }, to look it up
 *   schools/{sid}/classActivity/{classId}__{day}
 *                                    what a class practised on the classroom
 *                                    account: games, reads, words, lastAt
 *
 * No browser rule opens any of these (firestore.rules has no match for them),
 * so only these server routes read and write them.
 */

const db = () => getAdminDb();

export const LOGIN_CODE_TTL_MS = 15 * 60_000;

const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
const randomToken = (bytes: number) => crypto.randomBytes(bytes).toString("base64url");

// ── The classroom account ───────────────────────────────────────────────

/** Makes (or repairs) the school's classroom account: the Auth user, its
 *  users doc and its schoolMembers record. Safe to call again. */
export async function ensureClassroomAccount(schoolId: string, schoolName?: string): Promise<string> {
  const uid = classroomUidFor(schoolId);
  const email = classroomEmailFor(schoolId);
  const auth = getAdminAuth();
  try {
    await auth.getUser(uid);
  } catch {
    await auth.createUser({ uid, email, emailVerified: true, displayName: schoolName ? `${schoolName}` : "Classroom", disabled: false });
  }
  const now = new Date().toISOString();
  const ref = db().collection("users").doc(uid);
  const snap = await ref.get();
  await ref.set(
    {
      schoolId,
      role: "classroom",
      // The paid tools open on the school's computers. comp + internal keep it
      // out of every subscriber count, MRR and paid-access audit, and
      // notifiedSignup stops the signup mail and partner counters.
      plan: "deep",
      comp: true,
      internal: true,
      noMail: true,
      notifiedSignup: true,
      email,
      ...(snap.exists ? {} : { createdAt: now }),
      updatedAt: now,
    },
    { merge: true },
  );
  // The server-only record that makes it a member of the school
  // (lib/school-identity.ts): word sets, projector log, class dictionary.
  const member = db().collection("schoolMembers").doc(uid);
  if ((await member.get()).get("schoolId") !== schoolId) await member.set({ schoolId, kind: "classroom", createdAt: now });
  return uid;
}

/** The school's owner account is still active (same test as a class code). */
async function schoolActive(schoolId: string): Promise<boolean> {
  const [school, owner] = await Promise.all([
    db().collection("schools").doc(schoolId).get(),
    db().collection("users").doc(schoolId).get(),
  ]);
  const o = (owner.data() ?? {}) as { plan?: string; schoolId?: string; subscriptionStatus?: string };
  return school.exists && o.plan === "deep" && o.schoolId === schoolId && o.subscriptionStatus !== "canceled";
}

// ── Login codes ─────────────────────────────────────────────────────────

/** A fresh single-use 6 digit code for this school (15 minutes). */
export async function createLoginCode(schoolId: string, by: string): Promise<{ code: string; expiresAt: number }> {
  const col = db().collection("classroomLoginCodes");
  for (let i = 0; i < 8; i++) {
    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
    const ref = col.doc(code);
    const expiresAt = Date.now() + LOGIN_CODE_TTL_MS;
    try {
      await db().runTransaction(async (tx) => {
        const cur = await tx.get(ref);
        if (cur.exists && Number(cur.get("expiresAt")) > Date.now()) throw new Error("taken");
        tx.set(ref, { schoolId, expiresAt, createdBy: by, createdAt: new Date().toISOString() });
      });
      return { code, expiresAt };
    } catch (e) {
      if ((e as Error).message !== "taken") throw e;
    }
  }
  throw new Error("no_free_code");
}

/** Uses a code once: the school it belongs to, or why not. */
export async function redeemLoginCode(code: string): Promise<{ schoolId: string } | { error: "code_not_found" | "code_expired" }> {
  const ref = db().collection("classroomLoginCodes").doc(code);
  return db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return { error: "code_not_found" as const };
    tx.delete(ref);
    if (Number(snap.get("expiresAt")) < Date.now()) return { error: "code_expired" as const };
    return { schoolId: String(snap.get("schoolId")) };
  });
}

// ── The school's code ───────────────────────────────────────────────────
// Gadi 2026-12-28: one code for all the school's classroom computers, typed
// once on each computer, which then stays approved. It does not expire and
// is not used up; the principal can replace it (computers already approved
// keep working). 8 digits, so it never looks like a 6 digit one-time code.

export const SCHOOL_CODE_RE = /^\d{8}$/;

/** The school's code, made on first use. replace: a new code, the old one stops. */
export async function schoolCode(schoolId: string, replace = false): Promise<string> {
  const schoolRef = db().collection("schools").doc(schoolId);
  const col = db().collection("classroomSchoolCodes");
  for (let i = 0; i < 8; i++) {
    const fresh = String(crypto.randomInt(10_000_000, 100_000_000));
    try {
      return await db().runTransaction(async (tx) => {
        const [school, taken] = await Promise.all([tx.get(schoolRef), tx.get(col.doc(fresh))]);
        const cur = String(school.get("classroomCode") ?? "");
        if (!replace && SCHOOL_CODE_RE.test(cur)) return cur;
        if (taken.exists) throw new Error("taken");
        tx.set(col.doc(fresh), { schoolId, createdAt: new Date().toISOString() });
        tx.set(schoolRef, { classroomCode: fresh }, { merge: true });
        if (SCHOOL_CODE_RE.test(cur)) tx.delete(col.doc(cur));
        return fresh;
      });
    } catch (e) {
      if ((e as Error).message !== "taken") throw e;
    }
  }
  throw new Error("no_free_code");
}

/** The school whose CURRENT code this is, or null. */
export async function schoolOfCode(code: string): Promise<string | null> {
  if (!SCHOOL_CODE_RE.test(code)) return null;
  const hit = await db().collection("classroomSchoolCodes").doc(code).get();
  const schoolId = hit.exists ? String(hit.get("schoolId") ?? "") : "";
  if (!schoolId) return null;
  const school = await db().collection("schools").doc(schoolId).get();
  return school.exists && school.get("classroomCode") === code ? schoolId : null;
}

// ── Devices ─────────────────────────────────────────────────────────────

export type DeviceRow = { id: string; name: string; createdAt: string; lastSeenAt: string | null };

export async function createDevice(schoolId: string, name: string): Promise<{ deviceId: string; secret: string }> {
  const deviceId = randomToken(15);
  const secret = randomToken(32);
  const now = new Date().toISOString();
  await db().collection("schools").doc(schoolId).collection("devices").doc(deviceId).set({
    name: name.slice(0, 40),
    secretHash: sha256(secret),
    createdAt: now,
    lastSeenAt: now,
  });
  return { deviceId, secret };
}

export async function listDevices(schoolId: string): Promise<DeviceRow[]> {
  const snap = await db().collection("schools").doc(schoolId).collection("devices").orderBy("createdAt", "desc").limit(200).get();
  return snap.docs.map((d) => ({
    id: d.id,
    name: String(d.get("name") ?? ""),
    createdAt: String(d.get("createdAt") ?? ""),
    lastSeenAt: d.get("lastSeenAt") ? String(d.get("lastSeenAt")) : null,
  }));
}

export async function removeDevice(schoolId: string, deviceId: string): Promise<void> {
  if (!DEVICE_ID_RE.test(deviceId)) return;
  await db().collection("schools").doc(schoolId).collection("devices").doc(deviceId).delete();
  deviceCache.delete(`${schoolId}|${deviceId}`);
}

export async function schoolClassroomHours(schoolId: string): Promise<ClassroomHours> {
  return cleanClassroomHours((await db().collection("schools").doc(schoolId).get()).get("classroomHours"));
}

// A computer's answer is remembered for a few seconds, so a lesson costs a
// read now and then rather than on every call. Removing a computer clears it
// here at once; on other server instances it ends within DEVICE_TTL_MS.
const DEVICE_TTL_MS = 10_000;
const TOUCH_EVERY_MS = 5 * 60_000;
type CacheEntry = { at: number; hash: string | null; hours: ClassroomHours; active: boolean; touchedAt: number };
const deviceCache = new Map<string, CacheEntry>();

async function deviceEntry(schoolId: string, deviceId: string): Promise<CacheEntry> {
  const key = `${schoolId}|${deviceId}`;
  const hit = deviceCache.get(key);
  if (hit && Date.now() - hit.at < DEVICE_TTL_MS) return hit;
  const [dev, school, active] = await Promise.all([
    db().collection("schools").doc(schoolId).collection("devices").doc(deviceId).get(),
    db().collection("schools").doc(schoolId).get(),
    schoolActive(schoolId),
  ]);
  const lastSeen = Date.parse(String(dev.get("lastSeenAt") ?? "")) || 0;
  const entry: CacheEntry = {
    at: Date.now(),
    hash: dev.exists ? String(dev.get("secretHash") ?? "") || null : null,
    hours: cleanClassroomHours(school.get("classroomHours")),
    active,
    touchedAt: Math.max(lastSeen, hit?.touchedAt ?? 0),
  };
  if (deviceCache.size > 2000) deviceCache.clear();
  deviceCache.set(key, entry);
  return entry;
}

/** Whether this computer of this school may use the classroom account now. */
export async function checkDevice(schoolId: string, deviceId: string | null | undefined, secret: string | null | undefined): Promise<{ ok: true } | { ok: false; reason: ClassroomDenial }> {
  if (!schoolId || !deviceId || !secret || !DEVICE_ID_RE.test(deviceId) || !DEVICE_SECRET_RE.test(secret)) return { ok: false, reason: "classroom_device" };
  const e = await deviceEntry(schoolId, deviceId);
  if (!e.hash || !e.active) return { ok: false, reason: "classroom_device" };
  const a = Buffer.from(sha256(secret), "hex");
  const b = Buffer.from(e.hash, "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false, reason: "classroom_device" };
  if (!insideClassroomHours(e.hours)) return { ok: false, reason: "classroom_hours" };
  // "Last seen" on the dashboard, written at most every few minutes.
  if (Date.now() - e.touchedAt > TOUCH_EVERY_MS) {
    e.touchedAt = Date.now();
    void db().collection("schools").doc(schoolId).collection("devices").doc(deviceId)
      .set({ lastSeenAt: new Date().toISOString() }, { merge: true }).catch(() => {});
  }
  return { ok: true };
}

/** A custom token for the school's classroom account (after a code or a
 *  device check). Its claims mark it; the server still checks the device on
 *  every call. */
export async function classroomToken(schoolId: string): Promise<string> {
  return getAdminAuth().createCustomToken(classroomUidFor(schoolId), { classroom: true, schoolId });
}

/** Reads the current request's headers (route handlers only). */
async function requestHeaders(): Promise<Headers | null> {
  try {
    const { headers } = await import("next/headers");
    return (await headers()) as unknown as Headers;
  } catch {
    return null;
  }
}

/**
 * The check behind every token check of a classroom account
 * (lib/firebase-admin.ts): the request must come from an approved computer of
 * that school, inside its school hours when they are on. Throws
 * Error("classroom_device" | "classroom_hours") otherwise.
 */
export async function assertClassroomRequest(uid: string): Promise<void> {
  const schoolId = schoolIdOfClassroomUid(uid);
  const h = await requestHeaders();
  if (!schoolId || !h) throw new Error("classroom_device");
  const r = await checkDevice(schoolId, h.get(HDR_DEVICE), h.get(HDR_DEVICE_KEY));
  if (!r.ok) throw new Error(r.reason);
}

// ── What the class practised ────────────────────────────────────────────

const classCache = new Map<string, { at: number; ok: boolean }>();

async function classOfRequest(schoolId: string): Promise<string> {
  const h = await requestHeaders();
  const raw = h?.get(HDR_CLASS) ?? "";
  if (!raw || !CLASS_ID_RE.test(raw)) return "_school";
  const key = `${schoolId}|${raw}`;
  let hit = classCache.get(key);
  if (!hit || Date.now() - hit.at > 5 * 60_000) {
    const snap = await db().collection("schools").doc(schoolId).collection("classrooms").doc(raw).get();
    hit = { at: Date.now(), ok: snap.exists };
    if (classCache.size > 2000) classCache.clear();
    classCache.set(key, hit);
  }
  return hit.ok ? raw : "_school";
}

function ilDay(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}

export type ClassActivityKind = "game" | "read" | "word";

/** Adds to the day's counters of the class picked in the hub. Only for the
 *  classroom account; never throws. */
export async function logClassActivity(uid: string, kind: ClassActivityKind, words = 0): Promise<void> {
  if (!isClassroomUid(uid)) return;
  try {
    const schoolId = schoolIdOfClassroomUid(uid);
    const classId = await classOfRequest(schoolId);
    const now = Date.now();
    const day = ilDay(now);
    const n = Math.max(0, Math.min(500, Math.floor(words) || 0));
    await db().collection("schools").doc(schoolId).collection("classActivity").doc(`${classId}__${day}`).set(
      {
        classId,
        day,
        lastAt: new Date(now).toISOString(),
        ...(kind === "game" ? { games: FieldValue.increment(1) } : {}),
        ...(kind === "read" ? { reads: FieldValue.increment(1) } : {}),
        ...(n ? { words: FieldValue.increment(n) } : {}),
      },
      { merge: true },
    );
  } catch (e) {
    console.error("[class-activity]", e);
  }
}
