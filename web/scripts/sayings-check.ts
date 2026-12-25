/**
 * How often a hidden saying fits an arrowword board, per language
 * (2026-12-26, with scripts/sayings-build.mjs). Builds real boards with the
 * game's own builders (lib/puzzles/arrowword makeArrowword, the topic banks of
 * lib/play-content/arrowword-themes and the starter words), as the game does
 * for a medium and a hard board, and runs lib/play-content/sayings placeSaying
 * on each. Spends nothing.
 *
 * Usage (from web/):
 *   npx tsx scripts/sayings-check.ts [langs|all] [--boards=40] [--from=<dir of <lang>.json>] [--json=<out file>]
 * Without --from the sayings are the shipped banks (public/play-content/<lang>/sayings.json; Hebrew built in).
 */
import fs from "node:fs";
import path from "node:path";
import { makeArrowword, type Arrowword } from "@/lib/puzzles/arrowword";
import { RTL_GRID, gridLetters, gridWord, minLetters, sparseGrid } from "@/lib/puzzles/word-search";
import { pickThemeEntries, registerThemeBank, themeSettings, themesFor, loadThemeSets } from "@/lib/play-content/arrowword-themes";
import { placeSaying, registerSayings, sayingLetters, sayingsFor } from "@/lib/play-content/sayings";
import { HEBREW_BANK } from "@/lib/learn/hebrew-bank";
import { ENGLISH_BANK } from "@/lib/learn/english-bank";

