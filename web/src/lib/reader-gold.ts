/**
 * Verified readings of known school texts (Gadi 2026-12-10, reading "אם אפס רובע
 * הקן" with Adel and her workbook): the engine misread lines whose meaning comes
 * from a midrash or the Temple service ("מֵרֶחֶם מִשְׁחָר" is Abraham, chosen from
 * the womb of the world, not "mercy"; "רֹבַע הַקֵּן" is the smallest bird offering).
 * A work here carries a checked note, source, word meanings and simple line for
 * every line, written in our own words.
 *
 * A text is matched line by line (vowel marks, punctuation and spaces ignored,
 * so a different paste of the same work still matches), and only when at least
 * three of its lines belong to the same work. In a Hebrew interface the verified
 * notes replace the engine's; in any other language they are handed to the
 * engine as the reading to follow (lib/reader-study.ts translates them).
 */
import AKEDA from "@/lib/reader-gold/akeda.json";
import { wordMeanings, type Study, type StudyAbout, type StudyWord } from "@/lib/reader-study-shared";

type GoldLine = { t: string; plain: string; source?: string; words?: StudyWord[]; simple?: string };
type GoldWork = { id: string; lang: string; about: StudyAbout; lines: GoldLine[] };

const WORKS: GoldWork[] = [AKEDA as GoldWork];

/** A line's letters only: no vowel marks, punctuation or spaces; the religious
 *  spellings אלקים and ד' read as אלהים and ה'. */
export function goldKey(s: string): string {
  return s
    .normalize("NFC")
    .replace(/[֑-ׇ]/g, "")
    .replace(/אלק/g, "אלה")
    .replace(/(^|[^א-ת])ד['׳]/g, "$1ה'")
    .replace(/[^\p{L}]/gu, "");
}

let INDEX: Map<string, { work: GoldWork; line: GoldLine }> | null = null;
function index() {
  if (!INDEX) {
    INDEX = new Map();
    for (const work of WORKS) for (const line of work.lines) INDEX.set(goldKey(line.t), { work, line });
  }
  return INDEX;
}

export type Gold = { work: GoldWork; lines: Map<number, GoldLine> };

/** The verified work a text belongs to and its lines by sentence index, or null. */
export function goldFor(sentences: string[]): Gold | null {
  const byWork = new Map<string, Gold>();
  sentences.forEach((s, i) => {
    const k = goldKey(s);
    if (k.length < 6) return;
    const hit = index().get(k);
    if (!hit) return;
    const g = byWork.get(hit.work.id) ?? { work: hit.work, lines: new Map<number, GoldLine>() };
    g.lines.set(i, hit.line);
    byWork.set(hit.work.id, g);
  });
  let best: Gold | null = null;
  for (const g of byWork.values()) if (g.lines.size >= 3 && (!best || g.lines.size > best.lines.size)) best = g;
  return best;
}

/** A study with the verified notes in place (Hebrew interface only). */
export function applyGold(study: Study, sentences: string[], lang: string): Study {
  if (lang !== "he") return study;
  const g = goldFor(sentences);
  if (!g || g.work.lang !== "he") return study;
  const byI = new Map(study.lines.map((l) => [l.i, l]));
  for (const [i, gl] of g.lines) byI.set(i, { i, plain: gl.plain, source: gl.source ?? "", words: gl.words ?? [] });
  return { ...study, about: g.work.about, lines: [...byI.values()].sort((a, b) => a.i - b.i) };
}

/** The verified simple lines of a text in the work's own language. */
export function goldSimple(sentences: string[], textLang: string): Map<number, string> {
  const out = new Map<number, string>();
  const g = goldFor(sentences);
  if (!g || g.work.lang !== textLang) return out;
  for (const [i, gl] of g.lines) if (gl.simple) out.set(i, gl.simple);
  return out;
}

/** For an interface in another language: the verified reading of each matched
 *  line, for the engine to follow and translate. */
export function goldHints(sentences: string[]): { about: string; lines: Map<number, string> } | null {
  const g = goldFor(sentences);
  if (!g) return null;
  const a = g.work.about;
  const lines = new Map<number, string>();
  for (const [i, gl] of g.lines) {
    const words = (gl.words ?? []).map((w) => `${w.w} = ${w.m}`).join("; ");
    lines.set(i, `${gl.plain}${gl.source ? ` Source: ${gl.source}` : ""}${words ? ` Words: ${words}` : ""}`);
  }
  return { about: `${a.title}, ${a.author}, ${a.era}. ${a.about}`, lines };
}

/** Verified meanings of the given words in a raw text of a known work (the
 *  reading check gets the text whole; its lines are matched as above). */
export function goldMeanings(text: string, words: string[]): Record<string, string> {
  const g = goldFor(text.split(/\n/));
  if (!g) return {};
  return wordMeanings([...g.lines.values()].map((l) => ({ words: l.words ?? [] })), words);
}
