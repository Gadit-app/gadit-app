#!/usr/bin/env node
/**
 * The arrowword's hidden saying (הפתגם הנסתר) in every UI language beyond
 * Hebrew whose puzzles are written in letters (2026-12-26). Hebrew keeps its
 * hand-written bank (src/lib/play-content/sayings-he.json). This writes, per
 * language, a bank of the language's OWN well-known sayings, never translated
 * from Hebrew:
 *
 *   web/public/play-content/<lang>/sayings.json   { items: [{ p, m, b }] }   (p the saying, m its meaning for a child, b "g34" | "g56")
 *   web/src/lib/play-content/sayings-langs.json   { langs: { <lang>: { n, saying, sayingLine, meaning } } }  (which languages have one, and the box's wording)
 *
 * loaded by lib/play-content/sayings-remote.ts and placed by sayings.ts placeSaying.
 *
 * Each language:
 *   1. write: real, well-known sayings children of that language meet, whole
 *      and short (letters must be found on the board), each with a one-line
 *      meaning for a child and a band; with --more, one more round (told what
 *      was already tried) where fewer than 30 are kept;
 *   2. checks in code: the language's script, no em or en dash, 2 to 8 words
 *      (Vietnamese 10), the length in grid squares as lib/puzzles/word-search
 *      gridLetters reads them (MAX_SQUARES; up to LONG_EXTRA more goes on the
 *      hard board only), every square one the language's puzzle words use (else
 *      it could never be on a board), the meaning short, no saying twice;
 *   3. blind completion: a separate call sees only the first words of each
 *      saying (and how many words are missing) and must give the rest in the
 *      same words; the South African languages (THIN) also the other way round,
 *      from the end; a miss drops the saying;
 *   4. judge: a strict editor's call (with thought, more for THIN) passes each
 *      one as a real proverb or fixed saying (not a phrase, greeting, slogan or
 *      a cut-down part of a longer saying) that children of the language know,
 *      in its usual wording and spelling, with a right and simple meaning.
 *   Decisions are kept by the saying's letters (<report>/<lang>.decisions.json),
 *   so a rerun pays only for what is new. The 40 shortest that pass ship.
 *
 * Usage (from web/):
 *   node scripts/sayings-build.mjs measure es,hi --n=10     the measuring run (10 sayings a language)
 *   node scripts/sayings-build.mjs content all --n=70 --more    every letter language (or a list: de,fr)
 *   node scripts/sayings-build.mjs copy all                 the box's wording in each language with a bank
 *   node scripts/sayings-build.mjs manifest                 rewrite sayings-langs.json from the banks on disk
 *   flags: --cap=15 (dollars, the whole task, counted from the ledger), --ledger=<file.jsonl>, --cache=<dir>,
 *          --report=<dir>, --n=48 (sayings asked a round), --more, --complete=gpt-5.4 (the completion model), --pool=4
 *   Built 2026-12-26 with --n=70 --more; gpt-5.4-mini was measured for the completion and missed real sayings
 *   (Russian "Легок на помине", Spanish "Poco a poco") for a saving of about a tenth of a cent a call.
 * Every call's real token usage goes to the ledger (one JSON line a call); a
 * call that would pass the cap is not made. OPENAI_API_KEY comes from
 * web/.env.local and is never printed.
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

/** The letter-grid UI languages beyond Hebrew (lib/puzzles/word-search NO_GRID_LANGS: no ja, zh). */
const LANGS = {
  en: "English", ar: "Arabic", ru: "Russian", af: "Afrikaans", am: "Amharic", bn: "Bengali",
  cs: "Czech", da: "Danish", de: "German", el: "Greek", es: "Spanish", fa: "Persian (Farsi)", fil: "Filipino (Tagalog)",
  fr: "French", hi: "Hindi", hu: "Hungarian", id: "Indonesian", it: "Italian", ko: "Korean", nl: "Dutch",
  nr: "isiNdebele (South African Ndebele)", nso: "Sepedi (Northern Sotho)", pl: "Polish", pt: "Portuguese",
  sk: "Slovak", ss: "siSwati", st: "Sesotho (Southern Sotho)", sw: "Swahili", th: "Thai", tn: "Setswana",
  tr: "Turkish", ts: "Xitsonga", uk: "Ukrainian", ve: "Tshivenda", vi: "Vietnamese", xh: "isiXhosa", zu: "isiZulu",
};
const SCRIPT = { ar: "Arabic", fa: "Arabic", ru: "Cyrillic", uk: "Cyrillic", el: "Greek", hi: "Devanagari", bn: "Bengali", am: "Ethiopic", th: "Thai", ko: "Hangul" };
/** Scripts whose grid square holds a syllable or a joined letter (word-search SYLLABLE_GRID), and Thai (a letter with its signs). */
const SYLLABLE = new Set(["ko", "am", "hi", "bn"]);
/** The most grid squares a saying may have (a board has about 25 to 60). */
const MAX_SQUARES = (lang) => (SYLLABLE.has(lang) ? 8 : lang === "th" ? 10 : lang === "ar" || lang === "fa" ? 16 : 20);
/**
 * Verified, but not shipped: no saying could be placed on any of 320 boards in
 * scripts/sayings-check.ts (2026-12-26). A board holds 20 to 50 squares, and
 * in these scripts a square is a syllable (ko, am, hi, bn), a letter with its
 * vowel and tone signs (th) or a letter with its tone mark (vi), so a 7 to 10
 * square saying never finds all of its squares; nr kept only two long ones.
 * Their lists stay in the report; they would need boxes with some letters given.
 */
