/**
 * Word forms (צורות המילה), Hebrew (2026-12-12, the Mehadedim scan: their
 * grammar pages in every grade, "יחיד ורבים, זכר ונקבה", "עשיתי, עשית",
 * "באיזה זמן זה?", "על מי מדובר?"; wave 2 of the council's plan). A sentence
 * with one blank and four forms of one word; the sentence decides which.
 *
 * The bank (forms-he.json) is written once per grade band by a script and
 * kept only when it passes checks in code (one blank, four different
 * options, every option a real Hebrew word in our forms list or dictionary
 * cache, all sharing the answer's root letters), a blind solve in which
 * exactly the answer fits, and a judge of the sentence. Measured 2026-12-12:
 * about $0.0016 per kept item.
 */
import bank from "./forms-he.json";
import type { ConnectiveBand } from "./connectives";

export type FormCat = "זמן" | "מספר" | "מין" | "גוף";
export type FormItem = { s: string; o: string[]; a: number; cat: FormCat; band: ConnectiveBand };

/** What each category asks, in the children's words (Gadi's wording sheet, wave 2). */
export const CAT_NOTE: Record<FormCat, string> = {
  "זמן": "המשפט אומר מתי זה קורה",
  "מספר": "כמה הם: אחד או יותר",
  "מין": "זכר או נקבה",
  "גוף": "מי עושה את זה",
};

/** Up to `count` items of the band, shuffled, the categories mixed. */
export function pickForms(band: ConnectiveBand, count: number): FormItem[] {
  const pool = (bank as FormItem[]).filter((x) => x.band === band);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, count);
}