type Level = "medium" | "hard";
const ROOT = process.cwd();
const argv = process.argv.slice(2);
const flag = (n: string, d: string) => { const a = argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
const BOARDS = Number(flag("boards", "40"));
const FROM = flag("from", "");
const OUT = flag("json", "");
const ALL = ["he", "af", "am", "ar", "bn", "cs", "da", "de", "el", "en", "es", "fa", "fil", "fr", "hi", "hu", "id", "it", "ko", "nl", "nr", "nso", "pl", "pt", "ru", "sk", "ss", "st", "sw", "th", "tn", "tr", "ts", "uk", "ve", "vi", "xh", "zu"];
const pos = argv.filter((x) => !x.startsWith("--"));
const langs = !pos.length || pos[0] === "all" ? ALL : pos.flatMap((x) => x.split(","));

const shuffle = <T,>(a: T[]): T[] => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const cellKey = (r: number, c: number) => `${r},${c}`;
function boardCells(aw: Arrowword) {
  const seen = new Set<string>();
  const out: Array<{ k: string; ch: string }> = [];
  for (const e of aw.entries) e.letters.forEach((ch, k) => { const key = e.dir === "across" ? cellKey(e.row, e.col + k) : cellKey(e.row + k, e.col); if (!seen.has(key)) { seen.add(key); out.push({ k: key, ch }); } });
  return out;
}
const seedOf = (aw: Arrowword) => aw.entries.reduce((a, e) => a + e.word.length * 7 + e.row * 3 + e.col, 0);

/** A topic board as GameArrowword themeLayout builds it. */
const FLOOR: Record<Level, number> = { medium: 6, hard: 8 };
function topicBoard(lang: string, key: string, level: Level): Arrowword {
  const set = themeSettings(level);
  const opts = lang === "he" ? { rtl: true, maxSide: set.maxSide + 1, attempts: 150 } : { rtl: RTL_GRID.has(lang), maxSide: set.maxSide + 1, attempts: 150, lang };
  let best: Arrowword | null = null;
  for (let i = 0; i < 5; i++) {
    const aw = makeArrowword(pickThemeEntries(key, level, set.n, lang).map((x) => x.w), opts);
    if (!best || aw.entries.length > best.entries.length) best = aw;
    if (aw.entries.length >= FLOOR[level]) break;
  }
  return best!;
}

/** The starter (bank) words of a language, as puzzle-levels bankItems gives them. */
function bankWords(lang: string, level: Level): string[] {
  const maxLen = level === "medium" ? 6 : 12, cap = level === "medium" ? 8 : 12, maxD = level === "medium" ? 3 : 5;
  const sized = (all: string[], top: number) => all.filter((w) => { const k = gridLetters(w, lang).length; return k >= minLetters(lang) && k <= top; });
  let all: string[];
  if (lang === "he") all = HEBREW_BANK.filter((x) => !/[\s-]/.test(x.w) && x.en && x.d <= maxD).map((x) => x.w);
  else if (lang === "en") all = ENGLISH_BANK.filter((x) => !/[\s'-]/.test(x.w) && x.d <= maxD).map((x) => x.w);
  else {
    const f = path.join(ROOT, "public", "play-content", lang, "play-words.json");
    if (!fs.existsSync(f)) return [];
    const j = JSON.parse(fs.readFileSync(f, "utf8")) as { kids?: { word: string; meaning?: string }[]; adult?: { word: string; meaning?: string }[] };
    all = [...new Set([...(j.kids ?? []), ...(j.adult ?? [])].filter((p) => p.meaning && gridWord(p.word)).map((p) => p.word.trim()))];
  }
  if (lang === "he" || lang === "en") return sized(all, maxLen);
  let out = sized(all, maxLen);
  for (let top = maxLen + 1; out.length < 10 && top <= cap; top++) out = sized(all, top);
  return out;
}
/** A board of the bank words (the child's own words are words like these), as ArrowwordBoard builds it. */
function ownBoard(lang: string, level: Level, words: string[]): Arrowword {
  const n = level === "medium" ? 5 : 8, maxSide = (level === "medium" ? 8 : 12) + 1;
  const room = sparseGrid(lang) ? 40 : n + 3;
  return makeArrowword(shuffle(words).slice(0, room), { rtl: RTL_GRID.has(lang), maxSide, lang, max: n + 3 });
}

type Row = { lang: string; level: Level; kind: string; boards: number; small: number; fit: number; distinct: number; cells: number; letters: number; sayings: number; cover: number };
const rows: Row[] = [];

async function main() {
  await loadThemeSets();
  for (const lang of langs) {
    if (lang !== "he") {
      const src = FROM ? path.join(FROM, `${lang}.json`) : path.join(ROOT, "public", "play-content", lang, "sayings.json");
      if (!fs.existsSync(src)) { console.log(`${lang}: no sayings`); continue; }
      if (!registerSayings(lang, JSON.parse(fs.readFileSync(src, "utf8")))) { console.log(`${lang}: bank empty`); continue; }
      const tf = path.join(ROOT, "public", "play-content", lang, "arrow-themes.json");
      if (fs.existsSync(tf)) registerThemeBank(lang, JSON.parse(fs.readFileSync(tf, "utf8")));
    }
    const themes = themesFor(lang);
    for (const level of ["medium", "hard"] as Level[]) {
      const list = sayingsFor(level, lang);
      const avgLetters = list.reduce((a, s) => a + sayingLetters(s.p, lang).length, 0) / Math.max(1, list.length);
      const words = bankWords(lang, level);
      for (const kind of ["topic", "own"]) {
        if (kind === "topic" && !themes.length) continue;
        if (kind === "own" && words.length < 5) continue;
        let small = 0, fit = 0, cells = 0, cover = 0;
        const used = new Set<string>();
        for (let b = 0; b < BOARDS; b++) {
          const aw = kind === "topic" ? topicBoard(lang, themes[b % themes.length].k, level) : ownBoard(lang, level, words);
          if (aw.entries.length < 3) { small++; continue; }
          const bc = boardCells(aw);
          cells += bc.length;
          const s = placeSaying(bc, level, seedOf(aw), lang);
          if (s) { fit++; used.add(s.saying.p); }
          // How much of the best saying the board has (its squares found, each once): what a "some letters given" box would need.
          let best = 0;
          const fin: Record<string, string> = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
          const key = (ch: string) => (lang === "he" ? fin[ch] ?? ch : ch);
          for (const x of list) {
            const have = new Map<string, number>();
            for (const c of bc) have.set(key(c.ch), (have.get(key(c.ch)) ?? 0) + 1);
            const ls = sayingLetters(x.p, lang).map(key);
            let got = 0;
            for (const ch of ls) { const n = have.get(ch) ?? 0; if (n > 0) { got++; have.set(ch, n - 1); } }
            best = Math.max(best, got / Math.max(1, ls.length));
          }
          cover += best;
        }
        const ok = BOARDS - small;
        const cov = Math.round((cover / Math.max(1, ok)) * 100);
        rows.push({ lang, level, kind, boards: BOARDS, small, fit, distinct: used.size, cells: Math.round(cells / Math.max(1, ok)), letters: Math.round(avgLetters * 10) / 10, sayings: list.length, cover: cov });
        console.log(`${lang.padEnd(4)} ${level.padEnd(6)} ${kind.padEnd(5)} fit ${String(Math.round((fit / Math.max(1, ok)) * 100)).padStart(3)}% of ${ok} boards (${small} too small), ${used.size} distinct, ${Math.round(cells / Math.max(1, ok))} squares a board, ${list.length} sayings of ${avgLetters.toFixed(1)} letters, best saying ${cov}% on the board`);
      }
    }
  }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(rows, null, 1));
}
void main();
