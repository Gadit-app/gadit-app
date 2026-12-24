// Translates the puzzles' wording (word search, crossword, arrowword, the
// level chooser and the print sheet) from the English (with the Hebrew beside
// it) into every UI language (Gadi 2026-12-24: every game in the child's own
// interface language). Output: src/components/play/puzzles-i18n.json, keyed
// by language; only missing keys are sent, so a rerun fills gaps only.
//   node scripts/puzzles-i18n.mjs                 (all missing)
//   SAMPLE=1 node scripts/puzzles-i18n.mjs        (10 strings into one language, cost only, nothing saved)
//   ONLY=es,fr node scripts/puzzles-i18n.mjs      (these languages)
//   MAX_USD=3 node scripts/puzzles-i18n.mjs       (stop before the next call once spent passes this)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const env = fs.readFileSync(path.join(HERE, "../.env.local"), "utf8");
const KEY = (env.match(/^OPENAI_API_KEY=(.*)$/m)?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
const OUT = path.join(HERE, "../src/components/play/puzzles-i18n.json");
const data = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};

// The source: English, with the Hebrew the Hebrew interface shows (approved wording).
const SRC = {
  pick: ["Which level?", "באיזו רמה משחקים?"],
  level: ["Level", "רמה"],
  change: ["Change level", "החלפת רמה"],
  easy: ["Easy", "קל"],
  medium: ["Medium", "בינוני"],
  hard: ["Hard", "קשה"],
  ageEasy: ["Ages 6 to 8", "גיל 6 עד 8"],
  ageMedium: ["Ages 9 to 11", "גיל 9 עד 11"],
  ageHard: ["Ages 12 and up", "גיל 12 ומעלה"],
  clueEasyWords: ["Short words, with clues in simple words", "מילים קצרות, עם הגדרות במילים פשוטות"],
  clueMedium: ["Your words, explained in simple words", "המילים שלכם, עם הסבר במילים פשוטות"],
  clueHard: ["Longer words and full clues", "מילים ארוכות יותר והגדרות מלאות"],
  searchEasy: ["A small grid and short words", "לוח קטן ומילים קצרות"],
  searchMedium: ["A medium grid, words in reading direction", "לוח בינוני, המילים בכיוון הקריאה"],
  searchHard: ["A big grid, words backwards too", "לוח גדול, מילים גם הפוך"],
  hints0: ["Solved with no hints", "פתרתם בלי רמזים"],
  hints1: ["Solved with 1 hint", "פתרתם עם רמז אחד"],
  hintsN: ["Solved with {n} hints", "פתרתם עם {n} רמזים"],
  building: ["Setting up the grid", "מכינים את הלוח"],
  sentence: ["The word is missing from the sentence", "המילה חסרה במשפט"],
  hint: ["Hint", "רמז"],
  erase: ["Erase a letter", "מחיקת אות"],
  wsTitle: ["Word Searches", "תפזורות"],
  wsDesc: ["Your words are hidden in the grid. Drag a finger along a word to find it", "המילים שלכם מוסתרות בלוח. גוררים אצבע על מילה כדי למצוא אותה"],
  wsPrompt: ["Drag your finger along a word you spot in the grid", "גוררים אצבע על מילה שמצאתם בלוח"],
  wsFound: ["Found {n} of {of}", "נמצאו {n} מתוך {of}"],
  wsDone: ["You found every word", "מצאתם את כל המילים"],
  wsWords: ["Hidden words", "המילים שמסתתרות"],
  cwTitle: ["Crosswords", "תשבצים"],
  cwDesc: ["Your words cross each other. The clue is the definition, sometimes a picture", "המילים שלכם משתלבות זו בזו. הרמז הוא ההגדרה, ולפעמים תמונה"],
  across: ["Across", "מאוזן"],
  down: ["Down", "מאונך"],
  cwDone: ["You solved the crossword", "פתרתם את התשבץ"],
  solved: ["{n} of {of}", "{n} מתוך {of}"],
  tapCell: ["Tap a square to see its clue", "לוחצים על משבצת כדי לראות את ההגדרה"],
  picClue: ["What is in the picture?", "מה רואים בתמונה?"],
  awTitle: ["Arrowwords", "תשחצים"],
  awDesc: ["The clues sit inside the grid, with an arrow to the word. Like a newspaper, with your words", "ההגדרות בתוך הלוח, עם חץ לכיוון המילה. כמו בעיתון, עם המילים שלכם"],
  awDone: ["You solved the arrowword", "פתרתם את התשחץ"],
  tap: ["Tap a clue or a square", "לוחצים על הגדרה או על משבצת"],
  bank: ["Word bank", "מאגר מילים"],
  print: ["Print", "הדפסה"],
  name: ["Name", "שם"],
  date: ["Date", "תאריך"],
  scan: ["Scan to play on a screen", "סורקים ומשחקים במסך"],
  answers: ["Answers", "תשובות"],
};
const ALL = Object.keys(SRC);
// The print sheet serves every game; the puzzles themselves are not offered
// where words are written in characters, not letters (lib/world/letters.ts).
const PRINT = ["print", "name", "date", "scan", "answers"];
const NO_GRID = new Set(["ja", "zh-CN", "zh-TW"]);
// Arabic and Russian already have the rest in the game files.
const AR_RU = ["clueEasyWords", "erase", "bank", ...PRINT];

