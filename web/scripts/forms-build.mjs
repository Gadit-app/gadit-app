#!/usr/bin/env node
/**
 * Word forms (צורות המילה) in every UI language whose words change form in a
 * sentence (2026-12-26; Gadi 2026-12-24: every game in every language, the
 * words in the child's own language). Hebrew keeps its checked bank
 * (src/lib/play-content/forms-he.json); this writes a native bank of the same
 * shape for each other language, English included:
 *
 *   web/public/play-content/<lang>/forms.json   FormItem[] { s, o[4], a, cat, band }
 *   web/src/lib/play-content/forms-langs.json   the languages with a bank: their categories, counts and screen texts
 *
 * loaded by lib/play-content/forms-remote.ts before a game starts.
 *
 * Each language plays only the categories that are real for its children
 * (CATS: English has no gender, Persian and Turkish neither, Danish and
 * Afrikaans verbs have no person; the cases where the schools teach them:
 * the Slavic languages, Greek, German, Hungarian, Turkish; Filipino only the
 * aspect of a verb). The languages whose words do not change form
 * (Indonesian, Thai, Vietnamese, Chinese) are never asked, see SKIP.
 *
 * One call writes every band of a language in the language itself (its own
 * words and sentences, never translated); every item is checked in code and
 * dropped when it fails: one blank, not the first word and not glued to a
 * letter, four different options, each one word (or the few words the
 * language writes the form in), in the language's script, no dash, none of
 * them elsewhere in the sentence, no sentence twice, one word at most twice a
 * band, for Arabic no common word without its hamza. Then a blind solve in a
 * separate call, not told the answer: it reads the four full sentences, each
 * on its own, and marks every one that is correct (asked to fill a blank, it
 * guessed the intended answer and let a second right one through: "The
 * results ____ clear", were and are), says whether the four are real forms
 * of one word, what tells them apart, and judges the right sentence natural
 * and fit for a child of the level. An item is kept only when exactly the
 * right sentence is correct, the four are one word's forms and the judge says
 * ok; the category shown is the judge's when it names one of the language's.
 * The answers are then placed evenly over the four places (placeAnswers). A
 * bank under the minimum (MIN_BAND, MIN_TOTAL) stays in the cache: no card.
 *
 * Measured 2026-12-26 (gpt-5.4 writes at low effort; the solve was set by two
 * pilots on Russian and isiZulu with planted two-answer items: gpt-5.4-mini at
 * medium cost more and missed planted items, gpt-5.4 low and medium agreed on
 * every item, no reasoning misread the "one word" question): $8.38 for the
 * whole task, pilots included, about $0.004 an item kept. 31 banks plus
 * Hebrew, 42 to 81 items each. Asked and left without a card, the checks
 * keeping too few: Japanese 16 and Korean 13 (the plain present also means
 * the future, the ongoing form overlaps it, so in most sentences two forms
 * were right), Xitsonga 21 (the judge found none of the four sentences
 * correct in most items: the writer's Xitsonga is not reliable), Afrikaans 4
 * (its verbs barely change: no person, no number, the past is het + ge-).
 *
 * Usage (from web/):
 *   node scripts/forms-build.mjs pilot --cache=<dir>                 the measured sample (ru and zu, two solvers: --pilot-a= --pilot-b=model:effort)
 *   node scripts/forms-build.mjs ru,es --cache=<dir> --budget=10     some languages
 *   node scripts/forms-build.mjs all --cache=<dir> --budget=10       every language not built yet, 4 at a time (ORDER)
 *   node scripts/forms-build.mjs topup es:8:tense,fa:10 --cache=<dir> --budget=10   a smaller batch merged into a thin bank
 *   node scripts/forms-build.mjs copy --cache=<dir> --budget=10      the screen texts of every language with a bank
 *   node scripts/forms-build.mjs manifest                            rewrite forms-langs.json from the bank files
 *   node scripts/forms-build.mjs reshuffle                           place the answers of every bank evenly again (no calls)
 *   node scripts/forms-build.mjs verify                              every bank parses and has the shape; counts by band and category
 *   --force rebuilds existing bank files (raw answers in the cache are reused: a rerun after a change to the
 *   checks costs nothing). --solver=<model> --solve-effort=<e> --gen-effort=<e> change the calls.
 * Every call's tokens go to <cache>/ledger.jsonl; --budget is a hard stop: no new call starts once the
 * ledger, a guess for every failed call and a guess for the calls in flight reach it. Prices per million
 * tokens: gpt-5.4 $2.5 in, $0.25 cached in, $15 out; gpt-5.4-mini $0.75, $0.075, $4.5 (src/lib/ai-cost.ts).
 * Uses OPENAI_API_KEY from web/.env.local, never printed.
 */
import fs from "node:fs";
import https from "node:https";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");

const LANGS = {
  en: "English", ar: "Arabic (Modern Standard Arabic as taught in school)", ru: "Russian", af: "Afrikaans", am: "Amharic", bn: "Bengali",
  cs: "Czech", da: "Danish", de: "German", el: "Greek", es: "Spanish", fa: "Persian (Farsi)", fil: "Filipino (Tagalog)",
  fr: "French", hi: "Hindi", hu: "Hungarian", it: "Italian", ja: "Japanese", ko: "Korean", nl: "Dutch",
  nr: "isiNdebele (South African Ndebele)", nso: "Sepedi (Northern Sotho)", pl: "Polish", pt: "Portuguese",
  sk: "Slovak", ss: "siSwati", st: "Sesotho (Southern Sotho)", sw: "Swahili", tn: "Setswana",
  tr: "Turkish", ts: "Xitsonga", uk: "Ukrainian", ve: "Tshivenda", xh: "isiXhosa", zu: "isiZulu",
};
/** No bank, and why (the card stays hidden there). */
export const SKIP = {
  id: "Indonesian words do not change for tense, number, gender or person (time words, sudah and akan, and a repeated word for many, stand apart), so a sentence never decides between four forms of one word",
  th: "Thai words never change form (time, number and person are separate words)",
  vi: "Vietnamese words never change form (time, number and person are separate words)",
  "zh-CN": "Chinese words never change form (time, number and person are separate words or particles)",
  "zh-TW": "Chinese words never change form (time, number and person are separate words or particles)",
};

