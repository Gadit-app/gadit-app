/**
 * Copy of the school's classroom computers (2026-12-13): the notice, the
 * login page, the "בכיתה" hub, the principal's "מחשבי הכיתות" section and the
 * per-class lines. Hebrew first, English for every other interface language
 * until the strings are approved and translated. Teachers are addressed in
 * 2nd person plural; "Gadit" stays in Latin letters.
 */

export type ClassroomCopy = {
  // The notice on a refused computer
  deviceTitle: string;
  deviceBody: string;
  hoursTitle: string;
  hoursBody: string;
  toLogin: string;
  close: string;
  // /class-login
  loginTitle: string;
  loginSub: string;
  codeLabel: string;
  nameLabel: string;
  namePh: string;
  submit: string;
  signingIn: string;
  knownTitle: string;
  knownSub: string;
  knownBtn: string;
  useCode: string;
  errNotFound: string;
  errExpired: string;
  errTooMany: string;
  errGeneric: string;
  principalNote: string;
  // The hub
  hubTitle: string;
  hubSub: string;
  classLabel: string;
  pickClass: string;
  noClassChoice: string;
  noClassesTeacher: string;
  noClassesPrincipal: string;
  topicLabel: string;
  pickSubject: string;
  pickTopic: string;
  change: string;
  back: string;
  searchTopics: string;
  noTopicYet: string;
  loadingTopic: string;
  topicFail: string;
  words: (n: number) => string;
  topics: (n: number) => string;
  tileKeyWords: string;
  tileKeyWordsSub: string;
  tileRead: string;
  tileReadSub: string;
  tileGames: string;
  tileGamesSub: string;
  tileSay: string;
  tileSaySub: string;
  tileQuiz: string;
  tileQuizSub: string;
  tileGame: string;
  tileGameSub: string;
  schoolsOnly: string;
  noLevels: string;
  // The principal's section
  devTitle: string;
  devSub: string;
  approveBtn: string;
  codeHow: string;
  codeLeft: (min: number) => string;
  codeGone: string;
  listTitle: string;
  noDevices: string;
  approvedOn: string;
  lastSeen: string;
  remove: string;
  removeConfirm: (name: string) => string;
  unnamed: string;
  hoursHead: string;
  hoursExplain: string;
  hoursToggle: string;
  dayNames: string[];
  from: string;
  to: string;
  save: string;
  saved: string;
  error: string;
  // Per class, on the principal's home tab
  actTitle: string;
  actSub: string;
  actLine: (games: number, words: number, reads: number) => string;
  actLast: string;
  actNoClass: string;
  // Nav and menu
  tab: string;
  menuHub: string;
};

