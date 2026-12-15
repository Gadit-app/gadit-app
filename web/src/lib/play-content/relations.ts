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
 */
import bank from "./relations-he.json";
import type { ConnectiveBand } from "./connectives";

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

/** `count` items of the band, opposites and synonyms taking turns, no word twice.
 *  `only` keeps one kind (the opposites game and the synonyms game, 2026-12-15). */
export function pickRelations(band: ConnectiveBand, count: number, only?: RelationKind): RelationItem[] {
  const pool = (bank as RelationItem[]).filter((x) => x.band === band && (!only || x.kind === only));
  const shuffled = (k: RelationKind) => {
    const a = pool.filter((x) => x.kind === k);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const opp = shuffled("opp"), syn = shuffled("syn");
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
