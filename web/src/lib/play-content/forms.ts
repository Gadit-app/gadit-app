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
 *
 * Every UI language whose words change form in a sentence (2026-12-26; Gadi
 * 2026-12-24: every game in every language) has its own native bank of the
 * same shape in /play-content/<lang>/forms.json (scripts/forms-build.mjs: the
 * same checks in code, a blind solve that must find exactly the answer and
 * the four options forms of one word, a judge of the sentence at its level),
 * loaded by forms-remote.ts and registered here before a game starts, so the
 * pick stays synchronous. Its categories are English ids, only the ones real
 * for that language's children (no gender in English, only the tense in
 * Japanese, the cases where the schools teach them); forms-langs.json lists the languages with a bank, with each
 * category's school name and child-friendly note and the screen texts. The
 * languages whose words never change form (Indonesian, Thai, Vietnamese,
 * Chinese) have no bank and no card.
 */
import bank from "./forms-he.json";
import langs from "./forms-langs.json";
import { byBand, type ConnectiveBand } from "./connectives";

/** The Hebrew bank's categories (its keys and wording stay as they are). */
export type FormCat = "זמן" | "מספר" | "מין" | "גוף";
/** The categories of every other language's bank. */
export type FormCatId = "tense" | "number" | "gender" | "person" | "case";
export type FormItem = { s: string; o: string[]; a: number; cat: FormCat | FormCatId; band: ConnectiveBand };

/** What each category asks, in the children's words (Gadi's wording sheet, wave 2). */
export const CAT_NOTE: Record<FormCat, string> = {
  "זמן": "המשפט אומר מתי זה קורה",
  "מספר": "כמה הם: אחד או יותר",
  "מין": "זכר או נקבה",
  "גוף": "מי עושה את זה",
};

/** A language with a bank (forms-langs.json, written by scripts/forms-build.mjs). English's texts are in code. */
export type FormsLang = {
  /** Items in its bank. */
  n: number;
  cats: FormCatId[];
  title?: string;
  desc?: string;
  prompt?: string;
  loading?: string;
  names?: Partial<Record<FormCatId, string>>;
  notes?: Partial<Record<FormCatId, string>>;
};
export const FORMS_LANGS = langs as unknown as Record<string, FormsLang>;

const EN_NAME: Record<FormCatId, string> = { tense: "tense", number: "number", gender: "gender", person: "person", case: "case" };
const EN_NOTE: Record<FormCatId, string> = {
  tense: "the sentence tells when it happens",
  number: "how many: one or more",
  gender: "masculine or feminine",
  person: "who does it",
  case: "the words around it decide its ending",
};

/** A category's school name and what it asks, in `lang` (a Hebrew key keeps its own name and note). */
export function formCatText(lang: string, cat: FormCat | FormCatId): { name: string; note: string } {
  if (cat in CAT_NOTE) return { name: cat, note: CAT_NOTE[cat as FormCat] };
  const id = cat as FormCatId;
  const row = FORMS_LANGS[lang];
  return { name: row?.names?.[id] ?? EN_NAME[id], note: row?.notes?.[id] ?? EN_NOTE[id] };
}

const BANKS: Record<string, FormItem[]> = { he: bank as FormItem[] };

/** True when `lang` has a word forms bank (Hebrew built in, every other language as a file). */
export function hasForms(lang: string): boolean {
  return lang === "he" || Object.prototype.hasOwnProperty.call(FORMS_LANGS, lang);
}

/** The bank of `lang` is in memory (Hebrew always, the others once loaded). */
export function formsLoaded(lang: string): boolean {
  return !!BANKS[lang]?.length;
}

const CAT_SET = new Set<string>(["tense", "number", "gender", "person", "case"]);
const BAND_SET = new Set<string>(["g12", "g34", "g56", "up"]);
function isFormItem(x: unknown): x is FormItem {
  const o = x as FormItem;
  return !!o && typeof o.s === "string" && o.s.split("____").length === 2
    && Array.isArray(o.o) && o.o.length === 4 && o.o.every((y) => typeof y === "string" && y.length > 0)
    && Number.isInteger(o.a) && o.a >= 0 && o.a < 4 && CAT_SET.has(o.cat) && BAND_SET.has(o.band);
}

/** Keeps a language's bank (its file, as fetched); an item of the wrong shape is left out. */
export function registerForms(lang: string, items: unknown): void {
  if (lang === "he" || !Array.isArray(items)) return;
  const ok = items.filter(isFormItem);
  if (ok.length) BANKS[lang] = ok;
}

/** Up to `count` items of the band, shuffled, the categories mixed. `lang` is the bank's
 *  language (Hebrew unless another was registered); another language's thin band tops up
 *  from the nearest grades, no sentence or right form twice. */
export function pickForms(band: ConnectiveBand, count: number, lang = "he"): FormItem[] {
  if (lang === "he" || !BANKS[lang]) {
    const pool = (bank as FormItem[]).filter((x) => x.band === band);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return pool.slice(0, count);
  }
  const out: FormItem[] = [];
  const seen = new Set<string>();
  for (const it of byBand(BANKS[lang], band, count * 2)) {
    const right = it.o[it.a];
    if (seen.has(it.s) || seen.has(`=${right}`)) continue;
    seen.add(it.s); seen.add(`=${right}`);
    out.push(it);
    if (out.length >= count) break;
  }
  return out;
}