const he: ClassroomCopy = {
  deviceTitle: "החשבון הזה פתוח רק במחשבי בית הספר",
  deviceBody: "המחשב הזה לא מאושר, או שהאישור שלו הוסר. כדי לעבוד איתו בכיתה, בקשו מהנהלת בית הספר קוד חדש.",
  hoursTitle: "החשבון הזה פתוח רק בשעות בית הספר",
  hoursBody: "הנהלת בית הספר קבעה באילו ימים ושעות מחשבי הכיתות פתוחים. נתראה בשיעור הבא.",
  toLogin: "כניסה למחשב הכיתה",
  close: "סגירה",
  loginTitle: "כניסה למחשב הכיתה",
  loginSub: "הקלידו את הקוד בן 6 הספרות מלוח הבקרה של בית הספר. הקוד פעיל 15 דקות ומשמש פעם אחת.",
  codeLabel: "הקוד מלוח הבקרה",
  nameLabel: "שם המחשב (לא חובה)",
  namePh: "למשל כיתה ד1",
  submit: "כניסה",
  signingIn: "נכנסים...",
  knownTitle: "המחשב הזה כבר מאושר",
  knownSub: "אפשר להיכנס ל-Gadit של בית הספר בלי קוד.",
  knownBtn: "כניסה ל-Gadit של בית הספר",
  useCode: "כניסה עם קוד חדש",
  errNotFound: "הקוד לא נמצא. בדקו את הספרות ונסו שוב.",
  errExpired: "תוקף הקוד פג. בקשו קוד חדש מהנהלת בית הספר.",
  errTooMany: "היו יותר מדי ניסיונות. נסו שוב בעוד רבע שעה.",
  errGeneric: "משהו השתבש. נסו שוב.",
  principalNote: "הכניסה הזו נועדה למחשבי הכיתות. הנהלת בית הספר נכנסת כרגיל, עם החשבון שלה.",
  hubTitle: "בזמן השיעור",
  hubSub: "בחרו כיתה ונושא, ופתחו את מה שמתאים לשיעור.",
  classLabel: "הכיתה",
  pickClass: "בחרו כיתה",
  noClassChoice: "בלי כיתה מסוימת",
  noClassesTeacher: "עוד אין כיתות בבית הספר. הנהלת בית הספר מוסיפה אותן בלוח הבקרה.",
  noClassesPrincipal: "הוסיפו כיתות בלשונית \"ניהול כיתות\", כדי לראות מה כל כיתה תרגלה.",
  topicLabel: "הנושא",
  pickSubject: "בחרו מקצוע",
  pickTopic: "בחרו נושא",
  change: "החלפה",
  back: "חזרה",
  searchTopics: "חיפוש נושא",
  noTopicYet: "בחרו נושא כדי לפתוח את מילות המפתח, המשחקים והחידון",
  loadingTopic: "מכינים את מילות הנושא",
  topicFail: "לא הצלחנו לפתוח את הנושא. נסו שוב בעוד רגע.",
  words: (n) => (n === 1 ? "מילה אחת" : `${n} מילים`),
  topics: (n) => (n === 1 ? "נושא אחד" : `${n} נושאים`),
  tileKeyWords: "מילות מפתח",
  tileKeyWordsSub: "מילות הנושא על המסך, מילה אחר מילה, עם תמונה ודוגמאות",
  tileRead: "כל מילה",
  tileReadSub: "צלמו עמוד מהספר והקרינו אותו לכיתה",
  tileGames: "משחקים",
  tileGamesSub: "משחקים על מילות הנושא, בתצוגה גדולה למסך",
  tileSay: "תגיד את זה",
  tileSaySub: "איך אומרים את זה בשפה אחרת, בקול",
  tileQuiz: "חידון לכיתה",
  tileQuizSub: "שאלות לכל הכיתה על מילות הנושא",
  tileGame: "משחק לכיתה",
  tileGameSub: "נכון או לא נכון נגד השעון, לכל הכיתה",
  schoolsOnly: "העמוד הזה פתוח לבתי ספר שעובדים עם Gadit",
  noLevels: "הנהלת בית הספר עוד לא בחרה את סוג בית הספר. אחרי הבחירה יופיעו כאן המקצועות והנושאים.",
  devTitle: "מחשבי הכיתות",
  devSub: "רק מחשב שאישרתם כאן נכנס ל-Gadit של בית הספר. מחוץ לבית הספר החשבון הזה לא נפתח.",
  approveBtn: "אישור מחשב חדש",
  codeHow: "במחשב הכיתה, פתחו את gadit.app/class-login והקלידו את הקוד.",
  codeLeft: (min) => (min <= 1 ? "הקוד פעיל עוד דקה, לשימוש אחד." : `הקוד פעיל עוד ${min} דקות, לשימוש אחד.`),
  codeGone: "תוקף הקוד פג. צרו קוד חדש.",
  listTitle: "מחשבים מאושרים",
  noDevices: "עוד לא אישרתם מחשבים.",
  approvedOn: "אושר",
  lastSeen: "שימוש אחרון",
  remove: "הסרה",
  removeConfirm: (name) => `להסיר את "${name}"? המחשב יפסיק לעבוד עם Gadit של בית הספר.`,
  unnamed: "מחשב בלי שם",
  hoursHead: "שעות בית הספר",
  hoursExplain: "כשהאפשרות פעילה, מחשבי הכיתות נפתחים רק בימים ובשעות שתבחרו (שעון ישראל).",
  hoursToggle: "פתיחה רק בשעות בית הספר",
  dayNames: ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי"],
  from: "משעה",
  to: "עד שעה",
  save: "שמירה",
  saved: "נשמר",
  error: "משהו השתבש. נסו שוב.",
  actTitle: "מה הכיתות תרגלו במחשבי הכיתה",
  actSub: "ב-30 הימים האחרונים",
  actLine: (g, w, r) => `${g === 1 ? "משחק אחד" : `${g} משחקים`} · ${w === 1 ? "מילה אחת" : `${w} מילים`} · ${r === 1 ? "טקסט אחד" : `${r} טקסטים`}`,
  actLast: "פעילות אחרונה",
  actNoClass: "בלי כיתה מסוימת",
  // "בזמן השיעור" (2026-12-15, Gadi): "בכיתה" next to "כיתות" was mixed up.
  tab: "בזמן השיעור",
  menuHub: "בזמן השיעור",
};

