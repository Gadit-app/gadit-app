"use client";

/**
 * "Build a sentence" on the child's own words (2026-12-12, משפט מבולבל, from
 * the Mehadedim scan: their "mixed-up sentences" pages, wave 1 of the
 * council's plan). Every notebook word already carries example sentences;
 * one of them per word comes back with its words shuffled, and the child
 * taps them into order. It is the lesson's "build a sentence" step, played
 * on the notebook instead of a workbook page.
 *
 * The sentences carry no list of other right orders, so a different order
 * is checked on the server (/api/play/sentence-order) before the child is
 * told it is wrong: Hebrew allows several.
 */
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { shuffle, usableFillBlankExamples, wordLangOf, SESSION_SIZE, type PlayWord } from "@/lib/play-engine";
import { isNoSpaceLang, sentenceTiles, SENTENCE_END } from "@/lib/sentence-tiles";
import { GameSentenceBuilder } from "./learn/GameSentenceBuilder";
import type { PlayT } from "./GameQuiz";
import SENTENCE_LANGS from "./sentence-games-langs.json";

/** Every interface language (2026-12-24): the order check (/api/play/sentence-order) knows them all. */
const ORDER_LANGS = new Set(["he", "en", "ar", "ru", "es", "pt", "fr", "de", "it", "nl", "pl", "uk", "tr", "cs", "sk", "el", "hu", "da", "af", "id", "vi", "fil", "sw", "zu", "xh", "fa", "hi",
  "ja", "am", "zh-CN", "zh-TW", "ko", "th", "bn", "nso", "tn", "st", "ts", "ss", "ve", "nr"]);

/** One sentence, three to eight words: short enough to hold in mind, long enough to have an order. */
const fits = (s: string, lang: string) => {
  const n = sentenceTiles(s, lang).tiles.length;
  const body = s.trim().replace(SENTENCE_END, "");
  // Two sentences in one example are left out (no space after the full stop in Japanese and Chinese).
  return n >= 3 && n <= 8 && !(isNoSpaceLang(lang) ? /[。！？.!?]/u : /[.!?…؟।።]\s+\S/u).test(body);
};

/**
 * The sentences a session plays, all in one language: the biggest language
 * group of the pool, one sentence per word, each using the word itself.
 */
export function scrambleSentences(pool: PlayWord[]): { lang: string; sentences: string[] } {
  const groups = new Map<string, Array<{ word: string; options: string[] }>>();
  for (const p of pool) {
    const code = wordLangOf(p);
    const options = usableFillBlankExamples(p).filter((s) => fits(s, code));
    if (!options.length) continue;
    // Only the languages the order check knows (/api/play/sentence-order).
    if (!ORDER_LANGS.has(code)) continue;
    const g = groups.get(code) ?? [];
    g.push({ word: p.word, options });
    groups.set(code, g);
  }
  let best: { lang: string; items: Array<{ word: string; options: string[] }> } = { lang: "", items: [] };
  for (const [code, items] of groups) if (items.length > best.items.length) best = { lang: code, items };
  const seen = new Set<string>();
  const sentences: string[] = [];
  for (const it of shuffle(best.items)) {
    const s = shuffle(it.options).find((x) => !seen.has(x.trim()));
    if (!s) continue;
    seen.add(s.trim());
    sentences.push(s.trim());
    if (sentences.length >= SESSION_SIZE.scramble) break;
  }
  return { lang: best.lang, sentences };
}

export function GameScramble({ pool, onExit, lang, t }: { pool: PlayWord[]; onExit: () => void; lang: string; t: PlayT }) {
  const { user } = useAuth();
  // Chosen once when the game opens: the page refreshes its pool in the
  // background, and a new pool mid-game swapped the sentence under the
  // tiles (QA 2026-12-12: round 2 showed one sentence and judged another).
  const [set] = useState(() => scrambleSentences(pool));
  // Opened by a link on a notebook with no usable sentence: back to the menu, never an empty 0/0.
  useEffect(() => { if (!set.sentences.length) onExit(); }, [set, onExit]);
  const checkAlt = useCallback(async (sentence: string, built: string) => {
    if (!user) return false;
    try {
      const r = await fetch("/api/play/sentence-order", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ lang: set.lang, sentence, built }),
      });
      if (!r.ok) return false;
      return (await r.json()).ok === true;
    } catch {
      return false;
    }
  }, [user, set.lang]);

  return (
    <GameSentenceBuilder
      sentences={set.sentences}
      checkAlt={checkAlt}
      onExit={onExit}
      lang={lang}
      t={t}
      audioLang={set.lang || lang}
    />
  );
}

/**
 * Hear and build the sentence (שומעים ובונים את המשפט, game id "hearbuild",
 * 2026-12-16, wave 7, the course's exercise 8: a whole sentence is said and
 * repeated exactly). The same sentences as "build a sentence", each heard
 * before its tiles appear. Hebrew at first; every language since 2026-12-24
 * (the app's voice reads each one in its own language).
 */
export function hearSentences(pool: PlayWord[]): { lang: string; sentences: string[] } {
  return scrambleSentences(pool);
}

/** The other 39 interface languages (scripts/sound-games-copy.mjs, 2026-12-24). */
const SG_ROWS = SENTENCE_LANGS as Record<string, { title: string; desc: string }>;
const fromRows = (k: "title" | "desc") => Object.fromEntries(Object.entries(SG_ROWS).map(([l, r]) => [l, r[k]]));
export const HEARBUILD_TITLE: Record<string, string> = { ...fromRows("title"), he: "שומעים ובונים את המשפט", en: "Hear and build the sentence" };
export const HEARBUILD_DESC: Record<string, string> = {
  ...fromRows("desc"),
  he: "שומעים משפט שלם פעם אחת, בלי לראות אותו, ובונים אותו בדיוק מהמילים",
  en: "Hear a whole sentence once, without seeing it, and build it exactly from its words",
};

export function GameHearBuild({ pool, onExit, lang, t }: { pool: PlayWord[]; onExit: () => void; lang: string; t: PlayT }) {
  const { user } = useAuth();
  const [set] = useState(() => hearSentences(pool));
  useEffect(() => { if (!set.sentences.length) onExit(); }, [set, onExit]);
  const checkAlt = useCallback(async (sentence: string, built: string) => {
    if (!user) return false;
    try {
      const r = await fetch("/api/play/sentence-order", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ lang: set.lang, sentence, built }),
      });
      if (!r.ok) return false;
      return (await r.json()).ok === true;
    } catch {
      return false;
    }
  }, [user, set.lang]);
  return (
    <GameSentenceBuilder
      sentences={set.sentences}
      checkAlt={checkAlt}
      title={HEARBUILD_TITLE[lang] ?? HEARBUILD_TITLE.en}
      onExit={onExit}
      lang={lang}
      t={t}
      audioLang={set.lang || lang}
      listen
    />
  );
}
