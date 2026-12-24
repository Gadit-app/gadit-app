/**
 * Opposites and synonyms (הפכים ונרדפות), Hebrew (2026-12-12, the Mehadedim
 * scan: "מציאת הפכים", "פאזל הפכים", "מהי המילה הנרדפת?" in every grade;
 * wave 2 of the council's plan). A word and four options; one is its
 * opposite, or a word that means almost the same.
 *
 * The bank (relations-he.json) is written once per grade band by a script
 * and kept only when it passes checks in code (one Hebrew word each, four
 * different options, the example sentence uses the word, and for an
 * opposite both words), a blind solve in which exactly the right option
 * fits, and a strict judge of the pair and the sentence. Measured
 * 2026-12-12: about $0.0013 per kept item.
 *
 * Every other UI language (2026-12-24, Gadi: every game in every language)
 * has its own native bank of the same shape in
 * /play-content/<lang>/relations.json (scripts/choose-games-build.mjs, the
 * same checks and blind solve), loaded by relations-remote.ts and registered
 * here before a game starts, so the pick stays synchronous.
 */
import bank from "./relations-he.json";
import langs from "./choose-content-langs.json";
import { byBand, type ConnectiveBand } from "./connectives";

export type RelationKind = "opp" | "syn";
export type RelationItem = {
  /** The word. */
  w: string;
  kind: RelationKind;
  /** The right answer: its opposite, or a synonym in the same form. */
  a: string;
  /** Three wrong options of the same kind of word. */
  d: string[];
  /** A sentence with the word (and, for an opposite, the answer too). */
  ex: string;
  band: ConnectiveBand;
};

const BANKS: Record<string, RelationItem[]> = { he: bank as RelationItem[] };
const HAS = new Set<string>(["he", ...(langs as { relations: string[] }).relations]);

/** True when `lang` has an opposites and synonyms bank (Hebrew built in, every other language as a file). */
export function hasRelations(lang: string): boolean {
  return HAS.has(lang);
}

/** The bank of `lang` is in memory (Hebrew always, the others once loaded). */
export function relationsLoaded(lang: string): boolean {
  return !!BANKS[lang]?.length;
}

const BAND_SET = new Set(["g12", "g34", "g56", "up"]);
const isStr = (x: unknown): x is string => typeof x === "string" && x.length > 0;
function isRelationItem(x: unknown): x is RelationItem {
  const o = x as RelationItem;
  return !!o && isStr(o.w) && isStr(o.a) && isStr(o.ex) && (o.kind === "opp" || o.kind === "syn")
    && Array.isArray(o.d) && o.d.length === 3 && o.d.every(isStr) && BAND_SET.has(o.band);
}

/** Keeps a language's bank (its file, as fetched); an item of the wrong shape is left out. */
export function registerRelations(lang: string, items: unknown): void {
  if (lang === "he" || !Array.isArray(items)) return;
  const ok = items.filter(isRelationItem);
  if (ok.length) BANKS[lang] = ok;
}

/** `count` items of the band, opposites and synonyms taking turns, no word twice.
 *  `only` keeps one kind (the opposites game and the synonyms game, 2026-12-15).
 *  `lang` is the bank's language (Hebrew unless another was registered); a thin
 *  band tops up from the nearest grades. */
export function pickRelations(band: ConnectiveBand, count: number, only?: RelationKind, lang = "he"): RelationItem[] {
  const items = BANKS[lang] ?? [];
  const of = (k: RelationKind) => (only && only !== k ? [] : byBand(items.filter((x) => x.kind === k), band, count + 4));
  const opp = of("opp"), syn = of("syn");
  const out: RelationItem[] = [];
  const used = new Set<string>();
  for (let i = 0; out.length < count && (opp.length || syn.length); i++) {
    const next = (i % 2 === 0 ? opp : syn).shift() ?? (i % 2 === 0 ? syn : opp).shift();
    if (!next || used.has(next.w) || used.has(next.a)) continue;
    used.add(next.w); used.add(next.a);
    out.push(next);
  }
  return out;
}

/** The example sentence with the synonym in place of the word: it shows they mean the same. */
export function swapIn(ex: string, w: string, a: string): string {
  return ex.replace(new RegExp(`(^|[^\\u05d0-\\u05ea][והבלמשכ]?|^[והבלמשכ])${w}(?=[^\\u05d0-\\u05ea]|$)`), `$1${a}`);
}
