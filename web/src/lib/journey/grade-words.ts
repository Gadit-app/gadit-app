import fs from "node:fs";
import path from "node:path";
import { bandOfGrade, type Band } from "@/lib/grade-bands";

/**
 * Words of the grade for every UI language beyond he/en (Gadi 2026-12-24:
 * "every game must be in every language"). Hebrew and English take theirs
 * from the curriculum units (lib/journey/level-words.ts); the other
 * languages have one file each, public/play-content/<lang>/level-words.json
 * (scripts/level-words-build.mjs): about forty words per games band from
 * 1st grade up, each with a short meaning and three examples that hold the
 * word as written, different from the language's starter words.
 *
 * Read from disk once per server instance (next.config.ts traces the files
 * into /api/play/level-words). A child not in 1st grade yet gets none, as in
 * Hebrew.
 */
export type GradeWord = { word: string; meaning: string; examples: string[] };
type File = Partial<Record<Exclude<Band, "pre1">, GradeWord[]>>;

const cache = new Map<string, File | null>();
const LANG = /^[a-z]{2,3}(-[A-Z]{2})?$/;

function read(ui: string): File | null {
  if (cache.has(ui)) return cache.get(ui)!;
  let out: File | null = null;
  try {
    const f = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public", "play-content", ui, "level-words.json"), "utf8")) as Record<string, unknown>;
    out = {};
    for (const band of ["g12", "g34", "g56", "mid", "high"] as const) {
      const rows = (Array.isArray(f[band]) ? f[band] : [])
        .filter((e): e is GradeWord => !!e && typeof e.word === "string" && typeof e.meaning === "string" && !!e.word.trim() && !!e.meaning.trim())
        .map((e) => ({ word: e.word.trim(), meaning: e.meaning.trim(), examples: (Array.isArray(e.examples) ? e.examples : []).filter((x): x is string => typeof x === "string" && !!x.trim()) }));
      if (rows.length) out[band] = rows;
    }
    if (!Object.keys(out).length) out = null;
  } catch { out = null; }
  cache.set(ui, out);
  return out;
}

/** True when the screen language has a grade words file (never he or en). */
export function hasGradeWords(ui: string): boolean {
  return ui !== "he" && ui !== "en" && LANG.test(ui) && !!read(ui);
}

/** The words of the grade's band in the screen language, [] when there are none. */
export function gradeWords(ui: string, grade: number): GradeWord[] {
  if (!hasGradeWords(ui)) return [];
  const band = bandOfGrade(grade);
  return band === "pre1" ? [] : (read(ui)![band] ?? []);
}