const UNPLACEABLE = new Set(["ko", "am", "hi", "bn", "th", "vi", "nr"]);
/** Left out on reading the banks (2026-12-26): a second wording of a saying the bank has, and wine (no alcohol for children). */
const REVIEW_OUT = {
  ar: ["خير جليس في الزمان كتاب"],
  da: ["Hver ting til sin tid"],
  el: ["Βάλε νερό στο κρασί σου"],
};
/** Languages whose sayings are little written about online (the South African ones): their judge thinks longer. */
const THIN = new Set(["nr", "nso", "ss", "st", "tn", "ts", "ve", "xh", "zu"]);
/** A saying up to this many squares longer goes on the hard board only (g56): it has about 60 squares to the medium board's 40. */
const LONG_EXTRA = (lang) => (SYLLABLE.has(lang) || lang === "th" ? 2 : 4);
/** The band a saying ends up with: a long one is for the hard board whatever its age. */
const bandFor = (lang, p, b) => (gridLetters(p, lang).length > MAX_SQUARES(lang) ? "g56" : b);
const MIN_SQUARES = (lang) => (SYLLABLE.has(lang) ? 3 : 6);
/** What the writer is told: the letters to aim for (fewer letters fit more boards). */
const AIM = (lang) => (SYLLABLE.has(lang) ? "at most 6 syllables in all" : lang === "th" ? "at most 8 Thai letter-groups (a consonant with its vowel and tone marks counts as one)" : lang === "ar" || lang === "fa" ? "at most 14 letters in all (not counting spaces and punctuation)" : "at most 16 letters in all (not counting spaces and punctuation)");
/** Notes on spelling per language. */
const NOTE = {
  ar: "Modern Standard Arabic as printed in school books (a saying commonly known across the Arab world), no vowel signs (tashkeel), standard hamza spelling.",
  fa: "Standard Persian spelling with Persian letters (ی, ک), no vowel signs; use a space or half-space as usual.",
  ru: "Standard modern spelling; write е for ё.",
  el: "Standard modern monotonic spelling.",
  th: "As printed in Thai, with a space only where Thai puts one (between phrases).",
  ko: "Standard Korean spelling and spacing (Hangul only, no Hanja).",
  am: "Ethiopic script, words separated by spaces, no Ethiopic punctuation inside the saying.",
  de: "Standard spelling (ß and umlauts as usual).",
  nr: "Write it as South African isiNdebele speakers do.",
  nso: "Write it as Sepedi speakers in South Africa do.",
  st: "Write it in South African Sesotho spelling.",
  tn: "Standard Setswana spelling.",
  ts: "Standard Xitsonga spelling.",
  ve: "Standard Tshivenda spelling, with its dotted and circumflexed letters as usual.",
  ss: "Standard siSwati spelling.",
  xh: "Standard isiXhosa spelling.",
  zu: "Standard isiZulu spelling.",
  sw: "Standard Swahili (Kiswahili sanifu).",
  fil: "Standard Filipino spelling.",
};

// ---------------------------------------------------------------- budget and ledger

