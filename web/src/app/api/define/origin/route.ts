import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";

/**
 * The repaired origin of a word, for the page that is already open
 * (Gadi 2026-12-03, "ערמומי"): an older entry is served at once without its
 * origin line and the repair is written after the response, so the first
 * person to open the word saw no root. /api/define now tells the page the
 * repair is on its way (originPending = the cache key) and the page asks
 * here until it lands. Read only, origin fields only, dictionary data.
 */
export const maxDuration = 10;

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
