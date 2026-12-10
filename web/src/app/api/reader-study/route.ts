/**
 * POST /api/reader-study  — body { sentences: string[], lang } → Study
 *
 * The Reader's whole-text study (Gadi 2026-12-09): what the text is, every line
 * explained inside the whole text with the words that mean something special
 * there, and a second reader that fixes the lines that do not fit. The engine
 * and its rules are in lib/reader-study.ts; its test is
 * scripts/reader-study-eval.ts.
 *
 * `sentences` are the sentences exactly as the Reader shows them (ReaderText),
 * so line i here is sentence i on the screen. Cached per (lang, text) in
 * Firestore readerStudy/, shared by everyone who reads the same text. Auth:
 * any signed-in user, with a daily ceiling per account (a study costs about
 * 20 to 25 cents for a 28-line poem).
 */
import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { limitBump } from "@/lib/rate-limit";
import { logAiUsage, TEXT_MODEL } from "@/lib/ai-cost";
import { buildStudy, STUDY_MAX_CHARS, STUDY_MAX_LINES, type Study } from "@/lib/reader-study";
import { langName, studyKeyOf } from "@/lib/reader-study-server";
import { applyGold, goldFor, goldHints } from "@/lib/reader-gold";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// The lines run in parallel chunks, each explained and then checked; a long
// text with a slow model can take a minute or two.
export const maxDuration = 300;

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
  sentences = sentences.slice(0, STUDY_MAX_LINES + 20);
  if (sentences.filter((s) => /\p{L}/u.test(s)).length < 2) return NextResponse.json({ error: "too_short" }, { status: 400 });
  if (sentences.join("").length > STUDY_MAX_CHARS * 2) sentences = sentences.slice(0, STUDY_MAX_LINES);

  const db = getAdminDb();
  const ref = db.collection("readerStudy").doc(studyKeyOf(lang, sentences));
  try {
    const snap = await ref.get();
    const cached = snap.exists ? (snap.data() as { study?: Study }).study : undefined;
    if (cached?.lines?.length) return NextResponse.json({ ...applyGold(cached, sentences, lang), cached: true });
  } catch { /* cache read best-effort */ }

  // A ceiling per account per day, far above a student's real use.
  if ((await limitBump("reader-study", uid, 86400)) > 40) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  // A new text streams its steps as lines of JSON (Gadi 2026-12-10: the wait
  // felt long): {t:"about"} first, then {t:"lines"} for every checked group of
  // lines as it finishes, then {t:"done"} with the whole study, which is saved.
  // A cached text comes back above as one plain JSON object.
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (o: unknown) => { try { controller.enqueue(enc.encode(JSON.stringify(o) + "\n")); } catch { /* closed by the reader */ } };
      try {
        // A known work (lib/reader-gold.ts): its verified reading is shown as is in
        // Hebrew and followed by the engine in any other interface language.
        const gold = lang === "he" ? goldFor(sentences) : null;
        const goldLine = (l: Study["lines"][number]) => {
          const g = gold?.lines.get(l.i);
          return g ? { i: l.i, plain: g.plain, source: g.source ?? "", words: g.words ?? [] } : l;
        };
        const built = await buildStudy(
          sentences,
          langName(lang),
          (u) => { void logAiUsage({ feature: u.feature, model: TEXT_MODEL, tokensIn: u.tokensIn, tokensOut: u.tokensOut }); },
          { about: (about, lines) => send({ t: "about", about: gold ? gold.work.about : about, lines }), lines: (lines) => send({ t: "lines", lines: lines.map(goldLine) }) },
          goldHints(sentences),
        );
        const study = applyGold(built, sentences, lang);
        if (!study.lines.length) send({ t: "error", error: "empty" });
        else {
          try {
            await ref.set({ study, lang, lines: sentences.length, at: new Date().toISOString(), uid });
          } catch { /* ignore */ }
          send({ t: "done", study });
        }
      } catch {
        send({ t: "error", error: "generate_failed" });
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}