const argv = process.argv.slice(2);
const flag = (name, dflt) => { const a = argv.find((x) => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : dflt; };
const CAP = Number(flag("cap", "15"));
const LEDGER = flag("ledger", path.join(os.tmpdir(), "gadit-sayings-ledger.jsonl"));
const CACHE = flag("cache", path.join(os.tmpdir(), "gadit-sayings-cache"));
const N = Number(flag("n", "48"));
const POOL = Math.min(6, Number(flag("pool", "4")));
const COMPLETE_MODEL = flag("complete", "gpt-5.4");
const FORCE = argv.includes("--force"); // ask again even when the answer is cached
const PRICE = { "gpt-5.4": { in: 2.5, cached: 0.25, out: 15 }, "gpt-5.4-mini": { in: 0.75, cached: 0.075, out: 4.5 } };
/** A guess of a call's cost, checked against the cap before it starts and counted for a call that failed after it was sent. */
const EST = { write: 0.25, complete: 0.06, judge: 0.25, copy: 0.1 };

const spentSoFar = () => (fs.existsSync(LEDGER) ? fs.readFileSync(LEDGER, "utf8").split("\n").filter(Boolean).reduce((a, l) => a + (JSON.parse(l).cost ?? 0), 0) : 0);
let spent = spentSoFar();
let inFlight = 0;
const money = (n) => `$${n.toFixed(4)}`;
function log(row) { fs.mkdirSync(path.dirname(LEDGER), { recursive: true }); fs.appendFileSync(LEDGER, `${JSON.stringify({ t: new Date().toISOString(), ...row })}\n`); spent += row.cost ?? 0; }

function post(body, ms = 10 * 60 * 1000) {
  return new Promise((resolve, reject) => {
    const req = https.request("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` } }, (res) => {
      const parts = [];
      res.on("data", (c) => parts.push(c));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(parts).toString("utf8") }));
      res.on("error", reject);
    });
    req.setTimeout(ms, () => req.destroy(new Error("timeout")));
    req.on("error", reject);
    req.end(JSON.stringify(body));
  });
}

let running = 0;
const waiting = [];
async function slot(fn) {
  while (running >= POOL) await new Promise((r) => waiting.push(r));
  running++;
  try { return await fn(); } finally { running--; waiting.shift()?.(); }
}

/** One call (its answer cached by the prompt), its real usage in the ledger. Two tries. Stops before the cap. */
async function ask(kind, lang, content, { model = "gpt-5.4", effort = "none" } = {}) {
  const hash = crypto.createHash("sha1").update(`${model}\n${effort}\n${content}`).digest("hex").slice(0, 16);
  const cached = path.join(CACHE, `${lang}-${kind}-${hash}.json`);
  if (fs.existsSync(cached) && !FORCE) { console.log(`  ${lang}/${kind}: cached`); return JSON.parse(fs.readFileSync(cached, "utf8")); }
  return slot(async () => {
    for (let a = 1; a <= 2; a++) {
      if (spent + inFlight + EST[kind] > CAP) throw new Error(`budget: spent ${money(spent)} + running ${money(inFlight)} + this ${money(EST[kind])} > cap $${CAP}`);
      inFlight += EST[kind];
      const t0 = Date.now();
      try {
        const body = { model, response_format: { type: "json_object" }, messages: [{ role: "user", content }] };
        if (effort !== "none") body.reasoning_effort = effort;
        const r = await post(body);
        if (r.status !== 200) {
          const billed = r.status >= 500 ? EST[kind] : 0;
          log({ lang, kind, model, fail: `HTTP ${r.status}`, cost: billed, estimated: billed > 0 });
          throw new Error(`HTTP ${r.status} ${r.text.replace(/sk-[\w*-]+/g, "sk-***").slice(0, 200)}`);
        }
        const j = JSON.parse(r.text);
        const u = j.usage ?? {};
        const tin = u.prompt_tokens ?? 0, cachedIn = u.prompt_tokens_details?.cached_tokens ?? 0, tout = u.completion_tokens ?? 0, reason = u.completion_tokens_details?.reasoning_tokens ?? 0;
        const p = PRICE[model];
        const cost = ((tin - cachedIn) * p.in + cachedIn * p.cached + tout * p.out) / 1e6;
        log({ lang, kind, model, effort, tin, cachedIn, tout, reason, cost, s: Math.round((Date.now() - t0) / 1000) });
        console.log(`  ${lang}/${kind} (${model}${effort !== "none" ? ` ${effort}` : ""}): ${tin} in (${cachedIn} cached), ${tout} out (${reason} reasoning), ${money(cost)}, ${Math.round((Date.now() - t0) / 1000)}s, total ${money(spent)}`);
        let got;
        try { got = JSON.parse(j.choices[0].message.content); } catch { throw new Error("bad JSON"); }
        fs.mkdirSync(CACHE, { recursive: true });
        fs.writeFileSync(cached, JSON.stringify(got));
        return got;
      } catch (e) {
        if (/timeout|ECONNRESET|socket/i.test(e.message)) log({ lang, kind, model, fail: e.message, cost: EST[kind], estimated: true });
        console.error(`  ${lang}/${kind} try ${a}: ${e.message}`);
        if (a === 2 || /budget/.test(e.message)) throw e;
        await new Promise((s) => setTimeout(s, 5000));
      } finally {
        inFlight -= EST[kind];
      }
    }
  });
}

// ---------------------------------------------------------------- letters (as lib/puzzles/word-search gridLetters)

