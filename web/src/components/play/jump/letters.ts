/**
 * "קופצים לאותיות" (Letter Jump), 2026-12-27: Uriya's idea ("סופר מריו
 * אותיות"), the letters door of Word Jump. The word is spelled on the road:
 * every row of blocks holds the next letter and two others, and the player
 * hits the letters of the word in order.
 *
 * The other two letters on a row are a letter that sounds or looks like the
 * right one when there is such a letter (כ or ק, ט or ת, the final ם or מ at
 * the end of a word; c or k, e or i), and one letter of the same alphabet.
 * That is where children slip in spelling, so that is what the row asks.
 */
import type { PlayWord } from "@/lib/play-engine";
import { graphemes } from "@/lib/puzzles/word-search";
import type { JumpRound } from "./engine";

/** Niqqud, cantillation and Arabic short vowels: a letter block shows the bare letter. */
const MARKS = /[\u0591-\u05C7\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const SCRIPTS = ["Latin", "Cyrillic", "Greek", "Hebrew", "Arabic", "Devanagari", "Bengali", "Thai", "Ethiopic"] as const;
type Script = (typeof SCRIPTS)[number];
const SCRIPT_RE: Record<Script, RegExp> = {
  Latin: /\p{Script=Latin}/u, Cyrillic: /\p{Script=Cyrillic}/u, Greek: /\p{Script=Greek}/u,
  Hebrew: /\p{Script=Hebrew}/u, Arabic: /\p{Script=Arabic}/u, Devanagari: /\p{Script=Devanagari}/u,
  Bengali: /\p{Script=Bengali}/u, Thai: /\p{Script=Thai}/u, Ethiopic: /\p{Script=Ethiopic}/u,
};
/** Scripts with capital letters: the letters are compared in small letters. */
const CASED = new Set<Script>(["Latin", "Cyrillic", "Greek"]);

/** A word's letters as the blocks show them: no niqqud, one grapheme each. */
export function lettersOf(word: string): string[] {
  return graphemes(word.normalize("NFC").replace(MARKS, ""));
}

function scriptOf(letters: string[]): Script | null {
  const sc = SCRIPTS.find((k) => SCRIPT_RE[k].test(letters[0]));
  if (!sc) return null;
  // Every grapheme is a letter of that one script (no spaces, hyphens, apostrophes or digits).
  return letters.every((g) => /^\p{L}[\p{L}\p{M}]*$/u.test(g) && SCRIPT_RE[sc].test(g)) ? sc : null;
}

const ALPHABET: Partial<Record<Script, string>> = {
  Hebrew: "אבגדהוזחטיכלמנסעפצקרשת",
  Latin: "abcdefghijklmnopqrstuvwxyz",
  Cyrillic: "абвгдежзийклмнопрстуфхцчшщыэюя",
  Arabic: "ابتثجحخدذرزسشصضطظعغفقكلمنهوي",
  Greek: "αβγδεζηθικλμνξοπρστυφχψω",
};
const HE_FINAL: Record<string, string> = { כ: "ך", מ: "ם", נ: "ן", פ: "ף", צ: "ץ" };
const HE_REGULAR: Record<string, string> = Object.fromEntries(Object.entries(HE_FINAL).map(([a, b]) => [b, a]));
const HE_FINALS = Object.values(HE_FINAL);

/** Letters that sound or look alike, where spelling slips. */
const ALIKE: Partial<Record<Script, Record<string, string>>> = {
  Hebrew: { א: "ע", ע: "א", ט: "ת", ת: "ט", כ: "קח", ק: "כ", ח: "כ", ס: "ש", ש: "ס", ב: "ו", ו: "בי", י: "ו", ה: "א", ד: "ר", ר: "ד", ג: "נ", נ: "ג" },
  Latin: { c: "ks", k: "cq", s: "cz", z: "s", q: "k", i: "ey", e: "ia", y: "i", a: "eo", o: "ua", u: "o", f: "v", v: "fw", w: "v", g: "j", j: "g", b: "pd", p: "b", d: "tb", t: "d", m: "n", n: "m", x: "z", h: "n", l: "i", r: "l" },
  Cyrillic: { а: "о", о: "а", е: "иэ", и: "еы", ы: "и", э: "е", б: "п", п: "б", в: "ф", ф: "в", г: "к", к: "г", д: "т", т: "д", ж: "ш", ш: "жщ", з: "с", с: "з", щ: "ш", ь: "ъ", ъ: "ь", ю: "у", у: "ю", я: "а", й: "и" },
  Arabic: { ت: "ط", ط: "ت", س: "صث", ص: "س", ث: "س", د: "ض", ض: "دظ", ظ: "ضذ", ذ: "زظ", ز: "ذ", ه: "حة", ح: "هخ", خ: "ح", ك: "ق", ق: "ك", ا: "أى", ى: "ي", ي: "ى", ة: "ته", ع: "أ", أ: "ع" },
  Greek: { ο: "ω", ω: "ο", ι: "ηυ", η: "ι", υ: "ι", ε: "α", α: "ε" },
};

const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const pick = <T,>(a: T[]): T | undefined => a[Math.floor(Math.random() * a.length)];
const isUpper = (g: string) => g !== g.toLowerCase() && g === g.toUpperCase();

export type LetterWord = { word: string; letters: string[]; meaning: string; full: string; lang: string; rtl: boolean };
/** One row of letter blocks: which word and which of its letters it asks. */
export type LetterStep = JumpRound & { wi: number; li: number };

/** `count` words to spell: one word each, short enough for a run, all letters of one script. */
export function buildLetterWords(pool: PlayWord[], count: number, kid: boolean, young: boolean, langOf: (w: string) => string): LetterWord[] {
  const [minL, maxL] = young ? [2, 4] : [3, 7];
  const seen = new Set<string>();
  const out: LetterWord[] = [];
  for (const p of shuffle(pool)) {
    if (out.length >= count) break;
    const word = p.word?.trim();
    if (!word || !p.meaning || /\s/.test(word)) continue;
    const letters = lettersOf(word);
    if (letters.length < minL || letters.length > maxL) continue;
    const sc = scriptOf(letters);
    if (!sc) continue;
    const bare = letters.join("");
    const key = bare.toLowerCase();
    if (seen.has(key)) continue;
    const meaning = kid && p.simple ? p.simple : p.meaning;
    // A definition that holds the word spells it out.
    if (meaning.includes(word) || meaning.includes(bare) || p.meaning.includes(bare)) continue;
    seen.add(key);
    out.push({ word: bare, letters, meaning, full: p.meaning, lang: p.language || langOf(word), rtl: sc === "Hebrew" || sc === "Arabic" });
  }
  return out;
}

/** The rows of the run: one row per letter, the right letter and two others. A word
 *  whose letters cannot all get a row is left out, so `words` may come back shorter. */
export function buildLetterSteps(input: LetterWord[]): { words: LetterWord[]; steps: LetterStep[] } {
  // The letters each language offers: its script's alphabet and the letters of its words
  // here (an English word gets no German ß, a Hebrew word no Yiddish letter).
  const pools = new Map<string, Set<string>>();
  const poolKey = (w: LetterWord, sc: Script) => `${sc}:${w.lang}`;
  for (const w of input) {
    const sc = scriptOf(w.letters)!;
    const key = poolKey(w, sc);
    const set = pools.get(key) ?? new Set<string>([...(ALPHABET[sc] ?? "")]);
    for (const g of w.letters) set.add(CASED.has(sc) ? g.toLowerCase() : g);
    pools.set(key, set);
  }
  const words: LetterWord[] = [];
  const steps: LetterStep[] = [];
  for (const w of input) {
    const wi = words.length;
    const sc = scriptOf(w.letters)!;
    const all = [...(pools.get(poolKey(w, sc)) ?? [])];
    const rows: LetterStep[] = [];
    w.letters.forEach((right, li) => {
      const last = li === w.letters.length - 1;
      const low = CASED.has(sc) ? right.toLowerCase() : right;
      const taken = new Set([low]);
      const others: string[] = [];
      const add = (g: string | undefined) => { if (g && !taken.has(g)) { taken.add(g); others.push(g); } };
      if (sc === "Hebrew" && HE_REGULAR[right]) {
        // A final letter at the end of the word: its regular form and another final letter.
        add(HE_REGULAR[right]);
        add(pick(HE_FINALS.filter((f) => f !== right)));
      } else {
        const alike = [...(ALIKE[sc]?.[low] ?? "")].filter((g) => !(sc === "Hebrew" && HE_FINALS.includes(g)));
        add(pick(alike));
        // A Hebrew letter in the middle of the word that has a final form: sometimes that form.
        if (sc === "Hebrew" && !last && HE_FINAL[right] && Math.random() < 0.5) add(HE_FINAL[right]);
      }
      const rest = all.filter((g) => !taken.has(g) && !(sc === "Hebrew" && HE_FINALS.includes(g)));
      while (others.length < 2 && rest.length) add(rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
      if (others.length < 2) return;
      // A capital letter (a German noun, a name) asks among capital letters.
      const shown = isUpper(right) ? others.map((g) => (g.toUpperCase().length === g.length ? g.toUpperCase() : g)) : others;
      const options = shuffle([right, ...shown.slice(0, 2)]);
      rows.push({
        meaning: "",
        options,
        correct: options.indexOf(right),
        // The first letter of a word comes after time to read the definition; the next ones come quickly.
        lead: li === 0 ? (wi === 0 ? 1000 : 940) : 280,
        hazards: li === 0 ? undefined : 0,
        tier: wi,
        wi,
        li,
      });
    });
    if (rows.length === w.letters.length) { words.push(w); steps.push(...rows); }
  }
  return { words, steps };
}
