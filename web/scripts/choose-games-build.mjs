#!/usr/bin/env node
/**
 * Opposites, synonyms (relations) and connecting words (connectives) in
 * every UI language beyond Hebrew (Gadi 2026-12-24: every game in every
 * language, the words and the screen in the child's own language). Hebrew
 * keeps its checked banks (src/lib/play-content/relations-he.json and
 * connectives-he.json); this writes a native bank of the same shape for
 * each other language, English included:
 *
 *   web/public/play-content/<lang>/relations.json    RelationItem[]   { w, kind, a, d[3], ex, band }
 *   web/public/play-content/<lang>/connectives.json  ConnectiveItem[] { s, o[4], a, role, band }
 *   web/src/lib/play-content/choose-content-langs.json  which languages have a full bank
 *   web/src/components/play/choose-copy-langs.json       the games' screen texts (step "copy")
 *
 * loaded by lib/play-content/relations-remote.ts before a game starts.
 *
 * Each band (g12, g34, g56, up) is written by one call in the language
 * itself (its own pairs and its own connecting words, never translated from
 * Hebrew), then every item is checked in code and dropped when it fails:
 * one word each (the language's script, no dash), four different options,
 * the answer among them, the example sentence holding the word (and for an
 * opposite the answer too) in the same written form, no repeats; a
 * connective's right option from its role's list and the three wrong ones
 * from other roles. Then a blind solve per band: a second call sees each
 * item without its answer and names EVERY option that fits; an item is kept
 * only when exactly the right one does and the sentence reads as correct,
 * natural and child-safe (for the relations only with --rel-verify: the
 * budget, see N_OPP).
 *
 * The connective's role is stored with the Hebrew bank's key (הוספה, ניגוד, ...)
 * so both banks share one type; the screen shows each role in the player's
 * language.
 *
 * Usage (from web/):
 *   node scripts/choose-games-build.mjs ru --cache=<dir>                  one language, both games
 *   node scripts/choose-games-build.mjs all --cache=<dir> --budget=38     every missing language, 4 at a time
 *   node scripts/choose-games-build.mjs ru --only=relations|connectives|copy
 *   node scripts/choose-games-build.mjs manifest                          rewrite choose-content-langs.json
 *   --force rebuilds existing files (raw answers in the cache are reused, so a rerun after a
 *   change to the checks costs nothing).
 * Every call's tokens go to <cache>/ledger.jsonl; --budget stops new calls once the ledger, a guess
 * for every failed call and a guess for the calls in flight reach it (gpt-5.4 $2.5 in / $15 out per
 * million). Uses OPENAI_API_KEY from web/.env.local, never printed.
 */
import fs from "node:fs";
import https from "node:https";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");

export const LANGS = {
  en: "English", ar: "Arabic (Modern Standard Arabic as taught in school)", ru: "Russian", af: "Afrikaans", am: "Amharic", bn: "Bengali",
  cs: "Czech", da: "Danish", de: "German", el: "Greek", es: "Spanish", fa: "Persian (Farsi)", fil: "Filipino (Tagalog)",
  fr: "French", hi: "Hindi", hu: "Hungarian", id: "Indonesian", it: "Italian", ja: "Japanese", ko: "Korean", nl: "Dutch",
  nr: "isiNdebele (South African Ndebele)", nso: "Sepedi (Northern Sotho)", pl: "Polish", pt: "Portuguese",
  sk: "Slovak", ss: "siSwati", st: "Sesotho (Southern Sotho)", sw: "Swahili", th: "Thai", tn: "Setswana",
  tr: "Turkish", ts: "Xitsonga", uk: "Ukrainian", ve: "Tshivenda", vi: "Vietnamese", xh: "isiXhosa",
  "zh-CN": "Simplified Chinese (Mandarin)", "zh-TW": "Traditional Chinese (Mandarin, Taiwan)", zu: "isiZulu",
};
const SCRIPT = {
  ar: "Arabic", fa: "Arabic", ru: "Cyrillic", uk: "Cyrillic", el: "Greek", hi: "Devanagari", bn: "Bengali", am: "Ethiopic",
  th: "Thai", ko: "Hangul", ja: "Japanese", "zh-CN": "Han", "zh-TW": "Han",
};
const scriptRe = (lang) => {
  const s = SCRIPT[lang] ?? "Latin";
  if (s === "Japanese") return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
  return new RegExp(`\\p{Script=${s}}`, "u");
};
/** Written without spaces between words: a word is found inside the sentence as a substring. */
const NO_SPACES = new Set(["ja", "zh-CN", "zh-TW", "th"]);
/** A word takes prefixes and concords inside a sentence (the Nguni languages: "ubanzi", not "banzi"): the
 *  example sentence may inflect it, and the check finds it inside a longer word. Asking for the bare form made the
 *  first isiZulu and isiXhosa sentences ungrammatical (2026-12-24), so these languages also get the blind solve. */
const AFFIXED = new Set(["zu", "xh", "ss", "nr"]);
/** How many space-separated parts one word may have (Vietnamese syllables; the Sotho-Tswana, Venda and Tsonga spelling writes a concord apart). */
const WORD_PARTS = { vi: 2, st: 2, tn: 2, nso: 2, ve: 2, ts: 2 };

