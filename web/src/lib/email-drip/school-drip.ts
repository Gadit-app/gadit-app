import { renderEmailHtmlV2, mdLiteToHtml } from "./render";
import { EMAIL_BASE } from "./family-content";

/**
 * Schools pilot onboarding: seven emails over the 30-day pilot, to the
 * school account's address (Gadi approved the texts 2026-10-10). One action
 * per email, one sentence per line so the email breathes. Day 0 is the day
 * the series first meets the school (schoolSeriesStart). Saturdays are not
 * series days, like the Family series. Hebrew for Israeli curricula,
 * Arabic for the Arab curriculum (il-ar, 2026-11-09), English for the rest.
 *
 * Written for what the product really is today: no teacher accounts, the
 * teachers work on classroom computers the principal approves (the "בכיתה"
 * tab, 2026-12-14), and for Israeli schools no student codes, so the
 * principal's insights stay empty; the mid-pilot email measures by the class
 * dictionary instead.
 */

export const SCHOOL_SERIES_LIVE = true;
/** Only schools opened from this day on enter the series (the four schools
 *  that existed before it, demos included, don't get a pilot welcome). */
export const SCHOOL_SERIES_FROM = "2026-10-11";

type Content = { subject: string; body: string; cta: string };
export type SchoolMail = { key: string; dayOffset: number; path: string; he: Content; en: Content; ar: Content };
export type SchoolDripLang = "he" | "en" | "ar";

const P = (...lines: string[]) => lines.join("\n\n");

