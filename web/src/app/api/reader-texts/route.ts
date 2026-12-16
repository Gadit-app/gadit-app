/**
 * The texts a reader opened in "Every Word", kept on the account so a poem or
 * a chapter opens again in one tap, on any device (Gadi 2026-12-16: a student
 * working on a poem should not load it again every time).
 *   GET                 -> { items: [{ id, title, n, at }] }   newest first, up to 30
 *   GET ?id=<id>        -> { text, title }
 *   POST { text }       -> { id }   saves (or refreshes) the text; keeps the newest 50
 *   DELETE ?id=<id>     -> { ok }
 * users/{uid}/readerTexts/{id}, id = hash of the text, written by the server only.
 */
import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { limitBump } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KEEP = 50;

async function uidOf(req: NextRequest): Promise<string | null> {
  const h = req.headers.get("authorization") || "";
  const token = h.toLowerCase().startsWith("bearer ") ? h.slice(7).trim() : "";
  if (!token) return null;
  try { return (await getAdminAuth().verifyIdToken(token)).uid; } catch { return null; }
}
const col = (uid: string) => getAdminDb().collection("users").doc(uid).collection("readerTexts");
const cleanId = (s: string | null) => (s && /^[a-f0-9]{24}$/.test(s) ? s : null);

export async function GET(req: NextRequest) {
  const uid = await uidOf(req);
  if (!uid) return NextResponse.json({ error: "login_required" }, { status: 401 });
  const id = cleanId(req.nextUrl.searchParams.get("id"));
  if (id) {
    const d = (await col(uid).doc(id).get()).data();
    if (!d) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ text: d.text ?? "", title: d.title ?? "" });
  }
  const snap = await col(uid).orderBy("at", "desc").limit(30).get();
  return NextResponse.json({ items: snap.docs.map((d) => ({ id: d.id, title: d.get("title") ?? "", n: d.get("n") ?? 0, at: d.get("at") ?? 0 })) });
}

export async function POST(req: NextRequest) {
  const uid = await uidOf(req);
  if (!uid) return NextResponse.json({ error: "login_required" }, { status: 401 });
  if ((await limitBump("reader-texts", uid, 86400)) > 300) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const b = (await req.json().catch(() => ({}))) as { text?: unknown };
  const text = typeof b.text === "string" ? b.text.trim().slice(0, 20000) : "";
  if (text.length < 3) return NextResponse.json({ error: "too_short" }, { status: 400 });
  const id = crypto.createHash("sha256").update(text).digest("hex").slice(0, 24);
  const first = text.split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? "";
  const title = first.replace(/[֑-ׇ]/g, "").slice(0, 60);
  const n = text.split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;
  await col(uid).doc(id).set({ text, title, n, at: Date.now() }, { merge: true });
  // Only the newest KEEP texts stay.
  const old = await col(uid).orderBy("at", "desc").offset(KEEP).limit(20).get();
  await Promise.all(old.docs.map((d) => d.ref.delete()));
  return NextResponse.json({ id });
}

export async function DELETE(req: NextRequest) {
  const uid = await uidOf(req);
  if (!uid) return NextResponse.json({ error: "login_required" }, { status: 401 });
  const id = cleanId(req.nextUrl.searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "bad_id" }, { status: 400 });
  await col(uid).doc(id).delete();
  return NextResponse.json({ ok: true });
}
