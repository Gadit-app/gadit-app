#!/usr/bin/env node
/**
 * "Sort into groups" and "A story in order" in every UI language beyond
 * Hebrew (Gadi 2026-12-24: every game in every language, words AND interface
 * in the child's own language). Hebrew keeps its own banks
 * (src/lib/play-content/groups-he.json, story-order-he.json); this writes a
 * native bank of the same shape for each other language:
 *
 *   web/public/play-content/<lang>/groups.json        { sets: [{ k, b, cats: [[name, emoji]], words: [[w, g, en]] }] }
 *   web/public/play-content/<lang>/story-order.json   { g12: Story[], g34: Story[], g56: Story[] }   Story = { t, e, s[] }
 *
 * loaded by lib/play-content/groups-remote.ts and story-order-remote.ts, and
 * the two games' screen texts in 39 languages:
 *
 *   web/src/components/play/groups-langs.json       { <lang>: { title, desc, ask, hear, wrong, printAsk, bank } }
 *   web/src/components/play/story-order-langs.json  { <lang>: { title, desc, ask, check, again, retry, done, hear, printAsk } }
 *
 * Groups: the 20 sets of the Hebrew bank by idea, the members chosen natively
 * per language (local fruit, food, instruments, places), not translated. The
 * two Jewish-holiday sets became "rooms at home" and "sky, sea, land" (no
 * religion outside the Hebrew bank); Israel's places became the places of the
 * language's own country; "one or many" is "hot or cold" where nouns have no
 * plural form (ja, zh, th, vi, ko), and the tenses are short phrases with a
 * time word where the verb does not change (zh, th, vi, id, ja).
 * Stories: written natively per band, 4 sentences in grades 1 to 2 and 5 in
 * grades 3 to 6, as in Hebrew.
 *
 * Counts (the task's budget, measured 2026-12-24): Russian, the first, was
 * written with 9 words a group and 20 stories a band ($0.68); en, zu, hi and am
 * with 6 words a group of three (8 of two) and 18 stories a band ($0.50 to
 * $1.45, Amharic the dearest); the rest with 5 (7) words and 16 stories a
 * band, both blind checks in one call (--per3, --per2, --stories change them).
 *
 * Every item is checked in code and a bad one is dropped: the shape, the
 * language's own script (no Latin in a non-Latin language, simplified vs
 * traditional Chinese), no digits, no em or en dash, the length, duplicates,
 * a word that names its own group, an English picture word that names
 * something not for children. Then one blind check per bank: a sorter puts
 * every word (shuffled) in its group, and a solver rebuilds every story from
 * its mixed sentences; a word or story the blind check gets wrong, or flags
 * as unclear, unnatural or not for children, is dropped (one call per
 * language when both banks are new).
 *
 * Usage (from web/):
 *   node scripts/sort-story-build.mjs content ru          both banks for one language (measure first)
 *   node scripts/sort-story-build.mjs content all         every language missing a bank, 4 at a time
 *   node scripts/sort-story-build.mjs groups|story <langs|all>
 *   node scripts/sort-story-build.mjs copy all            the screen texts (5 languages a call)
 *   flags: --force (rebuild), --cap=25 (dollars, whole task), --ledger=<file> (running cost, kept between runs)
 * Prints tokens and the cost of every call (gpt-5.4: $2.5 in / $15 out per
 * million); a failed or timed-out call is counted at an estimate. OPENAI_API_KEY
 * comes from web/.env.local and is never printed.
 */