const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const JOINERS = /[\u200B-\u200D\u2060\uFEFF]/g;
const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
function gridLetters(word, lang) {
  if (lang === "en") return [...word.toUpperCase()].filter((ch) => /[A-Z]/.test(ch));
  let w = word.normalize("NFC").replace(JOINERS, "");
  if (lang === "ar" || lang === "fa") w = w.replace(TASHKEEL, "");
  else { try { w = w.toLocaleUpperCase(lang); } catch { w = w.toUpperCase(); } }
  return Array.from(seg.segment(w.normalize("NFC")), (x) => x.segment).filter((g) => /^\p{L}/u.test(g));
}
/** Every square the language's puzzle words use (its starter words and its topic arrowwords). */
function universe(lang) {
  const out = new Set();
  const add = (w) => { if (typeof w === "string" && /^[\p{L}\p{M}\u200C\u200D]+$/u.test(w.trim())) for (const g of gridLetters(w.trim(), lang)) out.add(g); };
  const pw = path.join(ROOT, "public", "play-content", lang, "play-words.json");
  if (fs.existsSync(pw)) { const j = JSON.parse(fs.readFileSync(pw, "utf8")); for (const p of [...(j.kids ?? []), ...(j.adult ?? [])]) add(p.word); }
  const at = path.join(ROOT, "public", "play-content", lang, "arrow-themes.json");
  if (fs.existsSync(at)) { const j = JSON.parse(fs.readFileSync(at, "utf8")); for (const list of Object.values(j.sets ?? {})) for (const e of list) add(e[0]); }
  return out;
}

// ---------------------------------------------------------------- checks

