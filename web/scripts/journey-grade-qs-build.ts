/**
 * Builds the journey's two checked questions, "odd one out" (lib/journey/odd.ts)
 * and "does this sentence make sense?" (lib/journey/sense.ts), for the grade
 * words of every UI language beyond he/en (public/play-content/<ui>/level-words.json,
 * the cards lvl-grade-<ui>-<band>-<n> of /api/journey). Same design, prompts
 * and checks as the he/en builders (scripts/journey-odd-build.ts and
 * scripts/journey-sense-build.ts), with the companions taken from the word
 * lists themselves, since these words carry no school subject.
 *
 * Only words that buildable() rejects get questions: /api/journey asks every
 * other word "build the word" as its third format and never odd or sense.
 *
 *   odd:   the word, two words of the band's lists (or lower bands, or the
 *          language's play-words) that clearly belong with it and one far word,
 *          chosen by number so every option is the file's own string. A
 *          separate blind call (not told the answer) must name the same odd
 *          word as clear. Kept only then.
 *   sense: good = a natural sentence for a child of the band with the word in
 *          its listed meaning; bad = another word's good sentence with this
 *          word planted in its place. A blind judge rates each sentence alone
 *          (sense, clear, grammar, fit for a child, natural wording for a good
 *          one). Kept only when it matches. Then two more passes over what was
 *          kept: --recheck (a second blind reading that looks for a sensible
 *          reading; a planted sentence it can still read as sensible is dropped)
 *          and --formcheck (the word must stand in its sentence as itself, not
 *          turned into another part of speech or a made-up form).
 *
 * The run of 2026-12-26 (39 languages, 3,126 words, writer and checks gpt-5.4;
 * gpt-5.4-mini was measured and kept only 5 of 20 odd questions and wrote
 * invented isiZulu forms): odd 2,855, sentences that make sense 3,056, planted
 * 2,130, $18.7 with the measure. Order: --measure, the run, --recheck,
 * --formcheck, --write.
 *
 * Kept in Firestore (NEW docs only, marked src: SRC; a doc this script did not
 * write is never touched):
 *   journeyOdd/grade-<ui>-<band>    { qs: [{ w, options, odd }] }
 *   journeySense/grade-<ui>-<band>  { qs: { [word]: { good?, bad? } } }
 *
 * Resumable and idempotent: every answer is saved to a local state file per
 * language (--state=<dir>) the moment it comes back, a word is never asked
 * more than its tries, and the spend of every call is appended to a ledger
 * (<state>/ledger.jsonl). The run stops before any call once the ledger total
 * reaches --cap (dollars, every phase counted).
 *
 * Run from web/:
 *   npx tsx --env-file=.env.local scripts/journey-grade-qs-build.ts --state=<dir> --measure --langs=es,am
 *   npx tsx --env-file=.env.local scripts/journey-grade-qs-build.ts --state=<dir> --cap=24
 *   FIREBASE_SERVICE_ACCOUNT="$(cat <key file>)" npx tsx --env-file=.env.local scripts/journey-grade-qs-build.ts --state=<dir> --write
 * --formcheck asks of every kept sentence whether the word stands in it as itself (see formUnit).
 * --recheck reads every kept sentence once more, blind, leaning the other way (see recheckUnit).
 * --refilter applies the keep rules again to the logged sentences, with no call.
 * Options: --langs=a,b  --model=gpt-5.4 (both writers; or --odd-model= / --sense-model=; the checks always run on gpt-5.4)  --par=8
 */
import fs from "node:fs";
import path from "node:path";
import { gradeWords } from "@/lib/journey/grade-words";
import { buildable } from "@/lib/journey/build";
import { costWithCache } from "@/lib/ai-cost";

