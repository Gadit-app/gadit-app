"use client";

/**
 * play-engine — shared logic for the five Word Games.
 *
 * Data source: notebook entries hydrated with the offline IDB cache.
 * Notebook gives us (word, language, short meaning); IDB gives us full
 * meanings + examples. Games that need examples (fill-blank) only run
 * on entries we managed to hydrate.
 *
 * Anti-OpenAI: every game generates its questions client-side from
 * already-paid-for data. Zero per-play API cost.
 */

import { getCachedWord } from "@/lib/offline-db";
import { graphemes } from "@/lib/puzzles/word-search";
import { looksLikeCp1255Hebrew } from "@/lib/define-guard";
import type { WordResult } from "@/components/design/result";

export type GameId =
  | "quiz"
  | "flashcards" // Word cards: say the word in the other language, flip to check
  | "flashdefs"  // Definition cards: word on the front, flip for the meaning
  | "truefalse"  // True or false: does this meaning belong to this word?
  | "fillblank"
  | "context"    // Context Detective: a short story with 2 or 3 blanks, written for the word set
  | "scramble"   // Build a sentence: an example sentence of a notebook word, its words shuffled (2026-12-12)
  | "connect"    // Connectives (מילות קישור), Hebrew bank by grade band (2026-12-12)
  | "opposites"  // Opposites and synonyms (מילים מנוגדות ונרדפות), Hebrew bank by grade band (2026-12-12)
  | "antonyms"   // Opposites alone (מילים מנוגדות), the same bank (2026-12-15)
  | "jump"       // Word Jump (קופצים למילה): run, jump and hit the block of the right word (2026-12-15, Hodaya's idea)
  | "jumpletters" // Letter Jump (קופצים לאותיות): the same road, spell the word by hitting its letters in order (2026-12-27, Uriya's idea)
  | "puzzle" // Puzzle (פאזל): a jigsaw of syllables, letters, sentence words or word-definition pairs that uncovers the word's picture (2026-12-30, Shilat's idea)
  | "synonyms"   // Synonyms alone (מילים נרדפות), the same bank (2026-12-15)
  | "forms"      // Word forms (צורות המילה), Hebrew bank by grade band (2026-12-12)
  | "riddles"    // Who am I? (מי אני?): first-person riddles from the notebook's definitions (2026-12-12)
  | "sounds"     // Sound games before reading (משחקי צלילים): first sound, last sound, rhyme, syllables (2026-12-13)
  | "oddone"     // Odd one out (מה לא שייך?), pictures, then name the group (2026-12-13)
  | "ladder"     // The reading ladder (מדרגות קריאה) by vowel stage (2026-12-13)
  | "mysentence" // My own sentence (משפט משלי): write a sentence with a notebook word, get a warm hint (2026-12-13)
  | "abc"        // Alphabet order (סדר האלף-בית): after, before, between, and putting letters in order (2026-12-13)
  | "guide"      // Guide words (מילים מנחות): which word comes first in a dictionary, and on which page (2026-12-13)
  | "dagesh"     // A strong or a weak letter (דגושה או רפויה?): בּ or ב, כּ or כ, פּ or פ, by ear (2026-12-13)
  | "numspan"    // Repeat the numbers (חוזרים על המספרים): the course's duplication check and number practice (2026-12-16)
  | "nonsense"   // Made-up words (מילים מומצאות): hear words with no meaning, say them, find what was heard (2026-12-16)
  | "snatch"     // The snatch game (משחק החטיפות): snatch the card a line describes before Gadit does (2026-12-16)
  | "hearbuild"  // Hear and build the sentence (שומעים ובונים את המשפט): a sentence heard once, then built (2026-12-16)
  | "echo"       // Remember the sequence (זוכרים את הרצף): repeat a growing sequence of sounds or syllables (2026-12-13)
  | "fullspell"  // From niqqud to full spelling (מניקוד לכתיב מלא): a pointed word and how it is written without niqqud (2026-12-14)
  | "storyorder" // A story in order (סיפור ברצף): a short story's sentences back in order (2026-12-14)
  | "groups"     // Sort into groups (מיון לקבוצות): each word into its basket (2026-12-14)
  | "chain"      // A word chain (שרשרת מילים): each word starts with the last letter of the one before (2026-12-14)
  | "transsearch" // The translation word search (תפזורת תרגום): the list in Hebrew, the grid in English (2026-12-14)
  | "memory"
  | "anagram"
  | "speed"
  | "letters"   // The letter and its sound: what a letter, a sound and niqqud are; each letter with an anchor word (no notebook)
  | "letterpairs" // Letter memory: print and script letters, regular and final, each card says its name (no notebook)
  | "vowels"    // The sound of the vowel signs: one vowel at a time, by ear first (no notebook)
  | "wheel"     // The Letter Wheel: two wheels land on a letter and a vowel sign, said out loud (no notebook)
  | "syllables" // Reading in syllables: sound out a Hebrew bank word stone by stone (no notebook)
  | "wordsearch" // Word search: the practice words hidden in a letter grid (bank fallback)
  | "crossword"  // Crossword: the practice words crossing, meanings and pictures as clues
  | "arrowword"  // Arrowword: a crossword with the clues inside the grid, newspaper style
  // ─── Curated-content games (no notebook dependency) ─────────
  // These run on hand-picked content from web/src/lib/play-content/
  // rather than the user's notebook. Always enabled — never gated on
  // pool size — because the content ships with the app.
  | "twin"      // Twin Trap: confusable word pairs (effect/affect, lay/lie)
  | "time"      // Time Traveler: pick the modern word whose meaning has drifted
  | "passport"  // Word Passport: guess the origin language of an English word
  | "friends"   // False Friends: real cognate or cross-language trap?
  | "root"      // Root Rush: tap the 3 words that share a Latin/Greek root
  | "shade"     // Shade Slider: order 5 synonyms from mildest to strongest
  | "build"     // Build-a-Word: assemble prefix+root+suffix to match a clue
  | "idiom"     // Idiom Decoder: literal description → real idiom meaning
  | "lens"      // Meaning Lens: pick which sense a sentence uses
  | "artist";   // Etymology Artist: literal root translation → modern word

