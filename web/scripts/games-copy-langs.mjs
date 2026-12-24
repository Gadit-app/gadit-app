#!/usr/bin/env node
/**
 * Game copy in every UI language (Gadi 2026-12-24: "every game in every
 * language, words and interface"). Fills the texts that existed only in
 * he/en (or he/en/ar/ru) with one gpt-5.4 call per language:
 *
 *   jump     Word Jump (components/play/GameJump.tsx)       -> components/play/jump-langs.json
 *   idea     "Invent a game" banner (GameIdea.tsx)          -> components/play/game-idea-langs.json
 *   band     the grade-band texts (lib/grade-bands.ts)       -> lib/grade-bands-copy-langs.json
 *   by       the inventor's credit (lib/game-inventors.ts)   -> lib/game-inventors-langs.json
 *   duel     the topic duel card + the bot's name            -> --cache file (applied to duel-i18n.ts)
 *   topicSrc "Words by topic" labels (app/play/PlayClient.tsx) -> --cache file (applied by hand)
 *
 * Usage (from web/):
 *   node scripts/games-copy-langs.mjs fr --cache=<file>        one language (measure first)
 *   node scripts/games-copy-langs.mjs all --cache=<file>       every language not done yet
 *   node scripts/games-copy-langs.mjs all --force ...          redo
 * Prints tokens and the cost per language (gpt-5.4: $2.5 in / $15 out per
 * million). OPENAI_API_KEY comes from web/.env.local and is never printed.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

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

// The English source of every text, with a note on where it shows.
const SRC = {
  jump: {
    title: ["Word Jump", "name of a run-and-jump game: the player jumps and hits the block with the right word"],
    desc: ["Run, jump and hit the block with the right word", "one line under the game's name on its card"],
    ask: ["Which word fits?", "question above the definition while running"],
    startHow: ["To jump, tap the screen or press Space.\nA longer press jumps higher.\nHit the block with the right word from below.", "start screen; keep exactly 3 lines separated by \\n"],
    startBtn: ["Start", "button"],
    right: ["Right! {w}", "{w} is the word"],
    wrong: ["The right word: {w}", "{w} is the word"],
    hearts: ["Hearts", "label of the lives counter"],
    stars: ["Stars", "label of the stars counter"],
  },
  idea: {
    banner: ["Got an idea for a game?", "banner title on the games page"],
    bannerSub: ["Tell us how you would like to learn, and we will build your game", "banner line"],
    title: ["Invent a learning game", "panel title"],
    lead: ["Explain how you play, what is on the screen and what you learn", "panel line"],
    lead2: ["Say it or write it", "panel line"],
    record: ["Record", "button: start a voice recording"],
    stop: ["Done", "button: stop the recording"],
    recorded: ["The recording is ready", "status"],
    redo: ["Record again", "button"],
    or: ["or write it", "small label above a text box"],
    placeholder: ["My game is", "placeholder in the text box, the start of a sentence the child goes on writing"],
    send: ["Send the idea", "button"],
    sending: ["Sending", "status while sending (no dots)"],
    thanks: ["Your idea was sent", "title after sending"],
    thanksSub: ["When we build the game, your name will be on it", "line after sending"],
    close: ["Close", "button"],
    notHeard: ["We could not hear it. Try recording again, close to the device", "error"],
    limit: ["You sent five ideas today. More tomorrow", "limit message"],
    failed: ["Something went wrong. Try again", "error"],
    noMic: ["The microphone is not available. You can write the idea", "error"],
    privacy: ["The recording is not kept. Only the words of the idea are saved", "privacy line"],
    seconds: ["{n} seconds", "recording timer, {n} is a number from 0 to 90"],
  },
  band: {
    mine: ["My games", "the child's own shelf of games"],
    fits: ["Fits: {b}", "{b} is a grade group name such as the ones given below"],
    warm: ["Warm-up", "shelf of easier games"],
    challenge: ["Challenge", "shelf of harder games"],
    more: ["More games", "shelf of the other games"],
    showFor: ["Games by grade", "parent setting title"],
    all: ["All", "choice: all grades"],
    gradeLabel: ["Grade", "label: the school grade (class year)"],
    notYet: ["Not in 1st grade yet", "choice for a pre-school child"],
    grade: ["Grade {n}", "{n} is a number 1 to 12; use the language's natural word order for a school grade"],
    noGrade: ["Not chosen", "when no grade was chosen"],
    levelLabel: ["Games level", "parent setting label"],
    levelByGrade: ["By the grade", "choice: the level follows the grade"],
    levelHint: ["You can choose a level that differs from the grade. The child sees only \"My games\", never a grade name", "parent hint; quote your own translation of \"My games\" with this language's quotation marks"],
  },
  by: ["Idea: {n}", "small credit on a game's card, {n} is the first name of the child who invented the game"],
  duel: {
    srcTopic: ["Words we picked", "card title in the word duel's \"which words\" step, next to \"Words from the notebook\""],
    srcTopicDesc: ["Useful words, each with its definition.", "line under it; \"definition\" as in a dictionary definition"],
    botName: ["Word Bot", "the name of the computer opponent: take the exact name the strings below already use, in its plain (nominative) form"],
  },
  topicSrc: [
    ["Words by topic", "a choice of word source in the games: words from school subjects, by topic"],
    ["Subject", "label: school subject"],
    ["Topic", "label: a topic inside the subject"],
    ["Pick a subject", "empty choice of the subject menu"],
    ["Pick a topic", "empty choice of the topic menu"],
    ["Younger", "group of subjects for the younger grades"],
    ["Older", "group of subjects for the older grades"],
  ],
};

// Groups each language already has in the code.
const HAS = {
  idea: new Set(["ar", "ru"]),
  band: new Set(["ar", "ru"]),
  by: new Set(["ar", "ru"]),
  topicSrc: new Set(["de", "ar"]),
};
const groupsFor = (lang) => ["jump", "idea", "band", "by", "duel", "topicSrc"].filter((g) => !HAS[g]?.has(lang));

const duelMod = await import(pathToFileURL(path.join(ROOT, "src/components/play/duel/duel-i18n.ts")).href);
const bandNames = JSON.parse(fs.readFileSync(path.join(ROOT, "src/lib/grade-bands-langs.json"), "utf8"));

function prompt(lang, groups) {
  const name = LANGS[lang];
  const d = duelMod.duelCopy(lang);
  const want = {};
  const notes = [];
  for (const g of groups) {
    const s = SRC[g];
    if (Array.isArray(s) && typeof s[0] === "string") { want[g] = s[0]; notes.push(`${g}: ${s[1]}`); }
    else if (Array.isArray(s)) { want[g] = s.map((x) => x[0]); s.forEach((x, i) => notes.push(`${g}[${i}]: ${x[1]}`)); }
    else { want[g] = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v[0]])); for (const [k, v] of Object.entries(s)) notes.push(`${g}.${k}: ${v[1]}`); }
  }
  const bands = Array.isArray(bandNames[lang]) ? bandNames[lang].join(" | ") : "";
  return `You localize the interface of Gadit, a dictionary and word-games app for families and schools (many players are children aged 6 to 12). Translate the English texts below into ${name}.

Rules:
- Natural, short, warm ${name} that a child understands. Not word for word: say it the way a ${name} app for children would.
- Address the reader the same way as the existing ${name} strings below (the same "you" form).
- Keep every placeholder exactly as it is: {w}, {n}, {b}. Keep the "\\n" line breaks where they are.
- Never use the dash characters "—" or "–". Use a comma, a colon or a new sentence.
- The brand name "Gadit" is always written in Latin letters. Never mention artificial intelligence.
- Everything in ${name} only, no English left (except the brand name).
- Use the same words as the existing strings for the same things (game, word, definition, grade, robot).

Existing ${name} strings of the app, for style and terms:
- "${d.optLocalDesc}"
- "${d.srcOwn}": "${d.srcOwnDesc}"
- "${d.optBot}" / "${d.playBot}" (the computer opponent)
- "${d.notEnough}"
${bands ? `- the grade groups: ${bands}\n` : ""}
Where each text shows:
${notes.map((n) => `- ${n}`).join("\n")}

English source (JSON):
${JSON.stringify(want, null, 1)}

Answer with JSON only, the same shape and keys, every value translated.`;
}

async function call(lang, groups) {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: "gpt-5.4",
      reasoning_effort: "medium",
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt(lang, groups) }],
    }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  const u = j.usage ?? {};
  return { out: JSON.parse(j.choices[0].message.content), tin: u.prompt_tokens ?? 0, tout: u.completion_tokens ?? 0 };
}

const DASH = /[—–]/;
const PH = (s) => (s.match(/\{[a-z]\}/g) ?? []).sort().join(",");
const fixDash = (s) => s.replace(/\s*[—–]\s*/g, ", ");

