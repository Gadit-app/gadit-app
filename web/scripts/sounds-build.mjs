#!/usr/bin/env node
/**
 * The sound games' picture bank in every UI language beyond Hebrew (Gadi
 * 2026-12-24: every game in every language, words AND interface in the
 * child's own language). Hebrew keeps its hand-checked bank
 * (src/lib/play-content/sounds-he.json); this writes, per language:
 *
 *   web/public/play-content/<lang>/sounds.json
 *   { lang, modes: ["first","last","rhyme","count"], words: SoundWord[] }
 *
 * loaded by lib/play-content/sounds-remote.ts (ensureSounds / hasSounds) for
 * the sound games, "Odd one out" and "Guide words".
 *
 * The pictures are the Hebrew bank's own: every word keeps its English
 * picture key (`en`), so the house-style pictures already drawn are used.
 * The model names each picture in the language and gives its sounds
 * explicitly (IPA): the first sound with the letters that write it, the last
 * sound with its letters, the rhyme with its letters, and the syllables.
 * Checked in code, and a bad part is dropped (a bad word altogether):
 *   - the word: the language's script, one word, no dash, no duplicate;
 *   - the syllables joined back give the word (Russian, Ukrainian and Turkish:
 *     as many syllables as vowel letters);
 *   - the word starts with the letters of its first sound and ends with the
 *     letters of its last sound and of its rhyme (Hindi, Bengali, Amharic,
 *     Thai: the letters stand inside the first or last syllable);
 *   - in the languages written as they sound, rhyming words also share the
 *     rhyme's spelling;
 *   - every rhyme group goes through a second, small call that keeps only the
 *     words that really rhyme;
 *   - Arabic syllables are counted from the word's tashkeel (checked: without
 *     it, it gives the word exactly); Persian, written without short vowels
 *     and with nothing to check against, plays no "how many syllables".
 * A match shares the exact sound; the two pictures set against it must not
 * share even the rough one (no soft or long mark; in languages whose vowels
 * reduce, any vowel), so a child never hears two right answers.
 * Japanese, Korean and Chinese are computed in code instead: the model gives
 * only the kana, the hangul, or the characters with pinyin.
 *   ja: the first and last mora, mora count (no rhyme)
 *   ko: the first and last syllable, syllable count (no rhyme)
 *   zh: the first sound (pinyin initial), the rhyme (the final, by the
 *       traditional thirteen rhyme classes), syllable count (no last sound)
 * A game whose part has too few playable words in a language is left out of
 * `modes`, and the screen does not offer it.
 *
 * Usage (from web/):
 *   node scripts/sounds-build.mjs ru            one language (measure first)
 *   node scripts/sounds-build.mjs all           every missing language, 4 at a time
 *   node scripts/sounds-build.mjs all --force   rebuild existing files
 *   --cap=<dollars>                             stop starting languages past this spend (default 20)
 *   --raw=<dir>                                 keep the model's answers there and re-read them (--fresh asks again)
 * Prints tokens and the cost per language (gpt-5.4 $2.5 in / $15 out per
 * million). Uses OPENAI_API_KEY from web/.env.local, never printed.
 */