const SRC = "journey-grade-qs-build";
const ALL_LANGS = "af am ar bn cs da de el es fa fil fr hi hu id it ja ko nl nr nso pl pt ru sk ss st sw th tn tr ts uk ve vi xh zh-CN zh-TW zu".split(" ");
const BANDS = ["g12", "g34", "g56", "mid", "high"] as const;
type Band = (typeof BANDS)[number];
const GRADE: Record<Band, number> = { g12: 1, g34: 3, g56: 5, mid: 7, high: 10 };
const AGES: Record<Band, string> = {
  g12: "grades 1 to 2 (ages 6 to 8)", g34: "grades 3 to 4 (ages 8 to 10)", g56: "grades 5 to 6 (ages 10 to 12)",
  mid: "grades 7 to 9 (ages 12 to 15)", high: "grades 10 to 12 (ages 15 to 18)",
};
const NAME: Record<string, string> = {
  af: "Afrikaans", am: "Amharic", ar: "Arabic (Modern Standard Arabic, no vowel marks)", bn: "Bengali", cs: "Czech", da: "Danish", de: "German",
  el: "Greek", es: "Spanish", fa: "Persian (Farsi)", fil: "Filipino", fr: "French", hi: "Hindi", hu: "Hungarian", id: "Indonesian",
  it: "Italian", ja: "Japanese", ko: "Korean", nl: "Dutch", nr: "isiNdebele (South African Ndebele)", nso: "Sepedi (Northern Sotho)",
  pl: "Polish", pt: "Portuguese", ru: "Russian", sk: "Slovak", ss: "siSwati", st: "Sesotho (Southern Sotho)", sw: "Swahili", th: "Thai",
  tn: "Setswana", tr: "Turkish", ts: "Xitsonga", uk: "Ukrainian", ve: "Tshivenda", vi: "Vietnamese", xh: "isiXhosa",
  "zh-CN": "Simplified Chinese (Mainland China)", "zh-TW": "Traditional Chinese (Taiwan)", zu: "isiZulu",
};
const SCRIPT_NOTE: Record<string, string> = {
  ja: "Use kanji a child of that grade has learned and hiragana for the rest.",
  "zh-CN": "Use simplified characters only.",
  "zh-TW": "Use traditional characters and Taiwan usage only.",
  ar: "Write without vowel marks.",
};
/** Scripts written without spaces between words. */
const NOSPACE = new Set(["ja", "zh-CN", "zh-TW", "th"]);
/** Languages whose words do not inflect: the word must stand in the sentence exactly as written. */
const EXACT = new Set(["zh-CN", "zh-TW", "vi", "th"]);
const lengthRule = (ui: string) => (ui === "zh-CN" || ui === "zh-TW" || ui === "ja" ? "about 10 to 25 characters" : ui === "th" ? "short, about as long as 7 to 13 English words" : "7 to 13 words");

const CHECK_MODEL = "gpt-5.4";
const TRIES_ODD = 2;
const TRIES_SENSE = 2;
const PER_CALL = 10;

// ---------------------------------------------------------------- arguments
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=").slice(1).join("=");
const flag = (k: string) => process.argv.includes(`--${k}`);
const STATE = arg("state") ?? path.join(process.cwd(), ".journey-grade-qs");
const MEASURE = flag("measure");
const WRITE = flag("write");
const REFILTER = flag("refilter");
const RECHECK = flag("recheck");
const FORMCHECK = flag("formcheck");
const ODD_WRITER = arg("odd-model") ?? arg("model") ?? "gpt-5.4";
const SENSE_WRITER = arg("sense-model") ?? arg("model") ?? "gpt-5.4";
const WRITER = ODD_WRITER === SENSE_WRITER ? ODD_WRITER : `${ODD_WRITER}+${SENSE_WRITER}`;
const CAP = Number(arg("cap") ?? "24");
const PAR = Number(arg("par") ?? "8");
const LANGS = (arg("langs")?.split(",") ?? ALL_LANGS).filter((l) => ALL_LANGS.includes(l));
const PHASE = MEASURE ? `measure-${WRITER}` : "run";
const STATE_DIR = path.join(STATE, MEASURE ? `state-measure-${WRITER}` : "state");
fs.mkdirSync(STATE_DIR, { recursive: true });
const LEDGER = path.join(STATE, "ledger.jsonl");

// ---------------------------------------------------------------- spend
let total = 0;
if (fs.existsSync(LEDGER)) for (const line of fs.readFileSync(LEDGER, "utf8").split("\n")) { try { total += JSON.parse(line).usd || 0; } catch { /* blank line */ } }
const startTotal = total;
class CapReached extends Error {}
class KeyRejected extends Error {}

const KEY = process.env.OPENAI_API_KEY as string;
async function ask(model: string, kind: string, ui: string, band: string, system: string, user: string, maxOut: number, temperature = 0): Promise<Record<string, unknown> | null> {
  for (let t = 0; t < 3; t++) {
    // The hard stop: no call starts once the ledger reaches the cap.
    if (total >= CAP) throw new CapReached(`cap $${CAP} reached ($${total.toFixed(4)})`);
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
        body: JSON.stringify({ model, temperature, max_completion_tokens: maxOut, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
      });
      if (res.status === 401 || res.status === 403) throw new KeyRejected("openai_" + res.status);
      if (!res.ok) { await new Promise((r) => setTimeout(r, 3000 * (t + 1))); continue; }
      const j = (await res.json()) as { choices: Array<{ message: { content: string }; finish_reason?: string }>; usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } } };
      const pin = j.usage?.prompt_tokens ?? 0, cached = j.usage?.prompt_tokens_details?.cached_tokens ?? 0, out = j.usage?.completion_tokens ?? 0;
      const usd = costWithCache(model, pin, cached, out);
      total += usd;
      fs.appendFileSync(LEDGER, JSON.stringify({ at: new Date().toISOString(), phase: PHASE, model, kind, ui, band, prompt_tokens: pin, cached_tokens: cached, completion_tokens: out, finish: j.choices?.[0]?.finish_reason, usd: Number(usd.toFixed(6)) }) + "\n");
      try { return JSON.parse(j.choices[0].message.content) as Record<string, unknown>; } catch { return null; }
    } catch (e) {
      if (e instanceof KeyRejected || e instanceof CapReached) throw e;
      await new Promise((r) => setTimeout(r, 3000 * (t + 1)));
    }
  }
  return null;
}