export const SCHOOL_DRIP: SchoolMail[] = [
  {
    key: "sch-welcome", dayOffset: 0, path: "/schools/manage",
    he: { subject: "ברוכים הבאים לפיילוט של Gadit", cta: "כניסה ללוח הבקרה", body: P(
      "שלום,",
      "שמחים שאתם איתנו.",
      "ב-30 הימים הקרובים נעזור לכם להכניס את Gadit לשיעורים, צעד אחר צעד.",
      "להיום יש שני צעדים קצרים.",
      "הראשון: להיכנס ללוח הבקרה של בית הספר, ולבחור את תוכנית הלימודים ואת סוג בית הספר.",
      "השני: בלשונית \"ניהול כיתות\", להוסיף את הכיתות שמשתתפות בפיילוט, ולכל כיתה את שם המורה שמלמדת בה.",
      "אחרי זה כל המקצועות והיחידות של השכבות שלכם מוכנים להקרנה.") },
    en: { subject: "Welcome to your Gadit pilot", cta: "Open the dashboard", body: P(
      "Hi,",
      "We're glad you're with us.",
      "Over the next 30 days we'll help you bring Gadit into your lessons, one step at a time.",
      "Today there are two short steps.",
      "First: open the school dashboard and choose your curriculum and school type.",
      "Second: on the \"Manage classes\" tab, add the classes taking part in the pilot, each with the name of its teacher.",
      "After that, every subject and unit for your grades is ready to project.") },
    ar: { subject: "أهلًا بكم في تجربة Gadit", cta: "إلى لوحة التحكم", body: P(
      "مرحبًا،",
      "يسعدنا أنكم معنا.",
      "خلال الثلاثين يومًا القادمة سنساعدكم على إدخال Gadit إلى الدروس خطوة بعد خطوة.",
      "لليوم خطوتان قصيرتان.",
      "الأولى: الدخول إلى لوحة التحكم الخاصة بالمدرسة واختيار المنهج الدراسي ونوع المدرسة.",
      "الثانية: في تبويب \"الصفوف\" إضافة الصفوف المشاركة في التجربة، ولكل صف اسم المعلّم الذي يدرّس فيه.",
      "بعد ذلك تكون كل المواد والوحدات لطبقاتكم جاهزة للعرض.") },
  },
  {
    key: "sch-first-lesson", dayOffset: 1, path: "/sets",
    he: { subject: "השיעור הראשון, בחמש דקות", cta: "לקבוצות המילים", body: P(
      "הגיע הזמן להקרין את המילים הראשונות בכיתה.",
      "פותחים את קבוצות המילים, בוחרים מקצוע ונושא, ולוחצים על \"הצגה בכיתה\".",
      "כל מילה מופיעה על המסך הגדול, עם תמונה, הגדרה שמתאימה לשיעור ודוגמאות.",
      "אפשר להשמיע אותה, ובכיתות הנמוכות להציג עם ניקוד.",
      "מומלץ להתחיל עם נושא שהכיתה לומדת השבוע.") },
    en: { subject: "Your first lesson, in five minutes", cta: "Open the word sets", body: P(
      "It's time to project the first words in class.",
      "Open the word sets, pick a subject and a topic, and tap \"Present to class\".",
      "Each word appears on the big screen, with a picture, a definition that fits the lesson, and examples.",
      "You can play it aloud too.",
      "Start with a topic the class is learning this week.") },
    ar: { subject: "الدرس الأول في خمس دقائق", cta: "إلى مجموعات الكلمات", body: P(
      "حان الوقت لعرض الكلمات الأولى في الصف.",
      "افتحوا مجموعات الكلمات واختاروا مادة وموضوعًا واضغطوا على \"عرض على الصفّ\".",
      "تظهر كل كلمة على الشاشة الكبيرة مع صورة وتعريف يناسب الدرس وأمثلة.",
      "يمكن الاستماع إليها، وفي الصفوف الدنيا عرضها بالتشكيل.",
      "يُفضَّل البدء بموضوع يتعلّمه الصف هذا الأسبوع.") },
  },
  {
    key: "sch-teachers", dayOffset: 3, path: "/schools/manage?tab=class",
    he: { subject: "מכניסים את המורים", cta: "לאישור מחשב כיתה", body: P(
      "Gadit בבית ספר הוא כלי של המורה.",
      "התלמידים לא צריכים מכשירים או חשבונות.",
      "המורים עובדים עם Gadit של בית הספר במחשב שבכיתה, זה שמחובר למקרן.",
      "כל מחשב כיתה מאשרים פעם אחת בלוח הבקרה.",
      "בלשונית \"בזמן השיעור\" לוחצים \"אישור מחשב חדש\", ובמחשב שבכיתה פותחים את gadit.app/class-login ומקלידים את הקוד.",
      "הכניסה הזו עובדת רק במחשבים שאישרתם, ולא בבית.",
      "כדאי להתחיל עם שניים או שלושה מורים שמלמדים השבוע נושא חדש.",
      "בקשו מהם להקרין את המילים בתחילת השיעור.") },
    en: { subject: "Bring your teachers in", cta: "Approve a computer", body: P(
      "At school, Gadit is the teacher's tool.",
      "Students don't need devices or accounts.",
      "Teachers use the school's Gadit on the classroom computer, the one connected to the projector.",
      "Approve each classroom computer once, from the dashboard.",
      "In the \"In class\" tab, press \"Approve a new computer\", then open gadit.app/class-login on the classroom computer and type the code.",
      "This sign-in works only on computers you approved, never at home.",
      "Start with two or three teachers who begin a new topic this week.",
      "Ask them to project the words at the start of the lesson.") },
    ar: { subject: "إدخال المعلّمين", cta: "إلى حواسيب الصفوف", body: P(
      "Gadit في المدرسة هو أداة المعلّم.",
      "لا يحتاج الطلاب إلى أجهزة أو حسابات.",
      "يعمل المعلّمون مع Gadit الخاص بالمدرسة على حاسوب الصف المتصل بجهاز العرض.",
      "يُعتمد كل حاسوب صفّ مرة واحدة من لوحة التحكم.",
      "الزر أدناه يفتح صفحة حواسيب الصفوف، وفيها تحصلون على رمز من ستة أرقام.",
      "على حاسوب الصف افتحوا gadit.app/class-login واكتبوا الرمز.",
      "هذا الدخول يعمل فقط على الحواسيب التي اعتمدتموها، وليس في البيت.",
      "يجدر البدء بمعلّمَين أو ثلاثة يبدؤون هذا الأسبوع موضوعًا جديدًا.",
      "اطلبوا منهم عرض الكلمات في بداية الدرس.") },
  },
  {
    key: "sch-quiz", dayOffset: 6, path: "/sets",
    he: { subject: "דוגמאות, חידון ומשחק לכל הכיתה", cta: "לקבוצות המילים", body: P(
      "אחרי שהמילים הוקרנו, כדאי לבדוק שהתלמידים בכיתה באמת הבינו אותן.",
      "במסך ההקרנה יש שלושה כפתורים.",
      "\"דוגמאות\" מציג משפטים עם המילה, אחד אחרי השני.",
      "\"חידון לכיתה\" הוא שלוש שאלות על המילה.",
      "\"משחק לכיתה\" הוא נכון או לא נכון, נגד השעון.",
      "הכיתה עונה יחד, והמסך מראה כמה תשובות נכונות היו.",
      "חמש דקות בסוף השיעור, והמילים נשארות.") },
    en: { subject: "Examples, a quiz and a game for the whole class", cta: "Open the word sets", body: P(
      "Once the words are on the board, check that the students really understood them.",
      "The projector screen has three buttons.",
      "\"Examples\" shows sentences with the word, one at a time.",
      "\"Class quiz\" asks three questions about the word.",
      "\"Class game\" is true or false, against the clock.",
      "The class answers together, and the screen shows how many they got right.",
      "Five minutes at the end of the lesson, and the words stay.") },
    ar: { subject: "أمثلة واختبار ولعبة للصف كلّه", cta: "إلى مجموعات الكلمات", body: P(
      "بعد عرض الكلمات يجدر التأكّد من أن الطلاب فهموها فعلًا.",
      "في شاشة العرض ثلاثة أزرار.",
      "\"أمثلة\" يعرض جملًا فيها الكلمة، واحدة بعد الأخرى.",
      "\"اختبار للصف\" هو ثلاثة أسئلة عن الكلمة.",
      "\"لعبة للصف\" هي صح أو خطأ في سباق مع الوقت.",
      "يجيب الصف معًا، وتُظهر الشاشة كم إجابة صحيحة كانت.",
      "خمس دقائق في نهاية الدرس، والكلمات تبقى.") },
  },
  {
    key: "sch-dictionary", dayOffset: 10, path: "/sets",
    he: { subject: "מילון הכיתה מתמלא", cta: "לקבוצות המילים", body: P(
      "כל מילה שהוקרנה בכיתה נכנסת למילון של בית הספר.",
      "על המסך מופיע \"הכיתה שלכם: N מילים\", עם דרגה ויעד לדרגה הבאה.",
      "כשהכיתה עוברת דרגה, המסך חוגג איתה.",
      "זה רגע טוב לספר לתלמידים כמה מילים הם כבר מכירים.") },
    en: { subject: "Your class dictionary is filling up", cta: "Open the word sets", body: P(
      "Every word projected in class goes into the school's dictionary.",
      "The screen shows \"Your class: N words\", with a rank and the goal for the next one.",
      "When the class moves up a rank, the screen celebrates with them.",
      "It's a good moment to tell the students how many words they already know.") },
    ar: { subject: "قاموس الصف يمتلئ", cta: "إلى مجموعات الكلمات", body: P(
      "كل كلمة عُرضت في الصف تدخل إلى قاموس المدرسة.",
      "تظهر على الشاشة عبارة \"صفّكم: N كلمة\" مع درجة وهدف للدرجة التالية.",
      "عندما يصعد الصف درجة تحتفل الشاشة معه.",
      "هذه لحظة جيدة لتخبروا الطلاب كم كلمة يعرفون الآن.") },
  },
  {
    key: "sch-halfway", dayOffset: 14, path: "/schools/manage",
    he: { subject: "חצי הדרך: איך מודדים את השיפור", cta: "ללוח הבקרה", body: P(
      "עברו שבועיים מתחילת הפיילוט.",
      "הדרך הפשוטה למדוד: כמה מילים יש במילון הכיתה, וכמה מורים כבר משתמשים.",
      "מומלץ גם לשאול שני מורים: האם התלמידים מבינים יותר את החומר, והאם הם משתמשים במילים בשיעור.",
      "ואם אפשר, הקרינו חידון על נושא שנלמד לפני שבוע, וראו מה נשאר.") },
    en: { subject: "Halfway there: how to measure the change", cta: "Open the dashboard", body: P(
      "Two weeks of the pilot are behind you.",
      "The simple measure: how many words are in the class dictionary, and how many teachers are using it.",
      "Ask two teachers too: do students understand the material better, and do they use the words in class?",
      "If you can, project a quiz on a topic taught a week ago, and see what stayed.") },
    ar: { subject: "منتصف الطريق: كيف نقيس التحسّن", cta: "إلى لوحة التحكم", body: P(
      "مرّ أسبوعان منذ بداية التجربة.",
      "الطريقة البسيطة للقياس: كم كلمة في قاموس الصف، وكم معلّمًا يستخدم Gadit.",
      "يُفضَّل أيضًا سؤال معلّمَين: هل يفهم الطلاب المادة أكثر، وهل يستخدمون الكلمات في الدرس؟",
      "وإن أمكن، اعرضوا اختبارًا عن موضوع تعلّمه الصف قبل أسبوع وانظروا ماذا بقي.") },
  },
  {
    key: "sch-ending", dayOffset: 25, path: "https://gadit.app/he/schools/landing#pricing",
    he: { subject: "הפיילוט מסתיים בעוד חמישה ימים", cta: "למחירים", body: P(
      "הפיילוט מתקרב לסופו, וזה הזמן לסכם.",
      "נשמח לקבוע שיחה קצרה: מה עבד, מה פחות, ואיך ממשיכים לשנת הלימודים.",
      "המחיר נקבע לפי מספר התלמידים בשכבות המשתתפות.",
      "משלמים בהעברה בנקאית, מול חשבונית מס.",
      "אפשר פשוט להשיב למייל הזה, ונחזור אליכם.") },
    en: { subject: "Your pilot ends in five days", cta: "See the plans", body: P(
      "The pilot is nearly over, and it's time to wrap up.",
      "We'd love a short call: what worked, what didn't, and how to continue for the school year.",
      "Just reply to this email and we'll get back to you.") },
    ar: { subject: "التجربة تنتهي بعد خمسة أيام", cta: "إلى الأسعار", body: P(
      "التجربة تقترب من نهايتها، وهذا وقت التلخيص.",
      "يسعدنا تحديد مكالمة قصيرة: ما الذي نجح وما الذي نجح أقلّ وكيف نستمرّ في السنة الدراسية.",
      "السعر يُحدَّد حسب عدد الطلاب في الطبقات المشاركة.",
      "الدفع بتحويل بنكي مقابل فاتورة ضريبية.",
      "يمكنكم ببساطة الردّ على هذه الرسالة وسنعود إليكم.") },
  },
];

