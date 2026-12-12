/**
 * Daily caps for the games' model calls (2026-12-13, after the night review:
 * the riddles and order-check routes could be called without end). One
 * document per user per UTC day in `playLimits`, one counter per feature.
 * Fails closed: when the counter cannot be read or written, the call is
 * refused, so a Firestore hiccup can never open unlimited calls.
 */
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";

/** Counts one call of `feature` for the user today: "ok", "limit" when the cap is reached, "error" when counting failed. */
export async function takeDaily(userId: string, feature: string, cap: number): Promise<"ok" | "limit" | "error"> {
  const db = getAdminDb();
  const ref = db.collection("playLimits").doc(`${userId}_${new Date().toISOString().slice(0, 10)}`);
  try {
    return await db.runTransaction(async (tx) => {
      const s = await tx.get(ref);
      const used = Number(s.exists ? s.data()?.[feature] : 0) || 0;
      if (used >= cap) return "limit" as const;
      tx.set(ref, { [feature]: FieldValue.increment(1), at: new Date().toISOString() }, { merge: true });
      return "ok" as const;
    });
  } catch {
    return "error";
  }
}
