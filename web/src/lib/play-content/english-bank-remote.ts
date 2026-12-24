"use client";

/**
 * The English bank's words with their translation in the screen language, for
 * the games (2026-12-25, "every game in every language"): the translation word
 * search and the built-in English words of "Learning languages". Hebrew,
 * Arabic and Russian are rows of ENGLISH_BANK; the other 37 interface
 * languages are lib/learn/english-bank-t/<lang>.json (654 words each, written
 * for the learning mode), loaded here one language at a time, so the page
 * never carries the other 36.
 *
 *   await ensureEnglishT(lang)    load the screen language's translations (true when there)
 *   englishTr(lang, w)            the translation of the English word w, or ""
 *   usableTr(lang, w, tr)         a translation a game may show: in the language's own
 *                                 script, and not the English word itself
 *   englishTopicSets(lang)        the bank's first words in topic sets, with translations
 *   translationCandidates(...)    the translation word search's words for a level
 */
import { ENGLISH_BANK } from "@/lib/learn/english-bank";
import { gridLetters } from "@/lib/puzzles/word-search";

type T = Record<string, string>;

/** One explicit import per language: the bundler makes a small file of each, fetched on demand. */
const LOADERS: Record<string, () => Promise<unknown>> = {
  af: () => import("@/lib/learn/english-bank-t/af.json"),
  am: () => import("@/lib/learn/english-bank-t/am.json"),
  bn: () => import("@/lib/learn/english-bank-t/bn.json"),
  cs: () => import("@/lib/learn/english-bank-t/cs.json"),
  da: () => import("@/lib/learn/english-bank-t/da.json"),
  de: () => import("@/lib/learn/english-bank-t/de.json"),
  el: () => import("@/lib/learn/english-bank-t/el.json"),
  es: () => import("@/lib/learn/english-bank-t/es.json"),
  fa: () => import("@/lib/learn/english-bank-t/fa.json"),
  fil: () => import("@/lib/learn/english-bank-t/fil.json"),
  fr: () => import("@/lib/learn/english-bank-t/fr.json"),
  hi: () => import("@/lib/learn/english-bank-t/hi.json"),
  hu: () => import("@/lib/learn/english-bank-t/hu.json"),
  id: () => import("@/lib/learn/english-bank-t/id.json"),
  it: () => import("@/lib/learn/english-bank-t/it.json"),
  ja: () => import("@/lib/learn/english-bank-t/ja.json"),
  ko: () => import("@/lib/learn/english-bank-t/ko.json"),
  nl: () => import("@/lib/learn/english-bank-t/nl.json"),
  nr: () => import("@/lib/learn/english-bank-t/nr.json"),
  nso: () => import("@/lib/learn/english-bank-t/nso.json"),
  pl: () => import("@/lib/learn/english-bank-t/pl.json"),
  pt: () => import("@/lib/learn/english-bank-t/pt.json"),
  sk: () => import("@/lib/learn/english-bank-t/sk.json"),
  ss: () => import("@/lib/learn/english-bank-t/ss.json"),
  st: () => import("@/lib/learn/english-bank-t/st.json"),
  sw: () => import("@/lib/learn/english-bank-t/sw.json"),
  th: () => import("@/lib/learn/english-bank-t/th.json"),
  tn: () => import("@/lib/learn/english-bank-t/tn.json"),
  tr: () => import("@/lib/learn/english-bank-t/tr.json"),
  ts: () => import("@/lib/learn/english-bank-t/ts.json"),
  uk: () => import("@/lib/learn/english-bank-t/uk.json"),
  ve: () => import("@/lib/learn/english-bank-t/ve.json"),
  vi: () => import("@/lib/learn/english-bank-t/vi.json"),
  xh: () => import("@/lib/learn/english-bank-t/xh.json"),
  "zh-CN": () => import("@/lib/learn/english-bank-t/zh-CN.json"),
  "zh-TW": () => import("@/lib/learn/english-bank-t/zh-TW.json"),
  zu: () => import("@/lib/learn/english-bank-t/zu.json"),
};
/** The languages whose translation is a column of ENGLISH_BANK. */
const ROWS = new Set(["he", "ar", "ru"]);

const MAPS = new Map<string, T>();
const loading = new Map<string, Promise<boolean>>();

/** Whether `lang` has English-bank translations at all (English itself has none). */
export const englishTLang = (lang: string): boolean => ROWS.has(lang) || lang in LOADERS;

/** Load the translations of `lang`, once per visit (a failed load may be tried again). */
export function ensureEnglishT(lang: string): Promise<boolean> {
  if (ROWS.has(lang)) return Promise.resolve(true);
  const load = LOADERS[lang];
  if (!load) return Promise.resolve(false);
  if (MAPS.has(lang)) return Promise.resolve(true);
  let p = loading.get(lang);
  if (!p) {
    p = load().then((m) => {
      const map = ((m as { default?: T }).default ?? m) as T;
      if (!map || typeof map !== "object") return false;
      MAPS.set(lang, map);
      return true;
    }).catch(() => false);
    loading.set(lang, p);
    const mine = p;
    void p.then((ok) => { if (!ok && loading.get(lang) === mine) loading.delete(lang); });
  }
  return p;
}

