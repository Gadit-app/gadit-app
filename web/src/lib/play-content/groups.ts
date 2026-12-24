/**
 * Sort into groups (מיון לקבוצות, 2026-12-14, from the scan of nirim4kids.com:
 * their workbooks ask the child to sort words into groups). One word at a
 * time; the child taps the basket it belongs in.
 *
 * The bank (groups-he.json) holds sets of two or three groups for a grade
 * band: things (animals, fruit and vehicles), the holidays, feelings,
 * science (mammals, reptiles, amphibians) and grammar (masculine or
 * feminine, one or many, the part of speech, the tense). It was written once
 * by a script and a word was kept only when it is a known Hebrew word (our
 * lexicon; places and countries excepted), it was written for one group of
 * its set only, and two blind sorters, each with its own shuffled list, both
 * put it in its group.
 *
 * Every other UI language (Gadi 2026-12-24: every game in every language)
 * has its own native bank of the same shape, written by
 * scripts/sort-story-build.mjs into public/play-content/<lang>/groups.json
 * and registered here by groups-remote.ts before the game starts.
 */
import bank from "./groups-he.json";
import type { Band } from "@/lib/grade-bands";

export type GroupBand = "g12" | "g34" | "g56";
export type GroupSet = {
  k: string;
  b: GroupBand;
  /** The groups: name and emoji. */
  cats: Array<[string, string]>;
  /** The words: the word, its group's index, an English word for its picture ("" when none). */
  words: Array<[string, number, string]>;
};
export type GroupWord = { w: string; g: number; en: string };
export type GroupRound = { set: GroupSet; words: GroupWord[] };

const BANKS: Record<string, GroupSet[]> = { he: (bank as unknown as { sets: GroupSet[] }).sets };
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

const BANDS: GroupBand[] = ["g12", "g34", "g56"];
const okSet = (s: unknown): s is GroupSet => {
  if (!s || typeof s !== "object") return false;
  const x = s as GroupSet;
  return typeof x.k === "string" && BANDS.includes(x.b) && Array.isArray(x.cats) && x.cats.length >= 2 && x.cats.length <= 3
    && x.cats.every((c) => Array.isArray(c) && typeof c[0] === "string" && typeof c[1] === "string")
    && Array.isArray(x.words)
    && x.words.every((w) => Array.isArray(w) && typeof w[0] === "string" && Number.isInteger(w[1]) && w[1] >= 0 && w[1] < x.cats.length && typeof w[2] === "string");
};

/** Register a language's native bank (the file's `sets`); a bad set is left out. */
export function registerGroups(lang: string, sets: unknown): void {
  if (lang === "he" || !Array.isArray(sets)) return;
  const good = sets.filter(okSet);
  if (good.length) BANKS[lang] = good;
}

/** Whether `lang` has a bank (Hebrew always; another language once its file is registered). */
export const hasGroupsBank = (lang: string): boolean => (BANKS[lang]?.length ?? 0) > 0;

export function groupBandOf(band: Band | null | undefined): GroupBand {
  if (band === "pre1" || band === "g12") return "g12";
  if (band === "g34") return "g34";
  return "g56";
}

/** The sets that fit the band: its own first, then the band below (a child never meets a set above its band). */
export function setsFor(band: Band | null | undefined, lang = "he"): GroupSet[] {
  const sets = BANKS[lang] ?? BANKS.he;
  const b = groupBandOf(band);
  const order: GroupBand[] = b === "g12" ? ["g12"] : b === "g34" ? ["g34", "g12"] : ["g56", "g34"];
  return order.flatMap((x) => shuffle(sets.filter((s) => s.b === x)));
}

/** One sort: `per` words of each group, mixed (the same number from each group). */
export function makeRound(set: GroupSet, per: number): GroupRound {
  const words: GroupWord[] = [];
  set.cats.forEach((_, g) => {
    for (const [w, gi, en] of shuffle(set.words.filter((x) => x[1] === g)).slice(0, per)) words.push({ w, g: gi, en });
  });
  return { set, words: shuffle(words) };
}

/** How many words of each group a sort asks. */
export const perGroup = (band: Band | null | undefined, groups: number): number => (groupBandOf(band) === "g12" ? (groups === 2 ? 4 : 3) : groups === 2 ? 5 : 4);