import fs from "node:fs";
import https from "node:https";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const env = fs.readFileSync(path.join(ROOT, ".env.local"), "utf8");
const KEY = (env.match(/^OPENAI_API_KEY=(.*)$/m)?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
if (!KEY) { console.error("OPENAI_API_KEY missing in web/.env.local"); process.exit(1); }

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
  th: "Thai", ko: "Hangul", ja: "Kana", "zh-CN": "Han", "zh-TW": "Han",
};
const KIND = { ja: "ja", ko: "ko", "zh-CN": "zh", "zh-TW": "zh" };
/** Scripts where a sound's letters stand inside a syllable, not always at the word's edge (vowel signs before the consonant). */
const INSIDE = new Set(["hi", "bn", "am", "th"]);
/** One vowel letter per syllable. */
const VOWELS = { ru: /[аеёиоуыэюя]/giu, uk: /[аеєиіїоуюя]/giu, tr: /[aeıioöuü]/giu };
/** Written as they sound: rhyming words share the rhyme's spelling too. */
const SAME_SPELL = new Set(["es", "it", "pt", "cs", "sk", "pl", "hu", "tr", "id", "sw", "fil", "zu", "xh", "ss", "nr", "nso", "tn", "st", "ts", "ve", "af", "de", "nl", "vi"]);
/** Few, pure vowels, written as they sound: two different vowels never sound alike to a child. */
const PURE_VOWELS = new Set(["es", "it", "el", "sw", "zu", "xh", "ss", "nr", "nso", "tn", "st", "ts", "ve", "fil", "id", "tr", "hu", "cs", "sk", "pl", "am", "th", "vi", "hi", "bn", "ar", "fa"]);
/** Pictures of the Hebrew bank that are not a thing a child names from a picture in another language. */
const SKIP_EN = new Set(["Hebrew", "English", "word", "letter", "answer", "story", "lesson", "sentence", "test", "work", "trip", "game", "sport", "team", "color", "light", "dark"]);
/** What a picture shows, where the English key alone is ambiguous. */
const GLOSS = {
  orange: "the colour orange", "orange fruit": "an orange (the fruit)", board: "the classroom board", class: "a classroom",
  spring: "the season spring", seller: "a shopkeeper", yard: "the schoolyard", mouse: "the animal", star: "a star in the sky",
  gold: "the colour gold", sunny: "sunny weather (adjective)", cloudy: "cloudy weather (adjective)", soil: "earth, soil",
  heart: "a heart", pen: "a pen for writing", fire: "fire, flames", twins: "twins (two children)", party: "a birthday party",
  gift: "a present", movie: "a film at the cinema", principal: "the school principal", student: "a pupil",
  dictionary: "a dictionary (book)", map: "a map", music: "music (notes)", plant: "a plant in a pot", wing: "a bird's wing",
  ticket: "a ticket", "traffic light": "a traffic light", game: "a board game", vegetables: "vegetables", fruit: "fruit",
  clothes: "clothes", family: "a family", parents: "parents", body: "the body", animal: "an animal", schoolbag: "a school bag",
};

const BANK = JSON.parse(fs.readFileSync(path.join(ROOT, "src/lib/play-content/sounds-he.json"), "utf8")).filter((x) => !SKIP_EN.has(x.en));
const DASH = /[—–]/;

/** Through node:https, which has no time limit (Node's fetch gives up after 300 s without a byte). */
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

/** A guess of what a call costs when it failed without usage (the budget counts it). */
const EST_FAIL = 0.35;
let spent = 0;
const LEDGER = process.argv.find((a) => a.startsWith("--ledger="))?.slice(9) ?? null;
async function call(content) {
  let r;
  try {
    r = await post({ model: "gpt-5.4", reasoning_effort: "medium", response_format: { type: "json_object" }, messages: [{ role: "user", content }] });
  } catch (e) { spent += EST_FAIL; throw e; }
  if (r.status !== 200) { spent += r.status >= 500 ? EST_FAIL : 0; throw new Error(`HTTP ${r.status} ${r.text.slice(0, 200)}`); }
  const j = JSON.parse(r.text);
  const u = j.usage ?? {};
  const cost = ((u.prompt_tokens ?? 0) * 2.5 + (u.completion_tokens ?? 0) * 15) / 1e6;
  spent += cost;
  // Every paid call on one line of the ledger (--ledger=<file>), so the spend survives a lost console.
  if (LEDGER) fs.appendFileSync(LEDGER, JSON.stringify({ at: new Date().toISOString(), script: path.basename(process.argv[1]), tin: u.prompt_tokens ?? 0, tout: u.completion_tokens ?? 0, cost }) + "\n");
  return { data: JSON.parse(j.choices[0].message.content), tin: u.prompt_tokens ?? 0, tout: u.completion_tokens ?? 0, cost };
}

const pictureList = () => BANK.map((x, i) => `${i + 1}. ${x.en}${GLOSS[x.en] ? ` (${GLOSS[x.en]})` : ""}`).join("\n");

