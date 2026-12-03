import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { INTERNAL_EMAILS } from "@/lib/internal-accounts";
import { fixEtymology, needsOriginRepair } from "@/lib/etymology-guard";

/**
 * The repaired origin of a word, for the page that is already open
 * (Gadi 2026-12-03, "ערמומי"): an older entry is served at once without its
 * origin line and the repair is written after the response, so the first
 * person to open the word saw no root. /api/define now tells the page the
 * repair is on its way (originPending = the cache key) and the page asks
 * here until it lands. Read only, origin fields only, dictionary data.
 */
export const maxDuration = 30;

const KEY = /^auto2_[a-zA-Z-]{2,8}_(kids|base)_.{1,160}$/;

export async function GET(req: NextRequest) {
  const k = req.nextUrl.searchParams.get("k") ?? "";
  if (!KEY.test(k) || k.includes("/")) return NextResponse.json({ ready: false }, { status: 400 });
  try {
    const d = (await getAdminDb().collection("cache").doc(k).get()).data() as
      | { etyChecked?: boolean; etymology?: Record<string, unknown> }
      | undefined;
    if (!d || d.etyChecked !== true || !d.etymology || typeof d.etymology !== "object") {
      return NextResponse.json({ ready: false }, { headers: { "Cache-Control": "no-store" } });
    }
    const s = (v: unknown) => (typeof v === "string" ? v : "");
    const e = d.etymology;
    return NextResponse.json(
      { ready: true, etymology: { sourceLanguage: s(e.sourceLanguage), originalWord: s(e.originalWord), breakdown: s(e.breakdown), originalMeaning: s(e.originalMeaning), historyNote: s(e.historyNote) } },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ ready: false }, { headers: { "Cache-Control": "no-store" } });
  }
}

/**
 * The same repair, run now for one entry, for the one-time sweep of the older
 * entries (Gadi 2026-12-03: about 19,000 Hebrew words had no origin line, and
 * anonymous visitors and crawlers never start a repair). Our own accounts
 * only. It goes around /api/define on purpose: a sweep is not a search, so
 * nothing is counted, logged as activity or saved to a notebook. Only the
 * origin fields are written; an entry already tried is left alone.
 */
const LANG_NAMES: Record<string, string> = { he: "Hebrew", en: "English", ar: "Arabic", ru: "Russian" };

export async function POST(req: NextRequest) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  try {
    const email = String((await getAdminAuth().verifyIdToken(token)).email ?? "").toLowerCase();
    if (!INTERNAL_EMAILS.has(email)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const k = req.nextUrl.searchParams.get("k") ?? "";
  const m = k.match(/^auto2_([a-zA-Z-]{2,8})_(?:kids|base)_(.{1,160})$/);
  if (!m || k.includes("/") || !LANG_NAMES[m[1]]) return NextResponse.json({ error: "bad_key" }, { status: 400 });
  const ref = getAdminDb().collection("cache").doc(k);
  const cached = (await ref.get()).data();
  if (!cached) return NextResponse.json({ done: false, reason: "missing" });
  if (!needsOriginRepair(cached)) return NextResponse.json({ done: false, reason: "not_needed" });
  // The entry's own headword: the key can be a mistyped search ("j,uk" for חתול).
  const head = typeof cached.word === "string" && cached.word.trim() ? cached.word.trim() : m[2];
  let fixed: { etymology?: Record<string, unknown> };
  try {
    fixed = (await fixEtymology(cached, head, LANG_NAMES[m[1]], { force: true, strict: true })) as typeof fixed;
  } catch {
    // Nothing is written, so the word can be tried again.
    return NextResponse.json({ error: "upstream" }, { status: 503 });
  }
  await ref.set({ etymology: fixed.etymology ?? null, etyChecked: true }, { merge: true });
  return NextResponse.json({ done: true, originalMeaning: String(fixed.etymology?.originalMeaning ?? "") });
}
