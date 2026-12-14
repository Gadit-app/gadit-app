/**
 * The hidden saying of an arrowword (הפתגם הנסתר, 2026-12-14, from the scan
 * of nirim4kids.com: their booklet "תשחצונים ופתגמים" ends every puzzle
 * with a saying spelled by its marked squares; Gadi: "תבנה את התשחצים
 * הפתגם הנסתר"). On a medium or hard Hebrew board, when the board's letters
 * allow it, numbered squares spell a well-known saying instead of the
 * hidden word; when it is complete, its meaning shows in simple words.
 *
 * The bank (sayings-he.json) is short and hand-written: sayings Israeli
 * children meet at school (from Pirkei Avot, Kohelet, Mishlei and everyday
 * Hebrew), in the Academy's full spelling, each with a one-line meaning for
 * a child. `b` is the youngest band it suits: g34 for the medium board,
 * every saying for the hard one.
 */
import bank from "./sayings-he.json";

export type Saying = { p: string; m: string; b: "g34" | "g56" };
const SAYINGS = (bank as unknown as { items: Saying[] }).items;

const FINAL: Record<string, string> = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
const base = (ch: string) => FINAL[ch] ?? ch;

/** The saying's letters, in reading order, with no spaces or punctuation. */
export const sayingLetters = (p: string): string[] => [...p].filter((ch) => /[א-ת]/.test(ch));
/** The number of letters in each of its words (for the boxes under the board). */
export const sayingGroups = (p: string): number[] => p.split(/\s+/).map((w) => sayingLetters(w).length).filter((n) => n > 0);

/** The sayings a board of this level may hide (medium: the simpler ones). */
export const sayingsFor = (level: "easy" | "medium" | "hard"): Saying[] => (level === "hard" ? SAYINGS : level === "medium" ? SAYINGS.filter((s) => s.b === "g34") : []);

/**
 * A saying whose letters can each be read from a different square of the
 * board, and those squares in reading order. `cells` are the board's letter
 * squares (each once) with their letter; `seed` (from the board) orders the
 * list, so the same board always hides the same saying.
 */
export function placeSaying(cells: Array<{ k: string; ch: string }>, level: "easy" | "medium" | "hard", seed: number): { saying: Saying; cells: string[] } | null {
  // The board's own order of the list (QA 2026-12-14: walking the list from one point gave the same few short
  // sayings again and again); a hard board tries the harder sayings first.
  const hash = (i: number) => { let h = Math.imul((i + 1) ^ Math.imul(seed, 0x9e3779b1), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; };
  const mix = (a: Saying[]) => a.map((s, i) => ({ s, r: hash(i) })).sort((x, y) => x.r - y.r).map((x) => x.s);
  const all = sayingsFor(level);
  const list = level === "hard" ? [...mix(all.filter((s) => s.b === "g56")), ...mix(all.filter((s) => s.b === "g34"))] : mix(all);
  if (!list.length) return null;
  const count = new Map<string, number>();
  for (const c of cells) count.set(base(c.ch), (count.get(base(c.ch)) ?? 0) + 1);
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    const letters = sayingLetters(s.p).map(base);
    const need = new Map<string, number>();
    for (const ch of letters) need.set(ch, (need.get(ch) ?? 0) + 1);
    if ([...need].some(([ch, n]) => (count.get(ch) ?? 0) < n)) continue;
    // Spread the squares over the board: each letter takes the square of its kind that comes next in a stride.
    const used = new Set<string>();
    const out: string[] = [];
    for (const ch of letters) {
      const pool = cells.filter((x) => base(x.ch) === ch && !used.has(x.k));
      const pick = pool[(out.length * 7 + seed) % pool.length];
      used.add(pick.k);
      out.push(pick.k);
    }
    return { saying: s, cells: out };
  }
  return null;
}
