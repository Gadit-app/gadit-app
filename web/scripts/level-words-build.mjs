#!/usr/bin/env node
/**
 * Words of the grade for the games in every UI language beyond he/en (Gadi
 * 2026-12-24: "every game must be in every language"). Hebrew and English
 * take their grade words from the curriculum units (lib/journey/level-words.ts);
 * every other interface language gets its own words here, per games band, so
 * a Greek 3rd grader with an empty notebook plays on Greek words that fit
 * grade 3.
 *
 * Writes web/public/play-content/<lang>/level-words.json:
 *   { g12: Entry[], g34: Entry[], g56: Entry[], mid: Entry[], high: Entry[] }
 *   Entry = { word, meaning, examples[3] }, 32 per band (Russian 40)
 * The bands are lib/grade-bands.ts BANDS from 1st grade up (a child not in
 * 1st grade yet gets no grade words, as in Hebrew). /api/play/level-words
 * reads the file (lib/journey/grade-words.ts).
 *
 * The words of each band differ from the language's starter words
 * (play-words.json, scripts/play-words-build.mjs) and from the bands below it.
 *
 * Usage (from web/):
 *   node scripts/level-words-build.mjs ru                 one language
 *   node scripts/level-words-build.mjs all                every language (bands already built are kept)
 *   node scripts/level-words-build.mjs all --force        rebuild every band
 *   --ledger <file.jsonl>  append one line per call and count its total against --cap
 *                          (the raw answers go to raw/ beside it)
 *   --cap <usd>            stop before a call would pass this total (default 45)
 *   --ask <n> --keep <n>   words asked and kept per band (default 34 and 32)
 * Prints tokens and an estimated cost per language (gpt-5.4 $2.5 in / $15 out
 * per million). Uses OPENAI_API_KEY from web/.env.local, never printed.
 */
