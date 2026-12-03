/**
 * The word-parts line of a Hebrew expression shows the Hebrew words
 * themselves, never their Latin transliteration (Gadi 2026-12-03, "מפי
 * הניסיון": the line read "mi-pi (...) + ha-nissāyōn (...)"; it must read
 * "מפי (...) + הניסיון (...)"). The prompt now asks for that; this repairs
 * the entries written before, at display time and for free: when the origin
 * is Hebrew or Aramaic only and the line has one transliterated part per
 * word of the headword, each part gets its word back. Anything else is
 * returned untouched.
 */
const LATIN_LEAD = /^[A-Za-zÀ-ɏḀ-ỿʿʾʼ‘’'`ˈ-]+(?:\s+[A-Za-zÀ-ɏḀ-ỿʿʾʼ‘’'`ˈ-]+)*/;
const HEBREW = /[א-ת]/;

export function nativeBreakdown(headword: string, breakdown: string, sourceLanguage: string): string {
  const bd = (breakdown || "").trim();
  if (!bd || !/[A-Za-zÀ-ɏḀ-ỿ]{2,}/.test(bd)) return breakdown;
  const src = (sourceLanguage || "").trim();
  // Hebrew or Aramaic only: a part from Greek or Latin keeps its transliteration.
  if (!/^(עברית|ארמית)[א-ת ]*$/.test(src)) return breakdown;
  const words = (headword || "").replace(/[֑-ׇ]/g, "").trim().split(/[\s־-]+/).filter(Boolean);
  if (words.length < 2 || !words.every((w) => HEBREW.test(w))) return breakdown;
  const parts = bd.split(/\s+\+\s+/);
  if (parts.length !== words.length) return breakdown;
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim();
    if (HEBREW.test(part.split("(")[0])) { out.push(part); continue; }
    const m = part.match(LATIN_LEAD);
    const rest = m ? part.slice(m[0].length).trim() : "";
    // The gloss in brackets must follow, or the part is not what we expect.
    if (!m || !/^\(.+\)$/.test(rest)) return breakdown;
    out.push(`${words[i]} ${rest}`);
  }
  return out.join(" + ");
}
