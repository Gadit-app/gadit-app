import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { sendPushToOwner } from "@/lib/push";
import { israelDay, wordOfDay } from "@/lib/word-of-day";
import { WOD_LANGS, WOD_OPEN, WOD_PUSH_ON, wodPush } from "@/lib/word-of-day-copy";

/**
 * The parent's word of the day (lib/word-of-day.ts): once a day in the
 * afternoon, the family owner gets one notification per child with the
 * child's word, its meaning and a question for dinner. The word is the same
 * one the child sees on the home card.
 *
 * While WOD_OPEN is false: only families with a tester (the owner or any
 * member). No notifications on Friday and Saturday (Israel time). While
 * WOD_PUSH_ON is false every run is a dry run.
 *
 * Auth: Vercel cron `Authorization: Bearer <CRON_SECRET>`; by hand
 * `?secret=<ADMIN_SECRET>&dryRun=1` (dry run lists, sends nothing).
 */
export const maxDuration = 300;

function authorized(req: NextRequest): boolean {
  const auth = req.headers.get("authorization") || "";
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && auth === `Bearer ${cronSecret}`) return true;
  const qs = req.nextUrl.searchParams.get("secret");
  return !!qs && qs === process.env.ADMIN_SECRET;
}

const KID = new Set(["boy", "girl"]);

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const dryRun = !WOD_PUSH_ON || req.nextUrl.searchParams.get("dryRun") === "1";
  const now = new Date();
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jerusalem", weekday: "short" }).format(now);
  if (!dryRun && (weekday === "Fri" || weekday === "Sat")) return NextResponse.json({ ok: true, skipped: "weekend" });
  const day = israelDay(now);
  const db = getAdminDb();

  let familyIds: string[];
  if (WOD_OPEN) {
    const fams = await db.collection("families").where("notifyPrefs.enabled", "==", true).get();
    familyIds = fams.docs.map((d) => d.id);
  } else {
    const testers = await db.collection("users").where("tester", "==", true).get();
    familyIds = [...new Set(testers.docs.map((d) => String(d.get("familyId") ?? "")).filter(Boolean))];
  }

  const out: Array<{ family: string; kid: string; word: string; sent: number }> = [];
  for (const fid of familyIds) {
    const owner = await db.collection("users").doc(fid).get();
    const lang = String(owner.get("uiLang") ?? owner.get("lang") ?? "he");
    if (!WOD_LANGS.has(lang)) continue;
    const members = await db.collection("families").doc(fid).collection("members").get();
    for (const m of members.docs) {
      if (!KID.has(String(m.get("role") ?? ""))) continue;
      const w = await wordOfDay(fid, m.id, lang, day).catch(() => null);
      if (!w) continue;
      const name = String(m.get("name") ?? "").trim() || (lang === "he" ? "הילד" : "your child");
      let sent = 0;
      if (!dryRun) {
        const p = wodPush(lang, name, w.word, w.meaning);
        sent = await sendPushToOwner(fid, { ...p, url: `/${lang}/family`, tag: `wod-${m.id}` });
      }
      out.push({ family: fid.slice(0, 6), kid: m.id.slice(0, 10), word: w.word, sent });
    }
  }
  return NextResponse.json({ ok: true, dryRun, day, families: familyIds.length, kids: out.length, out });
}
