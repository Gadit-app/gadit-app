#!/usr/bin/env node
/**
 * Screen texts of two games in every UI language beyond he/en (Gadi
 * 2026-12-24: every game in every language, words AND interface in the
 * child's own language): the journey ("The road to the fortress": the
 * cards, the run, the map, the shop and its items) and The Impostor Words
 * (/invaders).
 *
 * Hebrew and English stay inline in the screens. This script translates the
 * English templates below and writes, per language:
 *   web/src/lib/journey/copy/<lang>.json   { index, run, map, shop, items }
 *   web/src/app/invaders/copy/<lang>.json  { invaders }
 * loaded on demand by lib/journey/journey-i18n.ts and app/invaders/inv-i18n.ts
 * (one small chunk per language, never all of them).
 *
 * Templates: "{n}" style placeholders; a value { one, other, ... } is a plural
 * (Intl.PluralRules categories of the language). Every translated value is
 * checked (same placeholders, the language's own script, no em or en dash,
 * "Gadit" and "Wordies" kept in Latin letters); a value that fails falls back
 * to English at run time, and is listed here.
 *
 * Usage (from web/):
 *   node scripts/games-copy-build.mjs ru            one language
 *   node scripts/games-copy-build.mjs all           every missing language
 *   node scripts/games-copy-build.mjs all --force   rebuild existing files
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

export const LANGS = {
  ar: "Arabic (Modern Standard Arabic as taught in school)", ru: "Russian", af: "Afrikaans", am: "Amharic", bn: "Bengali",
  cs: "Czech", da: "Danish", de: "German", el: "Greek", es: "Spanish", fa: "Persian (Farsi)", fil: "Filipino (Tagalog)",
  fr: "French", hi: "Hindi", hu: "Hungarian", id: "Indonesian", it: "Italian", ja: "Japanese", ko: "Korean", nl: "Dutch",
  nr: "isiNdebele (South African Ndebele)", nso: "Sepedi (Northern Sotho)", pl: "Polish", pt: "Portuguese",
  sk: "Slovak", ss: "siSwati", st: "Sesotho (Southern Sotho)", sw: "Swahili", th: "Thai", tn: "Setswana",
  tr: "Turkish", ts: "Xitsonga", uk: "Ukrainian", ve: "Tshivenda", vi: "Vietnamese", xh: "isiXhosa",
  "zh-CN": "Simplified Chinese (Mandarin)", "zh-TW": "Traditional Chinese (Mandarin, Taiwan)", zu: "isiZulu",
};

/** The script a language is written in (for the check). */
export const SCRIPT = {
  ar: "Arabic", fa: "Arabic", ru: "Cyrillic", uk: "Cyrillic", el: "Greek", hi: "Devanagari", bn: "Bengali", am: "Ethiopic",
  th: "Thai", ko: "Hangul", ja: "Japanese", "zh-CN": "Han", "zh-TW": "Han",
};
const scriptRe = (lang) => {
  const s = SCRIPT[lang] ?? "Latin";
  if (s === "Japanese") return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
  return new RegExp(`\\p{Script=${s}}`, "u");
};

/** A guess of what one call costs, counted for a call that failed or is still running (budget guard). */
const EST = 0.22;
let lost = 0;

const pl = (one, other) => ({ one, other });