/** One entry the engine can build games from. `examples` is only present
 *  when we found a full IDB cache hit. */
export type PlayWord = {
  word: string;
  language: string;
  meaning: string;
  examples: string[];
  uiLang: string; // the UI lang the word was cached under, for IDB lookups
  /** The word whose picture to show, when the word itself is ambiguous. */
  picWord?: string;
  /** The stored "in simple words" explanation of the first meaning, when the offline cache has it. */
  simple?: string;
  /** The word with prefix letters as its examples write it (Hebrew בבית for
   *  בית), vetted by the caller. Fill-in blanks only the word and leaves the
   *  prefix in the sentence ("ב____"), 2026-11-16. */
  forms?: string[];
};

/** Notebook list shape returned by GET /api/notebook. */
type NotebookItem = {
  word: string;
  language: string;
  meaning: string;
};

/** Minimum entries needed per game for the menu to enable them.
 *  Curated-content games (twin, time) use 0 — they ship with their own
 *  content and don't depend on the notebook. */
export const MIN_WORDS_FOR_GAME: Record<GameId, number> = {
  letterpairs: 0,
  letters: 0,
  vowels: 0,
  wheel: 0,
  syllables: 0,
  wordsearch: 0,
  crossword: 0,
  arrowword: 0,
  quiz: 4,
  flashcards: 1,
  flashdefs: 1,
  truefalse: 2,
  fillblank: 4, // and we need examples, checked separately
  context: 4,   // words in one language; the stories are written for them
  scramble: 4,  // words with a usable example sentence, in one language
  connect: 0,   // its own bank
  opposites: 0, // its own bank
  antonyms: 0,  // the relations bank
  jump: 3,      // words with a definition; three on each row of blocks
  jumpletters: 2, // one-word entries of 3 to 7 letters (2 to 4 for the youngest)
  puzzle: 0,    // the Hebrew and English banks fill in
  synonyms: 0,  // the relations bank
  forms: 0,     // its own bank
  riddles: 4,   // words with a definition, in one language
  sounds: 0,    // its own bank
  oddone: 0,    // its own bank
  ladder: 0,    // its own bank
  mysentence: 4, // words with a definition, in one language
  abc: 0,       // computed in code
  guide: 0,     // its own bank
  dagesh: 0,    // its own bank
  echo: 0,      // its own tiles
  numspan: 0,   // recorded numbers
  nonsense: 0,  // its own bank
  snatch: 0,    // the question words; the child's words when there are four
  hearbuild: 4, // Hebrew words with a usable example sentence
  fullspell: 0, // its own bank
  storyorder: 0, // its own bank
  groups: 0,    // its own bank
  chain: 0,     // computed from the picture words
  transsearch: 0, // the English bank
  memory: 4,
  anagram: 1,
  speed: 4,
  twin: 0,
  time: 0,
  passport: 0,
  friends: 0,
  root: 0,
  shade: 0,
  build: 0,
  idiom: 0,
  lens: 0,
  artist: 0,
};

/** How many rounds per session. Curated games pick from their content
 *  pool; notebook games scale down if the pool is smaller. */
export const SESSION_SIZE: Record<GameId, number> = {
  letterpairs: 3,
  letters: 8,
  vowels: 11,
  wheel: 10,
  syllables: 6,
  wordsearch: 8,
  crossword: 8,
  arrowword: 8,
  quiz: 5,
  flashcards: 10,
  flashdefs: 10,
  truefalse: 10,
  fillblank: 5,
  context: 3,   // 3 stories, each with 2 or 3 blanks
  scramble: 6,  // 6 sentences, one per word
  connect: 8,   // 8 sentences
  opposites: 8, // 4 opposites and 4 synonyms
  antonyms: 8,  // 8 opposites
  jump: 8,      // 8 rows of word blocks
  jumpletters: 5, // 5 words, a row of letter blocks for each letter
  puzzle: 4,    // 4 puzzles (3 boards in the pairs door)
  synonyms: 8,  // 8 synonyms
  forms: 8,     // 8 sentences
  riddles: 6,   // 6 riddles
  sounds: 6,    // 6 rounds of the chosen game
  oddone: 6,    // 6 rounds
  ladder: 13,   // 6 words, 4 sentences, a story with 2 questions
  mysentence: 4, // 4 words
  abc: 10,      // 3 after, 3 before, 2 between, 2 putting in order
  guide: 9,     // 5 which first, 3 guide-word pages, 1 putting in order
  dagesh: 8,    // 8 words, about half strong and half weak
  echo: 20,     // the longest sequence
  numspan: 10,  // practice rounds (the check has its own length)
  nonsense: 8,  // 8 rounds
  snatch: 12,   // 3 boards of 4 cards
  hearbuild: 6, // 6 sentences
  fullspell: 8, // 8 words
  storyorder: 3, // 3 stories
  groups: 2,    // 2 sorts
  chain: 8,     // 8 links
  transsearch: 1, // one grid
  memory: 4, // 4 pairs = 8 cards
  anagram: 5,
  speed: 999, // continuous until timer
  twin: 8,   // 8 confusable rounds keeps the session under 2 minutes
  time: 6,   // 6 etymology shifts; each reveal slows the pace naturally
  passport: 6, // 6 origin guesses; each reveal is a story
  friends: 7,  // 7 binary picks; faster mechanic so we can fit more
  root: 5,     // 5 root families; each round = 3 correct + revealed distractors
  shade: 5,    // 5 ladders; ordering 5 cards each is slower than tap-once games
  build: 6,    // 6 morpheme assemblies; reveal-then-advance loop
  idiom: 6,    // 6 idioms; the literal description is the reveal hook
  lens: 6,     // 6 polysemy disambiguations; standard 4-choice
  artist: 6,   // 6 literal-translations; standard 4-choice
};