/** Check one language's answer; returns the cleaned groups or throws. */
function check(lang, groups, out) {
  const res = {};
  const problems = [];
  const one = (where, en, v) => {
    if (typeof v !== "string" || !v.trim()) { problems.push(`${where}: empty`); return ""; }
    let s = v.trim();
    if (DASH.test(s)) s = fixDash(s);
    if (PH(s) !== PH(en)) problems.push(`${where}: placeholders ${PH(s)} vs ${PH(en)}`);
    if ((s.match(/\n/g) ?? []).length !== (en.match(/\n/g) ?? []).length) problems.push(`${where}: line breaks`);
    if (/\b(AI|A\.I\.)\b/.test(s)) problems.push(`${where}: mentions AI`);
    if (/gadit/i.test(s) && !/Gadit/.test(s)) problems.push(`${where}: brand`);
    return s;
  };
  for (const g of groups) {
    const s = SRC[g], v = out?.[g];
    if (Array.isArray(s) && typeof s[0] === "string") res[g] = one(g, s[0], v);
    else if (Array.isArray(s)) {
      if (!Array.isArray(v) || v.length !== s.length) { problems.push(`${g}: length`); continue; }
      res[g] = s.map((x, i) => one(`${g}[${i}]`, x[0], v[i]));
    } else {
      res[g] = {};
      for (const [k, x] of Object.entries(s)) res[g][k] = one(`${g}.${k}`, x[0], v?.[k]);
    }
  }
  // Untranslated: too many values equal to the English.
  const flat = [], flatEn = [];
  for (const g of groups) {
    const s = SRC[g];
    if (Array.isArray(s) && typeof s[0] === "string") { flat.push(res[g]); flatEn.push(s[0]); }
    else if (Array.isArray(s)) { flat.push(...(res[g] ?? [])); flatEn.push(...s.map((x) => x[0])); }
    else { flat.push(...Object.values(res[g] ?? {})); flatEn.push(...Object.values(s).map((x) => x[0])); }
  }
  const same = flat.filter((x, i) => x === flatEn[i]).length;
  if (same > 3) problems.push(`${same} values left in English`);
  if (res.band && !res.band.levelHint.includes(res.band.mine)) console.warn(`${lang}: note, levelHint does not quote "mine" exactly`);
  if (problems.length) throw new Error(problems.join("; "));
  return res;
}