/** The English templates, by section. Comments for the translator are in NOTES. */
const SOURCE = {
  index: {
    title: "My cards",
    count: pl("{n} of {of} word in your collection", "{n} of {of} words in your collection"),
    signIn: "Sign in to see your cards", loading: "Opening your cards", failed: "Your cards did not load", retry: "Try again",
    todayTitle: "Today's cards", todayCount: pl("One card is waiting", "{n} cards are waiting"), start: "Start",
    doneToday: "Done for today. The next cards wait for tomorrow", fewWords: "The cards open once you have three words",
    noWords: "Every word you look up in Gadit becomes a card here",
    whichMeaning: "What does the word mean?", whichWord: "Which word fits the definition?", whichOdd: "Which word does not belong?",
    whichSense: "Does this sentence make sense?", senseYes: "It makes sense", senseNo: "It does not",
    whichBuild: "Build the word that fits the definition", hear: "Listen", lesson: "This is the right one",
    next: "Next card", finish: "Back to my cards", of: "{n} of {of}",
    star: "Star {n} of {of}", known: "The word is in your collection", kept: "You remembered",
    again: "The card comes back tomorrow. Nothing was lost", practice: "Practice", frameUp: "New frame: {f}",
    frames: { plain: "Plain", silver: "Silver", gold: "Gold", rainbow: "Rainbow", diamond: "Diamond" },
    sections: { index: "In the collection", started: "On the way to the collection", fresh: "Closed cards" },
    opensTomorrow: "Opens tomorrow", ready: "Ready to open", found: "Found on {d}", back: "Back",
    worth: "Worth {n} Wordies", top: "The highest frame: Diamond", demo: "Sample cards, as they look after a few months",
    run: "Run to the fortress", plain: "Same questions, without 3D (for a slow device)", plainMain: "Start the cards",
    fortSmall: "Or run to the fortress in 3D", backGames: "Back to games",
    waitIn: pl("One card waits for you in the fortress", "{n} cards wait for you in the fortress"),
    shop: "The shop", map: "My map", fortN: "Fortress {n}", close: "Close",
  },
  run: {
    title: "The road to the fortress", demo: "A sample game. The other runners are sample figures, not real children",
    holds: pl("{name} keeps one word in the fortress", "{name} keeps {n} words in the fortress"),
    goFree: "Run to the fortress and set them free",
    how: "Move the runner left and right, jump over the blocks and collect sparks", go: "Run",
    sparks: "Sparks", place: "Place {p} of {of}", left: "Left", right: "Right", jump: "Jump", exit: "Exit",
    hintTouch: "Swipe left and right to move, and up to jump", hintMouse: "Move the mouse left and right, and click to jump",
    arrived: "You reached the fortress of {name}", second: "One more try for a word still in its cage",
    newToday: "The new words that wait in the fortress today", freed: "The word is free",
    held: "{name} still keeps this word. It waits for you tomorrow, and nothing was lost",
    nextWord: "Next word", openGate: "Open the fortress", opened: "The fortress is open",
    freedCount: pl("You freed {n} of {of} word", "You freed {n} of {of} words"),
    nextFort: "To the next fortress", backIndex: "Back to my cards",
    stillHolds: pl("{name} still keeps one word", "{name} still keeps {n} words"),
    waitTomorrow: "They wait for you tomorrow in this fortress, and nothing was lost",
    alsoNow: "Also running to their own fortress now: {names}", earlierToday: "Earlier today these ran here: {names}",
    worldToday: pl("Today children freed {n} word together", "Today children freed {n} words together"),
    tomorrow: "A new monster waits in the next fortress", pickRoad: "Which road will you take to it?", picked: "You chose: {name}",
    roads: ["The forest road", "The desert road", "The ice road"],
    ownWord: "You looked this word up yourself", listWord: "A word from your list",
    coinsN: "{n} Wordies", map: "🗺️ My map",
    noneToday: "Today's words are already free. The next fortress opens tomorrow",
    fewWords: "The first fortress opens once you have three words",
    signIn: "Sign in to run to the fortress", loading: "Getting the road ready", failed: "The road did not load",
    monsters: ["Gobbler", "Snorer", "Hopper"], sample: "Sample runner",
  },
  map: {
    trees: pl("One word in your collection planted one tree in your world", "{n} words in your collection planted {n} trees in your world"),
    none: "Every word you know will plant a tree in your world", here: "You are here", opened: "Opened", locked: "Locked",
    friend: "{name} is your friend now", waits: "{name} waits for you", later: "Further along the road",
    treesHere: pl("One tree planted here", "{n} trees planted here"),
    signIn: "Sign in to see your map", loading: "Unrolling the map", failed: "The map did not load",
  },
  shop: {
    slots: { shirt: "Shirt", hat: "Hat", back: "On the back", pet: "Companion" },
    free: "Free", mine: "Mine", wearing: "Wearing now", buy: "Buy for {n} Wordies",
    short: pl("One more Wordies needed", "{n} more Wordies needed"),
    how: "You get Wordies for every word you know. What you buy is yours for good",
    signIn: "Sign in to enter the shop", loading: "Opening the shop", failed: "The shop did not load",
    bought: "Bought! It is yours for good", price: "{n} Wordies",
    earn: pl("At {n} word", "At {n} words"),
    earnMore: pl("One more word in your collection and it is yours. This one is not for sale", "{n} more words in your collection and it is yours. This one is not for sale"),
  },
  items: {
    "shirt-teal": "Teal", "shirt-red": "Red", "shirt-blue": "Blue", "shirt-green": "Green", "shirt-purple": "Purple", "shirt-pink": "Pink",
    "shirt-orange": "Orange", "shirt-black": "Black", "shirt-white": "White", "shirt-gold": "Gold", "shirt-silver": "Silver", "shirt-ice": "Diamond",
    "hat-cap": "Cap", "hat-party": "Party hat", "hat-ears": "Bunny ears", "hat-wizard": "Wizard hat", "hat-helmet": "Knight helmet",
    "hat-flower": "Flower crown", "hat-chef": "Chef hat", "hat-pirate": "Pirate hat", "hat-top": "Top hat", "hat-crown": "Crown",
    "hat-astro": "Space helmet", "hat-star": "Star cap", "hat-diamond": "Diamond crown",
    "back-pack": "Backpack", "back-cape": "Cape", "back-shield": "Shield", "back-wings": "Wings", "back-balloon": "Balloon",
    "back-guitar": "Guitar", "back-sword": "Wooden sword", "back-jet": "Jetpack", "back-butterfly": "Butterfly wings",
    "back-phoenix": "Fire wings", "back-starcape": "Cape of stars",
    "pet-none": "No companion", "pet-chick": "Chick", "pet-dog": "Puppy", "pet-cat": "Kitten", "pet-robot": "Robot", "pet-bunny": "Bunny",
    "pet-fox": "Little fox", "pet-dragon": "Little dragon", "pet-unicorn": "Unicorn", "pet-golddragon": "Golden dragon", "pet-owl": "Wise owl",
  },
  invaders: {
    title: "The Impostor Words", sub: "Words in disguise fall from the sky. Catch only the real definitions of the word.",
    start: "Start", loading: "Loading words", notOpen: "This game is still being built and is open to testers only.",
    noWords: "There are no words for this game yet.", yourWord: "Word {i} of {n}",
    goal: pl("Catch its definition and watch out for impostors", "Catch all {n} of its definitions and watch out for impostors"),
    go: "Go", tip: "Catch the definitions of {w}", impostor: "Impostor! That's the word {w}",
    allFound: "You caught every definition!", someFound: pl("You caught {k} of {n} definition", "You caught {k} of {n} definitions"),
    missed: "We'll come back to it", knownNow: "Now you know it", next: "Next word", more: "More words", back: "Back to games",
    hear: "Hear the word", roundDone: "Round complete!",
    newToday: pl("Today you met one new definition", "Today you met {n} new definitions"),
    newTodayNone: "Today you practised definitions you already knew",
    speed: "Speed", speedName: { slow: "Slow", mid: "Medium", fast: "Fast" },
  },
};

