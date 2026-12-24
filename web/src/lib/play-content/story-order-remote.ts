"use client";

/**
 * A story in order in every UI language beyond Hebrew (Gadi 2026-12-24: every
 * game in every language, the stories in the child's own language). A
 * language's stories ship as /play-content/<lang>/story-order.json and are
 * registered into lib/play-content/story-order.ts once per visit, so the
 * game's pick functions stay synchronous and Hebrew costs nothing.
 */
import { hasStoryBank, registerStories } from "./story-order";

const loaded = new Map<string, Promise<void>>();

/** Load and register the stories of `lang` (once per visit). A missing file leaves the game off for that language. */
export function ensureStoryOrder(lang: string): Promise<void> {
  if (lang === "he") return Promise.resolve();
  let p = loaded.get(lang);
  if (!p) {
    p = (async () => {
      try {
        const res = await fetch(`/play-content/${lang}/story-order.json`);
        if (res.ok) registerStories(lang, await res.json());
      } catch { loaded.delete(lang); /* offline: asked again next time */ }
    })();
    loaded.set(lang, p);
  }
  return p;
}

/** Whether the game can play in `lang` now (Hebrew always; another language after ensureStoryOrder). */
export const hasStoryOrder = (lang: string): boolean => hasStoryBank(lang);
