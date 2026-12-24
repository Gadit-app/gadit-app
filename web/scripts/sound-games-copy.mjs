#!/usr/bin/env node
/**
 * Screen texts of seven games in every UI language beyond he/en (Gadi
 * 2026-12-24: every game in every language, words AND interface in the
 * child's own language). One gpt-5.4 call per language translates:
 *
 *   sounds      Sound games (GameSounds.tsx)              -> components/play/sounds-langs.json
 *   oddone      Odd one out + its group names (GameOddOne) -> components/play/oddone-langs.json
 *   guide       Guide words (GameGuideWords.tsx)           -> components/play/guide-langs.json
 *   sentence    Hear and build + Build a sentence's card   -> components/play/sentence-games-langs.json
 *   mysentence  My own sentence (GameMySentence.tsx)       -> components/play/mysentence-langs.json
 *   riddles     Who am I? (GameRiddles.tsx)                -> components/play/riddles-langs.json
 *
 * Placeholders are "{name}"; a plural is an object keyed by the language's
 * Intl.PluralRules categories. Every value is checked (the same placeholders,
 * the language's script, no em or en dash, "Gadit" in Latin letters, no
 * mention of AI, not left in English); a language that fails is asked once
 * more, then reported.
 *
 * Usage (from web/):
 *   node scripts/sound-games-copy.mjs ru            one language (measure first)
 *   node scripts/sound-games-copy.mjs all           every language not done yet, 4 at a time
 *   node scripts/sound-games-copy.mjs all --force   redo
 * Prints tokens and the cost per language (gpt-5.4: $2.5 in / $15 out per
 * million). OPENAI_API_KEY comes from web/.env.local and is never printed.
 */
import fs from "node:fs";
import https from "node:https";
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
const SCRIPT = {
  ar: "Arabic", fa: "Arabic", ru: "Cyrillic", uk: "Cyrillic", el: "Greek", hi: "Devanagari", bn: "Bengali", am: "Ethiopic",
  th: "Thai", ko: "Hangul", ja: "Japanese", "zh-CN": "Han", "zh-TW": "Han",
};
const scriptRe = (lang) => {
  const s = SCRIPT[lang] ?? "Latin";
  if (s === "Japanese") return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
  return new RegExp(`\\p{Script=${s}}`, "u");
};

const PLURAL = "__plural__";
const pl = (one, other) => ({ [PLURAL]: true, one, other });