const LANG_NAME = {
  ar: "Arabic", ru: "Russian", es: "Spanish", pt: "Portuguese (European)", fr: "French", de: "German", cs: "Czech", sk: "Slovak",
  it: "Italian", ja: "Japanese", hi: "Hindi", am: "Amharic", uk: "Ukrainian", tr: "Turkish", pl: "Polish", fa: "Persian (Farsi)",
  id: "Indonesian", nl: "Dutch", el: "Greek", zu: "isiZulu", vi: "Vietnamese", fil: "Filipino", af: "Afrikaans", sw: "Swahili",
  "zh-CN": "Simplified Chinese", "zh-TW": "Traditional Chinese (Taiwan)", ko: "Korean", th: "Thai", bn: "Bengali", da: "Danish",
  hu: "Hungarian", xh: "isiXhosa", nso: "Sepedi (Northern Sotho)", tn: "Setswana", st: "Sesotho (Southern Sotho)", ts: "Xitsonga",
  ss: "siSwati", ve: "Tshivenda", nr: "South African isiNdebele",
};
const keysFor = (code) => (NO_GRID.has(code) ? PRINT : code === "ar" || code === "ru" ? AR_RU : ALL);

// Dashes, the word AI in the languages we know it in, a Hebrew letter, "Gadit" in another script.
const FORBIDDEN = /[–—]|\bA\.?I\.?\b|\bIA\b|\bKI\b|ИИ|ШІ|الذكاء الاصطناعي|هوش مصنوعی|人工智能|人工知能|인공지능|[֐-׿]/;
const placeholders = (s) => (s.match(/\{(n|of)\}/g) ?? []).sort().join(",");
const clean = (k, v) => !!v && !FORBIDDEN.test(v) && placeholders(v) === placeholders(SRC[k][0]);

async function chat(user) {
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
        body: JSON.stringify({
          model: "gpt-5.4",
          reasoning_effort: "medium",
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: "You are a professional localizer for a children's word-games app. Return JSON only." },
            { role: "user", content: user },
          ],
        }),
      });
      const j = await r.json();
      // never echo any part of a key back
      if (!r.ok) throw new Error(`status ${r.status}: ${String(j?.error?.message ?? "").replace(/sk-[\w*-]+/g, "sk-***").slice(0, 160)}`);
      return { got: JSON.parse(j.choices?.[0]?.message?.content ?? "{}"), usage: j.usage ?? {} };
    } catch (e) {
      if (attempt >= 3 || /status 40[13]/.test(String(e))) throw e;
      console.log("retry", attempt, String(e).slice(0, 120));
      await new Promise((r) => setTimeout(r, 3000 * attempt));
    }
  }
}

