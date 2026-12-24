import fs from "node:fs";
import path from "node:path";
import type { LevelWord } from "./level-words";
import { gradeWords } from "./grade-words";
import { bandOfGrade } from "@/lib/grade-bands";

/**
 * Words of the fortress for a screen language with no school grade words yet
 * (Gadi 2026-12-24: every game in every language; the grade words of each
 * language come in a later wave). Hebrew and English keep their grade words
 * (lib/journey/level-words.ts); every other UI language gets the native
 * starter words of the notebook games, public/play-content/<lang>/play-words.json
 * (scripts/play-words-build.mjs): the children's words first, then, for a
 * grown-up or a pupil from 7th grade up, the adult words.
 *
 * They are level cards ("lvl-" ids, so the fortress keeps a few waiting and one
 * of each day's new words is one of them) with no grade, so they never move
 * the ladder. Read from disk once per server instance (next.config.ts traces
 * the files into /api/journey).
 */
type Entry = { word: string; meaning: string };
const cache = new Map<string, { kids: Entry[]; adult: Entry[] } | null>();
const LANG = /^[a-z]{2,3}(-[A-Z]{2})?$/;

function read(ui: string): { kids: Entry[]; adult: Entry[] } | null {
  if (cache.has(ui)) return cache.get(ui)!;
  let out: { kids: Entry[]; adult: Entry[] } | null = null;
  try {
    const f = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public", "play-content", ui, "play-words.json"), "utf8")) as { kids?: unknown; adult?: unknown };
    const rows = (v: unknown): Entry[] => (Array.isArray(v) ? v : [])
      .filter((e): e is Entry => !!e && typeof e.word === "string" && typeof e.meaning === "string" && !!e.word.trim() && !!e.meaning.trim())
      .map((e) => ({ word: e.word.trim(), meaning: e.meaning.trim() }));
    out = { kids: rows(f.kids), adult: rows(f.adult) };
    if (!out.kids.length && !out.adult.length) out = null;
  } catch { out = null; }
  cache.set(ui, out);
  return out;
}

/** True when the screen language has starter words for the fortress (and no grade words). */
export function hasStarterWords(ui: string): boolean {
  return ui !== "he" && ui !== "en" && LANG.test(ui) && !!read(ui);
}

const key = (w: string) => w.normalize("NFC").trim().toLowerCase();

/**
 * The next `need` words the child has no card for yet. `grade` null: a grown-up or no grade set.
 * A child from 1st grade up gets the words of the grade first (lib/journey/grade-words.ts,
 * Gadi 2026-12-24: "move the journey to the words of the grade"), the starter words after them.
 */
export function nextStarterWords(ui: string, grade: number | null, haveIds: Set<string>, haveWords: Iterable<string>, need: number): LevelWord[] {
  if (need <= 0 || !hasStarterWords(ui)) return [];
  const f = read(ui)!;
  const seen = new Set<string>();
  for (const w of haveWords) seen.add(key(w));
  const band = grade !== null && grade >= 1 ? bandOfGrade(grade) : "pre1";
  const rows = [
    ...(band !== "pre1" ? gradeWords(ui, grade!).map((e, n) => ({ word: e.word, meaning: e.meaning, id: `lvl-grade-${ui}-${band}-${n}` })) : []),
    ...f.kids.map((e, n) => ({ ...e, id: `lvl-start-${ui}-k${n}` })),
    ...(grade === null || grade >= 7 ? f.adult.map((e, n) => ({ ...e, id: `lvl-start-${ui}-a${n}` })) : []),
  ];
  const out: LevelWord[] = [];
  for (const r of rows) {
    if (out.length >= need) break;
    const k = key(r.word);
    if (haveIds.has(r.id) || seen.has(k)) continue;
    seen.add(k);
    out.push({ id: r.id, word: r.word, language: ui, meaning: r.meaning });
  }
  return out;
}