// The English source, with a note on where each text shows.
const SRC = {
  sounds: {
    title: ["Sound games", "name of a game card: listening games for children who cannot read yet"],
    desc: ["Hear words and look for sounds: at the start, at the end, in a rhyme and in claps", "one line under the card's name"],
    pick: ["What shall we play?", "question above the four parts of the game"],
    modeFirst: ["First sound", "a part of the game: which picture starts with the same sound"],
    modeLast: ["Last sound", "a part of the game: which picture ends with the same sound"],
    modeRhyme: ["Rhymes", "a part of the game: which picture rhymes"],
    modeCount: ["How many syllables?", "a part of the game: clap the syllables of a word"],
    askFirst: ["What starts with the same sound as {w}?", "said aloud and shown; {w} is the word of the picture"],
    askLast: ["What ends with the same sound as {w}?", "said aloud and shown; {w} is a word"],
    askRhyme: ["What rhymes with {w}?", "said aloud and shown; {w} is a word"],
    askCount: ["How many syllables are in {w}? Clap and count", "said aloud and shown; {w} is a word"],
    rightFirst: ["{a} and {b} start with the same sound", "after the answer; {a} and {b} are words"],
    rightLast: ["{a} and {b} end with the same sound", "after the answer"],
    rightRhyme: ["{a} and {b} rhyme", "after the answer"],
    sylls: [pl("one syllable", "{n} syllables"), "the answer: how many syllables a word has"],
    hear: ["Hear again", "button label (for screen readers): hear the question again"],
  },
  oddone: {
    title: ["Odd one out", "name of a game card"],
    desc: ["Four pictures, and one does not belong. Find it, then name the group", "one line under the card's name"],
    ask: ["Which one does not belong?", "question, said aloud"],
    askGroup: ["What do we call the other three?", "second question, said aloud: the name of the group of the other three pictures"],
    right: ["The rest: {group}. {odd} is not in the group", "after the answer; {group} is a group name below, {odd} is a word"],
    groups: {
      animals: ["Animals", "name of a group of pictures"], food: ["Food", "group name"], clothes: ["Clothes", "group name"],
      transport: ["Vehicles", "group name: car, bus, train"], body: ["Parts of the body", "group name"], family: ["Family members", "group name"],
      colors: ["Colours", "group name"], jobs: ["Jobs", "group name: doctor, farmer"], home: ["Things at home", "group name: table, bed, cup"],
      weather: ["Weather and seasons", "group name"], nature: ["Nature", "group name: sun, tree, sea"],
    },
  },
  guide: {
    title: ["Guide words", "name of a game card: the two words at the top of a dictionary page"],
    desc: ["Which word comes first in the dictionary, and on which page to look for it", "one line under the card's name"],
    askFirst: ["Which word comes first in the dictionary?", "question above two words"],
    sayFirst: ["Which word comes first in the dictionary, {a} or {b}?", "said aloud; {a} and {b} are words"],
    lead1: ["The first letter decides", "explanation start"],
    lead2: ["The second letter decides", "explanation start"],
    lead3: ["The third letter decides", "explanation start"],
    why: ["{lead}: {x} comes before {y}, so {a} comes before {b}", "explanation; {lead} is one of the three texts above, {x} and {y} are letters, {a} and {b} words"],
    askWhere: ["Where is the word {x}?", "question: a dictionary page is shown with its first and last word"],
    pageName: ["A dictionary page", "label of the page drawing"],
    firstOnPage: ["First on the page", "label under the first guide word"],
    lastOnPage: ["Last on the page", "label under the last guide word"],
    before: ["On the page before", "answer button"],
    here: ["On this page", "answer button"],
    after: ["On the page after", "answer button"],
    whyHere: ["{x} comes after {a} and before {b}, so it is on this page", "explanation; all are words"],
    whyBefore: ["{x} comes before {a}, so it is on the page before", "explanation"],
    whyAfter: ["{x} comes after {b}, so it is on the page after", "explanation"],
    askSort: ["Put the words in dictionary order", "question above four words"],
    sortHint: ["Tap the words from the first to the last", "line under it"],
    sortDone: ["This is the dictionary order: {list}", "after the answer; {list} is the four words"],
  },
  sentence: {
    title: ["Hear and build the sentence", "name of a game card: a sentence is heard, not seen, then built from its words"],
    desc: ["Hear a whole sentence once, without seeing it, and build it exactly from its words", "one line under the card's name"],
    prompt: ["Hear the sentence, then build it exactly", "instruction"],
    listen: ["Listen to the sentence", "button"],
    again: ["Once more", "button: hear it once more"],
    build: ["Build the sentence", "button: go on to build it"],
    peek: ["Read the sentence: it disappears in a moment", "shown when there is no voice: the sentence shows for three seconds"],
    scrambleDesc: ["The words got mixed up: put the sentence back in order", "one line under the card of another game, Build a sentence"],
  },
  mysentence: {
    title: ["My own sentence", "name of a game card"],
    desc: ["Write a sentence of your own with a word from your notebook, and get feedback", "one line under the card's name"],
    ask: ["Write a sentence of your own with the word:", "instruction above the word"],
    placeholder: ["My sentence...", "placeholder of the writing box"],
    check: ["Check", "button"],
    checking: ["Checking", "shown while waiting"],
    needWord: ["The sentence needs the word {w}", "note; {w} is the word"],
    good: ["Excellent!", "the sentence shows the definition"],
    other: ["The word is right, but in another definition", "the word is used in another of its definitions (say definition, never meaning)"],
    unclear: ["Almost there", "the sentence does not show the definition yet"],
    again: ["Try again", "button"],
    limit: ["That is all the checks for today. More tomorrow", "daily limit reached"],
    failed: ["We could not check right now. Try again soon.", "error"],
  },
  riddles: {
    title: ["Who am I?", "name of a game card: the words describe themselves in riddles"],
    desc: ["Your words talk about themselves, and you guess who is speaking", "one line under the card's name"],
    ask: ["Who am I?", "question above the clues"],
    more: ["Another clue", "button"],
    loading: ["Writing riddles", "shown while the riddles are prepared"],
    none: ["We could not write riddles this time. Try again soon.", "error"],
  },
};
const GROUPS = Object.keys(SRC);

const NOTES = {
  ja: "In the sound games a 'syllable' is a mora (拍, said おと to children: ね・こ is 2), the first and last sound is the first and last mora (as in しりとり).",
  ko: "In the sound games the first and last sound is the first and last syllable of the word (사과 starts like 사자), and the syllables are the hangul blocks. In Guide words a 'letter' is a 글자.",
  "zh-CN": "In the sound games the first sound is the initial (声母) of the first syllable, a rhyme shares the final (韵母), and each character is one syllable.",
  "zh-TW": "In the sound games the first sound is the initial (聲母) of the first syllable, a rhyme shares the final (韻母), and each character is one syllable. Use Taiwan's usual terms.",
  hi: "In Guide words a 'letter' is an अक्षर as children see it.",
  bn: "In Guide words a 'letter' is a বর্ণ/অক্ষর as children see it.",
  am: "In Guide words a 'letter' is a ፊደል.",
};