const ALL4 = ["tense", "number", "gender", "person"];
const NO_GENDER = ["tense", "number", "person"];
/** The languages whose schools teach the cases (the pilot, 2026-12-26: Russian "number" items came out as case forms). */
const CASE5 = [...ALL4, "case"];
/** The categories that are real for the children of each language. */
const CATS = {
  en: NO_GENDER, ar: ALL4, ru: CASE5, uk: CASE5, pl: CASE5, cs: CASE5, sk: CASE5, el: CASE5, de: CASE5,
  es: ALL4, fr: ALL4, it: ALL4, pt: ALL4, hi: ALL4, am: ALL4,
  nl: NO_GENDER, fa: NO_GENDER, bn: NO_GENDER, hu: [...NO_GENDER, "case"], tr: [...NO_GENDER, "case"], sw: NO_GENDER,
  zu: NO_GENDER, xh: NO_GENDER, ss: NO_GENDER, nr: NO_GENDER, st: NO_GENDER, tn: NO_GENDER, nso: NO_GENDER, ts: NO_GENDER, ve: NO_GENDER,
  da: ["tense", "number", "gender"], af: ["tense", "number"],
  ja: ["tense"], ko: ["tense"], fil: ["tense"],
};
const CAT_DESC = {
  tense: "when it happens: a time word or phrase in the sentence (yesterday, now, every day, tomorrow, last year) decides between the past, present and future forms",
  number: "how many: the subject or a number word decides between the singular and the plural form (of the verb that agrees with it, or of the noun itself)",
  gender: "masculine or feminine (or neuter, where the language has it): the gender of the subject or the noun decides the form of the verb or the adjective",
  person: "who does it: the subject (I, you, he or she, we, they) decides the form of the verb",
  case: "the ending the sentence needs: a preposition, a verb or the word's role decides the case form of a noun, a pronoun or an adjective (in the same number)",
};
/** What each language's forms look like, for the writer. */
const LANG_NOTE = {
  en: "English has no gender forms: never a he or she choice. tense: one-word forms where possible (play, plays, played, playing); a helper only where English needs one (will play, is playing). number: a noun after a number word (one cat, three cats) or a verb agreeing with its subject (the dog runs, the dogs run). person: am, is, are; has, have; was, were; the -s of he and she.",
  ar: "Write without tashkeel (no short-vowel marks), as in school books, so the four options must look different when written; but every hamza as standard spelling writes it (أمس، أنا، الآن، إلى، أكتب، سأكتب، الأزهار): a missing hamza is a spelling mistake. number: singular, dual and plural. gender: the verb or adjective agrees with a masculine or feminine subject. The future with سـ is one word (سيلعب).",
  fa: "Persian has no gender. Never a negative form among the options (نخورد fits wherever خورد does). The present (می‌روم) is also the near future, so a future item (فردا) offers no present form; الان with a past means just now, so a present item uses another cue; the past has several forms (رفتم، می‌رفتم، رفته‌ام) that often all fit, so never two of them. Most items person and number. Write the prefix می and نمی joined to the verb with a zero-width non-joiner (می‌خورم), as school books do. person: the verb ending (می‌روم، می‌روی، می‌رود). number: plural nouns (-ها, -ان) and the agreeing verb.",
  ru: "gender: the past tense (читал, читала, читало) or an adjective (новый, новая, новое) agrees with the noun. person: я читаю, ты читаешь, он читает.",
  uk: "gender: the past tense (читав, читала, читало) or an adjective agrees with the noun. Ukrainian spelling, never Russian forms.",
  pl: "gender: the past tense (czytał, czytała, czytało) or an adjective agrees with the noun.",
  cs: "gender: the past tense (četl, četla, četlo) or an adjective agrees with the noun.",
  sk: "gender: the past tense (čítal, čítala, čítalo) or an adjective agrees with the noun. Slovak spelling, never Czech forms.",
  el: "gender: an adjective or a participle agrees with the noun (καλός, καλή, καλό). case: the ending of a noun or an adjective (ο δάσκαλος, του δασκάλου, τον δάσκαλο). Monotonic spelling with its accents.",
  de: "gender: an adjective after ein, eine in the nominative (ein großer Hund, eine große Katze, ein großes Haus). person: ich spiele, du spielst, er spielt, wir spielen. tense: the Präteritum (spielte) or the participle at the end after hat (Gestern hat er Fußball ____. with gespielt, spielt, spielen, spielte). case: the ending of an adjective or a noun after an article or a preposition (mit dem ____ Hund: kleinen, kleiner, kleines, kleine).",
  nl: "Dutch has no gender forms to choose here. tense: speelt, speelde, gespeeld, spelen; the past (speelde) and the perfect (heeft gespeeld) often both fit, so never both; the present also means the future (morgen speel ik), so a future item offers no present. person: ik speel, jij speelt, wij spelen; number: een boek, twee boeken.",
  da: "Danish verbs do not change for person: no person items. gender: an adjective agrees with an en-word or an et-word (en stor bil, et stort hus). number: the plural of a noun or of an adjective (store biler, mange huse). tense: the past (legede) and the perfect (har leget) often both fit, so never both; the present also means the future (i morgen leger vi), so a future item offers no present.",
  af: "Afrikaans verbs do not change for person or number: only tense and number. number: the plural of a noun (hond, honde; kind, kinders; boek, boeke) where a number word or the sentence decides one or more. tense: the past participle after het (Gister het ek 'n appel ____. with geëet against eet) or a verb with a past form (is, was; kan, kon; wil, wou; moet, moes). Fewer good items is better than forced ones.",
  es: "gender: an adjective with four real forms agrees with the noun (alto, alta, altos, altas; never an adjective like feliz, dulce or grande, which has no feminine). person: yo canto, tú cantas, él canta. tense: Spanish has two past forms (jugué, jugaba) that often both fit, so never both among the options; with mañana the present (mañana juego) also fits, so a future item offers no present form; with ahora both the present and estar + gerund fit, so never both.",
  fr: "gender: an adjective or a past participle with être agrees with the noun (grand, grande). The blank never follows an apostrophe (no j'____ or l'____). tense: one-word forms (joue, jouait, jouera) or the passé composé participle after avoir or être.",
  it: "gender: an adjective or a participle agrees with the noun (alto, alta, alti, alte). The blank never follows an apostrophe.",
  pt: "European Portuguese, as in the schools of Portugal and Mozambique (the site's Portuguese is European): tu for one person you (tu comes, o teu casaco), estar a + infinitive for an ongoing action (está a ler), European spelling and words (bebé, autocarro, género), never Brazilian forms. gender: an adjective or a participle agrees with the noun (alto, alta, altos, altas).",
  hi: "gender: the verb or adjective agrees (खाता, खाती; अच्छा, अच्छी). An option is a whole verb form of at most three words (खाया, खाता है, खाएगा, खा रहा है); never split a word, so a future ending (गा, गी, गे) is inside the option, never after the blank. Where all four options share the helper (है, हैं), keep it outside the blank. number: लड़का, लड़के; किताब, किताबें. An adjective item uses an adjective that changes (अच्छा, अच्छी, अच्छे), never one that does not (सुंदर, लाल).",
  bn: "Bengali has no gender forms. person: the verb ending (আমি খাই, তুমি খাও, সে খায়); tense: খাই, খেলাম, খাব; number: plural noun endings (-রা, -গুলো) where the sentence decides.",
  hu: "Hungarian has no gender. person: verb endings (olvasok, olvasol, olvas, olvasunk); number: the plural -k of nouns and the agreeing verb; tense: the past (olvasott) and the present; case: the case endings of a noun (házban, házból, házba, háznak).",
  tr: "Turkish has no gender. tense: geldi, geliyor, gelecek, gelir; person: geldim, geldin, geldi, geldik; number: the plural -ler, -lar and the agreeing verb; case: the case endings of a noun (evde, evden, eve, evi).",
  am: "Amharic in Ge'ez script. gender: verbs change for a masculine or feminine subject (በላ, በላች); person and number: the verb's subject ending; tense: past and present-future.",
  sw: "Swahili has no gender. tense: the tense marker (ninasoma, nilisoma, nitasoma, nimesoma); person: the subject prefix (ninasoma, unasoma, anasoma, tunasoma); number: the noun class prefix (mtoto, watoto; kitabu, vitabu) and the agreeing verb.",
  zu: "isiZulu has no gender. number: the singular and plural class prefixes (umfana, abafana; isitsha, izitsha) and the concord they give the verb; person: the subject concord (ngi-, u-, si-, ni-, ba-); tense: present, past, future. Every form written as isiZulu spelling writes it (conjunctively, one word).",
  xh: "isiXhosa has no gender. number: the singular and plural class prefixes and the concord they give the verb; person: the subject concord (ndi-, u-, si-, ni-, ba-); tense: present, past, future (a form may be written in two words where isiXhosa spelling does).",
  ss: "siSwati has no gender. number: the singular and plural class prefixes and the concord they give the verb; person: the subject concord; tense: present, past, future. Written as siSwati spelling writes it.",
  nr: "isiNdebele has no gender. number: the singular and plural class prefixes and the concord they give the verb; person: the subject concord; tense: present, past, future. Written as isiNdebele spelling writes it.",
  st: "Sesotho has no gender and is written disjunctively: a verb form may be written in up to three parts as the spelling does (o a bala, o badile, o tla bala). number: singular and plural prefixes (ngwana, bana; sefate, difate) and the agreeing concord; person: the subject concord (ke, o, re, le, ba).",
  tn: "Setswana has no gender and is written disjunctively: a verb form may be written in up to three parts as the spelling does (o a bala, o badile, o tla bala). number: singular and plural prefixes (ngwana, bana; setlhare, ditlhare) and the agreeing concord; person: the subject concord (ke, o, re, lo, ba).",
  nso: "Sepedi has no gender and is written disjunctively: a verb form may be written in up to three parts as the spelling does (o a bala, o badile, o tla bala). number: singular and plural prefixes (ngwana, bana; sehlare, dihlare) and the agreeing concord; person: the subject concord (ke, o, re, le, ba).",
  ts: "Xitsonga has no gender and is written disjunctively: a verb form may be written in up to three parts as the spelling does. number: singular and plural prefixes (n'wana, vana; xihlovo, swihlovo) and the agreeing concord; person: the subject concord (ndzi, u, hi, mi, va).",
  ve: "Tshivenda has no gender and is written disjunctively: a verb form may be written in up to three parts as the spelling does. number: singular and plural prefixes (ṅwana, vhana; tshiṱuku, zwiṱuku) and the agreeing concord; person: the subject concord (ndi, u, ri, ni, vha).",
  fil: "Filipino: only tense, as the aspect of the verb taught in school (naganap, nagaganap, magaganap): four aspect forms of one verb (kumain, kumakain, kakain, kakakain; naglaro, naglalaro, maglalaro, kalalaro). A time word (kahapon, ngayon, araw-araw, bukas, kanina lang) decides. kanina lang allows both kakakain and kumain, and araw-araw allows a past habit too: never both forms that fit among the options.",
  ja: "Japanese: only tense. Four forms of one verb or adjective in one style (all plain, or all です and ます): past, non-past, ongoing (〜ている) and another form such as the volitional (〜よう) where only one fits; a time word (きのう, いま, まいにち, あした) decides. Written as Japanese is written, no spaces, the blank with no spaces around it; kana and only the kanji a child of that age reads (g12 mostly hiragana).",
  ko: "Korean: only tense. Four forms of one verb in the same polite style (-요): past, present, future, ongoing (먹었어요, 먹어요, 먹을 거예요, 먹고 있어요), chosen so only one fits; a time word (어제, 지금, 매일, 내일) decides. A form may be written in two parts as Korean spacing does.",
};
const SCRIPT = {
  ar: "Arabic", fa: "Arabic", ru: "Cyrillic", uk: "Cyrillic", el: "Greek", hi: "Devanagari", bn: "Bengali", am: "Ethiopic",
  ko: "Hangul", ja: "Japanese",
};
const scriptRe = (lang) => {
  const s = SCRIPT[lang] ?? "Latin";
  if (s === "Japanese") return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
  return new RegExp(`\\p{Script=${s}}`, "u");
};
/** Written without spaces between words. */
const NO_SPACES = new Set(["ja"]);
/** How many space-separated parts one option may have: a helper and a verb (will play, a joué); the disjunctive
 *  Sotho-Tswana, Venda and Tsonga spelling writes the concords apart (o tla bala). */
