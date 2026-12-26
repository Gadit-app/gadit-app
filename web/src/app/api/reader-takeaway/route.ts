/**
 * POST /api/reader-takeaway  — body { sentences: string[], lang } → { takeaway: Takeaway }
 *
 * "What to take from this text" at the end of the Reader (Gadi 2026-12-10): the
 * message of the studied text, what to understand from it, where it meets the
 * student's own life, and one question back. Built on the checked study
 * (/api/reader-study), in the interface language. Cached per text in readerTakeaway/.
 */
import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { limitBump } from "@/lib/rate-limit";
import { logAiUsage, TEXT_MODEL } from "@/lib/ai-cost";
import { takeawayOf, cleanTakeaway, type Study, type Takeaway } from "@/lib/reader-study";
import { langName, studyKeyOf } from "@/lib/reader-study-server";
import { applyGold } from "@/lib/reader-gold";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const idToken = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  if (!idToken) return NextResponse.json({ error: "login_required" }, { status: 401 });
  let uid = "";
  try {
    uid = (await getAdminAuth().verifyIdToken(idToken)).uid;
  } catch {
    return NextResponse.json({ error: "login_required" }, { status: 401 });
  }

  let sentences: string[] = [];
  let lang = "en";
  try {
    const b = (await req.json()) as { sentences?: unknown; lang?: unknown };
    if (Array.isArray(b.sentences)) sentences = b.sentences.filter((s): s is string => typeof s === "string").map((s) => s.trim().slice(0, 600));
    if (typeof b.lang === "string" && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(b.lang)) lang = b.lang;
  } catch {
    return NextResponse.json({ error: "bad_body" }, { status: 400 });
  }
  const key = studyKeyOf(lang, sentences);
  const db = getAdminDb();
  // _v4 (2026-12-10): built on the verified reading of a known work as well.
  const ref = db.collection("readerTakeaway").doc(`${key}_v4`);
  try {
    const t = (await ref.get()).data() as { takeaway?: Takeaway; checked?: boolean } | undefined;
    if (t?.takeaway?.message) {
      // Cleaned on the way out (a field name as a life moment, 2026-12-26).
      // A bad answer saved before the check is built once more; one built
      // after it is served as it is, so nothing is bought twice.
      const c = cleanTakeaway(t.takeaway, sentences);
      if (c.ok || t.checked) return NextResponse.json({ takeaway: c.takeaway, cached: true });
    }
  } catch { /* cache read best-effort */ }

  let study: Study | undefined;
  try {
    study = ((await db.collection("readerStudy").doc(key).get()).data() as { study?: Study } | undefined)?.study;
    // A verified work keeps its checked reading (lib/reader-gold.ts).
    if (study) study = applyGold(study, sentences, lang);
  } catch { /* handled below */ }
  if (!study?.lines?.length) return NextResponse.json({ error: "study_first" }, { status: 409 });

  if ((await limitBump("reader-takeaway", uid, 86400)) > 40) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  try {
    const takeaway = await takeawayOf(sentences, study, langName(lang), (u) => {
      void logAiUsage({ feature: u.feature, model: TEXT_MODEL, tokensIn: u.tokensIn, tokensOut: u.tokensOut });
    });
    if (!takeaway.message) return NextResponse.json({ error: "empty" }, { status: 502 });
    try {
      await ref.set({ takeaway, lang, at: new Date().toISOString(), uid, checked: true });
    } catch { /* ignore */ }
    return NextResponse.json({ takeaway });
  } catch {
    return NextResponse.json({ error: "generate_failed" }, { status: 502 });
  }
}