// ---------------------------------------------------------------- words
type GW = { word: string; meaning: string };
const norm = (s: string) => s.normalize("NFC").trim().toLowerCase();
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const DASH = /[\u2012\u2013\u2014\u2015]/;

function bandWords(ui: string, band: Band): GW[] { return gradeWords(ui, GRADE[band]).map((w) => ({ word: w.word, meaning: w.meaning })); }

function playWords(ui: string): { kids: string[]; adult: string[] } {
  try {
    const f = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public", "play-content", ui, "play-words.json"), "utf8")) as { kids?: Array<{ word?: unknown }>; adult?: Array<{ word?: unknown }> };
    const rows = (v: unknown) => (Array.isArray(v) ? v : []).map((e) => (e && typeof e.word === "string" ? e.word.trim() : "")).filter(Boolean);
    return { kids: rows(f.kids), adult: rows(f.adult) };
  } catch { return { kids: [], adult: [] }; }
}

/** The words an odd-one-out question of this band may use: the band, the bands below it and the play-words. */
function poolOf(ui: string, band: Band): string[] {
  const k = BANDS.indexOf(band);
  const p = playWords(ui);
  const all = [...BANDS.slice(0, k + 1).reverse().flatMap((b) => bandWords(ui, b).map((w) => w.word)), ...p.kids, ...(k >= 3 ? p.adult : [])];
  const seen = new Set<string>(); const out: string[] = [];
  for (const w of all) { const n = norm(w); if (!n || seen.has(n) || DASH.test(w)) continue; seen.add(n); out.push(w); }
  return out;
}

const tokens = (w: string) => norm(w).split(/[\s-]+/).filter((x) => [...x].length > 2);

/** The sentence holds the word (an inflected form in a language that inflects). */
function mentions(ui: string, sentence: string, word: string): boolean {
  const s = norm(sentence), w = norm(word);
  if (s.includes(w)) return true;
  if (EXACT.has(ui)) return false;
  return w.split(/\s+/).every((t) => {
    const L = [...t];
    const k = L.length <= 3 ? Math.max(1, L.length - 1) : Math.ceil(L.length * 0.5);
    for (let i = 0; i + k <= L.length; i++) if (s.includes(L.slice(i, i + k).join(""))) return true;
    return false;
  });
}

// ---------------------------------------------------------------- state
type OddQ = { w: string; options: string[]; odd: string };
type OddRec = { tries: number; q?: OddQ; why?: string };
/** rg / rb: the second blind reading of the kept sentence ("ok", or "no" and the sentence was dropped into dropGood / dropBad). */
type SenseRec = { tg: number; tb: number; good?: string; bad?: string; rg?: "ok" | "no"; rb?: "ok" | "no"; fg?: "ok" | "no"; fb?: "ok" | "no"; dropGood?: string; dropBad?: string };
type Verdict = { sense?: unknown; clear?: unknown; grammar?: unknown; child?: unknown; natural?: unknown; possible?: unknown };
/** Every sentence pair written and what the blind judge said, so the keep rules can be applied again offline (--refilter). */
type SenseLog = { band: Band; host: string; plant: string; good: string; bad: string; g?: Verdict; b?: Verdict };
type LangState = { odd: Partial<Record<Band, Record<string, OddRec>>>; sense: Partial<Record<Band, Record<string, SenseRec>>>; senseLog?: SenseLog[]; oddLog?: Array<{ band: Band; q: OddQ; group: string; pick?: string; clear?: unknown; group2?: string }> };
const states = new Map<string, LangState>();
function stateOf(ui: string): LangState {
  let s = states.get(ui);
  if (!s) {
    const f = path.join(STATE_DIR, `${ui}.json`);
    s = fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, "utf8")) as LangState) : { odd: {}, sense: {} };
    states.set(ui, s);
  }
  return s;
}
// Synchronous: no two workers ever write a file at the same moment.
const save = (ui: string) => fs.writeFileSync(path.join(STATE_DIR, `${ui}.json`), JSON.stringify(stateOf(ui), null, 1));

