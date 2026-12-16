/**
 * The Bagrut prep catalog (Gadi 2026-12-16): every Bagrut exam of the
 * text-heavy subjects, by stream, as the student meets it: stream → subject →
 * questionnaire → chapter → topic or work. Each chapter carries the exam's own
 * rules (how many questions out of how many, points, the usual point splits),
 * so the questions Gadit writes and the mock exam match that questionnaire.
 *
 * No real Bagrut question and no protected literary text is stored here:
 * questions are Gadit's own, in the exam's style, and a poem or a story comes
 * from the student's own book (photographed or pasted).
 */

export type Stream = "mamlachti" | "mamad" | "haredi";
export type TextFrom = "student" | "none";

export type BagrutTopic = { id: string; title: string; by?: string };
export type BagrutChapter = {
  id: string;
  name: string;
  /** The exam's rule: answer `answer` of `outOf` questions here. */
  answer: number;
  outOf: number;
  /** Points for the whole chapter, and for one question in it. */
  points: number;
  perQuestion: number;
  /** Usual splits of one question into sections (e.g. 8+4). */
  splits: number[][];
  /** "student": the work's text comes from the student's book; "none": a knowledge topic. */
  textFrom: TextFrom;
  /** What a question here usually asks about, for the question writer. */
  focus: string;
  topics: BagrutTopic[];
};
export type BagrutExam = {
  id: string;
  code: string;
  stream: Stream;
  subject: string;
  name: string;
  minutes: number;
  /** Ready for practice; the others show as coming soon. */
  ready: boolean;
  note?: string;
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
];

const t = (title: string, by?: string): BagrutTopic => ({ id: slug(title), title, ...(by ? { by } : {}) });
function slug(s: string): string {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return "w" + h.toString(36);
}