const norm = (s) => String(s ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
const DASH = /[\u2013\u2014]/; // en and em dash
function scriptOk(lang, text) {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (!letters.length) return false;
  const re = new RegExp(`\\p{Script=${SCRIPT[lang] ?? "Latin"}}`, "u");
  return letters.every((ch) => re.test(ch));
}
const STRIP_MARKS = new Set(["Latin", "Cyrillic", "Greek"]);
/** For comparing two writings of the same words: case, accents (where the alphabet adds them), Arabic letter forms. */
function fold(lang, s) {
  let t = String(s ?? "").normalize("NFC").toLocaleLowerCase().replace(/ё/g, "е");
  if (STRIP_MARKS.has(SCRIPT[lang] ?? "Latin")) t = t.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC");
  if (lang === "ar" || lang === "fa") t = t.replace(TASHKEEL, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ي/g, "ی").replace(/ك/g, "ک");
  if (lang === "hi") t = t.replace(/\u0901/g, "\u0902");
  if (lang === "bn") t = t.replace(/\u0981/g, "\u0982");
  return [...t.replace(JOINERS, "")].filter((ch) => /[\p{L}\p{M}]/u.test(ch)).join("");
}
/** Edit distance between two strings (by code point). */
function edits(a, b) {
  const x = [...a], y = [...b];
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[y.length];
}
/** Two wordings of one saying: a few letters apart, or the same words with one swapped. */
function sameSaying(lang, a, b) {
  if (edits(fold(lang, a), fold(lang, b)) <= 3) return true;
  const wa = wordsOf(lang, a).map((w) => fold(lang, w)), wb = wordsOf(lang, b).map((w) => fold(lang, w));
  return wa.length >= 3 && wa.length === wb.length && wa.filter((w, i) => w !== wb[i]).length <= 1;
}
/** The saying's words: by spaces, Thai by its words (the browser's word breaker). */
const thWords = new Intl.Segmenter("th", { granularity: "word" });
const wordsOf = (lang, p) => (lang === "th" ? Array.from(thWords.segment(p.replace(/\s+/g, "")), (x) => x).filter((x) => x.isWordLike).map((x) => x.segment) : p.split(" ").filter((w) => /\p{L}/u.test(w)));

function checkItem(lang, raw, U) {
  if (!raw || typeof raw !== "object") return { why: "shape" };
  let p = norm(raw.p), m = norm(raw.m);
  const b = raw.b === "g56" ? "g56" : raw.b === "g34" ? "g34" : null;
  if (lang === "ru") p = p.replace(/ё/g, "е").replace(/Ё/g, "Е");
  if (lang === "ar" || lang === "fa") p = p.replace(TASHKEEL, "");
  p = p.replace(/[.!।።]+$/u, "").replace(/^["«„“]|["»“”]$/gu, "").trim();
  // A saying starts with a capital where the script has them (the Indonesian came as "bagai ...").
  // (Afrikaans keeps a first "'n" small: "'n Boer maak 'n plan".)
  if (!(lang === "af" && /^['’]n /.test(p))) p = p.replace(/^(\P{L}*)(\p{Ll})/u, (_, pre, ch) => { try { return pre + ch.toLocaleUpperCase(lang); } catch { return pre + ch.toUpperCase(); } });
  const tag = p || "?";
  if (!p || !m || !b) return { why: `${tag}:missing` };
  if (DASH.test(p) || DASH.test(m)) return { why: `${tag}:dash` };
  if (!scriptOk(lang, p) || !scriptOk(lang, m)) return { why: `${tag}:script` };
  const n = wordsOf(lang, p).length;
  if (lang !== "th" && (n < 2 || n > (lang === "vi" ? 10 : 8))) return { why: `${tag}:${n} words` };
  const sq = gridLetters(p, lang);
  if (sq.length < MIN_SQUARES(lang) || sq.length > MAX_SQUARES(lang) + LONG_EXTRA(lang)) return { why: `${tag}:${sq.length} squares` };
  const missing = [...new Set(sq.filter((g) => !U.has(g)))];
  if (missing.length) return { why: `${tag}:never on a board (${missing.join("")})` };
  if ([...m].length > 120 || m.split(" ").length > 20) return { why: `${tag}:meaning long` };
  if (fold(lang, m).includes(fold(lang, p))) return { why: `${tag}:meaning repeats it` };
  return { s: { p, m, b } };
}

// ---------------------------------------------------------------- the three calls

function writePrompt(lang, n) {
  const L = LANGS[lang];
  return `You are compiling a children's puzzle book in ${L}. Each puzzle hides a well-known saying, and after solving it the child reads what the saying means.

List ${n} real, well-known ${L} sayings or proverbs (fixed sayings that people say as a whole) that children aged 8 to 12 who speak ${L} meet at home, in school books or in children's books.

Rules:
- Only sayings that really exist in ${L} in this exact wording, native to ${L} or long established in it. Never invent one. Never translate a saying of another language into ${L} yourself. If you are not sure a saying is real and commonly used in ${L}, leave it out: fewer is far better than a doubtful one.
- Write each in its usual standard wording and spelling, the way it is printed in ${L}. ${NOTE[lang] ?? ""}
- Prefer short sayings: 2 to 5 words, the fewer letters the better (${AIM(lang)} is best), because every letter must be found among the puzzle's squares.
- Give every saying whole, exactly as people say it. If a saying is usually said with a second part, give both parts even when that makes it long (long ones are left out later). Never cut a saying short.
- Suitable for children: nothing frightening, rude, or unkind to any group of people, nothing about alcohol.
- "m": what the saying means, in one short line of simple ${L} for a child of 8 to 10 (at most 14 words): what it teaches, without repeating the saying. No dashes.
- "b": "g34" for a short, simple saying that children of 8 to 10 know; "g56" for one that suits children of 10 to 12. About two thirds g34.

Return JSON only: {"items":[{"p":"the saying","m":"its meaning","b":"g34"}]}`;
}

/** The first words given to the blind completion, and the rest it must find. */
function splitFor(lang, p) {
  const ws = wordsOf(lang, p);
  const k = ws.length <= 2 ? 1 : Math.ceil(ws.length / 2);
  if (lang === "th") return { head: ws.slice(0, k).join(""), rest: ws.slice(k).join(""), missing: ws.length - k, given: k };
  const toks = p.split(" ");
  // the head: the first k words as written (with their punctuation)
  let seen = 0, cut = 0;
  for (let i = 0; i < toks.length; i++) { if (/\p{L}/u.test(toks[i])) seen++; if (seen === k) { cut = i + 1; break; } }
  return { head: toks.slice(0, cut).join(" "), rest: toks.slice(cut).join(" "), missing: ws.length - k, given: k };
}

function completePrompt(lang, heads) {
  const L = LANGS[lang];
  return `Each line below is the beginning of a well-known ${L} saying or proverb, followed by how many words are missing at its end. Write the missing end of each, in its usual ${L} wording.
If you do not know a well-known ${L} saying that begins exactly this way, answer "?". Do not make one up.

${heads.map((h, i) => `${i + 1}. ${h.head} ... (${h.missing} ${h.missing === 1 ? "word" : "words"} missing)`).join("\n")}

Return JSON only: {"answers":[{"i":1,"end":"the missing words, or ?"}]}`;
}

function judgePrompt(lang, items) {
  const L = LANGS[lang];
  return `You are the strict editor of a ${L} puzzle book for children aged 8 to 12. Each puzzle hides a proverb or fixed saying. Each item is a saying with its meaning for a child ("m") and its age band ("b": g34 for ages 8 to 10, g56 for ages 10 to 12).

For each item decide "ok": true only when you are sure that ALL of these hold:
1. It is a real, well-known proverb or fixed saying of ${L}: a piece of folk wisdom that people quote as a saying. Not invented; not a word-for-word translation of a foreign saying that ${L} speakers do not really use; not just a common phrase, greeting, wish, slogan, motto, an idiom that only describes something, or a piece of advice that anyone could word.
2. Children aged 8 to 12 who speak ${L} commonly meet it (at home, at school, in children's books).
3. It is whole (not a shortened part of a longer saying) and in its usual standard wording and spelling.
4. "m" says correctly what the saying means, in simple ${L} that a child understands, in one line.
5. It is suitable for children, and its lesson is a fair one to teach a child.${THIN.has(lang) ? `
Few sources are written in ${L}: be especially strict. If you are not certain that native ${L} speakers really use this saying in this exact wording, and that the meaning given is its real meaning, say false.` : ""}
Also give "b": the band you would give it.

${items.map((s, i) => `${i + 1}. ${s.p}\n   m: ${s.m}\n   b: ${s.b}`).join("\n")}

Return JSON only: {"items":[{"i":1,"ok":true,"b":"g34","why":"a short reason in English when ok is false"}]}`;
}

/** The second blind test (the thinly written languages): the end of each saying, the beginning to find. */
function reversePrompt(lang, tails) {
  const L = LANGS[lang];
  return `Each line below is the END of a well-known ${L} saying or proverb, with how many words are missing at its beginning. Write the missing beginning of each, in its usual ${L} wording.
If you do not know a well-known ${L} saying that ends exactly this way, answer "?". Do not make one up.

${tails.map((h, i) => `${i + 1}. ... ${h.rest} (${h.given} ${h.given === 1 ? "word" : "words"} missing before it)`).join("\n")}

Return JSON only: {"answers":[{"i":1,"start":"the missing words, or ?"}]}`;
}

/** Another round of writing, with what was already tried. */
function morePrompt(lang, n, tried) {
  return `${writePrompt(lang, n)}

These are already in the book or were turned down; do not give any of them again, in any wording:
${tried.join(" | ")}`;
}

// ---------------------------------------------------------------- one language

const OUT_DIR = (lang) => path.join(ROOT, "public", "play-content", lang);
const MANIFEST = path.join(ROOT, "src", "lib", "play-content", "sayings-langs.json");
const REPORT = flag("report", path.join(path.dirname(LEDGER), "report"));

/**
 * One language, incrementally: every write the cache holds for it gives the
 * candidates; a candidate's blind tests and verdict are kept by its letters
 * (report/<lang>.decisions.json), so a rerun pays only for new candidates and
 * for new rules. `more`: one more writing round when fewer than 30 are kept.
 */
async function buildLang(lang, n, write, more) {
  const U = universe(lang);
  if (!U.size) { console.log(`${lang}: no puzzle words`); return null; }
  fs.mkdirSync(REPORT, { recursive: true });
  const decFile = path.join(REPORT, `${lang}.decisions.json`);
  const dec = fs.existsSync(decFile) ? JSON.parse(fs.readFileSync(decFile, "utf8")) : {};
  const saveDec = () => fs.writeFileSync(decFile, JSON.stringify(dec, null, 1));
  // Every write so far (this round's first, then the cache's others).
  await ask("write", lang, writePrompt(lang, n));
  const writes = () => (fs.existsSync(CACHE) ? fs.readdirSync(CACHE).filter((x) => x.startsWith(`${lang}-write-`)).map((x) => JSON.parse(fs.readFileSync(path.join(CACHE, x), "utf8"))) : []);
  const candidates = () => {
    const out = new Map();
    const drops = [];
    for (const w of writes()) for (const r of Array.isArray(w?.items) ? w.items : []) {
      const c = checkItem(lang, r, U);
      if (!c.s) { drops.push({ step: "code", why: c.why }); continue; }
      const k = fold(lang, c.s.p);
      if (!out.has(k)) out.set(k, c.s);
    }
    return { out, drops };
  };
  const tried = () => [...new Set(writes().flatMap((w) => (Array.isArray(w?.items) ? w.items : []).map((r) => norm(r?.p)).filter(Boolean)))];
  const keptNow = () => [...candidates().out].filter(([k]) => dec[k]?.complete === true && (!THIN.has(lang) || dec[k]?.reverse === true) && dec[k]?.judge?.ok === true);

  const verify = async () => {
    const { out } = candidates();
    // 1. Blind completion from the first words.
    const toComplete = [...out].filter(([k]) => dec[k]?.complete === undefined);
    if (toComplete.length) {
      const heads = toComplete.map(([, s]) => splitFor(lang, s.p));
      const got = await ask("complete", lang, completePrompt(lang, heads), { model: COMPLETE_MODEL });
      const ans = new Map((Array.isArray(got?.answers) ? got.answers : []).map((a) => [Number(a.i), String(a.end ?? "")]));
      toComplete.forEach(([k], i) => {
        const end = ans.get(i + 1) ?? "?";
        const f = fold(lang, end);
        // the end alone, or the whole saying written out again
        const ok = !!f && (f === fold(lang, heads[i].rest) || f === fold(lang, `${heads[i].head} ${heads[i].rest}`));
        dec[k] = { ...(dec[k] ?? {}), p: out.get(k).p, complete: ok, got: ok ? undefined : `${heads[i].head} ... ${end}` };
      });
      saveDec();
    }
    // 2. The thinly written languages: blind again, from the end.
    if (THIN.has(lang)) {
      const toReverse = [...out].filter(([k]) => dec[k]?.complete === true && dec[k]?.reverse === undefined);
      if (toReverse.length) {
        const tails = toReverse.map(([, s]) => splitFor(lang, s.p));
        const got = await ask("complete", lang, reversePrompt(lang, tails), { model: COMPLETE_MODEL });
        const ans = new Map((Array.isArray(got?.answers) ? got.answers : []).map((a) => [Number(a.i), String(a.start ?? "")]));
        toReverse.forEach(([k], i) => {
          const st = ans.get(i + 1) ?? "?";
          const f = fold(lang, st);
          const ok = !!f && (f === fold(lang, tails[i].head) || f === fold(lang, `${tails[i].head} ${tails[i].rest}`));
          dec[k] = { ...dec[k], reverse: ok, gotReverse: ok ? undefined : `${st} ... ${tails[i].rest}` };
        });
        saveDec();
      }
    }
    // 3. The strict editor (v2 rules), on what passed the blind tests.
    const toJudge = [...out].filter(([k]) => dec[k]?.complete === true && (!THIN.has(lang) || dec[k]?.reverse === true) && (dec[k]?.judge === undefined || dec[k]?.judge?.v !== 2));
    for (let i = 0; i < toJudge.length; i += 40) {
      const part = toJudge.slice(i, i + 40);
      const got = await ask("judge", lang, judgePrompt(lang, part.map(([, s]) => s)), { effort: THIN.has(lang) ? "high" : "medium" });
      const v = new Map((Array.isArray(got?.items) ? got.items : []).map((x) => [Number(x.i), x]));
      part.forEach(([k], j) => {
        const x = v.get(j + 1);
        dec[k] = { ...dec[k], judge: { v: 2, ok: x?.ok === true, b: x?.b === "g56" || x?.b === "g34" ? x.b : undefined, why: x?.ok === true ? undefined : String(x?.why ?? "no verdict") } };
      });
      saveDec();
    }
  };

  await verify();
  if (more && keptNow().length < 30) {
    await ask("write", lang, morePrompt(lang, n, tried()));
    await verify();
  }

  const { out, drops } = candidates();
  for (const [k, s] of out) {
    const d = dec[k] ?? {};
    if (d.complete === false) drops.push({ step: "complete", why: `${s.p} | got: ${d.got}` });
    else if (THIN.has(lang) && d.reverse === false) drops.push({ step: "reverse", why: `${s.p} | got: ${d.gotReverse}` });
    else if (d.judge && !d.judge.ok) drops.push({ step: "judge", why: `${s.p} | ${d.judge.why}` });
  }
  // The shorter first when there are more than 40 (they fit more boards); a long one is for the hard board.
  // One wording of a saying only (Терпение / Терпенье и труд..., Вода / Капля камень точит): the shorter stays.
  let kept = keptNow().map(([k, s]) => ({ ...s, b: bandFor(lang, s.p, dec[k].judge.b ?? s.b) }));
  kept = kept.sort((a, b) => gridLetters(a.p, lang).length - gridLetters(b.p, lang).length);
  const one = [];
  const reviewOut = new Set((REVIEW_OUT[lang] ?? []).map((p) => fold(lang, p)));
  for (const s of kept) {
    if (reviewOut.has(fold(lang, s.p))) { drops.push({ step: "review", why: s.p }); continue; }
    const twin = one.find((x) => sameSaying(lang, x.p, s.p));
    if (twin) drops.push({ step: "twin", why: `${s.p} | ${twin.p}` });
    else one.push(s);
  }
  kept = one.slice(0, 40);
  const g34 = kept.filter((s) => s.b === "g34").length;
  const count = (st) => drops.filter((d) => d.step === st).length;
  console.log(`${lang}: ${out.size} candidates, kept ${kept.length} (${g34} g34, ${kept.length - g34} g56); dropped ${count("code")} in code, ${count("complete")} by completion, ${count("reverse")} by the reverse test, ${count("judge")} by the judge, ${count("twin")} as another wording`);
  fs.writeFileSync(path.join(REPORT, `${lang}.json`), JSON.stringify({ lang, candidates: out.size, kept, drops }, null, 1));
  const file = path.join(OUT_DIR(lang), "sayings.json");
  if (write && kept.length && !UNPLACEABLE.has(lang)) {
    fs.mkdirSync(OUT_DIR(lang), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify({ items: kept }, null, 0).replace(/\},\{/g, "},\n{")}\n`);
  } else if (write && fs.existsSync(file)) fs.unlinkSync(file);
  return kept;
}

// ---------------------------------------------------------------- the box's wording

function copyPrompt(langs, themeCopy) {
  return `A children's arrowword puzzle (a crossword with the clues inside the grid) can hide a well-known saying: the letters in its numbered squares spell the saying, and when it is complete its meaning shows. Write three short interface texts for it in each language below, natively and naturally for children aged 8 to 12 (not a word-for-word translation), using the same words for the puzzle's squares as the existing texts given for that language:
- "saying": the label above the boxes, like English "The hidden saying" (Hebrew "הפתגם הנסתר"); use the language's usual word for a saying or proverb.
- "sayingLine": one line explaining it, like English "The letters in the numbered squares make a saying".
- "meaning": the label before the saying's meaning, like English "Meaning" (Hebrew "פירוש").
No dashes. Address the child as the existing texts do.

${langs.map((l) => `${l} (${LANGS[l]}): existing texts: "hidden" = ${JSON.stringify(themeCopy[l]?.hidden ?? "")}, "hiddenLine" = ${JSON.stringify(themeCopy[l]?.hiddenLine ?? "")}`).join("\n")}

Return JSON only: {${langs.map((l) => `"${l}":{"saying":"","sayingLine":"","meaning":""}`).join(",")}}`;
}

function readManifest() { return fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, "utf8")) : { langs: {} }; }
function writeManifest(m) {
  const langs = Object.fromEntries(Object.keys(m.langs).sort().map((l) => [l, m.langs[l]]));
  fs.writeFileSync(MANIFEST, `${JSON.stringify({ langs }, null, 1)}\n`);
}
/** Which languages have a bank on disk, with its size; the wording kept. */
function syncManifest() {
  const m = readManifest();
  for (const l of Object.keys(LANGS)) {
    const f = path.join(OUT_DIR(l), "sayings.json");
    const n = fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, "utf8")).items ?? []).length : 0;
    if (n) m.langs[l] = { ...(m.langs[l] ?? {}), n };
    else delete m.langs[l];
  }
  writeManifest(m);
  return m;
}

async function buildCopy(list) {
  const themeCopy = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "components", "play", "arrowword-themes-langs.json"), "utf8"));
  const m = readManifest();
  for (let i = 0; i < list.length; i += 10) {
    const batch = list.slice(i, i + 10);
    const got = await ask("copy", batch.join(","), copyPrompt(batch, themeCopy), { effort: "low" });
    for (const l of batch) {
      const r = got?.[l];
      const ok = r && ["saying", "sayingLine", "meaning"].every((k) => typeof r[k] === "string" && norm(r[k]) && !DASH.test(r[k]) && scriptOk(l, r[k]));
      if (!ok) { console.log(`  ${l}: copy rejected ${JSON.stringify(r)}`); continue; }
      // Persian in its standard spelling, with the half-space (ZWNJ) inside words (حرف‌های, ضرب‌المثل, می‌سازند).
      const fa = (t) => (l === "fa" ? t.replace(/ (ها|های|هایی|دار)(?=\s|$)/g, "\u200c$1").replace(/(^|\s)(می|نمی) (?=\S)/g, "$1$2\u200c").replace(/ضرب المثل/g, "ضرب\u200cالمثل") : t);
      m.langs[l] = { ...(m.langs[l] ?? {}), saying: fa(norm(r.saying)), sayingLine: fa(norm(r.sayingLine).replace(/\.$/, "")), meaning: fa(norm(r.meaning).replace(/[:：]$/, "")) };
    }
  }
  writeManifest(m);
}

// ---------------------------------------------------------------- main

const [mode, which = ""] = argv.filter((x) => !x.startsWith("--"));
const all = Object.keys(LANGS);
const list = which === "all" ? all : which.split(",").filter(Boolean);
if (!["measure", "content", "copy", "manifest"].includes(mode) || (mode !== "manifest" && (!list.length || list.some((l) => !LANGS[l])))) {
  console.error(`usage: measure|content|copy|manifest <${all.join(" ")} | all> [--n=48] [--more] [--cap=15] [--ledger=file.jsonl] [--cache=dir] [--report=dir] [--complete=gpt-5.4]`);
  process.exit(1);
}
console.log(`ledger ${LEDGER}: spent so far ${money(spent)}, cap $${CAP}`);
if (mode === "manifest") { syncManifest(); }
else if (mode === "copy") { await buildCopy(list.filter((l) => readManifest().langs[l])); }
else {
  const write = mode === "content";
  const todo = list;
  const results = await Promise.allSettled(todo.map((l) => buildLang(l, N, write, argv.includes("--more"))));
  results.forEach((r, i) => { if (r.status === "rejected") console.error(`${todo[i]}: ${r.reason?.message ?? r.reason}`); });
  if (write) syncManifest();
}
console.log(`total spent ${money(spent)} of $${CAP}`);