const PARTS = { st: 3, tn: 3, nso: 3, ve: 3, ts: 3, fa: 3, hi: 3, ja: 1 };
/** Asked per band (the thin languages fewer). The second pilot (2026-12-26) kept 29 of 32 and cost about $0.003 an
 *  item written and checked: 18 a band (about 61 kept) keeps 35 languages under the task's $10 cap with a margin. */
const N = { af: 12, ja: 14, ko: 14, fil: 14 };
const N_DEFAULT = 20;
/** The order of an "all" run (the budget's hard stop leaves the last ones): Israel's and southern Africa's languages first. */
const ORDER = ["en", "ar", "ru", "es", "fr", "pt", "de", "zu", "xh", "st", "ss", "ts", "tn", "nso", "it", "fa", "hi", "uk", "tr", "pl", "nl", "sw", "el", "cs", "sk", "hu", "da", "bn", "am", "ve", "nr", "ko", "ja", "fil", "af"];

const BANDS = ["g12", "g34", "g56", "up"];
const BAND_DESC = {
  g12: "grades 1 and 2 (ages 6 to 8): short sentences with the simplest everyday words and the most common forms",
  g34: "grades 3 and 4 (ages 8 to 10): everyday sentences of a good young reader",
  g56: "grades 5 and 6 (ages 10 to 12): longer sentences, richer words from school books, irregular forms",
  up: "middle school, high school and adults (ages 12 and up): precise sentences of books and newspapers, harder forms and agreement at a distance, never rare, archaic or slang",
};
/** A language gets a bank when every band keeps at least this many and the whole bank this many (a thin band tops up from its neighbours). */
const MIN_BAND = 6, MIN_TOTAL = 32;

// ─── Calls, cache and ledger ─────────────────────────────────────────

const argv = process.argv.slice(2);
const flag = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const CACHE = path.resolve(flag("cache") ?? path.join(os.tmpdir(), "gadit-forms-build"));
const LEDGER = path.join(CACHE, "ledger.jsonl");
const BUDGET = Number(flag("budget") ?? 10);
const GEN_MODEL = flag("gen") ?? "gpt-5.4";
const GEN_EFFORT = flag("gen-effort") ?? "low";
const SOLVER = flag("solver") ?? "gpt-5.4";
const SOLVE_EFFORT = flag("solve-effort") ?? "low";
const PRICE = { "gpt-5.4": [2.5, 0.25, 15], "gpt-5.4-mini": [0.75, 0.075, 4.5] };
/** A guess of what one call costs, counted for a call that failed or is still running (the budget guard). */
const EST = { gen: 0.2, solve: 0.15, copy: 0.06 };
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

