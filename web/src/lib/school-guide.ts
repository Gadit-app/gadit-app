/**
 * The staff guide (Gadi 2026-12-28): short how-to videos for a school's
 * principal and teachers, set out as a short course in the order the work
 * happens: the principal sets the school up, a teacher signs a classroom
 * computer in, then the tools of a lesson, then following what the classes
 * practised. Shown as a tab of the principal's dashboard and as the open page
 * /school-guide that teachers reach from the classroom hub or a link (no
 * account needed: the videos show only the demo school).
 *
 * Hebrew only for now (the videos are in Hebrew). Videos live in
 * public/school-guide/he/<id>.mp4 with a poster <id>.jpg.
 */

/** Open since 2026-12-29 (Gadi approved the videos with the clearer screens). */
export const SCHOOL_GUIDE_OPEN = true;

export type GuideSection = "setup" | "start" | "lesson" | "follow";
export type GuideWho = "principal" | "teacher";

export type GuideLesson = {
  id: string;
  section: GuideSection;
  who: GuideWho;
  title: string;
  sub: string;
  /** Length in seconds, shown on the card. */
  secs: number;
};

export const GUIDE_SECTIONS: Record<GuideSection, { title: string; who: GuideWho }> = {
  setup: { title: "למנהלת: מקימים את בית הספר", who: "principal" },
  start: { title: "למורים: נכנסים ומתחילים", who: "teacher" },
  lesson: { title: "למורים: בזמן השיעור", who: "teacher" },
  follow: { title: "למנהלת: עוקבים אחרי הכיתות", who: "principal" },
};

export const GUIDE_LESSONS: GuideLesson[] = [
  { id: "classes", section: "setup", who: "principal", title: "מוסיפים כיתה", sub: "בלוח הבקרה, בניהול כיתות: שם הכיתה, המחנכת וצבע.", secs: 39 },
  { id: "codes", section: "setup", who: "principal", title: "קוד בית הספר למחשבי הכיתות", sub: "קוד אחד לכל המחשבים. מקלידים אותו פעם אחת בכל מחשב.", secs: 46 },
  { id: "login", section: "start", who: "teacher", title: "נכנסים מהמחשב בכיתה", sub: "פעם אחת עם קוד בית הספר, ומאז המחשב נשאר מאושר.", secs: 38 },
  { id: "hub", section: "start", who: "teacher", title: "מתחילים שיעור במחשב הכיתה", sub: "בוחרים כיתה, שכבה, מקצוע ונושא, ושישה כלים נפתחים.", secs: 53 },
  { id: "keywords", section: "lesson", who: "teacher", title: "מילות המפתח של הנושא", sub: "כל מילה בגדול, עם הגדרה, תמונה, דוגמאות וניקוד.", secs: 45 },
  { id: "search", section: "lesson", who: "teacher", title: "מחפשים מילה מול הכיתה", sub: "כל ההגדרות, שלוש דוגמאות לכל הגדרה, רמקול, תמונה וניקוד.", secs: 41 },
  { id: "read", section: "lesson", who: "teacher", title: "כל מילה: קוראים טקסט יחד", sub: "מדביקים טקסט מהשיעור, ומבינים כל מילה וכל משפט בו.", secs: 44 },
  { id: "quiz", section: "lesson", who: "teacher", title: "חידון לכיתה ומשחק לכיתה", sub: "כל הכיתה עונה יחד על המילים של הנושא.", secs: 37 },
  { id: "say", section: "lesson", who: "teacher", title: "תגיד את זה: מתרגלים הגייה", sub: "שומעים איך אומרים משפט בשפה אחרת.", secs: 36 },
  { id: "dashboard", section: "follow", who: "principal", title: "מה רואים בלוח הבקרה", sub: "שיעורים, מקצועות, ומה כל כיתה תרגלה.", secs: 54 },
];

/** Lessons whose video is in public/school-guide/he (the rest show "soon"). */
export const GUIDE_READY = new Set<string>(GUIDE_LESSONS.map((l) => l.id));

// Bump when a video or poster file is replaced, so browsers and the service worker fetch the new one.
const GUIDE_V = "2";

export const guideVideo = (id: string) => `/school-guide/he/${id}.mp4?v=${GUIDE_V}`;
export const guidePoster = (id: string) => `/school-guide/he/${id}.jpg?v=${GUIDE_V}`;

/** The order for each reader: a teacher's own lessons first, the principal's after. */
export function guideOrder(who: GuideWho): GuideSection[] {
  return who === "teacher" ? ["start", "lesson", "setup", "follow"] : ["setup", "start", "lesson", "follow"];
}

export const GUIDE_STORE_KEY = "gadit-school-guide-v1";
