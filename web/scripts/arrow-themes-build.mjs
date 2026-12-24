#!/usr/bin/env node
/**
 * Arrowwords by topic (תשחצים לפי נושא) in every UI language beyond Hebrew
 * whose puzzles are written in letters (Gadi 2026-12-24: every game in every
 * language). Hebrew keeps its own bank (src/lib/play-content/
 * arrowword-themes-he.json and arrowword-sets-he.json); this writes, for each
 * other language, a smaller native bank of the same shape:
 *
 *   web/public/play-content/<lang>/arrow-themes.json
 *     { blend?: true, themes: [{ k, g, i, t }], sets: { "<k>-<level>": [[answer, short clue, full clue]] } }
 *     (blend: a board also takes the topic's words of the other levels, where words rarely cross or a level has few)
 *   web/src/lib/play-content/arrow-themes-banks.json   { langs: [...] }  (which languages have one)
 *
 * loaded by lib/play-content/arrowword-themes-remote.ts, and the topic
 * screen's wording in the other 39 interface languages:
 *
 *   web/src/components/play/arrowword-themes-langs.json  { <lang>: { pick, mine, mineLine, topics, topic, hidden, hiddenLine, levelEasy, levelMedium, levelHard } }
 *
 * The topics: 12 general ones (animals, food, home, body, nature, sea, space,
 * sport, school, transport, weather and the places of the language's own
 * country; Russian, the first, has 16, and the next eight 14, with music and
 * jobs), each written natively per language, not translated. No holidays, no
 * religion, nothing political.
 *
 * Every entry is checked in code and a bad one is dropped: one word in the
 * language's own letters (letters only, as the plain arrowword's grid takes
 * them), the length per level in grid squares, the clues in the language's
 * own script, short enough for a cell and the panel, no em or en dash, the
 * answer and its root never inside its own clues, no answer twice in a
 * topic. Then one blind solve per language (a cheaper call, low reasoning):
 * the solver sees only the two clues and the number of letters, all topics
 * mixed, and must give the answer as its one guess; an entry it misses, or
 * flags as giving its answer away or as wrong or not for children, is
 * dropped (where the cheap solver missed more than one in four, its misses get
 * a second blind solve with more thought); when one call flags more than one
 * item in six as wrong, those are looked at again (answer shown) and kept when
 * cleared. A topic keeps only when every level has enough entries left (8; a
 * "blend" bank 5 a level and 24 in all). Last, as the game's own clue puzzles
 * do, no clue may hold its answer's letters at all.
 *
 * Usage (from web/):
 *   node scripts/arrow-themes-build.mjs content ru            one language (measure first)
 *   node scripts/arrow-themes-build.mjs content all           every letter language missing a bank, 4 calls at a time
 *   node scripts/arrow-themes-build.mjs more ko               more entries for a bank whose words rarely cross (Korean)
 *   node scripts/arrow-themes-build.mjs copy all              the topic screen's wording (5 languages a call)
 *   flags: --force (rebuild), --cap=55 (dollars, whole task), --ledger=<file> (running cost, kept between runs),
 *          --per=12 (entries asked per topic and level), --topics=k1,k2 (other topics), --chunk=4 (topics a call),
 *          --cache=<dir> (answers kept, a rerun is free), --rescue=0.25 (the share of blind misses that brings the second solve),
 *          --blend (mark the bank to blend levels, and keep a topic with 5 a level and 24 in all), --mintopics=4
 *   Russian was built with --per=16 --chunk=4 --topics=farm-animals,wild-animals,sea-animals,fruit-veg,food,body,home,school,jobs,transport,sport,weather,plants,space,music,country
 *   en, hi, ar, af, am, bn, cs, da with --mid (14 topics, 14 entries a level, 5 topics a call)
 *   nr, nso, ss, st, tn, ts, ve, xh, zu with --rescue=0 (ve also --mintopics=3), sw with --blend, then "more ko"
 *   The whole task, 37 languages and the screen wording, cost about $47 (2026-12-24).
 * Prints tokens and the cost of every call (gpt-5.4: $2.5 in / $15 out per
 * million); a failed or timed-out call is counted at an estimate. OPENAI_API_KEY
 * comes from web/.env.local and is never printed.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import https from "node:https";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const env = fs.readFileSync(path.join(ROOT, ".env.local"), "utf8");
const KEY = (env.match(/^OPENAI_API_KEY=(.*)$/m)?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
if (!KEY) { console.error("OPENAI_API_KEY missing in web/.env.local"); process.exit(1); }

/** Every UI language but Hebrew; the letter-grid ones get a bank, all get the screen wording. */
const LANGS = {
  en: "English", ar: "Arabic (Modern Standard Arabic as taught in school)", ru: "Russian", af: "Afrikaans", am: "Amharic", bn: "Bengali",
  cs: "Czech", da: "Danish", de: "German", el: "Greek", es: "Spanish", fa: "Persian (Farsi)", fil: "Filipino (Tagalog)",
  fr: "French", hi: "Hindi", hu: "Hungarian", id: "Indonesian", it: "Italian", ja: "Japanese", ko: "Korean", nl: "Dutch",
  nr: "isiNdebele (South African Ndebele)", nso: "Sepedi (Northern Sotho)", pl: "Polish", pt: "Portuguese",
  sk: "Slovak", ss: "siSwati", st: "Sesotho (Southern Sotho)", sw: "Swahili", th: "Thai", tn: "Setswana",
  tr: "Turkish", ts: "Xitsonga", uk: "Ukrainian", ve: "Tshivenda", vi: "Vietnamese", xh: "isiXhosa",
  "zh-CN": "Simplified Chinese (Mandarin)", "zh-TW": "Traditional Chinese (Mandarin, Taiwan)", zu: "isiZulu",
};
/** No letter grid (lib/puzzles/word-search NO_GRID_LANGS): the puzzles are not offered there. */
const NO_GRID = new Set(["ja", "zh-CN", "zh-TW"]);
/** Where the places of the "country" topic come from. */
const PLACES = {
  en: "the United Kingdom, Ireland, the USA, Canada, Australia and New Zealand", ar: "the Arab countries", ru: "Russia", af: "South Africa and Namibia",
  am: "Ethiopia", bn: "Bangladesh and West Bengal", cs: "the Czech Republic", da: "Denmark", de: "Germany, Austria and Switzerland", el: "Greece",
  es: "Spain and Latin America", fa: "Iran", fil: "the Philippines", fr: "France", hi: "India", hu: "Hungary", id: "Indonesia", it: "Italy",
  ko: "South Korea", nl: "the Netherlands and Belgium", nr: "South Africa", nso: "South Africa", pl: "Poland", pt: "Portugal and Brazil",
  sk: "Slovakia", ss: "Eswatini and South Africa", st: "Lesotho and South Africa", sw: "Kenya and Tanzania", th: "Thailand",
  tn: "Botswana and South Africa", tr: "Turkey", ts: "South Africa and Mozambique", uk: "Ukraine", ve: "South Africa", vi: "Vietnam",
  xh: "South Africa", zu: "South Africa",
};
const SCRIPT = {
  ar: "Arabic", fa: "Arabic", ru: "Cyrillic", uk: "Cyrillic", el: "Greek", hi: "Devanagari", bn: "Bengali", am: "Ethiopic",
  th: "Thai", ko: "Hangul", ja: "Japanese", "zh-CN": "Han", "zh-TW": "Han",
};
/** Scripts whose grid square holds a syllable or a joined letter (lib/puzzles/word-search SYLLABLE_GRID). */
const SYLLABLE = new Set(["ko", "am", "hi", "bn"]);
const NO_SPACES = new Set(["th"]);
/** Languages whose topic boards also take the topic's other levels (the bank's "blend", lib/play-content/arrowword-themes BLEND): the syllable scripts, Thai (letters with their vowel signs) and Vietnamese (one-syllable answers, letters with their tone marks). */
const BLENDED = new Set([...SYLLABLE, "th", "vi"]);

