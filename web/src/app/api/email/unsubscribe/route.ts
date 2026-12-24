import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { verifyUnsubToken } from "@/lib/email-drip/registry";
import { UNSUB_COPY, pageDir, pageLang } from "@/lib/server-pages-i18n";
import type { Lang } from "@/lib/i18n";

/**
 * One-click unsubscribe endpoint linked from every drip email's
 * footer. The link is stateless — the token is an HMAC of the user's
 * uid signed with EMAIL_UNSUB_SECRET, so we can verify without
 * looking up a one-time token in Firestore.
 *
 * GET /api/email/unsubscribe?uid=<uid>&t=<token>[&lang=<ui lang>]
 *
 * Responds with a tiny HTML confirmation page that works in any
 * webmail preview pane (no JS, RTL-aware). Sets dripUnsubscribed=true
 * on /users/{uid} so the cron skips that user from then on.
 *
 * The page is in the user's language (2026-12-24; it was Hebrew for
 * everyone): ?lang= when the link carries it, else the user's stored
 * uiLang (the language their emails are built in), else the site cookie
 * or the browser's languages (server-pages-i18n pageLang).
 */

export const maxDuration = 15;

function htmlResponse(opts: {
  title: string;
  body: string;
  lang: Lang;
}): string {
  const dir = pageDir(opts.lang);
  return `<!DOCTYPE html>
<html lang="${opts.lang}" dir="${dir}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${opts.title}</title>
</head>
<body style="margin:0;padding:0;background:#F9FAFB;font-family:'Rubik','Heebo',system-ui,-apple-system,'Segoe UI',Arial,sans-serif;color:#111827;min-height:100vh;display:flex;align-items:center;justify-content:center;">
  <div style="max-width:480px;width:100%;padding:32px;text-align:center;">
    <div style="font-family:'Inter',Arial,sans-serif;font-size:32px;font-weight:700;color:#111827;letter-spacing:-0.02em;line-height:1;direction:ltr;margin-bottom:24px;">Gad<span style="color:#0EA5A5;font-style:italic;">it</span></div>
    <h1 style="font-size:20px;margin:0 0 12px;color:#111827;">${opts.title}</h1>
    <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 24px;">${opts.body}</p>
    <a href="https://www.gadit.app/${opts.lang}" style="display:inline-block;background:#0EA5A5;color:#FFFFFF;text-decoration:none;padding:12px 28px;border-radius:999px;font-weight:600;font-size:14px;">
      ${UNSUB_COPY[opts.lang].back}
    </a>
  </div>
</body>
</html>`;
}

const HTML = { "Content-Type": "text/html; charset=utf-8" };

export async function GET(req: NextRequest) {
  const uid = (req.nextUrl.searchParams.get("uid") || "").trim();
  const token = (req.nextUrl.searchParams.get("t") || "").trim();

  if (!uid || !token || !verifyUnsubToken(uid, token)) {
    // Unverified uid: its stored language is not read; the link and the browser decide.
    const lang = pageLang(req);
    const c = UNSUB_COPY[lang];
    return new Response(htmlResponse({ title: c.badTitle, body: c.badBody, lang }), { status: 400, headers: HTML });
  }

  let lang: Lang = pageLang(req);
  try {
    const db = getAdminDb();
    const ref = db.collection("users").doc(uid);
    // The language the drip emails use for this user (cron/email-drip): uiLang,
    // else Hebrew for an Israeli or Hebrew-drip account.
    let stored: string | null = null;
    try {
      const d = (await ref.get()).data() ?? {};
      stored = typeof d.uiLang === "string" && d.uiLang ? d.uiLang : d.dripLang === "he" || d.country === "IL" ? "he" : null;
    } catch {
      /* the page language only: carry on with the request's */
    }
    lang = pageLang(req, stored);
    await ref.set(
      {
        dripUnsubscribed: true,
        dripUnsubscribedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  } catch (err) {
    console.error("[unsubscribe] firestore write failed:", err);
    const c = UNSUB_COPY[lang];
    return new Response(htmlResponse({ title: c.errTitle, body: c.errBody, lang }), { status: 500, headers: HTML });
  }

  const c = UNSUB_COPY[lang];
  return new Response(htmlResponse({ title: c.doneTitle, body: c.doneBody, lang }), { status: 200, headers: HTML });
}