// ─── Direction helpers for per-language curated content ─────────

/** Returns the text direction for content rendered in the given language.
 *  Used by the curated games so Hebrew/Arabic rounds render RTL while
 *  Latin-script rounds render LTR. Components pass the `contentLang`
 *  (returned from each picker) here, not the UI lang — they only differ
 *  when we fall back to English content. */
export function dirForLang(lang: string): "rtl" | "ltr" {
  return lang === "he" || lang === "ar" || lang === "fa" ? "rtl" : "ltr";
}

// ─── Random utilities ──────────────────────────────────────────

export function shuffle<T>(arr: readonly T[]): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function sample<T>(arr: readonly T[], n: number): T[] {
  return shuffle(arr).slice(0, n);
}

export function pickOne<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ─── Hydrate notebook entries with IDB ──────────────────────────

/**
 * Load notebook + hydrate each entry with the offline cache.
 *
 * Returns the pool with `examples: []` for entries we couldn't hydrate;
 * fill-blank filters those out at game start. A second pass via
 * `hydrateExamples` can fill in some of those gaps from the Firestore
 * popular-words cache without ever calling OpenAI.
 */
export async function loadPlayWords(
  idToken: string,
  uiLang: string,
): Promise<PlayWord[]> {
  const res = await fetch("/api/notebook", {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) throw new Error(`notebook fetch failed: ${res.status}`);
  const data = (await res.json()) as { items: NotebookItem[] };
  const items = data.items ?? [];

  const hydrated = await Promise.all(
    items.map(async (it): Promise<PlayWord> => {
      const cached = await getCachedWord(uiLang, it.word);
      const result = cached?.result as WordResult | undefined;
      const allExamples = (result?.meanings ?? [])
        .flatMap((m) => m.examples ?? [])
        .filter((s) => typeof s === "string" && s.trim().length > 4);
      return {
        word: it.word,
        language: it.language,
        meaning: it.meaning,
        examples: allExamples,
        uiLang,
        simple: result?.meanings?.[0]?.kidsExplanation?.explanation?.trim() || undefined,
      };
    }),
  );

  // Entries with an empty word or meaning can't participate in any
  // game — drop them at the source instead of guarding every builder.
  // QA 2026-07-03.
  // A garbled meaning (Hebrew read through the wrong code page) never
  // reaches a game card (2026-10-09).
  const usable = hydrated.filter((p) => p.word.trim().length > 0 && p.meaning.trim().length > 0 && !looksLikeCp1255Hebrew(p.meaning) && !isJunkEntry(p));
  return meaningsInUiLang(usable, uiLang);
}

/**
 * A notebook entry that is not a word never becomes a question (Gadi
 * 2026-10-11, Dean's duel: "Abcdefghijklmnopqrstuvwxyz" with a "not a
 * recognized word" meaning, and an emoji saved as a word).
 */
const NOT_A_WORD = /(not a (recognized|real|valid|known|recognised) (english )?word|is not a word|not an? (actual|real) word|appears to be a (sequence|string|random)|no (known|clear) meaning|אינ(ה|נה) מילה|לא מילה (מוכרת|קיימת|אמיתית)|אינה מוכרת כמילה|ليست كلمة|не является (словом|реальным словом))/i;
export function isJunkEntry(p: Pick<PlayWord, "word" | "meaning">): boolean {
  const w = p.word.trim();
  if (!/\p{L}/u.test(w)) return true; // emoji, digits, punctuation only
  if (/abcdefghij|אבגדהוזחט|абвгдеёжз/i.test(w.replace(/\s+/g, ""))) return true; // an alphabet
  return NOT_A_WORD.test(p.meaning);
}

/** The script each UI language writes in (Latin when not listed). */
const UI_SCRIPT: Record<string, RegExp> = {
  he: /\p{Script=Hebrew}/u, ar: /\p{Script=Arabic}/u, fa: /\p{Script=Arabic}/u,
  ru: /\p{Script=Cyrillic}/u, uk: /\p{Script=Cyrillic}/u, el: /\p{Script=Greek}/u,
  hi: /\p{Script=Devanagari}/u, am: /\p{Script=Ethiopic}/u, bn: /\p{Script=Bengali}/u,
  th: /\p{Script=Thai}/u, ko: /\p{Script=Hangul}/u, ja: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]/u,
  "zh-CN": /\p{Script=Han}/u, "zh-TW": /\p{Script=Han}/u,
};
/** True when most letters of `text` are in the UI language's script. */
export function meaningFitsUi(text: string, uiLang: string): boolean {
  const letters = [...text].filter((ch) => /\p{L}/u.test(ch));
  if (letters.length === 0) return true;
  const re = UI_SCRIPT[uiLang] ?? /\p{Script=Latin}/u;
  return letters.filter((ch) => re.test(ch)).length / letters.length >= 0.6;
}