/** The answer's length in grid squares, per level (the crossword side of a topic board is 8, 10 and 12). */
function lengths(lang) {
  if (SYLLABLE.has(lang)) return { easy: [2, 4], medium: [2, 5], hard: [3, 6] };
  if (lang === "th") return { easy: [3, 6], medium: [3, 7], hard: [4, 8] };
  if (lang === "vi") return { easy: [3, 5], medium: [3, 6], hard: [4, 7] };
  if (lang === "ar" || lang === "fa") return { easy: [3, 5], medium: [3, 7], hard: [4, 9] };
  return { easy: [3, 6], medium: [4, 8], hard: [5, 10] };
}
const LEVELS = ["easy", "medium", "hard"];

/**
 * The topics (keys and icons as in the Hebrew bank where they match). Russian,
 * the first, was written with 16 topics (farm and wild animals apart, fruit and
 * vegetables apart from food) and 16 entries a level: $1.47. The projection for
 * every language at that size was over the task's cap, so the next eight (en,
 * hi, ar, af, am, bn, cs, da) got 14 topics and 14 entries a level ($0.9 to
 * $2.3 a language, Amharic the dearest); the projection was still too close
 * to the cap, so the rest get the 12 default topics below (music and jobs
 * left out) and 12 entries a level, 4 topics a call (--topics, --per and
 * --chunk change them).
 */
const ALL_TOPICS = [
  { k: "animals", i: "🐾", en: "Animals", note: "farm animals, pets and wild animals, their young and where they live" },
  { k: "farm-animals", i: "🐄", en: "Farm animals and pets", note: "animals of a farm and pets, their young and where they live" },
  { k: "wild-animals", i: "🦁", en: "Wild animals", note: "wild land animals and birds of the world and of the children's own country" },
  { k: "sea-animals", i: "🐙", en: "The sea", note: "sea animals, the beach and things of the sea" },
  { k: "fruit-veg", i: "🍎", en: "Fruit and vegetables", note: "fruit and vegetables the children know, local ones included" },
  { k: "food", i: "🍞", en: "Food", note: "foods, dishes and drinks of a child's everyday life, local dishes included; no alcohol, no coffee" },
  { k: "body", i: "🖐️", en: "The human body", note: "parts of the body and the senses; nothing private, no illness" },
  { k: "home", i: "🏠", en: "Our home", note: "rooms, furniture and things at home" },
  { k: "school", i: "🎒", en: "School", note: "people, places, subjects and things at school" },
  { k: "jobs", i: "👩‍🚒", en: "Jobs", note: "jobs and the people who do them; no soldier, police officer or guard" },
  { k: "transport", i: "🚌", en: "Transport", note: "vehicles, their parts, roads and travel" },
  { k: "sport", i: "⚽", en: "Sport", note: "sports, sports things and places; no boxing, wrestling, martial arts, hunting or shooting" },
  { k: "weather", i: "⛅", en: "Weather and seasons", note: "weather, the seasons and the months" },
  { k: "plants", i: "🌻", en: "Plants and nature", note: "trees, flowers, plants and their parts, and the landscape (forest, river, hill)" },
  { k: "space", i: "🪐", en: "Space", note: "the sun, the moon, planets, stars and space travel" },
  { k: "music", i: "🎻", en: "Music", note: "musical instruments (local ones included), music words and sounds" },
  { k: "country", i: "🗺️", en: "Places of the country", note: "" },
];
const DEFAULT_TOPICS = ["animals", "sea-animals", "food", "body", "home", "school", "transport", "sport", "weather", "plants", "space", "country"];
/** The size the eight languages after Russian were written at (their answers are in the cache): --mid. */
const MID_TOPICS = ["animals", "sea-animals", "food", "body", "home", "school", "jobs", "transport", "sport", "weather", "plants", "space", "music", "country"];