const NOTES = `Context: two word games for children aged 6 to 12 inside Gadit, a dictionary app for families.
"index", "run", "map", "shop", "items": "The road to the fortress". A friendly (never scary) monster keeps the child's words in a fortress; the child runs there in 3D and frees each word by answering its card. A word becomes part of the child's collection after three stars on three days; its card then gets a frame (plain, silver, gold, rainbow, diamond). "Wordies" are the coins, earned for words the child knows, spent in the shop on looks for the runner (shirt, hat, something on the back, a pet companion). "items" are the names of those looks (colours are shirt colours). "monsters" are three funny friendly names (a greedy eater, a snorer, a jumper): invent fun names in the target language in that spirit, all of the same grammatical gender, and make every template with {name} agree with them. "roads" are the three landscapes of the run.
"invaders": a word stays at the top of the screen and is spoken; its true definitions fall from the sky on parachutes among impostors (definitions of other words in disguise) and the child catches only the true ones. Give the game a short fun name in the target language with the idea of words in disguise sneaking in.`;

function prompt(lang, src = SOURCE) {
  const name = LANGS[lang];
  const cats = new Intl.PluralRules(lang).resolvedOptions().pluralCategories;
  const want = [...new Set(["one", ...cats, "other"])];
  return `Translate the screen texts of two children's games from English into ${name}.

${NOTES}

Rules:
- Natural, warm, simple ${name} that a 7-year-old understands. Short, like a children's game. Not a word-for-word translation.
- Speak to the child directly as "you", in the informal form children's games use.
- Never assume the child is a boy or a girl. Where a form would show the gender of "you" (a verb, participle or adjective that agrees with "you", as in a Russian, Polish, Czech or Ukrainian past tense, or in Arabic), rephrase (another tense, an impersonal or passive phrase) or use the plural "you", so the text fits every child.
- Keep every placeholder exactly as written: {n}, {of}, {name}, {names}, {p}, {f}, {d}, {i}, {k}, {w}. Do not translate or remove them.
- A value written as {"one": "...", "other": "..."} is a plural. In the answer give it with exactly these keys: ${want.map((c) => `"${c}"`).join(", ")} (the plural categories of ${name}, chosen by Intl.PluralRules), each a full sentence in the right grammatical form. EVERY form must contain all the placeholders of the English "other" form, {n} included (write "{n}", never the number as a word), because one category can cover several numbers.
- "Gadit" and "Wordies" are names: keep them exactly, in Latin letters, in every form.
- Keep emoji as they are. "3D" stays "3D".
- "definition" means a dictionary definition of a word.
- Never use the dash characters "—" or "–".
- Never mention AI or artificial intelligence.
- Same JSON structure and keys as the input; arrays keep their length; only the text values change.

Input:
${JSON.stringify(src)}

Answer with the translated JSON only.`;
}