import fs from "node:fs";
import https from "node:https";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const env = fs.readFileSync(path.join(ROOT, ".env.local"), "utf8");
const KEY = (env.match(/^OPENAI_API_KEY=(.*)$/m)?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
if (!KEY) { console.error("OPENAI_API_KEY missing in web/.env.local"); process.exit(1); }

const LANGS = {
  ar: "Arabic (Modern Standard Arabic as taught in school)", ru: "Russian", af: "Afrikaans", am: "Amharic", bn: "Bengali",
  cs: "Czech", da: "Danish", de: "German", el: "Greek", es: "Spanish", fa: "Persian (Farsi)", fil: "Filipino (Tagalog)",
  fr: "French", hi: "Hindi", hu: "Hungarian", id: "Indonesian", it: "Italian", ja: "Japanese", ko: "Korean", nl: "Dutch",
  nr: "isiNdebele (South African Ndebele)", nso: "Sepedi (Northern Sotho)", pl: "Polish", pt: "Portuguese",
  sk: "Slovak", ss: "siSwati", st: "Sesotho (Southern Sotho)", sw: "Swahili", th: "Thai", tn: "Setswana",
  tr: "Turkish", ts: "Xitsonga", uk: "Ukrainian", ve: "Tshivenda", vi: "Vietnamese", xh: "isiXhosa",
  "zh-CN": "Simplified Chinese (Mandarin)", "zh-TW": "Traditional Chinese (Mandarin, Taiwan)", zu: "isiZulu",
};
const NO_SPACES = new Set(["ja", "zh-CN", "zh-TW", "th"]);
// Vietnamese writes a word as space-separated syllables ("kiên trì"): a space inside the word is allowed and the match is a substring.
const SPACED = new Set(["vi"]);
// Languages not written in Latin letters: a word or meaning in Latin letters is English that slipped in.
const NON_LATIN = new Set(["ar", "ru", "am", "bn", "el", "fa", "hi", "ja", "ko", "th", "uk", "zh-CN", "zh-TW"]);
// Bantu languages share noun-class and verb prefixes (uku-, um-, go-), so a shared beginning says nothing about the root.
const BANTU = new Set(["nr", "nso", "ss", "st", "sw", "tn", "ts", "ve", "xh", "zu"]);

// Asked per band, so the checks can drop a few and still leave KEEP. Russian
// was built first at 44/40 ($0.95 for its five bands); that projected the
// other 38 languages past the $45 cap, so they are built at 34/32.
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
// A grammar note where keeping the bare word in every example tempts the model into broken sentences.
const NOTES = {
  ar: ' In Arabic, every example must stay fully grammatical with the bare word: put it where an indefinite word takes no added ending and no "ال" (as a subject, after a preposition, or as the first word of an idafa, like "في كتاب", "كتاب أخي", "هذا كتاب"), never where the grammar needs "ال" or an accusative alif.',
};
const ASK = Number(opt("--ask") ?? 34);
const KEEP = Number(opt("--keep") ?? 32);
const MIN = 24;

const BANDS = {
  g12: {
    who: "children in grades 1 and 2 (ages 6 to 8)",
    what: "words a child learns in the first two school years, beyond the very first picture-book words: the classroom and school day, first maths words, nature and the seasons, the body and healthy habits, home, the street and the town, simple feelings, actions and describing words. Mostly nouns, some verbs and adjectives",
    level: 'the level of English "lesson", "number", "season", "puddle", "brave", "count"',
    meaning: "one short, simple sentence a 6-year-old understands",
  },
  g34: {
    who: "children in grades 3 and 4 (ages 8 to 10)",
    what: "words of the lessons and books of grades 3 and 4: language and reading (sentence, story, rhyme), maths (half, sum, measure), science and nature (root, seed, insect, weather), geography (map, river, village), everyday life and character (honest, patient, polite) and useful verbs. Nouns, verbs and adjectives mixed",
    level: 'the level of English "sentence", "measure", "insect", "village", "patient", "collect"',
    meaning: "one short, simple sentence a 9-year-old understands",
  },
  g56: {
    who: "children in grades 5 and 6 (ages 10 to 12)",
    what: "subject words of grades 5 and 6: language (paragraph, adjective, summary), maths (fraction, angle, area), science (energy, habitat, mammal, gravity), geography (continent, climate, coast), technology, and words for thinking and feeling (compare, explain, curious, responsible). Nouns, verbs and adjectives mixed",
    level: 'the level of English "fraction", "habitat", "climate", "summary", "compare", "responsible"',
    meaning: "one short, clear sentence a 10-year-old understands",
  },
  mid: {
    who: "pupils in grades 7 to 9 (ages 12 to 15, middle school)",
    what: "academic words of middle school: science (cell, organism, experiment, density), maths (equation, ratio, probability), geography and the environment (population, resource, erosion), language and reading (argument, metaphor, conclusion) and precise verbs and nouns for study (analyse, evidence, observe, method). Nouns, verbs and adjectives mixed",
    level: 'the level of English "density", "ratio", "erosion", "metaphor", "evidence", "analyse"',
    meaning: "one short, clear definition (at most 15 words) a 13-year-old understands",
  },
  high: {
    who: "pupils in grades 10 to 12 (ages 15 to 18, high school)",
    what: "the vocabulary of high school subjects and serious reading: science (hypothesis, molecule, catalyst), maths (function, variable, coefficient), economics and the environment (sustainability, efficiency, resource), literature (theme, irony, narrator) and precise academic words (significant, consequence, assumption, interpret). Nouns, verbs and adjectives mixed",
    level: 'the level of English "hypothesis", "coefficient", "sustainability", "irony", "assumption", "interpret"',
    meaning: "one short, clear definition (at most 15 words) a 16-year-old understands",
  },
};
const BAND_IDS = Object.keys(BANDS);

function prompt(lang, band, avoid) {
  const name = LANGS[lang], b = BANDS[band];
  return `Write ${ASK} different ${name} words for word games for ${b.who} who speak ${name} and go to school in ${name}.
The words: ${b.what}. Words such a pupil meets in class and in the school books of that grade, at ${b.level}. Not too easy for that grade and not beyond it.

Rules for every entry:
- "word": one single word in its dictionary form (for Vietnamese, one word may be two syllables written with a space), written natively in ${name} script and spelling, the most common spelling. No phrases, no proper names, no abbreviations.
- "meaning": the definition in ${name}, ${b.meaning}. It must NOT contain the word itself or a word from the same root. It must describe the most common meaning, the one taught at school.
- "examples": exactly 3 short natural sentences in ${name} that a pupil of that grade would read, each containing the word in EXACTLY the same written form as "word" (the same letters, no inflection, no prefix or suffix attached), so a fill-in-the-blank game can hide it.${NO_SPACES.has(lang) ? "" : " The word must stand as its own space-separated token in each sentence."}${NOTES[lang] ?? ""}
- Everything in ${name} only. No transliteration, no English.
- Never use the dash characters "—" or "–" (the ordinary hyphen "-" stays wherever the spelling needs it).
- Child-safe and calm content: no death, violence, war, weapons, illness, religion, politics, alcohol or romance.
- All ${ASK} words different from each other, and no two from the same root.
- Do NOT use any of these words, the app already has them: ${avoid.join(", ")}

Answer with JSON only: {"entries":[{"word":"...","meaning":"...","examples":["...","...","..."]}]}`;
}

// ---- cost ledger and cap ----
const LEDGER = opt("--ledger");
const CAP = Number(opt("--cap") ?? 45);
const EST_CALL = 0.6; // a generous guess for one band, held back for every call in flight
let spent = 0, inFlight = 0;
if (LEDGER && fs.existsSync(LEDGER)) {
  for (const line of fs.readFileSync(LEDGER, "utf8").split("\n")) { try { spent += JSON.parse(line).cost || 0; } catch { /* blank line */ } }
}
const startSpent = spent;
function book(row) {
  spent += row.cost;
  if (LEDGER) { fs.mkdirSync(path.dirname(LEDGER), { recursive: true }); fs.appendFileSync(LEDGER, JSON.stringify({ at: new Date().toISOString(), ...row }) + "\n"); }
}

/**
 * POST with node:https, not fetch: fetch gives up after 300 s without a byte
 * (its undici timeouts), and a long answer (Amharic, 34 entries) reasons
 * longer than that before the first word. A call cut there is still billed.
 */
function post(url, { headers, body }) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method: "POST", headers: { ...headers, "Content-Length": Buffer.byteLength(body) } }, resolve);
    req.on("error", reject);
    req.setTimeout(20 * 60 * 1000, () => req.destroy(new Error("no answer in 20 min")));
    req.end(body);
  });
}