// ---------------------------------------------------------------- budget

const argv = process.argv.slice(2);
const flag = (name, dflt) => { const a = argv.find((x) => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : dflt; };
const FORCE = argv.includes("--force");
const CAP = Number(flag("cap", "55"));
const LEDGER = flag("ledger", path.join(os.tmpdir(), "gadit-arrow-themes-ledger.json"));
const CACHE = flag("cache", path.join(os.tmpdir(), "gadit-arrow-themes-cache"));
const POOL = Math.min(4, Number(flag("pool", "4")));
const MID = argv.includes("--mid");
const PER = Number(flag("per", MID ? "14" : "12"));
const ONLY_TOPICS = new Set(flag("topics", "") ? flag("topics", "").split(",") : MID ? MID_TOPICS : DEFAULT_TOPICS);
/** Topics in one writing call. */
const CHUNK = Number(flag("chunk", MID ? "5" : "4"));
/** Entries in one blind-solve call. */
const SOLVE_CHUNK = Number(flag("solvechunk", "260"));
/** A blind solve that misses more than this share gets a second one on its misses, with more thought. */
const RESCUE_AT = Number(flag("rescue", "0.25"));
/** The fewest topics a language's bank ships with (below target, it is reported). */
const MIN_TOPICS = Number(flag("mintopics", "4"));
/** The fewest entries a topic needs at every level to be kept. */
const MIN_KEEP = Number(flag("min", "8"));
/** A guess of what one call costs: counted for a call that failed or timed out, and checked before a call starts. */
const EST = { write: 0.3, solve: 0.12, review: 0.08, copy: 0.1 };
const ledger = fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, "utf8")) : { spent: 0, calls: [] };
let inFlight = 0;
const saveLedger = () => { fs.mkdirSync(path.dirname(LEDGER), { recursive: true }); fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 1)); };
const money = (n) => `$${n.toFixed(3)}`;

// ---------------------------------------------------------------- the API

/** Through node:https with a long time limit (a reasoning answer can take minutes). */
function post(body, ms = 15 * 60 * 1000) {
  return new Promise((resolve, reject) => {
    const req = https.request("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    }, (res) => {
      const parts = [];
      res.on("data", (c) => parts.push(c));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(parts).toString("utf8") }));
      res.on("error", reject);
    });
    req.setTimeout(ms, () => { req.destroy(new Error("timeout")); });
    req.on("error", reject);
    req.end(JSON.stringify(body));
  });
}

/** At most POOL calls at once, across every language. */
let running = 0;
const waiting = [];
async function slot(fn) {
  while (running >= POOL) await new Promise((r) => waiting.push(r));
  running++;
  try { return await fn(); } finally { running--; waiting.shift()?.(); }
}

/** One gpt-5.4 call (its answer kept in the cache by the prompt), its cost in the ledger. Two tries. */
async function ask(kind, tag, content, effort = "medium") {
  const hash = crypto.createHash("sha1").update(`${effort}\n${content}`).digest("hex").slice(0, 16);
  const cached = path.join(CACHE, `${tag.replace(/[^\w-]/g, "_")}-${kind}-${hash}.json`);
  if (fs.existsSync(cached) && !argv.includes("--nocache")) { console.log(`  ${tag}/${kind}: cached`); return JSON.parse(fs.readFileSync(cached, "utf8")); }
  return slot(async () => {
    for (let a = 1; a <= 2; a++) {
      if (ledger.spent + inFlight + EST[kind] > CAP) throw new Error(`budget: spent ${money(ledger.spent)} + running ${money(inFlight)}, cap $${CAP}`);
      inFlight += EST[kind];
      const t0 = Date.now();
      try {
        const r = await post({ model: "gpt-5.4", reasoning_effort: effort, response_format: { type: "json_object" }, messages: [{ role: "user", content }] });
        if (r.status !== 200) {
          const billed = r.status >= 500 ? EST[kind] : 0;
          ledger.spent += billed; ledger.calls.push({ tag, kind, fail: `HTTP ${r.status}`, cost: billed });
          throw new Error(`HTTP ${r.status} ${r.text.replace(/sk-[\w*-]+/g, "sk-***").slice(0, 160)}`);
        }
        const j = JSON.parse(r.text);
        const u = j.usage ?? {};
        const tin = u.prompt_tokens ?? 0, tout = u.completion_tokens ?? 0, reason = u.completion_tokens_details?.reasoning_tokens ?? 0;
        const cost = (tin * 2.5 + tout * 15) / 1e6;
        ledger.spent += cost; ledger.calls.push({ tag, kind, tin, tout, reason, cost, s: Math.round((Date.now() - t0) / 1000) });
        console.log(`  ${tag}/${kind}: ${tin} in, ${tout} out (${reason} reasoning), ${money(cost)}, ${Math.round((Date.now() - t0) / 1000)}s (total ${money(ledger.spent)})`);
        let got;
        try { got = JSON.parse(j.choices[0].message.content); } catch { throw new Error("bad JSON"); }
        fs.mkdirSync(CACHE, { recursive: true });
        fs.writeFileSync(cached, JSON.stringify(got));
        return got;
      } catch (e) {
        if (/timeout|ECONNRESET|socket/i.test(e.message)) { ledger.spent += EST[kind]; ledger.calls.push({ tag, kind, fail: e.message, cost: EST[kind] }); }
        console.error(`  ${tag}/${kind} try ${a}: ${e.message}`);
        if (a === 2 || /budget/.test(e.message)) throw e;
        await new Promise((s) => setTimeout(s, 5000));
      } finally {
        inFlight -= EST[kind];
        saveLedger();
      }
    }
  });
}

// ---------------------------------------------------------------- letters (as lib/puzzles/word-search gridLetters)

