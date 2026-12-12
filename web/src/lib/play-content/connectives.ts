/**
 * Connectives (מילות קישור), Hebrew (2026-12-12, the Mehadedim scan: their
 * "שיבוץ מילות קישור" runs in every grade from 2 to 6; wave 1 of the
 * council's plan). A sentence with one blank and four connectives; only one
 * fits, and the reveal says what that connective does.
 *
 * The bank (connectives-he.json) is written once per grade band by a script
 * and kept only when it passes checks in code (one blank, four different
 * options from the band's list, the three wrong ones from other roles,
 * כדי / על מנת before an infinitive, no repeats) and a strict blind solve in
 * which exactly the right option fits. Measured 2026-12-12: about $0.0013
 * per kept item.
 *
 * The explanation is NOT generated: one fixed line per role, so every
 * reveal is wording Gadi approved.
 */
import bank from "./connectives-he.json";
import type { Band } from "@/lib/grade-bands";

export type ConnectiveRole = "הוספה" | "ניגוד" | "ויתור" | "סיבה" | "תוצאה" | "תכלית" | "תנאי" | "זמן" | "ברירה";
export type ConnectiveBand = "g12" | "g34" | "g56" | "up";

export type ConnectiveItem = {
  /** The sentence, with "____ " where the connective goes. */
  s: string;
  /** Four connectives; "למרות ש" and "הואיל ו" join the next word. */
  o: string[];
  /** Index of the right one in `o`. */
  a: number;
  role: ConnectiveRole;
  band: ConnectiveBand;
};

/** What each role does, in the children's words (Gadi's wording sheet, wave 1). */
export const ROLE_NOTE: Record<ConnectiveRole, string> = {
  "הוספה": "מוסיפה עוד דבר",
  "ניגוד": "מחברת בין שני דברים הפוכים",
  "ויתור": "משהו קרה, למרות מה שהיה יכול לעצור אותו",
  "סיבה": "אומרת למה",
  "תוצאה": "אומרת מה קרה בגלל זה",
  "תכלית": "אומרת בשביל מה",
  "תנאי": "אומרת מה צריך לקרות קודם",
  "זמן": "אומרת מתי",
  "ברירה": "בוחרים אחד מתוך שניים",
};

/** The bank's band for a games band. A grown-up with no band plays the fifth and sixth grade set. */
export function connectiveBandOf(band: Band | null | undefined): ConnectiveBand {
  if (band === "pre1" || band === "g12") return "g12";
  if (band === "g34") return "g34";
  if (band === "mid" || band === "high") return "up";
  return "g56";
}

/** The sentence with the connective in place: "למרות ש" + "ירד" is "למרות שירד". */
export function fillConnective(s: string, c: string): string {
  // The blank's space is dropped so the ש or ו sits on the next word.
  if (/ [שו]$/.test(c)) return s.replace(/____\s*/, c);
  return s.replace("____", c);
}

/** Up to `count` items of the band, shuffled, no connective as the answer more than twice. */
export function pickConnectives(band: ConnectiveBand, count: number): ConnectiveItem[] {
  const pool = (bank as ConnectiveItem[]).filter((x) => x.band === band);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const used = new Map<string, number>();
  const out: ConnectiveItem[] = [];
  for (const it of pool) {
    const right = it.o[it.a];
    if ((used.get(right) ?? 0) >= 2) continue;
    used.set(right, (used.get(right) ?? 0) + 1);
    out.push(it);
    if (out.length >= count) break;
  }
  return out;
}
