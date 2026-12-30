/**
 * The Bagrut prep catalog (Gadi 2026-12-16): every main Bagrut questionnaire
 * of the text-heavy subjects, by stream, as the student meets it: stream →
 * subject → questionnaire → chapter → topic or work. Each chapter carries the
 * exam's own rules (how many questions out of how many, points, usual point
 * splits), so the questions Gadit writes match that questionnaire.
 *
 * Source: a research pass over the Ministry's papers and focus lists as found
 * on mirror sites and search results, 2026-12-16 (the Ministry's own sites
 * refuse scripts). 0 means "not known"; `est` marks a per-question value that
 * is our estimate, used only to write questions and never shown as a rule.
 *
 * No real Bagrut question and no protected literary text is stored here:
 * questions are Gadit's own, in the exam's style, and a poem or a story comes
 * from the student's own book (photographed or pasted).
 */

export type Stream = "mamlachti" | "mamad" | "haredi";
/** student: the work's text comes from the student's book; optional: a text helps but is not needed; none: a knowledge topic. */
export type TextFrom = "student" | "optional" | "none";

export type BagrutTopic = { id: string; title: string; by?: string };
export type BagrutChapter = {
  id: string;
  name: string;
  /** The exam's rule: answer `answer` of `outOf` questions here (0 = not known). */
  answer: number;
  outOf: number;
  /** Points for the whole chapter (0 = not known), and for one question in it. */
  points: number;
  perQuestion: number;
  /** perQuestion and splits are our estimate: never shown as the exam's rule. */
  est?: boolean;
  /** Usual splits of one question into sections (e.g. 8+4). */
  splits: number[][];
  textFrom: TextFrom;
  /** What a question here usually asks about, for the question writer. */
  focus: string;
  topics: BagrutTopic[];
  /** English papers (2026-12-30): Gadit writes the unseen text, the task or the vocabulary items itself. */
  en?: EnSpec;
};

/**
 * English (Gadi 2026-12-30). The question formats of the Ministry's reading
 * papers: mc = circle the correct answer (4 options); two = put a tick by the
 * TWO correct answers (6 options); complete = complete the sentence or the
 * answer; answer = a short answer; two_answers = give TWO answers.
 */
export type EnFormat = "mc" | "two" | "complete" | "answer" | "two_answers";
export type EnRubric = { id: string; name: string; en: string; points: number; need: string };
export type EnSpec =
  | {
      kind: "reading";
      /** Words in the text, and its paragraphs (numbered I, II, III as on the paper). */
      words: [number, number];
      paragraphs: number;
      /** The paper's questions, in order: format and points. */
      items: Array<{ format: EnFormat; points: number }>;
      /** The kind of text and its level, for the writer. */
      genre: string;
      level: string;
      /** How many underlined words get a glossary (Module E). */
      glossary?: number;
      /** No dictionary in this exam (Module E). */
      noDictionary?: boolean;
    }
  | {
      kind: "writing";
      words: [number, number];
      genre: string;
      level: string;
      /** The task is written in paragraphs (Module G), or paragraphing is not marked (Module C). */
      paragraphs: boolean;
      /** The criteria; weights are our estimate when `rubricEst`. */
      rubric: EnRubric[];
      rubricEst: boolean;
      /** Points taken off for length: [at least this many words, minus points], longest first. */
      length: Array<[number, number]>;
      lengthEst: boolean;
    }
  | {
      kind: "vocab";
      /** Match `match` of 6 items to definitions, `perMatch` points each, in `questions` questions. */
      questions: number;
      match: number;
      perMatch: number;
    };

export type BagrutExam = {
  id: string;
  code: string;
  streams: Stream[];
  subject: string;
  name: string;
  /** Which track, as the student knows it (regular 70%, flexible 35%, cluster). */
  track: string;
  /** 0 = not known. */
  minutes: number;
  /** Ready for practice; the others show as coming soon. */
  ready: boolean;
  note?: string;
  /** English: the levels (units, יחידות לימוד) this paper belongs to. */
  units?: number[];
  chapters: BagrutChapter[];
};

export const STREAMS: Array<{ id: Stream; name: string; sub: string }> = [
  { id: "haredi", name: "חינוך חרדי", sub: "שאלונים לבתי הספר בחינוך החרדי" },
  { id: "mamlachti", name: "ממלכתי", sub: "שאלונים לבתי הספר הממלכתיים" },
  { id: "mamad", name: "ממלכתי-דתי", sub: "שאלונים לבתי הספר בחמ\"ד" },
];

export const SUBJECTS: Array<{ id: string; name: string }> = [
  { id: "literature", name: "ספרות" },
  { id: "tanach", name: "תנ\"ך" },
  { id: "history", name: "היסטוריה" },
  { id: "civics", name: "אזרחות" },
  { id: "hebrew", name: "עברית: הבנה, הבעה ולשון" },
  { id: "machshava", name: "מחשבת ישראל" },
  { id: "torah", name: "תושב\"ע ותלמוד" },
  { id: "english", name: "אנגלית" },
];

/** English is chosen by level first; the papers are the same in every stream. */
export const EN_LEVELS: Array<{ units: number; name: string; sub: string }> = [
  { units: 3, name: "3 יחידות לימוד", sub: "שאלונים A ו-C, בחינה בעל פה ממוחשבת (BOOST), וספרות בהערכה בבית הספר" },
  { units: 4, name: "4 יחידות לימוד", sub: "שאלונים C ו-E, בחינה בעל פה ממוחשבת (COBE), וספרות בהערכה בבית הספר" },
  { units: 5, name: "5 יחידות לימוד", sub: "שאלונים E ו-G, בחינה בעל פה ממוחשבת (COBE), וספרות בהערכה בבית הספר" },
];

const t = (title: string, by?: string): BagrutTopic => ({ id: slug(title), title, ...(by ? { by } : {}) });
const ts = (...titles: string[]) => titles.map((x) => t(x));
function slug(s: string): string {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return "w" + h.toString(36);
}

const THIRD = 50 / 3; // 16⅔
const TWO_THIRDS = 100 / 3; // 33⅓

const OLD = "בגרות רגילה, 70%";
const FLEX = "בגרות גמישה, 35%";
const FLEX_NOTE = "בבגרות הגמישה הבחינה החיצונית היא 35% מהציון. עוד 35% הם שתי משימות, ו-30% הערכה בבית הספר.";

