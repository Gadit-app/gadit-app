"use client";

import { useEffect, useState } from "react";
import { ensurePlayWords } from "@/lib/play-content/remote";
import { getCuratedPlayPool } from "@/lib/play-content/curated-play-words";

/**
 * The words of the sample screens (?demo=1) on a screen in a language beyond
 * he/en (Gadi 2026-12-24: everything on the screen in the platform's
 * language): the native starter words of the games, [word, meaning]. null
 * while they load, or when not asked for.
 */
export function useStarterWords(lang: string, on: boolean): Array<[string, string]> | null {
  const [got, setGot] = useState<{ lang: string; words: Array<[string, string]> } | null>(null);
  useEffect(() => {
    if (!on || lang === "he" || lang === "en") return;
    let alive = true;
    void ensurePlayWords(lang).then(() => {
      if (!alive) return;
      setGot({ lang, words: getCuratedPlayPool(lang, true).map((w) => [w.word, w.meaning] as [string, string]) });
    });
    return () => { alive = false; };
  }, [lang, on]);
  return got && got.lang === lang ? got.words : null;
}