export const EXAMS: BagrutExam[] = [
  {
    id: "lit-10281", code: "10281", stream: "haredi", subject: "literature",
    name: "ספרות עברית וכללית, החינוך החרדי", minutes: 150, ready: true,
    note: "חמישה פרקים, 100 נקודות, שעתיים וחצי. רשימת היצירות משתנה כל שנה לפי המיקוד.",
    chapters: [
      {
        id: "medieval", name: "פיוט ושירת ימי הביניים", answer: 2, outOf: 4, points: 24, perQuestion: 12,
        splits: [[8, 4], [6, 6], [7, 5]], textFrom: "student",
        focus: "פיוט ושיר מימי הביניים: הדובר, הרעיון, שיבוץ ורמיזה למקורות, מבנה, חריזה, ניגוד, דימויים",
        topics: [
          t("ויהי בחצי הלילה", "ר' ינאי"), t("ובכן גדולים מעשי אלוקינו", "ר' אלעזר הקליר"), t("אזכרה אלוקים ואהמיה", "אמתי בן שפטיה"),
          t("ידיד נפש", "ר' אלעזר אזכרי"), t("ציון הלא תשאלי", "ר' יהודה הלוי"), t("לבי במזרח", "ר' יהודה הלוי"),
          t("הבא מבול", "ר' יהודה הלוי"), t("ישנה בחיק ילדות", "ר' יהודה הלוי"), t("ראה שמש", "ר' שלמה אבן גבירול"),
          t("שביה עניה", "ר' שלמה אבן גבירול"), t("שחר אבקשך", "ר' שלמה אבן גבירול"), t("שאלוני סעפי", "ר' שלמה אבן גבירול"),
          t("כתנות פסים", "ר' משה אבן עזרא"), t("גלגל ומזלות כמעמדם", "ר' אברהם אבן עזרא"), t("אשכים לבית השר", "ר' אברהם אבן עזרא"),
          t("אהבת הדסה", "ר' שלום שבזי"),
        ],
      },
      {
        id: "drama", name: "מחזה", answer: 1, outOf: 2, points: 20, perQuestion: 20,
        splits: [[13, 7], [9, 11], [10, 10]], textFrom: "student",
        focus: "מחזה: דמויות, קונפליקט, מבנה המחזה, נקודת מפנה, משמעות סמלית, הרעיון",
        topics: [t("לישרים תהילה", "רמח\"ל")],
      },
      {
        id: "modern", name: "שירה חדשה", answer: 2, outOf: 3, points: 24, perQuestion: 12,
        splits: [[8, 4], [6, 6], [7, 5], [5, 7]], textFrom: "student",
        focus: "שיר: הדובר, תהליך או שינוי בשיר, הקשר בין הכותרת לשיר, סמלים, אנאפורה וחזרות, דימוי ומטאפורה, האנשה, ניגוד, הבית האחרון, רמיזה למקורות",
        topics: [
          t("ערגה", "ה. תראל"), t("אדמה", "ה. תראל"), t("הונאה", "ה. תראל"), t("סולמות", "ה. תראל"), t("הרוח הזו", "ה. תראל"),
          t("חשבון נפש", "א. מרגלית"), t("כרחם אב", "א. מרגלית"), t("הזמן", "א. מרגלית"), t("רחל", "א. מרגלית"),
          t("בינתיים", "צ. יאיר"), t("צרור", "צ. יאיר"), t("התמונה והמסגרת", "צ. יאיר"), t("ביטול", "צ. יאיר"), t("עניותי ועשרך", "צ. יאיר"),
          t("מי ששב...", "מרדכי אלעי"), t("בעל תשובה", "מרדכי אלעי"), t("יצר הלב", "מרדכי אלעי"),
          t("ממלכת דמיון", "רינה בת חיים"), t("תפילת המשורר", "רינה בת חיים"),
          t("זה מן", "ר. לינטופ"), t("הארה", "ר. לינטופ"), t("קחוון במחנה הריכוז", "ח. ברונשטיין"), t("בר מצוות הבן", "ח. ברונשטיין"),
          t("המבריח הקטן", "הנריקה לאזו ברט"), t("רעב", "ה. נקלן"),
        ],
      },
      {
        id: "prose", name: "פרוזה: סיפור חסידי וסיפור קצר", answer: 2, outOf: 4, points: 20, perQuestion: 10,
        splits: [[6, 4], [5, 5], [10]], textFrom: "student",
        focus: "סיפור: דמויות ואפיון, קונפליקט, נקודת מפנה, המספר, פתיחה וסיום, מוטיב, המסר; בסיפור החסידי גם הנמשל והלקח",
        topics: [
          t("אחד מאלה", "ד. זריצקי"), t("מעשה בזוג נעליים", "ד. זריצקי"), t("וולודיה נכסף להתפלל", "ד. זריצקי"),
          t("חיים שמי", "הרב משה פראגר"), t("וגילו ברעדה", "א. כי טוב"), t("תבואת השיגעון", "ר' נחמן מברסלב"),
          t("סיפור על סיפור", "א. חיות"), t("השליחות", "י. כהן"),
        ],
      },
      {
        id: "novella", name: "נובלה וספרות מתורגמת", answer: 1, outOf: 3, points: 12, perQuestion: 12,
        splits: [[7, 5], [6, 6]], textFrom: "student",
        focus: "נובלה או יצירה מתורגמת: דמות ושינוי, קונפליקט, מבנה, מוטיב, הרעיון",
        topics: [],
      },
    ],
  },
  {
    id: "lit-8281", code: "8281", stream: "mamlachti", subject: "literature",
    name: "ספרות עברית וכללית", minutes: 150, ready: true,
    note: "ארבעה פרקים, עונים על שלושה. המבנה משתנה בין השנים, ורשימת היצירות לפי המיקוד.",
    chapters: [
      { id: "story", name: "סיפור קצר", answer: 2, outOf: 3, points: 33, perQuestion: 16, splits: [[10, 6], [8, 8]], textFrom: "student", focus: "סיפור קצר: דמות, קונפליקט, נקודת מפנה, המספר, פתיחה וסיום, מוטיב", topics: [] },
      { id: "drama", name: "דרמה", answer: 1, outOf: 4, points: 33, perQuestion: 33, splits: [[13, 10, 10], [17, 16]], textFrom: "student", focus: "מחזה: דמויות, קונפליקט, מבנה, טרגי, משמעות", topics: [] },
      { id: "novel", name: "רומן ונובלה", answer: 1, outOf: 3, points: 33, perQuestion: 33, splits: [[17, 16]], textFrom: "student", focus: "רומן או נובלה: דמות ושינוי, יחסים, מוטיבים, ביקורת חברתית", topics: [] },
      { id: "poetry", name: "שירה", answer: 2, outOf: 7, points: 33, perQuestion: 16, splits: [[10, 6], [8, 8]], textFrom: "student", focus: "שיר: הדובר, רעיון, דימויים וסמלים, ניגודים, מבנה, אמצעים אמנותיים", topics: [] },
    ],
  },
];

export const examById = (id: string) => EXAMS.find((e) => e.id === id);
export function chapterOf(examId: string, chapterId: string) {
  const exam = examById(examId);
  const chapter = exam?.chapters.find((c) => c.id === chapterId);
  return exam && chapter ? { exam, chapter } : null;
}