/**
 * Every meaning in the language the player plays in (Gadi 2026-10-11: an
 * English-UI child got a Hebrew definition with English answers). The
 * notebook keeps the meaning in the language the word was SAVED under;
 * those that don't fit are fetched in the UI language (cache first, a
 * short definition made once otherwise), and a word without one is left
 * out of the games rather than mixing languages.
 */
async function meaningsInUiLang(pool: PlayWord[], uiLang: string): Promise<PlayWord[]> {
  const off = pool.filter((p) => !meaningFitsUi(p.meaning, uiLang)).slice(0, 60);
  if (off.length === 0) return pool;
  const fixed = new Map<string, string>();
  const CHUNK = 8;
  for (let i = 0; i < off.length; i += CHUNK) {
    await Promise.all(off.slice(i, i + CHUNK).map(async (w) => {
      try {
        const res = await fetch(`/api/quick-define?word=${encodeURIComponent(w.word)}&lang=${encodeURIComponent(uiLang)}`);
        if (!res.ok) return;
        const d = (await res.json()) as { meaning?: string };
        const m = typeof d.meaning === "string" ? d.meaning.trim() : "";
        if (m && meaningFitsUi(m, uiLang)) fixed.set(w.word, m);
      } catch { /* left out below */ }
    }));
  }
  return pool.flatMap((p) => {
    if (meaningFitsUi(p.meaning, uiLang)) return [p];
    const m = fixed.get(p.word);
    // The old examples were in the other language too.
    return m ? [{ ...p, meaning: m, examples: p.examples.filter((x) => meaningFitsUi(x, uiLang) || meaningFitsUi(x, wordLangOf(p))) }] : [];
  });
}

/**
 * Second-pass hydration via /api/quick-define for entries that didn't
 * have a local IDB cache hit. This is the main path that unlocks the
 * Fill-the-blank game for users who came via the popular-words pack
 * (their entries are in Firestore cache but never made it into IDB).
 *
 * - Read-only call against the Firestore `cache` collection — no OpenAI.
 * - Capped at TARGET hydrated entries so we don't fan out 500 calls for
 *   a freshly-loaded popular pack.
 * - Skips entries that already have examples.
 * - Best-effort: any individual fetch failure just leaves that entry
 *   alone; the surrounding game logic already handles examples=[].
 *
 * Call site: PlayClient kicks this off after the first paint so the
 * menu shows immediately, then fill-blank unlocks when the pool updates.
 */
const TARGET_HYDRATED = 16;

export async function hydrateExamples(pool: PlayWord[]): Promise<PlayWord[]> {
  const alreadyHydrated = pool.filter((p) => p.examples.length > 0).length;
  if (alreadyHydrated >= TARGET_HYDRATED) return pool;
  const needed = TARGET_HYDRATED - alreadyHydrated;

  const missing = pool.filter((p) => p.examples.length === 0).slice(0, needed * 2);
  if (missing.length === 0) return pool;

  const wordToExample = new Map<string, string>();
  const CHUNK = 8;
  for (let i = 0; i < missing.length && wordToExample.size < needed; i += CHUNK) {
    const slice = missing.slice(i, i + CHUNK);
    const results = await Promise.all(
      slice.map(async (w) => {
        try {
          const url = `/api/quick-define?word=${encodeURIComponent(w.word)}&lang=${encodeURIComponent(w.uiLang)}`;
          const res = await fetch(url);
          if (!res.ok) return null;
          const data = (await res.json()) as { example?: string };
          const ex = typeof data.example === "string" ? data.example.trim() : "";
          return ex.length > 4 ? { word: w.word, example: ex } : null;
        } catch {
          return null;
        }
      }),
    );
    results.filter(Boolean).forEach((r) => wordToExample.set(r!.word, r!.example));
  }

  if (wordToExample.size === 0) return pool;
  return pool.map((p) => {
    if (p.examples.length > 0) return p;
    const ex = wordToExample.get(p.word);
    return ex ? { ...p, examples: [ex] } : p;
  });
}

// ─── Quiz: definition match (bidirectional) ─────────────────────

export type QuizQuestion = {
  prompt: string; // either the word (→ pick meaning) or the meaning (→ pick word)
  promptKind: "word" | "meaning";
  options: string[]; // 4 strings, one is correct
  correctIdx: number;
  word: PlayWord; // for the "you missed these" recap
};

/**
 * Script family of the first alphabetic character in a string. Used to
 * filter distractors so a Hebrew notebook target never gets an English
 * distractor mixed into its answer options (which would let a player
 * eliminate wrong answers on script alone). Gadi 2026-06-29 on his
 * mixed-language notebook: word "דרך" showed one option in English.
 */
type Script = "hebrew" | "arabic" | "cyrillic" | "devanagari" | "cjk" | "latin" | "greek" | "hangul" | "thai" | "bengali" | "ethiopic" | "unknown";

