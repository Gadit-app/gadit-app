"use client";

/**
 * Topic duels in the player's own language (Gadi 2026-12-24: every game in
 * every UI language, words and interface). The topic duel used to be
 * English and Hebrew word pairs from the dictation sets, on he/en only, so a
 * child on the English interface met Hebrew words. Now the questions come
 * from the curated starter words of the interface language (built in for
 * he/en, /play-content/<lang>/play-words.json for the other 39): the word
 * and its definition, both in that language.
 *
 * One "everyday words" topic per language for now (the starter words carry
 * no topic grouping). Online matchmaking keeps its own questions (lib/duel.ts
 * topicQuestions, on the server).
 */
import { buildQuizQuestions } from "@/lib/play-engine";
import { getCuratedPlayPool } from "@/lib/play-content/curated-play-words";
import { ensurePlayWords } from "@/lib/play-content/remote";
import { DUEL_ROUNDS, type DuelQuestion } from "@/lib/duel";

/** Eight questions on the starter words of `lang`, or null when that
 *  language has too few (its file is missing): never another language's words. */
export async function nativeTopicQuestions(lang: string, kids: boolean): Promise<DuelQuestion[] | null> {
  await ensurePlayWords(lang);
  // Only words of this very language: a missing file falls back to English there.
  const pool = getCuratedPlayPool(lang, kids).filter((p) => p.language === lang);
  if (pool.length < 4) return null;
  const qs = buildQuizQuestions(pool, DUEL_ROUNDS).map((q) => ({ prompt: q.prompt, options: q.options, correctIdx: q.correctIdx }));
  return qs.length >= 3 ? qs : null;
}
