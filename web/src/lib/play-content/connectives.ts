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
 *
 * Every other UI language (2026-12-24, Gadi: every game in every language)
 * has its own bank of the same shape in /play-content/<lang>/connectives.json,
 * written in that language with its own connecting words
 * (scripts/choose-games-build.mjs: role lists, the same checks and blind
 * solve). Its `role` keeps this bank's Hebrew key; the screen names the role
 * in the player's language. Loaded by relations-remote.ts and registered here.
 */
import bank from "./connectives-he.json";
import langs from "./choose-content-langs.json";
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
export const CONNECTIVE_ROLES = Object.keys(ROLE_NOTE) as ConnectiveRole[];

/** The bank's band for a games band. A grown-up with no band plays the fifth and sixth grade set. */
export function connectiveBandOf(band: Band | null | undefined): ConnectiveBand {
  if (band === "pre1" || band === "g12") return "g12";
  if (band === "g34") return "g34";
  if (band === "mid" || band === "high") return "up";
  return "g56";
}

const BAND_ORDER: ConnectiveBand[] = ["g12", "g34", "g56", "up"];
function shuffled<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** The band's items shuffled; while fewer than `need`, the nearest grades' items after them
 *  (the lower grade first), so a thin band of a language still fills a session. */
export function byBand<T extends { band: ConnectiveBand }>(items: readonly T[], band: ConnectiveBand, need: number): T[] {
  const i = BAND_ORDER.indexOf(band);
  const out = shuffled(items.filter((x) => x.band === band));
  for (let d = 1; out.length < need && d < BAND_ORDER.length; d++) {
    for (const j of [i - d, i + d]) {
      const b = BAND_ORDER[j];
      if (b) out.push(...shuffled(items.filter((x) => x.band === b)));
    }
  }
  return out;
}

const BANKS: Record<string, ConnectiveItem[]> = { he: bank as ConnectiveItem[] };
const HAS = new Set<string>(["he", ...(langs as { connectives: string[] }).connectives]);

/** True when `lang` has a connecting words bank (Hebrew built in, every other language as a file). */
export function hasConnectives(lang: string): boolean {
  return HAS.has(lang);
}

/** The bank of `lang` is in memory (Hebrew always, the others once loaded). */
export function connectivesLoaded(lang: string): boolean {
  return !!BANKS[lang]?.length;
}

const ROLE_SET = new Set<string>(CONNECTIVE_ROLES);
const BAND_SET = new Set<string>(BAND_ORDER);
function isConnectiveItem(x: unknown): x is ConnectiveItem {
  const o = x as ConnectiveItem;
  return !!o && typeof o.s === "string" && o.s.split("____").length === 2
    && Array.isArray(o.o) && o.o.length === 4 && o.o.every((y) => typeof y === "string" && y.length > 0)
    && Number.isInteger(o.a) && o.a >= 0 && o.a < 4 && ROLE_SET.has(o.role) && BAND_SET.has(o.band);
}

/** Keeps a language's bank (its file, as fetched); an item of the wrong shape is left out. */
export function registerConnectives(lang: string, items: unknown): void {
  if (lang === "he" || !Array.isArray(items)) return;
  const ok = items.filter(isConnectiveItem);
  if (ok.length) BANKS[lang] = ok;
}

/** The sentence with the connective in place: "למרות ש" + "ירד" is "למרות שירד".
 *  At the start of a sentence the word takes a capital letter (in a language with
 *  capitals; `lang` for its rules, Turkish i to İ). */
export function fillConnective(s: string, c: string, lang = "he"): string {
  // The blank's space is dropped so the ש or ו sits on the next word.
  if (/ [שו]$/.test(c)) return s.replace(/____\s*/, c);
  let word = c;
  if (/^[\s¿¡"'«„“(]*____/.test(s)) {
    const [first = "", ...rest] = Array.from(c);
    let up = first;
    try { up = first.toLocaleUpperCase(lang); } catch { up = first.toUpperCase(); }
    word = up + rest.join("");
  }
  return s.replace("____", () => word);
}

/** Up to `count` items of the band, shuffled, no connective as the answer more than twice.
 *  `lang` is the bank's language (Hebrew unless another was registered). */
export function pickConnectives(band: ConnectiveBand, count: number, lang = "he"): ConnectiveItem[] {
  const pool = byBand(BANKS[lang] ?? [], band, count * 2);
  const used = new Map<string, number>();
  const out: ConnectiveItem[] = [];
  const seen = new Set<string>();
  for (const it of pool) {
    const right = it.o[it.a];
    if ((used.get(right) ?? 0) >= 2 || seen.has(it.s)) continue;
    seen.add(it.s);
    used.set(right, (used.get(right) ?? 0) + 1);
    out.push(it);
    if (out.length >= count) break;
  }
  return out;
}
