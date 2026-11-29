/**
 * The games area by GOAL (Gadi 2026-11-29, after a mother asked "I want to
 * improve my daughter's reading"): one question at the top, "what shall we
 * practise today?", and a few answers. A goal opens a short path of games in
 * an order where each game prepares the next, and under it the other games
 * that serve the same goal. "All games" keeps the six topics of play-topics.
 *
 * THE TABLE BELOW IS THE ONE PLACE that says which games a goal shows and in
 * what order. Ids are the game ids of the games area, plus the cards that are
 * not in the catalog: world, catch, catch-fair, duel and fort (the fortress).
 *
 * Hebrew and English only for now; the other languages keep the topic tabs
 * until the wording is translated.
 */
export const GOAL_LANGS = ["he", "en"];
export const goalsOnFor = (lang: string) => GOAL_LANGS.includes(lang);

export type Goal = { id: string; icon: string; path: string[]; more: string[] };

export const GOALS: Goal[] = [
  { id: "letters", icon: "letters", path: ["letters", "letterpairs", "vowels", "wheel"], more: ["syllables"] },
  { id: "reading", icon: "read", path: ["vowels", "syllables", "fillblank", "context"], more: ["lens", "wheel", "idiom"] },
  {
    id: "vocab", icon: "notebook", path: ["flashcards", "memory", "quiz"],
    more: ["fort", "world", "duel", "truefalse", "speed", "flashdefs", "twin", "friends", "shade", "root", "passport", "time", "artist"],
  },
  { id: "spelling", icon: "test", path: ["anagram", "build", "wordsearch"], more: ["crossword", "arrowword", "catch", "catch-fair"] },
  { id: "langs", icon: "online", path: ["flashcards", "memory", "quiz", "anagram"], more: ["fort", "world", "truefalse", "catch"] },
];
export const ALL_GOAL_ICON = "play";

type GoalCopy = {
  q: string;
  goals: Record<string, [title: string, sub: string]>;
  all: [title: string, sub: string];
  pathTitle: (goal: string) => string; pathSub: string;
  moreTitle: string; moreSub: string;
  start: string; step: (n: number) => string;
  barTitle: string; from: string; language: string; grade: string;
  srcSmart: string; srcAll: string; allLangs: string; allGrades: string;
  fortTitle: string; fortDesc: string; fortNew: string; myCards: string;
};

const COPY: Record<string, GoalCopy> = {
  he: {
    q: "מה רוצים לתרגל היום?",
    goals: {
      letters: ["אותיות וניקוד", "מכירים את האותיות, הצלילים וסימני הניקוד"],
      reading: ["קריאה", "קוראים הברות, מילים ומשפטים שלמים"],
      vocab: ["אוצר מילים", "לומדים מילים חדשות וזוכרים אותן"],
      spelling: ["כתיב", "כותבים כל מילה נכון, אות אחרי אות"],
      langs: ["לימוד שפות", "לומדים מילים בשפה חדשה, עם התרגום שלהן"],
    },
    all: ["כל המשחקים", "רואים הכול, מסודר לפי נושא"],
    pathTitle: (g) => `המסלול שלנו: ${g}`, pathSub: "משחקים לפי הסדר, כל משחק מכין לבא אחריו",
    moreTitle: "עוד משחקים למטרה הזאת", moreSub: "אחרי המסלול, או סתם בשביל הכיף",
    start: "מתחילים כאן", step: (n) => `שלב ${n}`,
    barTitle: "המילים במשחקים", from: "מאיפה", language: "שפה", grade: "כיתה",
    srcSmart: "אוצר המילים שלי: מילים לחזרה", srcAll: "אוצר המילים שלי: כל המילים",
    allLangs: "כל השפות יחד", allGrades: "כל הכיתות",
    fortTitle: "הדרך למבצר", fortDesc: "רצים אל המבצר ומשחררים את המילים שלכם", fortNew: "חדש", myCards: "הקלפים שלי",
  },
  en: {
    q: "What shall we practise today?",
    goals: {
      letters: ["Letters and vowel signs", "Meet the letters, their sounds and the vowel signs"],
      reading: ["Reading", "Read syllables, words and whole sentences"],
      vocab: ["Vocabulary", "Learn new words and remember them"],
      spelling: ["Spelling", "Write every word right, letter by letter"],
      langs: ["Learning languages", "Learn words in a new language, with their translation"],
    },
    all: ["All games", "See everything, sorted by topic"],
    pathTitle: (g) => `Our path: ${g}`, pathSub: "Play in order, each game prepares the next one",
    moreTitle: "More games for this goal", moreSub: "After the path, or just for fun",
    start: "Start here", step: (n) => `Step ${n}`,
    barTitle: "The words in the games", from: "From", language: "Language", grade: "Grade",
    srcSmart: "My words: words to review", srcAll: "My words: all of them",
    allLangs: "All languages together", allGrades: "All grades",
    fortTitle: "The road to the fortress", fortDesc: "Run to the fortress and set your words free", fortNew: "New", myCards: "My cards",
  },
};
export const goalCopy = (lang: string): GoalCopy => COPY[lang] ?? COPY.en;
