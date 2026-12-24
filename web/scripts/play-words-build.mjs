#!/usr/bin/env node
/**
 * Native starter words for the notebook games in every UI language beyond
 * he/en (Gadi 2026-12-24: "הכל חייב להיות בכל השפות"). Before this, a child
 * on a Russian (or any non he/en) interface with an empty notebook got the
 * ENGLISH built-in pool in Quiz, Memory, Speed and the rest.
 *
 * Writes web/public/play-content/<lang>/play-words.json:
 *   { kids: Entry[], adult: Entry[] }   Entry = { word, meaning, examples[3] }
 * lib/play-content/remote.ts ensurePlayWords() loads it and registers it in
 * curated-play-words.ts.
 *
 * Usage (from web/):
 *   node scripts/play-words-build.mjs ru            one language
 *   node scripts/play-words-build.mjs all           every missing language
 *   node scripts/play-words-build.mjs all --force   rebuild existing files
 * Prints tokens and an estimated cost per language (gpt-5.4 $2.5 in / $15 out
 * per million). Uses OPENAI_API_KEY from web/.env.local, never printed.
 */
import fs from "node:fs";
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
const N = 40;
const NO_SPACES = new Set(["ja", "zh-CN", "zh-TW", "th"]);
// Vietnamese writes a word as space-separated syllables ("kiên trì"): a space inside the word is allowed and the match is a substring.
const SPACED = new Set(["vi"]);

function prompt(lang, kind) {
  const name = LANGS[lang];
  const who = kind === "kids"
    ? `children aged 6 to 9 who speak ${name} at home. Everyday, concrete words a child meets in picture books and at school: animals, home, food, family, body, nature, weather, school, toys, colours, actions, simple feelings. Mostly nouns, some verbs and adjectives.`
    : `teenagers and adults who speak ${name}. Useful intermediate vocabulary a good reader should master: precise verbs, abstract nouns, adjectives for character and quality (the level of English "resilient", "meticulous", "endeavor"). Common in newspapers and books, never rare or archaic.`;
  const meaningRule = kind === "kids"
    ? "one short, simple sentence a 7-year-old understands"
    : "one short, clear definition (at most 15 words)";
  return `Write ${N} different ${name} words for word games for ${who}

Rules for every entry:
- "word": one single word in its dictionary form (for Vietnamese, one word may be two syllables written with a space), written natively in ${name} script and spelling, the most common spelling. No phrases, no proper names, no abbreviations.
- "meaning": the definition in ${name}, ${meaningRule}. It must NOT contain the word itself or a word from the same root. It must describe the most common meaning.
- "examples": exactly 3 short natural sentences in ${name}, each containing the word in EXACTLY the same written form as "word" (the same letters, no inflection, no prefix or suffix attached), so a fill-in-the-blank game can hide it.${NO_SPACES.has(lang) ? "" : " The word must stand as its own space-separated token in each sentence."}
- Everything in ${name} only. No transliteration, no English.
- Never use the dash characters "—" or "–".
- Child-safe and calm content: no death, violence, illness, religion, politics, alcohol or romance.
- All ${N} words different from each other, and no two from the same root.

Answer with JSON only: {"entries":[{"word":"...","meaning":"...","examples":["...","...","..."]}]}`;
}

async function call(lang, kind) {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: "gpt-5.4",
      reasoning_effort: "medium",
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt(lang, kind) }],
    }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  const u = j.usage ?? {};
  return { entries: JSON.parse(j.choices[0].message.content).entries ?? [], tin: u.prompt_tokens ?? 0, tout: u.completion_tokens ?? 0 };
}

const norm = (s) => String(s ?? "").normalize("NFC").trim();
const lower = (s) => s.toLocaleLowerCase();
function containsWord(lang, sentence, word) {
  const s = lower(sentence), w = lower(word);
  if (NO_SPACES.has(lang) || SPACED.has(lang)) return s.includes(w);
  const parts = s.split(/[\s.,!?;:"«»“”„()¿¡،؟。、]+/u);
  return parts.includes(w);
}

function clean(lang, raw) {
  const out = [], seen = new Set(), dropped = [];
  for (const e of raw) {
    const word = norm(e.word), meaning = norm(e.meaning).replace(/\s*[—–]\s*/g, ", ");
    const examples = (Array.isArray(e.examples) ? e.examples : []).map((x) => norm(x).replace(/\s*[—–]\s*/g, ", ")).filter(Boolean);
    if (!word || (/\s/.test(word) && !SPACED.has(lang)) || /[A-Za-z]/.test(word) && !(SPACED.has(lang) ? /^[\p{Script=Latin}\-' ]+$/u : /^[\p{Script=Latin}\-']+$/u).test(word)) { dropped.push([word, "shape"]); continue; }
    if (seen.has(lower(word))) { dropped.push([word, "dup"]); continue; }
    if (!meaning || lower(meaning).includes(lower(word))) { dropped.push([word, "self-def"]); continue; }
    const good = examples.filter((x) => containsWord(lang, x, word));
    if (good.length < 2) { dropped.push([word, `examples ${good.length}/3`]); continue; }
    seen.add(lower(word));
    out.push({ word, meaning, examples: good.slice(0, 3) });
  }
  return { out, dropped };
}

async function build(lang, force) {
  const dir = path.join(ROOT, "public", "play-content", lang);
  const file = path.join(dir, "play-words.json");
  if (fs.existsSync(file) && !force) { console.log(`${lang}: exists, skip`); return 0; }
  const res = {}; let cost = 0, tin = 0, tout = 0;
  for (const kind of ["kids", "adult"]) {
    let r;
    for (let a = 0; a < 3; a++) { try { r = await call(lang, kind); break; } catch (e) { console.error(`${lang}/${kind} try ${a + 1}: ${e.message}`); await new Promise((s) => setTimeout(s, 4000)); } }
    if (!r) throw new Error(`${lang}/${kind} failed`);
    tin += r.tin; tout += r.tout;
    const { out, dropped } = clean(lang, r.entries);
    res[kind] = out;
    console.log(`${lang}/${kind}: ${out.length} kept of ${r.entries.length}${dropped.length ? `, dropped ${dropped.map((d) => d.join(":")).join(" | ")}` : ""}`);
  }
  cost = (tin * 2.5 + tout * 15) / 1e6;
  if (res.kids.length < 12 || res.adult.length < 12) throw new Error(`${lang}: too few words kept`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(res, null, 1) + "\n");
  console.log(`${lang}: wrote ${res.kids.length}+${res.adult.length}, tokens ${tin}/${tout}, ~$${cost.toFixed(3)}`);
  return cost;
}

const arg = process.argv[2];
const force = process.argv.includes("--force");
const list = arg === "all" ? Object.keys(LANGS) : (arg ?? "").split(",").filter(Boolean);
if (!list.length || list.some((l) => !LANGS[l])) { console.error(`languages: ${Object.keys(LANGS).join(" ")} | all`); process.exit(1); }
let total = 0;
const POOL = 4;
const queue = [...list];
await Promise.all(Array.from({ length: Math.min(POOL, queue.length) }, async () => {
  while (queue.length) {
    const l = queue.shift();
    try { total += await build(l, force); } catch (e) { console.error(`${l}: FAILED ${e.message}`); }
  }
}));
console.log(`TOTAL ~$${total.toFixed(2)}`);