/** Through node:https, which has no time limit: Node's fetch gives up after 300 s without a byte,
 *  and a long reasoning answer can take longer (a dropped call may still be billed). */
function post(body) {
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
    req.on("error", reject);
    req.end(JSON.stringify(body));
  });
}

async function call(lang) { return callWith(lang, SOURCE); }
async function callWith(lang, src) {
  const r = await post({
    model: "gpt-5.4",
    reasoning_effort: "medium",
    response_format: { type: "json_object" },
    messages: [{ role: "user", content: prompt(lang, src) }],
  });
  if (r.status !== 200) throw new Error(`HTTP ${r.status} ${r.text.slice(0, 200)}`);
  const j = JSON.parse(r.text);
  const u = j.usage ?? {};
  return { data: JSON.parse(j.choices[0].message.content), tin: u.prompt_tokens ?? 0, tout: u.completion_tokens ?? 0 };
}

const holes = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
const DASH = /[—–]/;

/** One translated text: null when it fails a check. */
function checkText(lang, src, got) {
  if (typeof got !== "string") return null;
  const t = got.normalize("NFC").trim();
  if (!t || DASH.test(t)) return null;
  if (holes(src) !== holes(t)) return null;
  for (const name of ["Gadit", "Wordies"]) if (src.includes(name) && !t.includes(name)) return null;
  // letters shared by scripts (the Japanese long vowel mark "ー") count for none
  const letters = (t.replace(/\{\w+\}|Gadit|Wordies|3D/g, "").match(/\p{L}/gu) ?? []).filter((ch) => !/[\p{Script=Common}\p{Script=Inherited}]/u.test(ch));
  if (letters.length) {
    const re = scriptRe(lang);
    const ok = letters.filter((ch) => re.test(ch)).length;
    if (ok / letters.length < 0.85) return null;
  }
  return t;
}