function scriptOfChar(c: number): Script | null {
  if (c >= 0x0590 && c <= 0x05FF) return "hebrew";
  if ((c >= 0x0600 && c <= 0x06FF) || (c >= 0xFB50 && c <= 0xFDFF) || (c >= 0xFE70 && c <= 0xFEFF)) return "arabic";
  if (c >= 0x0400 && c <= 0x052F) return "cyrillic";
  if (c >= 0x0900 && c <= 0x097F) return "devanagari";
  if ((c >= 0x3040 && c <= 0x309F) || (c >= 0x30A0 && c <= 0x30FF) || (c >= 0x3400 && c <= 0x4DBF) || (c >= 0x4E00 && c <= 0x9FFF) || (c >= 0xF900 && c <= 0xFAFF)) return "cjk";
  // The scripts of the other interface languages (2026-12-24: Greek and
  // Japanese sentences were all dropped, so Build a sentence and Fill the
  // blank had no round in Greek, Korean, Thai, Bengali or Amharic).
  if ((c >= 0x0370 && c <= 0x03FF) || (c >= 0x1F00 && c <= 0x1FFF)) return "greek";
  if ((c >= 0xAC00 && c <= 0xD7AF) || (c >= 0x1100 && c <= 0x11FF) || (c >= 0x3130 && c <= 0x318F)) return "hangul";
  if (c >= 0x0E00 && c <= 0x0E7F) return "thai";
  if (c >= 0x0980 && c <= 0x09FF) return "bengali";
  if (c >= 0x1200 && c <= 0x139F) return "ethiopic";
  // Latin: basic Latin letters + Latin Supplement + Extended A/B
  // (covers phonetic marks, IPA symbols, historical Latin-derived
  // scripts). 0x0250–0x02AF was missing in v1 and let words with
  // phonetic marks classify as unknown, which then leaked past the
  // distractor script filter. Audit 2026-07-03.
  if (
    (c >= 0x0041 && c <= 0x005A) ||
    (c >= 0x0061 && c <= 0x007A) ||
    (c >= 0x00C0 && c <= 0x024F) ||
    (c >= 0x0250 && c <= 0x02AF) ||
    (c >= 0x1E00 && c <= 0x1EFF)
  ) return "latin";
  return null;
}

/** Script of the FIRST alphabetic character. Right for single words. */
function scriptOf(s: string): Script {
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c === undefined) continue;
    const sc = scriptOfChar(c);
    if (sc) return sc;
  }
  return "unknown";
}

/** Language of a word, for the games' "words in" filter (Gadi 2026-10-09:
 *  Hebrew UI showed English rounds). The letters decide the script; the
 *  notebook's language field (an English name, a code like "he", or once
 *  "עברית") only picks among languages that share a script. Returns an
 *  ISO code ("he", "en", "ar"...). */
const LANG_FIELD_CODE: Record<string, string> = {
  hebrew: "he", "עברית": "he", english: "en", arabic: "ar", russian: "ru", ukrainian: "uk", spanish: "es",
  portuguese: "pt", french: "fr", german: "de", italian: "it", dutch: "nl", polish: "pl", czech: "cs",
  slovak: "sk", turkish: "tr", persian: "fa", hindi: "hi", japanese: "ja", chinese: "zh", korean: "ko",
  greek: "el", yiddish: "yi", zulu: "zu", tswana: "tn", afrikaans: "af", swahili: "sw", indonesian: "id",
  vietnamese: "vi", filipino: "fil", danish: "da", hungarian: "hu", xhosa: "xh", isixhosa: "xh", sepedi: "nso", "northern sotho": "nso", setswana: "tn", sesotho: "st", "southern sotho": "st", tsonga: "ts", xitsonga: "ts", swati: "ss", siswati: "ss", venda: "ve", tshivenda: "ve", ndebele: "nr", isindebele: "nr", amharic: "am", thai: "th", bengali: "bn",
};
const SCRIPT_DEFAULT: Partial<Record<Script, string>> = { hebrew: "he", arabic: "ar", cyrillic: "ru", devanagari: "hi", cjk: "ja", latin: "en", greek: "el", hangul: "ko", thai: "th", bengali: "bn", ethiopic: "am" };
const SCRIPT_OF_CODE: Record<string, Script> = {
  he: "hebrew", yi: "hebrew", ar: "arabic", fa: "arabic", ru: "cyrillic", uk: "cyrillic", hi: "devanagari", ja: "cjk", zh: "cjk", ko: "hangul",
  "zh-CN": "cjk", "zh-TW": "cjk", el: "greek", th: "thai", bn: "bengali", am: "ethiopic",
};
export function wordLangOf(p: PlayWord): string {
  const field = (p.language || "").trim();
  // "zh-CN" / "zh-TW" (the starter words of the Chinese interfaces, 2026-12-24)
  // keep their region: dropped, Chinese words came out as Japanese.
  const region = /^zh-(cn|tw)$/i.test(field) ? `zh-${field.slice(3).toUpperCase()}` : "";
  const code = LANG_FIELD_CODE[field.toLowerCase()] ?? (region || (field.length <= 3 ? field.toLowerCase() : ""));
  const sc = scriptOf(p.word);
  if (sc === "unknown") return code || "en";
  const codeScript = code ? (SCRIPT_OF_CODE[code] ?? "latin") : null;
  if (code && codeScript === sc) return code;
  return SCRIPT_DEFAULT[sc] ?? (code || "en");
}