const duelMod = await import(pathToFileURL(path.join(ROOT, "src/components/play/duel/duel-i18n.ts")).href);

function want(lang) {
  const cats = new Intl.PluralRules(lang).resolvedOptions().pluralCategories;
  const out = {}, notes = [];
  for (const g of GROUPS) {
    out[g] = {};
    for (const [k, v] of Object.entries(SRC[g])) {
      if (k === "groups") {
        out[g].groups = Object.fromEntries(Object.entries(v).map(([gk, gv]) => [gk, gv[0]]));
        for (const [gk, gv] of Object.entries(v)) notes.push(`${g}.groups.${gk}: ${gv[1]}`);
        continue;
      }
      const [src, note] = v;
      if (src && src[PLURAL]) {
        out[g][k] = Object.fromEntries(cats.map((c) => [c, c === "one" ? src.one : src.other]));
        notes.push(`${g}.${k}: ${note}; a plural: give every form (${cats.join(", ")}), each with {n} except where the language writes the word for one`);
      } else { out[g][k] = src; notes.push(`${g}.${k}: ${note}`); }
    }
  }
  return { out, notes, cats };
}

function prompt(lang) {
  const name = LANGS[lang];
  const d = duelMod.duelCopy(lang);
  const { out, notes } = want(lang);
  return `You localize the interface of Gadit, a dictionary and word-games app for families and schools (many players are children aged 5 to 12). Translate the English texts below into ${name}.

Rules:
- Natural, short, warm ${name} that a child understands. Not word for word: say it the way a ${name} app for children would.
- Address the reader the same way as the existing ${name} strings below (the same "you" form).
- Keep every placeholder exactly as it is ({w}, {a}, {b}, {x}, {y}, {n}, {lead}, {list}, {group}, {odd}); a placeholder may move inside the sentence.
- A word put in a placeholder ({w}, {a}, {b}, {x}, {odd}) always stays in its dictionary form, with no case ending, article or prefix added. Build each sentence so that this is grammatical (for example "the word {w}", "{a} and {b}", or the word after a colon).
- Never use the dash characters "—" or "–". Use a comma, a colon or a new sentence.
- A word's sense is a "definition" (never "meaning").
- The brand name "Gadit" is always written in Latin letters. Never mention artificial intelligence.
- Everything in ${name} only, no English left.
${NOTES[lang] ? `- ${NOTES[lang]}\n` : ""}
Existing ${name} strings of the app, for style and terms:
- "${d.optLocalDesc}"
- "${d.srcOwn}": "${d.srcOwnDesc}"
- "${d.notEnough}"

Where each text shows:
${notes.map((n) => `- ${n}`).join("\n")}

English source (JSON):
${JSON.stringify(out, null, 1)}

Answer with JSON only, the same shape and keys, every value translated.`;
}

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
let spent = 0;
const LEDGER = process.argv.find((a) => a.startsWith("--ledger="))?.slice(9) ?? null;
async function call(lang) {
  let r;
  try { r = await post({ model: "gpt-5.4", reasoning_effort: "medium", response_format: { type: "json_object" }, messages: [{ role: "user", content: prompt(lang) }] }); }
  catch (e) { spent += 0.08; throw e; }
  if (r.status !== 200) { if (r.status >= 500) spent += 0.08; throw new Error(`HTTP ${r.status} ${r.text.slice(0, 200)}`); }
  const j = JSON.parse(r.text);
  const u = j.usage ?? {};
  const cost = ((u.prompt_tokens ?? 0) * 2.5 + (u.completion_tokens ?? 0) * 15) / 1e6;
  spent += cost;
  // Every paid call on one line of the ledger (--ledger=<file>), so the spend survives a lost console.
  if (LEDGER) fs.appendFileSync(LEDGER, JSON.stringify({ at: new Date().toISOString(), script: path.basename(process.argv[1]), tin: u.prompt_tokens ?? 0, tout: u.completion_tokens ?? 0, cost }) + "\n");
  return { out: JSON.parse(j.choices[0].message.content), tin: u.prompt_tokens ?? 0, tout: u.completion_tokens ?? 0, cost };
}

const DASH = /[—–]/;
// The same placeholders (one may come twice: "the word {x} ... so {x} is here").
const PH = (s) => [...new Set(s.match(/\{[a-z]+\}/g) ?? [])].sort().join(",");
const fixDash = (s) => s.replace(/\s*[—–]\s*/g, ", ");

