/** Server-only helpers of the Reader's whole-text study (lib/reader-study.ts). */
import crypto from "node:crypto";

/** The cache key of a text as the Reader splits it: readerStudy/ and readerArt/ share it. */
export function studyKeyOf(lang: string, sentences: string[]): string {
  return crypto.createHash("sha256").update("rs1:" + lang + ":" + sentences.join("\n")).digest("hex").slice(0, 40);
}

/** "he" -> "Hebrew", the language the explanations are written in. */
export function langName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) || "English";
  } catch {
    return "English";
  }
}
