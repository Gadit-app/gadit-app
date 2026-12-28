import { NextRequest, NextResponse } from "next/server";
import { requestIp, limitCount, limitBump } from "@/lib/rate-limit";
import { checkDevice, classroomToken, createDevice, ensureClassroomAccount, redeemLoginCode, schoolOfCode } from "@/lib/classroom-device";

/**
 * POST /api/classroom/device-login  (no sign-in: the computer has none yet)
 *
 * Two ways in for a classroom computer (Gadi 2026-12-13):
 *   { code, name? }               the school's code, 8 digits, permanent (Gadi
 *                                  2026-12-28: typed once on each computer), or
 *                                  an older 6 digit one-time code (15 minutes).
 *                                  Approves this computer:
 *                                  → { token, deviceId, secret, schoolId }
 *   { schoolId, deviceId, secret } a computer approved before, signing in again
 *                                  (after signing out, or the next school day):
 *                                  → { token, schoolId }
 * The token is a Firebase custom token for the school's classroom account.
 * The browser keeps deviceId + secret and sends them with every API call;
 * the server checks them on each (lib/classroom-device.ts).
 *
 * The code is the secret, so wrong guesses are capped like the family pairing
 * codes: 10 per IP per 15 minutes and 300 across everyone per hour.
 * Refusals: 404 code_not_found, 410 code_expired, 403 classroom_device /
 * classroom_hours, 429 too_many_attempts.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const IP_FAILS_MAX = 10;
const IP_WINDOW_SEC = 15 * 60;
const ALL_FAILS_MAX = 300;
const ALL_WINDOW_SEC = 60 * 60;

const noStore = { "Cache-Control": "private, no-store" };

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { code?: unknown; name?: unknown; schoolId?: unknown; deviceId?: unknown; secret?: unknown };
  const ip = requestIp(req);
  const [ipFails, allFails] = await Promise.all([
    limitCount("classLoginFail", ip, IP_WINDOW_SEC),
    limitCount("classLoginFail", "all", ALL_WINDOW_SEC),
  ]);
  if (ipFails >= IP_FAILS_MAX || allFails >= ALL_FAILS_MAX) {
    return NextResponse.json({ error: "too_many_attempts" }, { status: 429 });
  }
  const fail = async (error: string, status: number) => {
    await Promise.all([limitBump("classLoginFail", ip, IP_WINDOW_SEC), limitBump("classLoginFail", "all", ALL_WINDOW_SEC)]);
    return NextResponse.json({ error }, { status });
  };

  try {
    // A computer approved before.
    if (typeof b.deviceId === "string" && typeof b.secret === "string" && typeof b.schoolId === "string") {
      const schoolId = b.schoolId.trim();
      if (!/^[A-Za-z0-9_-]{6,128}$/.test(schoolId)) return fail("classroom_device", 403);
      const r = await checkDevice(schoolId, b.deviceId, b.secret);
      if (!r.ok) return r.reason === "classroom_hours" ? NextResponse.json({ error: r.reason }, { status: 403 }) : fail(r.reason, 403);
      await ensureClassroomAccount(schoolId);
      return NextResponse.json({ token: await classroomToken(schoolId), schoolId }, { headers: noStore });
    }

    // A new computer with the school's code (or an older one-time code).
    const code = typeof b.code === "string" ? b.code.replace(/\D/g, "") : "";
    let schoolId: string;
    if (/^\d{8}$/.test(code)) {
      const sid = await schoolOfCode(code);
      if (!sid) return fail("code_not_found", 404);
      schoolId = sid;
    } else if (/^\d{6}$/.test(code)) {
      const used = await redeemLoginCode(code);
      if ("error" in used) return fail(used.error, used.error === "code_expired" ? 410 : 404);
      schoolId = used.schoolId;
    } else {
      return fail("invalid_code", 400);
    }
    const name = (typeof b.name === "string" ? b.name : "").replace(/\s+/g, " ").trim().slice(0, 40);
    await ensureClassroomAccount(schoolId);
    const { deviceId, secret } = await createDevice(schoolId, name);
    // The school hours apply from the first minute: a code used after hours
    // still approves the computer, but signs in only when the hours open.
    const r = await checkDevice(schoolId, deviceId, secret);
    if (!r.ok) return NextResponse.json({ error: r.reason, deviceId, secret, schoolId }, { status: 403, headers: noStore });
    return NextResponse.json({ token: await classroomToken(schoolId), deviceId, secret, schoolId }, { headers: noStore });
  } catch (e) {
    console.error("[classroom/device-login]", e);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