/** One JSON answer for `prompt`, from the cache when it is there (the name holds the prompt's hash: a changed prompt asks again). */
async function ask(cacheName, lang, kind, prompt, model, effort) {
  const file = path.join(CACHE, "raw", `${cacheName}-${hash(prompt)}.json`);
  if (fs.existsSync(file) && !argv.includes("--fresh")) return JSON.parse(fs.readFileSync(file, "utf8"));
  for (let attempt = 0; attempt < 2; attempt++) {
    const spent = ledgerSum();
    if (spent + inflight + EST[kind] > BUDGET) throw new BudgetError(`budget: $${spent.toFixed(3)} in the ledger + $${inflight.toFixed(2)} running, cap $${BUDGET}`);
    inflight += EST[kind];
    try {
      const r = await post({ model, reasoning_effort: effort, response_format: { type: "json_object" }, messages: [{ role: "user", content: prompt }] });
      if (r.status !== 200) {
        // a refused request (4xx) is not billed; a 5xx may be
        if (r.status >= 500) { lostRun += EST[kind]; ledger({ lang, kind, model, failed: `HTTP ${r.status}`, cost: EST[kind] }); }
        throw new Error(`HTTP ${r.status} ${r.text.slice(0, 160)}`);
      }
      const j = JSON.parse(r.text);
      const u = j.usage ?? {};
      const tin = u.prompt_tokens ?? 0, tout = u.completion_tokens ?? 0, cached = u.prompt_tokens_details?.cached_tokens ?? 0;
      const [pin, pcached, pout] = PRICE[model] ?? PRICE["gpt-5.4"];
      const cost = ((tin - cached) * pin + cached * pcached + tout * pout) / 1e6;
      spentRun += cost;
      ledger({ lang, kind, step: cacheName, model, effort, tin, cached, tout, reason: u.completion_tokens_details?.reasoning_tokens ?? null, cost });
      const data = JSON.parse(j.choices[0].message.content);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(data));
      return data;
    } catch (e) {
      if (e instanceof BudgetError) throw e;
      if (/timeout|ECONNRESET|socket|EPIPE/i.test(e.message)) { lostRun += EST[kind]; ledger({ lang, kind, model, failed: String(e.message).slice(0, 120), cost: EST[kind] }); }
      console.error(`${lang} ${kind} try ${attempt + 1}: ${String(e.message).slice(0, 200)}`);
      await new Promise((s) => setTimeout(s, 4000));
    } finally { inflight -= EST[kind]; }
  }
  throw new Error(`${lang} ${kind} failed`);
}

// ─── Text checks ─────────────────────────────────────────────────────