import fs from "node:fs";
import https from "node:https";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const env = fs.readFileSync(path.join(ROOT, ".env.local"), "utf8");
const KEY = (env.match(/^OPENAI_API_KEY=(.*)$/m)?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
if (!KEY) { console.error("OPENAI_API_KEY missing in web/.env.local"); process.exit(1); }

const LANGS = {
  en: "English", ar: "Arabic (Modern Standard Arabic as taught in school)", ru: "Russian", af: "Afrikaans", am: "Amharic", bn: "Bengali",
  cs: "Czech", da: "Danish", de: "German", el: "Greek", es: "Spanish", fa: "Persian (Farsi)", fil: "Filipino (Tagalog)",
  fr: "French", hi: "Hindi", hu: "Hungarian", id: "Indonesian", it: "Italian", ja: "Japanese", ko: "Korean", nl: "Dutch",
  nr: "isiNdebele (South African Ndebele)", nso: "Sepedi (Northern Sotho)", pl: "Polish", pt: "Portuguese",
  sk: "Slovak", ss: "siSwati", st: "Sesotho (Southern Sotho)", sw: "Swahili", th: "Thai", tn: "Setswana",
  tr: "Turkish", ts: "Xitsonga", uk: "Ukrainian", ve: "Tshivenda", vi: "Vietnamese", xh: "isiXhosa",
  "zh-CN": "Simplified Chinese (Mandarin)", "zh-TW": "Traditional Chinese (Mandarin, Taiwan)", zu: "isiZulu",
};
/** Where the places of the "cities, rivers, mountains" set come from. */
const PLACES = {
  en: "the English-speaking countries (the UK, Ireland, the USA, Canada, Australia, New Zealand, South Africa)",
  ar: "the Arab countries", ru: "Russia", af: "South Africa and Namibia", am: "Ethiopia", bn: "Bangladesh and West Bengal",
  cs: "the Czech Republic", da: "Denmark", de: "Germany, Austria and Switzerland", el: "Greece", es: "Spain and Latin America",
  fa: "Iran", fil: "the Philippines", fr: "France", hi: "India", hu: "Hungary", id: "Indonesia", it: "Italy", ja: "Japan",
  ko: "South Korea", nl: "the Netherlands and Belgium", nr: "South Africa", nso: "South Africa", pl: "Poland",
  pt: "Portugal and Brazil", sk: "Slovakia", ss: "Eswatini and South Africa", st: "Lesotho and South Africa",
  sw: "Kenya and Tanzania", th: "Thailand", tn: "Botswana and South Africa", tr: "Turkey", ts: "South Africa and Mozambique",
  uk: "Ukraine", ve: "South Africa", vi: "Vietnam", xh: "South Africa", "zh-CN": "China", "zh-TW": "Taiwan", zu: "South Africa",
};
const SCRIPT = {
  ar: "Arabic", fa: "Arabic", ru: "Cyrillic", uk: "Cyrillic", el: "Greek", hi: "Devanagari", bn: "Bengali", am: "Ethiopic",
  th: "Thai", ko: "Hangul", ja: "Japanese", "zh-CN": "Han", "zh-TW": "Han",
};
const NO_SPACES = new Set(["ja", "zh-CN", "zh-TW", "th"]);
const NO_PLURAL = new Set(["ja", "zh-CN", "zh-TW", "th", "vi", "ko"]);
const NO_TENSE = new Set(["zh-CN", "zh-TW", "th", "vi", "id", "ja"]);
/** Common simplified-only and traditional-only characters, to catch the wrong Chinese. */
const SIMPLIFIED_ONLY = /[们这个说时来对会学后发国长门马鱼鸟东车书头买卖见红绿蓝爱饭欢妈么样还开关电话点钟师运动园树叶岁节乐听读写经过让谁问]/u;
const TRADITIONAL_ONLY = /[們這個說時來對會學後發國長門馬魚鳥東車書頭買賣見紅綠藍愛飯歡媽麼樣還開關電話點鐘師運動園樹葉歲節樂聽讀寫經過讓誰問]/u;

/** English picture words that name something not for this game. */
const UNSAFE = /\b(death|dead|die[sd]?|dying|kill\w*|murder\w*|blood\w*|guns?|rifles?|pistols?|weapons?|swords?|knife|knives|bombs?|war|wars|army|soldiers?|fight\w*|battle\w*|attack\w*|hunt\w*|shoot\w*|prison|jail|police\w*|ill|illness|sick\w*|disease\w*|virus\w*|cancer|hospital\w*|injur\w*|wound\w*|alcohol\w*|beer|wine|vodka|drunk\w*|cigarettes?|tobacco|drugs?|church\w*|mosque\w*|temples?|gods?|pray\w*|religio\w*|bible|priests?|politic\w*|elections?|president\w*|vote\w*|kiss\w*|romance|romantic|lovers?|sexy|naked|nude|coffee)\b/i;

// ---------------------------------------------------------------- budget

const argv = process.argv.slice(2);
const flag = (name, dflt) => { const a = argv.find((x) => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : dflt; };
const FORCE = argv.includes("--force");
const CAP = Number(flag("cap", "25"));
const LEDGER = flag("ledger", path.join(os.tmpdir(), "gadit-sort-story-ledger.json"));
const POOL = Number(flag("pool", "4"));
/** A guess of what one call costs, counted for a call that failed or timed out, and checked before a call starts. */
const EST = { groups: 0.25, sort: 0.12, story: 0.3, solve: 0.13, check: 0.22, copy: 0.12 };
/** Words written per group, by the number of groups in the set (Russian, the first, had 9; fewer for the rest keeps the task under its budget). */
const PER_GROUP = { 3: Number(flag("per3", "5")), 2: Number(flag("per2", "7")) };
const ledger = fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, "utf8")) : { spent: 0, calls: [] };
let inFlight = 0;
const saveLedger = () => fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 1));
const money = (n) => `$${n.toFixed(3)}`;

// ---------------------------------------------------------------- the API

/** Through node:https with a long time limit (a reasoning answer can take minutes; Node's fetch gives up after 300 s without a byte). */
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

