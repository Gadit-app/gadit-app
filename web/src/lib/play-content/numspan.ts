/**
 * Repeat the numbers (חוזרים על המספרים, game id "numspan", 2026-12-16,
 * wave 7, from the course on teaching language skills: step 1 is the
 * duplication check, and exercise 7 repeats numbers the same way).
 *
 * The course's check (deck slides 29 to 31, practice sheet part 1א): the
 * adult says three two-digit numbers once and the child says them back
 * exactly, in four steps: three even numbers, two even and one odd, one even
 * and two odd, three odd. A child who does not repeat a step is not taken on
 * to the next one: the adult goes back down the ladder to where the child
 * succeeded, so the child always ends with an achievement.
 *
 * Pure logic, no React: the ladder, the numbers of a round and the moves of
 * the check and of practice. The board is components/play/GameNumSpan.tsx;
 * the voice is one recorded clip per number, public/play/voice/num/<n>.mp3
 * (20 to 99, the site's Hebrew voice, each checked by transcription).
 */

export type NumStepId = "one" | "two" | "a" | "b" | "c" | "d" | "four" | "five";
/** `even`: how many of the three numbers are even (the course's steps); absent: any mix. */
export type NumStep = { id: NumStepId; count: number; even?: number };

/** Low to high. The check moves on the first six; practice goes on to four and five numbers. */
export const LADDER: NumStep[] = [
  { id: "one", count: 1 },
  { id: "two", count: 2 },
  { id: "a", count: 3, even: 3 },
  { id: "b", count: 3, even: 2 },
  { id: "c", count: 3, even: 1 },
  { id: "d", count: 3, even: 0 },
  { id: "four", count: 4 },
  { id: "five", count: 5 },
];
export const stepIndex = (id: NumStepId): number => LADDER.findIndex((s) => s.id === id);
/** The check starts at step א and ends at step ד. */
export const CHECK_START = stepIndex("a");
export const CHECK_TOP = stepIndex("d");
export const PRACTICE_ROUNDS = 10;

/** The numbers the voice can say. */
export const NUM_MIN = 20;
export const NUM_MAX = 99;
export const numClip = (n: number) => `/play/voice/num/${n}.mp3`;

/**
 * The numbers of one round. Every number has its own tens (the course's
 * examples: 52 60 94, 80 53 72, 95 70 23, 63 79 51), and the even ones sit
 * in random places, as in the examples.
 */
export function roundNumbers(step: NumStep, rand: () => number = Math.random): number[] {
  const pick = <T,>(xs: T[]): T => xs[Math.min(xs.length - 1, Math.floor(rand() * xs.length))];
  const evenSlots = new Set<number>();
  if (typeof step.even === "number") {
    const slots = Array.from({ length: step.count }, (_, i) => i);
    while (evenSlots.size < step.even) evenSlots.add(slots.splice(Math.floor(rand() * slots.length), 1)[0]);
  }
  const tensLeft = [2, 3, 4, 5, 6, 7, 8, 9];
  const out: number[] = [];
  for (let i = 0; i < step.count; i++) {
    const tens = tensLeft.splice(Math.floor(rand() * tensLeft.length), 1)[0];
    let units: number;
    if (typeof step.even === "number") units = pick(evenSlots.has(i) ? [0, 2, 4, 6, 8] : [1, 3, 5, 7, 9]);
    else units = Math.floor(rand() * 10);
    out.push(tens * 10 + units);
  }
  return out;
}

/** Where the check stands after the rounds so far. */
export type CheckState = {
  idx: number;          // the ladder step being played
  misses: number;       // misses at this step (two end the climb)
  down: boolean;        // the climb ended; going down to a step the child repeats
  top: number;          // the highest step repeated so far (-1: none yet)
  stoppedAt: number;    // the step the climb ended at (-1: it did not end)
  done: boolean;
};
export const checkStart = (): CheckState => ({ idx: CHECK_START, misses: 0, down: false, top: -1, stoppedAt: -1, done: false });

/**
 * One answer of the check. Right on the way up: the next step, or the end
 * after step ד. A miss: once more at the same step with new numbers; a second
 * miss ends the climb and the check goes one step down, and the first step
 * repeated there ends it (the child leaves with a success). At the bottom
 * (one number) a second miss ends it too.
 */
export function checkMove(s: CheckState, right: boolean): CheckState {
  if (right) {
    const top = Math.max(s.top, s.idx);
    if (s.down || s.idx >= CHECK_TOP) return { ...s, top, done: true };
    return { ...s, top, idx: s.idx + 1, misses: 0 };
  }
  if (s.misses === 0) return { ...s, misses: 1 };
  // Two misses at this step.
  if (s.idx === 0) return { ...s, stoppedAt: s.down ? s.stoppedAt : s.idx, done: true };
  return { ...s, stoppedAt: s.down ? s.stoppedAt : s.idx, down: true, idx: s.idx - 1, misses: 0 };
}

/** Practice: two right in a row climb a step, two misses in a row go down one. */
export type PracticeState = { idx: number; streak: number; round: number; right: number; best: number };
export const practiceStart = (idx: number): PracticeState => ({ idx: clampStep(idx), streak: 0, round: 0, right: 0, best: clampStep(idx) - 1 });
export function practiceMove(s: PracticeState, right: boolean): PracticeState {
  const round = s.round + 1;
  if (right) {
    const best = Math.max(s.best, s.idx);
    if (s.streak >= 1) return { idx: Math.min(LADDER.length - 1, s.idx + 1), streak: 0, round, right: s.right + 1, best };
    return { ...s, streak: 1, round, right: s.right + 1, best };
  }
  if (s.streak <= -1) return { ...s, idx: Math.max(0, s.idx - 1), streak: 0, round };
  return { ...s, streak: -1, round };
}
export const clampStep = (i: number) => Math.max(0, Math.min(LADDER.length - 1, Math.floor(Number.isFinite(i) ? i : CHECK_START)));

/** Where practice starts after a check: the step where the climb ended, or four numbers after a full check. */
export const practiceFromCheck = (s: CheckState): number => (s.stoppedAt >= 0 ? s.stoppedAt : Math.min(LADDER.length - 1, CHECK_TOP + 1));

/** Exactly the numbers, in the same order. */
export const sameNumbers = (said: number[], typed: string[]): boolean =>
  said.length === typed.length && said.every((n, i) => String(n) === typed[i]);
