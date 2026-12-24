/**
 * "Build the word": the journey's recall question (Gadi 2026-11-15, after the
 * review by seven AI models found that every question was a choice, so a
 * child who tapped at random still reached three stars in the end).
 *
 * The child sees the meaning and puts the word together from letter tiles.
 * It cannot be guessed, so it is the question a word's THIRD star comes
 * from: a word enters the index only after the child produced it once.
 *
 * Only a single short word is asked this way; a phrase or a long word keeps
 * the other formats. Shared by the server (which format to ask) and the screens.
 */

/** The letters of a word as the child must place them: no vowel signs, lower case. */
export function lettersOf(word: string): string[] {
  return [...word.normalize("NFC").replace(/[֑-ׇ]/g, "").toLowerCase().normalize("NFC")];
}

/**
 * A single word of 3 to 8 letters with nothing else in it, in an alphabet whose
 * letters stand alone as tiles: Hebrew, Latin (accents included, as one letter
 * each: "é", "ñ", "ş"), Cyrillic or Greek (Gadi 2026-12-24: the journey in every
 * language). Scripts whose letters join or stack (Arabic, Indic, Thai) and
 * the CJK scripts keep the other formats.
 */
export function buildable(word: string): boolean {
  const l = lettersOf(word.trim());
  if (l.length < 3 || l.length > 8) return false;
  const s = l.join("");
  if (!/^\p{L}+$/u.test(s)) return false;
  return /^[א-ת]+$/.test(s) || /^\p{Script=Latin}+$/u.test(s) || /^\p{Script=Cyrillic}+$/u.test(s) || /^\p{Script=Greek}+$/u.test(s);
}

const HE = "אבגדהוזחטיכלמנסעפצקרשת";
const EN = "abcdefghijklmnopqrstuvwxyz";
const CYR = "абвгдежзийклмнопрстуфхцчшэюя";
const GR = "αβγδεζηθικλμνξοπρστυφχψω";
/** The letters an extra tile is drawn from: those of the word's own alphabet. */
const poolOf = (ch: string) => (/[א-ת]/.test(ch) ? HE : /\p{Script=Cyrillic}/u.test(ch) ? CYR : /\p{Script=Greek}/u.test(ch) ? GR : EN);

/** The tiles to choose from: the word's letters and `extra` letters that are not in it, shuffled. */
export function tilesOf(word: string, extra: number): string[] {
  const letters = lettersOf(word.trim());
  const pool = [...poolOf(letters[0] ?? "")].filter((ch) => !letters.includes(ch));
  const out = [...letters];
  for (let i = 0; i < extra && pool.length; i++) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  // Never hand the word over already in order.
  if (out.slice(0, letters.length).join("") === letters.join("") && out.length > 1) [out[0], out[1]] = [out[1], out[0]];
  return out;
}
