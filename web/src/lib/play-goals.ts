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
 * Hebrew and English are written here; the other 39 languages are in
 * play-goals-langs.json (one array per language, in the order of its `_order`),
 * with the letters goal and the spelling title taken from play-topics.
 */
import langs from "./play-goals-langs.json";
import { topicCopy } from "./play-topics";

export const goalsOnFor = (lang: string) => lang === "he" || lang === "en" || Array.isArray((langs as Record<string, unknown>)[lang]);

export type Goal = { id: string; icon: string; path: string[]; more: string[] };

export const GOALS: Goal[] = [
  // Sound games and odd one out (2026-12-13) come before the letters: they need no reading.
  { id: "letters", icon: "letters", path: ["letters", "letterpairs", "vowels", "wheel"], more: ["sounds", "oddone", "syllables", "abc", "dagesh", "echo"] },
  // Reading climbs one step at a time (the council, 2026-11-29: syllables were followed straight by a whole story):
  // a vowel sign, a syllable, a letter with its vowel said aloud, one sentence, and only then a short story. The idioms come after the path.
  // Build a sentence and connectives (2026-12-12, from the Mehadedim scan) sit with the sentence games.
  { id: "reading", icon: "read", path: ["vowels", "syllables", "wheel", "fillblank", "context"], more: ["ladder", "storyorder", "scramble", "hearbuild", "nonsense", "numspan", "connect", "forms", "mysentence", "lens", "idiom"] },
  {
    id: "vocab", icon: "notebook", path: ["flashcards", "memory", "quiz"],
    // A goal narrows: the games about similar words and about origins stay under "all games".
    more: ["jump", "snatch", "riddles", "opposites", "antonyms", "synonyms", "groups", "fort", "world", "duel", "truefalse", "speed", "flashdefs"],
  },
  { id: "spelling", icon: "test", path: ["anagram", "build", "wordsearch"], more: ["puzzle", "jumpletters", "fullspell", "chain", "crossword", "arrowword", "catch", "catch-fair", "guide"] },
  // Picking this goal also turns the words to the player's other language (PlayClient), so it is not the vocabulary path again.
  { id: "langs", icon: "online", path: ["flashcards", "memory", "truefalse", "anagram"], more: ["quiz", "transsearch", "fort", "world", "catch"] },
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
  srcSmart: string; allLangs: string; allGrades: string;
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
    srcSmart: "אוצר המילים שלי",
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
    srcSmart: "My words",
    allLangs: "All languages together", allGrades: "All grades",
    fortTitle: "The road to the fortress", fortDesc: "Run to the fortress and set your words free", fortNew: "New", myCards: "My cards",
  },
};
const built: Record<string, GoalCopy> = {};
/** "All languages together" (the words-source menu), every interface language (the 41-language audit, 2026-12-26). */
const ALL_LANGS: Record<string, string> = {"ar":"كل اللغات معًا", "ru":"Все языки вместе", "es":"Todos los idiomas juntos", "pt":"Todas as línguas juntas", "fr":"Toutes les langues ensemble", "de":"Alle Sprachen zusammen", "cs":"Všechny jazyky dohromady", "sk":"Všetky jazyky spolu", "it":"Tutte le lingue insieme", "ja":"すべての言語をまとめて", "hi":"सभी भाषाएँ एक साथ", "am":"ሁሉም ቋንቋዎች በአንድ ላይ", "uk":"Усі мови разом", "tr":"Tüm diller birlikte", "pl":"Wszystkie języki razem", "fa":"همه زبان‌ها با هم", "id":"Semua bahasa sekaligus", "nl":"Alle talen samen", "el":"Όλες οι γλώσσες μαζί", "zu":"Zonke izilimi ndawonye", "vi":"Tất cả ngôn ngữ cùng lúc", "fil":"Lahat ng wika nang sabay", "af":"Al die tale saam", "sw":"Lugha zote pamoja", "zh-CN":"所有语言一起", "zh-TW":"所有語言一起", "ko":"모든 언어 함께", "th":"ทุกภาษารวมกัน", "bn":"সব ভাষা একসাথে", "da":"Alle sprog samlet", "hu":"Az összes nyelv együtt", "xh":"Zonke iilwimi kunye", "nso":"Maleme ka moka mmogo", "tn":"Dipuo tsotlhe mmogo", "st":"Dipuo tsohle hammoho", "ts":"Tindzimi hinkwato swin'we", "ss":"Tonkhe tilwimi ndzawonye", "ve":"Nyambo dzoṱhe khathihi", "nr":"Woke amalimi ndawonye"};

export function goalCopy(lang: string): GoalCopy {
  if (COPY[lang]) return COPY[lang];
  if (built[lang]) return built[lang];
  const order = (langs as unknown as { _order: string[] })._order;
  const row = (langs as unknown as Record<string, string[]>)[lang];
  if (!Array.isArray(row) || row.length !== order.length) return COPY.en;
  const v = Object.fromEntries(order.map((k, i) => [k, row[i]])) as Record<string, string>;
  const tc = topicCopy(lang);
  return (built[lang] = {
    q: v.q,
    goals: {
      letters: tc.letters,
      reading: [v.readingTitle, v.readingSub],
      vocab: [v.vocabTitle, v.vocabSub],
      spelling: [tc.spelling[0], v.spellingSub],
      langs: [v.langsTitle, v.langsSub],
    },
    all: [v.allTitle, v.allSub],
    pathTitle: (g) => v.pathTitle.replace("{g}", g), pathSub: v.pathSub,
    moreTitle: v.moreTitle, moreSub: v.moreSub,
    start: v.start, step: (n) => v.step.replace("{n}", String(n)),
    barTitle: v.barTitle, from: v.from, language: v.language, grade: v.grade,
    srcSmart: v.srcSmart.split(/[:：፦]/)[0].trim(), allLangs: ALL_LANGS[lang] ?? COPY.en.allLangs, allGrades: v.allGrades,
    fortTitle: v.fortTitle, fortDesc: v.fortDesc, fortNew: v.fortNew, myCards: v.myCards,
  });
}
