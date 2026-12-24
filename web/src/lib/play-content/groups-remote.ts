"use client";

/**
 * Sort into groups in every UI language beyond Hebrew (Gadi 2026-12-24: every
 * game in every language, the words in the child's own language). A
 * language's bank ships as /play-content/<lang>/groups.json and is
 * registered into lib/play-content/groups.ts once per visit, so the game's
 * pick functions stay synchronous and Hebrew costs nothing.
 */
import { hasGroupsBank, registerGroups } from "./groups";

const loaded = new Map<string, Promise<void>>();

/** Load and register the bank of `lang` (once per visit). A missing file leaves the game off for that language. */
export function ensureGroups(lang: string): Promise<void> {
  if (lang === "he") return Promise.resolve();
  let p = loaded.get(lang);
  if (!p) {
    p = (async () => {
      try {
        const res = await fetch(`/play-content/${lang}/groups.json`);
        if (res.ok) registerGroups(lang, ((await res.json()) as { sets?: unknown }).sets);
      } catch { loaded.delete(lang); /* offline: asked again next time */ }
    })();
    loaded.set(lang, p);
  }
  return p;
}

/** Whether the game can play in `lang` now (Hebrew always; another language after ensureGroups). */
export const hasGroups = (lang: string): boolean => hasGroupsBank(lang);
