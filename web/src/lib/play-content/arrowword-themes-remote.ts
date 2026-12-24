"use client";

/**
 * Arrowwords by topic in every UI language beyond Hebrew (Gadi 2026-12-24:
 * every game in every language, the words in the child's own language). A
 * language's bank, its topic list and its words, ships as
 * /play-content/<lang>/arrow-themes.json (scripts/arrow-themes-build.mjs) and
 * is registered into arrowword-themes.ts once per visit, so the game's pick
 * functions stay synchronous and Hebrew costs nothing.
 */
import { hasThemeBank, registerThemeBank, themeSetsReady } from "./arrowword-themes";

const loading = new Map<string, Promise<boolean>>();

/** Loads the topic bank of `lang` (once per visit); true when it is ready. A language with no bank, or Hebrew, gives false. */
export function ensureThemeBank(lang: string): Promise<boolean> {
  if (lang === "he") return Promise.resolve(false);
  if (themeSetsReady(lang)) return Promise.resolve(true);
  if (!hasThemeBank(lang)) return Promise.resolve(false);
  let p = loading.get(lang);
  if (!p) {
    p = (async () => {
      try {
        const res = await fetch(`/play-content/${lang}/arrow-themes.json`);
        return res.ok ? registerThemeBank(lang, await res.json()) : false;
      } catch { return false; }
    })();
    // A load that failed (offline, say) is tried again the next time.
    void p.then((ok) => { if (!ok) loading.delete(lang); });
    loading.set(lang, p);
  }
  return p;
}