/** The words of a band that get questions (all of them in a script that cannot be built). */
function eligible(ui: string, band: Band): GW[] {
  const seen = new Set<string>(); const out: GW[] = [];
  for (const w of bandWords(ui, band)) { const n = norm(w.word); if (buildable(w.word) || seen.has(n)) continue; seen.add(n); out.push(w); }
  if (!MEASURE) return out;
  // The measure: the first 10 words of the language, in band order.
  const before = BANDS.slice(0, BANDS.indexOf(band)).reduce((n, b) => n + eligibleAll(ui, b).length, 0);
  return out.slice(0, Math.max(0, 10 - before));
}
function eligibleAll(ui: string, band: Band): GW[] { return bandWords(ui, band).filter((w, i, a) => !buildable(w.word) && a.findIndex((x) => norm(x.word) === norm(w.word)) === i); }

// ---------------------------------------------------------------- odd one out
const ODD_GEN = (ui: string, band: Band, pool: string[]) => `You build "odd one out" questions for a children's vocabulary game in ${NAME[ui]}, for children in ${AGES[band]}.
A question shows four words: the target word, two words that clearly belong together with it, and one word that clearly does not belong.
Choose the three other words ONLY from the numbered list below, by their numbers.
Rules:
- The target and its two companions must share one simple group that a child of that age names at once (for example: all three are words of grammar, all three are shapes, all three are things in a classroom, all three are parts of a plant). Use the target in the meaning given.
- The odd word must come from a far topic and must not fit that group in any reasonable way.
- No second answer: the three must not split into two groups, and the odd word must not share an obvious group with a companion.
- Never pick another form of the target or a word that shares its root, so the spelling does not give the answer away.
- Prefer words a child of that age knows well, and vary the odd words: do not give the same odd word twice in one reply.
- If the list has no two words that clearly belong with the target, return "mates": [] for it.
Return JSON {"items":[{"t":"<target id>","group":"<the shared group, in English>","mates":[<number>,<number>],"odd":<number>}]}.

The list:
${pool.map((w, i) => `${i + 1}. ${w}`).join("\n")}`;

const ODD_CHECK = (ui: string, band: Band) => `You check "odd one out" questions for a children's vocabulary game in ${NAME[ui]}, for children in ${AGES[band]}. Each question has four words: three belong together and one does not. Judge each question alone.
Return JSON {"answers":[{"n":<question number>,"odd":<1 to 4, the place of the word that does not belong>,"group":"<what the other three share, in English>","clear":<true only if a child of that age would see one answer at once and no second word could reasonably be chosen>}]}.
Be strict: if two words could each be the odd one, or the three do not share one clear group, clear is false.`;

async function oddUnit(ui: string, band: Band): Promise<void> {
  const st = stateOf(ui);
  const rec = (st.odd[band] ??= {});
  const words = eligible(ui, band);
  for (let t = 0; t < TRIES_ODD; t++) {
    const open = words.filter((w) => !rec[w.word]?.q && (rec[w.word]?.tries ?? 0) <= t && (rec[w.word]?.tries ?? 0) < TRIES_ODD);
    if (!open.length) continue;
    const pool = t === 0 ? poolOf(ui, band) : shuffle(poolOf(ui, band));
    const sys = ODD_GEN(ui, band, pool);
    for (let i = 0; i < open.length; i += PER_CALL) {
      const part = open.slice(i, i + PER_CALL);
      const gen = await ask(ODD_WRITER, "odd-gen", ui, band, sys, `Targets:\n${part.map((w, k) => `t${k + 1}. ${w.word}: ${w.meaning}`).join("\n")}`, 1500, t === 0 ? 0 : 0.5);
      const cands: Array<{ w: GW; q: OddQ; group: string }> = [];
      const items = (Array.isArray(gen?.items) ? gen!.items : []) as Array<{ t?: unknown; mates?: unknown; odd?: unknown; group?: unknown }>;
      for (const it of items) {
        const k = Number(String(it.t ?? "").replace(/^t/i, "")) - 1;
        const w = part[k];
        if (!w) continue;
        const mates = Array.isArray(it.mates) ? it.mates.map(Number) : [];
        const odd = Number(it.odd);
        const nums = [...mates, odd];
        if (mates.length !== 2 || !nums.every((n) => Number.isInteger(n) && n >= 1 && n <= pool.length)) continue;
        const opts = [w.word, ...nums.map((n) => pool[n - 1])];
        if (new Set(opts.map(norm)).size !== 4 || opts.some((o) => DASH.test(o))) continue;
        if (!NOSPACE.has(ui)) {
          // A shared part of a word would give the answer away (as in the he/en builder).
          const [a, b, c, o] = opts.map(tokens);
          if (b.some((x) => a.includes(x)) || c.some((x) => a.includes(x)) || o.some((x) => [...a, ...b, ...c].includes(x))) continue;
        }
        cands.push({ w, q: { w: w.word, options: shuffle(opts), odd: pool[odd - 1] }, group: String(it.group ?? "") });
      }
      // Asked once more only if this try found nothing for it.
      for (const w of part) { const r = (rec[w.word] ??= { tries: 0 }); r.tries = t + 1; }
      save(ui);
      if (cands.length) {
        const chk = await ask(CHECK_MODEL, "odd-check", ui, band, ODD_CHECK(ui, band), cands.map((c, k) => `${k + 1}. ${c.q.options.join(" | ")}`).join("\n"), 1200);
        const ans = (Array.isArray(chk?.answers) ? chk!.answers : []) as Array<{ n?: unknown; odd?: unknown; clear?: unknown; group?: unknown }>;
        for (const a of ans) {
          const c = cands[Number(a.n) - 1];
          if (!c) continue;
          const pick = c.q.options[Number(a.odd) - 1];
          (st.oddLog ??= []).push({ band, q: c.q, group: c.group, pick, clear: a.clear, group2: String(a.group ?? "") });
          if (pick === c.q.odd && a.clear === true) { rec[c.w.word].q = c.q; rec[c.w.word].why = `${c.group} / ${String(a.group ?? "")}`; }
        }
      }
      save(ui);
    }
  }
}

