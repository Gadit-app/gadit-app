import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth } from "@/lib/firebase-admin";
import { answerWordOfDay, cleanDay, wordOfDay } from "@/lib/word-of-day";
import { WOD_LANGS } from "@/lib/word-of-day-copy";

/**
 * The child's word of the day (lib/word-of-day.ts).
 *
 * GET  ?ui=he|en&day=YYYY-MM-DD   (Bearer, a child profile)
 *   → { word, choices, answered, correct?, answer?, meaning? }  or { word: null }
 *   The right answer and the meaning come only after the child answered.
 * POST { ui, day, choice }        → { correct, answer, meaning }
 *   The first answer counts; the word goes into the child's notebook.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function kid(req: NextRequest): Promise<{ familyId: string; memberId: string } | null> {
  const h = req.headers.get("authorization") || "";
  const token = h.toLowerCase().startsWith("bearer ") ? h.slice(7).trim() : "";
  if (!token) return null;
  try {
    const d = await getAdminAuth().verifyIdToken(token);
    if (typeof d.familyId !== "string" || typeof d.memberId !== "string" || !d.familyId || !d.memberId) return null;
    return { familyId: d.familyId, memberId: d.memberId };
  } catch {
    return null;
  }
}

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(req: NextRequest) {
  const k = await kid(req);
  if (!k) return NextResponse.json({ error: "login_required" }, { status: 401 });
  const ui = req.nextUrl.searchParams.get("ui") || "";
  if (!WOD_LANGS.has(ui)) return NextResponse.json({ word: null }, { headers: NO_STORE });
  const day = cleanDay(req.nextUrl.searchParams.get("day"));
  const w = await wordOfDay(k.familyId, k.memberId, ui, day);
  if (!w) return NextResponse.json({ word: null }, { headers: NO_STORE });
  return NextResponse.json(
    { day: w.day, word: w.word, choices: w.choices, answered: !!w.answered, ...(w.answered ? { correct: !!w.correct, answer: w.answer, meaning: w.meaning } : {}) },
    { headers: NO_STORE },
  );
}

export async function POST(req: NextRequest) {
  const k = await kid(req);
  if (!k) return NextResponse.json({ error: "login_required" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { ui?: string; day?: string; choice?: number };
  const ui = String(b.ui ?? "");
  const choice = Number(b.choice);
  if (!WOD_LANGS.has(ui) || !Number.isInteger(choice) || choice < 0 || choice > 2) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const w = await answerWordOfDay(k.familyId, k.memberId, ui, cleanDay(b.day), choice);
  if (!w) return NextResponse.json({ error: "no_word" }, { status: 404 });
  return NextResponse.json({ correct: !!w.correct, answer: w.answer, meaning: w.meaning }, { headers: NO_STORE });
}
