import { NextRequest, NextResponse } from "next/server";
import { CONNECT_KEY, CONNECT_META, CONNECT_CONTENT } from "@/lib/email-drip/family-connect";
import { renderFamilyMail } from "@/lib/email-drip/family-drip";
import { familyChildrenSummary } from "@/lib/email-drip/family-summary";
import { isShabbatIL } from "@/lib/shabbat";
import { activationEnabled, activationDue, sendActivation } from "@/lib/activation";
import { weeklyReportEnabled, weeklyReportDue, sendWeeklyReport, buildWeeklyReport, WEEKLY_REPORT_KEY } from "@/lib/email-drip/weekly-report";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import type { UserRecord } from "firebase-admin/auth";
import { getDripForLang, buildUnsubUrl } from "@/lib/email-drip/registry";
import { FAMILY_DRIP } from "@/lib/email-drip/family-drip";
import { INDIV_DRIP } from "@/lib/email-drip/indiv-drip";
import { INDIV_SERIES_LIVE } from "@/lib/email-drip/indiv-content";
import { indivNumbersSummary } from "@/lib/email-drip/indiv-summary";
import { sendDripEmail } from "@/lib/email-drip/send";
import { trialReminderDue, buildTrialReminder } from "@/lib/email-drip/trial-reminder";
import { playUpgradeDue, buildPlayUpgrade } from "@/lib/email-drip/play-upgrade";
import { loginReminderDue, buildLoginReminder } from "@/lib/email-drip/login-reminder";
import { SCHOOL_DRIP, SCHOOL_SERIES_LIVE, SCHOOL_SERIES_FROM, schoolDripLang, buildSchoolMail } from "@/lib/email-drip/school-drip";
import { isInternalEmail } from "@/lib/internal-accounts";
import { isClassroomUid } from "@/lib/classroom-account";
import { seriesGateSkips } from "@/lib/email-drip/series-gates";
import { announcedOnIlDay } from "@/lib/email-drip/announce-send";

/**
 * Daily drip cron. Vercel Cron hits this at 07:00 UTC (10:00 IL DST).
 * It sweeps every signed-up user and sends the right mail in their
 * drip sequence based on (a) which UI language they use, (b) how many
 * days since signup, (c) whether they've unsubscribed, (d) whether
 * that specific mail key has already been sent to them.
 *
 * Idempotent: re-running the cron the same day for the same user is
 * a no-op (the dripSent.<key> flag blocks the second attempt).
 *
 * Day-0 welcome is NOT sent from here — it's fired immediately by
 * /api/notify-signup so new users get a confirmation in their inbox
 * within seconds rather than up to 24 hours after signup. The cron
 * only handles day >= 1.
 *
 * Auth: Vercel Cron requests carry an Authorization: Bearer
 * <CRON_SECRET> header. We refuse anything without it.
 *
 * USAGE:
 *   GET /api/cron/email-drip  (Vercel Cron)
 *   GET /api/cron/email-drip?secret=$ADMIN_SECRET&dryRun=1  (manual dry run)
 */

export const maxDuration = 60;

type SendResult = {
  uid: string;
  email: string;
  mailKey: string;
  status: "sent" | "skipped" | "failed";
  reason?: string;
};

function daysBetween(a: number, b: number): number {
  // Floor to whole days in UTC so a signup at 23:59 UTC and the cron
  // at 07:00 UTC the next morning count as 1 day, not 0.
  const dayMs = 86_400_000;
  return Math.floor((b - a) / dayMs);
}

/** Israel calendar date "YYYY-MM-DD" of a moment. */
function ilDate(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}

/** Series day for the Family drip: Israel calendar days since the start,
 *  NOT counting Saturdays. We never send on Shabbat, so Shabbat is not a
 *  series day either and no email is lost to it (Gadi 2026-10-04). The
 *  start date itself is day 0; a start in the future is negative. */
function familySeriesDay(startMs: number, nowMs: number): number {
  const [a, b] = [ilDate(startMs), ilDate(nowMs)];
  if (b < a) return -1;
  const toUtc = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
  let n = 0;
  for (let t = toUtc(a) + 86_400_000; t <= toUtc(b); t += 86_400_000) if (new Date(t).getUTCDay() !== 6) n++;
  return n;
}

