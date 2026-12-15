/**
 * Word of the day (Gadi 2026-12-14 idea, built 2026-12-15): one new word a day
 * for each child, from the words of the child's school grade, with a parent
 * notification carrying a question for dinner. Hebrew and English interfaces
 * only (the grade words exist for those two).
 *
 * Gadi approved the wording on 2026-12-15 ("מאשר את הנוסח של מילת היום,
 * תפתח את זה לבודקים"). WOD_OPEN stays false: the card and the parent
 * notification reach tester families only, for a first week.
 */
export const WOD_OPEN = false;
/** The parent notification is on (approved 2026-12-15); while WOD_OPEN is false it goes to tester families only. */
export const WOD_PUSH_ON = true;

export const WOD_LANGS = new Set(["he", "en"]);

export type WodCopy = {
  kicker: string;
  ask: string;
  right: string;
  almost: string;
  saved: string;
  open: string;
  tomorrow: string;
  hear: string;
};

const he: WodCopy = {
  kicker: "מילת היום",
  ask: "מה פירוש המילה?",
  right: "נכון!",
  almost: "כמעט. זה הפירוש:",
  saved: "המילה נשמרה במחברת, והמשחקים יחזרו עליה.",
  open: "לפתוח את המילה",
  tomorrow: "מחר מחכה מילה חדשה.",
  hear: "להשמיע את המילה",
};

const en: WodCopy = {
  kicker: "Word of the day",
  ask: "What does it mean?",
  right: "Right!",
  almost: "Almost. Here is what it means:",
  saved: "The word is saved in the notebook, and the games will bring it back.",
  open: "Open the word",
  tomorrow: "A new word is waiting tomorrow.",
  hear: "Hear the word",
};

export const wodCopy = (lang: string): WodCopy => (lang === "he" ? he : en);

/** The parent's notification. `meaning` ends with a full stop here. */
export function wodPush(lang: string, name: string, word: string, meaning: string): { title: string; body: string } {
  const m = /[.!?…]$/.test(meaning.trim()) ? meaning.trim() : meaning.trim() + ".";
  if (lang === "he") {
    return {
      title: `מילת היום של ${name}`,
      body: `"${word}": ${m} שאלה לארוחת הערב: מה זה "${word}", ומתי משתמשים בזה?`,
    };
  }
  return {
    title: `${name}'s word of the day`,
    body: `"${word}": ${m} A question for dinner: what does "${word}" mean, and when would you use it?`,
  };
}
