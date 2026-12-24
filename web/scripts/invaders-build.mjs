#!/usr/bin/env node
/**
 * The Impostor Words (/invaders) in every UI language beyond Hebrew (Gadi
 * 2026-12-24: every game in every language, the words in the child's own
 * language). Hebrew keeps its hand-made set (src/lib/invaders/he.json); this
 * writes a native set of the same shape for each other language:
 *
 *   web/public/play-content/<lang>/invaders.json
 *   { lang, no: [[a, b]...], words: [{ w, n, t, s: [{ id, g, b? }] }] }
 *
 * read on the server by lib/invaders/sets.ts (traced into the function by
 * next.config.ts), never bundled into the page.
 *
 * Every item is checked in code and a bad one is dropped: duplicate words,
 * a definition that contains its word, text not in the language's script,
 * an em or en dash, an unknown topic, a bad id, a definition shared by two
 * words, an English id or picture brief that names something not for
 * children. A set below 30 words or 8 words with several meanings fails.
 *
 * Usage (from web/):
 *   node scripts/invaders-build.mjs ru            one language
 *   node scripts/invaders-build.mjs all           every missing language
 *   node scripts/invaders-build.mjs all --force   rebuild existing files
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
/** A guess of what one call costs, counted for a call that failed or is still running (budget guard). */
const EST = 0.3;
let lost = 0;
/** One call per language (a thin set is reported, not asked again: the budget). */
const ATTEMPTS = 1;
const TOPICS = ["animals", "family", "body", "clothes", "nature", "people", "home", "food", "actions", "transport", "school", "feelings", "size", "places", "play"];
/** English ids and picture briefs that name something not for this game (death, violence, illness, religion, politics, alcohol, romance). */
const UNSAFE = /\b(death|dead|die[sd]?|dying|kill\w*|murder\w*|blood\w*|guns?|rifles?|pistols?|weapons?|swords?|knife|knives|bombs?|war|wars|army|soldiers?|fight\w*|battle\w*|attack\w*|hunt\w*|shoot\w*|prison|jail|ill|illness|sick\w*|disease\w*|virus\w*|cancer|hospital\w*|injur\w*|wound\w*|alcohol\w*|beer|wine|vodka|drunk\w*|cigarettes?|tobacco|drugs?|church\w*|mosque\w*|temples?|gods?|pray\w*|religio\w*|bible|priests?|politic\w*|elections?|president\w*|vote\w*|kiss\w*|romance|romantic|lovers?|sexy|naked|nude)\b/i;