// ---------- literature works (shared by the questionnaires that use them) ----------
const HAREDI_MEDIEVAL = [
  t("ויהי בחצי הלילה", "ר' ינאי"), t("ובכן גדולים מעשי אלוקינו", "ר' אלעזר הקליר"), t("אזכרה אלוקים ואהמיה", "אמתי בן שפטיה"),
  t("ידיד נפש", "ר' אלעזר אזכרי"), t("ציון הלא תשאלי", "ר' יהודה הלוי"), t("לבי במזרח", "ר' יהודה הלוי"),
  t("הבא מבול", "ר' יהודה הלוי"), t("ישנה בחיק ילדות", "ר' יהודה הלוי"), t("ראה שמש", "ר' שלמה אבן גבירול"),
  t("שביה עניה", "ר' שלמה אבן גבירול"), t("שחר אבקשך", "ר' שלמה אבן גבירול"), t("שאלוני סעפי", "ר' שלמה אבן גבירול"),
  t("כתנות פסים", "ר' משה אבן עזרא"), t("גלגל ומזלות כמעמדם", "ר' אברהם אבן עזרא"), t("אשכים לבית השר", "ר' אברהם אבן עזרא"),
  t("אהבת הדסה", "ר' שלום שבזי"),
];
const HAREDI_MODERN = [
  t("ערגה", "ה. תראל"), t("אדמה", "ה. תראל"), t("הונאה", "ה. תראל"), t("סולמות", "ה. תראל"), t("הרוח הזו", "ה. תראל"),
  t("חשבון נפש", "א. מרגלית"), t("כרחם אב", "א. מרגלית"), t("הזמן", "א. מרגלית"), t("רחל", "א. מרגלית"),
  t("בינתיים", "צ. יאיר"), t("צרור", "צ. יאיר"), t("התמונה והמסגרת", "צ. יאיר"), t("ביטול", "צ. יאיר"), t("עניותי ועשרך", "צ. יאיר"),
  t("מי ששב...", "מרדכי אלעי"), t("בעל תשובה", "מרדכי אלעי"), t("יצר הלב", "מרדכי אלעי"),
  t("ממלכת דמיון", "רינה בת חיים"), t("תפילת המשורר", "רינה בת חיים"),
  t("זה מן", "ר. לינטופ"), t("הארה", "ר. לינטופ"), t("קחוון במחנה הריכוז", "ח. ברונשטיין"), t("בר מצוות הבן", "ח. ברונשטיין"),
  t("המבריח הקטן", "הנריקה לאזו ברט"), t("רעב", "ה. נקלן"),
];
const HAREDI_PROSE = [
  t("אחד מאלה", "ד. זריצקי"), t("מעשה בזוג נעליים", "ד. זריצקי"), t("הלילה", "ד. זריצקי"),
  t("חיים שמי", "הרב משה פראגר"), t("וגילו ברעדה", "א. כי טוב"), t("תבואת השיגעון", "ר' נחמן מברסלב"),
  t("סיפור על סיפור", "א. חיות"), t("השליחות", "י. כהן"),
];
const HAREDI_NOVELLA = [t("וולודיה נכסף להתפלל", "הרב דוד זריצקי"), t("אדם שיש לו שעה", "ח. הרצברג")];
const STATE_STORY = [t("חג מולד אחד", "טרומן קפוטה")];
const STATE_DRAMA = [
  t("אנטיגונה", "סופוקלס"), t("אדיפוס המלך", "סופוקלס"), t("המלט", "שייקספיר"), t("המלך ליר", "שייקספיר"),
  t("מקבת", "שייקספיר"), t("אותלו", "שייקספיר"), t("רומיאו ויוליה", "שייקספיר"),
];
const STATE_NOVEL = [t("1984", "ג'ורג' אורוול")];
const STATE_POETRY = [
  t("ישנה בחיק ילדות", "יהודה הלוי"), t("זמן הנערות חלף", "טודרוס אבולעאפיה"), t("הכניסיני תחת כנפך", "ח. נ. ביאליק"),
  t("היא יושבה לחלון", "ח. נ. ביאליק"), t("עוד חוזר הניגון", "נתן אלתרמן"), t("להשאיר", "שלמה טנאי"),
  t("איתקה", "קונסטנטינוס קוואפיס"), t("חצי האי", "שיימוס היני"), t("זמר נוגה", "רחל"), t("ימים לבנים", "לאה גולדברג"),
  t("הילדים", "יהודה עמיחי"), t("השחיינים", "אגי משעול"),
];

const LIT_POEM = "שיר: הדובר, תהליך או שינוי בשיר, הקשר בין הכותרת לשיר, סמלים, חזרות, דימוי ומטאפורה, האנשה, ניגוד, הבית האחרון, רמיזה למקורות";
const LIT_MEDIEVAL = "פיוט ושיר מימי הביניים: הדובר, הרעיון, שיבוץ ורמיזה למקורות, מבנה, חריזה, ניגוד, דימויים";
const LIT_STORY = "סיפור: דמויות ואפיון, קונפליקט, נקודת מפנה, המספר, פתיחה וסיום, מוטיב, המסר";
const LIT_DRAMA = "מחזה: דמויות, קונפליקט, מבנה המחזה, נקודת מפנה, הטרגי, משמעות סמלית, הרעיון";
const LIT_NOVEL = "רומן או נובלה: דמות ושינוי, יחסים בין דמויות, מוטיבים, ביקורת חברתית, המספר, הרעיון";

// ---------- shared knowledge topics ----------
const TANACH_CHOICE = ts("שיבת ציון", "נביא ונבואה", "חוק וחברה", "מזמורי תהלים", "ספרות החכמה");
const WW2 = ts("המעבר של גרמניה מדמוקרטיה לדיקטטורה נאצית", "\"הסדר החדש\" של הנאצים", "המדיניות כלפי היהודים בשטחי הכיבוש עד סוף 1941", "דרכי ההתמודדות של היהודים בגטאות", "\"הפתרון הסופי\"");
const CIVICS_ALL = ts(
  "הרקע ההיסטורי להקמת המדינה", "הכרזת העצמאות", "הרעיון הלאומי", "אופייה של מדינת ישראל", "מיעוטים בישראל",
  "עקרונות הדמוקרטיה", "זכויות האדם והאזרח", "רשויות השלטון",
);
const HIST_FOCUS = "שאלה בהיסטוריה: תארו, הסבירו, הציגו סיבות ותוצאות, השוו בין שני אירועים או גישות, הסבירו מושג ובססו בדוגמה מן התקופה";
const CIVICS_FOCUS = "שאלה באזרחות: הציגו עיקרון או זכות, הסבירו, וקשרו לדוגמה; מושגים מדויקים כמו בספר הלימוד";
const TANACH_FOCUS = "שאלה בתנ\"ך: הבנת הפסוקים (פשט), העלילה או החוק, דמויות, רעיון או ערך, פירוש של פרשן, השוואה לטקסט אחר, מילה מנחה";
const TANACH_UNSEEN = "קטע מן התנ\"ך שלא נלמד בכיתה: הבנת הפסוקים, דמויות, רעיון, ומילה מנחה או אמצעי ספרותי";
const MACH_FOCUS = "שאלה במחשבת ישראל על מקור מהספר \"אמונה וגאולה\": הציגו את עמדת ההוגה, הסבירו, השוו בין שני הוגים, הביאו דוגמה";
const READING = "מאמר עיוני או מאמר עמדה (אם לא הועלה מאמר, כתבו בתוך השאלה מאמר קצר ומקורי של כ-200 מילים): איתור מידע, פרשנות והסקה, עמדת הכותב ואיך היא ניכרת בלשון, מאפייני כתיבה";

// ---------- English (Gadi 2026-12-30) ----------
// Source: the Ministry's papers of 2021-2026 as mirrored on public sites (geva.co.il) and
// search results; meyda / pop refuse scripts. The structure and points of every reading
// paper below are the ones on the 2025-2026 papers; the writing criteria's weights and
// most of Module G's length deductions are our estimate (rubricEst / lengthEst).
const EN_STREAMS: Stream[] = ["haredi", "mamlachti", "mamad"];
const EN_READ_TOPICS = ts("מדע וטכנולוגיה", "טבע ובעלי חיים", "בריאות וגוף", "אנשים מעניינים", "חינוך ובית ספר", "סביבה", "היסטוריה ותרבות", "ספורט ופנאי");
const EN_WRITE_TOPICS = ts("בית הספר", "טכנולוגיה ורשתות חברתיות", "חברה וקהילה", "סביבה", "בריאות וספורט", "משפחה ופנאי");
const EN_LISTS = ts("רשימה A", "רשימה B", "רשימה C", "רשימה D");
const rubric = (c: number, v: number, l: number, g: boolean): EnRubric[] => [
  { id: "content", name: "תוכן וארגון", en: "Content and Organization", points: c, need: g
    ? "Fully on the task's topic with a clear position or choice; two or three ideas, each developed with an explanation or an example; organized in paragraphs (an introduction, body paragraphs, a conclusion); ideas linked with a range of connectors."
    : "On the task's topic and answers it (states an opinion); gives relevant reasons or details and explains them; the ideas are clear and follow a logical order with connecting words (because, also, however, in addition). Paragraphing is not marked here." },
  { id: "vocab", name: "אוצר מילים", en: "Vocabulary", points: v, need: g
    ? "A wide and precise vocabulary at Band III level, suited to a formal composition; little repetition; collocations and word forms used correctly."
    : "Words used correctly and suited to the topic, with some variety beyond the most basic words; a wrong word choice does not block the meaning." },
  { id: "lang", name: "שימוש בשפה", en: "Language Use", points: l, need: g
    ? "Accurate grammar with a range of advanced structures (relative clauses, conditionals, the passive, the present perfect, modals, gerunds and infinitives); complete, varied sentences; errors are rare and never block the meaning."
    : "Basic tenses and structures mostly correct (present and past simple, subject-verb agreement, word order, articles); complete sentences, some of them longer; errors do not block the meaning." },
];

