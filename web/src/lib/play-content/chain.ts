/**
 * A word chain (שרשרת מילים, 2026-12-14, from the scan of nirim4kids.com:
 * their workbooks build chains where each word starts with the letter the
 * one before it ended with, and so practise the final letters). The child
 * sees a word and picks, of three, the word that starts with its last
 * letter; a final letter (ך ם ן ף ץ) is written at the start of a word in
 * its regular form (כ מ נ פ צ).
 *
 * Computed in code, nothing generated: the words are the picture words of
 * the Hebrew learning bank and of the sound games (house-style pictures,
 * niqqud checked against Dicta). A chain is built so that every link has a
 * right word and two wrong ones; after a final letter, one wrong word starts
 * with a letter that looks like it (ן and ו, ם and ס, ך and ר or ד).
 */
import { HEBREW_BANK } from "@/lib/learn/hebrew-bank";
import sounds from "./sounds-he.json";
import { soundBankWords } from "./sounds";
import { alphabetFor } from "./alphabets";
import type { Band } from "@/lib/grade-bands";

export type ChainWord = { w: string; nq: string; en: string; d: number };
export type ChainLink = {
  /** The word whose last letter starts the next one. */
  from: ChainWord;
  /** Its last letter as written (ן) and as written at the start of a word (נ). */
  last: string;
  first: string;
  options: ChainWord[];
  correct: number;
};

export const FINAL_TO_REGULAR: Record<string, string> = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
/** Letters that look like a final letter, for the wrong word after it. */
const LOOKS_LIKE: Record<string, string[]> = { "ן": ["ו", "ז"], "ם": ["ס"], "ך": ["ר", "ד"], "ף": ["ק"], "ץ": ["ע"] };

const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const MARKS = /[֑-ׇ]/g;

/** Things a picture can show (no greetings, questions, verbs, feelings or time words). */
const PICTURE_TOPICS = new Set(["family", "colors", "numbers", "body", "food", "clothes", "home", "school", "animals", "nature", "weather", "places", "transport", "jobs", "play", "community"]);

let POOL: ChainWord[] | null = null;
/** One word each, letters only, its niqqud spelled with the same letters (so the last letter shown is the last letter written). */
function pool(): ChainWord[] {
  if (POOL) return POOL;
  const seen = new Set<string>();
  const out: ChainWord[] = [];
  const add = (w: string, nq: string, en: string, d: number, topic: string) => {
    if (!w || seen.has(w) || !/^[א-ת]{2,7}$/.test(w) || !en || !PICTURE_TOPICS.has(topic)) return;
    if (nq.replace(MARKS, "") !== w) return;
    if (/[ךםןףץ]/.test(w.slice(0, -1))) return;
    seen.add(w);
    out.push({ w, nq, en, d });
  };
  for (const x of sounds as Array<{ w: string; nq: string; en: string; d?: number; topic: string }>) add(x.w, x.nq, x.en, x.d ?? 1, x.topic);
  for (const x of HEBREW_BANK) add(x.w, x.nq, x.en, x.d, x.topic);
  POOL = out;
  return out;
}

const regular = (ch: string) => FINAL_TO_REGULAR[ch] ?? ch;

/** The words a child of this band meets: the first words for the youngest. */
function wordsFor(band: Band | null | undefined): ChainWord[] {
  const maxD = band === "pre1" || band === "g12" ? 2 : band === "g34" ? 3 : 4;
  return pool().filter((x) => x.d <= maxD);
}

/**
 * A chain of `n` links. Each link's right word is unused, starts with the
 * regular form of the last letter, and leaves a way on (its own last letter
 * starts at least two unused words). About half the links end in a final letter.
 */
export function makeChain(n: number, band: Band | null | undefined): ChainLink[] {
  const words = wordsFor(band);
  const byFirst = new Map<string, ChainWord[]>();
  for (const x of words) { const k = x.w[0]; byFirst.set(k, [...(byFirst.get(k) ?? []), x]); }
  const startsOf = (ch: string) => byFirst.get(regular(ch)) ?? [];
  for (let attempt = 0; attempt < 40; attempt++) {
    const used = new Set<string>();
    const ways = (x: ChainWord) => startsOf(x.w[x.w.length - 1]).filter((y) => !used.has(y.w)).length;
    let cur = shuffle(words.filter((x) => /[ךםןףץ]$/.test(x.w)))[0];
    if (!cur) return [];
    used.add(cur.w);
    const links: ChainLink[] = [];
    while (links.length < n) {
      const last = cur.w[cur.w.length - 1];
      const first = regular(last);
      const right = shuffle(startsOf(last).filter((y) => !used.has(y.w)));
      if (!right.length) break;
      // Prefer a word that goes on, and a final letter at the end every other link.
      const wantFinal = links.length % 2 === 1;
      right.sort((a, b) => {
        const score = (y: ChainWord) => (ways(y) >= 2 ? 2 : 0) + (/[ךםןףץ]$/.test(y.w) === wantFinal ? 1 : 0);
        return score(b) - score(a);
      });
      const next = right[0];
      used.add(next.w);
      // The wrong words: one that starts like the final letter looks, when there is one, and another letter.
      const others = words.filter((y) => y.w[0] !== first && !used.has(y.w) && y.w !== cur.w);
      const look = LOOKS_LIKE[last] ?? [];
      const lookAlike = shuffle(others.filter((y) => look.includes(y.w[0])))[0];
      const rest = shuffle(others.filter((y) => y !== lookAlike && (!lookAlike || y.w[0] !== lookAlike.w[0])));
      const wrong: ChainWord[] = [];
      if (lookAlike) wrong.push(lookAlike);
      for (const y of rest) { if (wrong.length >= 2) break; if (!wrong.some((z) => z.w[0] === y.w[0])) wrong.push(y); }
      if (wrong.length < 2) break;
      const options = shuffle([next, ...wrong]);
      links.push({ from: cur, last, first, options, correct: options.indexOf(next) });
      cur = next;
    }
    if (links.length === n) return links;
  }
  return [];
}