// ---------------------------------------------------------------- sense
const SENSE_WRITE = (ui: string, band: Band) => `You write questions for a children's vocabulary game, for children in ${AGES[band]}, in ${NAME[ui]}. Write as a native speaker writes for children of that age: natural, simple and correct, never a translation from English. ${SCRIPT_NOTE[ui] ?? ""}
Each item has a "host" word with its meaning and a "plant" word with its meaning.
1. "good": one natural sentence, ${lengthRule(ui)}, in simple language a child of that age reads easily, in which the host word is used correctly in its given meaning. The sentence must depend on the host: with another word in its place it would stop making sense. Use the host itself, exactly as written whenever the grammar allows, otherwise with the smallest change the grammar needs. Never explain the word.
2. "bad": the SAME sentence with the host replaced by the plant word, changing nothing else except the inflection and agreement the grammar needs. The result must be fully grammatical, read like a normal sentence, and make no sense to someone who knows what the plant word means. It must not be funny by itself, not scary and not rude. Never turn a noun into a verb or invent a word form. If the plant cannot stand in that place grammatically, write a different "good" sentence in which it can; if none works, return "bad": "".
Use no dashes.
Return JSON: {"items":[{"i":number,"good":string,"bad":string}]}.`;
const SENSE_JUDGE = (ui: string) => `You judge single sentences in ${NAME[ui]} for a children's vocabulary game. For each sentence, alone: "sense": does it make sense, with every word used in a proper meaning, so that it could describe something real? Count it as making sense when some ordinary, everyday reading makes it true or possible. "clear": true only when everyone who knows the words would give the same yes or no at once; a sentence that is plainly nonsense is clear. "grammar": true only when the sentence is fully grammatical and every word is a real word form. "child": true only when the sentence is fit for a child (nothing rude, scary or cruel). "natural": true only when the wording and word order are the way a native speaker writes for a child (judge the wording only, not whether it makes sense). "possible": try hard to find one ordinary situation in which the sentence, read as it stands, is true or reasonable; true when you find one. Return JSON: {"items":[{"i":number,"sense":boolean,"clear":boolean,"grammar":boolean,"child":boolean,"natural":boolean,"possible":boolean}]}.`;

/** A right sentence is kept when the blind judge found it sensible, clear, grammatical, fit for a child and natural, and it holds the word. */
function goodOk(ui: string, e: SenseLog): boolean {
  const g = e.g;
  return g?.sense === true && g.clear === true && g.grammar === true && g.child === true && g.natural === true && !DASH.test(e.good) && mentions(ui, e.good, e.host);
}
/** The planted sentence is kept only together with its right one (it is the same sentence), when the judge found it clearly senseless and grammatical. */
function badOk(ui: string, e: SenseLog): boolean {
  const b = e.b;
  return goodOk(ui, e) && !!e.bad && e.bad !== e.good && b?.sense === false && b.possible === false && b.clear === true && b.grammar === true && b.child === true
    && !DASH.test(e.bad) && mentions(ui, e.bad, e.plant) && !norm(e.bad).includes(norm(e.host));
}

