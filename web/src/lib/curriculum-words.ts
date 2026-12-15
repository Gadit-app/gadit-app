/**
 * School-subject senses of a word, from every curriculum unit we built (IL
 * Hebrew and Arabic catalogs, CAPS). Stored once in curriculumWords/{id}.
 * /api/define passes them to the model as a hint, so a workbook term gets
 * its textbook meaning as one of the regular meanings (Gadi 2026-10-11,
 * after Gat found מחסר and מחוסר without their arithmetic sense).
 */
import { getAdminDb } from "@/lib/firebase-admin";

type Sense = { lang: string; subject: string; grade: string; unit: string; def: string };

/** Firestore-safe id: no vowel points, lowercase, no slashes. */
export function curriculumWordId(word: string): string {
  return word
    .normalize("NFC")
    .replace(/[֑-ׇً-ٰٟ]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\//g, "_")
    .slice(0, 120);
}

/** A prompt line naming the word's school senses, or "" when it has none. */
export async function curriculumHint(word: string): Promise<string> {
  const id = curriculumWordId(word);
  if (!id) return "";
  try {
    const snap = await getAdminDb().collection("curriculumWords").doc(id).get();
    const senses = (snap.get("senses") as Sense[] | undefined) ?? [];
    if (!senses.length) return "";
    const lines = senses
      .slice(0, 3)
      .map((s) => `- ${[s.subject, s.grade, s.unit].filter(Boolean).join(", ")}: ${s.def}`)
      .join("\n");
    return `\nSCHOOL CURRICULUM: this word is a term in school textbooks. Include each of these senses as one of the regular meanings (RULE #4e), labelled with its subject, written in the user's UI language, unless one of your meanings already says the same thing:\n${lines}`;
  } catch {
    return "";
  }
}

/** Gadi's own key-word definition, from his teaching decks (Gadi 2026-12-15:
 *  "מה שכתוב כאן חייב להיות הדבר הראשון שמופיע"). Stored in
 *  curriculumWords/{id}.pinned. On the Hebrew interface it is the FIRST meaning
 *  of the word, word for word, and the children's text of that meaning; other
 *  meanings may follow. Not in context lookups, which pick the sense of a
 *  sentence. */
export type PinnedDef = { def: string; label?: string; deck?: string };

export async function pinnedDefinition(word: string, uiLangCode: string): Promise<PinnedDef | null> {
  if (uiLangCode !== "he") return null;
  const id = curriculumWordId(word);
  if (!id) return null;
  try {
    const p = (await getAdminDb().collection("curriculumWords").doc(id).get()).get("pinned") as PinnedDef | undefined;
    return p && typeof p.def === "string" && p.def.trim() ? p : null;
  } catch {
    return null;
  }
}

const pinnedText = (p: PinnedDef) => (p.label ? `(${p.label}) ${p.def}` : p.def);

/** The prompt line that asks for the pinned definition first. */
export function pinnedHint(p: PinnedDef | null): string {
  if (!p) return "";
  return `\nTHE FIRST MEANING IS FIXED (the school's own key-word definition): meanings[0].meaning must be exactly this text, word for word: "${pinnedText(p)}". Its kidsExplanation.explanation (when you write one) is exactly "${p.def}". Its examples use the word in this sense. Do not repeat this sense in another meaning; the word's other meanings follow as usual.`;
}

type PinMeaning = { meaning?: string; examples?: unknown; kidsExplanation?: { explanation?: string; intro?: string } | null };

/** Makes sure the pinned definition is the first meaning, word for word, after
 *  every other check of a new answer (the self-definition rewrite must not
 *  touch it, so the entry is marked selfChecked). The model is asked for it
 *  in the prompt; this puts the exact text in place when it paraphrased or
 *  put the sense lower, and adds it first when it left it out. */
export function applyPinnedFirst<T>(result: T, p: PinnedDef | null): T {
  if (!p) return result;
  const r = result as { meanings?: PinMeaning[]; uncertain?: boolean; suggestedWord?: string | null; selfChecked?: boolean };
  if (!r || !Array.isArray(r.meanings) || r.uncertain === true || String(r.suggestedWord ?? "").trim()) return result;
  const core = (s: unknown) =>
    String(s ?? "")
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/^\s*\([^)]*\)\s*/, "")
      .replace(/[\s.!,;:]+$/u, "")
      .replace(/\s+/g, " ")
      .trim();
  const want = core(p.def);
  const meanings = [...r.meanings];
  let i = meanings.findIndex((m) => core(m?.meaning) === want || core(m?.kidsExplanation?.explanation) === want);
  // The prompt asked for it first: a first meaning that starts the same way is it.
  if (i < 0 && meanings.length && core(meanings[0]?.meaning).slice(0, 12) === want.slice(0, 12)) i = 0;
  const base: PinMeaning = i >= 0 ? meanings.splice(i, 1)[0] : { examples: [] };
  const first: PinMeaning = {
    ...base,
    meaning: pinnedText(p),
    kidsExplanation: base.kidsExplanation ? { ...base.kidsExplanation, explanation: p.def } : base.kidsExplanation,
  };
  return { ...(result as object), meanings: [first, ...meanings], selfChecked: true } as T;
}
