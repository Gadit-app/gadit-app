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

/** Gadi's own key-word definition, from his teaching decks (2026-12-15),
 *  stored in curriculumWords/{id}.pinned. On the Hebrew interface the sense it
 *  describes uses exactly this wording (also as that sense's children's text).
 *  It does NOT move the sense: the most common everyday meaning is always first
 *  and field senses come after the general ones, labelled (RULE #4f; Gadi
 *  2026-12-15: "תמיד אנחנו קודם כל שמים את ההגדרה הכי נפוצה שאנשים מכירים").
 *  Context lookups are left alone. */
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

/** The prompt line: the school's wording for that sense, placed by the usual order. */
export function pinnedHint(p: PinnedDef | null): string {
  if (!p) return "";
  const field = p.label ? ` As a field sense it opens with "(${p.label}) " and, like every field sense, comes AFTER all the general everyday senses (RULE #4f).` : "";
  return `\nSCHOOL KEY-WORD WORDING: for the sense this definition describes, the meaning text must be exactly this wording, word for word: "${p.def}". Its kidsExplanation.explanation (when you write one) is the same text.${field} The order of meanings stays as always: the most common everyday meaning first. This sense is first only when it is the word's most common meaning or its only one.`;
}

type PinMeaning = { meaning?: string; examples?: unknown; kidsExplanation?: { explanation?: string; intro?: string } | null };

const LABEL = /^\s*\([^)]*\)\s*/;
const coreText = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(LABEL, "")
    .replace(/[\s.!,;:]+$/u, "")
    .replace(/\s+/g, " ")
    .trim();

/** Puts the exact wording on the sense the model wrote for it, where the model
 *  placed it. A field sense that is not first keeps (or gets) its label. When
 *  the model left the sense out, it is added after the general senses. */
export function applyPinnedSense<T>(result: T, p: PinnedDef | null): T {
  if (!p) return result;
  const r = result as { meanings?: PinMeaning[]; uncertain?: boolean; suggestedWord?: string | null };
  if (!r || !Array.isArray(r.meanings) || r.uncertain === true || String(r.suggestedWord ?? "").trim()) return result;
  const want = coreText(p.def);
  const meanings = [...r.meanings];
  let i = meanings.findIndex((m) => coreText(m?.meaning) === want || coreText(m?.kidsExplanation?.explanation) === want);
  if (i < 0) {
    // Not there: add it at the start of the field senses (after the last general one).
    let at = 0;
    meanings.forEach((m, k) => { if (!LABEL.test(String(m?.meaning ?? ""))) at = k + 1; });
    meanings.splice(at, 0, { meaning: p.def, examples: [] });
    i = at;
  }
  const m = meanings[i];
  const had = String(m?.meaning ?? "").match(LABEL)?.[0]?.trim();
  const label = had ?? (i > 0 && p.label ? `(${p.label})` : "");
  meanings[i] = {
    ...m,
    meaning: label ? `${label} ${p.def}` : p.def,
    kidsExplanation: m?.kidsExplanation ? { ...m.kidsExplanation, explanation: p.def } : m?.kidsExplanation,
  };
  return { ...(result as object), meanings, selfChecked: true } as T;
}