async function call(lang, band, avoid) {
  if (spent + (inFlight + 1) * EST_CALL > CAP) throw new Error(`CAP: $${spent.toFixed(2)} spent, cap $${CAP}`);
  inFlight++;
  try {
    const r = await post("https://api.openai.com/v1/chat/completions", {
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({
        model: "gpt-5.4",
        reasoning_effort: "medium",
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: prompt(lang, band, avoid) }],
        // Streamed, so the usage arrives in the last chunk.
        stream: true,
        stream_options: { include_usage: true, include_obfuscation: false },
      }),
    });
    if (r.statusCode !== 200) { let t = ""; for await (const c of r) t += c; throw new Error(`HTTP ${r.statusCode} ${t.slice(0, 200)}`); }
    let content = "", u = null, buf = "";
    const dec = new TextDecoder();
    for await (const chunk of r) {
      buf += dec.decode(chunk, { stream: true });
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") continue;
        const ev = JSON.parse(data);
        content += ev.choices?.[0]?.delta?.content ?? "";
        if (ev.usage) u = ev.usage;
      }
    }
    if (!u) throw new Error("stream ended without usage");
    const tin = u.prompt_tokens ?? 0, tout = u.completion_tokens ?? 0;
    const cost = (tin * 2.5 + tout * 15) / 1e6;
    let entries = [];
    try { entries = JSON.parse(content).entries ?? []; } catch { entries = null; }
    book({ lang, band, tin, tout, cost, got: entries ? entries.length : "bad-json" });
    if (LEDGER && entries) {
      const raw = path.join(path.dirname(LEDGER), "raw");
      fs.mkdirSync(raw, { recursive: true });
      fs.writeFileSync(path.join(raw, `${lang}-${band}.json`), JSON.stringify(entries, null, 1));
    }
    if (!entries) throw new Error("bad JSON");
    return { entries, tin, tout, cost };
  } finally { inFlight--; }
}

const norm = (s) => String(s ?? "").normalize("NFC").trim();
const lower = (s) => s.toLocaleLowerCase();
const undash = (s) => norm(s).replace(/\s*[—–]\s*/g, ", ");
const SPLIT = /[\s.,!?;:"«»“”„()¿¡،؟。、]+/u;
function containsWord(lang, sentence, word) {
  const s = lower(sentence), w = lower(word);
  if (NO_SPACES.has(lang) || SPACED.has(lang)) return s.includes(w);
  return s.split(SPLIT).includes(w);
}
/** The meaning names the word, or (outside the Bantu and unspaced languages) a word that begins like it. */
function selfDefines(lang, meaning, word) {
  const m = lower(meaning), w = lower(word);
  if (m.includes(w)) return true;
  if (NO_SPACES.has(lang) || SPACED.has(lang) || BANTU.has(lang) || [...w].length < 6) return false;
  const stem = [...w].slice(0, Math.max(4, [...w].length - 3)).join("");
  return m.split(SPLIT).some((t) => t.startsWith(stem));
}

function clean(lang, raw, avoidSet) {
  const out = [], seen = new Set(), dropped = [];
  for (const e of raw) {
    const word = norm(e.word), meaning = undash(e.meaning);
    const examples = (Array.isArray(e.examples) ? e.examples : []).map(undash).filter(Boolean);
    const latinWord = /[A-Za-z]/.test(word);
    if (!word || /[—–]/.test(word) || (/\s/.test(word) && !SPACED.has(lang))
      || (latinWord && NON_LATIN.has(lang))
      || (latinWord && !(SPACED.has(lang) ? /^[\p{Script=Latin}\-' ]+$/u : /^[\p{Script=Latin}\-']+$/u).test(word))) { dropped.push([word, "shape"]); continue; }
    if (seen.has(lower(word))) { dropped.push([word, "dup"]); continue; }
    if (avoidSet.has(lower(word))) { dropped.push([word, "known"]); continue; }
    if (!meaning || selfDefines(lang, meaning, word)) { dropped.push([word, "self-def"]); continue; }
    if (NON_LATIN.has(lang) && /[A-Za-z]{3,}/.test(meaning)) { dropped.push([word, "latin"]); continue; }
    const good = [...new Set(examples)].filter((x) => containsWord(lang, x, word));
    if (good.length < 2) { dropped.push([word, `examples ${good.length}/3`]); continue; }
    seen.add(lower(word));
    out.push({ word, meaning, examples: good.slice(0, 3) });
    if (out.length >= KEEP) break;
  }
  return { out, dropped };
}

function readJson(file) { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return null; } }

