/**
 * Screen texts of a game, translated into a language as data (Gadi
 * 2026-12-24: every game in every language). A translated file holds plain
 * strings, templates with "{n}" style placeholders and plurals
 * ({ one, few, many, other, ... } by Intl.PluralRules). compileCopy turns it
 * into the same shape as the game's English copy, functions included, so a
 * screen reads every language the same way. Whatever is missing or does not
 * read as text stays English (the fallback given).
 *
 * The files are written by scripts/games-copy-build.mjs.
 */

type Raw = Record<string, unknown>;
/** A text that takes values: the names of its arguments in order, the one that picks the plural, numbers in the language's digits. */
export type ArgSpec = { a: string[]; p?: string; loc?: boolean; iso?: string[] };
export type CopySpec = Record<string, ArgSpec>;

const FSI = "⁨", PDI = "⁩";

function pickPlural(v: unknown, n: number, rules: Intl.PluralRules | null): string | null {
  if (typeof v === "string") return v;
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const cat = rules ? rules.select(n) : n === 1 ? "one" : "other";
  const t = o[cat] ?? (n === 1 ? o.one : undefined) ?? o.other;
  return typeof t === "string" ? t : null;
}

function rulesOf(lang: string): Intl.PluralRules | null {
  try { return new Intl.PluralRules(lang); } catch { return null; }
}

/** The fallback's value, with the translated one where it reads right. */
function merge(fb: unknown, raw: unknown, spec: ArgSpec | undefined, lang: string, rules: Intl.PluralRules | null): unknown {
  if (raw === undefined || raw === null) return fb;
  if (typeof fb === "function") {
    if (!spec || !(typeof raw === "string" || (typeof raw === "object" && typeof (raw as Raw).other === "string"))) return fb;
    return (...args: unknown[]) => {
      const vals: Record<string, unknown> = {};
      spec.a.forEach((name, i) => { vals[name] = args[i]; });
      const n = Number(vals[spec.p ?? "n"]);
      const t = pickPlural(raw, Number.isFinite(n) ? n : 0, rules);
      if (t === null) return (fb as (...x: unknown[]) => string)(...args);
      return t.replace(/\{(\w+)\}/g, (all, k: string) => {
        if (!(k in vals)) return all;
        const v = vals[k];
        const s = typeof v === "number" && spec.loc ? v.toLocaleString(lang) : String(v);
        return spec.iso?.includes(k) ? FSI + s + PDI : s;
      });
    };
  }
  if (typeof fb === "string") return typeof raw === "string" && raw.trim() ? raw : fb;
  if (Array.isArray(fb)) {
    return Array.isArray(raw) && raw.length === fb.length && raw.every((x) => typeof x === "string" && x.trim()) ? raw : fb;
  }
  if (fb && typeof fb === "object") {
    if (typeof raw !== "object") return fb;
    const out: Raw = {};
    for (const k of Object.keys(fb as Raw)) out[k] = merge((fb as Raw)[k], (raw as Raw)[k], undefined, lang, rules);
    return out;
  }
  return fb;
}

/** `raw` (one section of a translated file) in the shape of `fallback`, the English copy of the same screen. */
export function compileCopy<T extends object>(raw: unknown, fallback: T, spec: CopySpec, lang: string): T {
  if (!raw || typeof raw !== "object") return fallback;
  const rules = rulesOf(lang);
  const out: Raw = {};
  for (const k of Object.keys(fallback)) out[k] = merge((fallback as Raw)[k], (raw as Raw)[k], spec[k], lang, rules);
  return out as T;
}
