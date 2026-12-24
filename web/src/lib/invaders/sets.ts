import fs from "node:fs";
import path from "node:path";
import { INV_SETS, type InvSet, type InvWord } from "./content";

/**
 * The word set of The Impostor Words in a language (server only). Hebrew is
 * the hand-made set bundled with the code (content.ts); every other UI
 * language has its own file, public/play-content/<lang>/invaders.json
 * (scripts/invaders-build.mjs, Gadi 2026-12-24), read from disk once per
 * server instance (next.config.ts traces the files into the functions that
 * read them). null: no set for that language.
 */
const cache = new Map<string, InvSet | null>();
const LANG = /^[a-z]{2,3}(-[A-Z]{2})?$/;
const ID = /^[a-z0-9-]{1,40}$/;

/** A file's set made safe: only well-formed words and meanings are kept. */
function readSet(lang: string, raw: unknown): InvSet | null {
  const o = (raw && typeof raw === "object" ? raw : {}) as { no?: unknown; words?: unknown };
  const words: InvWord[] = [];
  for (const w of Array.isArray(o.words) ? o.words : []) {
    // a word is part of a Firestore doc id (the progress): never a slash
    if (!w || typeof w.w !== "string" || !w.w.trim() || w.w.includes("/") || typeof w.t !== "string" || !Array.isArray(w.s)) continue;
    const s = (w.s as Array<{ id?: unknown; g?: unknown; b?: unknown }>)
      .filter((m) => typeof m?.id === "string" && ID.test(m.id) && typeof m.g === "string" && m.g.trim())
      .map((m) => ({ id: m.id as string, g: m.g as string, ...(typeof m.b === "string" && m.b ? { b: m.b } : {}) }));
    if (s.length) words.push({ w: w.w, n: typeof w.n === "string" && w.n ? w.n : w.w, t: w.t, s });
  }
  if (!words.length) return null;
  const no = (Array.isArray(o.no) ? o.no : []).filter((p): p is string[] => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === "string"));
  return { lang, no, words };
}

export function invSet(lang: string): InvSet | null {
  if (INV_SETS[lang]) return INV_SETS[lang];
  if (!LANG.test(lang)) return null;
  if (cache.has(lang)) return cache.get(lang)!;
  let set: InvSet | null = null;
  try {
    const file = path.join(process.cwd(), "public", "play-content", lang, "invaders.json");
    set = readSet(lang, JSON.parse(fs.readFileSync(file, "utf8")));
  } catch { set = null; }
  cache.set(lang, set);
  return set;
}