function prompt(lang) {
  const name = LANGS[lang];
  const kind = KIND[lang] ?? "gen";
  const head = `You prepare the word bank of a listening game for children aged 5 to 8 whose home language is ${name}. The child sees a picture and hears its word.

For each numbered picture below, give the ${name} word a young child would say for it: one everyday word in its dictionary form (singular, no article, no classifier), the most common spelling. Child-friendly and neutral. If ${name} has no simple everyday word for the picture, or the word would be a phrase, give null for that picture. Never use the dash characters "—" or "–".`;
  if (kind === "ja") {
    return `${head}

Write each word in kana as a Japanese picture book for small children writes it: hiragana, or katakana for loanwords (バナナ, ボール). No kanji, no spaces.

Pictures:
${pictureList()}

Answer with JSON only: {"items":[{"i":1,"w":"ねこ"}]} (one entry per picture number, "w" null when there is no good word).`;
  }
  if (kind === "ko") {
    return `${head}

Write each word in hangul only (no hanja, no spaces).

Pictures:
${pictureList()}

Answer with JSON only: {"items":[{"i":1,"w":"고양이"}]} (one entry per picture number, "w" null when there is no good word).`;
  }
  if (kind === "zh") {
    return `${head}

Write each word in ${lang === "zh-TW" ? "Traditional" : "Simplified"} Chinese characters (no spaces), the way a child says it (猫, 苹果, 小狗 is fine where children say it so), and its Mandarin pinyin with tone numbers, one syllable per character, separated by spaces, using "v" for ü (lv4, nv3). Use the reading of the word as said in ${lang === "zh-TW" ? "Taiwan" : "mainland China"}; a neutral tone is 5.

Pictures:
${pictureList()}

Answer with JSON only: {"items":[{"i":1,"w":"小猫","p":"xiao3 mao1"}]} (one entry per picture number, "w" null when there is no good word).`;
  }
  const extra = [];
  if (lang === "ar") extra.push(`- "v": the same word with full tashkeel as in a children's book, in pausal form (no case ending on the last letter). Removing the tashkeel must give "w" exactly. The sounds below are of this pausal form (a final taa marbuta is said "a").`);
  if (lang === "vi") extra.push(`- A word may be two syllables written with a space ("máy bay"); in "s" separate its syllables with "-" instead of the space.`);
  if (lang === "de") extra.push(`- Nouns keep their capital letter. Final devoicing counts ("Hund" ends with the sound t).`);
  if (lang === "ru" || lang === "uk") extra.push(`- Soft and hard consonants are different sounds (write the soft one with ʲ). A first "е, ё, ю, я${lang === "uk" ? ", є, ї" : ""}" starts with the sound j.`);
  if (lang === "hi" || lang === "bn") extra.push(`- Say the word as it is spoken, with the silent inherent vowel dropped at the end (कमल ends with the sound l).`);
  if (lang === "th") extra.push(`- A Thai rhyme (คำคล้องจอง) is the same vowel and final sound of the last syllable, whatever the tone.`);
  if (lang === "am") extra.push(`- Syllables are spoken syllables (a sixth-order fidel without a vowel closes the syllable before it where it is said so).`);
  return `${head}

Then describe how the word SOUNDS when said aloud in standard ${name}, as a teacher of reading would analyse it:
- "s": the word split into its spoken syllables, separated by "-"; the pieces joined back must give the word exactly, letter for letter.
- "f": the first sound (one phoneme, in IPA), and "fl": the letter or letters at the start of the word that write that sound.
- "l": the last sound that is heard (one phoneme, in IPA), and "ll": the letters at the end of the word that write it (with any silent letters after it).
- "r": the rhyme, from the vowel of the stressed syllable (for languages with no stress: the last syllable's vowel) to the end, in IPA without stress marks; and "rl": the letters at the end of the word that write that rhyme.
${extra.join("\n")}
Use null for a part you are not sure of.

Pictures:
${pictureList()}

Answer with JSON only: {"items":[{"i":1,"w":"...","s":"...","f":"...","fl":"...","l":"...","ll":"...","r":"...","rl":"..."${lang === "ar" ? ',"v":"..."' : ""}}]} (one entry per picture number; "w" null when there is no good word).`;
}