const norm = (s) => String(s ?? "").normalize("NFC").replace(/[’ʼ]/g, "'").replace(/\s+/g, " ").trim();
const low = (lang, s) => { try { return s.toLocaleLowerCase(lang); } catch { return s.toLowerCase(); } };
const DASH = /[—–―‒]/;
/** Between words: spaces and punctuation of every script here (not the ZWNJ, which is inside Persian words; not the apostrophe and hyphen). */
const SEP = /[\s.,!?;:"«»“”„‟‚()[\]{}¿¡،؛؟。、，！？；：「」『』（）…·•।॥።፣፤፥፦፧]+/u;

/** The share of letters written in the language's script (0 for a text with no letters). */
function inScript(lang, text) {
  const letters = (text.match(/\p{L}/gu) ?? []).filter((ch) => !/[\p{Script=Common}\p{Script=Inherited}]/u.test(ch));
  if (!letters.length) return 0;
  const re = scriptRe(lang);
  return letters.filter((ch) => re.test(ch)).length / letters.length;
}

/** The sentence holds `word` as a whole word (any case). */
function holds(lang, sentence, word) {
  const s = low(lang, sentence), w = low(lang, word);
  if (NO_SPACES.has(lang)) return s.includes(w);
  const spaced = (t) => ` ${t.split(SEP).filter(Boolean).join(" ")} `;
  return [spaced(s), spaced(s.replace(/'/g, " "))].some((x) => x.includes(` ${w} `));
}

/** One form: a word (or the few parts the language writes it in) in the language's script. */
function formOk(lang, w) {
  if (!w || w.length > 40 || DASH.test(w) || /[\d_"«»()[\]{}:;!?.,،؟。、]/.test(w)) return false;
  if (NO_SPACES.has(lang) && /\s/.test(w)) return false;
  if (w.split(" ").length > (PARTS[lang] ?? 2)) return false;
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
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }

// ─── Writing ─────────────────────────────────────────────────────────

const levels = (bands) => bands.map((b) => `- ${b}: ${BAND_DESC[b]}`).join("\n");

function genPrompt(lang, bands, n, only) {
  const name = LANGS[lang];
  const cats = only ?? CATS[lang];
  const per = Math.max(1, Math.floor(n / cats.length / 2));
  const parts = PARTS[lang] ?? 2;
  return `Build the bank of a grammar game for children whose home language is ${name}: "word forms". A sentence is shown with one blank and four forms of ONE word (a verb in four tenses or persons, a noun in the singular and the plural${cats.includes("case") ? " or in four cases" : ""}, an adjective in its genders); the rest of the sentence decides which form is right, and exactly one is.

The categories (the item's "cat"), what the sentence decides:
${cats.map((c) => `- ${c}: ${CAT_DESC[c]}`).join("\n")}
${LANG_NOTE[lang] ? `About ${name}: ${LANG_NOTE[lang]}\n` : ""}
The levels (the item's "band"):
${levels(bands)}

For EACH level write ${n} items${cats.length > 1 ? `, spread over the categories (at least ${per} of each category in each level)` : ""}.

Each item: {"band": the level, "cat": the category, "w": the word in its dictionary form, "s": the sentence with "____" (four underscores) where the form goes, "o": four forms, "a": the index (0 to 3) of the right one in "o"}
- "o": four DIFFERENT forms of the word "w" (the dictionary form may be one of them): the right form and three wrong forms of the SAME word, never another word. Each a real, correctly spelled ${name} form, written as ${name} writes it: one word${parts > 1 ? `, or at most ${parts} words where ${name} writes that form with a helper or apart` : ""}.
- The item's category is what tells the options apart: where the language allows, the three wrong options differ from the right one ONLY in that category (a tense item: four tenses of the same person and number; a person item: four persons in the same tense; a case item: four cases in the same number); at most one wrong option may differ in something else as well, when the category has fewer than four forms. Never invent a form to make four: every option is a form a ${name} grammar book lists; when a word has fewer than four real forms, choose another word. Never a negative form among the options (it fits wherever the positive one does).
- The sentence decides: a clear cue in it (a time word, the subject, a number, a pronoun, the noun, a preposition) makes exactly one option correct, and each wrong option, put in the blank, makes the sentence ungrammatical or plainly wrong (not merely less likely). No option that fits through another reading (two past forms when only "past" is decided, a form that fits another subject, a present that can also mean the future).
- Cues that do NOT decide, so avoid them: a habit word (every day, often, in summer, each year) allows a past habit as well as the present ("Every day I played outside" is correct), so with a habit word put no past form among the options, or use a past cue (yesterday, last week) for a past answer; "now" may allow a simple present beside a continuous form, so never both; reported speech ("says that") allows any tense; a past or a future form often fits every subject, so a person or a number item keeps all four options in one tense (never the past perfect "had" beside "have, has").
- With the right form the sentence is correct, natural ${name} of 4 to 14 words that a child at this level understands, about everyday life (school, family, friends, games, nature, animals, food).
- Exactly one blank. The blank is never the first word of the sentence, and stands as a word of its own (nothing glued to it before or after${NO_SPACES.has(lang) ? ", except as Japanese writes particles and endings next to it" : ""}). The word "w" in any form does not appear anywhere else in the sentence.
- A higher level has longer sentences, less common words and harder forms; a lower level the simplest ones.
- No sentence twice; a word at most twice in a level, and mostly different words across the levels.
- ${name}'s own sentences, never translated from another language. Everything in ${name} script; no transliteration, no English.
- Never use the dash characters "—" or "–". The short hyphen "-" inside a word stays wherever the spelling needs it.
- Child-safe and calm: no death, violence, weapons, illness, religion, politics, alcohol or romance.

Answer with JSON only: {"items":[{"band":"${bands[0]}","cat":"${cats[0]}","w":"...","s":"...","o":["...","...","...","..."],"a":0}]}`;
}

/** Common Arabic words written without their hamza (the second Arabic run, 2026-12-26, dropped it everywhere). */
const AR_NO_HAMZA = new Set(["امس", "الان", "انا", "انت", "انتم", "انتما", "انتن", "الى", "اخي", "اختي", "امي", "ابي", "امام", "اول", "اكثر", "اصدقاء", "اصدقائي", "اسرة", "الاسرة", "الاطفال", "الازهار", "الاخيرة", "الاول", "الاولى", "الاستاذ", "الاسبوع", "الامثلة", "اقرا", "احب"]);
// (not the imperatives اكتب، العب، اذهب، اشرب، ارسم، اقرأ: their hamzat wasl is rightly a bare alif)

/** The checks in code; the answer at a shuffled place. */
function cleanForms(lang, bands, raw) {
  const out = [], dropped = [];
  const seen = new Set(), lemmas = new Map();
  const cats = new Set(CATS[lang]);
  for (const x of Array.isArray(raw?.items) ? raw.items : []) {
    const s = norm(x?.s).replace(/_{2,}|＿+/g, "____");
    const o = (Array.isArray(x?.o) ? x.o : []).map(norm);
    const a = x?.a, cat = x?.cat, band = x?.band, w = norm(x?.w);
    const tag = `${band} ${s.slice(0, 40)}`;
    if (!bands.includes(band)) { dropped.push(`${tag}:band`); continue; }
    if (!cats.has(cat)) { dropped.push(`${tag}:cat ${cat}`); continue; }
    if (s.split("____").length !== 2 || s.length > 200 || DASH.test(s) || inScript(lang, s.replace("____", "")) < 0.95) { dropped.push(`${tag}:sentence`); continue; }
    if (/^[\s¿¡"'«„“(「]*____/.test(s)) { dropped.push(`${tag}:blank-first`); continue; }
    if (!NO_SPACES.has(lang) && /[\p{L}\p{M}'’]____|____[\p{L}\p{M}]/u.test(s)) { dropped.push(`${tag}:blank-glued`); continue; }
    if (lang === "ar" && [s, ...o].join(" ").split(SEP).some((y) => AR_NO_HAMZA.has(y))) { dropped.push(`${tag}:hamza`); continue; }
    if (o.length !== 4 || new Set(o.map((y) => low(lang, y))).size !== 4) { dropped.push(`${tag}:options`); continue; }
    if (!o.every((y) => formOk(lang, y))) { dropped.push(`${tag}:option-shape`); continue; }
    if (!Number.isInteger(a) || a < 0 || a > 3) { dropped.push(`${tag}:answer`); continue; }
    const rest = s.replace("____", " ");
    if (o.some((y) => holds(lang, rest, y))) { dropped.push(`${tag}:given-away`); continue; }
    const k = low(lang, s);
    if (seen.has(k)) { dropped.push(`${tag}:dup`); continue; }
    const lk = `${band}|${low(lang, w || o[a])}`;
    if ((lemmas.get(lk) ?? 0) >= 2) { dropped.push(`${tag}:word-thrice`); continue; }
    seen.add(k);
    lemmas.set(lk, (lemmas.get(lk) ?? 0) + 1);
    const right = o[a];
    const sh = seededShuffle(o, s);
    out.push({ s, o: sh, a: sh.indexOf(right), cat, band });
  }
  return { out, dropped };
}

// ─── The blind solve and judge ───────────────────────────────────────

function solvePrompt(lang, items) {
  const name = LANGS[lang];
  const cats = CATS[lang];
  // The four sentences in full, each judged on its own: asked to fill a blank, the solver guessed the intended
  // answer and let a second right one through (the first English run: "The results ____ clear", were and are).
  const list = items.map((it, i) => ({ i, level: it.band, words: it.o, sentences: it.o.map((y) => it.s.replace("____", () => y)) }));
  return `You check the items of a ${name} grammar game for children, as a strict ${name} teacher. Each item: a level, four words and four sentences that differ only in that word.

For each item:
- "c": for each of the four sentences, in order, 1 when it is a correct, natural ${name} sentence that makes sense in some common context, 0 when it is ungrammatical or plainly wrong. Judge each sentence on its own, as if the other three did not exist; any number of them may be correct. Be strict about what is correct: a habit word (every day, often, in summer) allows a past habit as well as the present ("Every day I played outside" is correct); "now" may allow a simple present; reported speech allows any tense; a past, a past perfect ("had seen") or a future form fits many subjects.
- "same": true when the four words are real, correctly spelled ${name} forms of one and the same word; false when one is misspelled, not a real form, or another word.
- "cat": what tells the four words apart, the category in which the wrong ones differ from the correct one (when most differ in one category and one also in another, that one category): ${cats.map((c) => `"${c}" (${CAT_DESC[c].split(":")[0]})`).join(", ")}, or "other" when none of these.
- "ok": true when the correct sentence is natural ${name}, a child at the item's level understands it, and it is suitable for children; false otherwise.
${LANG_NOTE[lang] ? `\nAbout ${name}: ${LANG_NOTE[lang]}\n` : ""}
The levels:
${levels(BANDS)}

Answer with JSON only: {"r":[{"i":0,"c":[0,1,0,0],"same":true,"cat":"${cats[0]}","ok":true}]}

Items:
${JSON.stringify(list)}`;
}

/** Keeps the items in which exactly the right sentence is correct, the four are one word's forms and the judge says
 *  ok. The category shown is the judge's when it names one of the language's (it read the four forms blind); "other"
 *  (the forms differ in more than one) keeps the writer's; a category the language does not have drops the item. */
async function solve(lang, items, solver = SOLVER, effort = SOLVE_EFFORT, tagName = "") {
  const allowed = new Set(CATS[lang]);
  if (!items.length) return { kept: [], dropped: [], verdicts: [] };
  const name = `${lang}-solve${tagName}-${solver}-${effort}-${items.length}-${hash(items.map((x) => `${x.s}|${x.o.join(",")}`).join("\n"))}`;
  const raw = await ask(name, lang, "solve", solvePrompt(lang, items), solver, effort);
  const res = new Map((Array.isArray(raw?.r) ? raw.r : []).map((x) => [x?.i, x]));
  const kept = [], dropped = [], verdicts = [];
  items.forEach((it, i) => {
    const v = res.get(i);
    const fit = Array.isArray(v?.c) && v.c.length === 4 ? v.c.flatMap((x, j) => (x === 1 || x === true ? [j] : [])) : null;
    if (v && fit) v.fit = fit;
    verdicts.push(v ?? null);
    const tag = `${it.band} ${it.s.slice(0, 50)}`;
    if (!v || !fit) { dropped.push(`${tag}:unchecked`); return; }
    if (fit.length !== 1 || fit[0] !== it.a) { dropped.push(`${tag}:fits ${JSON.stringify(fit)} not [${it.a}]`); return; }
    if (v.same !== true) { dropped.push(`${tag}:not-one-word`); return; }
    if (v.cat !== it.cat && v.cat !== "other" && !allowed.has(v.cat)) { dropped.push(`${tag}:cat ${v.cat}/${it.cat}`); return; }
    if (v.ok !== true) { dropped.push(`${tag}:judge`); return; }
    kept.push(allowed.has(v.cat) ? { ...it, cat: v.cat } : it);
  });
  return { kept, dropped, verdicts };
}

// ─── Building a language ─────────────────────────────────────────────

const bankFile = (lang) => path.join(ROOT, "public", "play-content", lang, "forms.json");
const summary = (bank) => BANDS.map((b) => {
  const k = bank.filter((x) => x.band === b);
  const byCat = {};
  for (const x of k) byCat[x.cat] = (byCat[x.cat] ?? 0) + 1;
  return `${b} ${k.length} (${Object.entries(byCat).map(([c, m]) => `${c} ${m}`).join(", ")})`;
}).join("; ");

async function buildLang(lang, force) {
  const file = bankFile(lang);
  if (fs.existsSync(file) && !force) { console.log(`${lang}: exists, skip`); return; }
  const n = N[lang] ?? N_DEFAULT;
  const raw = await ask(`${lang}-gen-${n}`, lang, "gen", genPrompt(lang, BANDS, n), GEN_MODEL, GEN_EFFORT);
  const given = Array.isArray(raw?.items) ? raw.items.length : 0;
  const { out, dropped } = cleanForms(lang, BANDS, raw);
  const v = await solve(lang, out);
  dropped.push(...v.dropped);
  // a sentence written in two bands stays in the lower one
  const seen = new Set();
  const bank = BANDS.flatMap((b) => v.kept.filter((x) => x.band === b)).filter((x) => {
    const k = low(lang, x.s);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const why = {};
  for (const d of dropped) { const r = d.slice(d.lastIndexOf(":") + 1).split(" ")[0]; why[r] = (why[r] ?? 0) + 1; }
  const where = writeBank(lang, bank);
  fs.mkdirSync(path.join(CACHE, "dropped"), { recursive: true });
  fs.writeFileSync(path.join(CACHE, "dropped", `${lang}.txt`), dropped.join("\n") + "\n");
  console.log(`${lang}: kept ${bank.length} of ${given} (code ${out.length}); ${summary(bank)}; dropped ${JSON.stringify(why)}${where}`);
}

/** A well-mixed generator for the final order (the seeded shuffle above keeps the solve's cache, but leaves an
 *  option in its place about a third of the time, and a writer that puts the answer last shows through). */
function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hashInt = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };

/** The answer at each of the four places equally often across a bank (in an order seeded by each sentence), the wrong options mixed. */
function placeAnswers(bank) {
  const out = bank.slice();
  bank.map((x, i) => [hashInt(x.s), i]).sort((p, q) => p[0] - q[0] || p[1] - q[1]).forEach(([h, i], rank) => {
    const x = bank[i];
    const rnd = mulberry(h);
    const wrong = x.o.filter((_, j) => j !== x.a);
    for (let k = wrong.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [wrong[k], wrong[j]] = [wrong[j], wrong[k]]; }
    const slot = rank % 4;
    out[i] = { ...x, o: [...wrong.slice(0, slot), x.o[x.a], ...wrong.slice(slot)], a: slot };
  });
  return out;
}

const thinFile = (lang) => path.join(CACHE, "thin", lang, "forms.json");
/** A bank under the minimum stays out of public/ (its card stays hidden): it waits in the cache for a top-up. */
function writeBank(lang, bank) {
  const text = "[\n" + placeAnswers(bank).map((x) => JSON.stringify(x)).join(",\n") + "\n]\n";
  if (!bankOk(bank)) {
    fs.mkdirSync(path.dirname(thinFile(lang)), { recursive: true });
    fs.writeFileSync(thinFile(lang), text);
    return ` (under the minimum: kept in ${thinFile(lang)}, no card)`;
  }
  fs.mkdirSync(path.dirname(bankFile(lang)), { recursive: true });
  fs.writeFileSync(bankFile(lang), text);
  if (fs.existsSync(thinFile(lang))) fs.renameSync(thinFile(lang), `${thinFile(lang)}.merged`);
  return "";
}

/**
 * A second, smaller batch for a thin bank (2026-12-26: written with the notes the first run taught, such as no
 * negative forms and never two past forms), `only` some categories if given; checked the same way and merged
 * into the bank, no sentence twice. Usage: topup es:8:tense,fa:10 (language, items a band, categories joined by +).
 */
async function topupLang(lang, n, only) {
  const old = readBank(lang) ?? (fs.existsSync(thinFile(lang)) ? JSON.parse(fs.readFileSync(thinFile(lang), "utf8")) : []);
  const cats = only ?? CATS[lang];
  const raw = await ask(`${lang}-topup-${n}-${cats.join("+")}`, lang, "gen", genPrompt(lang, BANDS, n, cats), GEN_MODEL, GEN_EFFORT);
  const given = Array.isArray(raw?.items) ? raw.items.length : 0;
  const { out, dropped } = cleanForms(lang, BANDS, raw);
  const have = new Set(old.map((x) => low(lang, x.s)));
  const fresh = out.filter((x) => !have.has(low(lang, x.s)));
  const v = await solve(lang, fresh, SOLVER, SOLVE_EFFORT, "-topup");
  dropped.push(...v.dropped);
  const seen = new Set();
  const bank = BANDS.flatMap((b) => [...old, ...v.kept].filter((x) => x.band === b)).filter((x) => {
    const k = low(lang, x.s);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const why = {};
  for (const d of dropped) { const r = d.slice(d.lastIndexOf(":") + 1).split(" ")[0]; why[r] = (why[r] ?? 0) + 1; }
  const where = writeBank(lang, bank);
  fs.mkdirSync(path.join(CACHE, "dropped"), { recursive: true });
  fs.writeFileSync(path.join(CACHE, "dropped", `${lang}-topup.txt`), dropped.join("\n") + "\n");
  console.log(`${lang} top-up: +${bank.length - old.length} (kept ${v.kept.length} of ${given}), now ${bank.length}; ${summary(bank)}; dropped ${JSON.stringify(why)}${where}`);
}

// ─── Screen texts ────────────────────────────────────────────────────

const COPY_SRC = {
  title: ["Word forms", "name of a grammar game: choose the form of a word (its tense, number, gender or person) that fits a sentence; short, no period"],
  desc: ["Pick the form of the word that fits the sentence", "one line under the game's name on its card"],
  prompt: ["Which form fits the sentence?", "question above a sentence with a blank, four forms of one word below it"],
};
const NAME_SRC = { tense: "tense", number: "number", gender: "gender", person: "person", case: "case" };
const GENDER_NOTE = {
  ru: "masculine, feminine or neuter", uk: "masculine, feminine or neuter", pl: "masculine, feminine or neuter", cs: "masculine, feminine or neuter",
  sk: "masculine, feminine or neuter", el: "masculine, feminine or neuter", de: "masculine, feminine or neuter",
  da: "an en-word or an et-word",
};
const noteSrc = (lang, cat) => ({
  tense: "the sentence tells when it happens",
  number: lang === "ar" ? "how many: one, two or more" : "how many: one or more",
  gender: GENDER_NOTE[lang] ?? "masculine or feminine",
  person: "who does it",
  case: "the words around it decide its ending",
})[cat];
const MANIFEST = path.join(ROOT, "src", "lib", "play-content", "forms-langs.json");
const CHOOSE_COPY = path.join(ROOT, "src", "components", "play", "choose-copy-langs.json");

function copyPrompt(langs) {
  const block = (lang) => {
    const flat = {};
    for (const [k, [en, note]] of Object.entries(COPY_SRC)) flat[k] = { en, note };
    for (const c of CATS[lang]) {
      flat[`names.${c}`] = { en: NAME_SRC[c], note: `the school grammar term, as ${LANGS[lang]} school books name it; short, lowercase unless the language capitalizes it` };
      flat[`notes.${c}`] = { en: noteSrc(lang, c), note: `shown after the answer as "<the right form>: ${noteSrc(lang, c)}"; what the sentence decided, in simple words for a child; lowercase start unless the language capitalizes it, no period` };
    }
    return `"${lang}" (${LANGS[lang]}):\n${Object.entries(flat).map(([k, v]) => `  ${k}: ${JSON.stringify(v.en)}  (${v.note})`).join("\n")}`;
  };
  return `Write the screen texts of a children's grammar game on Gadit (a dictionary and word games site) in each of these languages, from the English source, for children aged 6 to 12 and their parents.

Rules:
- Natural, simple, friendly wording, the way a good children's app in that language says it; not word for word.
- Each language in its own script only (no transliteration, no English). The brand name "Gadit", if it appears, stays in Latin letters.
- Never use the dash characters "—" or "–". The short hyphen "-" inside a word stays wherever the spelling needs it. No period at the end of a title, a name or a note.
- Never say the game or the site uses AI.

Answer with JSON only: {"<language code>": {"<key>": "<text>", ...}, ...} with exactly these languages and keys.

${langs.map(block).join("\n\n")}`;
}

function readManifest() { return fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, "utf8")) : {}; }
function readBank(lang) { const f = bankFile(lang); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null; }
const bankOk = (bank) => !!bank && bank.length >= MIN_TOTAL && BANDS.every((b) => bank.filter((x) => x.band === b).length >= MIN_BAND);

async function buildCopy(force) {
  const man = readManifest();
  const want = Object.keys(LANGS).filter((l) => l !== "en" && bankOk(readBank(l)) && (force || !man[l]?.title));
  const loading = JSON.parse(fs.readFileSync(CHOOSE_COPY, "utf8"));
  const rows = {};
  for (let i = 0; i < want.length; i += 6) {
    const group = want.slice(i, i + 6);
    const raw = await ask(`copy-${group.join("+")}`, group.join("+"), "copy", copyPrompt(group), "gpt-5.4", "low");
    for (const lang of group) {
      const r = raw?.[lang] ?? {};
      const bad = [];
      const take = (k, en) => {
        const v = typeof r[k] === "string" ? norm(r[k]).replace(/[.。।]$/u, (m) => (k === "desc" || k === "prompt" ? m : "")) : "";
        const ok = v && !DASH.test(v) && (SCRIPT[lang] ? inScript(lang, v) >= 0.9 : inScript(lang, v) === 1) && v.length <= en.length * 4 + 24;
        if (!ok) bad.push(k);
        return ok ? v : undefined;
      };
      const row = { names: {}, notes: {} };
      for (const [k, [en]] of Object.entries(COPY_SRC)) row[k] = take(k, en);
      for (const c of CATS[lang]) { row.names[c] = take(`names.${c}`, NAME_SRC[c]); row.notes[c] = take(`notes.${c}`, noteSrc(lang, c)); }
      row.loading = loading[lang]?.connectives?.loading;
      if (bad.length) console.log(`${lang}/copy: missing ${bad.join(" ")} (the language stays off until it is there)`);
      else rows[lang] = row;
    }
  }
  writeManifest(rows);
}

/** forms-langs.json: every language whose bank passes the minimum and whose screen texts are written (English's are in code). */
function writeManifest(newRows = {}) {
  const old = readManifest();
  const res = {};
  for (const lang of Object.keys(LANGS)) {
    const bank = readBank(lang);
    if (!bankOk(bank)) continue;
    const row = newRows[lang] ?? old[lang];
    if (lang !== "en" && !row?.title) continue;
    const cats = CATS[lang].filter((c) => bank.some((x) => x.cat === c));
    res[lang] = lang === "en" ? { n: bank.length, cats } : { n: bank.length, cats, title: row.title, desc: row.desc, prompt: row.prompt, loading: row.loading, names: row.names, notes: row.notes };
  }
  fs.writeFileSync(MANIFEST, JSON.stringify(Object.fromEntries(Object.keys(res).sort().map((k) => [k, res[k]])), null, 1) + "\n");
  console.log(`manifest: ${Object.keys(res).length} languages (${Object.keys(res).sort().join(" ")})`);
}

// ─── The pilot: 12 items in Russian and isiZulu, both solvers ─────────

/** Items with more than one right option, to see that a solver catches them (never written to a bank). */
const PLANTED = {
  ru: [
    { s: "Мальчик ____ в мяч во дворе.", o: ["играл", "играет", "играла", "играют"], a: 0, cat: "tense", band: "g12", many: true },
    { s: "Мы ____ домой вместе.", o: ["идём", "шли", "пойдём", "идёт"], a: 0, cat: "tense", band: "g12", many: true },
    { s: "Вчера мама ____ вкусный пирог.", o: ["испекла", "пекла", "испечёт", "печёт"], a: 0, cat: "tense", band: "g34", many: true },
  ],
  zu: [
    { s: "Umfana ____ ibhola egcekeni.", o: ["udlala", "uzodlala", "badlala", "ngidlala"], a: 0, cat: "tense", band: "g12", many: true },
    { s: "Izingane ____ ukudla.", o: ["zidla", "zizodla", "idla", "ngidla"], a: 0, cat: "number", band: "g12", many: true },
  ],
};

async function pilot() {
  const report = {};
  for (const lang of ["ru", "zu"]) {
    const raw = await ask(`${lang}-pilot-gen-3`, lang, "gen", genPrompt(lang, BANDS, 3), GEN_MODEL, GEN_EFFORT);
    const { out, dropped } = cleanForms(lang, BANDS, raw);
    const items = [...out, ...PLANTED[lang]];
    // Pilot 1 (2026-12-26) set gpt-5.4-mini (medium) against gpt-5.4 (low): mini cost more (9k reasoning
    // tokens) and missed 2 of the 3 planted Russian items. Pilot 2: gpt-5.4 low against medium.
    const [ma, ea] = (flag("pilot-a") ?? "gpt-5.4:low").split(":"), [mb, eb] = (flag("pilot-b") ?? "gpt-5.4:medium").split(":");
    const a = await solve(lang, items, ma, ea, "-pilot");
    const b = await solve(lang, items, mb, eb, "-pilot");
    report[lang] = { given: raw?.items?.length ?? 0, code: out.length, codeDropped: dropped };
    console.log(`\n== ${lang}: written ${raw?.items?.length}, through code ${out.length}${dropped.length ? `, dropped ${dropped.join(" | ")}` : ""}`);
    items.forEach((it, i) => {
      const va = a.verdicts[i], vb = b.verdicts[i];
      const f = (v) => (v ? `${JSON.stringify(v.fit)} ${v.same ? "same" : "NOT-same"} ${v.cat} ${v.ok ? "ok" : "NOT-ok"}` : "none");
      console.log(`${it.many ? "PLANTED " : ""}${it.band} ${it.cat} | ${it.s} | ${it.o.map((y, j) => (j === it.a ? `[${y}]` : y)).join(" ")}\n   A ${ma}/${ea}: ${f(va)}\n   B ${mb}/${eb}: ${f(vb)}`);
    });
    console.log(`kept by A ${a.kept.filter((x) => !x.many).length}, by B ${b.kept.filter((x) => !x.many).length} of ${out.length}; planted kept by A ${a.kept.filter((x) => x.many).length}, by B ${b.kept.filter((x) => x.many).length}`);
    for (const d of a.dropped) console.log(`   A dropped ${d}`);
  }
  // the ledger of the pilot, per call
  const rows = fs.readFileSync(LEDGER, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  for (const r of rows) console.log(`${r.lang} ${r.kind} ${r.model}/${r.effort}: in ${r.tin} (cached ${r.cached}), out ${r.tout} (reasoning ${r.reason}), $${r.cost?.toFixed(4)}`);
  console.log(`ledger total $${ledgerSum().toFixed(4)}`);
}

// ─── Main ────────────────────────────────────────────────────────────

/** Every bank file parses and every item has the shape; counts by band and category; the manifest matches. */
function verify() {
  const man = readManifest();
  let bad = 0;
  const fail = (m) => { bad++; console.log(`  FAIL ${m}`); };
  const he = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "lib", "play-content", "forms-he.json"), "utf8"));
  const langs = ["he", ...Object.keys(LANGS), ...Object.keys(SKIP)];
  const rows = [];
  for (const lang of langs) {
    const bank = lang === "he" ? he : readBank(lang);
    if (!bank) { if (man[lang]) fail(`${lang}: in the manifest, no bank file`); continue; }
    if (lang !== "he" && !man[lang]) fail(`${lang}: a bank file not in the manifest`);
    const cats = lang === "he" ? ["זמן", "מספר", "מין", "גוף"] : CATS[lang] ?? [];
    const pos = [0, 0, 0, 0];
    const seen = new Set();
    bank.forEach((x, i) => {
      const at = `${lang}[${i}]`;
      if (typeof x?.s !== "string" || x.s.split("____").length !== 2) fail(`${at}: blank`);
      else if (/^[\s¿¡"'«„“(「]*____/.test(x.s)) fail(`${at}: blank first`);
      if (!Array.isArray(x?.o) || x.o.length !== 4 || x.o.some((y) => typeof y !== "string" || !y) || new Set(x.o).size !== 4) fail(`${at}: options`);
      if (!Number.isInteger(x?.a) || x.a < 0 || x.a > 3) fail(`${at}: answer`); else pos[x.a]++;
      if (!cats.includes(x?.cat)) fail(`${at}: cat ${x?.cat}`);
      if (!BANDS.includes(x?.band)) fail(`${at}: band ${x?.band}`);
      if (lang !== "he" && DASH.test([x.s, ...(x.o ?? [])].join(" "))) fail(`${at}: dash`);
      if (seen.has(x.s)) fail(`${at}: sentence twice`);
      seen.add(x.s);
    });
    if (lang !== "he") {
      const row = man[lang];
      if (row && row.n !== bank.length) fail(`${lang}: manifest n ${row.n}, bank ${bank.length}`);
      if (lang !== "en" && row) {
        for (const k of ["title", "desc", "prompt", "loading"]) if (!row[k] || DASH.test(row[k])) fail(`${lang}: copy ${k}`);
        for (const c of row.cats) if (!row.names?.[c] || !row.notes?.[c] || DASH.test(row.names[c] + row.notes[c])) fail(`${lang}: copy of ${c}`);
      }
      if (!bankOk(bank)) fail(`${lang}: under the minimum`);
    }
    const by = (b) => {
      const k = bank.filter((x) => x.band === b);
      const c = {};
      for (const x of k) c[x.cat] = (c[x.cat] ?? 0) + 1;
      return `${b} ${k.length} (${Object.entries(c).map(([q, m]) => `${q} ${m}`).join(" ")})`;
    };
    rows.push(`${lang.padEnd(4)} ${String(bank.length).padStart(3)}  ${BANDS.map(by).join(" | ")}  answer at ${pos.join("/")}`);
  }
  console.log(rows.join("\n"));
  console.log(`no bank: ${Object.keys(LANGS).filter((l) => !readBank(l)).concat(Object.keys(SKIP)).join(" ")}`);
  console.log(bad ? `${bad} problems` : "all banks pass");
  process.exit(bad ? 1 : 0);
}

const arg = argv[0];
if (arg === "manifest") { writeManifest(); process.exit(0); }
if (arg === "verify") verify();
if (arg === "reshuffle") {
  // the answers of the banks written before placeAnswers (2026-12-26), placed evenly; no calls
  for (const lang of Object.keys(LANGS)) { const b = readBank(lang); if (b) { writeBank(lang, b); console.log(`${lang}: placed`); } }
  process.exit(0);
}
const before = ledgerSum();
try {
  if (arg === "pilot") await pilot();
  else if (arg === "copy") await buildCopy(argv.includes("--force"));
  else if (arg === "topup") {
    const specs = (argv[1] ?? "").split(",").filter(Boolean).map((x) => { const [l, n, c] = x.split(":"); return { l, n: Number(n), only: c ? c.split("+") : undefined }; });
    if (!specs.length || specs.some((x) => !LANGS[x.l] || !(x.n > 0) || (x.only && x.only.some((c) => !CATS[x.l].includes(c))))) {
      console.error("topup <lang>:<items a band>[:<cat>+<cat>],...  for example topup es:8:tense,fa:10");
      process.exit(1);
    }
    const queue = [...specs];
    let stopped = false;
    await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
      while (queue.length && !stopped) {
        const x = queue.shift();
        try { await topupLang(x.l, x.n, x.only); } catch (e) {
          if (e instanceof BudgetError) { stopped = true; console.error(`${e.message}; not started: ${[x, ...queue].map((y) => y.l).join(" ")}`); queue.length = 0; }
          else console.error(`${x.l}: FAILED ${e.message}`);
        }
      }
    }));
    writeManifest();
  } else {
    const force = argv.includes("--force");
    const list = arg === "all" ? ORDER : (arg ?? "").split(",").filter(Boolean);
    if (!list.length || list.some((l) => !LANGS[l])) {
      console.error(`languages: ${Object.keys(LANGS).join(" ")} | all | copy | manifest | pilot (no bank: ${Object.keys(SKIP).join(" ")})`);
      process.exit(1);
    }
    const queue = [...list];
    let stopped = false;
    await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
      while (queue.length && !stopped) {
        const l = queue.shift();
        try { await buildLang(l, force); } catch (e) {
          if (e instanceof BudgetError) { stopped = true; console.error(`${e.message}; not started: ${[l, ...queue].join(" ")}`); queue.length = 0; }
          else console.error(`${l}: FAILED ${e.message}`);
        }
      }
    }));
    writeManifest();
  }
} catch (e) {
  console.error(e instanceof BudgetError ? `STOPPED: ${e.message}` : e);
}
console.log(`this run: $${spentRun.toFixed(4)} measured, $${lostRun.toFixed(2)} counted for failed calls; ledger total $${ledgerSum().toFixed(4)} (was $${before.toFixed(4)})`);