export function schoolLang(curriculum: string | undefined): "he" | "en" {
  return (curriculum ?? "").startsWith("il-") || curriculum === "all" || !curriculum ? "he" : "en";
}

/** The pilot emails' language: Arabic for the Arab curriculum (an Arab
 *  school in Israel), else the curriculum rule above (2026-11-09). */
export function schoolDripLang(curriculum: string | undefined): SchoolDripLang {
  return curriculum === "il-ar" ? "ar" : schoolLang(curriculum);
}

export function buildSchoolMail(m: SchoolMail, lang: SchoolDripLang, unsubscribeUrl: string): { subject: string; html: string } {
  const c = m[lang];
  const base = lang === "en" ? EMAIL_BASE : `${EMAIL_BASE}/${lang}`;
  let url = m.path.startsWith("http") ? m.path : `${base}${m.path}`;
  if (lang === "en" && m.key === "sch-ending") url = "https://gadit.app/schools/landing";
  if (lang === "ar" && m.key === "sch-ending") url = "https://gadit.app/ar/schools/landing#pricing";
  return {
    subject: c.subject,
    html: renderEmailHtmlV2({
      he: lang === "he",
      lang,
      bodyHtml: mdLiteToHtml(lang, c.body),
      ctaText: c.cta,
      ctaUrl: url,
      next: "",
      helpUrl: `${base}/help`,
      unsubscribeUrl,
    }),
  };
}
