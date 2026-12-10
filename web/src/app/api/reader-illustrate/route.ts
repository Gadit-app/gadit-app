/**
 * POST /api/reader-illustrate  — body { sentences: string[], lang } → { scenes }
 *
 * "Illustrate the text" in the Reader (Gadi 2026-12-09): after the whole-text
 * study (/api/reader-study), the text is split into 4 to 8 scenes, and each
 * scene gets one picture in the Gadit house look and a short caption that says
 * what it shows and what it means. Pictures are drawn side by side and stored
 * once per text: readerArt/{key} holds the scenes, the files sit beside the
 * word pictures in Storage. Low quality pictures, about 0.65 cents each.
 */
import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getAdminAuth, getAdminDb, getDefaultBucket } from "@/lib/firebase-admin";
import { limitBump } from "@/lib/rate-limit";
import { IMAGE_MODEL, logAiUsage, TEXT_MODEL } from "@/lib/ai-cost";
import { planScenes, type Study } from "@/lib/reader-study";
import { langName, studyKeyOf } from "@/lib/reader-study-server";
import { applyGold } from "@/lib/reader-gold";
import { readerSceneImage } from "@/lib/classroom-image";
import { toWebp } from "@/lib/image-webp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Scene = { from: number; to: number; caption: string; url: string };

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
  const artRef = db.collection("readerArt").doc(key);
  try {
    const snap = await artRef.get();
    const scenes = snap.exists ? (snap.data() as { scenes?: Scene[] }).scenes : undefined;
    if (scenes?.length) return NextResponse.json({ scenes, cached: true });
  } catch { /* cache read best-effort */ }

  // The pictures follow the study: the same lines, the same reading.
  let study: Study | undefined;
  try {
    study = ((await db.collection("readerStudy").doc(key).get()).data() as { study?: Study } | undefined)?.study;
    // A verified work keeps its checked reading (lib/reader-gold.ts).
    if (study) study = applyGold(study, sentences, lang);
  } catch { /* handled below */ }
  if (!study?.lines?.length) return NextResponse.json({ error: "study_first" }, { status: 409 });

  if ((await limitBump("reader-illustrate", uid, 86400)) > 12) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  try {
    const plan = await planScenes(sentences, study, langName(lang), (u) => {
      void logAiUsage({ feature: u.feature, model: TEXT_MODEL, tokensIn: u.tokensIn, tokensOut: u.tokensOut });
    });
    if (!plan.length) return NextResponse.json({ error: "empty" }, { status: 502 });
    const bucket = getDefaultBucket();
    const drawn = await Promise.all(
      plan.map(async (s, n): Promise<Scene | null> => {
        try {
          const img = await readerSceneImage(s.brief);
          void logAiUsage({ feature: "reader_art", model: IMAGE_MODEL, images: 1, imageQuality: "low" });
          const path = `word-images/reader-${key}-${n}-${crypto.randomBytes(3).toString("hex")}.webp`;
          const file = bucket.file(path);
          await file.save(await toWebp(Buffer.from(img.b64, "base64")), {
            contentType: "image/webp",
            metadata: { cacheControl: "public, max-age=31536000, immutable", metadata: { kind: "reader-art", key } },
          });
          await file.makePublic();
          return { from: s.from, to: s.to, caption: s.caption, url: `https://storage.googleapis.com/${bucket.name}/${path}` };
        } catch (e) {
          console.error("[reader-illustrate] scene", n, String(e).slice(0, 200));
          return null;
        }
      }),
    );
    const scenes = drawn.filter((x): x is Scene => !!x);
    if (!scenes.length) return NextResponse.json({ error: "draw_failed" }, { status: 502 });
    if (scenes.length === plan.length) {
      try {
        await artRef.set({ scenes, briefs: plan.map((p) => p.brief), lang, at: new Date().toISOString(), uid });
      } catch { /* ignore */ }
    }
    return NextResponse.json({ scenes });
  } catch {
    return NextResponse.json({ error: "generate_failed" }, { status: 502 });
  }
}