/** Common English words that other Latin-script languages do not use as words. */
// (Left out on purpose: "to" is Polish/Czech/Slovak, "of" Dutch, "for", "her" and "have" Danish, "is" and "was" Dutch/Afrikaans.)
const EN_MARKERS = new Set(["the", "and", "that", "you", "are", "with", "this", "from", "they", "what", "which", "their", "there", "would", "were", "it", "she", "he", "his", "not", "but", "can", "when", "your"]);

/**
 * Language of a pasted text for the Reader (simplify, read-aloud, word taps).
 * The letters decide the script; within a script the screen language wins
 * (Gadi 2026-12-24: a French reader's French text was simplified in English,
 * because every Latin text counted as English). A Latin text in a Latin-script
 * screen language that is mostly common English words is English.
 */
export function textLangOf(text: string, ui: string): string {
  const sc = dominantScriptOf(text);
  if (sc === "unknown") return ui || "en";
  const uiScript = SCRIPT_OF_CODE[ui] ?? "latin";
  if (sc === "latin" && uiScript === "latin" && ui !== "en") {
    const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
    const en = words.filter((w) => EN_MARKERS.has(w)).length;
    return words.length >= 4 && en / words.length >= 0.08 ? "en" : ui;
  }
  if (uiScript === sc) return ui;
  if (sc === "cjk") return /[\u3040-\u30ff]/.test(text) ? "ja" : "zh-CN";
  return SCRIPT_DEFAULT[sc] ?? "en";
}

/** DOMINANT script of a whole string — counts every letter and returns
 *  the script with the most. Right for sentences, where the first word
 *  can be a Latin brand name inside an otherwise-Hebrew sentence (or
 *  vice versa). Used to keep Fill-Blank carrier sentences in the same
 *  language as the word being blanked. QA 2026-07-03. */
function dominantScriptOf(s: string): Script {
  const counts = new Map<Script, number>();
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c === undefined) continue;
    const sc = scriptOfChar(c);
    if (sc) counts.set(sc, (counts.get(sc) ?? 0) + 1);
  }
  let best: Script = "unknown";
  let bestCount = 0;
  for (const [sc, n] of counts) {
    if (n > bestCount) { best = sc; bestCount = n; }
  }
  return best;
}

export function buildQuizQuestions(
  pool: PlayWord[],
  count: number,
): QuizQuestion[] {
  // Only pick target words that have at least one same-script
  // neighbour. A one-word-in-Hebrew-and-everything-else-English notebook
  // shouldn't produce a Hebrew round with zero Hebrew distractors.
  const wordScriptCounts = new Map<string, number>();
  const meaningScriptCounts = new Map<string, number>();
  for (const p of pool) {
    const ws = scriptOf(p.word);
    const ms = scriptOf(p.meaning);
    wordScriptCounts.set(ws, (wordScriptCounts.get(ws) ?? 0) + 1);
    meaningScriptCounts.set(ms, (meaningScriptCounts.get(ms) ?? 0) + 1);
  }
  const eligible = pool.filter((p) => {
    const ws = wordScriptCounts.get(scriptOf(p.word)) ?? 0;
    const ms = meaningScriptCounts.get(scriptOf(p.meaning)) ?? 0;
    // ws/ms includes the target itself, so need ≥2 for at least one
    // same-script neighbour to serve as distractor.
    return ws >= 2 && ms >= 2;
  });
  const targetSource = eligible.length >= Math.min(count, 2) ? eligible : pool;
  // Oversample: rounds that end up with fewer than 2 options are
  // dropped below, so grab extras to keep the session at `count`
  // when the pool allows. QA 2026-07-03.
  const targets = sample(targetSource, count * 2);
  const questions: QuizQuestion[] = [];
  for (const target of targets) {
    if (questions.length >= count) break;
    const q = buildOneQuizQuestion(pool, target);
    if (q) questions.push(q);
  }
  return questions;
}

/** One round of True or false: the word with its own meaning, or with a
 *  meaning of another word in the same script (so the language alone never
 *  gives the answer away). 2026-10-09. */
export type TrueFalseRound = { word: PlayWord; shown: string; isTrue: boolean };