// ─── Checks ──────────────────────────────────────────────────────
const nfc = (s) => (typeof s === "string" ? s.normalize("NFC").trim() : "");
const low = (s) => s.toLocaleLowerCase();
const ipa = (s) => nfc(s).replace(/[ˈˌ.\u0361\u035C/[\]\s]/g, "");
const wordRe = (lang) => {
  const s = SCRIPT[lang] ?? "Latin";
  if (s === "Kana") return /^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u;
  if (s === "Latin") return lang === "vi" ? /^[\p{Script=Latin}]+( [\p{Script=Latin}]+)?$/u : /^[\p{Script=Latin}]+(['’][\p{Script=Latin}]+)*$/u;
  if (s === "Arabic") return /^[\u0621-\u063A\u0641-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC\u0629\u0622\u0623\u0625\u0624\u0626]+$/u;
  return new RegExp(`^\\p{Script=${s}}+$`, "u");
};
const HARAKAT = /[\u064B-\u0652\u0670\u0640]/g;
/** A sound without its marks (soft, aspirated, long, nasal): the rough sound a young child hears. */
const rough = (s) => s.normalize("NFD").replace(/[ʲʰːˑʷˠˀ̃\u0300-\u036F]/gu, "").normalize("NFC");
/** Only vowels (IPA). */
const isVowel = (s) => /^[aeiouyæɑɒɐəɛɜɪɨɔɵœøʉʊʌɯɤɘɞʏ]+$/u.test(rough(s));
/** The spoken syllables of a fully vowelled Arabic word, or null when a letter lacks its vowel sign. */
function arabicSyllables(v) {
  const VOWEL = /[\u064E\u064F\u0650]/; // fatha, damma, kasra
  const MARK = /[\u064B-\u0652\u0670]/;
  const units = [];
  for (const ch of [...v]) { if (MARK.test(ch) && units.length) units[units.length - 1] += ch; else units.push(ch); }
  const out = [];
  units.forEach((u, i) => {
    const opens = VOWEL.test(u) || (u[0] === "\u0622" && i === 0);
    if (opens || !out.length) out.push(u); else out[out.length - 1] += u;
  });
  // Every letter that carries no vowel must be a long vowel, a closing consonant (sukun), or the final letter.
  const bare = units.filter((u, i) => !VOWEL.test(u) && !/[\u0652\u0651]/.test(u) && !"اويىةآ".includes(u[0]) && i !== units.length - 1);
  if (bare.length || !VOWEL.test(units[0]) && units[0][0] !== "\u0622") return null;
  return out;
}
/** Vietnamese tone marks off (the vowel letters keep their own marks). */
const noTone = (s) => s.normalize("NFD").replace(/[\u0300\u0301\u0303\u0309\u0323]/g, "").normalize("NFC");

// ─── Japanese: morae, computed ───────────────────────────────────
const SMALL = new Set([..."ゃゅょぁぃぅぇぉゎ"]);
const toHira = (s) => [...s].map((c) => { const n = c.codePointAt(0); return n >= 0x30a1 && n <= 0x30f6 ? String.fromCodePoint(n - 0x60) : c; }).join("");
const GOJUON = "あいうえおかきくけこがぎぐげごさしすせそざじずぜぞたちつてとだぢづでどなにぬねのはひふへほばびぶべぼぱぴぷぺぽまみむめもや_ゆ_よらりるれろわ___を";
const ROWS = ["", "k", "g", "s", "z", "t", "d", "n", "h", "b", "p", "m", "y", "r", "w"];
const VOW = "aiueo";
/** The morae of a kana word as written (アパート: ア パ ー ト); compare them through toHira. */
function morae(w) {
  const out = [];
  for (const c of [...w]) {
    if (SMALL.has(toHira(c)) && out.length) out[out.length - 1] += c;
    else out.push(c);
  }
  return out;
}
/** The consonant row and the vowel of a mora (しゃ: row s, vowel a). */
function moraParts(m) {
  const base = m[0];
  if (base === "ん") return { row: "n", vowel: "n" };
  const i = GOJUON.indexOf(base);
  if (i < 0) return null;
  const small = { "ゃ": "a", "ゅ": "u", "ょ": "o", "ぁ": "a", "ぃ": "i", "ぅ": "u", "ぇ": "e", "ぉ": "o", "ゎ": "a" }[m[1]];
  return { row: ROWS[Math.floor(i / 5)], vowel: small ?? VOW[i % 5] };
}
function jaWord(item, x) {
  const w = nfc(x.w);
  if (!wordRe("ja").test(w)) return [null, "script"];
  const shown = morae(w);
  const ms = shown.map(toHira);
  if (ms.length < 1 || ms.length > 7 || ms[0] === "ー" || ms[0] === "っ" || ms[0] === "ん") return [null, "shape"];
  const f = moraParts(ms[0]);
  const lastM = ms[ms.length - 1];
  const l = lastM === "ー" || lastM === "っ" ? null : moraParts(lastM);
  return [{ ...item, w, nq: w, fcv: f ? ms[0] : null, first: f ? f.row || "vowel" : null, lvc: l ? lastM : null, last: l ? l.vowel : null, rhyme: null, syl: ms.length, sy: shown }, null];
}

// ─── Korean: syllable blocks, computed ───────────────────────────
function koWord(item, x) {
  const w = nfc(x.w);
  if (!/^[\uAC00-\uD7A3]+$/u.test(w)) return [null, "script"];
  const sy = [...w];
  if (sy.length > 6) return [null, "shape"];
  const parts = (c) => { const n = c.codePointAt(0) - 0xac00; return { ini: Math.floor(n / 588), vf: n % 588 }; };
  const a = parts(sy[0]), z = parts(sy[sy.length - 1]);
  return [{ ...item, w, nq: w, fcv: sy[0], first: `i${a.ini}`, lvc: sy[sy.length - 1], last: `v${z.vf}`, rhyme: null, syl: sy.length, sy }, null];
}

// ─── Chinese: pinyin, computed ───────────────────────────────────
const INITIALS = ["zh", "ch", "sh", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x", "r", "z", "c", "s"];
/** The thirteen traditional rhyme classes (十三辙), by final without its medial. */
const CLASS = {
  a: "a", ia: "a", ua: "a", o: "o", uo: "o", e: "o", ie: "ie", ve: "ie", i: "i", v: "i", u: "u", ai: "ai", uai: "ai",
  ei: "ei", uei: "ei", ao: "ao", iao: "ao", ou: "ou", iou: "ou", an: "an", ian: "an", uan: "an", van: "an",
  en: "en", in: "en", uen: "en", vn: "en", ang: "ang", iang: "ang", uang: "ang", eng: "eng", ing: "eng", ueng: "eng", ong: "eng", iong: "eng",
};
function finalOf(syl) {
  let s = syl.toLowerCase().replace(/[1-5]$/, "").replace(/u:|ü/g, "v");
  if (!/^[a-z]+$/.test(s)) return null;
  let ini = INITIALS.find((x) => s.startsWith(x)) ?? "";
  let fin = s.slice(ini.length);
  if (!ini && s.startsWith("y")) { fin = s.slice(1); fin = fin.startsWith("u") ? "v" + fin.slice(1) : fin.startsWith("i") ? fin : "i" + fin; ini = "y"; }
  else if (!ini && s.startsWith("w")) { fin = s.slice(1); fin = fin.startsWith("u") ? fin : "u" + fin; ini = "w"; }
  if (["j", "q", "x"].includes(ini) && fin.startsWith("u")) fin = "v" + fin.slice(1);
  if (fin === "iu") fin = "iou"; else if (fin === "ui") fin = "uei"; else if (fin === "un") fin = ini === "j" || ini === "q" || ini === "x" || ini === "y" ? "vn" : "uen";
  if (fin === "i" && ["zh", "ch", "sh", "r", "z", "c", "s"].includes(ini)) fin = "-i";
  if (fin === "ue") fin = "ve";
  return { ini, fin };
}
function zhWord(item, x) {
  const w = nfc(x.w);
  if (!/^\p{Script=Han}+$/u.test(w)) return [null, "script"];
  const ps = nfc(x.p).split(/\s+/).filter(Boolean);
  const chars = [...w];
  if (chars.length > 4 || ps.length !== chars.length) return [null, "pinyin"];
  const parts = ps.map(finalOf);
  if (parts.some((p) => !p)) return [null, "pinyin"];
  const a = parts[0], z = parts[parts.length - 1];
  const first = a.ini && a.ini !== "y" && a.ini !== "w" ? a.ini : null;
  // No rhyme on a neutral last syllable (哥哥, 桌子) or on the colour ending 色 (红色 and 蓝色 share a character, not a rhyme).
  const lastChar = chars[chars.length - 1];
  const rh = /5$/.test(ps[ps.length - 1]) || lastChar === "色" ? null : CLASS[z.fin] ?? null;
  return [{ ...item, w, nq: w, fcv: first, first, lvc: null, last: rh, rhyme: rh, syl: chars.length, sy: chars, py: ps.join(" ") }, null];
}

// ─── Every other language: the model's sounds, checked ───────────
function genWord(lang, item, x) {
  const w = nfc(x.w);
  if (!w || DASH.test(w) || !wordRe(lang).test(w) || [...w].length > 18) return [null, "script"];
  const syl = nfc(x.s).split("-").map((p) => p.trim()).filter(Boolean);
  const flat = (s) => low(lang === "vi" ? s.replace(/ /g, "") : s).replace(/['’]/g, "");
  if (!syl.length || flat(syl.join("")) !== flat(w)) return [null, "syllables"];
  if (VOWELS[lang] && (w.match(VOWELS[lang]) ?? []).length !== syl.length) return [null, "syllables vs vowels"];
  let nq = w;
  if (lang === "ar") {
    const v = nfc(x.v);
    if (v && v.replace(HARAKAT, "") === w) nq = v;
  }
  const lw = low(w), inside = INSIDE.has(lang);
  const starts = (letters) => letters && (inside ? low(syl[0]).includes(low(letters)) : lw.startsWith(low(letters)));
  const ends = (letters) => letters && (inside ? low(syl[syl.length - 1]).includes(low(letters)) || lw.endsWith(low(letters)) : lw.endsWith(low(letters)));
  const f = ipa(x.f), l = ipa(x.l), r = ipa(x.r);
  const fl = nfc(x.fl), ll = nfc(x.ll);
  const okF = f && [...f].length <= 4 && starts(fl);
  const okL = l && [...l].length <= 4 && ends(ll);
  // The match shares the exact sound (`fcv`, `lvc`); the pictures set against it must not share even the
  // rough sound (`first`, `last`): мама is never set against медведь (m and mʲ), and a word that opens with
  // a vowel only against words that open with a consonant (окно [ɐ] and озеро [o] look alike to a child).
  // A vowel's match also shares its letter (окно with огонь, not with апельсин).
  // Where vowels are few and pure (Spanish, isiZulu) a vowel is told from another vowel; where they reduce
  // (Russian мама [ə] next to сестра [a], German Wasser [ɐ] next to Oma [a]) every vowel counts as alike.
  const fVowel = okF && isVowel(f), lVowel = okL && isVowel(l);
  const roughV = (s) => (PURE_VOWELS.has(lang) ? rough(s) : "V");
  const fcv = okF ? (fVowel ? `${f}|${low(fl)}` : f) : null;
  const first = okF ? (fVowel ? roughV(f) : rough(f)) : null;
  const lvc = okL ? (lVowel ? `${l}|${low(ll)}` : l) : null;
  const last = okL ? (lVowel ? roughV(l) : rough(l)) : null;
  let rhyme = null;
  if (r && [...r].length <= 8) {
    const rl = nfc(x.rl);
    if (lang === "th") rhyme = r;
    else if (rl && ends(rl) && [...rl].length < [...w].length + 1) rhyme = SAME_SPELL.has(lang) ? `${r}|${low(lang === "vi" ? noTone(rl) : rl)}` : r;
    // An open stressed ending (рукА, ногА) is no rhyme by its vowel alone: the consonant before it must match too (рука, доска).
    if (rhyme && isVowel(r)) rhyme = `${rhyme}|${INSIDE.has(lang) ? low(syl[syl.length - 1]) : [...lw].slice(-2).join("")}`;
  }
  // Arabic is written without its short vowels, so its syllables come from the tashkeel instead: a letter with a
  // short vowel opens a syllable (خَ رِي طَة), and without full tashkeel the word sits out "how many syllables".
  if (lang === "ar") {
    const said = nq !== w ? arabicSyllables(nq) : null;
    return [{ ...item, w, nq, fcv, first, lvc, last, rhyme, syl: said ? said.length : null, ...(said ? { sy: said } : {}) }, null];
  }
  // Persian writes no short vowels and gives no tashkeel to check against: it sits out the count.
  if (lang === "fa") return [{ ...item, w, nq, fcv, first, lvc, last, rhyme, syl: null }, null];
  return [{ ...item, w, nq, fcv, first, lvc, last, rhyme, syl: syl.length, sy: syl }, null];
}

function clean(lang, items) {
  const byI = new Map();
  for (const x of Array.isArray(items) ? items : []) if (x && Number.isInteger(x.i)) byI.set(x.i, x);
  const out = [], dropped = [], seen = new Set();
  BANK.forEach((b, k) => {
    const x = byI.get(k + 1);
    if (!x || !x.w) { dropped.push(`${b.en}:none`); return; }
    const item = { en: b.en, topic: b.topic, d: b.d };
    const kind = KIND[lang] ?? "gen";
    const [w, why] = kind === "ja" ? jaWord(item, x) : kind === "ko" ? koWord(item, x) : kind === "zh" ? zhWord(item, x) : genWord(lang, item, x);
    if (!w) { dropped.push(`${b.en}:${why}`); return; }
    if (seen.has(low(w.w))) { dropped.push(`${b.en}:dup`); return; }
    seen.add(low(w.w));
    out.push(w);
  });
  return { out, dropped };
}

/** Rhyme groups for the second check: two words or more, not all with the same first sound. */
function rhymeGroups(words) {
  const g = new Map();
  for (const w of words) if (w.rhyme) g.set(w.rhyme, [...(g.get(w.rhyme) ?? []), w]);
  return [...g.values()].filter((ws) => ws.length >= 2 && new Set(ws.map((w) => w.first)).size >= 2);
}

function verifyPrompt(lang, groups) {
  const name = LANGS[lang];
  return `These groups of ${name} words were found to rhyme, for a children's rhyming game (a child aged 5 to 8 hears two words and decides if they rhyme). A rhyme is the same sounds from the stressed vowel to the end of the word, said in standard ${name}${lang.startsWith("zh") ? " (Mandarin: the same final sound of the last syllable, whatever the tone and the medial; the traditional rhyme of children's songs)" : ""}.

For each group, keep only words that a ${name} kindergarten teacher would happily accept as a clear rhyme with each other (a weak or partial rhyme is not enough). Split a group if it holds two different rhymes; drop a word that rhymes clearly with none of the others. Be strict: when in doubt, leave the word out.

Groups:
${groups.map((ws, i) => `${i + 1}. ${ws.map((w) => w.w).join(", ")}`).join("\n")}

Answer with JSON only: {"groups":[["word","word"]]}`;
}

// ─── Which parts a language can play ─────────────────────────────
// The same rounds as lib/play-content/sounds.ts soundRounds (keep the two in step).
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const keyOf = (w, mode) => (mode === "first" ? w.fcv : mode === "last" ? w.lvc : w.rhyme);
const roughOf = (w, mode) => (mode === "first" ? w.first : w.last);
function rounds(words, mode, count) {
  const used = new Set(), out = [];
  const withKey = words.filter((w) => keyOf(w, mode));
  for (const strict of [true, false]) {
    for (const t of shuffle(withKey)) {
      if (out.length >= count) break;
      if (used.has(t.w)) continue;
      const k = keyOf(t, mode);
      const match = shuffle(withKey).find((m) => m.w !== t.w && (!strict || !used.has(m.w)) && keyOf(m, mode) === k && (mode !== "rhyme" || m.first !== t.first));
      if (!match) continue;
      const others = shuffle(withKey).filter((o) => o.w !== t.w && o.w !== match.w && keyOf(o, mode) !== k && roughOf(o, mode) !== roughOf(t, mode));
      const pick = [];
      for (const o of others) if (pick.length < 2 && !pick.some((p) => roughOf(p, mode) === roughOf(o, mode))) pick.push(o);
      if (pick.length < 2) continue;
      used.add(t.w); used.add(match.w);
      out.push(t);
    }
  }
  return out.length;
}
/** A part ships when 30 sessions out of 30 get their 6 rounds, from at least 4 different sounds. */
function modesOf(words) {
  const modes = [];
  for (const mode of ["first", "last", "rhyme"]) {
    const keys = new Set(words.map((w) => keyOf(w, mode)).filter(Boolean));
    let ok = keys.size >= 4;
    for (let k = 0; k < 30 && ok; k++) ok = rounds(words, mode, 6) >= 6;
    if (ok) modes.push(mode);
  }
  const counts = words.filter((w) => w.syl >= 1 && w.syl <= 4);
  if (counts.length >= 16 && new Set(counts.map((w) => w.syl)).size >= 2) modes.push("count");
  return modes;
}

async function build(lang, force) {
  const dir = path.join(ROOT, "public", "play-content", lang);
  const file = path.join(dir, "sounds.json");
  if (fs.existsSync(file) && !force) { console.log(`${lang}: exists, skip`); return; }
  let tin = 0, tout = 0, cost = 0;
  let res = null;
  // The model's answer is kept (--raw=<dir>), so a change in the checks re-reads it for free.
  const rawFile = RAW ? path.join(RAW, `${lang}.json`) : null;
  if (rawFile && fs.existsSync(rawFile) && !process.argv.includes("--fresh")) res = clean(lang, JSON.parse(fs.readFileSync(rawFile, "utf8")).items);
  for (let a = 0; a < 2 && !res; a++) {
    try {
      const r = await call(prompt(lang));
      tin += r.tin; tout += r.tout; cost += r.cost;
      if (rawFile) { fs.mkdirSync(RAW, { recursive: true }); fs.writeFileSync(rawFile, JSON.stringify(r.data)); }
      res = clean(lang, r.data.items);
      if (res.out.length < 60) { console.error(`${lang}: only ${res.out.length} words kept`); if (a === 0) res = null; }
    } catch (e) { console.error(`${lang} try ${a + 1}: ${e.message}`); }
  }
  if (!res) throw new Error("no bank");
  const words = res.out;
  // Chinese: two words ending in the same character (火车, 汽车) share a word, not a rhyme; one of them keeps the rhyme.
  if (KIND[lang] === "zh") {
    const seenEnd = new Set();
    for (const w of words) {
      if (!w.rhyme) continue;
      const end = `${w.rhyme}|${[...w.w].pop()}`;
      if (seenEnd.has(end)) w.rhyme = `${w.rhyme}#${w.en}`;
      seenEnd.add(end);
    }
  }
  // The second check of the rhymes.
  const groups = rhymeGroups(words);
  let rhymeNote = "";
  if (groups.length) {
    try {
      const r = await call(verifyPrompt(lang, groups));
      tin += r.tin; tout += r.tout; cost += r.cost;
      const keep = new Map();
      (Array.isArray(r.data.groups) ? r.data.groups : []).forEach((g, gi) => {
        if (!Array.isArray(g) || g.length < 2) return;
        for (const x of g) keep.set(nfc(String(x)), `g${gi}`);
      });
      let before = 0, after = 0;
      const orig = new Map(words.map((w) => [w, w.rhyme]));
      for (const ws of groups) for (const w of ws) {
        before++;
        // A word the check kept joins its checked group; any other keeps a rhyme of its own (still a fair "does not rhyme" picture).
        const k = keep.get(w.w);
        if (k && ws.some((o) => o !== w && keep.get(o.w) === k && orig.get(o) === orig.get(w))) { w.rhyme = `${orig.get(w)}#${k}`; after++; }
        else w.rhyme = `${orig.get(w)}#${w.en}`;
      }
      rhymeNote = `, rhymes kept ${after}/${before}`;
    } catch (e) {
      console.error(`${lang}: rhyme check failed (${e.message}), rhymes left out`);
      for (const w of words) w.rhyme = null;
    }
  }
  const modes = modesOf(words);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ lang, modes, words }, null, 0).replace(/\},\{/g, "},\n{") + "\n");
  console.log(`${lang}: wrote ${words.length} words, modes ${modes.join(",") || "none"}${rhymeNote}; dropped ${res.dropped.length}${res.dropped.length ? ` (${res.dropped.slice(0, 14).join(" | ")}${res.dropped.length > 14 ? " ..." : ""})` : ""}; tokens ${tin}/${tout}, ~$${cost.toFixed(3)}`);
}

const arg = process.argv[2];
const force = process.argv.includes("--force");
const cap = Number(process.argv.find((a) => a.startsWith("--cap="))?.slice(6) ?? 20);
const RAW = process.argv.find((a) => a.startsWith("--raw="))?.slice(6) ?? null;
const list = arg === "all" ? Object.keys(LANGS) : (arg ?? "").split(",").filter(Boolean);
if (!list.length || list.some((l) => !LANGS[l])) { console.error(`languages: ${Object.keys(LANGS).join(" ")} | all`); process.exit(1); }
const queue = [...list];
await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
  while (queue.length) {
    if (spent >= cap) { console.error(`budget cap $${cap} reached, stopping (left: ${queue.join(" ")})`); queue.length = 0; return; }
    const l = queue.shift();
    try { await build(l, force); } catch (e) { console.error(`${l}: FAILED ${e.message}`); }
  }
}));
console.log(`TOTAL ~$${spent.toFixed(2)}`);