// ─── Output files ──────────────────────────────────────────────
const FILES = {
  jump: path.join(ROOT, "src/components/play/jump-langs.json"),
  idea: path.join(ROOT, "src/components/play/game-idea-langs.json"),
  band: path.join(ROOT, "src/lib/grade-bands-copy-langs.json"),
  by: path.join(ROOT, "src/lib/game-inventors-langs.json"),
};
const readJson = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {});
const cacheArg = process.argv.find((a) => a.startsWith("--cache="))?.slice(8);
if (!cacheArg) { console.error("--cache=<file> is required (the duel and topic texts go there)"); process.exit(1); }
const data = Object.fromEntries(Object.entries(FILES).map(([g, f]) => [g, readJson(f)]));
const cache = readJson(cacheArg);

const sortKeys = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
function save() {
  for (const [g, f] of Object.entries(FILES)) fs.writeFileSync(f, JSON.stringify(sortKeys(data[g]), null, 1) + "\n");
  fs.writeFileSync(cacheArg, JSON.stringify(sortKeys(cache), null, 1) + "\n");
}

async function build(lang, force) {
  if (!force && cache[lang]?.done) { console.log(`${lang}: done, skip`); return 0; }
  const groups = groupsFor(lang);
  let tin = 0, tout = 0, res = null, last = "";
  for (let a = 0; a < 3 && !res; a++) {
    try {
      const r = await call(lang, groups);
      tin += r.tin; tout += r.tout;
      res = check(lang, groups, r.out);
    } catch (e) { last = e.message; console.error(`${lang} try ${a + 1}: ${e.message}`); }
  }
  const cost = (tin * 2.5 + tout * 15) / 1e6;
  if (!res) { console.error(`${lang}: FAILED (${last}), tokens ${tin}/${tout}, ~$${cost.toFixed(3)}`); return cost; }
  for (const g of ["jump", "idea", "band", "by"]) if (res[g] !== undefined) data[g][lang] = res[g];
  cache[lang] = { done: true, duel: res.duel, ...(res.topicSrc ? { topicSrc: res.topicSrc } : {}) };
  save();
  console.log(`${lang}: ok, tokens ${tin}/${tout}, ~$${cost.toFixed(3)}`);
  return cost;
}

const arg = process.argv[2];
const force = process.argv.includes("--force");
const list = arg === "all" ? Object.keys(LANGS) : (arg ?? "").split(",").filter(Boolean);
if (!list.length || list.some((l) => !LANGS[l])) { console.error(`languages: ${Object.keys(LANGS).join(" ")} | all`); process.exit(1); }
let total = 0;
const queue = [...list];
await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
  while (queue.length) {
    const l = queue.shift();
    try { const c = await build(l, force); total += c; } catch (e) { console.error(`${l}: FAILED ${e.message}`); }
  }
}));
console.log(`TOTAL ~$${total.toFixed(2)}`);