export const EXAMS: BagrutExam[] = [
  // ======================= literature =======================
  {
    id: "lit-10281", code: "10281", streams: ["haredi"], subject: "literature",
    name: "ספרות עברית וכללית, החינוך החרדי", track: OLD, minutes: 150, ready: true,
    note: "חמישה פרקים, 100 נקודות. רשימת היצירות משתנה כל שנה לפי המיקוד.",
    chapters: [
      { id: "medieval", name: "פיוט ושירת ימי הביניים", answer: 2, outOf: 4, points: 24, perQuestion: 12, splits: [[8, 4], [6, 6], [7, 5]], textFrom: "student", focus: LIT_MEDIEVAL, topics: HAREDI_MEDIEVAL },
      { id: "drama", name: "מחזה", answer: 1, outOf: 2, points: 20, perQuestion: 20, splits: [[13, 7], [9, 11], [10, 10]], textFrom: "student", focus: LIT_DRAMA, topics: [t("לישרים תהילה", "רמח\"ל")] },
      { id: "modern", name: "שירה חדשה", answer: 2, outOf: 3, points: 24, perQuestion: 12, splits: [[8, 4], [6, 6], [7, 5], [5, 7]], textFrom: "student", focus: LIT_POEM, topics: HAREDI_MODERN },
      { id: "prose", name: "פרוזה: סיפור חסידי וסיפור קצר", answer: 2, outOf: 4, points: 20, perQuestion: 10, splits: [[6, 4], [5, 5], [10]], textFrom: "student", focus: LIT_STORY + "; בסיפור החסידי גם הנמשל והלקח", topics: HAREDI_PROSE },
      { id: "novella", name: "נובלה וספרות מתורגמת", answer: 1, outOf: 3, points: 12, perQuestion: 12, splits: [[7, 5], [6, 6]], textFrom: "student", focus: LIT_NOVEL, topics: HAREDI_NOVELLA },
    ],
  },
  {
    id: "lit-10225", code: "10225", streams: ["haredi"], subject: "literature",
    name: "ספרות, החינוך החרדי: פיוט, סיפור ונובלה", track: FLEX, minutes: 90, ready: true,
    note: FLEX_NOTE + " המבנה המדויק של השאלון הזה עוד לא אומת אצלנו.",
    chapters: [
      { id: "medieval", name: "פיוט ושירת ימי הביניים", answer: 0, outOf: 0, points: 50, perQuestion: 25, est: true, splits: [[15, 10], [13, 12]], textFrom: "student", focus: LIT_MEDIEVAL, topics: HAREDI_MEDIEVAL },
      { id: "prose", name: "סיפור קצר", answer: 0, outOf: 0, points: 25, perQuestion: 25, est: true, splits: [[15, 10], [13, 12]], textFrom: "student", focus: LIT_STORY, topics: HAREDI_PROSE },
      { id: "novella", name: "נובלה וספרות מתורגמת", answer: 0, outOf: 0, points: 25, perQuestion: 25, est: true, splits: [[15, 10], [13, 12]], textFrom: "student", focus: LIT_NOVEL, topics: HAREDI_NOVELLA },
    ],
  },
  {
    id: "lit-10215", code: "10215", streams: ["haredi"], subject: "literature",
    name: "ספרות, החינוך החרדי: שירה חדשה ומחזה", track: FLEX, minutes: 0, ready: true,
    note: FLEX_NOTE + " המבנה המדויק של השאלון הזה עוד לא אומת אצלנו.",
    chapters: [
      { id: "modern", name: "שירה חדשה", answer: 0, outOf: 0, points: 0, perQuestion: 25, est: true, splits: [[15, 10], [13, 12]], textFrom: "student", focus: LIT_POEM, topics: HAREDI_MODERN },
      { id: "drama", name: "מחזה", answer: 0, outOf: 0, points: 0, perQuestion: 25, est: true, splits: [[15, 10], [13, 12]], textFrom: "student", focus: LIT_DRAMA, topics: [t("לישרים תהילה", "רמח\"ל")] },
    ],
  },
  {
    id: "lit-8281", code: "8281", streams: ["mamlachti"], subject: "literature",
    name: "ספרות עברית וכללית", track: OLD, minutes: 150, ready: true,
    note: "ארבעה פרקים, 33⅓ נקודות לכל פרק. עונים על שלושה פרקים. רשימת היצירות לפי המיקוד של השנה.",
    chapters: [
      { id: "story", name: "סיפור קצר", answer: 2, outOf: 4, points: TWO_THIRDS, perQuestion: THIRD, splits: [[10, 20 / 3], [25 / 3, 25 / 3]], textFrom: "student", focus: LIT_STORY, topics: STATE_STORY },
      { id: "drama", name: "דרמה", answer: 1, outOf: 4, points: TWO_THIRDS, perQuestion: TWO_THIRDS, splits: [[THIRD, THIRD], [20, 40 / 3]], textFrom: "student", focus: LIT_DRAMA, topics: STATE_DRAMA },
      { id: "novel", name: "רומן ונובלה", answer: 1, outOf: 3, points: TWO_THIRDS, perQuestion: TWO_THIRDS, splits: [[THIRD, THIRD], [20, 40 / 3]], textFrom: "student", focus: LIT_NOVEL, topics: STATE_NOVEL },
      { id: "poetry", name: "שירה", answer: 2, outOf: 17, points: TWO_THIRDS, perQuestion: THIRD, splits: [[10, 20 / 3]], textFrom: "student", focus: LIT_POEM, topics: STATE_POETRY },
    ],
  },
  {
    id: "lit-8215", code: "8215", streams: ["mamlachti"], subject: "literature",
    name: "ספרות, אשכול 1: סיפור קצר, רומן ונובלה", track: FLEX + ", אשכול 1", minutes: 105, ready: true, note: FLEX_NOTE,
    chapters: [
      { id: "story", name: "סיפור קצר", answer: 2, outOf: 5, points: 60, perQuestion: 30, splits: [[18, 12], [15, 15]], textFrom: "student", focus: LIT_STORY, topics: STATE_STORY },
      { id: "novel", name: "רומן ונובלה", answer: 1, outOf: 0, points: 40, perQuestion: 40, splits: [[20, 20], [25, 15]], textFrom: "student", focus: LIT_NOVEL, topics: STATE_NOVEL },
    ],
  },
  {
    id: "lit-8225", code: "8225", streams: ["mamlachti"], subject: "literature",
    name: "ספרות, אשכול 2: דרמה ושירה", track: FLEX + ", אשכול 2", minutes: 105, ready: true, note: FLEX_NOTE,
    chapters: [
      { id: "drama", name: "דרמה", answer: 1, outOf: 6, points: 40, perQuestion: 40, splits: [[20, 20], [25, 15]], textFrom: "student", focus: LIT_DRAMA, topics: STATE_DRAMA },
      { id: "poetry", name: "שירה", answer: 2, outOf: 0, points: 60, perQuestion: 30, splits: [[18, 12], [15, 15]], textFrom: "student", focus: LIT_POEM, topics: STATE_POETRY },
    ],
  },
  {
    id: "lit-9181", code: "9181", streams: ["mamad"], subject: "literature",
    name: "ספרות עברית וכללית לבתי ספר דתיים", track: OLD, minutes: 90, ready: true,
    note: "שלושה פרקים: פרוזה ועגנון, דרמה ושירה. בלי מיקוד: כל היצירות שלמדתם לפי רשימת בית הספר. החלוקה המדויקת לנקודות עוד לא אומתה אצלנו.",
    chapters: [
      { id: "prose", name: "פרוזה ועגנון", answer: 0, outOf: 0, points: 0, perQuestion: 30, est: true, splits: [[18, 12], [15, 15]], textFrom: "student", focus: LIT_STORY, topics: [] },
      { id: "drama", name: "דרמה", answer: 0, outOf: 0, points: 0, perQuestion: 30, est: true, splits: [[18, 12], [15, 15]], textFrom: "student", focus: LIT_DRAMA, topics: [t("אנטיגונה", "סופוקלס")] },
      { id: "poetry", name: "שירה", answer: 0, outOf: 0, points: 0, perQuestion: 20, est: true, splits: [[12, 8], [10, 10]], textFrom: "student", focus: LIT_POEM, topics: [] },
    ],
  },
  {
    id: "lit-9115", code: "9115", streams: ["mamad"], subject: "literature",
    name: "ספרות לבתי ספר דתיים, בגרות גמישה", track: "בגרות גמישה, 50%", minutes: 90, ready: true,
    note: "יחידה אחת: הבחינה החיצונית היא 50% מהציון.",
    chapters: [
      { id: "prose", name: "פרוזה: מעשי חכמים וסיפור קצר", answer: 1, outOf: 0, points: 40, perQuestion: 40, splits: [[20, 20], [25, 15]], textFrom: "student", focus: LIT_STORY + "; במעשה חכמים גם המסר והקשר למקורות", topics: [t("מר עוקבא ואשתו", "מעשי חכמים"), t("שברירים", "דבורה בארון")] },
      { id: "poetry", name: "שירה", answer: 0, outOf: 0, points: 60, perQuestion: 30, est: true, splits: [[18, 12], [15, 15]], textFrom: "student", focus: LIT_POEM, topics: [t("לבדי", "ח. נ. ביאליק")] },
    ],
  },

  // ======================= tanach =======================
  {
    id: "tanach-1261", code: "1261", streams: ["mamlachti"], subject: "tanach",
    name: "תנ\"ך", track: OLD, minutes: 150, ready: true,
    chapters: [
      { id: "bereshit", name: "בראשית", answer: 2, outOf: 3, points: 48, perQuestion: 24, splits: [[8, 8, 8]], textFrom: "optional", focus: TANACH_FOCUS, topics: ts("סיפורי ראשית העולם והאנושות", "סיפורי האבות", "סיפורי יוסף") },
      { id: "shemot", name: "שמות", answer: 1, outOf: 2, points: 24, perQuestion: 24, splits: [[8, 8, 8]], textFrom: "optional", focus: TANACH_FOCUS, topics: ts("התהוות האומה") },
      { id: "choice", name: "נושאי הבחירה", answer: 1, outOf: 5, points: 16, perQuestion: 16, splits: [[8, 8]], textFrom: "optional", focus: TANACH_FOCUS, topics: TANACH_CHOICE },
      { id: "unseen", name: "קטע להבנה ולניתוח", answer: 1, outOf: 1, points: 12, perQuestion: 12, splits: [[7, 5]], textFrom: "optional", focus: TANACH_UNSEEN, topics: [] },
    ],
  },
  {
    id: "tanach-1215", code: "1215", streams: ["mamlachti"], subject: "tanach",
    name: "תנ\"ך: התהוות האומה ונושא בחירה", track: FLEX, minutes: 90, ready: true, note: FLEX_NOTE,
    chapters: [
      { id: "nation", name: "התהוות האומה", answer: 1, outOf: 2, points: 40, perQuestion: 40, splits: [[12, 14, 14]], textFrom: "optional", focus: TANACH_FOCUS, topics: [] },
      { id: "choice", name: "נושאי הבחירה", answer: 1, outOf: 5, points: 40, perQuestion: 40, splits: [[12, 14, 14]], textFrom: "optional", focus: TANACH_FOCUS, topics: TANACH_CHOICE },
      { id: "unseen", name: "קטע להבנה ולניתוח", answer: 1, outOf: 1, points: 20, perQuestion: 20, splits: [[12, 8]], textFrom: "optional", focus: TANACH_UNSEEN, topics: [] },
    ],
  },
  {
    id: "tanach-1225", code: "1225", streams: ["mamlachti"], subject: "tanach",
    name: "תנ\"ך: סיפורי האבות ויוסף", track: FLEX, minutes: 90, ready: true, note: FLEX_NOTE,
    chapters: [
      { id: "avot", name: "סיפורי האבות", answer: 1, outOf: 2, points: 40, perQuestion: 40, splits: [[12, 14, 14]], textFrom: "optional", focus: TANACH_FOCUS, topics: [] },
      { id: "yosef", name: "סיפורי יוסף", answer: 1, outOf: 1, points: 40, perQuestion: 40, splits: [[12, 14, 14]], textFrom: "optional", focus: TANACH_FOCUS, topics: [] },
      { id: "unseen", name: "קטע להבנה ולניתוח", answer: 1, outOf: 1, points: 20, perQuestion: 20, splits: [[12, 8]], textFrom: "optional", focus: TANACH_UNSEEN, topics: [] },
    ],
  },
  {
    id: "tanach-2381", code: "2381", streams: ["mamad"], subject: "tanach",
    name: "תנ\"ך לבתי ספר דתיים, יחידה ב'", track: "יחידה ב'", minutes: 120, ready: true,
    note: "חלוקת הנקודות המדויקת עוד לא אומתה אצלנו.",
    chapters: [
      { id: "torah", name: "תורה: בראשית", answer: 0, outOf: 0, points: 0, perQuestion: 20, est: true, splits: [[10, 10], [12, 8]], textFrom: "optional", focus: TANACH_FOCUS, topics: ts("אברהם ושרה", "יצחק ובניו", "התגלות יוסף לאחיו") },
      { id: "neviim", name: "נביאים: ישעיהו ומלכים ב", answer: 0, outOf: 0, points: 0, perQuestion: 20, est: true, splits: [[10, 10], [12, 8]], textFrom: "optional", focus: TANACH_FOCUS, topics: ts("חזון ישעיהו (ישעיהו א)", "הקדשת ישעיהו (ישעיהו ו)", "ישעיהו ואחז (ישעיהו ז)", "מלכים ב") },
      { id: "ketuvim", name: "כתובים: יונה, רות, תהלים", answer: 0, outOf: 0, points: 0, perQuestion: 20, est: true, splits: [[10, 10], [12, 8]], textFrom: "optional", focus: TANACH_FOCUS, topics: ts("יונה", "רות", "תהלים") },
    ],
  },
  {
    id: "tanach-2371", code: "2371", streams: ["mamad"], subject: "tanach",
    name: "תנ\"ך לבתי ספר דתיים, יחידה ג'", track: "יחידה ג'", minutes: 120, ready: true,
    note: "חלוקת הנקודות המדויקת עוד לא אומתה אצלנו.",
    chapters: [
      { id: "torah", name: "תורה: דברים", answer: 0, outOf: 0, points: 0, perQuestion: 20, est: true, splits: [[10, 10], [12, 8]], textFrom: "optional", focus: TANACH_FOCUS, topics: [] },
      { id: "neviim", name: "נביאים: מלכים ב, ירמיהו, יחזקאל", answer: 0, outOf: 0, points: 0, perQuestion: 20, est: true, splits: [[10, 10], [12, 8]], textFrom: "optional", focus: TANACH_FOCUS, topics: ts("מלכים ב", "ירמיהו", "יחזקאל") },
      { id: "ketuvim", name: "כתובים: עזרא ונחמיה", answer: 0, outOf: 0, points: 0, perQuestion: 20, est: true, splits: [[10, 10], [12, 8]], textFrom: "optional", focus: TANACH_FOCUS, topics: ts("עזרא", "נחמיה") },
    ],
  },
  {
    id: "tanach-3381", code: "3381", streams: ["haredi"], subject: "tanach",
    name: "תנ\"ך, החינוך החרדי", track: "השאלון הראשי", minutes: 0, ready: true,
    note: "חלוקת הנקודות המדויקת עוד לא אומתה אצלנו.",
    chapters: [
      { id: "torah", name: "תורה", answer: 3, outOf: 5, points: 0, perQuestion: 11, est: true, splits: [[6, 5]], textFrom: "optional", focus: TANACH_FOCUS, topics: [] },
      { id: "neviim", name: "נביאים", answer: 4, outOf: 5, points: 0, perQuestion: 11, est: true, splits: [[6, 5]], textFrom: "optional", focus: TANACH_FOCUS, topics: ts("ישעיהו", "יחזקאל") },
      { id: "ketuvim", name: "כתובים", answer: 2, outOf: 3, points: 0, perQuestion: 11, est: true, splits: [[6, 5]], textFrom: "optional", focus: TANACH_FOCUS, topics: [] },
    ],
  },

  // ======================= history =======================
  {
    id: "hist-22261", code: "22261", streams: ["mamlachti"], subject: "history",
    name: "היסטוריה", track: OLD, minutes: 180, ready: true,
    chapters: [
      { id: "ww2", name: "מלחמת העולם השנייה והשואה (חובה)", answer: 1, outOf: 3, points: 34, perQuestion: 34, splits: [[17, 17], [16, 18], [15, 19]], textFrom: "none", focus: HIST_FOCUS, topics: WW2 },
      { id: "zionism", name: "לאומיות וציונות", answer: 1, outOf: 3, points: 33, perQuestion: 33, splits: [[15, 18], [17, 16]], textFrom: "none", focus: HIST_FOCUS, topics: [] },
      { id: "struggle", name: "המאבק על הקמת מדינת ישראל", answer: 1, outOf: 3, points: 33, perQuestion: 33, splits: [[17, 16], [15, 18]], textFrom: "none", focus: HIST_FOCUS, topics: [] },
      { id: "israel", name: "סוגיות נבחרות בתולדות מדינת ישראל", answer: 1, outOf: 4, points: 33, perQuestion: 33, splits: [[15, 18], [17, 16], [18, 15]], textFrom: "none", focus: HIST_FOCUS, topics: [] },
    ],
  },
  {
    id: "hist-22215", code: "22215", streams: ["mamlachti"], subject: "history",
    name: "היסטוריה, אשכול 1: השואה, לאומיות וציונות", track: FLEX + ", אשכול 1", minutes: 120, ready: true, note: FLEX_NOTE,
    chapters: [
      { id: "zionism", name: "לאומיות וציונות", answer: 1, outOf: 0, points: 50, perQuestion: 50, splits: [[25, 25], [20, 30]], textFrom: "none", focus: HIST_FOCUS, topics: [] },
      { id: "ww2", name: "מלחמת העולם השנייה והשואה", answer: 1, outOf: 0, points: 50, perQuestion: 50, splits: [[25, 25], [20, 30]], textFrom: "none", focus: HIST_FOCUS, topics: WW2 },
    ],
  },
  {
    id: "hist-22225", code: "22225", streams: ["mamlachti"], subject: "history",
    name: "היסטוריה, אשכול 2: השואה והמאבק על הקמת המדינה", track: FLEX + ", אשכול 2", minutes: 0, ready: true,
    note: FLEX_NOTE + " המקורות שמצאנו לא מסכימים איזה סמל הוא אשכול 2 ואיזה אשכול 3: בדקו עם המורה.",
    chapters: [
      { id: "ww2", name: "מלחמת העולם השנייה והשואה", answer: 1, outOf: 0, points: 50, perQuestion: 50, splits: [[25, 25], [20, 30]], textFrom: "none", focus: HIST_FOCUS, topics: WW2 },
      { id: "struggle", name: "המאבק על הקמת המדינה", answer: 1, outOf: 0, points: 50, perQuestion: 50, splits: [[25, 25], [20, 30]], textFrom: "none", focus: HIST_FOCUS, topics: [] },
    ],
  },
  {
    id: "hist-22235", code: "22235", streams: ["mamlachti"], subject: "history",
    name: "היסטוריה, אשכול 3: השואה ותולדות מדינת ישראל", track: FLEX + ", אשכול 3", minutes: 0, ready: true,
    note: FLEX_NOTE + " המקורות שמצאנו לא מסכימים איזה סמל הוא אשכול 2 ואיזה אשכול 3: בדקו עם המורה.",
    chapters: [
      { id: "ww2", name: "מלחמת העולם השנייה והשואה", answer: 1, outOf: 0, points: 50, perQuestion: 50, splits: [[25, 25], [20, 30]], textFrom: "none", focus: HIST_FOCUS, topics: WW2 },
      { id: "israel", name: "סוגיות נבחרות בתולדות מדינת ישראל", answer: 1, outOf: 0, points: 50, perQuestion: 50, splits: [[25, 25], [20, 30]], textFrom: "none", focus: HIST_FOCUS, topics: [] },
    ],
  },
  {
    id: "hist-29281", code: "29281", streams: ["mamad"], subject: "history",
    name: "היסטוריה לבתי ספר דתיים", track: OLD, minutes: 150, ready: true,
    note: "עונים על 6 שאלות, 16⅔ נקודות לכל שאלה. החלוקה בין הפרקים עוד לא אומתה אצלנו.",
    chapters: [
      { id: "to1939", name: "מתחילת החומר ועד 1939", answer: 0, outOf: 0, points: 0, perQuestion: THIRD, splits: [[25 / 3, 25 / 3], [10, 20 / 3]], textFrom: "none", focus: HIST_FOCUS, topics: ts("מסורת ומודרנה") },
      { id: "from1939", name: "מ-1939 ועד סוף החומר", answer: 0, outOf: 0, points: 0, perQuestion: THIRD, splits: [[25 / 3, 25 / 3], [10, 20 / 3]], textFrom: "none", focus: HIST_FOCUS, topics: ts("נאציזם ושואה", "מיישוב למדינה", "מדינת ישראל") },
    ],
  },
  {
    id: "hist-29215", code: "29215", streams: ["mamad"], subject: "history",
    name: "היסטוריה לבתי ספר דתיים: מסורת ומודרנה, נאציזם ושואה", track: FLEX, minutes: 90, ready: true,
    note: FLEX_NOTE + " המבנה המדויק של השאלון הזה עוד לא אומת אצלנו.",
    chapters: [
      { id: "modern", name: "מסורת ומודרנה", answer: 0, outOf: 0, points: 0, perQuestion: 25, est: true, splits: [[12, 13], [15, 10]], textFrom: "none", focus: HIST_FOCUS, topics: [] },
      { id: "shoah", name: "נאציזם ושואה", answer: 0, outOf: 0, points: 0, perQuestion: 25, est: true, splits: [[12, 13], [15, 10]], textFrom: "none", focus: HIST_FOCUS, topics: [] },
    ],
  },
  {
    id: "hist-29225", code: "29225", streams: ["mamad"], subject: "history",
    name: "היסטוריה לבתי ספר דתיים: מיישוב למדינה, מדינת ישראל", track: FLEX, minutes: 0, ready: true,
    note: FLEX_NOTE + " המבנה המדויק של השאלון הזה עוד לא אומת אצלנו.",
    chapters: [
      { id: "yishuv", name: "מיישוב למדינה", answer: 0, outOf: 0, points: 0, perQuestion: 25, est: true, splits: [[12, 13], [15, 10]], textFrom: "none", focus: HIST_FOCUS, topics: [] },
      { id: "israel", name: "מדינת ישראל", answer: 0, outOf: 0, points: 0, perQuestion: 25, est: true, splits: [[12, 13], [15, 10]], textFrom: "none", focus: HIST_FOCUS, topics: [] },
    ],
  },
  {
    id: "hist-30281", code: "30281", streams: ["haredi"], subject: "history",
    name: "היסטוריה: תולדות עם ישראל, החינוך החרדי", track: OLD, minutes: 150, ready: true,
    note: "המבנה המדויק של השאלון הזה עוד לא אומת אצלנו.",
    chapters: [
      { id: "am", name: "תולדות עם ישראל", answer: 0, outOf: 0, points: 0, perQuestion: 25, est: true, splits: [[12, 13], [15, 10]], textFrom: "none", focus: HIST_FOCUS, topics: ts("תנועת החסידות", "הגר\"א ותלמידיו", "ישיבת וולוז'ין", "תנועת המוסר", "קהילות ישראל בארצות האסלאם") },
    ],
  },

  // ======================= civics =======================
  {
    id: "civ-34271", code: "34271", streams: ["mamlachti", "mamad"], subject: "civics",
    name: "אזרחות", track: OLD, minutes: 0, ready: true,
    note: "השאלון הרגיל מתשפ\"ז. 34281 היה לבוגרי תשפ\"ו בלבד.",
    chapters: [
      { id: "cases", name: "ניתוח מקרים", answer: 1, outOf: 2, points: 18, perQuestion: 18, splits: [[9, 9]], textFrom: "none", focus: "מקרה קצר שכתבתם בתוך השאלה (שמות בדויים) ושני סעיפים: זהו את העיקרון או הזכות שבמקרה, הציגו אותם והסבירו", topics: CIVICS_ALL },
      { id: "knowledge", name: "שאלות ידע", answer: 3, outOf: 7, points: 30, perQuestion: 10, splits: [[10], [5, 5]], textFrom: "none", focus: CIVICS_FOCUS, topics: CIVICS_ALL },
      { id: "passage", name: "קטע (טקסט לא מוכר)", answer: 2, outOf: 3, points: 26, perQuestion: 13, splits: [[13], [7, 6]], textFrom: "none", focus: "קטע קצר שכתבתם בתוך השאלה (עד 120 מילים, על סוגיה אזרחית, בלי לייחס דברים לאדם אמיתי), ושאלה: הציגו את העיקרון או הזכות שבקטע והסבירו איך הם באים לידי ביטוי בו", topics: CIVICS_ALL },
      { id: "event", name: "שאלת אירוע", answer: 1, outOf: 3, points: 12, perQuestion: 12, splits: [[12], [6, 6]], textFrom: "none", focus: "אירוע קצר שכתבתם בתוך השאלה (עד 80 מילים, שמות בדויים): זהו את העיקרון, הזכות או המוסד שבאירוע, הציגו אותם והסבירו איך הם באים לידי ביטוי", topics: CIVICS_ALL },
      { id: "stance", name: "שאלת עמדה", answer: 1, outOf: 2, points: 14, perQuestion: 14, splits: [[14], [7, 7]], textFrom: "none", focus: "סוגיה שנויה במחלוקת שהצגתם בתוך השאלה: הציגו שתי עמדות, הסבירו כל אחת, וכתבו מה דעתכם ונמקו בעזרת מושגים מהחומר", topics: CIVICS_ALL },
    ],
  },
  {
    id: "civ-34215", code: "34215", streams: ["mamlachti", "mamad"], subject: "civics",
    name: "אזרחות: עקרונות ורשויות", track: FLEX, minutes: 0, ready: true, note: FLEX_NOTE,
    chapters: [
      { id: "knowledge", name: "שאלות ידע", answer: 3, outOf: 4, points: 27, perQuestion: 9, splits: [[9], [5, 4]], textFrom: "none", focus: CIVICS_FOCUS, topics: ts("עקרונות הדמוקרטיה", "רשויות השלטון ומוסדותיו") },
      { id: "event", name: "שאלות אירוע", answer: 2, outOf: 3, points: 48, perQuestion: 24, splits: [[12, 12], [14, 10]], textFrom: "none", focus: "אירוע קצר שכתבתם בתוך השאלה (עד 100 מילים, שמות בדויים) ושני סעיפים: זהו את העיקרון או המוסד שבאירוע, הציגו אותו והסבירו איך הוא בא לידי ביטוי", topics: ts("עקרונות הדמוקרטיה", "רשויות השלטון ומוסדותיו") },
      { id: "passage", name: "קטע", answer: 1, outOf: 2, points: 25, perQuestion: 25, splits: [[13, 12], [15, 10]], textFrom: "none", focus: "קטע קצר שכתבתם בתוך השאלה (עד 150 מילים, בלי לייחס דברים לאדם אמיתי) ושני סעיפים על העקרונות שבו", topics: ts("עקרונות הדמוקרטיה", "רשויות השלטון ומוסדותיו") },
    ],
  },
  {
    id: "civ-34225", code: "34225", streams: ["mamlachti", "mamad"], subject: "civics",
    name: "אזרחות: לאומיות וזכויות", track: FLEX, minutes: 0, ready: true, note: FLEX_NOTE,
    chapters: [
      { id: "knowledge", name: "שאלות ידע", answer: 3, outOf: 4, points: 27, perQuestion: 9, splits: [[9], [5, 4]], textFrom: "none", focus: CIVICS_FOCUS, topics: ts("הרעיון הלאומי", "מדינת ישראל כמדינה יהודית ודמוקרטית", "זכויות האדם והאזרח") },
      { id: "event", name: "שאלות אירוע", answer: 2, outOf: 3, points: 48, perQuestion: 24, splits: [[12, 12], [14, 10]], textFrom: "none", focus: "אירוע קצר שכתבתם בתוך השאלה (עד 100 מילים, שמות בדויים) ושני סעיפים: זהו את העיקרון או הזכות שבאירוע, הציגו והסבירו איך הם באים לידי ביטוי", topics: ts("הרעיון הלאומי", "מדינת ישראל כמדינה יהודית ודמוקרטית", "זכויות האדם והאזרח") },
      { id: "passage", name: "קטע", answer: 1, outOf: 2, points: 25, perQuestion: 25, splits: [[13, 12], [15, 10]], textFrom: "none", focus: "קטע קצר שכתבתם בתוך השאלה (עד 150 מילים, בלי לייחס דברים לאדם אמיתי) ושני סעיפים על העקרונות שבו", topics: ts("הרעיון הלאומי", "מדינת ישראל כמדינה יהודית ודמוקרטית", "זכויות האדם והאזרח") },
    ],
  },
  {
    id: "civ-71281", code: "71281", streams: ["haredi"], subject: "civics",
    name: "אזרחות, החינוך החרדי", track: OLD, minutes: 150, ready: true,
    note: "ארבעה פרקים. המבנה המדויק עוד לא אומת אצלנו.",
    chapters: [
      { id: "all", name: "שאלות לפי נושאים", answer: 0, outOf: 0, points: 0, perQuestion: 12, est: true, splits: [[6, 6], [12]], textFrom: "none", focus: CIVICS_FOCUS, topics: ts("דמוקרטיה", "הכנסת", "אזרחות ישראלית") },
    ],
  },
  {
    id: "civ-71215", code: "71215", streams: ["haredi"], subject: "civics",
    name: "אזרחות, החינוך החרדי, בגרות גמישה", track: FLEX, minutes: 90, ready: true,
    note: FLEX_NOTE + " המבנה המדויק עוד לא אומת אצלנו.",
    chapters: [
      { id: "all", name: "יסודות הדמוקרטיה", answer: 0, outOf: 0, points: 0, perQuestion: 12, est: true, splits: [[6, 6], [12]], textFrom: "none", focus: CIVICS_FOCUS, topics: [] },
    ],
  },

  // ======================= hebrew =======================
  {
    id: "heb-11281", code: "11281", streams: ["mamlachti", "mamad"], subject: "hebrew",
    name: "עברית: הבנה, הבעה ולשון", track: "שאלון יחיד, 70%", minutes: 180, ready: true,
    note: "עברית אינה בבגרות הגמישה. בחלק הלשון בוחרים תחביר או מערכת הצורות.",
    chapters: [
      { id: "reading", name: "הבנת הנקרא", answer: 0, outOf: 0, points: 25, perQuestion: 10, est: true, splits: [[4, 3, 3], [5, 5]], textFrom: "optional", focus: READING, topics: [] },
      { id: "writing", name: "מטלת כתיבה: סקירה הממזגת שני טקסטים", answer: 1, outOf: 1, points: 25, perQuestion: 25, splits: [[25]], textFrom: "optional", focus: "שני טקסטים קצרים שכתבתם בתוך השאלה (כ-100 מילים כל אחד, על אותו נושא מזוויות שונות), ומטלה: כתבו סקירה הממזגת את שני הטקסטים, עם פתיחה, גוף וסיום", topics: [] },
      { id: "numbers", name: "שם המספר ואותיות השימוש", answer: 1, outOf: 1, points: 10, perQuestion: 10, splits: [[5, 5], [4, 3, 3]], textFrom: "none", focus: "שם המספר: התאמה במין, מונה וסודר, תאריכים, כתיבת מספרים במילים; הגיית אותיות השימוש וכ\"ל ב. כתבו את המשפטים בתוך השאלה", topics: [] },
      { id: "syntax", name: "תחביר", answer: 4, outOf: 5, points: 40, perQuestion: 10, splits: [[4, 3, 3], [5, 5]], textFrom: "none", focus: "תחביר: נושא ונשוא, משלים, תיאור, לוואי, משפט פשוט, מאוחה ומורכב, פסוקית, קשרים לוגיים. כתבו את המשפטים בתוך השאלה", topics: [] },
      { id: "morph", name: "מערכת הצורות", answer: 4, outOf: 5, points: 40, perQuestion: 10, splits: [[4, 3, 3], [5, 5]], textFrom: "none", focus: "מערכת הצורות: שורש, בניין, גזרה, משקל, חלקי דיבור, הטיית פעלים ושמות, שם פועל ובינוני. כתבו את המילים והמשפטים בתוך השאלה", topics: [] },
    ],
  },
  {
    id: "heb-75281", code: "75281", streams: ["haredi"], subject: "hebrew",
    name: "עברית: הבנה, הבעה ולשון, החינוך החרדי", track: "שאלון יחיד", minutes: 180, ready: true,
    note: "שני חלקים, 50 נקודות כל אחד. החלוקה בתוך החלקים עוד לא אומתה אצלנו.",
    chapters: [
      { id: "reading", name: "הבנה והבעה", answer: 0, outOf: 0, points: 50, perQuestion: 10, est: true, splits: [[4, 3, 3], [5, 5]], textFrom: "optional", focus: READING, topics: [] },
      { id: "language", name: "לשון", answer: 0, outOf: 0, points: 50, perQuestion: 10, est: true, splits: [[4, 3, 3], [5, 5]], textFrom: "none", focus: "לשון: שם המספר, הגיית אותיות השימוש, מילות יחס, חלקי דיבור, הטיית פעלים ושמות. כתבו את המשפטים בתוך השאלה", topics: [] },
    ],
  },

  // ======================= machshava =======================
  {
    id: "mach-38181", code: "38181", streams: ["mamad"], subject: "machshava",
    name: "מחשבת ישראל לבתי ספר דתיים: אמונה וגאולה", track: OLD, minutes: 90, ready: true,
    chapters: [
      { id: "part1", name: "נושא אחד מארבעה", answer: 2, outOf: 3, points: 36, perQuestion: 18, splits: [[9, 9]], textFrom: "optional", focus: MACH_FOCUS, topics: ts("אדם מחפש את עצמו", "אמונה ומידות", "אמונה בשעת משבר", "גאולה וימות המשיח") },
      { id: "ani", name: "אני מאמין (חובה)", answer: 3, outOf: 4, points: 48, perQuestion: 16, splits: [[8, 8]], textFrom: "optional", focus: MACH_FOCUS, topics: [] },
      { id: "part3", name: "נושא אחד משניים", answer: 1, outOf: 2, points: 16, perQuestion: 16, splits: [[8, 8]], textFrom: "optional", focus: MACH_FOCUS, topics: ts("אמונה, תרבות ויצירה", "החיים והמוות") },
    ],
  },
  {
    id: "mach-38115", code: "38115", streams: ["mamad"], subject: "machshava",
    name: "מחשבת ישראל לבתי ספר דתיים, בגרות גמישה", track: "בגרות גמישה, 50%", minutes: 90, ready: true,
    note: "יחידה אחת: הבחינה החיצונית היא 50% מהציון.",
    chapters: [
      { id: "part1", name: "נושא אחד משלושה", answer: 2, outOf: 3, points: 40, perQuestion: 20, splits: [[7, 7, 6], [10, 10]], textFrom: "optional", focus: MACH_FOCUS, topics: ts("אמונה ומידות", "אמונה בשעת משבר", "גאולה וימות המשיח") },
      { id: "ani", name: "אני מאמין (חובה)", answer: 3, outOf: 4, points: 60, perQuestion: 20, splits: [[10, 10], [7, 7, 6]], textFrom: "optional", focus: MACH_FOCUS, topics: [] },
    ],
  },
  {
    id: "mach-39281", code: "39281", streams: ["mamlachti"], subject: "machshava",
    name: "מחשבת ישראל", track: "מקצוע בחירה", minutes: 0, ready: true,
    note: "עונים רק על הנושא שלמדתם. המבנה המדויק עוד לא אומת אצלנו.",
    chapters: [
      { id: "topic", name: "נושא אחד משלושה", answer: 0, outOf: 0, points: 0, perQuestion: 20, est: true, splits: [[10, 10], [7, 7, 6]], textFrom: "optional", focus: "שאלה במחשבת ישראל: הציגו את עמדת ההוגה, הסבירו, השוו בין שתי גישות, הביאו דוגמה מהמקור", topics: ts("שמונה פרקים לרמב\"ם", "את שאהבה נפשי: אהבה ונישואין", "הטוב והרע בהגות היהודית") },
    ],
  },

  // ======================= torah =======================
  {
    id: "torah-5391", code: "5391", streams: ["mamad"], subject: "torah",
    name: "תושב\"ע לבתי ספר דתיים: גמרא", track: "גמרא חובה", minutes: 120, ready: true,
    chapters: [
      { id: "gemara", name: "גמרא", answer: 8, outOf: 11, points: 100, perQuestion: 12.5, splits: [[12.5], [7.5, 5], [6.5, 6]], textFrom: "optional", focus: "שאלה בגמרא: הסבירו את מהלך הסוגיה, השאלה והתשובה, שיטות האמוראים, הקושיה והתירוץ, והסבירו מושגים", topics: ts("מסכת בבא בתרא") },
    ],
  },
  {
    id: "torah-5381", code: "5381", streams: ["mamad"], subject: "torah",
    name: "תושב\"ע לבתי ספר דתיים: משנה", track: "משנה", minutes: 120, ready: true,
    note: "חלוקת הנקודות המדויקת עוד לא אומתה אצלנו.",
    chapters: [
      { id: "a", name: "חלק א", answer: 6, outOf: 9, points: 0, perQuestion: 12, est: true, splits: [[6, 6], [12]], textFrom: "optional", focus: "שאלה במשנה: הסבירו את המשנה, את המחלוקת ואת הנימוקים, והסבירו מושגים", topics: ts("במעגלי המשנה") },
      { id: "b", name: "חלק ב", answer: 2, outOf: 3, points: 0, perQuestion: 14, est: true, splits: [[7, 7], [8, 6]], textFrom: "optional", focus: "שאלה במשנה: הסבירו את המשנה, את המחלוקת ואת הנימוקים, והשוו בין שיטות", topics: ts("במעגלי המשנה") },
    ],
  },

  // ======================= english =======================
  {
    id: "en-16381", code: "16381", streams: EN_STREAMS, subject: "english", units: [3],
    name: "Module A: הבנת הנקרא, שני קטעים", track: "3 יחידות לימוד", minutes: 0, ready: true,
    note: "שני קטעים קצרים ושאלות עליהם, 100 נקודות. עונים באנגלית.",
    chapters: [
      {
        id: "text1", name: "קטע ראשון", answer: 0, outOf: 0, points: 47, perQuestion: 47, splits: [], textFrom: "none", topics: EN_READ_TOPICS,
        focus: "a very short, simple news story",
        en: {
          kind: "reading", words: [150, 200], paragraphs: 4,
          items: [{ format: "mc", points: 7 }, { format: "answer", points: 6 }, { format: "mc", points: 7 }, { format: "mc", points: 7 }, { format: "answer", points: 6 }, { format: "answer", points: 7 }, { format: "answer", points: 7 }],
          genre: "a very short, simple news story about real-life people, animals or places (an unusual animal, a person with a special hobby, a small-town tradition)",
          level: "Module A, 3 units, CEFR A2: short simple sentences, mostly the present and past simple, everyday Band I-II words, concrete facts, one fact per sentence",
        },
      },
      {
        id: "text2", name: "קטע שני", answer: 0, outOf: 0, points: 53, perQuestion: 53, splits: [], textFrom: "none", topics: EN_READ_TOPICS,
        focus: "a very short, simple story about a person",
        en: {
          kind: "reading", words: [170, 230], paragraphs: 4,
          items: [{ format: "mc", points: 7 }, { format: "answer", points: 6 }, { format: "answer", points: 6 }, { format: "answer", points: 7 }, { format: "mc", points: 7 }, { format: "answer", points: 6 }, { format: "mc", points: 7 }, { format: "mc", points: 7 }],
          genre: "a very short, simple story about one person who faced a problem in everyday life and solved it (a new skill, a class, a job, a move)",
          level: "Module A, 3 units, CEFR A2: short simple sentences, mostly the present and past simple, everyday Band I-II words, concrete facts, one fact per sentence",
        },
      },
    ],
  },
  {
    id: "en-16382", code: "16382", streams: EN_STREAMS, subject: "english", units: [3, 4],
    name: "Module C: הבנת הנקרא ומשימת כתיבה", track: "3 ו-4 יחידות לימוד", minutes: 0, ready: true,
    note: "שני פרקים: הבנת הנקרא (70 נקודות) ומשימת כתיבה (30 נקודות). עונים באנגלית.",
    chapters: [
      {
        id: "reading", name: "הבנת הנקרא", answer: 0, outOf: 0, points: 70, perQuestion: 70, splits: [], textFrom: "none", topics: EN_READ_TOPICS,
        focus: "a short feature article",
        en: {
          kind: "reading", words: [280, 350], paragraphs: 5,
          items: [{ format: "mc", points: 8 }, { format: "answer", points: 8 }, { format: "answer", points: 8 }, { format: "two", points: 16 }, { format: "complete", points: 8 }, { format: "mc", points: 8 }, { format: "two_answers", points: 14 }],
          genre: "a short feature article about a person, a project or an idea that solves a problem, with a few quotes from invented people",
          level: "Module C, 3-4 units, CEFR A2+/B1: clear sentences, some longer ones with because, when, so that; mostly Band I-II words with a few Band III words",
        },
      },
      {
        id: "writing", name: "משימת כתיבה", answer: 0, outOf: 0, points: 30, perQuestion: 30, splits: [], textFrom: "none", topics: EN_WRITE_TOPICS,
        focus: "an opinion paragraph",
        en: {
          kind: "writing", words: [70, 90], paragraphs: false,
          genre: "an opinion task: one question about school, teenagers, technology or everyday life ('In your opinion, ...?'), and the student states an opinion and gives reasons ('Give reasons to explain your opinion.')",
          level: "Module C, 3-4 units, CEFR A2+/B1",
          rubric: rubric(12, 8, 10, false), rubricEst: true,
          length: [[70, 0], [60, 1], [50, 3], [40, 6], [30, 10], [25, 15], [0, 30]], lengthEst: false,
        },
      },
    ],
  },
  {
    id: "en-16471", code: "16471", streams: EN_STREAMS, subject: "english", units: [4, 5],
    name: "Module E: הבנת הנקרא ואוצר מילים", track: "4 ו-5 יחידות לימוד", minutes: 75, ready: true,
    note: "שני פרקים: הבנת הנקרא (70 נקודות) ואוצר מילים (30 נקודות). בשאלון הזה אין מילון בבחינה: יש רק מילון קטן לכמה מילים מסומנות בקטע.",
    chapters: [
      {
        id: "reading", name: "הבנת הנקרא", answer: 0, outOf: 0, points: 70, perQuestion: 70, splits: [], textFrom: "none", topics: EN_READ_TOPICS,
        focus: "a feature article",
        en: {
          kind: "reading", words: [330, 400], paragraphs: 5, glossary: 4, noDictionary: true,
          items: [{ format: "mc", points: 8 }, { format: "mc", points: 8 }, { format: "complete", points: 7 }, { format: "mc", points: 8 }, { format: "complete", points: 8 }, { format: "mc", points: 8 }, { format: "complete", points: 8 }, { format: "answer", points: 7 }, { format: "complete", points: 8 }],
          genre: "a magazine or newspaper feature article (people and what they do, a trend, a study, a hobby), with quotes from invented people",
          level: "Module E, 4-5 units, CEFR B1: varied sentences, some complex; Band I-III Core 1 words",
        },
      },
      {
        id: "vocab", name: "אוצר מילים", answer: 0, outOf: 0, points: 30, perQuestion: 30, splits: [], textFrom: "none", topics: EN_LISTS,
        focus: "lexical knowledge, Band III Core 1",
        en: { kind: "vocab", questions: 5, match: 3, perMatch: 2 },
      },
    ],
  },
  {
    id: "en-16582", code: "16582", streams: EN_STREAMS, subject: "english", units: [5],
    name: "Module G: הבנת הנקרא ומשימת כתיבה", track: "5 יחידות לימוד", minutes: 105, ready: true,
    note: "שני פרקים: הבנת הנקרא (60 נקודות) ומשימת כתיבה (40 נקודות). עונים באנגלית.",
    chapters: [
      {
        id: "reading", name: "הבנת הנקרא", answer: 0, outOf: 0, points: 60, perQuestion: 60, splits: [], textFrom: "none", topics: EN_READ_TOPICS,
        focus: "a magazine or journal article",
        en: {
          kind: "reading", words: [430, 520], paragraphs: 6,
          items: [{ format: "two", points: 12 }, { format: "mc", points: 6 }, { format: "complete", points: 8 }, { format: "complete", points: 8 }, { format: "complete", points: 6 }, { format: "complete", points: 8 }, { format: "complete", points: 6 }, { format: "mc", points: 6 }],
          genre: "a magazine or journal article that presents an issue, research or an idea, the views of invented experts, and a conclusion",
          level: "Module G, 5 units, CEFR B2: an academic register, long complex sentences, Band III words, abstract ideas, cause and effect, contrast",
        },
      },
      {
        id: "writing", name: "משימת כתיבה", answer: 0, outOf: 0, points: 40, perQuestion: 40, splits: [], textFrom: "none", topics: EN_WRITE_TOPICS,
        focus: "a composition",
        en: {
          kind: "writing", words: [120, 140], paragraphs: true,
          genre: "a composition: either stating and explaining an opinion on one question ('Should ...? Write a composition stating and explaining your opinion.'), or choosing something that fits a topic and explaining the choice ('Choose a ... and write a composition explaining why.')",
          level: "Module G, 5 units, CEFR B2",
          rubric: rubric(14, 10, 16, true), rubricEst: true,
          length: [[120, 0], [110, 2], [100, 4], [90, 7], [80, 10], [70, 14], [60, 18], [50, 24], [0, 40]], lengthEst: true,
        },
      },
    ],
  },
  {
    id: "en-boost", code: "BOOST", streams: EN_STREAMS, subject: "english", units: [3],
    name: "בחינה בעל פה ממוחשבת", track: "3 יחידות לימוד", minutes: 0, ready: false,
    note: "הבחינה בעל פה עוד לא ב-Gadit.", chapters: [],
  },
  {
    id: "en-cobe", code: "COBE", streams: EN_STREAMS, subject: "english", units: [4, 5],
    name: "בחינה בעל פה ממוחשבת", track: "4 ו-5 יחידות לימוד", minutes: 0, ready: false,
    note: "הבחינה בעל פה עוד לא ב-Gadit.", chapters: [],
  },
];

/** "שאלון 16382", or the oral exam's own name (BOOST, COBE). */
export const examLabel = (e: BagrutExam) => (/^\d+$/.test(e.code) ? `שאלון ${e.code}` : e.code);

export const examById = (id: string) => EXAMS.find((e) => e.id === id);
export const subjectName = (id: string) => SUBJECTS.find((s) => s.id === id)?.name ?? id;
export function chapterOf(examId: string, chapterId: string) {
  const exam = examById(examId);
  const chapter = exam?.chapters.find((c) => c.id === chapterId);
  return exam && chapter ? { exam, chapter } : null;
}

/** Points as students read them: 16⅔, 33⅓, 12½. */
export function fmtPoints(n: number): string {
  const w = Math.floor(n + 1e-6);
  const f = n - w;
  if (f < 0.02) return String(w);
  if (Math.abs(f - 1 / 3) < 0.02) return `${w}⅓`;
  if (Math.abs(f - 2 / 3) < 0.02) return `${w}⅔`;
  if (Math.abs(f - 0.5) < 0.02) return `${w}½`;
  return n.toFixed(1);
}
