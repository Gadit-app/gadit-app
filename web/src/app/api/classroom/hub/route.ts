import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { isClassroomDenial, isClassroomUid, schoolIdOfClassroomUid } from "@/lib/classroom-account";
import { cleanCurriculum, cleanLevels } from "@/lib/school-levels";
import { gemaraCatalogOffSchools } from "@/lib/gemara-catalog-gate";

/**
 * GET /api/classroom/hub  (Bearer: the classroom account on an approved
 * computer, or the school's principal)
 * → { schoolId, schoolName, logoUrl, classes: [{ id, name, grade, teacherName }],
 *     curriculum, levels, gemaraCatalogOff, classroom }
 *
 * What the "בכיתה" hub needs (Gadi 2026-12-13): the school's classes and its
 * curriculum. For the classroom account it is also the computer's check: a
 * computer that was removed, or a call outside the school hours, gets
 * 403 { error: "classroom_device" | "classroom_hours" } (the browser then shows
 * its notice and signs out).
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const h = req.headers.get("Authorization") || "";
  const idToken = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!idToken) return NextResponse.json({ error: "login_required" }, { status: 401 });
  let uid: string;
  try {
    uid = (await getAdminAuth().verifyIdToken(idToken)).uid;
  } catch (e) {
    const reason = (e as Error)?.message;
    if (isClassroomDenial(reason)) return NextResponse.json({ error: reason }, { status: 403 });
    return NextResponse.json({ error: "invalid_token" }, { status: 401 });
  }
  const db = getAdminDb();
  const classroom = isClassroomUid(uid);
  let schoolId = "";
  if (classroom) {
    schoolId = schoolIdOfClassroomUid(uid);
  } else if ((await db.collection("users").doc(uid).get()).get("schoolId") === uid) {
    schoolId = uid;
  }
  if (!schoolId) return NextResponse.json({ error: "schools_only" }, { status: 403 });

  const [school, classes] = await Promise.all([
    db.collection("schools").doc(schoolId).get(),
    db.collection("schools").doc(schoolId).collection("classrooms").orderBy("createdAt", "asc").limit(200).get(),
  ]);
  if (!school.exists) return NextResponse.json({ error: "schools_only" }, { status: 403 });
  const d = school.data() ?? {};
  const levels = cleanLevels(d.levels);
  return NextResponse.json(
    {
      schoolId,
      schoolName: String(d.name ?? ""),
      logoUrl: typeof d.logoUrl === "string" ? d.logoUrl : null,
      classes: classes.docs.map((c) => ({
        id: c.id,
        name: String(c.get("name") ?? ""),
        grade: c.get("grade") ? String(c.get("grade")) : null,
        teacherName: c.get("teacherName") ? String(c.get("teacherName")) : null,
      })),
      curriculum: cleanCurriculum(d.curriculum, levels),
      levels,
      gemaraCatalogOff: gemaraCatalogOffSchools().has(schoolId),
      classroom,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