/** The final letters' names, for the line after a link that ends in one. */
export const FINAL_NAME: Record<string, string> = { "ך": "כף סופית", "ם": "מם סופית", "ן": "נון סופית", "ף": "פא סופית", "ץ": "צדי סופית" };

/*
 * Every other interface language (2026-12-25, "every game in every language"):
 * the picture words of that language's sound-games bank (public/play-content/
 * <lang>/sounds.json, registered by sounds-remote.ts), chained on the letter
 * exactly as written, so every link is right with no rule to argue over:
 * the last letter (one grapheme, in lower case) is the first letter of the
 * next word; where the alphabet has letters of two or three (Czech and Slovak
 * CH, Hungarian CS GY NY SZ ZS DZS, Filipino NG), those count as one letter,
 * so "gyümölcs" starts with GY and ends with CS. Greek writes σ as ς at the
 * end of a word, so ς leads to σ.
 * Japanese plays shiritori on kana: katakana is read as hiragana, a long-vowel
 * mark is passed over, and a word ending in ん (which ends shiritori) or in a
 * small kana is never a link. Chinese has characters, and Thai, the Indic
 * scripts and Amharic write a vowel inside the letter, so they have no chain;
 * Korean chains on the whole syllable block (끝말잇기) where the bank allows it.
 * No final-letter step: that is Hebrew's.
 */
/** Languages with no letter chain (characters, or letters that carry their vowel). */
const NO_CHAIN = new Set(["zh-CN", "zh-TW", "zh", "th", "hi", "bn", "am"]);
const seg = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
const graphemesOf = (s: string): string[] => (seg ? Array.from(seg.segment(s), (x) => x.segment) : [...s]);
const lower = (s: string, lang: string) => { try { return s.toLocaleLowerCase(lang); } catch { return s.toLowerCase(); } };
const toHiragana = (s: string) => s.replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
const SMALL_KANA = /[ぁぃぅぇぉゃゅょゎっ]/;