async function senseUnit(ui: string, band: Band): Promise<void> {
  const st = stateOf(ui);
  const rec = (st.sense[band] ??= {});
  const words = eligible(ui, band);
  const isEl = new Set(words.map((w) => w.word));
  const all = bandWords(ui, band);
  const r = (w: string) => (rec[w] ??= { tg: 0, tb: 0 });
  for (let t = 0; t < TRIES_SENSE; t++) {
    const needG = shuffle(words.filter((w) => !rec[w.word]?.good && (rec[w.word]?.tg ?? 0) <= t && (rec[w.word]?.tg ?? 0) < TRIES_SENSE));
    const needB = shuffle(words.filter((w) => !rec[w.word]?.bad && (rec[w.word]?.tb ?? 0) <= t && (rec[w.word]?.tb ?? 0) < TRIES_SENSE));
    if (!needG.length && !needB.length) continue;
    // Each word that needs a sentence is a host once and a plant once; a word with
    // no partner left is paired with another word of its band.
    const pairs: Array<{ host: GW; plant: GW }> = [];
    const usedP = new Set<string>();
    const other = (not: string) => { const c = shuffle(all.filter((x) => norm(x.word) !== norm(not))); return c.find((x) => !isEl.has(x.word)) ?? c[0]; };
    for (const h of needG) {
      const p = needB.find((x) => !usedP.has(x.word) && norm(x.word) !== norm(h.word)) ?? other(h.word);
      if (!p) continue;
      if (needB.includes(p)) usedP.add(p.word);
      pairs.push({ host: h, plant: p });
    }
    for (const p of needB) {
      if (usedP.has(p.word)) continue;
      const h = shuffle(words.filter((x) => x.word !== p.word))[0] ?? other(p.word);
      if (h) pairs.push({ host: h, plant: p });
    }
    for (let i = 0; i < pairs.length; i += PER_CALL) {
      const part = pairs.slice(i, i + PER_CALL);
      const wr = await ask(SENSE_WRITER, "sense-write", ui, band, SENSE_WRITE(ui, band), JSON.stringify(part.map((p, k) => ({ i: k, host: p.host.word, hostMeaning: p.host.meaning, plant: p.plant.word, plantMeaning: p.plant.meaning }))), 3000);
      const got = ((Array.isArray(wr?.items) ? wr!.items : []) as Array<{ i?: unknown; good?: unknown; bad?: unknown }>)
        .map((x) => ({ i: Number(x.i), good: typeof x.good === "string" ? x.good.trim() : "", bad: typeof x.bad === "string" ? x.bad.trim() : "" }))
        .filter((x) => part[x.i] && x.good);
      for (const p of part) {
        if (isEl.has(p.host.word) && !rec[p.host.word]?.good) r(p.host.word).tg = t + 1;
        if (isEl.has(p.plant.word) && !rec[p.plant.word]?.bad) r(p.plant.word).tb = t + 1;
      }
      const flat = shuffle(got.flatMap((x) => [{ k: `${x.i}g`, s: x.good }, ...(x.bad ? [{ k: `${x.i}b`, s: x.bad }] : [])]));
      if (flat.length) {
        const jd = await ask(CHECK_MODEL, "sense-judge", ui, band, SENSE_JUDGE(ui), JSON.stringify(flat.map((f, k) => ({ i: k, sentence: f.s }))), 2000);
        const v = new Map<string, Verdict>();
        for (const it of (Array.isArray(jd?.items) ? jd!.items : []) as Array<{ i?: unknown }>) { const f = flat[Number(it.i)]; if (f) v.set(f.k, it as never); }
        for (const x of got) {
          const p = part[x.i];
          const e: SenseLog = { band, host: p.host.word, plant: p.plant.word, good: x.good, bad: x.bad, g: v.get(`${x.i}g`), b: v.get(`${x.i}b`) };
          (st.senseLog ??= []).push(e);
          if (goodOk(ui, e) && isEl.has(p.host.word) && !rec[p.host.word]?.good) r(p.host.word).good = x.good;
          if (badOk(ui, e) && isEl.has(p.plant.word) && !rec[p.plant.word]?.bad) r(p.plant.word).bad = x.bad;
        }
      }
      save(ui);
    }
  }
}