const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const JOINERS = /[\u200B-\u200D\u2060\uFEFF]/g;
const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
/** The squares of a word before the game keeps only the letters (capitals, one grapheme a square). */
function gridSquares(word, lang) {
  if (lang === "en") return [...word.toUpperCase()];
  let w = word.normalize("NFC").replace(JOINERS, "");
  if (lang === "ar" || lang === "fa") w = w.replace(TASHKEEL, "");
  else { try { w = w.toLocaleUpperCase(lang); } catch { w = w.toUpperCase(); } }
  return Array.from(seg.segment(w.normalize("NFC")), (x) => x.segment);
}
/** The letters of a word as grid squares, exactly as the game reads them. */
function gridLetters(word, lang) {
  return gridSquares(word, lang).filter((g) => (lang === "en" ? /^[A-Z]$/.test(g) : /^\p{L}/u.test(g)));
}
/** One word the grid takes whole: letters and their marks only (lib/puzzles/word-search gridWord). */
const gridWord = (w) => /^[\p{L}\p{M}\u200C\u200D]+$/u.test(w);

// ---------------------------------------------------------------- checks

const norm = (s) => String(s ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
const DASH = /[—–]/;
const unDash = (s) => s.replace(/\s*[—–]\s*/g, ", ").replace(/\s+-\s+/g, ", ").replace(/,\s*,/g, ",").replace(/^,\s*|,\s*$/g, "").trim();
function scriptOk(lang, text, needLetters = true) {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (!letters.length) return !needLetters;
  const s = SCRIPT[lang] ?? "Latin";
  const re = s === "Japanese" ? /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]/u
    : s === "Hangul" ? /[\p{Script=Hangul}]/u
    : new RegExp(`\\p{Script=${s}}`, "u");
  return letters.every((ch) => re.test(ch));
}
const STRIP_MARKS = new Set(["Latin", "Cyrillic", "Greek"]);
/** For comparing two spellings of a word: case, accents (in the alphabets that add them), Arabic letter forms. */
function fold(lang, s) {
  let t = String(s ?? "").normalize("NFC").toLocaleLowerCase();
  if (STRIP_MARKS.has(SCRIPT[lang] ?? "Latin")) t = t.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC");
  if (lang === "ar" || lang === "fa") t = t.replace(TASHKEEL, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ي/g, "ی").replace(/ك/g, "ک");
  // Hindi and Bengali: the nasal dot and the moon dot are spelling variants of one word (आंख, आँख).
  if (lang === "hi") t = t.replace(/\u0901/g, "\u0902");
  if (lang === "bn") t = t.replace(/\u0981/g, "\u0982");
  return t.replace(JOINERS, "");
}
const letterKey = (lang, w) => fold(lang, gridLetters(w, lang).join(""));

/** Does a clue give its answer away: the word itself, an inflected form, or (longer words) a word of its stem. */
function leaks(lang, w, text) {
  const W = fold(lang, w), T = fold(lang, text);
  if (!W) return true;
  if (NO_SPACES.has(lang) || SYLLABLE.has(lang)) return T.includes(W);
  const tokens = T.split(/[^\p{L}\p{M}]+/u).filter(Boolean);
  const n = [...W].length;
  const stem = n >= 5 ? [...W].slice(0, Math.max(4, n - 2)).join("") : null;
  return tokens.some((t) => t === W || (t.startsWith(W) && [...t].length <= n + 4) || (n >= 4 && t.includes(W)) || (stem && t.startsWith(stem)));
}

const words = (lang, s) => (NO_SPACES.has(lang) ? Math.ceil([...s.replace(/\s/g, "")].length / 4) : s.split(" ").filter(Boolean).length);

/** One entry as written, checked; a string saying why when it is dropped. */
function checkEntry(lang, level, raw) {
  if (!Array.isArray(raw) || raw.length < 3) return { why: "shape" };
  let w = norm(raw[0]);
  if (lang === "ar" || lang === "fa") w = w.replace(TASHKEEL, "");
  if (lang === "ru") w = w.replace(/ё/g, "е").replace(/Ё/g, "Е");
  const c = unDash(norm(raw[1])), f = unDash(norm(raw[2]));
  const tag = w || "?";
  if (!w || !gridWord(w)) return { why: `${tag}:not one word` };
  if (!scriptOk(lang, w)) return { why: `${tag}:script` };
  const letters = gridLetters(w, lang);
  if (letters.length !== gridSquares(w, lang).length) return { why: `${tag}:letters` };
  const [lo, hi] = lengths(lang)[level];
  if (letters.length < lo || letters.length > hi) return { why: `${tag}:length ${letters.length}` };
  if (!c || !f) return { why: `${tag}:no clue` };
  if (DASH.test(c) || DASH.test(f)) return { why: `${tag}:dash` };
  if (!scriptOk(lang, c) || !scriptOk(lang, f)) return { why: `${tag}:clue script` };
  if (words(lang, c) > 4 || [...c].length > (NO_SPACES.has(lang) ? 18 : 28)) return { why: `${tag}:short clue long` };
  if (words(lang, f) > 18 || [...f].length > 130) return { why: `${tag}:full clue long` };
  if (leaks(lang, w, c) || leaks(lang, w, f)) return { why: `${tag}:in its clue` };
  return { e: [w, c, f] };
}

// ---------------------------------------------------------------- writing

const topicsFor = () => ALL_TOPICS.filter((t) => ONLY_TOPICS.has(t.k));
/** A topic's note: food takes in fruit and vegetables when they have no topic of their own. */
const noteOf = (lang, t) => (t.k === "country" ? countryNote(lang) : t.k === "food" && !ONLY_TOPICS.has("fruit-veg") ? "fruit, vegetables, foods, dishes and drinks of a child's everyday life, local ones included; no alcohol, no coffee" : t.note);
const countryNote = (lang) => `places of ${PLACES[lang]}: cities, rivers, lakes, mountains, islands and regions, each name ONE word (proper names are right here). The clues say what kind of place it is and where ("a river in the north", "the capital", "a big island"). Well-known places, no disputed ones, nothing political`;