/** The letter a word starts with and the letter it ends with, as the chain compares them (null: not a link). */
export function chainEnds(w: string, lang: string): { first: string; last: string | null; shownLast: string } | null {
  const word = w.normalize("NFC").trim();
  if (!word || /[\s\-'’.]/.test(word) || !/^[\p{L}\p{M}ー]+$/u.test(word)) return null;
  if (lang === "ja") {
    const kana = toHiragana(word);
    if (!/^[\u3041-\u3096ー]+$/.test(kana)) return null;
    const body = kana.replace(/ー+$/, "");
    const lastCh = body[body.length - 1];
    const first = kana[0];
    if (!lastCh || SMALL_KANA.test(first) || first === "ん" || first === "ー") return null;
    const shownLast = word.replace(/ー+$/, "").slice(-1);
    return { first, last: lastCh === "ん" || SMALL_KANA.test(lastCh) ? null : lastCh, shownLast };
  }
  const low = lower(word, lang);
  const g = graphemesOf(low);
  if (g.length < 2 || g.length > 10) return null;
  const shownG = graphemesOf(word);
  // A letter of two or three (longest first) at either end is that one letter.
  const multi = multiLetters(lang);
  const head = multi.find((m) => low.startsWith(m));
  const tail = multi.find((m) => low.endsWith(m) && low.length > m.length);
  let last = tail ?? g[g.length - 1];
  if (lang === "el" && last === "ς") last = "σ";
  return { first: head ?? g[0], last, shownLast: tail ? word.slice(word.length - tail.length) : shownG[shownG.length - 1] };
}
const MULTI = new Map<string, string[]>();
/** The letters of `lang`'s alphabet written with more than one character, in lower case, longest first. */
function multiLetters(lang: string): string[] {
  let m = MULTI.get(lang);
  if (!m) {
    m = (alphabetFor(lang) ?? []).filter((x) => [...x].length > 1).map((x) => lower(x, lang)).sort((a, b) => b.length - a.length);
    MULTI.set(lang, m);
  }
  return m;
}

export type OtherChainWord = ChainWord & { first: string; last: string | null; shownLast: string };
const OTHER_POOLS = new Map<string, OtherChainWord[]>();
/** The bank's words of `lang` that can be in a chain (after its bank is registered). */
function otherPool(lang: string): OtherChainWord[] {
  const hit = OTHER_POOLS.get(lang);
  if (hit) return hit;
  const seen = new Set<string>();
  const out: OtherChainWord[] = [];
  if (!NO_CHAIN.has(lang)) {
    for (const x of soundBankWords(lang)) {
      const ends = chainEnds(x.w, lang);
      if (!ends || !x.en || seen.has(x.w)) continue;
      seen.add(x.w);
      out.push({ w: x.w, nq: x.nq || x.w, en: x.en, d: x.d || 1, ...ends });
    }
  }
  if (out.length) OTHER_POOLS.set(lang, out);
  return out;
}

/** The link of another language: the letter it ends with, as shown, and the letter the next word starts with. */
export type OtherChainLink = ChainLink & { shownLast: string };

/**
 * A chain of `n` links in `lang` (not Hebrew). Each right word starts with
 * the letter the word before ends with and leaves a way on; the two wrong
 * ones start with other letters, one of them, when there is one, with the
 * letter the word on screen STARTS with (a child who looks at the wrong end
 * of the word meets it). The youngest play the bank's first words when those
 * are enough for a chain.
 */
export function makeOtherChain(lang: string, n: number, band: Band | null | undefined, rand: () => number = Math.random): OtherChainLink[] {
  const all = otherPool(lang);
  const maxD = band === "pre1" || band === "g12" ? 2 : band === "g34" ? 3 : 4;
  const mix = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  for (const words of [all.filter((x) => x.d <= maxD), all]) {
    const byFirst = new Map<string, OtherChainWord[]>();
    for (const x of words) byFirst.set(x.first, [...(byFirst.get(x.first) ?? []), x]);
    for (let attempt = 0; attempt < 200; attempt++) {
      const used = new Set<string>();
      const ways = (x: OtherChainWord) => (x.last ? (byFirst.get(x.last) ?? []).filter((y) => !used.has(y.w)).length : 0);
      let cur = mix(words.filter((x) => x.last && (byFirst.get(x.last) ?? []).some((y) => y.w !== x.w)))[0];
      if (!cur) break;
      used.add(cur.w);
      const links: OtherChainLink[] = [];
      while (links.length < n && cur.last) {
        // Never a word that ends the game (a Japanese word ending in ん): it is offered only as a wrong one.
        const right = mix((byFirst.get(cur.last) ?? []).filter((y) => !used.has(y.w) && y.last !== null));
        if (!right.length) break;
        // A word that goes on comes first, so the chain can reach its length (and the chain never
        // ends on a word that could not go on, such as a Japanese word ending in ん, when another fits).
        const goesOn = (y: OtherChainWord) => { const k = ways(y); return k >= 2 ? 2 : k; };
        right.sort((a, b) => goesOn(b) - goesOn(a));
        const next = right[0];
        used.add(next.w);
        const others = words.filter((y) => y.first !== cur!.last && !used.has(y.w) && y.w !== cur!.w);
        const wrong: OtherChainWord[] = [];
        const lookAtStart = mix(others.filter((y) => y.first === cur!.first))[0];
        if (lookAtStart) wrong.push(lookAtStart);
        for (const y of mix(others)) { if (wrong.length >= 2) break; if (!wrong.some((z) => z.first === y.first)) wrong.push(y); }
        if (wrong.length < 2) break;
        const options = mix([next, ...wrong]);
        links.push({ from: cur, last: cur.last, first: cur.last, shownLast: cur.shownLast, options, correct: options.indexOf(next) });
        cur = next;
      }
      if (links.length === n) return links;
    }
  }
  return [];
}

/** A small fixed-seed random source (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const CHAIN_OK = new Map<string, boolean>();
/** A word chain plays in `lang` (Hebrew always; another language after its bank is registered, when chains of `n` build). */
export function hasOtherChain(lang: string, n: number): boolean {
  if (lang === "he") return true;
  let v = CHAIN_OK.get(lang);
  if (v === undefined) {
    // Twenty chains in a row (fixed seeds, so the answer is the same on every visit), for the youngest
    // and for everyone: a language that cannot always build one stays closed.
    v = otherPool(lang).length > 0 && [...Array(20)].every((_, i) => makeOtherChain(lang, n, i % 2 ? "g12" : null, seeded(i + 1)).length === n);
    if (otherPool(lang).length > 0) CHAIN_OK.set(lang, v);
  }
  return v;
}