/** The translation made safe against the source; `bad` lists what was left out (it reads English). */
function clean(lang, src, got, at, bad) {
  if (typeof src === "string") {
    const t = checkText(lang, src, got);
    if (t === null) bad.push(at);
    return t ?? undefined;
  }
  if (Array.isArray(src)) {
    const arr = Array.isArray(got) && got.length === src.length ? src.map((s, i) => checkText(lang, s, got[i])) : null;
    if (!arr || arr.some((x) => x === null)) { bad.push(at); return undefined; }
    return arr;
  }
  if (src && typeof src === "object" && "one" in src && "other" in src && Object.keys(src).length === 2) {
    if (!got || typeof got !== "object") { bad.push(at); return undefined; }
    const out = {};
    for (const [cat, v] of Object.entries(got)) {
      if (!/^(zero|one|two|few|many|other)$/.test(cat)) continue;
      // every form carries the placeholders of the English "other" form
      const t = checkText(lang, src.other, v);
      if (t !== null) out[cat] = t;
    }
    if (!out.other) { bad.push(at); return undefined; }
    return out;
  }
  const out = {};
  for (const k of Object.keys(src)) {
    const v = clean(lang, src[k], got?.[k], `${at}.${k}`, bad);
    if (v !== undefined) out[k] = v;
  }
  return out;
}

async function build(lang, force) {
  const jFile = path.join(ROOT, "src", "lib", "journey", "copy", `${lang}.json`);
  const iFile = path.join(ROOT, "src", "app", "invaders", "copy", `${lang}.json`);
  if (fs.existsSync(jFile) && fs.existsSync(iFile) && !force) { console.log(`${lang}: exists, skip`); return 0; }
  let r;
  for (let a = 0; a < 2; a++) { try { r = await call(lang); break; } catch (e) { lost += EST; console.error(`${lang} try ${a + 1}: ${e.message} (counted as ~$${EST})`); await new Promise((s) => setTimeout(s, 4000)); } }
  if (!r) throw new Error(`${lang} failed`);
  const bad = [];
  const out = clean(lang, SOURCE, r.data, lang, bad);
  const cost = (r.tin * 2.5 + r.tout * 15) / 1e6;
  const kept = JSON.stringify(out).length;
  if (bad.length > 25) { lost += cost; throw new Error(`${lang}: ${bad.length} texts failed the checks: ${bad.slice(0, 12).join(" ")}`); }
  fs.mkdirSync(path.dirname(jFile), { recursive: true });
  fs.mkdirSync(path.dirname(iFile), { recursive: true });
  const { invaders, ...journey } = out;
  fs.writeFileSync(jFile, JSON.stringify(journey, null, 1) + "\n");
  fs.writeFileSync(iFile, JSON.stringify({ invaders }, null, 1) + "\n");
  console.log(`${lang}: wrote (${kept} chars)${bad.length ? `, English kept for ${bad.join(" ")}` : ""}, tokens ${r.tin}/${r.tout}, ~$${cost.toFixed(3)}`);
  return cost;
}

