/**
 * Games that wait for Gadi's approval of their wording (2026-12-12, wave 1 of
 * the Mehadedim-inspired games: build a sentence, connectives, printing).
 * Until then only testers see them; a local test server with
 * NEXT_PUBLIC_SHOW_PREVIEW=1 shows them to anyone.
 *
 * Flip WAVE1_OPEN to true once the wording is approved: the cards, their
 * /play?game= links and the print button then open to every family on the
 * Hebrew interface (the copy is Hebrew first).
 */
export const WAVE1_OPEN = true; // Gadi approved the wording 2026-12-12 ("מאשר הכל")
/** Wave 2 (opposites and synonyms, word forms, spelling twins, "who am I?", holidays): waits for its wording sheet. */
export const WAVE2_OPEN = true; // Gadi approved the wording 2026-12-12 ("מאשר הכל")
/** Wave 3 (first reading: sound games, odd one out, the reading ladder; my own sentence): waits for its wording sheet. */
export const WAVE3_OPEN = true; // Gadi approved the wording 2026-12-13 ("מאשר הכל")
/** Wave 4 (alphabet order, guide words, a strong or a weak letter; from the lesson on teaching language skills): waits for its wording sheet. */
export const WAVE4_OPEN = true; // Gadi approved the wording 2026-12-13 ("מאשר את הכל")
/** Wave 5 (remember the sequence: sounds and syllables, the lesson's duplication exercise): waits for its wording sheet. */
export const WAVE5_OPEN = true; // Gadi approved the wording 2026-12-13 ("מאשר את הכל")
/** Arrowwords by topic (תשחצים לפי נושא, 2026-12-14): the topic screen of the arrowword, Hebrew; waits for its wording sheet. */
export const ARROW_THEMES_OPEN = true; // Gadi approved the wording 2026-12-14 ("מאשר לכם את הטקסט לגבי התשחצים")
/** Wave 6 (from the nirim4kids scan: niqqud to full spelling, a story in order, sort into groups, a word chain, the translation word search): waits for its wording sheet. */
export const WAVE6_OPEN = true; // Gadi approved the wording 2026-12-14 ("מאשר את הנוסח. תפתח עכשיו")
/** The hidden saying of the arrowword (הפתגם הנסתר, 2026-12-14, from the nirim4kids scan): medium and hard Hebrew boards; waits for its wording sheet. */
export const ARROW_SAYINGS_OPEN = true; // Gadi approved the wording 2026-12-15 ("מאשר את הנוסח")
/** Opposites alone and synonyms alone (מילים מנוגדות, מילים נרדפות; Gadi 2026-12-15): two games on the relations bank; waits for its wording. */
export const RELATIONS_SPLIT_OPEN = true; // Gadi approved the wording 2026-12-15 ("אשר הנוסח תפתח עכשיו")
/** Word Jump (קופצים למילה, Gadi 2026-12-15, Hodaya's idea): testers first, until the wording and a first round of play are approved. */
export const JUMP_OPEN = true; // Gadi approved the wording 2026-12-15 ("מאשר לך את הכל")
/** Wave 7 (from the course on teaching language skills, Gadi 2026-12-16): repeat the numbers (the duplication check), made-up words, the snatch game, hear and build the sentence; waits for its wording sheet. */
export const WAVE7_OPEN = false;
/** Letter Jump (קופצים לאותיות, Gadi 2026-12-27, Uriya's idea "סופר מריו אותיות"): the letters door of Word Jump; testers first, Hebrew. */
export const JUMP_LETTERS_OPEN = false;
/** Puzzle (פאזל, Gadi 2026-12-30, Shilat's idea "פזל"): four doors (syllables, letters, sentence, word and definition); testers first, Hebrew and English. */
export const PUZZLE_OPEN = false;
export const PREVIEW_LOCAL = process.env.NEXT_PUBLIC_SHOW_PREVIEW === "1";
