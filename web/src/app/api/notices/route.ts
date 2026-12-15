import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Personal notices of the signed-in account (2026-12-15, "what's new"):
 * users/{uid}/notices/{id} = { title, body, href?, image?, at, read }.
 * Written only by us (an admin script, for example "your idea became a
 * game"); the browser never writes Firestore.
 *   GET  → { notices } of the last 60 days, newest first (at most 10)
 *   POST { ids } → marks them read
 */
async function uidOf(req: NextRequest): Promise<string | null> {
  const h = req.headers.get("Authorization") || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!token) return null;
  try { return (await getAdminAuth().verifyIdToken(token)).uid; } catch { return null; }
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

export async function GET(req: NextRequest) {
  const uid = await uidOf(req);
  if (!uid) return NextResponse.json({ error: "login_required" }, { status: 401 });
  try {
    const since = Date.now() - 60 * 86_400_000;
    const snap = await getAdminDb().collection(`users/${uid}/notices`).orderBy("at", "desc").limit(10).get();
    const notices = snap.docs
      .map((d) => {
        const x = d.data();
        const at = typeof x.at === "number" ? x.at : x.at?.toMillis?.() ?? 0;
        return { id: d.id, title: str(x.title, 140), body: str(x.body, 400), href: str(x.href, 300) || undefined, image: str(x.image, 300) || undefined, at, read: x.read === true };
      })
      .filter((n) => n.at >= since && n.title);
    return NextResponse.json({ notices }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("[notices] get:", e);
    return NextResponse.json({ notices: [] });
  }
}

export async function POST(req: NextRequest) {
  const uid = await uidOf(req);
  if (!uid) return NextResponse.json({ error: "login_required" }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { ids?: unknown } | null;
  const ids = Array.isArray(b?.ids) ? b!.ids.filter((x): x is string => typeof x === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(x)).slice(0, 20) : [];
  if (ids.length === 0) return NextResponse.json({ ok: true });
  try {
    const db = getAdminDb();
    // Only notices that exist: an unknown id never creates a document.
    const snaps = await db.getAll(...ids.map((id) => db.doc(`users/${uid}/notices/${id}`)));
    const batch = db.batch();
    for (const s of snaps) if (s.exists) batch.update(s.ref, { read: true, readAt: Date.now() });
    await batch.commit();
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[notices] read:", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
