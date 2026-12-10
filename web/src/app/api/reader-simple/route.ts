/**
 * POST /api/reader-simple  — body { sentences: string[], lang, textLang } → { lines: [{ i, simple }] }
 *
 * "Make the text simple" in the Reader (Gadi 2026-12-10): the studied text
 * rewritten line by line in plain words, in the text's own language
 * (textLang, from the Reader's script detection), following the checked
 * study (/api/reader-study). Cached per text in readerSimple/.
 */
import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { limitBump } from "@/lib/rate-limit";
import { logAiUsage, TEXT_MODEL } from "@/lib/ai-cost";
import { simplifyText, type Study } from "@/lib/reader-study";
import { langName, studyKeyOf } from "@/lib/reader-study-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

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
  let textLang = "en";
  try {
    const b = (await req.json()) as { sentences?: unknown; lang?: unknown; textLang?: unknown };
    if (Array.isArray(b.sentences)) sentences = b.sentences.filter((s): s is string => typeof s === "string").map((s) => s.trim().slice(0, 600));
    if (typeof b.lang === "string" && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(b.lang)) lang = b.lang;
    if (typeof b.textLang === "string" && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(b.textLang)) textLang = b.textLang;
  } catch {
    return NextResponse.json({ error: "bad_body" }, { status: 400 });
  }
  const key = studyKeyOf(lang, sentences);
  const db = getAdminDb();
  // _v3 (2026-12-11): who speaks, names, the line's strength, and each special word only in its sense here; older rewrites are made again.
  const ref = db.collection("readerSimple").doc(`${key}_${textLang}_v3`);
  try {
    const snap = await ref.get();
    const lines = snap.exists ? (snap.data() as { lines?: { i: number; simple: string }[] }).lines : undefined;
    if (lines?.length) return NextResponse.json({ lines, cached: true });
  } catch { /* cache read best-effort */ }

  let study: Study | undefined;
  try {
    study = ((await db.collection("readerStudy").doc(key).get()).data() as { study?: Study } | undefined)?.study;
  } catch { /* handled below */ }
  if (!study?.lines?.length) return NextResponse.json({ error: "study_first" }, { status: 409 });

  if ((await limitBump("reader-simple", uid, 86400)) > 40) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  try {
    const lines = await simplifyText(sentences, study, langName(textLang), (u) => {
      void logAiUsage({ feature: u.feature, model: TEXT_MODEL, tokensIn: u.tokensIn, tokensOut: u.tokensOut });
    });
    if (!lines.length) return NextResponse.json({ error: "empty" }, { status: 502 });
    try {
      await ref.set({ lines, lang, textLang, at: new Date().toISOString(), uid });
    } catch { /* ignore */ }
    return NextResponse.json({ lines });
  } catch {
    return NextResponse.json({ error: "generate_failed" }, { status: 502 });
  }
}