const BANDS = ["g12", "g34", "g56", "up"];
const BAND_DESC = {
  g12: "grades 1 and 2 (ages 6 to 8): the simplest everyday words a young child knows and uses",
  g34: "grades 3 and 4 (ages 8 to 10): everyday words of a good young reader",
  g56: "grades 5 and 6 (ages 10 to 12): richer words from school books, still common",
  up: "middle school, high school and adults (ages 12 and up): precise words of books and newspapers, never rare, archaic or slang",
};
/** The connective roles: an English id for the prompt, the Hebrew bank's key in the file. */
const ROLES = {
  add: ["הוספה", "adds one more thing (and, also)"],
  contrast: ["ניגוד", "joins two opposite or different things (but)"],
  concession: ["ויתור", "something happens even though something could have stopped it (although)"],
  cause: ["סיבה", "says why (because)"],
  result: ["תוצאה", "says what happened because of it (so, therefore)"],
  purpose: ["תכלית", "says what for (in order to, so that)"],
  condition: ["תנאי", "says what has to happen first (if, unless)"],
  time: ["זמן", "says when (when, after, before, then)"],
  choice: ["ברירה", "one of two (or)"],
};
const ROLES_OF = { g12: ["add", "contrast", "cause", "result", "condition", "time", "choice"], g34: Object.keys(ROLES), g56: Object.keys(ROLES), up: Object.keys(ROLES) };
/** A language counts as having a bank when every band keeps at least this many (the games top a thin band up from its neighbours). */
const MIN_REL_KIND = 6, MIN_CONN = 8;

const LANG_NOTE = {
  ar: "Arabic: never use و or ف as an option (they are written joined to the next word); use connecting words written as separate words (ثم، لكن، لأن، إذا، عندما، أو، لذلك، كي، رغم أن، بينما ...).",
  fa: "Persian: write the connecting words as separate words, as in school books (و، اما، چون، اگر، وقتی، یا، پس، تا، با اینکه ...).",
  ja: "Japanese: write the sentence as Japanese is written, with no spaces, and the blank with no spaces around it. Options may be conjunctions (だから、でも、それから、または) or conjunctive particles that follow a complete verb or adjective form (から、ので、のに、けれど、ために); never an ending that changes the verb's form. Use the kana and kanji a child of that age reads.",
  "zh-CN": "Chinese: write the sentence with no spaces, the blank with no spaces around it, Chinese punctuation.",
  "zh-TW": "Chinese: traditional characters as written in Taiwan, no spaces, the blank with no spaces around it, Chinese punctuation.",
  th: "Thai: write as Thai is written (spaces only between clauses), the blank with no spaces around it unless Thai puts one there.",
};

// ─── Calls, cache and ledger ─────────────────────────────────────────

const argv = process.argv.slice(2);
const flag = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const CACHE = path.resolve(flag("cache") ?? path.join(os.tmpdir(), "gadit-choose-build"));
const LEDGER = path.join(CACHE, "ledger.jsonl");
const BUDGET = Number(flag("budget") ?? Infinity);
/** Asked per band. Russian, the measured language, was built at 22 + 20 and 42 (165 and 158 kept, $1.63);
 *  40 languages at that size would pass the task's $40 cap, so the rest ask for fewer. */
const N_OPP = Number(flag("opp") ?? 15), N_SYN = Number(flag("syn") ?? 13), N_CONN = Number(flag("conn") ?? 20);
/** The blind solve of the relations (Russian: 3 of 168 dropped, $0.15): only with --rel-verify; the connectives always have it. */
const REL_VERIFY = argv.includes("--rel-verify");
/** A guess of what one call costs, counted for a call that failed or is still running (budget guard). */
const EST = 0.12;
let inflight = 0, lostRun = 0, spentRun = 0;

function ledgerSum() {
  if (!fs.existsSync(LEDGER)) return 0;
  return fs.readFileSync(LEDGER, "utf8").split("\n").filter(Boolean).reduce((s, l) => { try { return s + (JSON.parse(l).cost ?? 0); } catch { return s; } }, 0);
}
function ledger(rec) { fs.mkdirSync(CACHE, { recursive: true }); fs.appendFileSync(LEDGER, JSON.stringify({ t: new Date().toISOString(), ...rec }) + "\n"); }

let KEY = "";
function key() {
  if (KEY) return KEY;
  const env = fs.readFileSync(path.join(ROOT, ".env.local"), "utf8");
  KEY = (env.match(/^OPENAI_API_KEY=(.*)$/m)?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
  if (!KEY) { console.error("OPENAI_API_KEY missing in web/.env.local"); process.exit(1); }
  return KEY;
}

/** Through node:https: Node's fetch gives up after 300 s without a byte, and a long reasoning answer can take longer. */
function post(body) {
  return new Promise((resolve, reject) => {
    const req = https.request("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key()}` },
    }, (res) => {
      const parts = [];
      res.on("data", (c) => parts.push(c));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(parts).toString("utf8") }));
      res.on("error", reject);
    });
    req.setTimeout(15 * 60 * 1000, () => req.destroy(new Error("timeout 15 min")));
    req.on("error", reject);
    req.end(JSON.stringify(body));
  });
}

