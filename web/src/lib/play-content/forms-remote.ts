"use client";

/**
 * Word forms in every UI language whose words change form (2026-12-26; Gadi
 * 2026-12-24: every game in every language, the sentences in the child's own
 * language). A language's bank ships as /play-content/<lang>/forms.json
 * (scripts/forms-build.mjs) and is registered into forms.ts before a game
 * starts, so the pick stays synchronous and the Hebrew bank costs nothing.
 *
 * hasForms says, without loading anything, whether a language has a bank
 * (forms-langs.json, written by the same script): the game's card shows only
 * where it is true.
 */
import { formsLoaded, hasForms, registerForms } from "./forms";

export { hasForms };

const loading = new Map<string, Promise<boolean>>();

/** Loads the word forms bank of `lang` (once per visit); true when it is ready. */
export function ensureForms(lang: string): Promise<boolean> {
  if (formsLoaded(lang)) return Promise.resolve(true);
  if (!hasForms(lang)) return Promise.resolve(false);
  let p = loading.get(lang);
  if (!p) {
    p = (async () => {
      try {
        const res = await fetch(`/play-content/${lang}/forms.json`);
        if (!res.ok) return false;
        registerForms(lang, await res.json());
        return formsLoaded(lang);
      } catch { return false; }
    })();
    // A load that failed (offline, say) is tried again the next time.
    void p.then((ok) => { if (!ok) loading.delete(lang); });
    loading.set(lang, p);
  }
  return p;
}

/** The language the game plays its bank in: the player's when it has one, else English, else Hebrew. */
export async function formsBankLang(lang: string): Promise<string> {
  if (await ensureForms(lang)) return lang;
  if (lang !== "en" && await ensureForms("en")) return "en";
  return "he";
}

/** The same, at once, when nothing has to load (Hebrew, or a bank already in memory); null otherwise. */
export function formsBankLangNow(lang: string): string | null {
  return formsLoaded(lang) ? lang : null;
}