function writePrompt(lang, topics) {
  const name = LANGS[lang];
  const L = lengths(lang);
  const unit = SYLLABLE.has(lang) ? ` (a grid square holds one written ${lang === "ko" ? "syllable block" : lang === "am" ? "fidel (syllable sign)" : "akshara: a letter with its vowel sign, or a joined letter"})` : lang === "th" ? " (a grid square holds one letter with its vowel and tone marks)" : "";
  const extra = lang === "ar" ? " Without the article ال and without vowel signs." : lang === "fa" ? " Without vowel signs; avoid words written with a half-space." : lang === "vi" ? " ONE syllable (Vietnamese writes a two-syllable word with a space, which does not fit the grid)." : lang === "de" ? " Nouns capitalised as usual." : "";
  const list = topics.map((t, n) => `${n + 1}. k="${t.k}": ${t.en}. Note: ${noteOf(lang, t)}.`).join("\n");
  return `You write the word bank of a children's puzzle in ${name}: arrowwords by topic (an arrowword is a crossword whose clues sit inside the grid with an arrow, the newspaper kind). The children's home language is ${name}; the puzzle is in ${name} only, written the way a ${name} children's puzzle book would (not translated from English).

Write these topics:
${list}

For each topic:
- "k": exactly as given.
- "t": the topic's title in ${name}: short (1 to 4 words), the way a ${name} puzzle book for children names it.
- "easy", "medium", "hard": ${PER} entries each, for ages 6 to 8, 9 to 11, and 12 and up. Each entry is [answer, short clue, full clue]:
  - answer: ONE ${name} word of the topic in its dictionary form and its usual ${name} spelling, letters only: no spaces, hyphens, apostrophes or digits.${extra}
    Its length in letters${unit}: easy ${L.easy[0]} to ${L.easy[1]}, medium ${L.medium[0]} to ${L.medium[1]}, hard ${L.hard[0]} to ${L.hard[1]}.
    easy: everyday words a young child knows; medium: less common words of the topic; hard: harder words a good reader of 12 knows.
    Never the same answer twice in a topic (not even in two levels), and no two answers of a topic from the same root.
  - short clue: 1 to 3 words that fit in a small grid square, like a newspaper arrowword clue (in English that would be "gives milk", "barks", "red fruit").
  - full clue: one short sentence (at most 14 words) a child of that age understands, that leads to this answer and no other.
  - Neither clue may contain the answer, any form of it, or any word of the same root or word family. Every clue is true.

Rules:
- ${name} only: native script and spelling, no transliteration, no English${(SCRIPT[lang] ?? "Latin") === "Latin" ? "" : ", no Latin letters"}.
- Never use the dash characters "—" or "–" (use a comma).
- Child-safe and calm: no death, violence, weapons, hunting, illness or injury, religion or religious holidays, politics, alcohol, smoking or romance.

Answer with JSON only: {"topics":[{"k":"...","t":"...","easy":[["answer","short clue","full clue"]],"medium":[...],"hard":[...]}]}`;
}

function solvePrompt(lang, items) {
  const name = LANGS[lang];
  const unit = SYLLABLE.has(lang) ? ` (one grid square = one written ${lang === "ko" ? "syllable block" : lang === "am" ? "fidel" : "akshara"})` : "";
  const body = items.map((x, i) => `${i}. [${x.n}] ${x.c} | ${x.f}`).join("\n");
  return `You solve a ${name} children's arrowword. For each item, give the ONE ${name} word the clues describe, with exactly the number of letters in brackets${unit}. Give your single best answer in its usual ${name} spelling.

Then a flag for the item:
0 = fine;
1 = a clue contains the answer you gave, a form of it, or a word of the same root or word family;
2 = a clue is untrue, misspelled or unnatural ${name}, or not suitable for children (death, violence, illness, religion, politics, alcohol, romance).

Items (number. [letters] short clue | full clue):
${body}

Answer with JSON only: {"r":[[0,"answer",0],[1,"answer",0]]}`;
}

/** A second look at entries one blind-solve call flagged in bulk (Arabic 2026-12-24: one call flagged half its items, the others almost none). */
function reviewPrompt(lang, items) {
  const name = LANGS[lang];
  const body = items.map((x, i) => `${i}. ${x.e[0]}: ${x.c} | ${x.f}`).join("\n");
  return `You review the clues of a ${name} children's arrowword (a crossword with its clues inside the grid). Each item gives the answer, then its short clue and its full clue.

For each item answer 0 when both clues are correct ${name}, true, and lead to the answer (plain or simple wording is fine), or 2 when a clue is untrue, misspelled or clearly unnatural ${name}, or not suitable for children (death, violence, illness, religion, politics, alcohol, romance).

Items (number. answer: short clue | full clue):
${body}

Answer with JSON only: {"r":[[0,0],[1,2]]}`;
}