function check(lang, got) {
  const { out: en, cats } = want(lang);
  const re = scriptRe(lang);
  const res = {}, problems = [];
  let same = 0, total = 0;
  const one = (where, src, v, needPh = true) => {
    if (typeof v !== "string" || !v.trim()) { problems.push(`${where}: empty`); return ""; }
    let s = v.trim();
    if (DASH.test(s)) s = fixDash(s);
    if (needPh && PH(s) !== PH(src)) problems.push(`${where}: placeholders ${PH(s)} vs ${PH(src)}`);
    if (/\b(AI|A\.I\.)\b/.test(s)) problems.push(`${where}: mentions AI`);
    if (/gadit/i.test(s) && !/Gadit/.test(s)) problems.push(`${where}: brand`);
    if (!re.test(s.replace(/\{[a-z]+\}/g, ""))) problems.push(`${where}: script`);
    total++; if (s === src) same++;
    return s;
  };
  for (const g of GROUPS) {
    res[g] = {};
    for (const [k, src] of Object.entries(en[g])) {
      const v = got?.[g]?.[k];
      if (k === "groups") { res[g].groups = Object.fromEntries(Object.entries(src).map(([gk, gs]) => [gk, one(`${g}.groups.${gk}`, gs, v?.[gk])])); continue; }
      if (typeof src === "object") {
        res[g][k] = {};
        for (const c of cats) {
          // The form for one may write the number as a word.
          const val = one(`${g}.${k}.${c}`, src[c], v?.[c], c !== "one");
          if (c === "one" && val && PH(val) !== "" && PH(val) !== "{n}") problems.push(`${g}.${k}.one: placeholders`);
          res[g][k][c] = val;
        }
        continue;
      }
      res[g][k] = one(`${g}.${k}`, src, v);
    }
  }
  if (same > 4) problems.push(`${same}/${total} values left in English`);
  if (problems.length) throw new Error(problems.join("; "));
  return res;
}

const FILES = {
  sounds: path.join(ROOT, "src/components/play/sounds-langs.json"),
  oddone: path.join(ROOT, "src/components/play/oddone-langs.json"),
  guide: path.join(ROOT, "src/components/play/guide-langs.json"),
  sentence: path.join(ROOT, "src/components/play/sentence-games-langs.json"),
  mysentence: path.join(ROOT, "src/components/play/mysentence-langs.json"),
  riddles: path.join(ROOT, "src/components/play/riddles-langs.json"),
};
const readJson = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {});
const data = Object.fromEntries(Object.entries(FILES).map(([g, f]) => [g, readJson(f)]));
const sortKeys = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
const save = () => { for (const [g, f] of Object.entries(FILES)) fs.writeFileSync(f, JSON.stringify(sortKeys(data[g]), null, 1) + "\n"); };

async function build(lang, force) {
  if (!force && GROUPS.every((g) => data[g][lang])) { console.log(`${lang}: done, skip`); return; }
  let tin = 0, tout = 0, cost = 0, res = null, last = "";
  for (let a = 0; a < 2 && !res; a++) {
    try {
      const r = await call(lang);
      tin += r.tin; tout += r.tout; cost += r.cost;
      res = check(lang, r.out);
    } catch (e) { last = e.message; console.error(`${lang} try ${a + 1}: ${e.message.slice(0, 400)}`); }
  }
  if (!res) { console.error(`${lang}: FAILED (${last.slice(0, 200)}), tokens ${tin}/${tout}, ~$${cost.toFixed(3)}`); return; }
  for (const g of GROUPS) data[g][lang] = res[g];
  save();
  console.log(`${lang}: ok, tokens ${tin}/${tout}, ~$${cost.toFixed(3)}`);
}

const arg = process.argv[2];
const force = process.argv.includes("--force");
const cap = Number(process.argv.find((a) => a.startsWith("--cap="))?.slice(6) ?? 6);
const list = arg === "all" ? Object.keys(LANGS) : (arg ?? "").split(",").filter(Boolean);
if (!list.length || list.some((l) => !LANGS[l])) { console.error(`languages: ${Object.keys(LANGS).join(" ")} | all`); process.exit(1); }
const queue = [...list];
await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
  while (queue.length) {
    if (spent >= cap) { console.error(`budget cap $${cap} reached (left: ${queue.join(" ")})`); queue.length = 0; return; }
    const l = queue.shift();
    try { await build(l, force); } catch (e) { console.error(`${l}: FAILED ${e.message}`); }
  }
}));
console.log(`TOTAL ~$${spent.toFixed(2)}`);