function prompt(lang) {
  const name = LANGS[lang];
  return `Build the word set of a children's word game in ${name}, for children aged 6 to 12 whose home language is ${name}.

The game: one word is shown and spoken. Its definitions fall from the sky mixed with impostors (definitions of OTHER words of the set), and the child catches every true definition of the word. So the set needs words a child of that age really knows, and above all words that have more than one common meaning in ${name}.

Write about 56 words with about 88 meanings in total:
- 22 to 26 words that each have 2, 3 or 4 clearly different everyday meanings in ${name} (like English "bat": the animal and the bat for hitting a ball; "star": in the night sky, a famous person, the shape). The meanings of one word must be truly different things a child of ${name} knows, not shades of one meaning, and the word must really carry each meaning in ${name} (not only in English).
- The rest: simple words with one meaning.
- Spread over these topics (field "t", in English exactly as written): ${TOPICS.join(", ")}. At least 3 words in every topic.

Each word: {"w": the word in ${name}, its dictionary form, native script and the most common spelling, "t": its topic, "s": its meanings}
Each meaning: {"id": a short English id for this meaning, lowercase letters, digits and hyphens only, unique within the word (e.g. "animal", "ball-bat"), "g": the definition in ${name}: very short (2 to 8 words), simple enough for a 7-year-old, fitting only this meaning; it must NOT contain the word itself or a word of the same root, "b": ONLY when the meaning can be drawn as one simple picture for children: a short English description of that picture (e.g. "a small brown bat flying at night"); leave "b" out when it cannot be drawn}

Also "no": up to 50 pairs that must never meet. ["A", "B"] or ["A", "B:meaning-id"] (A and B are words of the set, written exactly as in "w"): while A is the word on screen, B (or that one meaning of B) never falls as an impostor, because it could honestly describe A or is very close to it (a table's leg while the word is "table", rain while the word is "cloud").

Rules:
- Everything except "id", "t" and "b" in ${name} only: native script, no transliteration, no English.
- Never use the dash characters "—" or "–".
- Child-safe and calm, in every meaning: no death, violence, weapons, hunting, illness, religion, politics, alcohol, smoking or romance.
- All words different from each other; no two definitions alike, inside a word or across words.
- Only words a child of ${name} knows: nothing rare, archaic, slang or adult.
- Check every meaning before you write it: the exact word "w", spelled exactly so (not a related word or another form of it), carries that meaning in everyday ${name}. Leave out any meaning you are not sure of.

Answer with JSON only: {"words":[{"w":"...","t":"...","s":[{"id":"...","g":"...","b":"..."}]}],"no":[["...","..."]]}`;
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

async function call(lang) {
  const r = await post({
    model: "gpt-5.4",
    reasoning_effort: "medium",
    response_format: { type: "json_object" },
    messages: [{ role: "user", content: prompt(lang) }],
  });
  if (r.status !== 200) throw new Error(`HTTP ${r.status} ${r.text.slice(0, 200)}`);
  const j = JSON.parse(r.text);
  const u = j.usage ?? {};
  return { data: JSON.parse(j.choices[0].message.content), tin: u.prompt_tokens ?? 0, tout: u.completion_tokens ?? 0 };
}

const norm = (s) => String(s ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
const low = (s) => s.toLocaleLowerCase();
const DASH = /[—–]/;
const ID = /^[a-z0-9-]{1,40}$/;

/** The share of letters written in the language's script (1 for a text with no letters). */
function inScript(lang, text) {
  // letters shared by scripts (the Japanese long vowel mark "ー") count for none
  const letters = (text.match(/\p{L}/gu) ?? []).filter((ch) => !/[\p{Script=Common}\p{Script=Inherited}]/u.test(ch));
  if (!letters.length) return 0;
  const re = scriptRe(lang);
  return letters.filter((ch) => re.test(ch)).length / letters.length;
}

function clean(lang, raw) {
  const dropped = [];
  const words = [];
  const seenW = new Set(), seenG = new Set();
  for (const x of Array.isArray(raw?.words) ? raw.words : []) {
    const w = norm(x?.w);
    if (!w || w.length > 24 || w.split(" ").length > 3 || DASH.test(w) || /[\d"«»()\[\]{}:;!?.,]/.test(w)) { dropped.push(`${w}:shape`); continue; }
    if (inScript(lang, w) < 1) { dropped.push(`${w}:script`); continue; }
    if (seenW.has(low(w))) { dropped.push(`${w}:dup`); continue; }
    const t = norm(x?.t);
    if (!TOPICS.includes(t)) { dropped.push(`${w}:topic ${t}`); continue; }
    const s = [];
    const ids = new Set();
    for (const m of Array.isArray(x?.s) ? x.s : []) {
      const id = norm(m?.id).toLowerCase();
      const g = norm(m?.g).replace(/\s*[—–]\s*/g, ", ");
      const b = m?.b === undefined || m?.b === null ? "" : norm(m.b);
      const tag = `${w}:${id}`;
      if (!ID.test(id) || ids.has(id)) { dropped.push(`${tag}:id`); continue; }
      if (UNSAFE.test(id.replace(/-/g, " ")) || (b && UNSAFE.test(b))) { dropped.push(`${tag}:unsafe`); continue; }
      if (!g || g.length > 80 || DASH.test(g)) { dropped.push(`${tag}:gloss`); continue; }
      if (low(g).includes(low(w))) { dropped.push(`${tag}:self`); continue; }
      if (inScript(lang, g) < 0.9) { dropped.push(`${tag}:gloss-script`); continue; }
      if (seenG.has(low(g))) { dropped.push(`${tag}:same-gloss`); continue; }
      // the brief is English, drawn later by the admin route; a brief that is not plain English is left out
      const brief = b && b.length <= 200 && !DASH.test(b) && /^[\x20-\x7E]+$/.test(b) ? b : "";
      ids.add(id);
      seenG.add(low(g));
      s.push(brief ? { id, g, b: brief } : { id, g });
    }
    if (!s.length) { dropped.push(`${w}:no-meanings`); continue; }
    seenW.add(low(w));
    words.push({ w, n: w, t, s: s.slice(0, 4) });
  }
  // The pairs that never meet, only those that point at a word (and a meaning) of the set.
  const byW = new Map(words.map((x) => [x.w, x]));
  const ref = (r) => {
    const [w, id] = norm(r).split(":");
    const word = byW.get(w);
    if (!word) return null;
    if (id === undefined) return w;
    return word.s.some((m) => m.id === id) ? `${w}:${id}` : null;
  };
  const no = [];
  const seenNo = new Set();
  for (const p of Array.isArray(raw?.no) ? raw.no : []) {
    if (!Array.isArray(p) || p.length !== 2) continue;
    const a = ref(p[0]), b = ref(p[1]);
    if (!a || !b || a.split(":")[0] === b.split(":")[0]) continue;
    const k = `${a}|${b}`;
    if (seenNo.has(k)) continue;
    seenNo.add(k);
    no.push([a, b]);
  }
  return { set: { lang, no, words }, dropped };
}

async function build(lang, force) {
  const dir = path.join(ROOT, "public", "play-content", lang);
  const file = path.join(dir, "invaders.json");
  if (fs.existsSync(file) && !force) { console.log(`${lang}: exists, skip`); return 0; }
  let cost = 0;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    let r;
    for (let a = 0; a < 2; a++) { try { r = await call(lang); break; } catch (e) { lost += EST; console.error(`${lang} try ${a + 1}: ${e.message} (counted as ~$${EST})`); await new Promise((s) => setTimeout(s, 4000)); } }
    if (!r) throw new Error(`${lang} failed`);
    const c = (r.tin * 2.5 + r.tout * 15) / 1e6;
    cost += c;
    const { set, dropped } = clean(lang, r.data);
    const senses = set.words.reduce((n, x) => n + x.s.length, 0);
    const multi = set.words.filter((x) => x.s.length > 1).length;
    const topics = new Set(set.words.map((x) => x.t)).size;
    console.log(`${lang}: ${set.words.length} words, ${senses} meanings, ${multi} with several, ${topics} topics, ${set.no.length} pairs; tokens ${r.tin}/${r.tout} ~$${c.toFixed(3)}${dropped.length ? `; dropped ${dropped.join(" | ")}` : ""}`);
    if (set.words.length >= 30 && multi >= 8 && topics >= 5) {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(set, null, 1) + "\n");
      console.log(`${lang}: wrote, ~$${cost.toFixed(3)}`);
      return cost;
    }
    console.error(`${lang}: too thin, ${attempt ? "giving up" : "once more"}`);
  }
  return cost;
}

const arg = process.argv[2];
const force = process.argv.includes("--force");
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
    try { const c = await build(l, force); total += c; } catch (e) { console.error(`${l}: FAILED ${e.message}`); } finally { inflight--; }
  }
}));
console.log(`TOTAL ~$${total.toFixed(2)} measured, ~$${lost.toFixed(2)} counted for failed calls`);