const prompt = (code, keys) => `These are the on-screen texts of three word puzzles in a children's vocabulary app: a word search, a crossword and an arrowword (a crossword whose clues sit inside the grid with arrows, the newspaper kind), plus the level chooser before a puzzle and a printable puzzle sheet. Children aged 6 to 12 and their parents read them.
Translate every text into ${LANG_NAME[code]} (code ${code}). Each item gives the English and the Hebrew the app already shows; the English decides the meaning, the Hebrew shows the tone.
Rules:
- Natural, short, warm wording a child understands; the way games in ${LANG_NAME[code]} usually say it. Titles are short game names (the usual name of that puzzle in ${LANG_NAME[code]}, plural like the English).
- Speak to one child informally (familiar "you"), and avoid words that show the reader's gender when the language allows it.
- A "clue" is the puzzle's clue; a "definition" is a definition (never "meaning").
- Keep {n} and {of} exactly as placeholders for numbers. "{n} hints" must read correctly for every number from 2 up (use a "Hints: {n}" style phrasing if the plural changes with the number).
- No em dash or en dash characters. Never mention AI or artificial intelligence. No Hebrew letters.
- "Across" and "Down" are the crossword direction headings as printed in ${LANG_NAME[code]} crosswords.
Return JSON: { "<key>": "<text>" } for exactly these keys.

${JSON.stringify(Object.fromEntries(keys.map((k) => [k, { en: SRC[k][0], he: SRC[k][1] }])), null, 1)}`;

const usd = (tin, tout) => (tin * 2.5 + tout * 15) / 1e6;
let tin = 0, tout = 0;
const bad = [];
const save = () => fs.writeFileSync(OUT, JSON.stringify(data, null, 1) + "\n");

if (process.env.SAMPLE) {
  const keys = ["pick", "easy", "ageEasy", "clueMedium", "hintsN", "wsTitle", "wsDesc", "cwDesc", "awDesc", "scan"];
  const { got, usage } = await chat(prompt("es", keys));
  console.log(JSON.stringify(got, null, 1));
  console.log(`sample: 10 strings, tokens in ${usage.prompt_tokens} out ${usage.completion_tokens} (reasoning ${usage.completion_tokens_details?.reasoning_tokens ?? "?"}), $${usd(usage.prompt_tokens ?? 0, usage.completion_tokens ?? 0).toFixed(4)}`);
  process.exit(0);
}

const MAX_USD = Number(process.env.MAX_USD || 3.5);
const todo = Object.keys(LANG_NAME).filter((c) => (!process.env.ONLY || process.env.ONLY.split(",").includes(c)) && keysFor(c).some((k) => !data[c]?.[k]));
for (const code of todo) {
  if (usd(tin, tout) > MAX_USD) { console.log(`stopped at $${usd(tin, tout).toFixed(3)} before ${code}`); break; }
  const keys = keysFor(code).filter((k) => !data[code]?.[k]);
  const { got, usage } = await chat(prompt(code, keys));
  tin += usage.prompt_tokens ?? 0;
  tout += usage.completion_tokens ?? 0;
  const row = { ...(data[code] ?? {}) };
  for (const k of keys) {
    const v = String(got[k] ?? "").replace(/\s+/g, " ").trim();
    if (clean(k, v)) row[k] = v; else bad.push(`${code}.${k}: ${v}`);
  }
  data[code] = row;
  save();
  console.log(`${code}: ${keys.length} keys, running $${usd(tin, tout).toFixed(3)}`);
}
for (const b of bad) console.log("BAD", b);
console.log(`tokens in ${tin} out ${tout}, about $${usd(tin, tout).toFixed(3)}`);
