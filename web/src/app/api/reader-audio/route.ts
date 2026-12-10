/**
 * POST /api/reader-audio  — body { sentences: string[], textLang?, title? } → { url, seconds }
 *
 * "Make an audio file" in the Reader (Gadi 2026-12-10): the whole pasted text
 * read aloud in its own language, as one MP3 to play while following the text
 * or to download and keep (lib/reader-audio.ts). Made once per text: the file
 * sits in Storage (reader-audio/{key}.mp3), its address in readerAudio/{key}.
 */
import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb, getDefaultBucket } from "@/lib/firebase-admin";
import { limitBump } from "@/lib/rate-limit";
import { logAiUsage } from "@/lib/ai-cost";
import { GEMINI_TTS_MODEL, RT_MODEL } from "@/lib/speech";
import { audioFileName, audioKeyOf, makeReaderAudio, piecesOf } from "@/lib/reader-audio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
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
  let title = "";
  let textLang = "";
  try {
    const b = (await req.json()) as { sentences?: unknown; title?: unknown; textLang?: unknown };
    if (Array.isArray(b.sentences)) sentences = b.sentences.filter((s): s is string => typeof s === "string").map((s) => s.slice(0, 2000));
    if (typeof b.title === "string") title = b.title.slice(0, 120);
    if (typeof b.textLang === "string" && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(b.textLang)) textLang = b.textLang.split("-")[0];
  } catch {
    return NextResponse.json({ error: "bad_body" }, { status: 400 });
  }
  const pieces = piecesOf(sentences);
  if (!pieces.length) return NextResponse.json({ error: "empty" }, { status: 400 });

  const key = audioKeyOf(pieces);
  const db = getAdminDb();
  const ref = db.collection("readerAudio").doc(key);
  try {
    const d = (await ref.get()).data() as { url?: string; seconds?: number } | undefined;
    if (d?.url) return NextResponse.json({ url: d.url, seconds: d.seconds ?? 0, cached: true });
  } catch { /* cache read best-effort */ }

  if ((await limitBump("reader-audio", uid, 86400)) > 20) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  let audio;
  try {
    audio = await makeReaderAudio(pieces, textLang, { gemini: process.env.GEMINI_API_KEY, openai: process.env.OPENAI_API_KEY });
  } catch (err) {
    console.error("[reader-audio] reading failed:", String(err).slice(0, 200));
    return NextResponse.json({ error: "read_failed" }, { status: 502 });
  }
  void logAiUsage({ feature: "reader_audio", model: GEMINI_TTS_MODEL, tokensIn: audio.tokensIn, tokensOut: audio.tokensOut });
  if (audio.otherCostUsd > 0) void logAiUsage({ feature: audio.fallbacks ? "reader_audio_fallback" : "reader_audio_check", model: audio.fallbacks ? RT_MODEL : "gpt-transcribe", costUsd: audio.otherCostUsd });

  try {
    const bucket = getDefaultBucket();
    const path = `reader-audio/${key}.mp3`;
    const name = audioFileName(title, pieces[0].text.split(/\s+/).slice(0, 5).join(" "));
    const f = bucket.file(path);
    await f.save(audio.mp3, {
      contentType: "audio/mpeg",
      metadata: {
        cacheControl: "public, max-age=31536000, immutable",
        // A tap on "download" saves it under the text's name; the player is not affected.
        contentDisposition: `attachment; filename="Gadit.mp3"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase())}`,
        metadata: { kind: "reader-audio", key, seconds: String(audio.seconds), lang: textLang },
      },
    });
    await f.makePublic();
    const url = `https://storage.googleapis.com/${bucket.name}/${path}`;
    try {
      await ref.set({ url, seconds: audio.seconds, bytes: audio.mp3.length, pieces: pieces.length, fallbacks: audio.fallbacks, textLang, at: new Date().toISOString(), uid });
    } catch { /* ignore */ }
    return NextResponse.json({ url, seconds: audio.seconds });
  } catch (err) {
    console.error("[reader-audio] save failed:", String(err).slice(0, 200));
    return NextResponse.json({ error: "save_failed" }, { status: 502 });
  }
}