export function buildTrueFalseRounds(pool: PlayWord[], count: number): TrueFalseRound[] {
  const seen = new Set<string>();
  const usable = pool.filter((p) => {
    const k = p.word.trim().toLowerCase();
    if (!p.meaning.trim() || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const rounds: TrueFalseRound[] = [];
  for (const target of sample(usable, count)) {
    const decoys = usable.filter(
      (p) => p !== target && scriptOf(p.meaning) === scriptOf(target.meaning) && p.meaning.trim() !== target.meaning.trim(),
    );
    const isTrue = decoys.length === 0 || Math.random() < 0.5;
    rounds.push({ word: target, shown: isTrue ? target.meaning : sample(decoys, 1)[0].meaning, isTrue });
  }
  return rounds;
}

function buildOneQuizQuestion(pool: PlayWord[], target: PlayWord): QuizQuestion | null {
  // Alternate direction so users practice both ways within one session.
  const promptKind: "word" | "meaning" = Math.random() < 0.5 ? "word" : "meaning";
  const distractorField = promptKind === "word" ? "meaning" : "word";
  const correct =
    promptKind === "word" ? target.meaning : target.word;
  const targetScript = scriptOf(correct);
  // Only use distractors written in the same script as the correct
  // answer — otherwise a Hebrew answer with an English distractor is
  // trivially unpickable and breaks the game. Gadi 2026-06-29.
  const candidates = pool.filter((p) => p.word !== target.word);
  const sameScriptCandidates = candidates.filter(
    (p) => scriptOf(p[distractorField as keyof PlayWord] as string) === targetScript,
  );
  // Dedup by the distractor STRING (not the PlayWord object) so a
  // notebook with two entries that share a meaning ("run" and
  // "sprint" both meaning "to move fast") never produces a round
  // with duplicate visible options. Also dedup against the correct
  // answer itself. Audit 2026-07-03.
  const seen = new Set<string>([correct]);
  const uniqueSameScript: string[] = [];
  for (const p of sameScriptCandidates) {
    const v = p[distractorField as keyof PlayWord] as string;
    if (!seen.has(v)) {
      seen.add(v);
      uniqueSameScript.push(v);
    }
  }
  const desiredDistractors = Math.min(3, uniqueSameScript.length);
  // One-button rounds teach nothing — drop the round instead.
  // The caller oversamples targets to compensate. QA 2026-07-03.
  if (desiredDistractors < 1) return null;
  const distractors = sample(uniqueSameScript, desiredDistractors);
  const options = shuffle([correct, ...distractors]);
  return {
    prompt: promptKind === "word" ? target.word : target.meaning,
    promptKind,
    options,
    correctIdx: options.indexOf(correct),
    word: target,
  };
}

// ─── Fill the blank ─────────────────────────────────────────────

export type FillBlankQuestion = {
  sentence: string; // example with the word replaced by ___
  options: string[];
  correctIdx: number;
  word: PlayWord;
};

const BLANK_TOKEN = "____";

function wordRegex(word: string, forms?: string[]): RegExp {
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // The prefixes of the vetted forms (בבית -> ב), in group 1, which stays
  // outside the blank. An empty group when there are none, so $1 is always "".
  const pre = [...new Set((forms ?? []).filter((f) => f.length > word.length && f.endsWith(word)).map((f) => f.slice(0, f.length - word.length)))];
  const lead = pre.length ? `(${pre.map(esc).join("|")})?` : "()";
  // Unicode-aware word-boundaries don't exist universally; we wrap in
  // optional non-letter chars instead. \p{L} covers Hebrew, Arabic, Cyrillic.
  // Japanese, Chinese and Thai write no spaces, so a word sits between other
  // letters; a Korean word takes its particle right after it (고양이가).
  const sc = scriptOf(word);
  const before = sc === "cjk" || sc === "thai" ? "" : "(?<![\\p{L}\\p{N}])";
  const after = sc === "cjk" || sc === "thai" || sc === "hangul" ? "" : "(?![\\p{L}\\p{N}])";
  return new RegExp(`${before}${lead}${esc(word)}${after}`, "iu");
}

/**
 * Examples this word can actually play Fill-Blank with. Two hard rules,
 * both from Gadi's 2026-07-03 screenshot ("The company celebrated the
 * ____ of its latest smartphone" with Hebrew options):
 *
 *  1. The sentence must CONTAIN the word — otherwise the blank was
 *     appended at the end, which reads as broken.
 *  2. The sentence minus the word must be predominantly the SAME script
 *     as the word. The define API can produce English carrier sentences
 *     for a Hebrew headword (examples localized to the UI language);
 *     an English sentence with four Hebrew options is not a usable round.
 */
export function usableFillBlankExamples(p: PlayWord): string[] {
  const wordScript = scriptOf(p.word);
  if (wordScript === "unknown") return [];
  const re = wordRegex(p.word, p.forms);
  return p.examples.filter((ex) => {
    if (!re.test(ex)) return false;
    const carrier = ex.replace(re, " ");
    return dominantScriptOf(carrier) === wordScript;
  });
}

/** Replace the word in a sentence with the blank token. Callers pass
 *  examples pre-vetted by usableFillBlankExamples, so the fallback
 *  append should never fire — kept as a belt-and-braces guard. */
function blankOut(sentence: string, p: PlayWord): string {
  if (!p.word) return sentence;
  const re = wordRegex(p.word, p.forms);
  if (re.test(sentence)) return sentence.replace(re, `$1${BLANK_TOKEN}`);
  return `${sentence} ${BLANK_TOKEN}`;
}

export function buildFillBlankQuestions(
  pool: PlayWord[],
  count: number,
  /** Wrong options to use instead of the pool's own words. A lesson's words are
   *  all one topic (colors), so any of them fits the blank ("הכחול הזה ___":
   *  בהיר and כהה are both right); words from other topics cannot (2026-10-17). */
  distractorWords?: string[],
): FillBlankQuestion[] {
  const withExamples = pool.filter((p) => usableFillBlankExamples(p).length > 0);
  // Oversample: some targets may produce degenerate rounds (fewer than
  // 2 options) and get dropped below — grab extras so the session still
  // reaches `count` when the pool allows it.
  const targets = sample(withExamples, count * 2);
  const questions: FillBlankQuestion[] = [];
  for (const target of targets) {
    if (questions.length >= count) break;
    const example = pickOne(usableFillBlankExamples(target));
    // Same script-matching guardrail as Quiz — a Hebrew target word
    // must not offer English distractor words.
    const targetScript = scriptOf(target.word);
    const candidates = distractorWords?.length
      ? distractorWords.filter((w) => w !== target.word).map((w) => ({ word: w }))
      : pool.filter((p) => p.word !== target.word);
    const sameScriptCandidates = candidates.filter(
      (p) => scriptOf(p.word) === targetScript,
    );
    // Dedup by word string so duplicate notebook entries (rare but
    // possible) never render as duplicate options. Audit 2026-07-03.
    const seen = new Set<string>([target.word]);
    const uniqueSameScript: string[] = [];
    for (const p of sameScriptCandidates) {
      if (!seen.has(p.word)) {
        seen.add(p.word);
        uniqueSameScript.push(p.word);
      }
    }
    const desiredDistractors = Math.min(3, uniqueSameScript.length);
    // A round with a single button teaches nothing — drop it rather
    // than render it. QA 2026-07-03.
    if (desiredDistractors < 1) continue;
    const distractors = sample(uniqueSameScript, desiredDistractors);
    const options = shuffle([target.word, ...distractors]);
    questions.push({
      sentence: blankOut(example, target),
      options,
      correctIdx: options.indexOf(target.word),
      word: target,
    });
  }
  return questions;
}

// ─── Memory pairs ───────────────────────────────────────────────

export type MemoryCard = {
  id: string; // unique per card
  pairKey: string; // shared by the two cards of a pair
  kind: "word" | "meaning";
  text: string;
  word: PlayWord;
};

export function buildMemoryDeck(
  pool: PlayWord[],
  pairs: number,
): MemoryCard[] {
  // Dedup by word AND by meaning text before sampling: two entries
  // with the same visible meaning would put two identical-looking
  // cards on the board that belong to different pairs — an unguessable
  // round. QA 2026-07-03.
  const seenWord = new Set<string>();
  const seenMeaning = new Set<string>();
  const unique = pool.filter((p) => {
    const w = p.word.trim().toLowerCase();
    const m = p.meaning.trim().toLowerCase();
    if (!w || !m || seenWord.has(w) || seenMeaning.has(m)) return false;
    seenWord.add(w);
    seenMeaning.add(m);
    return true;
  });
  const chosen = sample(unique, pairs);
  const cards: MemoryCard[] = [];
  chosen.forEach((w, i) => {
    cards.push({ id: `w-${i}`, pairKey: `p-${i}`, kind: "word", text: w.word, word: w });
    cards.push({ id: `m-${i}`, pairKey: `p-${i}`, kind: "meaning", text: w.meaning, word: w });
  });
  return shuffle(cards);
}

// ─── Anagram (scramble letters) ─────────────────────────────────

export type AnagramRound = {
  scrambled: string[]; // array of single letters / glyphs
  word: PlayWord;
};

/** Split into the letters a reader sees (grapheme clusters). Code points split
 *  a Hindi, Bengali or Thai word into lone vowel signs ("ि" as its own tile,
 *  night QA 2026-12-27); Latin, Cyrillic, Hebrew and Arabic come out as before. */
function splitLetters(word: string): string[] {
  return graphemes(word.trim());
}

export function buildAnagramRounds(
  pool: PlayWord[],
  count: number,
): AnagramRound[] {
  // Single-token words only: a multi-word entry ("תפוח אדמה") would
  // turn its space into an invisible, unplaceable tile and make the
  // round unsolvable. QA 2026-07-03.
  const singleToken = pool.filter((p) => !/\s/.test(p.word.trim()));
  // Filter: at least 3 letters, not too long (10+ is brutal as anagram).
  const usable = singleToken.filter((p) => {
    const letters = splitLetters(p.word);
    return letters.length >= 3 && letters.length <= 9;
  });
  // Fallback relaxes the length rule but never the single-token rule.
  const targets = sample(usable.length >= count ? usable : singleToken, count);
  return targets.map((target): AnagramRound => {
    const letters = splitLetters(target.word);
    // Shuffle until different from the original (so easy 3-letter words
    // aren't accidentally solved by the scramble itself).
    let attempts = 0;
    let scrambled = shuffle(letters);
    while (scrambled.join("") === letters.join("") && attempts < 5) {
      scrambled = shuffle(letters);
      attempts++;
    }
    return { scrambled, word: target };
  });
}

// ─── Speed round ────────────────────────────────────────────────

/** Speed reuses Quiz questions; we just generate a deep deck of them and
 *  cycle. 60-second timer drives the session length, not question count. */
export function buildSpeedDeck(pool: PlayWord[]): QuizQuestion[] {
  // Generate enough for a fast player: assume ~3 seconds per question
  // worst-case, so 30 should hold them for the whole minute.
  const N = Math.min(30, pool.length * 3);
  return buildQuizQuestions(pool, N);
}

/** One casing for a set of answer options (Gadi 2026-10-11: "Needoh",
 *  "listen", "GARDEN", "Mr" side by side). An all-capitals word is lowered,
 *  then each option starts with a capital. Mixed case (iPhone) is kept;
 *  scripts without case are untouched. Display only. */
export function caseOpt(s: string): string {
  let out = s.trim();
  const letters = out.replace(/[^\p{L}]/gu, "");
  if (letters.length > 1 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) out = out.toLowerCase();
  const first = out.charAt(0);
  const rest = out.slice(1);
  if (first && first !== first.toUpperCase() && rest === rest.toLowerCase()) out = first.toUpperCase() + rest;
  return out;
}
