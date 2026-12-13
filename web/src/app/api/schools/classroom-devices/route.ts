import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { cleanClassroomHours, isClassroomUid } from "@/lib/classroom-account";
import { createLoginCode, ensureClassroomAccount, listDevices, removeDevice, schoolClassroomHours } from "@/lib/classroom-device";

/**
 * The school's classroom computers, for the principal (Gadi 2026-12-13).
 *
 * GET  (Bearer, school owner) → { devices: [{ id, name, createdAt, lastSeenAt }], hours }
 * POST (Bearer, school owner)
 *   { action: "code" }               → { code, expiresAt }  a single-use 6 digit
 *                                       code for /class-login, 15 minutes. Makes
 *                                       the classroom account on first use.
 *   { action: "remove", deviceId }   → { ok }  the computer stops on its next call
 *   { action: "hours", hours }       → { ok, hours }  { enabled, days, startMinute, endMinute }
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function owner(req: NextRequest): Promise<{ schoolId: string; name: string } | NextResponse> {
  const h = req.headers.get("Authorization") || "";
  const idToken = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!idToken) return NextResponse.json({ error: "login_required" }, { status: 401 });
  let uid: string;
  try {
    uid = (await getAdminAuth().verifyIdToken(idToken)).uid;
  } catch {
    return NextResponse.json({ error: "invalid_token" }, { status: 401 });
  }
  // The principal's own account only: the school id is its owner's uid, and
  // the classroom account can never manage the computers.
  if (isClassroomUid(uid)) return NextResponse.json({ error: "owner_only" }, { status: 403 });
  const db = getAdminDb();
  const [u, s] = await Promise.all([db.collection("users").doc(uid).get(), db.collection("schools").doc(uid).get()]);
  if (u.get("schoolId") !== uid || !s.exists) return NextResponse.json({ error: "owner_only" }, { status: 403 });
  return { schoolId: uid, name: String(s.get("name") ?? "") };
}

export async function GET(req: NextRequest) {
  const o = await owner(req);
  if (o instanceof NextResponse) return o;
  const [devices, hours] = await Promise.all([listDevices(o.schoolId), schoolClassroomHours(o.schoolId)]);
  return NextResponse.json({ devices, hours }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(req: NextRequest) {
  const o = await owner(req);
  if (o instanceof NextResponse) return o;
  const b = (await req.json().catch(() => ({}))) as { action?: string; deviceId?: string; hours?: unknown };

  if (b.action === "code") {
    await ensureClassroomAccount(o.schoolId, o.name);
    const { code, expiresAt } = await createLoginCode(o.schoolId, o.schoolId);
    return NextResponse.json({ code, expiresAt }, { headers: { "Cache-Control": "private, no-store" } });
  }
  if (b.action === "remove") {
    await removeDevice(o.schoolId, String(b.deviceId ?? ""));
    return NextResponse.json({ ok: true });
  }
  if (b.action === "hours") {
    const hours = cleanClassroomHours(b.hours);
    if (hours.enabled && (!hours.days.length || hours.endMinute <= hours.startMinute)) {
      return NextResponse.json({ error: "bad_hours" }, { status: 400 });
    }
    await getAdminDb().collection("schools").doc(o.schoolId).set({ classroomHours: hours }, { merge: true });
    return NextResponse.json({ ok: true, hours });
  }
  return NextResponse.json({ error: "bad_action" }, { status: 400 });
}