/** The paths of SOURCE that a language's files lack (texts that failed the checks and read English). */
function missing(src, got, at = []) {
  const isPlural = (v) => v && typeof v === "object" && !Array.isArray(v) && "one" in v && "other" in v && Object.keys(v).length === 2;
  if (typeof src === "string" || Array.isArray(src) || isPlural(src)) {
    const ok = typeof src === "string" ? typeof got === "string" : Array.isArray(src) ? Array.isArray(got) : got && typeof got.other === "string";
    return ok ? [] : [at];
  }
  return Object.keys(src).flatMap((k) => missing(src[k], got?.[k], [...at, k]));
}
const subset = (src, paths) => {
  const out = {};
  for (const p of paths) {
    let o = out, s = src;
    p.forEach((k, i) => { s = s[k]; if (i === p.length - 1) o[k] = s; else o = o[k] ??= {}; });
  }
  return out;
};
const deepMerge = (a, b) => {
  for (const [k, v] of Object.entries(b)) a[k] = v && typeof v === "object" && !Array.isArray(v) && a[k] && typeof a[k] === "object" ? deepMerge(a[k], v) : v;
  return a;
};

/** --fix: translate again only the texts a language's files lack, and merge them in. */
async function fix(lang) {
  const jFile = path.join(ROOT, "src", "lib", "journey", "copy", `${lang}.json`);
  const iFile = path.join(ROOT, "src", "app", "invaders", "copy", `${lang}.json`);
  if (!fs.existsSync(jFile) || !fs.existsSync(iFile)) { console.log(`${lang}: no files, skip`); return 0; }
  const have = { ...JSON.parse(fs.readFileSync(jFile, "utf8")), ...JSON.parse(fs.readFileSync(iFile, "utf8")) };
  const paths = missing(SOURCE, have);
  if (!paths.length) { console.log(`${lang}: complete`); return 0; }
  const part = subset(SOURCE, paths);
  const r = await callWith(lang, part);
  const bad = [];
  const out = clean(lang, part, r.data, lang, bad);
  const all = deepMerge(have, out);
  const { invaders, ...journey } = all;
  fs.writeFileSync(jFile, JSON.stringify(journey, null, 1) + "\n");
  fs.writeFileSync(iFile, JSON.stringify({ invaders }, null, 1) + "\n");
  const cost = (r.tin * 2.5 + r.tout * 15) / 1e6;
  console.log(`${lang}: fixed ${paths.length - bad.length} of ${paths.map((p) => p.join(".")).join(" ")}${bad.length ? `, still English: ${bad.join(" ")}` : ""}, ~$${cost.toFixed(3)}`);
  return cost;
}

const arg = process.argv[2];
const force = process.argv.includes("--force");
const FIX = process.argv.includes("--fix");
const list = arg === "all" ? Object.keys(LANGS) : (arg ?? "").split(",").filter(Boolean);
if (!list.length || list.some((l) => !LANGS[l])) { console.error(`languages: ${Object.keys(LANGS).join(" ")} | all`); process.exit(1); }
// --budget=<dollars>: no new language starts once this much MAY have been spent in this run:
// what was measured, a guess for every failed call, and a guess for the calls still running.
const BUDGET = Number(process.argv.find((a) => a.startsWith("--budget="))?.slice(9) ?? Infinity);
let total = 0, inflight = 0;
const POOL = 4;
const queue = [...list];
await Promise.all(Array.from({ length: Math.min(POOL, queue.length) }, async () => {
  while (queue.length) {
    if (total + lost + inflight * EST >= BUDGET) { console.error(`budget reached (~$${(total + lost).toFixed(2)}, ${inflight} running), not started: ${queue.join(" ")}`); queue.length = 0; break; }
    const l = queue.shift();
    inflight++;
    // awaited first, then added: `total += await x` reads total before the wait and loses the other workers' sums
    try { const c = await (FIX ? fix(l) : build(l, force)); total += c; } catch (e) { console.error(`${l}: FAILED ${e.message}`); } finally { inflight--; }
  }
}));
console.log(`TOTAL ~$${total.toFixed(2)} measured, ~$${lost.toFixed(2)} counted for failed calls`);
