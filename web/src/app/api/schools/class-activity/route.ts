import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { isClassroomUid } from "@/lib/classroom-account";

/**
 * GET /api/schools/class-activity  (Bearer, school owner)
 * → { classes: [{ id, name, games, reads, words, lastAt }] }
 *
 * What each class practised on the school's classroom computers in the last
 * 30 days (Gadi 2026-12-13): games played, texts read in "כל מילה" and the
 * words practised (projected key words plus the words of the games), with
 * the last activity. The class is the one picked in the "בכיתה" hub;
 * "_school" is use without a class picked. Read from
 * schools/{id}/classActivity (lib/classroom-device.ts logClassActivity).
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const h = req.headers.get("Authorization") || "";
  const idToken = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!idToken) return NextResponse.json({ error: "login_required" }, { status: 401 });
  let uid: string;
  try { uid = (await getAdminAuth().verifyIdToken(idToken)).uid; } catch { return NextResponse.json({ error: "invalid_token" }, { status: 401 }); }
  if (isClassroomUid(uid)) return NextResponse.json({ error: "owner_only" }, { status: 403 });
  const db = getAdminDb();
  if ((await db.collection("users").doc(uid).get()).get("schoolId") !== uid) return NextResponse.json({ error: "owner_only" }, { status: 403 });

  const school = db.collection("schools").doc(uid);
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  const [acts, classes] = await Promise.all([
    school.collection("classActivity").where("day", ">=", since).limit(5000).get(),
    school.collection("classrooms").get(),
  ]);
  const names = new Map(classes.docs.map((c) => [c.id, String(c.get("name") ?? "")]));
  const by = new Map<string, { id: string; name: string; games: number; reads: number; words: number; lastAt: string }>();
  for (const a of acts.docs) {
    const id = String(a.get("classId") ?? "_school");
    const row = by.get(id) ?? { id, name: id === "_school" ? "" : names.get(id) ?? "", games: 0, reads: 0, words: 0, lastAt: "" };
    row.games += Number(a.get("games") ?? 0);
    row.reads += Number(a.get("reads") ?? 0);
    row.words += Number(a.get("words") ?? 0);
    const last = String(a.get("lastAt") ?? "");
    if (last > row.lastAt) row.lastAt = last;
    by.set(id, row);
  }
  // A class that was deleted since keeps no line of its own.
  const rows = [...by.values()].filter((r) => r.id === "_school" || names.has(r.id)).sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  return NextResponse.json({ classes: rows }, { headers: { "Cache-Control": "private, no-store" } });
}