const en: ClassroomCopy = {
  deviceTitle: "This account opens only on the school's computers",
  deviceBody: "This computer is not approved, or its approval was removed. To use it in class, ask the school office for a new code.",
  hoursTitle: "This account opens only during school hours",
  hoursBody: "The school chose the days and hours when the classroom computers are open. See you in the next lesson.",
  toLogin: "Classroom computer sign-in",
  close: "Close",
  loginTitle: "Classroom computer sign-in",
  loginSub: "Type the 6 digit code from the school dashboard. The code works for 15 minutes, once.",
  codeLabel: "Code from the dashboard",
  nameLabel: "Computer name (optional)",
  namePh: "For example Class 4A",
  submit: "Sign in",
  signingIn: "Signing in...",
  knownTitle: "This computer is already approved",
  knownSub: "You can open the school's Gadit without a code.",
  knownBtn: "Open the school's Gadit",
  useCode: "Sign in with a new code",
  errNotFound: "We could not find that code. Check the digits and try again.",
  errExpired: "That code has expired. Ask the school office for a new one.",
  errTooMany: "Too many tries. Please try again in 15 minutes.",
  errGeneric: "Something went wrong. Please try again.",
  principalNote: "This sign-in is for classroom computers. The school office signs in as usual, with its own account.",
  hubTitle: "In class",
  hubSub: "Pick a class and a topic, then open what fits the lesson.",
  classLabel: "Class",
  pickClass: "Pick a class",
  noClassChoice: "No particular class",
  noClassesTeacher: "The school has no classes yet. The school office adds them in the dashboard.",
  noClassesPrincipal: "Add classes in the Manage classes tab to see what each class practised.",
  topicLabel: "Topic",
  pickSubject: "Pick a subject",
  pickTopic: "Pick a topic",
  change: "Change",
  back: "Back",
  searchTopics: "Search topics",
  noTopicYet: "Pick a topic to open its key words, games and quiz",
  loadingTopic: "Getting the topic's words ready",
  topicFail: "We could not open this topic. Please try again in a moment.",
  words: (n) => (n === 1 ? "1 word" : `${n} words`),
  topics: (n) => (n === 1 ? "1 topic" : `${n} topics`),
  tileKeyWords: "Key words",
  tileKeyWordsSub: "The topic's words on the screen, one by one, with a picture and examples",
  tileRead: "Every Word",
  tileReadSub: "Photograph a page from the book and project it to the class",
  tileGames: "Games",
  tileGamesSub: "Games on the topic's words, in large type for the screen",
  tileSay: "Say it",
  tileSaySub: "How to say it in another language, out loud",
  tileQuiz: "Class quiz",
  tileQuizSub: "Questions for the whole class on the topic's words",
  tileGame: "Class game",
  tileGameSub: "True or false against the clock, for the whole class",
  schoolsOnly: "This page is open to schools that work with Gadit",
  noLevels: "The school office has not picked the school type yet. Subjects and topics appear here once it does.",
  devTitle: "Classroom computers",
  devSub: "Only a computer you approve here can open the school's Gadit. Outside school this account does not open.",
  approveBtn: "Approve a new computer",
  codeHow: "On the classroom computer, open gadit.app/class-login and type the code.",
  codeLeft: (min) => (min <= 1 ? "The code works for 1 more minute, once." : `The code works for ${min} more minutes, once.`),
  codeGone: "The code has expired. Make a new one.",
  listTitle: "Approved computers",
  noDevices: "You have not approved any computer yet.",
  approvedOn: "Approved",
  lastSeen: "Last used",
  remove: "Remove",
  removeConfirm: (name) => `Remove "${name}"? The computer will stop working with the school's Gadit.`,
  unnamed: "Unnamed computer",
  hoursHead: "School hours",
  hoursExplain: "When this is on, the classroom computers open only on the days and hours you pick (Israel time).",
  hoursToggle: "Open only during school hours",
  dayNames: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
  from: "From",
  to: "To",
  save: "Save",
  saved: "Saved",
  error: "Something went wrong. Please try again.",
  actTitle: "What the classes practised on the classroom computers",
  actSub: "In the last 30 days",
  actLine: (g, w, r) => `${g === 1 ? "1 game" : `${g} games`} · ${w === 1 ? "1 word" : `${w} words`} · ${r === 1 ? "1 text" : `${r} texts`}`,
  actLast: "Last activity",
  actNoClass: "No particular class",
  tab: "In class",
  menuHub: "In class",
};

export function classroomCopy(lang: string): ClassroomCopy {
  return lang === "he" ? he : en;
}
