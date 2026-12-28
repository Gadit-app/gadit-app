import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth } from "@/lib/firebase-admin";

/**
 * POST /api/admin/owner-unlock  (Authorization: Bearer <Firebase ID token>)
 *
 * Opens /admin without typing ADMIN_SECRET for the site owner (Gadi
 * 2026-12-28: "the admin should open by itself when I am signed in with my
 * account"). The admin pages still talk to every /api/admin/* route with
 * ?secret=, so this hands the signed-in owner the same secret the unlock
 * form would have stored in localStorage. Everyone else gets 403 and sees
 * the form as before.
 *
 * Same gate as the other owner-only routes (impersonate-school, reports):
 * a VERIFIED email in ADMIN_EMAILS. Never widen it. Revoked sessions are
 * refused, and a token minted while impersonating a school never counts.
 */

const ADMIN_EMAILS = new Set(["gadibenlavi@gmail.com"]);

const noStore = { "Cache-Control": "no-store" };

export async function POST(req: NextRequest) {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503, headers: noStore });

  const authHeader = req.headers.get("Authorization") || "";
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!idToken) return NextResponse.json({ error: "login_required" }, { status: 401, headers: noStore });

  let email = "";
  try {
    const d = await getAdminAuth().verifyIdToken(idToken, true);
    if (d.adminImpersonation === true) {
      return NextResponse.json({ error: "forbidden" }, { status: 403, headers: noStore });
    }
    // A verified address only: an unverified account can carry any email.
    email = d.email_verified === true ? (d.email ?? "").toLowerCase() : "";
  } catch {
    return NextResponse.json({ error: "invalid_token" }, { status: 401, headers: noStore });
  }
  if (!ADMIN_EMAILS.has(email)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers: noStore });
  }
  return NextResponse.json({ secret }, { headers: noStore });
}