/** The translations of `lang` are in (Hebrew, Arabic, Russian always; another language after ensureEnglishT). */
export const hasEnglishT = (lang: string): boolean => ROWS.has(lang) || MAPS.has(lang);

const BY_WORD = new Map(ENGLISH_BANK.map((x) => [x.w, x]));
/** The translation of the bank's English word `w` into `lang`, or "" (also before ensureEnglishT). */
export function englishTr(lang: string, w: string): string {
  if (lang === "he" || lang === "ar" || lang === "ru") return BY_WORD.get(w)?.[lang] ?? "";
  const v = MAPS.get(lang)?.[w];
  return typeof v === "string" ? v.trim() : "";
}

/** The letters a language is written in (any other letter in a translation sends it out). */
const SCRIPT: Record<string, RegExp> = {
  he: /\p{Script=Hebrew}/u, ar: /\p{Script=Arabic}/u, fa: /\p{Script=Arabic}/u, ru: /\p{Script=Cyrillic}/u, uk: /\p{Script=Cyrillic}/u,
  el: /\p{Script=Greek}/u, am: /\p{Script=Ethiopic}/u, hi: /\p{Script=Devanagari}/u, bn: /\p{Script=Bengali}/u, th: /\p{Script=Thai}/u,
  ko: /\p{Script=Hangul}/u, "zh-CN": /\p{Script=Han}/u, "zh-TW": /\p{Script=Han}/u, ja: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]/u,
};
const LATIN = /\p{Script=Latin}/u;
/** Every letter of `text` is in the script of `lang` (Latin for the languages not listed). */
export function inScriptOf(lang: string, text: string): boolean {
  const re = SCRIPT[lang] ?? LATIN;
  const letters = text.match(/[\p{L}ー]/gu) ?? [];
  return letters.length > 0 && letters.every((ch) => re.test(ch));
}
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
/** A translation a game may show: in the screen language's own script, not the English word itself, one item (no lists). */
export function usableTr(lang: string, w: string, tr: string): boolean {
  if (!tr || /[,/(;]/.test(tr) || tr.length > 28) return false;
  if (!inScriptOf(lang, tr)) return false;
  return plain(tr) !== plain(w);
}

/** Topics of first English words a child learns as things (no grammar words, no abstract ideas). */
const SET_TOPICS = ["colors", "numbers", "animals", "family", "body", "food", "clothes", "home", "school", "toys", "nature", "weather", "places", "transport", "jobs", "sports", "feelings", "time", "verbs", "adjectives"];
const SET_SIZE = 8;
const SETS = new Map<string, Array<{ topic: string; words: string[][] }>>();
/**
 * The built-in English words for a child of another language (as the Hebrew
 * interface's Band I sets, en-he-band1.json): the bank's words up to level 3,
 * by topic, easiest first, in sets of eight, each with its translation in
 * `lang`. A word whose translation a game cannot show is left out.
 * Empty before ensureEnglishT, for English, and for Hebrew (it has its own sets).
 */
export function englishTopicSets(lang: string): Array<{ topic: string; words: string[][] }> {
  if (lang === "he" || lang === "en" || !hasEnglishT(lang)) return [];
  const hit = SETS.get(lang);
  if (hit) return hit;
  const out: Array<{ topic: string; words: string[][] }> = [];
  for (const topic of SET_TOPICS) {
    const words = ENGLISH_BANK.filter((x) => x.topic === topic && x.d <= 3)
      .sort((a, b) => a.d - b.d)
      .map((x) => [x.w, englishTr(lang, x.w)])
      .filter(([w, tr]) => usableTr(lang, w, tr));
    for (let i = 0; i + 4 <= words.length; i += SET_SIZE) out.push({ topic, words: words.slice(i, i + SET_SIZE) });
  }
  SETS.set(lang, out);
  return out;
}

/**
 * The translation word search's words (GameWordSearch, translate): English
 * words of the bank up to level `maxD`, letters only, 3 to `maxLen` letters,
 * each with a one-item translation in `ui`. Hebrew exactly as it was before
 * 2026-12-25; another language also needs a translation in its own script
 * that is not the English word.
 */
export function translationCandidates(ui: string, maxD: number, maxLen: number): Array<{ word: string; meaning: string; lang: string }> {
  const tr = (x: (typeof ENGLISH_BANK)[number]) => (ui === "he" ? x.he : englishTr(ui, x.w));
  const ok = (x: (typeof ENGLISH_BANK)[number]) => ui === "he" || usableTr(ui, x.w, tr(x));
  return ENGLISH_BANK.filter((x) => x.d <= maxD && /^[a-z]+$/i.test(x.w) && tr(x) && !/[,/(]/.test(tr(x)) && ok(x))
    .map((x) => ({ word: x.w, meaning: tr(x), lang: "en" }))
    .filter((x) => { const k = gridLetters(x.word, false).length; return k >= 3 && k <= maxLen; });
}
