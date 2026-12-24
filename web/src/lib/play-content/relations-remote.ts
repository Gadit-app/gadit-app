"use client";

/**
 * The opposites and synonyms bank and the connecting words bank in every UI
 * language beyond Hebrew (Gadi 2026-12-24: every game in every language,
 * the words in the child's own language). Each language's bank ships as
 * /play-content/<lang>/relations.json and connectives.json
 * (scripts/choose-games-build.mjs) and is registered into relations.ts and
 * connectives.ts before a game starts, so the pick functions stay
 * synchronous and the Hebrew banks cost nothing.
 *
 * hasRelations / hasConnectives say, without loading anything, whether a
 * language has a bank (lib/play-content/choose-content-langs.json, written by
 * the same script): the games' cards show only where it is true.
 */
import { hasRelations, registerRelations, relationsLoaded } from "./relations";
import { connectivesLoaded, hasConnectives, registerConnectives } from "./connectives";

export { hasRelations, hasConnectives };

type Game = "relations" | "connectives";
const GAMES: Record<Game, { has: (l: string) => boolean; loaded: (l: string) => boolean; register: (l: string, data: unknown) => void }> = {
  relations: { has: hasRelations, loaded: relationsLoaded, register: registerRelations },
  connectives: { has: hasConnectives, loaded: connectivesLoaded, register: registerConnectives },
};
const loading = new Map<string, Promise<boolean>>();

function ensure(game: Game, lang: string): Promise<boolean> {
  const g = GAMES[game];
  if (g.loaded(lang)) return Promise.resolve(true);
  if (!g.has(lang)) return Promise.resolve(false);
  const k = `${game}:${lang}`;
  let p = loading.get(k);
  if (!p) {
    p = (async () => {
      try {
        const res = await fetch(`/play-content/${lang}/${game}.json`);
        if (!res.ok) return false;
        g.register(lang, await res.json());
        return g.loaded(lang);
      } catch { return false; }
    })();
    // A load that failed (offline, say) is tried again the next time.
    void p.then((ok) => { if (!ok) loading.delete(k); });
    loading.set(k, p);
  }
  return p;
}

/** Loads the opposites and synonyms bank of `lang` (once per visit); true when it is ready. */
export function ensureRelations(lang: string): Promise<boolean> {
  return ensure("relations", lang);
}

/** Loads the connecting words bank of `lang` (once per visit); true when it is ready. */
export function ensureConnectives(lang: string): Promise<boolean> {
  return ensure("connectives", lang);
}

/** The language a game plays its bank in: the player's when it has one, else English, else Hebrew. */
export async function bankLangFor(game: Game, lang: string): Promise<string> {
  if (await ensure(game, lang)) return lang;
  if (lang !== "en" && await ensure(game, "en")) return "en";
  return "he";
}

/** The same, at once, when nothing has to load (Hebrew, or a bank already in memory); null otherwise. */
export function bankLangNow(game: Game, lang: string): string | null {
  return GAMES[game].loaded(lang) ? lang : null;
}