function authorise(req: NextRequest): { ok: true } | { ok: false; status: number; reason: string } {
  const auth = req.headers.get("authorization") || "";
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && auth === `Bearer ${cronSecret}`) return { ok: true };

  // Fallback: admin-secret query param for manual dry-runs.
  const secret = req.nextUrl.searchParams.get("secret") || "";
  const adminSecret = process.env.ADMIN_SECRET;
  if (adminSecret && secret === adminSecret) return { ok: true };

  return { ok: false, status: 401, reason: "unauthorized" };
}

export async function GET(req: NextRequest) {
  const authz = authorise(req);
  if (!authz.ok) return NextResponse.json({ error: authz.reason }, { status: authz.status });

  const dryRun = req.nextUrl.searchParams.get("dryRun") === "1";
  // No emails on Shabbat. Saturday's due mail goes out on Sunday's run
  // (one day late is well inside STALE_DAYS).
  if (!dryRun && isShabbatIL()) return NextResponse.json({ ok: true, skipped: "shabbat" });
  const auth = getAdminAuth();
  const db = getAdminDb();
  const now = Date.now();

  // ---------- 1) List every signed-up user (paginated) ----------
  const authUsers: UserRecord[] = [];
  let pageToken: string | undefined;
  do {
    const page = await auth.listUsers(1000, pageToken);
    authUsers.push(...page.users);
    pageToken = page.pageToken;
    if (authUsers.length >= 5000) break;
  } while (pageToken);

  // ---------- 2) Bulk-load user docs ----------
  const userDocs = new Map<string, FirebaseFirestore.DocumentData>();
  const CHUNK = 400;
  for (let i = 0; i < authUsers.length; i += CHUNK) {
    const refs = authUsers.slice(i, i + CHUNK).map((u) => db.collection("users").doc(u.uid));
    const snaps = await db.getAll(...refs);
    for (const snap of snaps) {
      if (snap.exists) userDocs.set(snap.id, snap.data() ?? {});
    }
  }

  // ---------- 3) Per-user: decide which (if any) drip mail to send ----------
  const results: SendResult[] = [];
  // Activation nudges (first word, add a child): off until Gadi approves the text.
  const activationOn = await activationEnabled(db);
  // Weekly parent report (Sundays, Israel date): off until Gadi approves it.
  const weeklyOn = await weeklyReportEnabled(db);

  // Per-run real-send cap: one cron run never sends more than this many live
  // emails, so a backlog or a bug can't fan out to the whole list at once.
  // Anything not reached this run is picked up on the next daily run.
  const SEND_CAP = 80;
  let realSends = 0;

  // A mail whose scheduled day is more than this many days behind is "stale":
  // a user who signs up (or activates) long after a mail was due should not
  // get old onboarding mail. We skip-mark stale mail so a late arrival starts
  // near "today" instead of receiving a backlog one message per day.
  const STALE_DAYS = 3;

  for (const u of authUsers) {
    if (realSends >= SEND_CAP) break;
    const email = u.email;
    if (!email) continue;
    const d = userDocs.get(u.uid) ?? {};
    // A school's classroom account (2026-12-13) gets no mail of any kind.
    if (isClassroomUid(u.uid) || d.role === "classroom") continue;
    // One email per person per day: set when the billing reminder below went out.
    let mailedToday = false;

    // Billing reminder two days before a free trial is charged (Gadi
    // 2026-10-06). Transactional, so it is checked before the marketing
    // unsubscribe below; never to a junk/bounced address.
    if (d.emailSuppressed !== true && trialReminderDue(d, now)) {
      const rl: string =
        typeof d.uiLang === "string" && d.uiLang ? (d.uiLang as string) : d.dripLang === "he" || d.country === "IL" ? "he" : "en";
      const nm =
        (typeof u.displayName === "string" && u.displayName.trim()) ||
        (typeof d.displayName === "string" && (d.displayName as string).trim()) ||
        "";
      const built = await buildTrialReminder(d, rl, nm.split(/\s+/)[0] || null);
      if (built) {
        if (dryRun) {
          results.push({ uid: u.uid, email, mailKey: "trial-reminder", status: "skipped", reason: "dryRun" });
        } else {
          const r = await sendDripEmail({ to: email, subject: built.subject, html: built.html, scheduled: true });
          if (r.ok) {
            realSends++;
            mailedToday = true;
            await db.collection("users").doc(u.uid).set({ trialReminderFor: d.trialEnd, trialReminderAt: FieldValue.serverTimestamp() }, { merge: true });
            results.push({ uid: u.uid, email, mailKey: "trial-reminder", status: "sent" });
          } else {
            results.push({ uid: u.uid, email, mailKey: "trial-reminder", status: "failed", reason: r.reason });
          }
        }
      }
    }

    // Respect unsubscribe.
    if (d.dripUnsubscribed === true) continue;

    // Skip addresses we've flagged as junk (disposable domain, hard bounce).
    // Mailing them bounces and hurts sender reputation for real users.
    if (d.emailSuppressed === true) continue;

    // A "what's new" announcement (cron/announcements) already reached this
    // person today (Israel date): one email per person per day, the rest of
    // the drip waits for tomorrow (2026-10-26).
    if (announcedOnIlDay(d, now)) {
      results.push({ uid: u.uid, email, mailKey: "-", status: "skipped", reason: "announcement_today" });
      continue;
    }

    // Language gate. We only ship Hebrew drip today. English coming next.
    // Fall back to the user's UI language preference if stored on doc;
    // otherwise use the explicitly-tracked `dripLang` field.
    const lang: "he" | "en" =
      d.dripLang === "he" || d.dripLang === "en"
        ? d.dripLang
        : d.uiLang === "he" || d.country === "IL"
          ? "he"
          : "en";

    const he = lang === "he"; // binary, used only by the family drip below

    // ── Weekly parent report (Gadi 2026-10-21) ──────────────────────
    // Sunday runs only (Israel date), once per Family per ISO week, to the
    // paying owner (familyId === uid) whose family has a child. Takes this
    // user's slot for the day; a family with no child goes on to the rest.
    if (weeklyOn && !mailedToday && weeklyReportDue(u.uid, email, d, now)) {
      const nm = (typeof u.displayName === "string" && u.displayName.trim()) || (typeof d.displayName === "string" && (d.displayName as string).trim()) || "";
      const firstName = nm.split(/\s+/)[0] || null;
      if (dryRun) {
        const built = await buildWeeklyReport({ ownerUid: u.uid, d, firstName });
        if (built) {
          results.push({ uid: u.uid, email, mailKey: WEEKLY_REPORT_KEY, status: "skipped", reason: "dryRun" });
          continue;
        }
      } else {
        const r = await sendWeeklyReport(db, { uid: u.uid, email, d, firstName, now });
        if (r.ok) {
          realSends++;
          results.push({ uid: u.uid, email, mailKey: WEEKLY_REPORT_KEY, status: "sent" });
          continue;
        }
        if (!r.skipped) {
          results.push({ uid: u.uid, email, mailKey: WEEKLY_REPORT_KEY, status: "failed", reason: r.reason });
          continue;
        }
      }
    }

    // A free user from the Play app gets ONE upgrade email (nothing can be
    // bought in the app). Takes this user's slot for the day.
    if (playUpgradeDue(d, now)) {
      const pl: string = typeof d.uiLang === "string" && d.uiLang ? (d.uiLang as string) : lang;
      const nm = (typeof u.displayName === "string" && u.displayName.trim()) || "";
      const built = buildPlayUpgrade(pl, nm.split(/\s+/)[0] || null, buildUnsubUrl(u.uid));
      if (dryRun) {
        results.push({ uid: u.uid, email, mailKey: "play-upgrade", status: "skipped", reason: "dryRun" });
      } else {
        const r = await sendDripEmail({ to: email, subject: built.subject, html: built.html, scheduled: true });
        if (r.ok) {
          realSends++;
          await db.collection("users").doc(u.uid).set({ playUpgradeSentAt: FieldValue.serverTimestamp() }, { merge: true });
          results.push({ uid: u.uid, email, mailKey: "play-upgrade", status: "sent" });
        } else {
          results.push({ uid: u.uid, email, mailKey: "play-upgrade", status: "failed", reason: r.reason });
        }
      }
      continue;
    }

    // ── Activation (Gadi 2026-10-21) ─────────────────────────────
    // A new subscriber who has not looked up a word on trial day 1 / day 3,
    // or a Family 48 hours in with no child, gets one nudge with one button.
    // Takes this user's slot for the day.
    if (activationOn) {
      const due = await activationDue(db, u.uid, d, now);
      if (due) {
        if (dryRun) {
          results.push({ uid: u.uid, email, mailKey: due.key, status: "skipped", reason: "dryRun" });
        } else {
          const nm = (typeof u.displayName === "string" && u.displayName.trim()) || (typeof d.displayName === "string" && (d.displayName as string).trim()) || "";
          const r = await sendActivation(db, { uid: u.uid, email, d, key: due.key, target: due.target, firstName: nm.split(/\s+/)[0] || null, scheduled: true });
          if (r.ok) realSends++;
          results.push({ uid: u.uid, email, mailKey: due.key, status: r.ok ? "sent" : "failed", ...(r.ok ? {} : { reason: r.reason }) });
        }
        continue;
      }
    }

    // ── School pilot onboarding (Gadi 2026-10-10) ───────────────
    // The school account (schoolId === uid) gets the 7-email pilot series
    // from the day the cron first meets it (schoolSeriesStart). Only schools
    // opened from SCHOOL_SERIES_FROM on, never demos. Saturdays are not
    // series days. A school in the series gets nothing else from the drip;
    // an older school account (e.g. Gadi's own, also a family) goes on as
    // before.
    schoolSeries: if (d.schoolId === u.uid && SCHOOL_SERIES_LIVE) {
      let startIso = d.schoolSeriesStart as string | undefined;
      // The school doc gives the curriculum (email language) and, the first
      // time, whether this school is new enough for the series.
      const sd = (await db.collection("schools").doc(u.uid).get()).data() ?? {};
      const curriculum = sd.curriculum as string | undefined;
      if (!startIso) {
        const created = typeof sd.createdAt === "string" ? sd.createdAt : (sd.createdAt?.toDate?.()?.toISOString?.() ?? u.metadata.creationTime ?? "");
        const openedMs = Date.parse(created);
        const opened = Number.isFinite(openedMs) ? new Date(openedMs).toISOString().slice(0, 10) : "";
        if (sd.isDemo === true || isInternalEmail(email) || !opened || opened < SCHOOL_SERIES_FROM) break schoolSeries;
        startIso = new Date(now).toISOString();
        if (!dryRun) await db.collection("users").doc(u.uid).set({ schoolSeriesStart: startIso }, { merge: true });
      }
      const dayN = familySeriesDay(Date.parse(startIso), now);
      const sent = (d.schoolDripSent as Record<string, unknown> | undefined) ?? {};
      const stale = SCHOOL_DRIP.filter((m) => !sent[m.key] && m.dayOffset <= dayN && dayN - m.dayOffset > STALE_DAYS);
      if (stale.length && !dryRun) {
        const patch: Record<string, unknown> = {};
        for (const m of stale) patch[m.key] = { skippedAt: FieldValue.serverTimestamp() };
        await db.collection("users").doc(u.uid).set({ schoolDripSent: patch }, { merge: true });
        for (const m of stale) sent[m.key] = true;
      }
      let cand: (typeof SCHOOL_DRIP)[number] | null = null;
      for (const m of SCHOOL_DRIP) {
        if (m.dayOffset > dayN || sent[m.key] || dayN - m.dayOffset > STALE_DAYS) continue;
        if (!cand || m.dayOffset > cand.dayOffset) cand = m;
      }
      if (cand) {
        const built = buildSchoolMail(cand, schoolDripLang(curriculum), buildUnsubUrl(u.uid));
        if (dryRun) {
          results.push({ uid: u.uid, email, mailKey: cand.key, status: "skipped", reason: "dryRun" });
        } else {
          const r = await sendDripEmail({ to: email, subject: built.subject, html: built.html, scheduled: true });
          if (r.ok) {
            realSends++;
            await db.collection("users").doc(u.uid).set({ schoolDripSent: { [cand.key]: { sentAt: FieldValue.serverTimestamp() } } }, { merge: true });
            results.push({ uid: u.uid, email, mailKey: cand.key, status: "sent" });
          } else {
            results.push({ uid: u.uid, email, mailKey: cand.key, status: "failed", reason: r.reason });
          }
        }
      }
      continue;
    }

    // Signed up and never came back: ONE email whose button signs them in
    // for a week, no password (Gadi 2026-10-10). Takes this user's slot for
    // the day, so nobody gets two emails in one day.
    if (loginReminderDue(u.metadata, d, now)) {
      const ll: string = typeof d.uiLang === "string" && d.uiLang ? (d.uiLang as string) : lang;
      const built = buildLoginReminder(u.uid, ll, buildUnsubUrl(u.uid));
      if (dryRun) {
        results.push({ uid: u.uid, email, mailKey: "login-reminder", status: "skipped", reason: "dryRun" });
      } else {
        const r = await sendDripEmail({ to: email, subject: built.subject, html: built.html, scheduled: true });
        if (r.ok) {
          realSends++;
          await db.collection("users").doc(u.uid).set({ loginReminderSentAt: FieldValue.serverTimestamp() }, { merge: true });
          results.push({ uid: u.uid, email, mailKey: "login-reminder", status: "sent" });
        } else {
          results.push({ uid: u.uid, email, mailKey: "login-reminder", status: "failed", reason: r.reason });
        }
      }
      continue;
    }

    // The general signup drip ships in the user's real UI language (33-lang
    // path), falling back to English inside getDripForLang for languages whose
    // content isn't authored yet.
    const generalLang: string =
      typeof d.uiLang === "string" && d.uiLang
        ? (d.uiLang as string)
        : d.dripLang === "he" || d.dripLang === "en"
          ? (d.dripLang as string)
          : d.country === "IL"
            ? "he"
            : "en";

    // ── Family onboarding drip (keyed on Family activation) ──────
    // A Family owner gets the 3-step setup series (connect kids, turn on
    // alerts, how it works) instead of the general signup drip, which
    // ends in an upgrade CTA irrelevant to a paying parent. familyActivatedAt
    // is stamped once by the webhook when the Family plan activates.
    // familySeriesStart (set by the admin restart, Gadi 2026-10-04) starts
    // the series over for families that joined before it existed; otherwise
    // the series runs from the Family activation.
    const famActivatedIso = d.familyActivatedAt as string | undefined;
    const famStartIso = (d.familySeriesStart as string | undefined) || famActivatedIso;
    // A family whose plan ended (canceled, payment failed) stops getting the
    // onboarding series (Gadi 2026-10-19: a canceled mother still got day 12).
    const famPaying = d.subscriptionStatus === "active" || d.subscriptionStatus === "trialing" || d.subscriptionStatus === "past_due";
    if (famStartIso && !famPaying) continue; // ended Family: no series, and not the general signup drip either
    if (famStartIso) {
      const famActivated = Date.parse(famStartIso);
      if (Number.isFinite(famActivated)) {
        const famDayN = familySeriesDay(famActivated, now);
        const famSent = (d.familyDripSent as Record<string, unknown> | undefined) ?? {};

        // Skip-mark any stale unsent mail (due more than STALE_DAYS ago) so a
        // late-activating family doesn't get a backlog; then pick the newest
        // remaining due mail. Marking is a no-op write when there's nothing stale.
        const famStale = FAMILY_DRIP.filter(
          (m) => !famSent[m.key] && m.dayOffset <= famDayN && famDayN - m.dayOffset > STALE_DAYS,
        );
        if (famStale.length && !dryRun) {
          const patch: Record<string, unknown> = {};
          for (const m of famStale) patch[m.key] = { skippedAt: FieldValue.serverTimestamp() };
          await db.collection("users").doc(u.uid).set({ familyDripSent: patch }, { merge: true });
          for (const m of famStale) famSent[m.key] = true;
        }

        // The family's own UI language when this email is translated into
        // it, else English (Hebrew families keep Hebrew).
        const famLang = he ? "he" : generalLang;

        // Emails only some families get (fam2-subjects: he / en / de only,
        // not after the announcement, never out of order): skip-mark them so
        // the series goes on without them (lib/email-drip/series-gates.ts).
        const famGated = seriesGateSkips(FAMILY_DRIP, famSent, famDayN, famLang, d);
        if (famGated.length) {
          if (!dryRun) {
            const patch: Record<string, unknown> = {};
            for (const g of famGated) patch[g.key] = { skippedAt: FieldValue.serverTimestamp(), reason: g.reason };
            await db.collection("users").doc(u.uid).set({ familyDripSent: patch }, { merge: true });
          }
          for (const g of famGated) famSent[g.key] = true;
        }

        // Rescue (Gadi 2026-10-12): no child connected by day 2 of the series
        // gets one short "connect your child" email, once, instead of that
        // day's series email. A family with a child connected never gets it.
        if (famDayN >= 2 && !famSent[CONNECT_KEY]) {
          const kids = (await db.collection("users").where("familyId", "==", u.uid).count().get()).data().count - 1;
          if (kids <= 0) {
            const nm = (typeof u.displayName === "string" && u.displayName.trim()) || (typeof d.displayName === "string" && (d.displayName as string).trim()) || "";
            const cl = he ? "he" : CONNECT_CONTENT[generalLang] ? generalLang : "en";
            const built = renderFamilyMail(CONNECT_META, cl, CONNECT_CONTENT[cl], { unsubscribeUrl: buildUnsubUrl(u.uid), firstName: nm.split(/\s+/)[0] || null });
            if (dryRun) {
              results.push({ uid: u.uid, email, mailKey: CONNECT_KEY, status: "skipped", reason: "dryRun" });
            } else {
              const sent = await sendDripEmail({ to: email, subject: built.subject, html: built.html, scheduled: true });
              if (sent.ok) {
                realSends++;
                await db.collection("users").doc(u.uid).set({ familyDripSent: { [CONNECT_KEY]: { sentAt: FieldValue.serverTimestamp(), messageId: sent.id ?? null } } }, { merge: true });
                results.push({ uid: u.uid, email, mailKey: CONNECT_KEY, status: "sent" });
              } else {
                results.push({ uid: u.uid, email, mailKey: CONNECT_KEY, status: "failed", reason: sent.reason });
              }
            }
            continue;
          }
          if (!dryRun) await db.collection("users").doc(u.uid).set({ familyDripSent: { [CONNECT_KEY]: { skippedAt: FieldValue.serverTimestamp() } } }, { merge: true });
        }

        let famCand: (typeof FAMILY_DRIP)[number] | null = null;
        for (const m of FAMILY_DRIP) {
          if (m.dayOffset > famDayN) continue;
          if (famSent[m.key]) continue;
          if (famDayN - m.dayOffset > STALE_DAYS) continue;
          if (!famCand || m.dayOffset > famCand.dayOffset) famCand = m;
        }
        if (famCand) {
          // First name for "היי {שם}," (auth displayName, else the user doc's).
          const famName =
            (typeof u.displayName === "string" && u.displayName.trim()) ||
            (typeof d.displayName === "string" && (d.displayName as string).trim()) ||
            (typeof d.name === "string" && (d.name as string).trim()) ||
            "";
          const firstName = famName.split(/\s+/)[0] || null;
          // The "first two weeks" email carries each child's own numbers.
          const childrenSummary = famCand.key === "fam2-progress"
            ? await familyChildrenSummary((d.familyId as string | undefined) || u.uid, famLang)
            : undefined;
          const built = await famCand.build({ he, lang: famLang, unsubscribeUrl: buildUnsubUrl(u.uid), firstName, childrenSummary });
          if (dryRun) {
            results.push({ uid: u.uid, email, mailKey: famCand.key, status: "skipped", reason: "dryRun" });
          } else {
            const sent = await sendDripEmail({ to: email, subject: built.subject, html: built.html, scheduled: true });
            if (sent.ok) {
              realSends++;
              await db.collection("users").doc(u.uid).set(
                { familyDripSent: { [famCand.key]: { sentAt: FieldValue.serverTimestamp(), messageId: sent.id ?? null } } },
                { merge: true },
              );
              results.push({ uid: u.uid, email, mailKey: famCand.key, status: "sent" });
            } else {
              results.push({ uid: u.uid, email, mailKey: famCand.key, status: "failed", reason: sent.reason });
            }
          }
        }
      }
      continue; // Family owners skip the general signup drip.
    }

    // ── Individual Clear/Deep onboarding (Gadi 2026-10-06) ───────
    // A subscriber on Clear or Deep (not a family, not a school) gets the
    // Clear/Deep series from the first day the cron sees them paid
    // (indivSeriesStart, stamped once). Saturdays are not series days, like
    // the Family series. Each email goes only to the plans it lists. Off
    // until Gadi approves the texts (INDIV_SERIES_LIVE).
    const indivPlan = d.plan === "clear" || d.plan === "deep" ? (d.plan as "clear" | "deep") : null;
    const indivPaying = d.subscriptionStatus === "active" || d.subscriptionStatus === "trialing" || d.subscriptionStatus === "past_due";
    // Only for NEW subscribers (account under 21 days old when the series
    // first meets them): it is an onboarding series ("your first word", "your
    // first two weeks"), wrong for someone subscribed since June (2026-10-10).
    const indivNew = !!d.indivSeriesStart || now - (Date.parse(u.metadata.creationTime ?? "") || 0) < 21 * 86_400_000;
    if (INDIV_SERIES_LIVE && indivPlan && indivPaying && !d.familyId && !d.schoolId && indivNew) {
      let startIso = d.indivSeriesStart as string | undefined;
      if (!startIso) {
        startIso = new Date(now).toISOString();
        if (!dryRun) await db.collection("users").doc(u.uid).set({ indivSeriesStart: startIso }, { merge: true });
      }
      const dayN = familySeriesDay(Date.parse(startIso), now);
      const sent = (d.indivDripSent as Record<string, unknown> | undefined) ?? {};
      const mine = INDIV_DRIP.filter((m) => m.plans.includes(indivPlan));
      const stale = mine.filter((m) => !sent[m.key] && m.dayOffset <= dayN && dayN - m.dayOffset > STALE_DAYS);
      if (stale.length && !dryRun) {
        const patch: Record<string, unknown> = {};
        for (const m of stale) patch[m.key] = { skippedAt: FieldValue.serverTimestamp() };
        await db.collection("users").doc(u.uid).set({ indivDripSent: patch }, { merge: true });
        for (const m of stale) sent[m.key] = true;
      }
      const indivLang = he ? "he" : generalLang;
      // Emails only some subscribers get (ind-subjects: he / en / de only,
      // not after the announcement, never out of order): skip-marked.
      const gated = seriesGateSkips(mine, sent, dayN, indivLang, d);
      if (gated.length) {
        if (!dryRun) {
          const patch: Record<string, unknown> = {};
          for (const g of gated) patch[g.key] = { skippedAt: FieldValue.serverTimestamp(), reason: g.reason };
          await db.collection("users").doc(u.uid).set({ indivDripSent: patch }, { merge: true });
        }
        for (const g of gated) sent[g.key] = true;
      }
      let cand: (typeof INDIV_DRIP)[number] | null = null;
      for (const m of mine) {
        if (m.dayOffset > dayN || sent[m.key] || dayN - m.dayOffset > STALE_DAYS) continue;
        if (!cand || m.dayOffset > cand.dayOffset) cand = m;
      }
      if (cand) {
        const fullName =
          (typeof u.displayName === "string" && u.displayName.trim()) ||
          (typeof d.displayName === "string" && (d.displayName as string).trim()) ||
          "";
        const firstName = fullName.split(/\s+/)[0] || null;
        const numbers = cand.key === "ind-progress" ? await indivNumbersSummary(u.uid, indivLang) : undefined;
        const built = await cand.build({ lang: indivLang, plan: indivPlan, unsubscribeUrl: buildUnsubUrl(u.uid), firstName, numbers });
        if (dryRun) {
          results.push({ uid: u.uid, email, mailKey: cand.key, status: "skipped", reason: "dryRun" });
        } else {
          const r = await sendDripEmail({ to: email, subject: built.subject, html: built.html, scheduled: true });
          if (r.ok) {
            realSends++;
            await db.collection("users").doc(u.uid).set(
              { indivDripSent: { [cand.key]: { sentAt: FieldValue.serverTimestamp(), messageId: r.id ?? null } } },
              { merge: true },
            );
            results.push({ uid: u.uid, email, mailKey: cand.key, status: "sent" });
          } else {
            results.push({ uid: u.uid, email, mailKey: cand.key, status: "failed", reason: r.reason });
          }
        }
      }
      continue; // Clear/Deep subscribers never get the general signup drip.
    }

    // Never send the general signup drip (it ends in an upgrade CTA to
    // Clear/Deep) to someone who ALREADY pays or is trialing a paid plan.
    // Only `familyActivatedAt` was gating before, so a Clear/Deep subscriber,
    // a Family owner still in trial, or any paid trialer (plan is stamped
    // clear/deep the moment a card is attached — see webhook activateFrom…)
    // kept getting pushed to buy something they already have (Gadi 2026-09-10).
    // A card-less / free "basic" user is the only correct target for it.
    const paidOrTrialing =
      d.plan === "clear" ||
      d.plan === "deep" ||
      d.subscriptionStatus === "active" ||
      d.subscriptionStatus === "trialing" ||
      d.subscriptionStatus === "past_due" ||
      !!d.familyId ||
      !!d.schoolId;
    if (paidOrTrialing) continue;

    const drip = getDripForLang(generalLang);
    if (drip.length === 0) continue;

    // Days since signup.
    const created = u.metadata.creationTime
      ? new Date(u.metadata.creationTime).getTime()
      : 0;
    if (!created) continue;
    const dayN = daysBetween(created, now);

    // Pick the mail whose dayOffset best matches today's dayN. We send
    // the mail with the LARGEST dayOffset <= dayN that hasn't been sent
    // yet — that way a user who somehow misses day 2 still gets it
    // when the cron next sees them past day 2.
    // Day-0 (welcome) is sent from notify-signup, not here.
    const sentMap = (d.dripSent as Record<string, unknown> | undefined) ?? {};

    // Skip-mark stale signup mail (due more than STALE_DAYS ago) so a user who
    // signs up long after a step was due starts near "today", not with a backlog.
    const stale = drip.filter(
      (m) => m.dayOffset !== 0 && !sentMap[m.key] && m.dayOffset <= dayN && dayN - m.dayOffset > STALE_DAYS,
    );
    if (stale.length && !dryRun) {
      const patch: Record<string, unknown> = {};
      for (const m of stale) patch[m.key] = { skippedAt: FieldValue.serverTimestamp() };
      await db.collection("users").doc(u.uid).set({ dripSent: patch }, { merge: true });
      for (const m of stale) sentMap[m.key] = true;
    }

    let candidate: typeof drip[number] | null = null;
    for (const mail of drip) {
      if (mail.dayOffset === 0) continue; // welcome handled elsewhere
      if (mail.dayOffset > dayN) continue;
      if (sentMap[mail.key]) continue;
      if (dayN - mail.dayOffset > STALE_DAYS) continue;
      if (!candidate || mail.dayOffset > candidate.dayOffset) candidate = mail;
    }

    if (!candidate) continue;

    const displayName =
      typeof u.displayName === "string" && u.displayName.trim()
        ? u.displayName.trim()
        : typeof d.displayName === "string"
          ? (d.displayName as string).trim()
          : undefined;

    const built = candidate.build({
      displayName,
      unsubscribeUrl: buildUnsubUrl(u.uid),
    });

    if (dryRun) {
      results.push({
        uid: u.uid,
        email,
        mailKey: candidate.key,
        status: "skipped",
        reason: "dryRun",
      });
      continue;
    }

    const sent = await sendDripEmail({
      to: email,
      subject: built.subject,
      html: built.html,
      scheduled: true,
    });

    if (sent.ok) {
      realSends++;
      // Mark sent atomically so a concurrent run can't double-send.
      await db.collection("users").doc(u.uid).set(
        {
          dripSent: {
            [candidate.key]: {
              sentAt: FieldValue.serverTimestamp(),
              messageId: sent.id ?? null,
            },
          },
        },
        { merge: true },
      );
      results.push({ uid: u.uid, email, mailKey: candidate.key, status: "sent" });
    } else {
      results.push({
        uid: u.uid,
        email,
        mailKey: candidate.key,
        status: "failed",
        reason: sent.reason,
      });
    }
  }

  return NextResponse.json({
    dryRun,
    scanned: authUsers.length,
    sent: results.filter((r) => r.status === "sent").length,
    skipped: results.filter((r) => r.status === "skipped").length,
    failed: results.filter((r) => r.status === "failed").length,
    results,
  });
}