class BudgetError extends Error {}

/** One JSON answer for `prompt`, from the cache when it is there. */
async function ask(cacheName, lang, step, prompt) {
  const file = path.join(CACHE, "raw", `${cacheName}.json`);
  if (fs.existsSync(file) && !argv.includes("--fresh")) return JSON.parse(fs.readFileSync(file, "utf8"));
  for (let attempt = 0; attempt < 2; attempt++) {
    const spent = ledgerSum();
    if (spent + inflight * EST >= BUDGET) throw new BudgetError(`budget reached (~$${spent.toFixed(2)} in the ledger, ${inflight} running)`);
    inflight++;
    try {
      const r = await post({ model: "gpt-5.4", reasoning_effort: "medium", response_format: { type: "json_object" }, messages: [{ role: "user", content: prompt }] });
      if (r.status !== 200) throw new Error(`HTTP ${r.status} ${r.text.slice(0, 160)}`);
      const j = JSON.parse(r.text);
      const u = j.usage ?? {};
      const tin = u.prompt_tokens ?? 0, tout = u.completion_tokens ?? 0;
      const cost = (tin * 2.5 + tout * 15) / 1e6;
      spentRun += cost;
      ledger({ lang, step, tin, tout, reason: u.completion_tokens_details?.reasoning_tokens ?? null, cost });
      const data = JSON.parse(j.choices[0].message.content);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(data));
      return data;
    } catch (e) {
      if (e instanceof BudgetError) throw e;
      // a dropped call may still be billed: counted as a guess
      lostRun += EST;
      ledger({ lang, step, failed: String(e.message).slice(0, 120), cost: EST });
      console.error(`${lang} ${step} try ${attempt + 1}: ${e.message} (counted as ~$${EST})`);
      await new Promise((s) => setTimeout(s, 4000));
    } finally { inflight--; }
  }
  throw new Error(`${lang} ${step} failed`);
}

// ─── Text checks ─────────────────────────────────────────────────────

