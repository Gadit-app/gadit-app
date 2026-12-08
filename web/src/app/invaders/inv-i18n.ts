/**
 * The Invading Words: screen texts. Hebrew first (the words are Hebrew in
 * this first step); English for a tester whose screen is in English. The
 * other languages come when the game opens to everyone.
 * Hebrew speaks to the children in the plural (Gadi's rule).
 */
export type InvCopy = {
  title: string;
  sub: string;
  start: string;
  loading: string;
  notOpen: string;
  noWords: string;
  otherLang: string;
  yourWord: (i: number, n: number) => string;
  goal: (n: number) => string;
  go: string;
  tip: (w: string) => string;
  impostor: (w: string) => string;
  allFound: string;
  someFound: (k: number, n: number) => string;
  missed: string;
  knownNow: string;
  wordies: (n: number) => string;
  next: string;
  more: string;
  back: string;
  hear: string;
  roundDone: string;
  newToday: (n: number) => string;
  newTodayNone: string;
  speed: string;
  speedName: Record<"slow" | "mid" | "fast", string>;
};

const iso = (s: string) => `⁨${s}⁩`;

/** Hebrew counts meanings (feminine) in words, not digits: "את שתי ההגדרות", "את כל שלוש ההגדרות". */
const HE_COUNT = ["", "אחת", "שתי", "שלוש", "ארבע", "חמש", "שש", "שבע", "שמונה", "תשע", "עשר"];
const heGoal = (n: number) =>
  n === 1
    ? "תפסו את ההגדרה שלה, והיזהרו מהמתחזות"
    : n === 2
      ? "תפסו את שתי ההגדרות שלה, והיזהרו מהמתחזות"
      : `תפסו את כל ${HE_COUNT[n] ?? n} ההגדרות שלה, והיזהרו מהמתחזות`;

const HE: InvCopy = {
  title: "מילים פולשות",
  sub: "מילים מתחפשות נופלות מהשמיים. תפסו רק את ההגדרות האמיתיות של המילה.",
  start: "מתחילים",
  loading: "טוענים מילים",
  notOpen: "המשחק הזה עוד בבנייה, ובינתיים פתוח רק לבודקים.",
  noWords: "אין עדיין מילים למשחק הזה.",
  otherLang: "בינתיים המשחק הזה בעברית בלבד.",
  yourWord: (i, n) => `מילה ${i} מתוך ${n}`,
  goal: heGoal,
  go: "קדימה",
  tip: (w) => `תפסו את ההגדרות של ${iso(w)}`,
  impostor: (w) => `מתחזה! זו המילה ${iso(w)}`,
  allFound: "תפסתם את כל ההגדרות!",
  someFound: (k, n) => `תפסתם ${k} מתוך ${n} הגדרות`,
  missed: "עוד נחזור אליה",
  knownNow: "עכשיו אתם יודעים אותה",
  wordies: (n) => `+${n} Wordies`,
  next: "למילה הבאה",
  more: "עוד מילים",
  back: "חזרה למשחקים",
  hear: "השמיעו את המילה",
  roundDone: "סיבוב שלם!",
  newToday: (n) => (n === 1 ? "היום הכרתם הגדרה חדשה אחת" : `היום הכרתם ${n} הגדרות חדשות`),
  newTodayNone: "היום חזרתם על הגדרות שכבר הכרתם",
  speed: "מהירות",
  speedName: { slow: "איטי", mid: "בינוני", fast: "מהיר" },
};

const EN: InvCopy = {
  title: "The Impostor Words",
  sub: "Words in disguise fall from the sky. Catch only the real definitions of the word.",
  start: "Start",
  loading: "Loading words",
  notOpen: "This game is still being built and is open to testers only.",
  noWords: "There are no words for this game yet.",
  otherLang: "For now this game is in Hebrew only.",
  yourWord: (i, n) => `Word ${i} of ${n}`,
  goal: (n) => (n === 1 ? "Catch its definition and watch out for impostors" : `Catch all ${n} of its definitions and watch out for impostors`),
  go: "Go",
  tip: (w) => `Catch the definitions of ${iso(w)}`,
  impostor: (w) => `Impostor! That's the word ${iso(w)}`,
  allFound: "You caught every definition!",
  someFound: (k, n) => `You caught ${k} of ${n} definitions`,
  missed: "We'll come back to it",
  knownNow: "Now you know it",
  wordies: (n) => `+${n} Wordies`,
  next: "Next word",
  more: "More words",
  back: "Back to games",
  hear: "Hear the word",
  roundDone: "Round complete!",
  newToday: (n) => (n === 1 ? "Today you met one new definition" : `Today you met ${n} new definitions`),
  newTodayNone: "Today you practised definitions you already knew",
  speed: "Speed",
  speedName: { slow: "Slow", mid: "Medium", fast: "Fast" },
};

export const invCopy = (lang: string): InvCopy => (lang === "he" ? HE : EN);