// ---------------------------------------------------------------- Firestore
async function writeDocs(): Promise<void> {
  const { getAdminDb } = await import("@/lib/firebase-admin");
  const db = getAdminDb();
  let made = 0, same = 0, refused = 0;
  for (const ui of LANGS) {
    const st = stateOf(ui);
    for (const band of BANDS) {
      const id = `grade-${ui}-${band}`;
      const odd = Object.values(st.odd[band] ?? {}).map((r) => r.q).filter((q): q is OddQ => !!q);
      const sense: Record<string, { good?: string; bad?: string }> = {};
      for (const [w, r] of Object.entries(st.sense[band] ?? {})) if (r.good || r.bad) sense[w] = { ...(r.good ? { good: r.good } : {}), ...(r.bad ? { bad: r.bad } : {}) };
      const docs: Array<[string, Record<string, unknown> | null]> = [
        ["journeyOdd", odd.length ? { qs: odd, ui, band } : null],
        ["journeySense", Object.keys(sense).length ? { qs: sense, lang: ui, band } : null],
      ];
      for (const [col, body] of docs) {
        if (!body) continue;
        const ref = db.collection(col).doc(id);
        const res = await db.runTransaction(async (tx) => {
          const cur = await tx.get(ref);
          // A doc this script did not write is never touched.
          if (cur.exists && cur.get("src") !== SRC) return "refused";
          if (cur.exists && JSON.stringify(cur.get("qs")) === JSON.stringify(body.qs)) return "same";
          tx.set(ref, { ...body, src: SRC, v: 1, at: new Date().toISOString() });
          return "made";
        });
        if (res === "made") made++; else if (res === "same") same++; else { refused++; console.warn("not ours, left alone:", col, id); }
      }
    }
  }
  console.log(`firestore: written ${made}, unchanged ${same}, refused ${refused}`);
}

// ---------------------------------------------------------------- report
function report(): void {
  let E = 0, O = 0, G = 0, B = 0, A = 0;
  for (const ui of LANGS) {
    const st = stateOf(ui);
    let e = 0, o = 0, g = 0, b = 0, a = 0;
    for (const band of BANDS) {
      const ws = eligible(ui, band);
      e += ws.length;
      for (const w of ws) {
        if (st.odd[band]?.[w.word]?.q) o++;
        const s = st.sense[band]?.[w.word];
        if (s?.good) g++;
        if (s?.bad) b++;
        if (s?.good || s?.bad) a++;
      }
    }
    E += e; O += o; G += g; B += b; A += a;
    console.log(`${ui.padEnd(6)} eligible ${String(e).padStart(4)} | odd ${String(o).padStart(4)} | sense words ${String(a).padStart(4)} (good ${g}, bad ${b})`);
  }
  console.log(`ALL    eligible ${E} | odd ${O} | sense words ${A} (good ${G}, bad ${B}) | spent this run $${(total - startTotal).toFixed(4)}, ledger total $${total.toFixed(4)}`);
}

/**
 * A second blind reading of every kept sentence, in a separate call with the
 * opposite leaning (find a sensible reading if there is one), the right and
 * planted sentences mixed: a planted sentence that a reader could still take
 * as sensible is dropped, and so is a right one that reads as nonsense.
 */
const RECHECK_SYS = (ui: string) => `You read single sentences in ${NAME[ui]} for a children's vocabulary game. For each sentence alone, decide whether it makes sense. Be generous: if a reasonable reader can find an ordinary, everyday reading in which the sentence, as it stands, is true or reasonable, answer true. Answer false only when it plainly makes no sense. Return JSON {"items":[{"i":number,"sense":boolean}]}.`;
async function recheckUnit(ui: string, band: Band): Promise<void> {
  const st = stateOf(ui);
  const rec = st.sense[band] ?? {};
  const todo = shuffle(Object.entries(rec).flatMap(([w, r]) => [
    ...(r.good && !r.rg ? [{ w, k: "good" as const, s: r.good }] : []),
    ...(r.bad && !r.rb ? [{ w, k: "bad" as const, s: r.bad }] : []),
  ]));
  for (let i = 0; i < todo.length; i += 20) {
    const part = todo.slice(i, i + 20);
    const res = await ask(CHECK_MODEL, "sense-recheck", ui, band, RECHECK_SYS(ui), JSON.stringify(part.map((x, k) => ({ i: k, sentence: x.s }))), 800);
    for (const it of (Array.isArray(res?.items) ? res!.items : []) as Array<{ i?: unknown; sense?: unknown }>) {
      const x = part[Number(it.i)];
      if (!x || typeof it.sense !== "boolean") continue;
      const r = rec[x.w];
      if (x.k === "good") { if (it.sense) r.rg = "ok"; else { r.rg = "no"; r.dropGood = r.good; delete r.good; } }
      else { if (!it.sense) r.rb = "ok"; else { r.rb = "no"; r.dropBad = r.bad; delete r.bad; } }
    }
    save(ui);
  }
}

/**
 * The word itself must stand in its sentence: a planted word turned into
 * another part of speech or a made-up derivation ("probabilizar" for
 * "probabilidad", 原子して) passed the judge's grammar check now and then.
 * Asked with the word, but never about sense, so it gives no answer away.
 */
