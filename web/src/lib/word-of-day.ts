import { getAdminDb } from "@/lib/firebase-admin";
import { gradeOfMember, nextLevelWords } from "@/lib/journey/level-words";
import { makeWordId } from "@/lib/notebook-save";

/**
 * Word of the day, server side (see lib/word-of-day-copy.ts).
 *
 * One word a day per child: a word of the child's school grade (the same
 * curriculum units the games use, lib/journey/level-words.ts, nothing is
 * generated) that is not in the child's notebook yet. The day's word is kept
 * on the member doc (`wod`), so the child's card and the parent's
 * notification always show the same word, even if the notebook changes
 * during the day. A quick question (three meanings) goes with it; answering
 * saves the word to the child's notebook so the games bring it back.
 */

export type Wod = {
  day: string;
  ui: string;
  word: string;
  meaning: string;
  choices: string[];
  answer: number;
  answered?: boolean;
  correct?: boolean;
};

export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Today in Israel time (the cron and the server's default). */
export function israelDay(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** A day the client sent, accepted only within a day of the server's clock. */
export function cleanDay(v: unknown, now = new Date()): string {
  const s = typeof v === "string" ? v : "";
  if (!DAY_RE.test(s)) return israelDay(now);
  const t = Date.parse(s + "T12:00:00Z");
  return Math.abs(t - now.getTime()) <= 36 * 3600e3 ? s : israelDay(now);
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

const kidUid = (familyId: string, memberId: string) => `${familyId}_${memberId}`;
const notebookLang = (ui: string) => (ui === "he" ? "Hebrew" : "English");

/** The child's word for `day`, made and kept on the member doc when it is not there yet. null when the child has no grade or the language has no grade words. */
export async function wordOfDay(familyId: string, memberId: string, ui: string, day: string): Promise<Wod | null> {
  const db = getAdminDb();
  const ref = db.collection("families").doc(familyId).collection("members").doc(memberId);
  const snap = await ref.get();
  if (!snap.exists) return null;
  const m = snap.data() ?? {};
  const kept = m.wod as Wod | undefined;
  if (kept && kept.day === day && kept.ui === ui && kept.word) return kept;
  const grade = gradeOfMember(m);
  if (grade === null) return null;

  const nb = await db.collection("users").doc(kidUid(familyId, memberId)).collection("notebook").select("word").limit(500).get();
  const have = nb.docs.map((d) => String(d.get("word") ?? "")).filter(Boolean);
  const pool = await nextLevelWords(ui, grade, new Set(), have, 60);
  if (pool.length < 3) return null;

  const pick = pool[hash(`${day}|${memberId}`) % pool.length];
  const others = pool.filter((w) => w.meaning !== pick.meaning && w.word !== pick.word);
  if (others.length < 2) return null;
  const a = others[hash(`${day}|a|${memberId}`) % others.length];
  const rest = others.filter((w) => w.meaning !== a.meaning);
  const b = rest[hash(`${day}|b|${memberId}`) % rest.length] ?? others.find((w) => w !== a);
  if (!b) return null;
  const choices = [pick.meaning, a.meaning, b.meaning];
  // A fixed order for the day, with the right meaning in a different place each day.
  const shift = hash(`${day}|s|${memberId}`) % 3;
  const ordered = [0, 1, 2].map((i) => choices[(i + shift) % 3]);
  const wod: Wod = { day, ui, word: pick.word, meaning: pick.meaning, choices: ordered, answer: ordered.indexOf(pick.meaning) };
  await ref.set({ wod }, { merge: true });
  return wod;
}

/** The child's answer: kept once (the first answer counts), and the word goes into the child's notebook. */
export async function answerWordOfDay(familyId: string, memberId: string, ui: string, day: string, choice: number): Promise<Wod | null> {
  const wod = await wordOfDay(familyId, memberId, ui, day);
  if (!wod) return null;
  const db = getAdminDb();
  if (!wod.answered) {
    wod.answered = true;
    wod.correct = choice === wod.answer;
    await db.collection("families").doc(familyId).collection("members").doc(memberId).set({ wod }, { merge: true });
  }
  const lang = notebookLang(ui);
  const now = new Date().toISOString();
  try {
    await db.collection("users").doc(kidUid(familyId, memberId)).collection("notebook").doc(makeWordId(lang, wod.word)).create({
      word: wod.word,
      language: lang,
      meaning: wod.meaning.slice(0, 500),
      addedAt: now,
      nextReviewAt: now,
      intervalDays: 1,
      timesReviewed: 0,
      timesCorrect: 0,
      from: "word-of-day",
    });
  } catch { /* already in the notebook */ }
  return wod;
}