/** A shuffle that is the same on every run for the same language (so the blind check's prompt, and its cached answer, repeat). */
function seeded(lang, arr) {
  let h = 0;
  for (const ch of lang) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { h = (h * 1664525 + 1013904223) >>> 0; return h / 2 ** 32; };
  const b = [...arr];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

const bankFile = (lang) => path.join(ROOT, "public", "play-content", lang, "arrow-themes.json");
const MANIFEST = path.join(ROOT, "src", "lib", "play-content", "arrow-themes-banks.json");

async function buildContent(lang) {
  if (!FORCE && fs.existsSync(bankFile(lang))) { console.log(`${lang}: exists, skip`); return; }
  const topics = topicsFor();
  const chunks = [];
  for (let i = 0; i < topics.length; i += CHUNK) chunks.push(topics.slice(i, i + CHUNK));
  const written = await Promise.all(chunks.map((ch, n) => ask("write", `${lang}-${n}`, writePrompt(lang, ch))));
  // In code: the shape, the letters, the lengths, the clues.
  const dropped = [];
  const titles = {};
  const kept = {}; // topic → level → entries
  for (const res of written) {
    for (const t of Array.isArray(res?.topics) ? res.topics : []) {
      const spec = topics.find((x) => x.k === t?.k);
      if (!spec) continue;
      const title = unDash(norm(t.t));
      if (!title || !scriptOk(lang, title) || title.split(" ").length > 5 || [...title].length > 32) { dropped.push(`${spec.k}:title ${title}`); continue; }
      titles[spec.k] = title;
      const seen = new Set();
      kept[spec.k] = {};
      for (const level of LEVELS) {
        kept[spec.k][level] = [];
        for (const raw of Array.isArray(t[level]) ? t[level] : []) {
          const r = checkEntry(lang, level, raw);
          if (!r.e) { dropped.push(`${spec.k}-${level} ${r.why}`); continue; }
          const key = letterKey(lang, r.e[0]);
          if (seen.has(key)) { dropped.push(`${spec.k}-${level} ${r.e[0]}:twice`); continue; }
          seen.add(key);
          kept[spec.k][level].push(r.e);
        }
      }
    }
  }
  const codeKept = Object.values(kept).flatMap((x) => Object.values(x)).flat().length;
  // The blind solve: every entry, all topics mixed, only its clues and its number of letters.
  const items = seeded(lang, Object.entries(kept).flatMap(([k, lv]) => Object.entries(lv).flatMap(([level, es]) => es.map((e) => ({ k, level, e, n: gridLetters(e[0], lang).length, c: e[1], f: e[2] })))));
  const parts = [];
  for (let i = 0; i < items.length; i += SOLVE_CHUNK) parts.push(items.slice(i, i + SOLVE_CHUNK));
  const solved = await Promise.all(parts.map((p, n) => ask("solve", `${lang}-${n}`, solvePrompt(lang, p), "low")));
  const verdict = new Map();
  parts.forEach((p, n) => {
    const rows = Array.isArray(solved[n]?.r) ? solved[n].r : [];
    const by = new Map(rows.filter(Array.isArray).map((r) => [Number(r[0]), r]));
    p.forEach((x, i) => verdict.set(x, by.get(i)));
  });
  // Where the cheap solver missed more than one entry in four (the South African languages it knows less
  // well: Sepedi and isiNdebele 2026-12-24 lost over 40%), its misses get one more blind solve, the same
  // prompt with more thought; what that one finds, as its one guess, is kept like the rest.
  const missed = items.filter((x) => { const r = verdict.get(x); return !r || letterKey(lang, norm(r[1])) !== letterKey(lang, x.e[0]); });
  const rescued = missed.length > items.length * RESCUE_AT;
  if (rescued) {
    const sub = [];
    for (let i = 0; i < missed.length; i += SOLVE_CHUNK) sub.push(missed.slice(i, i + SOLVE_CHUNK));
    const again = await Promise.all(sub.map((p, n) => ask("solve", `${lang}-again${n}`, solvePrompt(lang, p), "medium")));
    let won = 0;
    sub.forEach((p, n) => {
      const by = new Map((Array.isArray(again[n]?.r) ? again[n].r : []).filter(Array.isArray).map((r) => [Number(r[0]), r]));
      p.forEach((x, i) => { const r = by.get(i); if (r && letterKey(lang, norm(r[1])) === letterKey(lang, x.e[0])) { verdict.set(x, r); won++; } });
    });
    console.log(`  ${lang}: ${missed.length} of ${items.length} missed, a second blind solve with more thought found ${won}`);
  }
  // A call that flagged more than one item in six as wrong had them looked at again, with the answer shown.
  const second = [];
  for (const p of parts) {
    const flagged = p.filter((x) => { const r = verdict.get(x); return r && Number(r[2]) === 2 && letterKey(lang, norm(r[1])) === letterKey(lang, x.e[0]); });
    if (flagged.length > p.length / 6) second.push(...flagged);
  }
  const cleared = new Set();
  if (second.length) {
    const res = await ask("review", `${lang}-r`, reviewPrompt(lang, second), "low");
    const rows = Array.isArray(res?.r) ? res.r : [];
    for (const r of rows) if (Array.isArray(r) && Number(r[1]) === 0 && second[Number(r[0])]) cleared.add(second[Number(r[0])]);
    console.log(`  ${lang}: ${second.length} flagged in bulk, ${cleared.size} cleared on a second look`);
  }
  let miss = 0, leak = 0, bad = 0;
  const final = {};
  for (const x of items) {
    const r = verdict.get(x);
    const got = r ? norm(r[1]) : "";
    const flagged = r ? Number(r[2]) : -1;
    if (!r || letterKey(lang, got) !== letterKey(lang, x.e[0])) { miss++; dropped.push(`${x.k}-${x.level} ${x.e[0]}:blind ${got || "none"}`); continue; }
    if (flagged === 1) { leak++; dropped.push(`${x.k}-${x.level} ${x.e[0]}:blind leak`); continue; }
    if (flagged === 2 && !cleared.has(x)) { bad++; dropped.push(`${x.k}-${x.level} ${x.e[0]}:blind bad`); continue; }
    // As the game's own clue puzzles do (components/play/puzzle-levels clueItems): no clue that holds its answer's letters at all ("hears" for ear).
    if ([...x.e[0]].length >= 3 && fold(lang, `${x.e[1]} ${x.e[2]}`).includes(fold(lang, x.e[0]))) { leak++; dropped.push(`${x.k}-${x.level} ${x.e[0]}:inside a clue word`); continue; }
    ((final[x.k] ??= {})[x.level] ??= []).push(x.e);
  }
  // Each topic's entries in the order they were written; a topic keeps when every level has enough.
  const order = new Map(Object.values(kept).flatMap((lv) => Object.values(lv).flat()).map((e, i) => [e, i]));
  const themes = [], sets = {}, short = [];
  // A bank whose boards also take the topic's other levels: the sparse scripts, and a language that needed the second solve (fewer entries a level).
  const blend = BLENDED.has(lang) || rescued || argv.includes("--blend");
  for (const spec of topics) {
    const lv = final[spec.k];
    const counts = LEVELS.map((l) => lv?.[l]?.length ?? 0);
    // Where a board also takes the topic's other levels (lib/play-content/arrowword-themes BLEND), fewer a level will do.
    const enough = blend ? counts.every((n) => n >= 5) && counts.reduce((a, b) => a + b, 0) >= 24 : counts.every((n) => n >= MIN_KEEP);
    if (!titles[spec.k] || !enough) { short.push(`${spec.k} ${counts.join("/")}`); continue; }
    themes.push({ k: spec.k, g: "topics", i: spec.i, t: titles[spec.k] });
    for (const l of LEVELS) sets[`${spec.k}-${l}`] = lv[l].sort((a, b) => order.get(a) - order.get(b));
  }
  const total = Object.values(sets).flat().length;
  const per = themes.map((t) => `${t.k} ${LEVELS.map((l) => sets[`${t.k}-${l}`].length).join("/")}`).join(", ");
  console.log(`${lang}: ${themes.length} topics, ${total} entries (written ${written.flatMap((r) => r?.topics ?? []).reduce((n, t) => n + LEVELS.reduce((m, l) => m + (t[l]?.length ?? 0), 0), 0)}, code kept ${codeKept}, blind misses ${miss}, leaks ${leak}, bad ${bad})\n  ${per}${short.length ? `\n  topics dropped: ${short.join(", ")}` : ""}`);
  fs.mkdirSync(path.join(CACHE, "dropped"), { recursive: true });
  fs.writeFileSync(path.join(CACHE, "dropped", `${lang}.txt`), dropped.join("\n") + "\n");
  if (themes.length < MIN_TOPICS) throw new Error(`${lang}: too few topics kept (${themes.length})`);
  fs.mkdirSync(path.dirname(bankFile(lang)), { recursive: true });
  fs.writeFileSync(bankFile(lang), JSON.stringify(blend ? { blend: true, themes, sets } : { themes, sets }) + "\n");
  writeManifest();
}

/**
 * More words for a bank that has them too few to cross (Korean 2026-12-24: a
 * square is a syllable block and they rarely repeat, 4.6 words a board): each
 * kept topic gets PER more entries a level, written with the answers it has
 * already listed as ones to avoid, checked in code and by the same blind solve,
 * and added to the bank. The existing entries stay as they are.
 */
async function buildMore(lang) {
  const bank = JSON.parse(fs.readFileSync(bankFile(lang), "utf8"));
  const topics = bank.themes.map((t) => ALL_TOPICS.find((x) => x.k === t.k)).filter(Boolean);
  const chunks = [];
  for (let i = 0; i < topics.length; i += CHUNK) chunks.push(topics.slice(i, i + CHUNK));
  const have = (k) => LEVELS.flatMap((l) => bank.sets[`${k}-${l}`] ?? []).map((e) => e[0]);
  const written = await Promise.all(chunks.map((ch, n) => ask("write", `${lang}-more${n}`, `${writePrompt(lang, ch)}

These answers are already in the puzzle: write different ones (never these, nor a word of the same root).
${ch.map((t) => `${t.k}: ${have(t.k).join(", ")}`).join("\n")}`)));
  const dropped = [], fresh = [];
  for (const res of written) {
    for (const t of Array.isArray(res?.topics) ? res.topics : []) {
      if (!bank.themes.some((x) => x.k === t?.k)) continue;
      const seen = new Set(have(t.k).map((w) => letterKey(lang, w)));
      for (const level of LEVELS) {
        for (const raw of Array.isArray(t[level]) ? t[level] : []) {
          const r = checkEntry(lang, level, raw);
          if (!r.e) { dropped.push(`${t.k}-${level} ${r.why}`); continue; }
          const key = letterKey(lang, r.e[0]);
          if (seen.has(key)) { dropped.push(`${t.k}-${level} ${r.e[0]}:twice`); continue; }
          seen.add(key);
          fresh.push({ k: t.k, level, e: r.e, n: gridLetters(r.e[0], lang).length, c: r.e[1], f: r.e[2] });
        }
      }
    }
  }
  const items = seeded(`${lang}-more`, fresh);
  const parts = [];
  for (let i = 0; i < items.length; i += SOLVE_CHUNK) parts.push(items.slice(i, i + SOLVE_CHUNK));
  const solved = await Promise.all(parts.map((p, n) => ask("solve", `${lang}-more${n}`, solvePrompt(lang, p), "low")));
  let added = 0;
  parts.forEach((p, n) => {
    const by = new Map((Array.isArray(solved[n]?.r) ? solved[n].r : []).filter(Array.isArray).map((r) => [Number(r[0]), r]));
    p.forEach((x, i) => {
      const r = by.get(i);
      if (!r || letterKey(lang, norm(r[1])) !== letterKey(lang, x.e[0])) { dropped.push(`${x.k}-${x.level} ${x.e[0]}:blind ${r?.[1] ?? "none"}`); return; }
      if (Number(r[2]) !== 0) { dropped.push(`${x.k}-${x.level} ${x.e[0]}:blind flag ${r[2]}`); return; }
      if ([...x.e[0]].length >= 3 && fold(lang, `${x.e[1]} ${x.e[2]}`).includes(fold(lang, x.e[0]))) { dropped.push(`${x.k}-${x.level} ${x.e[0]}:inside a clue word`); return; }
      bank.sets[`${x.k}-${x.level}`].push(x.e);
      added++;
    });
  });
  console.log(`${lang}: ${added} entries added (written ${fresh.length + dropped.filter((d) => !/blind|inside/.test(d)).length}, code kept ${fresh.length}), now ${Object.values(bank.sets).flat().length}`);
  fs.writeFileSync(path.join(CACHE, "dropped", `${lang}-more.txt`), dropped.join("\n") + "\n");
  fs.writeFileSync(bankFile(lang), JSON.stringify(bank) + "\n");
}

/** Which languages have a bank: the game shows the topic screen there without asking the server first. */
function writeManifest() {
  const langs = Object.keys(LANGS).filter((l) => fs.existsSync(bankFile(l))).sort();
  fs.writeFileSync(MANIFEST, JSON.stringify({ langs }) + "\n");
}

// ---------------------------------------------------------------- screen texts

const COPY_SRC = {
  pick: ["Which arrowword?", "איזה תשחץ?", "the question on the topic screen"],
  mine: ["From your words", "מהמילים שלכם", "button: an arrowword of the child's own words"],
  mineLine: ["An arrowword from the words you looked up and saved", "תשחץ מהמילים שחיפשתם ושמרתם", "line under that button"],
  topics: ["Topics", "נושאים", "heading above the topics"],
  topic: ["Topic", "נושא", "label before the topic's name, on a chip above the grid"],
  hidden: ["The hidden word", "המילה הנסתרת", "label of the row of numbered boxes under the clue"],
  hiddenLine: ["The letters in the numbered squares make another word of the topic", "האותיות במשבצות הממוספרות יוצרות עוד מילה מהנושא", "explanation of the hidden word"],
  levelEasy: ["A small grid, short words and a word bank under the grid", "לוח קטן, מילים קצרות ומאגר מילים מתחת ללוח", "the easy level of a topic arrowword"],
  levelMedium: ["A medium grid and longer words", "לוח בינוני ומילים ארוכות יותר", "the medium level"],
  levelHard: ["A big grid and harder words", "לוח גדול ומילים קשות יותר", "the hard level"],
};
const COPY_FILE = path.join(ROOT, "src", "components", "play", "arrowword-themes-langs.json");

function copyPrompt(langs) {
  const lines = Object.entries(COPY_SRC).map(([k, [en, he, note]]) => `${k}: "${en}" (Hebrew: "${he}") [${note}]`);
  return `Translate the screen texts of a children's puzzle, "arrowwords by topic" (an arrowword is a crossword whose clues sit inside the grid with an arrow), into these languages: ${langs.map((l) => `${l} = ${LANGS[l]}`).join("; ")}.

The texts (English, with the Hebrew original and where it shows):
${lines.join("\n")}

Rules:
- Natural, warm and short, the way a children's learning app in that language speaks to a child (address the child the way such apps do in that language).
- "Arrowword" is the usual name of that puzzle in the language (the newspaper puzzle with clues in the grid).
- Each language in its own native script only; never the dash characters "—" or "–".

Answer with JSON only: {"<language code>":{"pick":"...", ...}}`;
}

async function buildCopy(langs) {
  const file = fs.existsSync(COPY_FILE) ? JSON.parse(fs.readFileSync(COPY_FILE, "utf8")) : {};
  const todo = langs.filter((l) => l !== "en" && (FORCE || !file[l]));
  const batches = [];
  for (let i = 0; i < todo.length; i += 5) batches.push(todo.slice(i, i + 5));
  await Promise.all(batches.map(async (batch) => {
    try {
      const res = await ask("copy", batch.join(","), copyPrompt(batch));
      for (const l of batch) {
        const got = res?.[l] ?? {}, row = {}, bad = [];
        for (const [k, [en]] of Object.entries(COPY_SRC)) {
          const v = norm(got[k]);
          if (!v || DASH.test(v) || !scriptOk(l, v) || v.length > en.length * 3 + 20) { bad.push(k); continue; }
          row[k] = v;
        }
        if (bad.length) console.log(`  ${l}: English kept for ${bad.join(", ")}`);
        file[l] = row;
      }
      const sorted = Object.fromEntries(Object.keys(file).sort().map((k) => [k, file[k]]));
      fs.writeFileSync(COPY_FILE, JSON.stringify(sorted, null, 1) + "\n");
    } catch (e) { console.error(`${batch.join(",")}: FAILED ${e.message}`); }
  }));
}

// ---------------------------------------------------------------- main

const [mode, which] = argv.filter((a) => !a.startsWith("--"));
const pool = Object.keys(LANGS).filter((l) => mode === "copy" || !NO_GRID.has(l));
const list = which === "all" ? pool : (which ?? "").split(",").filter(Boolean);
if (!["content", "more", "copy", "manifest"].includes(mode) || (mode !== "manifest" && (!list.length || list.some((l) => !pool.includes(l))))) {
  console.error(`usage: content|copy|manifest <${pool.join(" ")} | all> [--force] [--cap=55] [--ledger=file] [--per=16] [--topics=k1,k2] [--cache=dir]`);
  process.exit(1);
}
console.log(`ledger ${LEDGER}: spent so far ${money(ledger.spent)}, cap $${CAP}`);
if (mode === "manifest") writeManifest();
else if (mode === "copy") await buildCopy(list);
else {
  // Languages side by side; their calls share the pool of POOL.
  const queue = [...list];
  await Promise.all(Array.from({ length: Math.min(POOL, queue.length) }, async () => {
    while (queue.length) {
      const l = queue.shift();
      try { await (mode === "more" ? buildMore(l) : buildContent(l)); } catch (e) { console.error(`${l}: FAILED ${e.message}`); if (/budget/.test(e.message)) queue.length = 0; }
    }
  }));
}
console.log(`spent so far ${money(ledger.spent)} of $${CAP}`);