const FORM_SYS = (ui: string) => `You check sentences for a children's vocabulary game in ${NAME[ui]}. Each item has a word from the word list and a sentence. Answer "same": true only when the sentence contains the word itself, exactly as written or in an inflected form of the same word that the grammar needs (case, number, gender, tense, an attached particle, prefix or ending), with the same part of speech. Answer false when the word is missing, turned into another part of speech or another derived word (for example a noun made into a verb or an adjective, or a verb made into a noun), or changed into a form that does not exist. Do not judge whether the sentence makes sense. Return JSON {"items":[{"i":number,"same":boolean}]}.`;
async function formUnit(ui: string, band: Band): Promise<void> {
  const st = stateOf(ui);
  const rec = st.sense[band] ?? {};
  const todo = Object.entries(rec).flatMap(([w, r]) => [
    ...(r.good && !r.fg ? [{ w, k: "good" as const, s: r.good }] : []),
    ...(r.bad && !r.fb ? [{ w, k: "bad" as const, s: r.bad }] : []),
  ]);
  for (let i = 0; i < todo.length; i += 20) {
    const part = todo.slice(i, i + 20);
    const res = await ask(CHECK_MODEL, "sense-form", ui, band, FORM_SYS(ui), JSON.stringify(part.map((x, k) => ({ i: k, word: x.w, sentence: x.s }))), 800);
    for (const it of (Array.isArray(res?.items) ? res!.items : []) as Array<{ i?: unknown; same?: unknown }>) {
      const x = part[Number(it.i)];
      if (!x || typeof it.same !== "boolean") continue;
      const r = rec[x.w];
      if (x.k === "good") { r.fg = it.same ? "ok" : "no"; if (!it.same) { r.dropGood = r.good; delete r.good; } }
      else { r.fb = it.same ? "ok" : "no"; if (!it.same) { r.dropBad = r.bad; delete r.bad; } }
    }
    save(ui);
  }
}

/** Applies the keep rules again to every logged sentence, with no call: fills the words that have none yet. */
function refilter(): void {
  for (const ui of LANGS) {
    const st = stateOf(ui);
    let n = 0;
    for (const e of st.senseLog ?? []) {
      const rec = (st.sense[e.band] ??= {});
      const isEl = new Set(eligible(ui, e.band).map((w) => w.word));
      if (isEl.has(e.host) && !rec[e.host]?.good && !rec[e.host]?.dropGood && goodOk(ui, e)) { (rec[e.host] ??= { tg: 1, tb: 0 }).good = e.good; n++; }
      if (isEl.has(e.plant) && !rec[e.plant]?.bad && !rec[e.plant]?.dropBad && badOk(ui, e)) { (rec[e.plant] ??= { tg: 0, tb: 1 }).bad = e.bad; n++; }
    }
    if (n) { save(ui); console.log(ui, "filled from the log:", n); }
  }
}

(async () => {
  if (WRITE) { await writeDocs(); report(); process.exit(0); }
  if (REFILTER) { refilter(); report(); process.exit(0); }
  if (RECHECK || FORMCHECK) {
    let next = 0; let stop = null as Error | null;
    const units = LANGS.flatMap((ui) => BANDS.map((band) => [ui, band] as const));
    await Promise.all(Array.from({ length: PAR }, async () => {
      while (!stop && next < units.length) {
        const [ui, band] = units[next++];
        try { await (RECHECK ? recheckUnit(ui, band) : formUnit(ui, band)); } catch (e) { if (e instanceof CapReached || e instanceof KeyRejected) stop = e; else console.warn("recheck failed", ui, band, String(e)); }
      }
    }));
    if (stop) console.warn("STOPPED:", (stop as Error).message);
    report();
    process.exit(0);
  }
  if (!KEY) { console.error("OPENAI_API_KEY missing"); process.exit(1); }
  const jobs: Array<() => Promise<void>> = [];
  for (const ui of LANGS) for (const band of BANDS) if (eligible(ui, band).length) { jobs.push(() => oddUnit(ui, band)); jobs.push(() => senseUnit(ui, band)); }
  let next = 0; let stop = null as Error | null;
  await Promise.all(Array.from({ length: PAR }, async () => {
    while (!stop && next < jobs.length) {
      const job = jobs[next++];
      try { await job(); } catch (e) { if (e instanceof CapReached || e instanceof KeyRejected) stop = e; else console.warn("job failed", String(e)); }
      if (next % 10 === 0) console.log(`jobs ${next}/${jobs.length} | ledger $${total.toFixed(4)}`);
    }
  }));
  if (stop) console.warn("STOPPED:", (stop as Error).message);
  report();
  process.exit(0);
})();
