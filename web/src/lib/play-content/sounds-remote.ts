"use client";

/**
 * The sound games' bank in every interface language beyond Hebrew
 * (2026-12-24, "every game in every language"). The bank of a language ships
 * as /play-content/<lang>/sounds.json (scripts/sounds-build.mjs) and is
 * registered into lib/play-content/sounds.ts once per visit; three games play
 * on it: the sound games, "Odd one out" and "Guide words". Hebrew is built in.
 *
 *   await ensureSounds(lang)   load and register the bank (true when it is there)
 *   hasSounds(lang)            the sound games can play (after ensureSounds)
 *   hasOddOne(lang)            "Odd one out" can play
 *   hasGuide(lang)             "Guide words" can play (never ja, zh, th)
 */
import { hasSoundBank, registerSoundBank } from "./sounds";
import { hasOddRounds } from "./oddone";
import { hasGuideRounds } from "./guide-words";

/** The languages with a bank file. */
export const SOUND_LANGS = new Set([
  "en", "ar", "ru", "af", "am", "bn", "cs", "da", "de", "el", "es", "fa", "fil", "fr", "hi", "hu", "id", "it", "ja", "ko",
  "nl", "nr", "nso", "pl", "pt", "sk", "ss", "st", "sw", "th", "tn", "tr", "ts", "uk", "ve", "vi", "xh", "zh-CN", "zh-TW", "zu",
]);

const loading = new Map<string, Promise<boolean>>();

/** Load and register the bank of `lang`, once per visit (a failed load may be tried again). */
export function ensureSounds(lang: string): Promise<boolean> {
  if (lang === "he") return Promise.resolve(true);
  if (!SOUND_LANGS.has(lang)) return Promise.resolve(false);
  let p = loading.get(lang);
  if (!p) {
    p = (async () => {
      try {
        const res = await fetch(`/play-content/${lang}/sounds.json`);
        return res.ok ? registerSoundBank(lang, await res.json()) : false;
      } catch { return false; }
    })();
    loading.set(lang, p);
    const mine = p;
    void p.then((ok) => { if (!ok && loading.get(lang) === mine) loading.delete(lang); });
  }
  return p;
}

/** The sound games can play in `lang` (Hebrew always; another language once its bank is registered). */
export const hasSounds = (lang: string): boolean => hasSoundBank(lang);

const odd = new Map<string, boolean>();
const guide = new Map<string, boolean>();
/** "Odd one out" has enough groups in `lang`'s bank (after ensureSounds). */
export function hasOddOne(lang: string): boolean {
  if (lang === "he") return true;
  if (!hasSoundBank(lang)) return false;
  let v = odd.get(lang);
  if (v === undefined) { v = hasOddRounds(lang); odd.set(lang, v); }
  return v;
}
/** "Guide words" plays a full session in `lang` (after ensureSounds); never in Japanese, Chinese or Thai. */
export function hasGuide(lang: string): boolean {
  if (lang === "he") return true;
  if (!hasSoundBank(lang)) return false;
  let v = guide.get(lang);
  if (v === undefined) { v = hasGuideRounds(lang); guide.set(lang, v); }
  return v;
}
