/**
 * From niqqud to full spelling (מניקוד לכתיב מלא, 2026-12-14, from the scan
 * of nirim4kids.com: their workbooks ask the child to copy a pointed word
 * without its niqqud, adding the ו and י). The child sees a word as a
 * children's book prints it with niqqud (שֻׁלְחָן, מִטָּה, אֹהֶל) and picks
 * how it is written without niqqud (שולחן, מיטה, אוהל).
 *
 * The bank (fullspell-he.json) was written once by a script and kept only
 * when the full spelling is in our lexicon, Dicta (an independent niqqud
 * engine) points the full spelling exactly as the pointed form shown, and
 * the full spelling is reached from that form only by writing a kubutz or a
 * holam as ו and a hiriq with a י. `wrong` was made in code: first the
 * pointed form with its marks dropped (the classic mistake: שלחן), then the
 * added letter in another place or the other letter, never a known word.
 */
import bank from "./fullspell-he.json";
import type { Band } from "@/lib/grade-bands";

export type FullSpellKind = "kubutz" | "holam" | "hiriq";
/** A letter the full spelling adds: its index in `w`, the vowel it stands for and the letter. */
export type FullSpellAdd = { at: number; t: FullSpellKind; letter: "ו" | "י" };
export type FullSpellItem = {
  /** The full spelling (כתיב מלא). */
  w: string;
  /** The word as a children's book prints it with niqqud (כתיב חסר מנוקד). */
  hq: string;
  /** An English word for its picture. */
  en: string;
  /** 1: grades 1-2, 2: grades 3-4. */
  d: 1 | 2;
  adds: FullSpellAdd[];
  /** Wrong spellings: the first is the pointed form without its marks. */
  wrong: string[];
};
export type FullSpellRound = FullSpellItem & { options: string[]; correct: number };

const ITEMS = (bank as unknown as { items: FullSpellItem[] }).items;
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/** A session: the youngest get the first words only; from grade 3 the harder words come first. */
export function fullSpellRounds(n: number, band: Band | null | undefined): FullSpellRound[] {
  const young = band === "pre1" || band === "g12";
  const easy = shuffle(ITEMS.filter((x) => x.d === 1));
  const hard = shuffle(ITEMS.filter((x) => x.d === 2));
  const picked = young ? easy.slice(0, n) : [...hard.slice(0, Math.ceil(n / 2)), ...easy].slice(0, n);
  return shuffle(picked).map((x) => {
    // The other wrong one: the letter swapped or moved by one (the likelier slips come first in the bank).
    const others = shuffle(x.wrong.slice(1, 3));
    const options = shuffle([x.w, x.wrong[0], ...others.slice(0, 1)].filter(Boolean));
    return { ...x, options, correct: options.indexOf(x.w) };
  });
}

/** How many words the bank holds. */
export const fullSpellCount = ITEMS.length;