const norm = (s) => String(s ?? "").normalize("NFC").replace(/[’ʼ]/g, "'").replace(/\s+/g, " ").trim();
const low = (lang, s) => { try { return s.toLocaleLowerCase(lang); } catch { return s.toLowerCase(); } };
const DASH = /[—–―‒]/;
/** Between words: spaces and punctuation of every script here (not the ZWNJ, which is inside Persian words; not the apostrophe and hyphen, see below). */
const SEP = /[\s.,!?;:"«»“”„‟‚()[\]{}¿¡،؛؟。、，！？；：「」『』（）…·•।॥።፣፤፥፦፧]+/u;

/** The share of letters written in the language's script (0 for a text with no letters). */
function inScript(lang, text) {
  const letters = (text.match(/\p{L}/gu) ?? []).filter((ch) => !/[\p{Script=Common}\p{Script=Inherited}]/u.test(ch));
  if (!letters.length) return 0;
  const re = scriptRe(lang);
  return letters.filter((ch) => re.test(ch)).length / letters.length;
}

/** The sentence holds `word` in exactly that written form (any case). */
function holds(lang, sentence, word) {
  const s = low(lang, sentence), w = low(lang, word);
  if (NO_SPACES.has(lang) || AFFIXED.has(lang)) return s.includes(w);
  const spaced = (t) => ` ${t.split(SEP).filter(Boolean).join(" ")} `;
  // with the apostrophe inside the word (Ukrainian м'який) and as a break (French l'école)
  return [spaced(s), spaced(s.replace(/'/g, " "))].some((x) => x.includes(` ${w} `));
}

/** One word in the language's script. */
function wordOk(lang, w, maxParts = WORD_PARTS[lang] ?? 1) {
  if (!w || w.length > 30 || DASH.test(w) || /[\d_"«»()[\]{}:;!?.,،؟]/.test(w)) return false;
  if (NO_SPACES.has(lang) && /\s/.test(w)) return false;
  if (w.split(" ").length > maxParts) return false;
  return inScript(lang, w) === 1;
}

/** A stable shuffle (seeded by the item's text), so a rerun reads the same order and the blind solve's cache still applies. */
function seededShuffle(arr, seedText) {
  let h = 2166136261;
  for (const ch of seedText) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const rnd = () => { h = (Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0; return (h >>> 0) / 4294967296; };
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ─── Relations ───────────────────────────────────────────────────────

/** The levels of one call, with what each means. */
const levels = (bands) => bands.map((b) => `- ${b}: ${BAND_DESC[b]}`).join("\n");

function relPrompt(lang, bands) {
  const name = LANGS[lang];
  const parts = WORD_PARTS[lang] ? ` (in ${name} a word may be written in ${WORD_PARTS[lang]} parts with a space, as ${name} spelling writes it; no longer phrases)` : NO_SPACES.has(lang) ? "" : " (no spaces inside it)";
  return `Build the bank of a word game for children whose home language is ${name}: "opposites and synonyms". A word is shown with four options; the child picks its opposite, or the word that means almost the same.

The levels (the item's "band"):
${levels(bands)}

For EACH level write ${N_OPP} OPPOSITE items and ${N_SYN} SYNONYM items that fit that level (a higher level has less common, more precise words than a lower one).

Each item: {"band": the level, "w": the word, "kind": "opp" or "syn", "a": the right answer, "d": three wrong options, "ex": an example sentence}
- "w": a common ${name} word a child at this level knows well (an adjective, a verb, an adverb or a noun), written in its most common form and spelling.
- For "opp": "a" is the clear everyday opposite of "w" that a ${name} teacher would give (like hot and cold, open and close, early and late), the same part of speech and the same form (gender, number, tense). Prefer a different word to the same word with a negative prefix.
- For "syn": "a" is a word that means the same or almost the same as "w" in its common sense, the same part of speech and the same form, and natural in the same sentence (like big and large). Not a word of the same root, not a wider or a narrower word.
- "d": three wrong options of the same part of speech, form and level, each clearly NOT an opposite and NOT a synonym of "w" in any common sense, and not close in meaning to "a" either (for an adjective: three unrelated adjectives).
- "ex": one short natural sentence (5 to 14 words) a child at this level understands, about everyday life. For "opp" it contains both "w" and "a", each written exactly as in the item (the same letters, no other ending, nothing glued to it), so the contrast is clear. For "syn" it contains "w" written exactly as in the item.
- "w", "a" and each of "d" is ONE word${parts}, in ${name} script, no proper names, no abbreviations, nothing in brackets.
${AFFIXED.has(lang) ? `- In ${name} a word takes its prefix or concord in a sentence. Write "w", "a" and "d" in the form a ${name} teacher writes in a list of opposites and synonyms, and write "ex" as correct, natural ${name}: there the words take the prefixes and concords grammar needs (the stem of "w", and for an opposite of "a", must still be visible inside the sentence). Never leave a word without the concord the sentence needs.\n` : ""}
- Natural ${name} pairs, the ones ${name} children learn at school; never translated from another language. Everything in ${name}: no transliteration, no English.
- In one level all "w" different from each other and no pair twice (not reversed either); across levels, mostly different words.
- Never use the dash characters "—" or "–". The short hyphen "-" inside a word stays wherever the spelling needs it.
- Child-safe and calm: no death, violence, weapons, illness, religion, politics, alcohol or romance.

Answer with JSON only: {"items":[{"band":"${bands[0]}","w":"...","kind":"opp","a":"...","d":["...","...","..."],"ex":"..."}]}`;
}

/** `fixed`: the band of a one-band answer (the first, per-band calls); otherwise each item names its band. */
function cleanRelations(lang, bands, raw, fixed) {
  const out = [], dropped = [];
  const seenPair = new Set(), seenW = new Set();
  for (const x of Array.isArray(raw?.items) ? raw.items : []) {
    const w = norm(x?.w), a = norm(x?.a), kind = x?.kind, ex = norm(x?.ex), band = fixed ?? x?.band;
    const d = [...new Set((Array.isArray(x?.d) ? x.d : []).map(norm).filter(Boolean))];
    const tag = `${w}/${a}`;
    if (!bands.includes(band)) { dropped.push(`${tag}:band ${band}`); continue; }
    if (kind !== "opp" && kind !== "syn") { dropped.push(`${tag}:kind`); continue; }
    if (!wordOk(lang, w) || !wordOk(lang, a)) { dropped.push(`${tag}:word`); continue; }
    if (d.length !== 3 || !d.every((y) => wordOk(lang, y))) { dropped.push(`${tag}:options`); continue; }
    const lw = low(lang, w), la = low(lang, a);
    const opts = [la, ...d.map((y) => low(lang, y))];
    if (new Set([lw, ...opts]).size !== 5) { dropped.push(`${tag}:repeat`); continue; }
    const min = NO_SPACES.has(lang) ? 1 : 3;
    if (Math.min(lw.length, la.length) >= min && (lw.includes(la) || la.includes(lw))) { dropped.push(`${tag}:same-stem`); continue; }
    if (!ex || ex.length > 200 || DASH.test(ex) || inScript(lang, ex) < 0.95) { dropped.push(`${tag}:sentence`); continue; }
    if (!holds(lang, ex, w) || (kind === "opp" && !holds(lang, ex, a))) { dropped.push(`${tag}:not-in-sentence`); continue; }
    const pk = `${band}|${kind === "opp" ? [lw, la].sort().join("|") : `${lw}|${la}`}`;
    if (seenPair.has(pk) || seenW.has(`${band}|${kind}|${lw}`)) { dropped.push(`${tag}:dup`); continue; }
    seenPair.add(pk); seenW.add(`${band}|${kind}|${lw}`);
    out.push({ w, kind, a, d, ex, band });
  }
  return { out, dropped };
}

const relKey = (it) => `${it.kind}|${it.w}|${it.a}|${it.d.join(",")}|${it.ex}`;

function relVerifyPrompt(lang, items) {
  const name = LANGS[lang];
  const list = items.map((it, i) => ({ i, word: it.w, task: it.kind === "opp" ? "opposite" : "synonym", options: seededShuffle([it.a, ...it.d], relKey(it)), sentence: it.ex }));
  return `You check the items of a ${name} word game for children, as a strict ${name} teacher. Each item: a word, a task ("opposite" or "synonym"), four options and an example sentence.

For each item:
- "fit": the indices (0 to 3) of ALL options that are a correct answer. For "opposite": an option that means the opposite of the word in a common, everyday sense. For "synonym": an option that means the same or almost the same as the word in a common sense. Judge every option on its own; there may be none, one or several.
- "ok": false when the word, an option or the sentence is not correct, natural ${name} (spelling, grammar, form, a real word), when the sentence does not use the word in the sense being tested, when the level is far too hard for a child, or when anything is not suitable for children. Otherwise true.

Answer with JSON only: {"r":[{"i":0,"fit":[2],"ok":true}]}

Items:
${JSON.stringify(list)}`;
}

// ─── Connectives ─────────────────────────────────────────────────────

function connPrompt(lang, bands) {
  const name = LANGS[lang];
  const roles = Object.keys(ROLES).filter((r) => bands.some((b) => ROLES_OF[b].includes(r)));
  const limited = bands.filter((b) => ROLES_OF[b].length < roles.length);
  return `Build the bank of a grammar game for children whose home language is ${name}: "connecting words" (the conjunctions and linking words of ${name}). A sentence is shown with one blank and four connecting words; exactly one fits. After the answer the child sees what that connecting word does (its role).

The levels (the item's "band"):
${levels(bands)}

The roles, with what each does:
${roles.map((r) => `- ${r}: ${ROLES[r][1]}`).join("\n")}
${limited.map((b) => `Level ${b} uses only these roles: ${ROLES_OF[b].join(", ")}.`).join("\n")}

First "lex": for each role, the ${name} connecting words of that role that children and young people know (2 to 8 each, from the simplest to those older pupils learn), written as they stand in a sentence. ${name}'s own connecting words, the ones taught in ${name} schools; never translations of English ones. A word that does two roles may stand in both lists.

Then "items": for EACH level, ${N_CONN} sentences at that level, spread over the roles of that level (at least 2 for each role); a higher level has longer sentences and the connecting words older pupils learn.
Each item: {"band": the level, "s": the sentence with "____" (four underscores) where the connecting word goes, "o": four different connecting words, "a": the index (0 to 3) of the right one in "o", "role": the role of the right one}
- The right one is in lex[role]. The three wrong ones are from the lists of OTHER roles, and none of them gives a correct, sensible sentence in the blank, in grammar or in meaning.
- Exactly one blank. With the right word in place the sentence is correct, natural ${name} of 6 to 16 words, about children's everyday life (school, family, friends, games, nature, animals, food).
- Each connecting word stands on its own as a word or words (nothing glued to the next word). When the blank starts the sentence the options are still written in lowercase (unless ${name} has no capital letters).
${LANG_NOTE[lang] ? `- ${LANG_NOTE[lang]}\n` : ""}- No sentence twice. Everything in ${name} script; no transliteration, no English.
- Never use the dash characters "—" or "–". The short hyphen "-" inside a word stays wherever the spelling needs it.
- Child-safe and calm: no death, violence, weapons, illness, religion, politics, alcohol or romance.

Answer with JSON only: {"lex":{"${roles[0]}":["...","..."]},"items":[{"band":"${bands[0]}","s":"...","o":["...","...","...","..."],"a":0,"role":"${roles[0]}"}]}`;
}

/** `fixed`: the band of a one-band answer (the first, per-band calls); otherwise each item names its band. */
function cleanConnectives(lang, bands, raw, fixed) {
  const out = [], dropped = [];
  const lex = {};
  for (const r of Object.keys(ROLES)) lex[r] = new Set((Array.isArray(raw?.lex?.[r]) ? raw.lex[r] : []).map((x) => low(lang, norm(x))).filter(Boolean));
  const all = new Set(Object.values(lex).flatMap((x) => [...x]));
  const seen = new Set();
  const maxParts = lang === "vi" ? 5 : 4;
  for (const x of Array.isArray(raw?.items) ? raw.items : []) {
    const s = norm(x?.s).replace(/_{2,}/g, "____");
    const o = (Array.isArray(x?.o) ? x.o : []).map(norm);
    const a = x?.a, role = x?.role, band = fixed ?? x?.band;
    const tag = s.slice(0, 40);
    if (!bands.includes(band)) { dropped.push(`${tag}:band ${band}`); continue; }
    if (!ROLES_OF[band].includes(role)) { dropped.push(`${tag}:role ${role}`); continue; }
    if (s.split("____").length !== 2 || s.length > 220 || DASH.test(s) || inScript(lang, s.replace("____", "")) < 0.95) { dropped.push(`${tag}:sentence`); continue; }
    if (o.length !== 4 || new Set(o.map((y) => low(lang, y))).size !== 4) { dropped.push(`${tag}:options`); continue; }
    if (!o.every((y) => wordOk(lang, y, maxParts))) { dropped.push(`${tag}:option-shape`); continue; }
    if (lang === "ar" && o.some((y) => /^[وف]$/.test(y))) { dropped.push(`${tag}:joined`); continue; }
    if (!Number.isInteger(a) || a < 0 || a > 3) { dropped.push(`${tag}:answer`); continue; }
    const lo = o.map((y) => low(lang, y));
    if (!lex[role].has(lo[a])) { dropped.push(`${tag}:right-not-in-role`); continue; }
    if (lo.some((y, i) => i !== a && (lex[role].has(y) || !all.has(y)))) { dropped.push(`${tag}:wrong-option-role`); continue; }
    const k = low(lang, s);
    if (seen.has(k)) { dropped.push(`${tag}:dup`); continue; }
    seen.add(k);
    // the right one at a random place (the bank's order is the screen's order)
    const right = o[a];
    const shuffled = seededShuffle(o, s);
    out.push({ s, o: shuffled, a: shuffled.indexOf(right), role: ROLES[role][0], band });
  }
  return { out, dropped };
}

const connKey = (it) => `${it.s}|${it.o.join(",")}`;

function connVerifyPrompt(lang, items) {
  const name = LANGS[lang];
  const list = items.map((it, i) => ({ i, sentence: it.s, options: it.o }));
  return `You check the items of a ${name} grammar game for children, as a strict ${name} teacher. Each item: a sentence with one blank "____" and four connecting words.

For each item:
- "fit": the indices (0 to 3) of ALL options that, put in the blank exactly as written, give a sentence that is grammatically correct, natural ${name} and makes sense. Judge every option on its own; there may be none, one or several.
- "ok": false when the sentence (with its best option) is not correct, natural ${name}, or anything in it is not suitable for children. Otherwise true.

Answer with JSON only: {"r":[{"i":0,"fit":[1],"ok":true}]}

Items:
${JSON.stringify(list)}`;
}

// ─── Building a language ─────────────────────────────────────────────

const cached = (name) => !argv.includes("--fresh") && fs.existsSync(path.join(CACHE, "raw", `${name}.json`));
const keyOf = (game) => (game === "relations" ? relKey : connKey);
const verifyName = (lang, game, band, items) => `${lang}-${game}-${band}-verify-${items.length}-${hash(items.map(keyOf(game)).join("\n"))}`;

/** The blind solve: keeps the items in which exactly the right option fits and the sentence reads well. */
async function verify(lang, game, items, cacheName, step) {
  if (!items.length) return { kept: [], dropped: [] };
  const rightOf = game === "relations" ? (it) => seededShuffle([it.a, ...it.d], relKey(it)).indexOf(it.a) : (it) => it.a;
  const raw = await ask(cacheName, lang, step, game === "relations" ? relVerifyPrompt(lang, items) : connVerifyPrompt(lang, items));
  const res = new Map((Array.isArray(raw?.r) ? raw.r : []).map((x) => [x?.i, x]));
  const kept = [], dropped = [];
  items.forEach((it, i) => {
    const v = res.get(i);
    const fit = Array.isArray(v?.fit) ? [...new Set(v.fit)] : null;
    const tag = game === "relations" ? `${it.w}/${it.a}` : it.s.slice(0, 40);
    if (!v || !fit) { dropped.push(`${it.band} ${tag}:unchecked`); return; }
    if (v.ok !== true) { dropped.push(`${it.band} ${tag}:judge`); return; }
    if (fit.length !== 1 || fit[0] !== rightOf(it)) { dropped.push(`${it.band} ${tag}:fits ${JSON.stringify(fit)}`); return; }
    kept.push(it);
  });
  return { kept, dropped };
}

function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }

/**
 * One call writes every band of a game that is not in the cache yet (the first languages were
 * written one band per call; a call's reasoning costs about the same for 20 items as for 40, so
 * the bands share one), and one blind solve checks every band not checked yet.
 */
async function buildGame(lang, game, force) {
  const file = path.join(ROOT, "public", "play-content", lang, `${game}.json`);
  if (fs.existsSync(file) && !force) { console.log(`${lang}/${game}: exists, skip`); return; }
  const prompt = game === "relations" ? relPrompt : connPrompt;
  const clean = game === "relations" ? cleanRelations : cleanConnectives;
  const given = Object.fromEntries(BANDS.map((b) => [b, 0]));
  const items = [];
  const dropped = [];
  const take = (raw, bands, fixed) => {
    for (const x of Array.isArray(raw?.items) ? raw.items : []) { const b = fixed ?? x?.band; if (b in given) given[b]++; }
    const r = clean(lang, bands, raw, fixed);
    items.push(...r.out); dropped.push(...r.dropped);
  };
  const tag = game === "relations" && AFFIXED.has(lang) ? "-affixed" : "";
  for (const b of BANDS.filter((x) => !tag && cached(`${lang}-${game}-${x}`))) take(await ask(`${lang}-${game}-${b}`, lang, `${game}/${b}`, prompt(lang, [b])), [b], b);
  const missing = BANDS.filter((x) => tag || !cached(`${lang}-${game}-${x}`));
  if (missing.length) take(await ask(`${lang}-${game}-${missing.join("+")}${tag}`, lang, `${game}/${missing.join("+")}`, prompt(lang, missing)), missing, undefined);
  // the relations of a band already checked (Russian) keep that check; the rest only with --rel-verify
  const kept = [];
  {
    const rest = [];
    for (const b of BANDS) {
      const inBand = items.filter((x) => x.band === b);
      const name = verifyName(lang, game, b, inBand);
      if (inBand.length && cached(name)) { const v = await verify(lang, game, inBand, name, `${game}/${b}/verify`); kept.push(...v.kept); dropped.push(...v.dropped); }
      else rest.push(...inBand);
    }
    if (rest.length && game === "relations" && !REL_VERIFY && !AFFIXED.has(lang)) kept.push(...rest);
    else if (rest.length) {
      const v = await verify(lang, game, rest, `${lang}-${game}-verify-${rest.length}-${hash(rest.map(keyOf(game)).join("\n"))}`, `${game}/verify`);
      kept.push(...v.kept); dropped.push(...v.dropped);
    }
  }
  // a sentence written in two bands stays in the lower one (after the check, so a check in the cache still applies)
  const seen = new Set();
  const bank = BANDS.flatMap((b) => kept.filter((x) => x.band === b)).filter((x) => {
    if (game !== "connectives") return true;
    const k = low(lang, x.s);
    if (seen.has(k)) { dropped.push(`${x.band} ${x.s.slice(0, 40)}:in a lower band`); return false; }
    seen.add(k);
    return true;
  });
  const report = BANDS.map((b) => {
    const k = bank.filter((x) => x.band === b);
    return `${b} ${k.length}/${given[b]}${game === "relations" ? ` (${k.filter((x) => x.kind === "opp").length} opp, ${k.filter((x) => x.kind === "syn").length} syn)` : ""}`;
  });
  if (dropped.length) console.log(`  ${lang}/${game} dropped: ${dropped.join(" | ")}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, "[\n" + bank.map((x) => JSON.stringify(x)).join(",\n") + "\n]\n");
  console.log(`${lang}/${game}: wrote ${bank.length}: ${report.join(", ")}`);
}

// ─── Screen texts ────────────────────────────────────────────────────

/** The English source of every text, with a note on where it shows. */
const COPY_SRC = {
  relations: {
    title: ["Opposites and synonyms", "name of a game: find the opposite of a word, and a word that means almost the same"],
    desc: ["Find the opposite, and the word that means almost the same", "one line under the game's name on its card"],
    askOpp: ["What is the opposite of the word?", "question above the word"],
    askSyn: ["Which word means almost the same?", "question above the word"],
    noteOpp: ["The opposite of {w}: {a}", "after the answer; {w} is the word, {a} its opposite"],
    noteSyn: ["{w} and {a}: almost the same", "after the answer; {w} is the word, {a} its synonym"],
    oppTitle: ["Opposites", "name of a game: find the opposite of each word"],
    oppDesc: ["Find the opposite of each word", "one line under the game's name"],
    synTitle: ["Synonyms", "name of a game: find a word that means almost the same"],
    synDesc: ["Find a word that means almost the same", "one line under the game's name"],
    loading: ["Getting the words ready", "shown for a moment while the game loads"],
  },
  connectives: {
    title: ["Connecting words", "name of a grammar game: choose the connecting word (conjunction) that fits the sentence"],
    desc: ["Pick the word that joins the sentence", "one line under the game's name on its card"],
    prompt: ["Which word joins the sentence?", "question above a sentence with a blank"],
    loading: ["Getting the sentences ready", "shown for a moment while the game loads"],
  },
};
const NOTE_SRC = {
  add: "adds one more thing", contrast: "joins two opposite things", concession: "something happened, even though something could have stopped it",
  cause: "says why", result: "says what happened because of it", purpose: "says what for", condition: "says what has to happen first",
  time: "says when", choice: "choosing one of two",
};
const NAME_SRC = {
  add: "addition", contrast: "contrast", concession: "concession", cause: "cause", result: "result", purpose: "purpose", condition: "condition", time: "time", choice: "choice",
};
const COPY_FILE = path.join(ROOT, "src", "components", "play", "choose-copy-langs.json");

function copyPrompt(lang) {
  const name = LANGS[lang];
  const flat = {};
  for (const [g, sec] of Object.entries(COPY_SRC)) for (const [k, [en, note]] of Object.entries(sec)) flat[`${g}.${k}`] = { en, note };
  for (const [r, en] of Object.entries(NOTE_SRC)) flat[`notes.${r}`] = { en, note: `what a connecting word of the role "${NAME_SRC[r]}" does, shown after it as "because: says why" (the subject is the connecting word; short, simple words for a child)` };
  for (const [r, en] of Object.entries(NAME_SRC)) flat[`names.${r}`] = { en, note: `the school grammar term for this role of a connecting word, as ${name} school books name it; short, lowercase unless ${name} capitalizes it` };
  return `Translate the screen texts of two children's word games on Gadit (a dictionary and word games site) from English into ${name}, for children aged 6 to 12 and their parents.

Rules:
- Natural, simple, friendly ${name}, the way a good ${name} children's app says it; not word for word.
- Keep every placeholder in braces ({w}, {a}) exactly as it is, the same ones, each once.
- Never use the dash characters "—" or "–". The short hyphen "-" inside a word stays wherever the spelling needs it. Do not end a title with a period.
- In ${name} script only (no transliteration, no English). The brand name "Gadit", if it appears, stays in Latin letters.

Answer with JSON only: {"<key>": "<${name} text>", ...} with exactly these keys.

Texts (key: English, with a note on where it shows):
${Object.entries(flat).map(([k, v]) => `${k}: ${JSON.stringify(v.en)}  (${v.note})`).join("\n")}`;
}

async function buildCopy(lang, force) {
  if (lang === "en") return;
  const all = fs.existsSync(COPY_FILE) ? JSON.parse(fs.readFileSync(COPY_FILE, "utf8")) : {};
  if (all[lang] && !force) { console.log(`${lang}/copy: exists, skip`); return; }
  const raw = await ask(`${lang}-copy`, lang, "copy", copyPrompt(lang));
  const bad = [];
  const take = (k, en) => {
    const v = typeof raw?.[k] === "string" ? norm(raw[k]) : "";
    const ph = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
    const text = v.replace(/\{\w+\}/g, "");
    const ok = v && !DASH.test(v) && ph(v) === ph(en) && (SCRIPT[lang] ? inScript(lang, text) >= 0.9 : inScript(lang, text) === 1) && v.length <= en.length * 4 + 20;
    if (!ok) { bad.push(k); return undefined; }
    return v.replace(/[.。]$/u, (m) => (/(title|Title|names\.)/.test(k) ? "" : m));
  };
  const row = { relations: {}, connectives: { notes: {}, names: {} } };
  for (const [g, sec] of Object.entries(COPY_SRC)) for (const [k, [en]] of Object.entries(sec)) { const v = take(`${g}.${k}`, en); if (v) row[g][k] = v; }
  for (const [r, en] of Object.entries(NOTE_SRC)) { const v = take(`notes.${r}`, en); if (v) row.connectives.notes[ROLES[r][0]] = v; }
  for (const [r, en] of Object.entries(NAME_SRC)) { const v = take(`names.${r}`, en); if (v) row.connectives.names[ROLES[r][0]] = v; }
  // read again: other workers of this run write the same file
  const now = fs.existsSync(COPY_FILE) ? JSON.parse(fs.readFileSync(COPY_FILE, "utf8")) : {};
  now[lang] = row;
  const sorted = Object.fromEntries(Object.keys(now).sort().map((k) => [k, now[k]]));
  fs.writeFileSync(COPY_FILE, JSON.stringify(sorted, null, 1) + "\n");
  console.log(`${lang}/copy: wrote${bad.length ? `, left in English: ${bad.join(" ")}` : ""}`);
}

// ─── The manifest ────────────────────────────────────────────────────

const MANIFEST = path.join(ROOT, "src", "lib", "play-content", "choose-content-langs.json");
function writeManifest() {
  const res = { relations: [], connectives: [] };
  for (const lang of Object.keys(LANGS)) {
    const read = (g) => { const f = path.join(ROOT, "public", "play-content", lang, `${g}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null; };
    const rel = read("relations"), conn = read("connectives");
    if (rel && BANDS.every((b) => ["opp", "syn"].every((k) => rel.filter((x) => x.band === b && x.kind === k).length >= MIN_REL_KIND))) res.relations.push(lang);
    if (conn && BANDS.every((b) => conn.filter((x) => x.band === b).length >= MIN_CONN)) res.connectives.push(lang);
  }
  res.relations.sort(); res.connectives.sort();
  fs.writeFileSync(MANIFEST, JSON.stringify(res, null, 1) + "\n");
  console.log(`manifest: relations ${res.relations.length} (${res.relations.join(" ")}), connectives ${res.connectives.length} (${res.connectives.join(" ")})`);
}

// ─── Main ────────────────────────────────────────────────────────────

const arg = argv[0];
if (arg === "manifest") { writeManifest(); process.exit(0); }
const force = argv.includes("--force");
const only = flag("only");
const steps = only ? only.split(",") : ["relations", "connectives", "copy"];
const list = arg === "all" ? Object.keys(LANGS) : (arg ?? "").split(",").filter(Boolean);
if (!list.length || list.some((l) => !LANGS[l]) || steps.some((s) => !["relations", "connectives", "copy"].includes(s))) {
  console.error(`languages: ${Object.keys(LANGS).join(" ")} | all | manifest; --only=relations,connectives,copy`);
  process.exit(1);
}
const before = ledgerSum();
const POOL = 4;
const queue = [...list];
let stopped = false;
await Promise.all(Array.from({ length: Math.min(POOL, queue.length) }, async () => {
  while (queue.length && !stopped) {
    const l = queue.shift();
    try {
      for (const s of steps) {
        if (s === "copy") await buildCopy(l, force);
        else await buildGame(l, s, force);
      }
    } catch (e) {
      if (e instanceof BudgetError) { stopped = true; console.error(`${e.message}; not started: ${[l, ...queue].join(" ")}`); queue.length = 0; }
      else console.error(`${l}: FAILED ${e.message}`);
    }
  }
}));
writeManifest();
console.log(`this run: ~$${spentRun.toFixed(3)} measured, ~$${lostRun.toFixed(2)} counted for failed calls; ledger total ~$${ledgerSum().toFixed(2)} (was $${before.toFixed(2)})`);
