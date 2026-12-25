"use client";

/**
 * The hidden sayings of the arrowword in every UI language beyond Hebrew
 * (2026-12-26): a language's bank ships as /play-content/<lang>/sayings.json
 * (scripts/sayings-build.mjs) and is registered into sayings.ts once per
 * visit, so placeSaying stays synchronous and Hebrew costs nothing.
 */
import { useEffect, useState } from "react";
import { hasSayings, registerSayings, sayingsReady } from "./sayings";

const loading = new Map<string, Promise<boolean>>();

/** Loads the sayings of `lang` (once per visit); true when they are ready. Hebrew is built in; a language with none gives false. */
export function ensureSayings(lang: string): Promise<boolean> {
  if (sayingsReady(lang)) return Promise.resolve(true);
  if (!hasSayings(lang)) return Promise.resolve(false);
  let p = loading.get(lang);
  if (!p) {
    p = (async () => {
      try {
        const res = await fetch(`/play-content/${lang}/sayings.json`);
        return res.ok ? registerSayings(lang, await res.json()) : false;
      } catch { return false; }
    })();
    // A load that failed (offline, say) is tried again the next time.
    void p.then((ok) => { if (!ok) loading.delete(lang); });
    loading.set(lang, p);
  }
  return p;
}

/**
 * True once the sayings of `lang` are in memory or could not come (so a board
 * never waits for long, and never swaps its hidden word for a saying while it
 * is being solved). With `on` false, true at once.
 */
export function useSayingsSettled(lang: string, on: boolean): boolean {
  const now = !on || sayingsReady(lang) || !hasSayings(lang);
  const [settled, setSettled] = useState<string | null>(null);
  useEffect(() => {
    if (now) return;
    let alive = true;
    void ensureSayings(lang).then(() => { if (alive) setSettled(lang); });
    return () => { alive = false; };
  }, [lang, now]);
  return now || settled === lang;
}