/** One gpt-5.4 call, its cost in the ledger (an estimate when it failed). Two tries. */
async function ask(kind, tag, content) {
  for (let a = 1; a <= 2; a++) {
    if (ledger.spent + inFlight + EST[kind] > CAP) throw new Error(`budget: spent ${money(ledger.spent)} + running ${money(inFlight)}, cap $${CAP}`);
    inFlight += EST[kind];
    const t0 = Date.now();
    try {
      const r = await post({ model: "gpt-5.4", reasoning_effort: "medium", response_format: { type: "json_object" }, messages: [{ role: "user", content }] });
      if (r.status !== 200) {
        // An HTTP error is not billed by the API, but a 5xx after a long wait may have been: count the estimate then.
        const billed = r.status >= 500 ? EST[kind] : 0;
        ledger.spent += billed; ledger.calls.push({ tag, kind, fail: `HTTP ${r.status}`, cost: billed });
        throw new Error(`HTTP ${r.status} ${r.text.slice(0, 160)}`);
      }
      const j = JSON.parse(r.text);
      const u = j.usage ?? {};
      const tin = u.prompt_tokens ?? 0, tout = u.completion_tokens ?? 0;
      const cost = (tin * 2.5 + tout * 15) / 1e6;
      ledger.spent += cost; ledger.calls.push({ tag, kind, tin, tout, cost, s: Math.round((Date.now() - t0) / 1000) });
      console.log(`  ${tag}/${kind}: ${tin} in, ${tout} out, ${money(cost)}, ${Math.round((Date.now() - t0) / 1000)}s (total ${money(ledger.spent)})`);
      try { return JSON.parse(j.choices[0].message.content); } catch { throw new Error("bad JSON"); }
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
}

// ---------------------------------------------------------------- checks

const norm = (s) => String(s ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
const lower = (s) => s.toLocaleLowerCase();
const DASH = /[—–]/;
const DIGIT = /\p{Nd}/u;
function scriptOk(lang, text) {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (!letters.length) return false;
  const s = SCRIPT[lang] ?? "Latin";
  const re = s === "Japanese" ? /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]/u
    : s === "Hangul" ? /[\p{Script=Hangul}]/u
    : new RegExp(`\\p{Script=${s}}`, "u");
  if (!letters.every((ch) => re.test(ch))) return false;
  if (lang === "zh-TW" && SIMPLIFIED_ONLY.test(text)) return false;
  if (lang === "zh-CN" && TRADITIONAL_ONLY.test(text)) return false;
  return true;
}
const units = (lang, s) => (NO_SPACES.has(lang) ? [...s.replace(/[\s\p{P}]/gu, "")].length : s.split(" ").filter(Boolean).length);
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// ---------------------------------------------------------------- groups

function specs(lang) {
  const name = LANGS[lang];
  return [
    { k: "animals-fruit-vehicles", b: "g12", cats: [["Animals", "🐾"], ["Fruit", "🍎"], ["Vehicles", "🚗"]] },
    { k: "clothes-toys-kitchen", b: "g12", cats: [["Clothes", "👕"], ["Toys", "🧸"], ["Things in the kitchen", "🍳"]], note: "kitchen: dishes and cooking tools" },
    { k: "body-clothes-school", b: "g12", cats: [["Parts of the body", "✋"], ["Clothes", "👕"], ["Things for writing and drawing", "✏️"]] },
    { k: "vegetables-sweets-drinks", b: "g12", cats: [["Vegetables", "🥕"], ["Sweets", "🍬"], ["Drinks", "🥤"]], note: "drinks children have (no alcohol, no coffee)" },
    { k: "colors-shapes-numbers", b: "g12", cats: [["Colours", "🎨"], ["Shapes", "🔺"], ["Numbers", "🔢"]], note: "numbers written as words, never digits, up to twenty" },
    { k: "sky-sea-land", b: "g12", cats: [["In the sky", "☁️"], ["In the sea", "🌊"], ["On land", "🌳"]], note: "things of nature and animals found only there (the moon, a cloud; a whale, a wave; a tree, a lion); no birds, no insects that fly" },
    NO_PLURAL.has(lang)
      ? { k: "hot-cold", b: "g12", cats: [["Hot", "🔥"], ["Cold", "❄️"]], note: "things that are clearly hot or clearly cold (the sun, a fire, soup; snow, ice, ice cream)" }
      : { k: "one-many", b: "g12", cats: [["One", "1️⃣"], ["Many", "🔢"]], note: `nouns in their singular form or in their plural form, so the child sorts by the form; a noun appears in one form only${lang === "fil" ? "; the plural with \"mga\" (two words) is fine" : ""}` },
    { k: "furniture-tools-instruments", b: "g34", cats: [["Furniture", "🛋️"], ["Tools", "🔨"], ["Musical instruments", "🎸"]], note: `include instruments that children of ${name} know locally` },
    { k: "jobs-places-sports", b: "g34", cats: [["Jobs", "👩‍⚕️"], ["Places in town", "🏙️"], ["Sports", "⚽"]], note: "no soldier, police or guard; no boxing, wrestling, martial arts or shooting" },
    { k: "mammals-birds-fish", b: "g34", cats: [["Mammals", "🐄"], ["Birds", "🦅"], ["Fish", "🐠"]], note: "only clear members a child knows (no whale, dolphin, bat, penguin, seal)" },
    { k: "land-sea-air", b: "g34", cats: [["Vehicles on land", "🚌"], ["Vehicles at sea", "⛵"], ["Vehicles in the air", "✈️"]] },
    { k: "home-rooms", b: "g34", cats: [["In the kitchen", "🍳"], ["In the bathroom", "🛁"], ["In the bedroom", "🛏️"]], note: "things found in that room only (no towel, mirror, lamp or chair, which are in several rooms)" },
    { k: "weather-seasons", b: "g34", cats: [["Summer", "☀️"], ["Winter", "❄️"]], note: `things, clothes, food and activities that clearly belong to that season where ${name} is spoken` },
    { k: "masc-fem", b: "g34", cats: [["Male (he)", "👦"], ["Female (she)", "👧"]], note: "words for people and animals that name a male or a female (dad, grandpa, king, rooster; mum, grandma, queen, hen), each word one gender only" },
    { k: "solid-liquid-gas", b: "g56", cats: [["Solid", "🧊"], ["Liquid", "💧"], ["Gas", "💨"]], note: "everyday materials and things as they are at room temperature" },
    { k: "europe-asia-africa", b: "g56", cats: [["Countries in Europe", "🏰"], ["Countries in Asia", "🏯"], ["Countries in Africa", "🦒"]], note: "well-known countries; none that lies on two continents (Russia, Turkey, Egypt, Kazakhstan, Georgia) and no disputed territory" },
    { k: "noun-verb-adjective", b: "g56", cats: [["Noun", "📦"], ["Verb", "🏃"], ["Adjective", "✨"]], note: "everyday words that are only ONE part of speech in the language (in their dictionary form)" },
    { k: "past-present-future", b: "g56", cats: [["Past", "⏪"], ["Present", "⏺️"], ["Future", "⏩"]], note: NO_TENSE.has(lang)
      ? `${name} does not change the verb for the tense: write short phrases of 2 to 4 words with a time word or marker that shows when (like Chinese 昨天下雨了, 现在在下雨, 明天会下雨), each clearly one time`
      : "verb forms whose form shows the tense (like Hebrew כתבתי, כותב, אכתוב), one form per verb, different verbs; where the language builds a tense with a helper word, a short phrase of 2 or 3 words is fine (Afrikaans \"ek het geëet\", \"ek sal eet\")" },
    { k: "senses", b: "g56", cats: [["What we see", "👀"], ["What we hear", "👂"], ["What we smell", "👃"]], note: "things known by that sense only (a rainbow, a shadow; thunder, an echo, a whistle; a perfume, smoke); never a flower, food or an animal, which are seen and smelled or heard" },
    { k: "country-places", b: "g56", cats: [["Cities", "🏙️"], ["Rivers and lakes", "🏞️"], ["Mountains", "⛰️"]], note: `well-known places in ${PLACES[lang]}, written as ${name} writes them; no disputed places and no city that has the name of a river or mountain` },
  ];
}

function groupsPrompt(lang) {
  const name = LANGS[lang];
  const list = specs(lang).map((s, i) => `${i + 1}. k="${s.k}", grade band ${s.b === "g12" ? "1 to 2 (ages 6 to 8)" : s.b === "g34" ? "3 to 4 (ages 8 to 10)" : "5 to 6 (ages 10 to 12)"}, groups: ${s.cats.map(([n], g) => `${g} = ${n}`).join("; ")}${s.note ? `. Note: ${s.note}` : ""}`).join("\n");
  return `You write the word bank of a children's game in ${name}: "Sort into groups". One word is shown; the child taps the group it belongs to. The children's home language is ${name}.

Write these ${specs(lang).length} sets:
${list}

For each set:
- "k": exactly as given.
- "cats": the names of its groups in ${name}, in the order given: short (1 to 4 words), the natural way a ${name} schoolbook names that group for the age.
- "words": ${PER_GROUP[3]} words for EACH group of a set of three groups, ${PER_GROUP[2]} for EACH group of a set of two, as [word, group number, English picture word]:
  - word: a common everyday ${name} word a child of that grade knows, in its dictionary form (the grammar sets excepted), native ${name} script and spelling, at most 3 words.
  - Choose the members a ${name}-speaking child really meets (local fruit, food, sweets, instruments, sports and places), the way a ${name} teacher would; do not translate an English list.
  - The word must belong to its group ONLY: never a word that could also fit another group of the set, never the name of a group, never a word twice.
  - English picture word: one simple English noun naming a picture of the thing when it can be drawn as one simple picture for children (e.g. "dog", "violin"), else "" (colours, numbers, verbs, adjectives, abstract words, places, grammar forms).

Rules:
- Everything except the English picture word in ${name} only: native script, no transliteration, no English, no digits.
- Never use the dash characters "—" or "–".
- Child-safe and calm: no death, violence, weapons, hunting, illness, religion, politics, alcohol, smoking or romance.

Answer with JSON only: {"sets":[{"k":"...","cats":["...","..."],"words":[["...",0,"..."]]}]}`;
}

function sortPrompt(lang, sets) {
  const name = LANGS[lang];
  const body = sets.map((s, i) => `Set ${i}: groups ${s.cats.map(([n], g) => `${g} = ${n}`).join("; ")}\nwords: ${s.mixed.map((w, j) => `${j}. ${w[0]}`).join(" | ")}`).join("\n\n");
  return `You check a ${name} children's sorting game. For every set below, put each word in the ONE group it belongs to, as a ${name}-speaking teacher would.

Answer -1 for a word that fits no group, fits more than one group, is not a real everyday ${name} word, is misspelled or unnatural, is not in ${name}, or is not suitable for children (death, violence, illness, religion, politics, alcohol, romance).

${body}

Answer with JSON only: {"sets":[{"set":0,"a":[group number or -1 for word 0, for word 1, ...]}]}`;
}

function cleanGroups(lang, raw) {
  const out = [], dropped = [];
  const bySpec = new Map(specs(lang).map((s) => [s.k, s]));
  for (const s of Array.isArray(raw?.sets) ? raw.sets : []) {
    const spec = bySpec.get(s?.k);
    if (!spec) { dropped.push(`set ${s?.k}: unknown`); continue; }
    const names = (Array.isArray(s.cats) ? s.cats : []).map(norm);
    if (names.length !== spec.cats.length || names.some((n) => !n || DASH.test(n) || DIGIT.test(n) || !scriptOk(lang, n)) || new Set(names.map(lower)).size !== names.length) { dropped.push(`set ${s.k}: group names`); continue; }
    const many = spec.k === "past-present-future" ? 4 : 3;
    const seen = new Map();
    const words = [];
    for (const w of Array.isArray(s.words) ? s.words : []) {
      if (!Array.isArray(w)) continue;
      const word = norm(w[0]), g = Number(w[1]);
      let en = norm(w[2]);
      if (!/^[A-Za-z][A-Za-z' -]{0,30}$/.test(en)) en = "";
      const tooLong = NO_SPACES.has(lang)
        ? units(lang, word) > (spec.k === "past-present-future" ? (lang === "th" ? 30 : 12) : lang === "th" ? 20 : 8)
        : word.split(" ").length > many || word.length > 30;
      let why = "";
      if (!word) why = "empty";
      else if (!Number.isInteger(g) || g < 0 || g >= spec.cats.length) why = "group";
      else if (DASH.test(word)) why = "dash";
      else if (DIGIT.test(word)) why = "digit";
      else if (!scriptOk(lang, word)) why = "script";
      else if (tooLong) why = "long";
      else if (names.some((n) => lower(n) === lower(word))) why = "names its group";
      else if (UNSAFE.test(en) || (lang === "en" && UNSAFE.test(word))) why = "unsafe";
      if (why) { dropped.push(`${word}:${why}`); continue; }
      const key = lower(word);
      if (seen.has(key)) { seen.set(key, -1); continue; }
      seen.set(key, g);
      words.push([word, g, en]);
    }
    const unique = words.filter(([w]) => seen.get(lower(w)) !== -1);
    for (const [w] of words) if (seen.get(lower(w)) === -1) dropped.push(`${w}:dup`);
    out.push({ k: spec.k, b: spec.b, cats: names.map((n, g) => [n, spec.cats[g][1]]), words: unique });
  }
  return { out, dropped };
}

const groupsFile = (lang) => path.join(ROOT, "public", "play-content", lang, "groups.json");

/** The bank written and checked in code, its words shuffled for the blind sorter. */
async function genGroups(lang) {
  const raw = await ask("groups", lang, groupsPrompt(lang));
  const { out, dropped } = cleanGroups(lang, raw);
  return { mixed: out.map((s) => ({ ...s, mixed: shuffle(s.words) })), dropped };
}

/** The sorter's answers applied: a word it put elsewhere (or -1) is dropped; then the file. */
function finishGroups(lang, { mixed, dropped }, res) {
  const answers = new Map((Array.isArray(res?.sets) ? res.sets : []).map((x) => [Number(x.set), Array.isArray(x.a) ? x.a.map(Number) : []]));
  const sets = [];
  let blind = 0;
  mixed.forEach((s, i) => {
    const a = answers.get(i) ?? [];
    const keep = s.mixed.filter((w, j) => { const ok = a[j] === w[1]; if (!ok) { blind++; dropped.push(`${w[0]}:blind ${a[j]}`); } return ok; });
    // Keep a group's first 9; a set needs enough words in every group for the biggest sort (5 of 2 groups, 4 of 3).
    const words = s.cats.flatMap((_, g) => keep.filter((w) => w[1] === g).slice(0, 9));
    const need = s.cats.length === 2 ? 5 : 4;
    if (s.cats.some((_, g) => words.filter((w) => w[1] === g).length < need)) { dropped.push(`set ${s.k}: too few`); return; }
    sets.push({ k: s.k, b: s.b, cats: s.cats, words });
  });
  const per = (b) => sets.filter((s) => s.b === b).length;
  console.log(`${lang}/groups: ${sets.length} sets (${per("g12")}/${per("g34")}/${per("g56")}), ${sets.reduce((n, s) => n + s.words.length, 0)} words, blind drops ${blind}${dropped.length ? `\n  dropped: ${dropped.join(" | ")}` : ""}`);
  if (per("g12") < 3 || per("g34") < 3 || per("g56") < 3) throw new Error(`${lang}/groups: too few sets kept`);
  fs.mkdirSync(path.dirname(groupsFile(lang)), { recursive: true });
  fs.writeFileSync(groupsFile(lang), JSON.stringify({ sets }) + "\n");
}

// ---------------------------------------------------------------- stories

const SENT = { g12: 4, g34: 5, g56: 5 };
/** Stories written per band (Russian, the first, had 20; 18 for the rest keeps the whole task under its budget). */
const PER_BAND = Number(flag("stories", "16"));
/** Sentence length, in words (in characters where the language has no spaces; Thai writes more characters a word). */
const LEN = { g12: [3, 10], g34: [4, 15], g56: [5, 20] };
const CHARS = { g12: [4, 30], g34: [6, 45], g56: [8, 55] };
const END = /[.!?।።。！？؟;…]["'»”’)）」』]*$/u;

function storyPrompt(lang) {
  const name = LANGS[lang];
  return `You are a children's author who writes in ${name}. Write short stories for a game, "A story in order": the story's sentences come mixed, and the child puts them back in the order things happened. The children's home language is ${name}.

Write them directly in ${name}, as a ${name} children's author would (never translated): children's names common among ${name} speakers, their food, games, weather, places and everyday life.

- "g12": ${PER_BAND} stories for grades 1 to 2 (ages 6 to 8): exactly 4 sentences each, each sentence 4 to 9 words, very simple words.
- "g34": ${PER_BAND} stories for grades 3 to 4 (ages 8 to 10): exactly 5 sentences each, each sentence 6 to 12 words.
- "g56": ${PER_BAND} stories for grades 5 to 6 (ages 10 to 12): exactly 5 sentences each, each sentence 8 to 15 words, richer words; some about nature, science or how things are made, with correct facts.

Every story:
- Has exactly ONE sensible order: the first sentence says who and where, each next sentence follows from the one before (time words like "then", "after that", "in the end", cause and effect), and the last one closes the story. No two sentences that could change places.
- Every sentence is a complete sentence and ends with ${name}'s full stop, question mark or exclamation mark (Thai: none).
- Written exactly as ${name} is normally written for children of that age${NO_SPACES.has(lang) ? " (the word counts are a guide only: never add spaces between words that the language does not space)" : ""}.
- "t": a title of 2 to 5 words; "e": one emoji that fits the story.
- Topics, all different: home, school, friends, pets, farm animals, nature, a garden, cooking or baking, sport, games, a trip, the sea, a park, weather and seasons, a science experiment, a birthday, helping at home, making something, a library, a market.

Rules:
- ${name} only: native script and spelling, no transliteration, no English, numbers written in words (no digits).
- Never use the dash characters "—" or "–".
- Child-safe and calm: no death, violence, weapons, danger or fear, illness or injury, religion or religious holidays, politics, alcohol, smoking or romance.
- No real famous people, no brands.

Answer with JSON only: {"g12":[{"t":"...","e":"...","s":["...","...","...","..."]}],"g34":[...],"g56":[...]}`;
}

const L = "ABCDE";
function solvePrompt(lang, items) {
  const name = LANGS[lang];
  const body = items.map((x, i) => `Story ${i}: "${x.st.t}"\n${x.mix.map((k, j) => `${L[j]}. ${x.st.s[k]}`).join("\n")}`).join("\n\n");
  return `You check a ${name} children's game. Each story below has its sentences in a mixed order. For each story, give the order in which things happened, as the letters of the sentences (like "CADB").

Also set "ok" to false when the story has more than one sensible order, is unclear, has a ${name} spelling or grammar mistake or unnatural ${name}, has a wrong fact, or is not suitable for children aged 6 to 12 (death, violence, danger, illness, religion, politics, alcohol, romance).

${body}

Answer with JSON only: {"r":[{"i":0,"o":"...","ok":true}]}`;
}

/**
 * A story as the language is written (2026-12-24: the first run counted words
 * by putting spaces between them): Chinese and Thai never space their words,
 * and Thai writes no full stop; Japanese spaces only an all-kana text (the
 * wakachigaki of first readers), never one with kanji.
 */
function tidyStory(lang, st) {
  const kanji = lang === "ja" && [st.t, ...st.s].some((x) => /\p{Script=Han}/u.test(x));
  const fix = (x) => {
    if (lang === "zh-CN" || lang === "zh-TW" || kanji) return x.replace(/\s+/g, "");
    if (lang === "th") return x.replace(/\s+/g, "").replace(/\.$/, "");
    return x;
  };
  return { ...st, t: fix(st.t), s: st.s.map(fix) };
}

function cleanStories(lang, raw) {
  const out = { g12: [], g34: [], g56: [] }, dropped = [];
  const titles = new Set(), sents = new Set();
  for (const b of ["g12", "g34", "g56"]) {
    for (const st of Array.isArray(raw?.[b]) ? raw[b] : []) {
      const t = norm(st?.t), e = norm(st?.e);
      const s = (Array.isArray(st?.s) ? st.s : []).map(norm);
      const [lo, hi] = NO_SPACES.has(lang) ? CHARS[b].map((x) => (lang === "th" ? x * 2 : x)) : LEN[b];
      const bad = !t || !scriptOk(lang, t) || DASH.test(t) || DIGIT.test(t) || units(lang, t) > (NO_SPACES.has(lang) ? 16 : 7) ? "title"
        : !/\p{Extended_Pictographic}/u.test(e) || e.length > 12 ? "emoji"
        : s.length !== SENT[b] ? `sentences ${s.length}`
        : lang === "en" && UNSAFE.test([t, ...s].join(" ")) ? `unsafe ${[t, ...s].join(" ").match(UNSAFE)[0]}`
        : s.find((x) => !x || DASH.test(x) || DIGIT.test(x) || !scriptOk(lang, x) || (lang !== "th" && !END.test(x)) || units(lang, x) < lo || units(lang, x) > hi) ?? "";
      if (bad) { dropped.push(`${b} "${t}": ${bad.length > 40 ? bad.slice(0, 40) + "…" : bad}`); continue; }
      if (titles.has(lower(t)) || s.some((x) => sents.has(lower(x))) || new Set(s.map(lower)).size !== s.length) { dropped.push(`${b} "${t}": dup`); continue; }
      titles.add(lower(t)); s.forEach((x) => sents.add(lower(x)));
      out[b].push(tidyStory(lang, { t, e, s }));
    }
  }
  return { out, dropped };
}

function mixOf(n) {
  for (;;) { const m = shuffle([...Array(n).keys()]); if (m.some((x, i) => x !== i)) return m; }
}

const storiesFile = (lang) => path.join(ROOT, "public", "play-content", lang, "story-order.json");

/** The stories written and checked in code, each with its sentences in a mixed order for the blind solver. */
async function genStories(lang) {
  const raw = await ask("story", lang, storyPrompt(lang));
  const { out, dropped } = cleanStories(lang, raw);
  return { items: ["g12", "g34", "g56"].flatMap((b) => out[b].map((st) => ({ b, st, mix: mixOf(st.s.length) }))), dropped };
}

/** The solver's answers applied: a story it ordered otherwise (or flagged) is dropped; then the file. */
function finishStories(lang, { items, dropped }, res) {
  const got = new Map((Array.isArray(res?.r) ? res.r : []).map((x) => [Number(x.i), x]));
  const final = { g12: [], g34: [], g56: [] };
  let blind = 0;
  items.forEach((x, i) => {
    const a = got.get(i);
    const want = x.st.s.map((_, k) => L[x.mix.indexOf(k)]).join("");
    const ok = a && a.ok !== false && String(a.o ?? "").toUpperCase().replace(/[^A-E]/g, "") === want;
    if (ok) final[x.b].push(x.st);
    else { blind++; dropped.push(`${x.b} "${x.st.t}": blind ${a ? `${a.o}/${want}${a.ok === false ? " not ok" : ""}` : "none"}`); }
  });
  console.log(`${lang}/story: ${final.g12.length}/${final.g34.length}/${final.g56.length} stories, blind drops ${blind}${dropped.length ? `\n  dropped: ${dropped.join(" | ")}` : ""}`);
  if (final.g12.length < 8 || final.g34.length < 8 || final.g56.length < 8) throw new Error(`${lang}/story: too few stories kept`);
  fs.mkdirSync(path.dirname(storiesFile(lang)), { recursive: true });
  fs.writeFileSync(storiesFile(lang), JSON.stringify(final, null, 1) + "\n");
}

/** Both blind checks in one call (one reasoning pass instead of two: the budget). */
function checkPrompt(lang, g, st) {
  const name = LANGS[lang];
  const a = sortPrompt(lang, g.mixed).split("\n\nAnswer with JSON only:")[0];
  const b = solvePrompt(lang, st.items).split("\n\nAnswer with JSON only:")[0];
  return `Two checks of ${name} children's games. Do each one on its own.

PART 1.
${a}

PART 2.
${b}

Answer with JSON only: {"sets":[{"set":0,"a":[group number or -1 for word 0, for word 1, ...]}],"r":[{"i":0,"o":"...","ok":true}]}`;
}

/** One language: the banks still missing, then their blind checks (one call when both are new). */
async function buildContent(lang, mode) {
  const wantG = mode !== "story" && (FORCE || !fs.existsSync(groupsFile(lang)));
  const wantS = mode !== "groups" && (FORCE || !fs.existsSync(storiesFile(lang)));
  if (!wantG && !wantS) { console.log(`${lang}: exists, skip`); return; }
  const g = wantG ? await genGroups(lang).catch((e) => { console.error(`${lang}/groups: FAILED ${e.message}`); if (/budget/.test(e.message)) throw e; return null; }) : null;
  const st = wantS ? await genStories(lang).catch((e) => { console.error(`${lang}/story: FAILED ${e.message}`); if (/budget/.test(e.message)) throw e; return null; }) : null;
  const guard = (fn) => { try { fn(); } catch (e) { console.error(e.message); } };
  if (g && st) {
    const res = await ask("check", lang, checkPrompt(lang, g, st));
    guard(() => finishGroups(lang, g, res));
    guard(() => finishStories(lang, st, res));
  } else if (g) {
    const res = await ask("sort", lang, sortPrompt(lang, g.mixed));
    guard(() => finishGroups(lang, g, res));
  } else if (st) {
    const res = await ask("solve", lang, solvePrompt(lang, st.items));
    guard(() => finishStories(lang, st, res));
  }
}

// ---------------------------------------------------------------- screen texts

const COPY_SRC = {
  groups: {
    title: ["Sort into groups", "מיון לקבוצות", "the game's name on its card"],
    desc: ["Put each word in its group", "ממיינים כל מילה לקבוצה שלה", "one line under the name on the card"],
    ask: ["Which group does the word belong to?", "לאיזו קבוצה שייכת המילה?", "question above the word"],
    hear: ["Hear the word", "לשמוע את המילה", "label of the speaker button"],
    wrong: ["The word belongs to: {g}", "המילה שייכת לקבוצה: {g}", "after a wrong tap; {g} is the group's name"],
    printAsk: ["Write each word in its group's column", "כתבו כל מילה בעמודה של הקבוצה שלה", "instruction on the printed sheet"],
    bank: ["The words", "המילים", "label before the list of words on the printed sheet"],
  },
  story: {
    title: ["A story in order", "סיפור ברצף", "the game's name on its card"],
    desc: ["Put the story's sentences in the order things happened", "מסדרים את משפטי הסיפור לפי הסדר שבו הדברים קרו", "one line under the name on the card"],
    ask: ["What happened first? Tap the sentences in order", "מה קרה קודם? הקישו על המשפטים לפי הסדר", "instruction above the sentences"],
    check: ["Check", "בדיקה", "button"],
    again: ["The sentences in place stayed. Try to order the rest", "המשפטים שבמקום נשארו. נסו לסדר את השאר", "after a check with some sentences right"],
    retry: ["Try again: what happened first?", "נסו שוב: מה קרה קודם?", "after a check with the first sentence wrong"],
    done: ["The story is in order", "הסיפור מסודר", "when solved"],
    hear: ["Hear the sentence", "לשמוע את המשפט", "label of the speaker button"],
    printAsk: ["Write in each box the sentence's number in the story", "כתבו בכל משבצת את מספר המשפט לפי סדר הסיפור", "instruction on the printed sheet"],
  },
};
const COPY_FILES = { groups: "src/components/play/groups-langs.json", story: "src/components/play/story-order-langs.json" };

function copyPrompt(langs) {
  const lines = Object.entries(COPY_SRC).flatMap(([sec, o]) => Object.entries(o).map(([k, [en, he, note]]) => `${sec}.${k}: "${en}" (Hebrew: "${he}") [${note}]`));
  return `Translate the screen texts of two children's word games into these languages: ${langs.map((l) => `${l} = ${LANGS[l]}`).join("; ")}.

The texts (English, with the Hebrew original and where it shows):
${lines.join("\n")}

Rules:
- Natural, warm and short, the way a children's learning app in that language speaks to a child (address the child the way such apps do in that language).
- Keep "{g}" exactly as it is (it is replaced by a group's name).
- Each language in its own native script only; never the dash characters "—" or "–".
- "Sort into groups" and "A story in order" are game names: give each a short natural name in the language.

Answer with JSON only: {"<language code>":{"groups":{"title":"...", ...},"story":{"title":"...", ...}}}`;
}

async function buildCopy(langs) {
  const files = Object.fromEntries(Object.entries(COPY_FILES).map(([sec, f]) => [sec, fs.existsSync(path.join(ROOT, f)) ? JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")) : {}]));
  const todo = langs.filter((l) => l !== "en" && (FORCE || !files.groups[l] || !files.story[l]));
  const batches = [];
  for (let i = 0; i < todo.length; i += 5) batches.push(todo.slice(i, i + 5));
  const run = async (batch) => {
    const res = await ask("copy", batch.join(","), copyPrompt(batch));
    for (const l of batch) {
      for (const sec of Object.keys(COPY_SRC)) {
        const got = res?.[l]?.[sec] ?? {}, row = {}, bad = [];
        for (const [k, [en]] of Object.entries(COPY_SRC[sec])) {
          const v = norm(got[k]);
          const ph = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
          if (!v || DASH.test(v) || ph(v) !== ph(en) || !scriptOk(l, v.replace(/\{\w+\}/g, "")) || v.length > en.length * 3 + 20) { bad.push(k); continue; }
          row[k] = v;
        }
        if (bad.length) console.log(`  ${l}/${sec}: English kept for ${bad.join(", ")}`);
        files[sec][l] = row;
      }
    }
    for (const [sec, f] of Object.entries(COPY_FILES)) {
      const sorted = Object.fromEntries(Object.keys(files[sec]).sort().map((k) => [k, files[sec][k]]));
      fs.writeFileSync(path.join(ROOT, f), JSON.stringify(sorted, null, 1) + "\n");
    }
  };
  await pool(batches, run);
}

// ---------------------------------------------------------------- main

async function pool(items, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(POOL, queue.length) }, async () => {
    while (queue.length) {
      const x = queue.shift();
      try { await fn(x); } catch (e) { console.error(`${Array.isArray(x) ? x.join(",") : x}: FAILED ${e.message}`); if (/budget/.test(e.message)) queue.length = 0; }
    }
  }));
}

const [mode, which] = argv.filter((a) => !a.startsWith("--"));
const list = which === "all" ? Object.keys(LANGS) : (which ?? "").split(",").filter(Boolean);
if (!["content", "groups", "story", "copy"].includes(mode) || !list.length || list.some((l) => !LANGS[l])) {
  console.error(`usage: content|groups|story|copy <${Object.keys(LANGS).join(" ")} | all> [--force] [--cap=25] [--ledger=file]`);
  process.exit(1);
}
console.log(`ledger ${LEDGER}: spent so far ${money(ledger.spent)}, cap $${CAP}`);
if (mode === "copy") await buildCopy(list);
else {
  await pool(list, (l) => buildContent(l, mode));
}
console.log(`spent so far ${money(ledger.spent)} of $${CAP}`);