async function build(lang, force) {
  const dir = path.join(ROOT, "public", "play-content", lang);
  const file = path.join(dir, "level-words.json");
  const starter = readJson(path.join(dir, "play-words.json")) ?? {};
  const starterWords = [...(starter.kids ?? []), ...(starter.adult ?? [])].map((e) => norm(e.word)).filter(Boolean);
  const res = force ? {} : (readJson(file) ?? {});
  let tin = 0, tout = 0, cost = 0;
  for (const band of BAND_IDS) {
    // Every band but this one counts as taken, so no word repeats across the file.
    const taken = [...starterWords, ...BAND_IDS.filter((b) => b !== band).flatMap((b) => (res[b] ?? []).map((e) => e.word))];
    if (!force && (res[band]?.length ?? 0) >= KEEP) { console.log(`${lang}/${band}: exists (${res[band].length}), skip`); continue; }
    let r;
    for (let a = 0; a < 3; a++) {
      try { r = await call(lang, band, taken); break; } catch (e) {
        if (String(e.message).startsWith("CAP")) throw e;
        console.error(`${lang}/${band} try ${a + 1}: ${e.message}${e.cause?.code ? ` (${e.cause.code})` : ""}`); await new Promise((s) => setTimeout(s, 4000));
      }
    }
    if (!r) { console.error(`${lang}/${band}: FAILED`); continue; }
    tin += r.tin; tout += r.tout; cost += r.cost;
    const { out, dropped } = clean(lang, r.entries, new Set(taken.map(lower)));
    console.log(`${lang}/${band}: ${out.length} kept of ${r.entries.length}${dropped.length ? `, dropped ${dropped.map((d) => d.join(":")).join(" | ")}` : ""}`);
    // A band keeps the longer of its old and new lists.
    if (out.length >= MIN && out.length >= (res[band]?.length ?? 0)) {
      res[band] = out;
      fs.mkdirSync(dir, { recursive: true });
      const ordered = Object.fromEntries(BAND_IDS.filter((b) => res[b]).map((b) => [b, res[b]]));
      fs.writeFileSync(file, JSON.stringify(ordered, null, 1) + "\n");
    } else if (out.length < MIN) console.error(`${lang}/${band}: only ${out.length} kept, not written`);
  }
  console.log(`${lang}: ${BAND_IDS.map((b) => `${b} ${res[b]?.length ?? 0}`).join(", ")}; tokens ${tin}/${tout}, ~$${cost.toFixed(3)}`);
  return cost;
}

const arg = argv[0];
const force = argv.includes("--force");
const list = arg === "all" ? Object.keys(LANGS) : (arg ?? "").split(",").filter(Boolean);
if (!list.length || list.some((l) => !LANGS[l])) { console.error(`languages: ${Object.keys(LANGS).join(" ")} | all`); process.exit(1); }
console.log(`ledger before this run: $${startSpent.toFixed(3)}, cap $${CAP}`);
let total = 0;
const POOL = 4; // one call in flight per language, so at most 4 calls at once
const queue = [...list];
await Promise.all(Array.from({ length: Math.min(POOL, queue.length) }, async () => {
  while (queue.length) {
    const l = queue.shift();
    try { const c = await build(l, force); total += c; } catch (e) { console.error(`${l}: STOPPED ${e.message}`); if (String(e.message).startsWith("CAP")) queue.length = 0; }
  }
}));
console.log(`THIS RUN ~$${total.toFixed(2)}; LEDGER TOTAL ~$${spent.toFixed(2)}`);
