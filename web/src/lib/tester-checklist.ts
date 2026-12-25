/**
 * The testers' QA checklist (Gadi 2026-11-02): every game in Gadit, what to
 * play and what to check, for Osher (12, Hebrew) and Dean (8, English).
 * 2026-12-01: everything built since (games page, fortress, impostor words,
 * first-reader games, puzzles) sits first, and the list now covers the whole
 * of Gadit, not only the games. Ids never change: a tick is stored by id.
 * Each child ticks their own copy on /tester (users/{uid}.testerChecks);
 * the same list prints (scratchpad build of the printable sheets).
 * Plain data, no imports, so a script can read it too.
 */

export type CheckItem = { id: string; he: string; en: string };
/** `how`: numbered steps shown above the checks, when a section needs explaining (Gadi 2026-12-01: how two testers start a duel). */
export type CheckSection = { id: string; he: string; en: string; where: { he: string; en: string }; together?: boolean; items: CheckItem[]; link?: string; heOnly?: boolean; how?: { he: string[]; en: string[] } };

/** The checks every game gets, around its own. */
function game(id: string, he: string, en: string, where: { he: string; en: string }, own: [string, string][], together = false): CheckSection {
  return {
    id, he, en, where, together,
    items: [
      { id: `${id}.play`, he: "שיחקתי סיבוב שלם עד הסוף", en: "I played a whole round to the end" },
      ...own.map(([h, e], i) => ({ id: `${id}.c${i + 1}`, he: h, en: e })),
      { id: `${id}.listen`, he: "הקשבתי למילים: כולן נקראו נכון", en: "I listened to the words: all were read right" },
      { id: `${id}.typo`, he: "חיפשתי שגיאות כתיב ותשובות לא נכונות", en: "I looked for spelling mistakes and wrong answers" },
      { id: `${id}.x`, he: "לחצתי ✕ באמצע וזה יצא מהמשחק", en: "I pressed ✕ in the middle and it left the game" },
      { id: `${id}.rate`, he: "שלחתי דירוג ב-🧪", en: "I sent a rating with 🧪" },
    ],
  };
}

const PLAY = { he: "משחקים ← כל המשחקים", en: "Games → All games" };
const WORDS = { he: "משחקים ← כל המשחקים", en: "Games → All games" };
const FORT = { he: "משחקים ← הדרך למבצר", en: "Games → The road to the fortress" };
const INV = { he: "לוחצים כאן על '▶ למשחק' (המשחק עוד לא מופיע בעמוד המשחקים)", en: "Press '▶ Open the game' here (the game is not on the games page yet)" };
const FIRST = { he: "משחקים ← אותיות וניקוד (רק כש-Gadit בעברית)", en: "Games → Letters and vowel signs (Hebrew screen only)" };
const SITE = { he: "בכל Gadit, לא רק במשחקים", en: "All over Gadit, not only in the games" };
const CATCH = { he: "משחקים ← 🧪 תופסים אותיות", en: "Play → 🧪 Letter Catch" };
const WORLDS = { he: "משחקים ← עולמות המילים", en: "Play → Word Worlds" };
const DUEL = { he: "משחקים ← שחקו עם מישהו", en: "Play → Play with someone" };

export const CHECKLIST: CheckSection[] = [
  {
    id: "start", he: "לפני שמתחילים", en: "Before you start", where: { he: "פעם אחת", en: "Once" },
    items: [
      { id: "start.me", he: "בראש המסך כתוב השם שלי", en: "My name is at the top of the screen" },
      { id: "start.fab", he: "אני רואה את עיגול ה-🧪 ואת ה-💰 בצד", en: "I can see the 🧪 circle and the 💰 on the side" },
      { id: "start.mic", he: "שלחתי הקלטת בדיקה ב-🧪, ואישרתי מיקרופון", en: "I sent a test voice note with 🧪 and allowed the microphone" },
      { id: "start.pay", he: "פתחתי את 💰 התשלום החודשי שלי", en: "I opened 💰 My monthly pay" },
      { id: "start.sound", he: "כיביתי והדלקתי צלילים בכפתור ♫", en: "I turned sounds off and on with the ♫ button" },
    ],
  },

  // ── New since the first list (Gadi 2026-12-01): everything built after
  // 2026-11-10, first in the list so the testers meet it first. ──
  {
    id: "play-page", he: "חדש! עמוד המשחקים", en: "New! The games page", where: { he: "משחקים", en: "Games" },
    items: [
      { id: "play-page.all", he: "כשנכנסתי, הכפתור 'כל המשחקים' היה מסומן וראיתי את כל המשחקים", en: "When I came in, 'All games' was picked and I saw every game" },
      { id: "play-page.goals", he: "לחצתי על כל מטרה (אותיות וניקוד, קריאה, אוצר מילים, כתיב, לימוד שפות) וכל אחת הראתה מסלול ממוספר", en: "I tapped each goal (letters, reading, vocabulary, spelling, learning languages) and each one showed a numbered path" },
      { id: "play-page.covers", he: "לכל כרטיס משחק יש תמונה ברורה, וברור לי מהתמונה מה המשחק", en: "Every game card has a clear picture, and the picture tells me what the game is" },
      { id: "play-page.desc", he: "קראתי את ההסבר בכל כרטיס: הוא לא נחתך באמצע והוא נכון", en: "I read the line on every card: it is not cut off and it is true" },
      { id: "play-page.topic", he: "ב'מאיפה' בחרתי 'מילים לפי נושא', בחרתי מקצוע ונושא, והמשחק שיחק על המילים של הנושא", en: "Under 'From where' I picked 'Words by topic', chose a subject and a topic, and the game played on that topic's words" },
      { id: "play-page.mine", he: "חזרתי ל'אוצר המילים שלי' והמשחקים חזרו למילים שלי", en: "I went back to 'My vocabulary' and the games used my own words again" },
      { id: "play-page.lang", he: "החלפתי את שפת המילים, והמשחק באמת שיחק בשפה שבחרתי", en: "I changed the word language and the game really played in the language I picked" },
      { id: "play-page.tick", he: "אחרי ששיחקתי משחק, הופיע עליו ✓ ירוק", en: "After I played a game, a green ✓ showed on its card" },
      { id: "play-page.idea", he: "מצאתי את 'המציאו משחק' ושלחתי רעיון אמיתי למשחק", en: "I found 'Invent a game' and sent a real game idea" },
    ],
  },
  {
    id: "fort-run", he: "חדש! הדרך למבצר: הריצה", en: "New! The road to the fortress: The run", where: FORT,
    items: [
      { id: "fort-run.start", he: "במסך הפתיחה ברור לי מה עושים, ולחצתי 'רצים'", en: "On the opening screen I knew what to do, and I pressed 'Run'" },
      { id: "fort-run.move", he: "זזתי ימינה ושמאלה וקפצתי (בטלפון מחליקים, במחשב עם העכבר), והדמות הקשיבה לי", en: "I moved left and right and jumped (swipe on a phone, the mouse on a computer), and the runner obeyed" },
      { id: "fort-run.sparks", he: "אספתי ניצוצות והמספר שלהם עלה", en: "I collected sparks and their number went up" },
      { id: "fort-run.block", he: "נתקעתי במכשול בכוונה: זה הוגן ולא מעצבן", en: "I hit a block on purpose: it is fair and not annoying" },
      { id: "fort-run.look", he: "המבצר, המפלצת והדרך נראים חדים ויפים, כמו משחק אמיתי", en: "The fortress, the monster and the road look sharp and good, like a real game" },
      { id: "fort-run.smooth", he: "הריצה חלקה, בלי קפיצות ובלי להיתקע", en: "The run is smooth, with no jumps and no freezing" },
      { id: "fort-run.x", he: "לחצתי × למעלה באמצע הריצה וחזרתי למשחקים", en: "I pressed × at the top in the middle of the run and went back to the games" },
      { id: "fort-run.rate", he: "שלחתי דירוג ב-🧪", en: "I sent a rating with 🧪" },
    ],
  },
  {
    id: "fort-open", he: "חדש! הדרך למבצר: השאלות והמבצר", en: "New! The road to the fortress: The questions and the fortress", where: FORT,
    items: [
      { id: "fort-open.kinds", he: "קיבלתי כמה סוגי שאלות (מה הפירוש, איזו מילה מתאימה, יוצאת דופן, משפט הגיוני) וכולן ברורות", en: "I got several kinds of question (definition, which word fits, odd one out, does the sentence make sense) and all were clear" },
      { id: "fort-open.right", he: "עניתי נכון: המילה שוחררה", en: "I answered right: the word was set free" },
      { id: "fort-open.wrong", he: "טעיתי בכוונה: כתוב שהמפלצת עוד מחזיקה את המילה ושהיא תחכה לי מחר", en: "I got one wrong on purpose: it says the monster still keeps the word and it waits for me tomorrow" },
      { id: "fort-open.answers", he: "בכל שאלה רק תשובה אחת נכונה, והמילים לא חתוכות", en: "Each question has only one right answer, and no word is cut off" },
      { id: "fort-open.opened", he: "במסך 'המבצר נפתח' ברור לי מה ללחוץ כדי להמשיך", en: "On 'The fortress is open' I knew what to press to go on" },
      { id: "fort-open.next", he: "לחצתי 'למבצר הבא' והמשחק המשיך מיד, בלי לחזור למפה", en: "I pressed 'To the next fortress' and the game went straight on, without going back to the map" },
      { id: "fort-open.road", he: "בחרתי דרך (יער, מדבר או קרח) והריצה הבאה נראתה כמו הדרך שבחרתי", en: "I picked a road (forest, desert or ice) and the next run looked like the road I picked" },
      { id: "fort-open.done", he: "כשנגמרו המילים של היום, לחצתי 'המשך במבצר עם מילים לפי נושא', בחרתי נושא, והמבצר המשיך", en: "When today's words ran out, I pressed 'Go on with a fortress of words by topic', picked a topic, and the fortress went on" },
      { id: "fort-open.pick", he: "הרשימות של המקצוע והנושא נשארות בתוך המסך ולא יוצאות ממנו", en: "The subject and topic lists stay inside the screen and do not stick out" },
      { id: "fort-open.x", he: "בכל מסך של המבצר יש × או כפתור חזרה, ואף פעם לא נתקעתי", en: "Every fortress screen has an × or a way back, and I never got stuck" },
    ],
  },
  {
    id: "fort-cards", he: "חדש! הדרך למבצר: הקלפים שלי, החנות והמפה", en: "New! The road to the fortress: My cards, the shop and the map", where: { he: "משחקים ← הדרך למבצר ← הקלפים שלי", en: "Games → The road to the fortress → My cards" },
    items: [
      { id: "fort-cards.cards", he: "ב'הקלפים שלי' ראיתי את המילים שלי ואת הכוכבים של כל מילה", en: "In 'My cards' I saw my words and the stars of each word" },
      { id: "fort-cards.star", he: "אחרי תשובה נכונה המילה קיבלה כוכב", en: "After a right answer the word got a star" },
      { id: "fort-cards.q", he: "פתחתי שאלה מהקלפים וסגרתי אותה ב-×", en: "I opened a question from the cards and closed it with ×" },
      { id: "fort-cards.wordies", he: "מספר ה-Wordies ליד התמונה שלי למעלה שווה למספר בחנות", en: "The number of Wordies beside my picture at the top is the same as in the shop" },
      { id: "fort-cards.earn", he: "אחרי ששחררתי מילים, ה-Wordies שלי עלו", en: "After I freed words, my Wordies went up" },
      { id: "fort-cards.try", he: "בחנות מדדתי מראה על הדמות לפני שקניתי", en: "In the shop I tried a look on the runner before buying" },
      { id: "fort-cards.buy", he: "קניתי מראה, ה-Wordies ירדו בדיוק במחיר, והדמות רצה איתו", en: "I bought a look, my Wordies went down by exactly the price, and the runner wore it in the run" },
      { id: "fort-cards.map", he: "במפה רואים את המבצרים שפתחתי, ואפשר לחזור ממנה", en: "The map shows the fortresses I opened, and I can go back from it" },
      { id: "fort-cards.fit", he: "כל מסך נכנס כולו בלי לגלול, בטלפון וגם במחשב", en: "Every screen fits without scrolling, on a phone and on a computer" },
    ],
  },
  {
    id: "inv-words", he: "חדש! מילים פולשות: הדלת 'מילים'", en: "New! The Impostor Words: The 'Words' door", where: INV,
    items: [
      { id: "inv-words.play", he: "שיחקתי סיבוב שלם עד מסך התוצאה", en: "I played a whole round to the result screen" },
      { id: "inv-words.rule", he: "הבנתי לבד מה צריך לעשות, בלי שמישהו הסביר לי", en: "I understood what to do by myself, with nobody explaining" },
      { id: "inv-words.all", he: "תפסתי את כל ההגדרות של מילה אחת", en: "I caught every definition of one word" },
      { id: "inv-words.imp", he: "תפסתי פולש בכוונה: הוא התהפך וראיתי שהוא לא שייך למילה", en: "I caught an impostor on purpose: it flipped and I saw it does not belong to the word" },
      { id: "inv-words.pics", he: "התמונות ברורות, ואני מבין למה כל תמונה שייכת למילה", en: "The pictures are clear, and I can tell why each picture belongs to the word" },
      { id: "inv-words.wrong", he: "חיפשתי הגדרה שסומנה כפולש אבל היא כן נכונה (או להפך)", en: "I looked for a definition marked as an impostor that is really right (or the other way round)" },
      { id: "inv-words.pace", he: "הקצב מתאים לי: לא מהיר מדי ולא איטי מדי", en: "The pace fits me: not too fast and not too slow" },
      { id: "inv-words.wordies", he: "בסוף קיבלתי Wordies והם נוספו למספר שלי", en: "At the end I got Wordies and they were added to my number" },
      { id: "inv-words.x", he: "לחצתי ✕ באמצע וזה יצא מהמשחק", en: "I pressed ✕ in the middle and it left the game" },
      { id: "inv-words.rate", he: "שלחתי דירוג ב-🧪 ואמרתי מה יהפוך את המשחק ל-5 כוכבים", en: "I sent a rating with 🧪 and said what would make the game 5 stars" },
    ],
  },
  {
    id: "inv-niqqud", he: "חדש! מילים פולשות: הדלת 'ניקוד'", en: "New! The Impostor Words: The 'Vowel signs' door", where: INV,
    items: [
      { id: "inv-niqqud.play", he: "שיחקתי שלב שלם בתחנה הראשונה", en: "I played a whole stage at the first station" },
      { id: "inv-niqqud.hear", he: "שמעתי את הצליל ברור לפני שהאותיות ירדו", en: "I heard the sound clearly before the letters came down" },
      { id: "inv-niqqud.catch", he: "תפסתי רק את האותיות עם הניקוד הנכון", en: "I caught only the letters with the right vowel sign" },
      { id: "inv-niqqud.flip", he: "תפסתי אות לא נכונה בכוונה: היא התהפכה ושמעתי את שני הצלילים", en: "I caught a wrong letter on purpose: it flipped and I heard both sounds" },
      { id: "inv-niqqud.big", he: "סימני הניקוד גדולים וברורים גם בטלפון", en: "The vowel signs are big and clear on a phone too" },
      { id: "inv-niqqud.pass", he: "עברתי שלב, והשלב הבא נפתח", en: "I passed a stage and the next one opened" },
      { id: "inv-niqqud.words", he: "בשלב של מילים עם תמונה: התמונה מתאימה למילה והמילה מנוקדת נכון", en: "In the stage of words with a picture: the picture fits the word and the word has the right vowel signs" },
      { id: "inv-niqqud.back", he: "חזרתי לשלב שכבר עברתי ושיחקתי בו שוב", en: "I went back to a stage I had passed and played it again" },
      { id: "inv-niqqud.rate", he: "שלחתי דירוג ב-🧪", en: "I sent a rating with 🧪" },
    ],
  },

  // First readers (Hebrew screen only)
  game("letters", "חדש! האות והצליל", "New! The Letter and Its Sound", FIRST, [
    ["לחצתי 'מה זה?' וראיתי ארבעה כרטיסים: אות, צליל, ניקוד ותנועה", "I pressed 'What is it?' and saw four cards: letter, sound, vowel sign and vowel"],
    ["לכל אות יש מילה ותמונה שמתחילות באות הזאת", "Every letter has a word and a picture that begin with that letter"],
    ["לחצתי על כל דבר במסך והוא נשמע", "I tapped everything on the screen and it was read out"],
  ]),
  game("letterpairs", "חדש! זיכרון האותיות", "New! Letter memory", FIRST, [
    ["כל קלף אומר את שם האות כשהופכים אותו", "Every card says the letter's name when it flips"],
    ["הזוגות נכונים: דפוס עם כתב, רגילה עם סופית", "The pairs are right: print with script, regular with final"],
    ["אחרי שסיימתי, הרמה הבאה באה עם יותר קלפים", "After I finished, the next level came with more cards"],
    ["כל הקלפים נכנסים במסך של טלפון", "All the cards fit on a phone screen"],
  ]),
  game("vowels", "חדש! הצליל של הניקוד", "New! The Sound of the Vowel Signs", FIRST, [
    ["שמעתי הברה ובחרתי את האות עם הניקוד שמתאים", "I heard a syllable and picked the letter with the matching vowel sign"],
    ["כל הצלילים נשמעים ברור (אם אחד לא, אמרתי איזה ב-🧪)", "Every sound is clear (if one is not, I said which with 🧪)"],
    ["עברתי תנועה אחת והבאה נפתחה", "I finished one vowel and the next one opened"],
  ]),
  game("syllables", "חדש! קוראים בהברות", "New! Syllable Reader", FIRST, [
    ["לחצתי על כל הברה לפי הסדר והיא נשמעה", "I tapped each syllable in order and it was read out"],
    ["בניתי את המילה מההברות", "I built the word from its syllables"],
    ["החלוקה להברות נכונה בכל מילה", "The split into syllables is right in every word"],
    ["המשפט של המילה מופיע ונקרא בקול", "The word's sentence shows and is read aloud"],
  ]),
  game("wheel", "חדש! שבשבת האותיות", "New! The Letter Wheel", FIRST, [
    ["סובבתי את שני הגלגלים וקיבלתי אות וניקוד", "I spun both wheels and got a letter and a vowel sign"],
    ["אמרתי את ההברה בקול, והמשחק הבין אם אמרתי נכון", "I said the syllable out loud, and the game knew if I said it right"],
    ["אמרתי בכוונה הברה לא נכונה, והמשחק שם לב", "I said a wrong syllable on purpose, and the game noticed"],
    ["שיחקתי גם בלי מיקרופון", "I played without the microphone too"],
  ]),

  // Puzzles (Osher's idea)
  game("wordsearch", "חדש! תפזורות", "New! Word Searches", PLAY, [
    ["גררתי אצבע על מילה והיא סומנה", "I dragged a finger along a word and it was marked"],
    ["כל המילים ברשימה באמת מסתתרות בלוח", "Every word in the list really hides in the grid"],
    ["לחצתי 'רמז' והוא עזר לי למצוא מילה", "I pressed 'Hint' and it helped me find a word"],
    ["שיחקתי בעברית וגם באנגלית", "I played in Hebrew and in English"],
  ]),
  game("crossword", "חדש! תשבצים", "New! Crosswords", PLAY, [
    ["לחצתי על משבצת וראיתי את ההגדרה שלה", "I tapped a square and saw its clue"],
    ["ההגדרות והתמונות מתאימות למילים", "The clues and pictures fit the words"],
    ["המקלדת לא מסתירה את הלוח ואת ההגדרה", "The keyboard does not hide the grid or the clue"],
    ["הרמז נותן עזרה קטנה קודם, ורק אחר כך יותר", "The hint gives a little help first, and more only after that"],
    ["הרמה מתאימה לגיל שלי", "The level fits my age"],
  ]),
  game("arrowword", "חדש! תשחצים", "New! Arrowwords", PLAY, [
    ["החץ מראה לאיזה כיוון כותבים את המילה", "The arrow shows which way the word is written"],
    ["לחצתי על הגדרה קטנה וראיתי אותה גדולה", "I tapped a small clue and saw it big"],
    ["ההגדרות קצרות ומובנות", "The clues are short and easy to understand"],
  ]),

  // What was built from the testers' own notes (Gadi 2026-11-07): one
  // section per fixed game, so a tester can tick that the fix really works.
  {
    id: "fixed-catch", he: "חדש! תיקנו לפי מה שביקשתם: גחליליות", en: "New! Fixed from your notes: Fireflies", where: CATCH,
    items: [
      { id: "fixed-catch.pace", he: "בכרטיס המילה בחרתי 🐢 איטי, 🙂 רגיל ו-🚀 מהיר, והגחליליות באמת זזו לאט או מהר", en: "On the word card I picked 🐢 slow, 🙂 normal and 🚀 fast, and the fireflies really moved slow or fast" },
      { id: "fixed-catch.decoys", he: "ב-🙂 רגיל וב-🚀 מהיר באו קודם אותיות לא נכונות, האות הנכונה לא הגיעה מיד", en: "On 🙂 normal and 🚀 fast, wrong letters came first, the right letter did not come straight away" },
      { id: "fixed-catch.ring", he: "טעיתי פעמיים בכוונה: טבעת הבהבה סביב האות הנכונה והשאר החווירו", en: "I made two mistakes on purpose: a ring blinked around the right letter and the others went pale" },
      { id: "fixed-catch.ok", he: "הכול עובד כמו שביקשתי (אם לא, שלחתי הקלטה ב-🧪)", en: "It all works the way I asked (if not, I sent a voice note with 🧪)" },
    ],
  },
  {
    id: "fixed-duel", he: "חדש! תיקנו לפי מה שביקשתם: דו קרב", en: "New! Fixed from your notes: Duel", where: DUEL, together: true,
    items: [
      { id: "fixed-duel.short", he: "ההגדרות קצרות ומספיקים לקרוא אותן", en: "The definitions are short and I have time to read them" },
      { id: "fixed-duel.three", he: "יש 3 תשובות לבחירה ולא 4", en: "There are 3 answers to pick from, not 4" },
      { id: "fixed-duel.time", he: "לכל שאלה יש 20 שניות", en: "Each question has 20 seconds" },
      { id: "fixed-duel.ok", he: "הכול עובד כמו שביקשתי (אם לא, שלחתי הקלטה ב-🧪)", en: "It all works the way I asked (if not, I sent a voice note with 🧪)" },
    ],
  },

  // Letter Catch
  game("fireflies", "תופסים אותיות: גחליליות", "Letter Catch: Fireflies", CATCH, [
    ["האות הנכונה תמיד מופיעה בסוף", "The right letter always shows up in the end"],
    ["טעיתי בכוונה: הינשוף או הצפרדע אמרו איזו אות זאת", "I made a mistake on purpose: the owl or frog said which letter it was"],
    ["אחרי שתי טעויות טבעת הבהבה סביב האות הנכונה", "After two mistakes a ring blinked around the right letter"],
    ["אחרי 5 מילים הצנצנת התמלאה", "After 5 words the jar filled up"],
  ]),
  game("coaster-snow", "רכבת הרים: שלג", "Roller coaster: Snow", CATCH, [
    ["השלטים מופיעים משני צדי המסילה", "The signs come on both sides of the track"],
    ["אפשר לקרוא את האותיות בזמן", "I can read the letters in time"],
    ["שום דבר לא רועד ולא כואב בעיניים", "Nothing shakes or hurts my eyes"],
  ]),
  game("coaster-jungle", "רכבת הרים: ג'ונגל", "Roller coaster: Jungle", CATCH, [
    ["השלטים מופיעים משני צדי המסילה", "The signs come on both sides of the track"],
    ["הקוף אומר איזו אות זאת כשטועים", "The monkey says which letter it was when I'm wrong"],
    ["שום דבר לא רועד ולא כואב בעיניים", "Nothing shakes or hurts my eyes"],
  ]),
  game("coaster-space", "רכבת הרים: חלל", "Roller coaster: Space", CATCH, [
    ["השלטים מופיעים משני צדי המסילה", "The signs come on both sides of the track"],
    ["החייזר אומר איזו אות זאת כשטועים", "The alien says which letter it was when I'm wrong"],
    ["שום דבר לא רועד ולא כואב בעיניים", "Nothing shakes or hurts my eyes"],
  ]),
  game("fair-cans", "לונה פארק: פחיות", "Funfair: Cans", CATCH, [
    ["הכדור מגיע לפחית שלחצתי עליה", "The ball reaches the can I tapped"],
    ["הפחית הנכונה נופלת מהמדף", "The right can falls off the shelf"],
    ["המדפים זזים ואפשר לקרוא את האותיות", "The shelves move and I can read the letters"],
  ]),
  game("fair-balloons", "לונה פארק: בלונים", "Funfair: Balloons", CATCH, [
    ["הבועה מגיעה לבלון שלחצתי עליו", "The bubble reaches the balloon I tapped"],
    ["הבלון הנכון מתפוצץ לקונפטי", "The right balloon pops into confetti"],
    ["אפשר לפגוע גם בבלון שעולה גבוה", "I can hit a balloon even when it floats up high"],
  ]),
  game("fair-target", "לונה פארק: מטרה", "Funfair: Target", CATCH, [
    ["החץ נדבק לעיגול הנכון ומסתובב עם הגלגל", "The arrow sticks to the right circle and spins with the wheel"],
    ["אחרי פגיעה האותיות על הגלגל מתחלפות", "After a hit the letters on the wheel change"],
    ["הגלגל משנה כיוון ועדיין אפשר לקלוע", "The wheel changes direction and I can still hit"],
  ]),

  // Word Worlds
  {
    id: "worlds-map", he: "עולמות המילים: המפה", en: "Word Worlds: The map", where: WORLDS,
    items: [
      { id: "worlds-map.open", he: "המפה נפתחת ורואים את כל 7 העולמות", en: "The map opens and shows all 7 worlds" },
      { id: "worlds-map.lock", he: "עולם נעול כותב כמה מילים חסרות כדי לפתוח אותו", en: "A locked world says how many words are left to open it" },
      { id: "worlds-map.unlock", he: "אחרי 5 מילים נפתח העולם הבא", en: "After 5 words the next world opens" },
    ],
  },
  ...([
    ["jungle", "עולם הג'ונגל", "Jungle World"], ["space", "תחנת החלל", "Space Station"], ["castle", "טירת הקסמים", "Magic Castle"],
    ["ninja", "כפר הנינג'ות", "Ninja Village"], ["stadium", "האצטדיון", "Stadium"], ["forest", "היער הקסום", "Magic Forest"], ["city", "העיר בלילה", "City at Night"],
  ] as [string, string, string][]).map(([w, he, en]) => game(`world-${w}`, `עולמות המילים: ${he}`, `Word Worlds: ${en}`, WORLDS, [
    ["בכל דלת יש אות, ובחרתי את האות הבאה", "Every door has a letter and I picked the next letter"],
    ["דלת לא נכונה: יצאה דמות מצחיקה", "A wrong door: a funny character came out"],
    ["בשער אייתי את כל המילה", "At the gate I spelled the whole word"],
    ["המילה הופיעה בעולם שלי, ואפשר לגרור אותה", "The word showed up in my world and I can drag it"],
  ])),
  game("worlds-peek", "עולמות המילים: מסלול האותיות המציצות", "Word Worlds: Peeking letters trail", { he: "עולמות המילים ← כניסה לעולם ← 🧪 מסלול האותיות המציצות", en: "Word Worlds → enter a world → 🧪 Peeking letters trail" }, [
    ["האותיות מציצות מאחורי דברים ואפשר לתפוס אותן", "Letters peek out from behind things and I can catch them"],
    ["אחרי מילה שלמה המסלול ממשיך למילה הבאה", "After a whole word the trail goes on to the next word"],
    ["כפתור 🗺️ לוקח לעולם שלי", "The 🗺️ button takes me to my world"],
  ]),
  {
    id: "worlds-stars", he: "עולמות המילים: כוכבים וקישוטים", en: "Word Worlds: Stars and decorations", where: WORLDS,
    items: [
      { id: "worlds-stars.find", he: "מצאתי כוכבים שמתחבאים בדרך", en: "I found stars hiding along the way" },
      { id: "worlds-stars.buy", he: "קניתי קישוט בכוכבים, והוא הופיע בעולם", en: "I bought a decoration with stars and it showed up in my world" },
      { id: "worlds-stars.move", he: "הזזתי מילים וקישוטים, והם נשארו במקום", en: "I moved words and decorations and they stayed where I put them" },
    ],
  },
  {
    id: "worlds-friends", he: "עולמות המילים: חברים", en: "Word Worlds: Friends", where: WORLDS, together: true,
    items: [
      { id: "worlds-friends.add", he: "הוספנו אחד את השני כחברים עם קוד", en: "We added each other as friends with a code" },
      { id: "worlds-friends.visit", he: "ביקרתי בעולם של אחי", en: "I visited my brother's world" },
      { id: "worlds-friends.gift", he: "שלחתי מילה במתנה, והיא הגיעה", en: "I sent a word as a gift and it arrived" },
    ],
  },

  // Notebook games
  game("flashcards", "כרטיסי מילים", "Word cards", PLAY, [
    ["הכרטיס מתהפך ורואים את התשובה", "The card flips and shows the answer"],
    ["כפתורי 'ידעתי' ו'לא ידעתי' עובדים", "The 'I knew it' and 'I didn't know' buttons work"],
  ]),
  game("flashdefs", "כרטיסי הגדרות", "Definition cards", PLAY, [
    ["ההגדרה מתאימה למילה", "The definition fits the word"],
  ]),
  game("truefalse", "נכון או לא?", "True or false?", PLAY, [
    ["כשההסבר לא שייך, באמת 'לא נכון' היא התשובה", "When the definition doesn't belong, 'false' really is the answer"],
  ]),
  game("quiz", "חידון הגדרות", "Definition quiz", PLAY, [
    ["רק תשובה אחת נכונה בכל שאלה", "Only one answer is right in each question"],
    ["הדלקתי את השעון '60': השעון רץ והניקוד הופיע בסוף", "I turned on the '60' clock: the timer ran and the score showed at the end"],
  ]),
  game("fillblank", "השלמת משפט", "Fill the blank", PLAY, [
    ["המשפט נשמע הגיוני עם המילה הנכונה", "The sentence makes sense with the right word"],
  ]),
  game("context", "בלש ההקשר", "Context detective", PLAY, [
    ["הסיפור ברור ומבינים מה קרה", "The story is clear and I understand what happened"],
    ["ההגדרה הנכונה באמת מתאימה למשפט", "The right definition really fits the sentence"],
  ]),
  game("memory", "זיכרון", "Memory", PLAY, [
    ["כל זוג באמת מתאים אחד לשני", "Every pair really goes together"],
    ["כל הקלפים מתהפכים", "All the cards flip"],
    ["כל הקלפים נכנסים במסך של טלפון", "All the cards fit on a phone screen"],
  ]),
  game("anagram", "ערבול אותיות", "Letter scramble", PLAY, [
    ["מהאותיות אפשר לבנות רק את המילה הנכונה", "The letters make only the right word"],
  ]),

  // Word games
  game("twin", "מלכודת תאומים", "Twin trap", WORDS, [
    ["רק מילה אחת מתאימה למשפט", "Only one word fits the sentence"],
  ]),
  game("time", "מסע בזמן", "Time travel", WORDS, [
    ["ההגדרה הישנה נשמעת נכונה (אפשר לשאול את אבא)", "The old definition sounds right (you can ask Dad)"],
  ]),
  game("passport", "דרכון מילים", "Word passport", WORDS, [
    ["המדינה והדגל מתאימים למקור של המילה", "The country and flag fit where the word came from"],
  ]),
  game("friends", "חברים מזויפים", "False friends", WORDS, [
    ["ההסבר אומר בדיוק למה המילים שונות או דומות", "The explanation says exactly why the words differ or match"],
  ]),
  game("root", "ציד שורשים", "Root hunt", WORDS, [
    ["שלוש המילים באמת באות מאותו שורש", "The three words really come from the same root"],
  ]),
  game("shade", "סולם עוצמה", "Strength ladder", WORDS, [
    ["הסדר מהחלש לחזק נשמע הגיוני", "The order from weak to strong makes sense"],
  ]),
  game("build", "בנה מילה", "Build a word", WORDS, [
    ["החלקים בונים בדיוק את המילה", "The pieces build exactly the word"],
  ]),
  game("idiom", "מפענח ניבים", "Idiom decoder", WORDS, [
    ["הפירוש של הניב נכון", "The definition of the idiom is right"],
  ]),
  game("lens", "עדשת ההגדרות", "Definition lens", WORDS, [
    ["ההגדרה שנבחרה מתאימה למשפט", "The chosen definition fits the sentence"],
  ]),
  game("artist", "אמן אטימולוגיה", "Etymology artist", WORDS, [
    ["השורש העתיק באמת נתן את המילה", "The old root really gave this word"],
  ]),

  // Play with someone. Each section opens with the steps (Gadi 2026-12-01).
  {
    id: "duel-same", he: "דו קרב: שניכם על אותו מכשיר", en: "Duel: Both of you on one device", where: DUEL, together: true,
    how: {
      he: [
        "יושבים יחד מול מכשיר אחד",
        "נכנסים למשחקים ולוחצים על הכרטיס 'שחקו עם מישהו'",
        "לוחצים 'על אותו מכשיר'",
        "בוחרים על אילו מילים משחקים: 'המילים מהמחברת', 'מילים באנגלית' או אחד המשחקים",
        "בכל שאלה אחד עונה, ואז מעבירים את המכשיר לשני",
        "יש 8 שאלות. מי שעונה נכון ומהר יותר מקבל יותר נקודות",
      ],
      en: [
        "Sit together in front of one device",
        "Open Games and press the card 'Play with someone'",
        "Press 'On this device'",
        "Pick the words to play on: 'Words from the notebook', 'English words' or one of the games",
        "On every question one of you answers, then pass the device to the other",
        "There are 8 questions. Whoever answers right and faster gets more points",
      ],
    },
    items: [
      { id: "duel-same.play", he: "שיחקנו דו קרב שלם על מחשב אחד", en: "We played a whole duel on one device" },
      { id: "duel-same.turns", he: "התורות עברו נכון בינינו", en: "The turns passed between us the right way" },
      { id: "duel-same.win", he: "בסוף כתוב נכון מי ניצח", en: "At the end it says the right winner" },
      { id: "duel-same.again", he: "'עוד משחק' עובד", en: "'Play again' works" },
      { id: "duel-same.rate", he: "שלחתי דירוג ב-🧪", en: "I sent a rating with 🧪" },
    ],
  },
  {
    id: "duel-code", he: "דו קרב: כל אחד במכשיר שלו, עם קוד", en: "Duel: Each on his own device, with a code", where: DUEL, together: true,
    how: {
      he: [
        "כל אחד נכנס ל-Gadit במכשיר שלו, בפרופיל שלו",
        "הראשון: משחקים, 'שחקו עם מישהו', ואז 'להזמין למשחק'",
        "הראשון בוחר על אילו מילים משחקים, ומקבל קוד של 6 ספרות",
        "הראשון אומר לשני את הקוד בקול (אפשר גם לשלוח את הקישור)",
        "השני: משחקים, 'שחקו עם מישהו', ואז 'יש לי קוד'. מקליד את 6 הספרות ולוחץ 'הצטרפות'",
        "המשחק מתחיל לבד כששניכם בפנים. שניכם רואים את אותה שאלה באותו זמן",
        "בסוף אפשר ללחוץ 'עוד משחק'. המשחק החדש מתחיל רק אחרי שגם השני אישר",
      ],
      en: [
        "Each of you opens Gadit on his own device, in his own profile",
        "The first one: Games, 'Play with someone', then 'Invite someone'",
        "The first one picks the words to play on, and gets a 6-digit code",
        "The first one says the code out loud to the other (the link can be sent too)",
        "The second one: Games, 'Play with someone', then 'I have a code'. Type the 6 digits and press Join",
        "The game starts by itself once you are both in. You both see the same question at the same time",
        "At the end you can press 'Play again'. The new game starts only after the other one agrees too",
      ],
    },
    items: [
      { id: "duel-code.join", he: "אחד יצר קוד והשני הצטרף ממכשיר אחר", en: "One of us made a code and the other joined from another device" },
      { id: "duel-code.sync", he: "שנינו ראינו את אותן שאלות", en: "We both saw the same questions" },
      { id: "duel-code.win", he: "בסוף שנינו ראינו את אותה תוצאה", en: "At the end we both saw the same result" },
      { id: "duel-code.link", he: "ניסינו גם להצטרף דרך הקישור במקום להקליד קוד, וזה עבד", en: "We also tried joining through the link instead of typing the code, and it worked" },
      { id: "duel-code.bad", he: "הקלדתי בכוונה קוד לא נכון, וכתוב שלא נמצא משחק עם הקוד הזה", en: "I typed a wrong code on purpose, and it says no game was found with that code" },
      { id: "duel-code.again", he: "לחצנו 'עוד משחק', שנינו אישרנו, והתחיל משחק חדש", en: "We pressed 'Play again', both agreed, and a new game began" },
      { id: "duel-code.table", he: "בטבלת הניצחונות המספרים של שנינו נכונים", en: "In the wins table the numbers of both of us are right" },
      { id: "duel-code.rate", he: "שלחתי דירוג ב-🧪", en: "I sent a rating with 🧪" },
    ],
  },
  {
    id: "duel-game", he: "חדש! דו קרב בתוך כל משחק", en: "New! A duel inside every game", where: PLAY, together: true,
    how: {
      he: [
        "פותחים משחק מהרשימה למטה ומשחקים סיבוב אחד עד הסוף",
        "במסך הסיום לוחצים 'שחקו עם מישהו'",
        "בוחרים 'על אותו מכשיר' (מעבירים את המכשיר בכל שאלה) או 'להזמין למשחק' (קוד למכשיר של השני)",
        "הדו קרב משחק על השאלות של אותו משחק",
        "אפשר גם מהכיוון השני: 'שחקו עם מישהו', בוחרים איך משחקים, ואז בוחרים משחק מתחת ל'או אחד המשחקים'",
        "מסמנים כל משחק אחרי ששיחקתם בו דו קרב שלם",
      ],
      en: [
        "Open a game from the list below and play one round to the end",
        "On the end screen press 'Play with someone'",
        "Pick 'On this device' (pass the device on every question) or 'Invite someone' (a code for the other one's device)",
        "The duel plays on that game's own questions",
        "It also works the other way: 'Play with someone', pick how to play, then pick a game under 'Or one of the games'",
        "Tick each game after you played a whole duel in it",
      ],
    },
    items: [
      { id: "duel-game.btn", he: "בסוף כל משחק ברשימה יש כפתור 'שחקו עם מישהו'", en: "At the end of every game in the list there is a 'Play with someone' button" },
      { id: "duel-game.quiz", he: "דו קרב ב'חידון הגדרות'", en: "A duel in 'Definition quiz'" },
      { id: "duel-game.truefalse", he: "דו קרב ב'נכון או לא?'", en: "A duel in 'True or false?'" },
      { id: "duel-game.fillblank", he: "דו קרב ב'השלמת משפט'", en: "A duel in 'Fill the blank'" },
      { id: "duel-game.flashcards", he: "דו קרב ב'כרטיסי מילים'", en: "A duel in 'Word cards'" },
      { id: "duel-game.memory", he: "דו קרב ב'זיכרון'", en: "A duel in 'Memory'" },
      { id: "duel-game.anagram", he: "דו קרב ב'ערבול אותיות'", en: "A duel in 'Letter scramble'" },
      { id: "duel-game.twin", he: "דו קרב ב'מלכודת תאומים'", en: "A duel in 'Twin trap'" },
      { id: "duel-game.time", he: "דו קרב ב'מסע בזמן'", en: "A duel in 'Time travel'" },
      { id: "duel-game.passport", he: "דו קרב ב'דרכון מילים'", en: "A duel in 'Word passport'" },
      { id: "duel-game.friends", he: "דו קרב ב'חברים מזויפים'", en: "A duel in 'False friends'" },
      { id: "duel-game.root", he: "דו קרב ב'ציד שורשים'", en: "A duel in 'Root hunt'" },
      { id: "duel-game.shade", he: "דו קרב ב'סולם עוצמה'", en: "A duel in 'Strength ladder'" },
      { id: "duel-game.build", he: "דו קרב ב'בנה מילה'", en: "A duel in 'Build a word'" },
      { id: "duel-game.idiom", he: "דו קרב ב'מפענח ניבים'", en: "A duel in 'Idiom decoder'" },
      { id: "duel-game.lens", he: "דו קרב ב'עדשת ההגדרות'", en: "A duel in 'Definition lens'" },
      { id: "duel-game.artist", he: "דו קרב ב'אמן אטימולוגיה'", en: "A duel in 'Etymology artist'" },
      { id: "duel-game.fit", he: "בכל דו קרב השאלות היו של המשחק שבחרנו, עם תשובה נכונה אחת", en: "In every duel the questions belonged to the game we picked, with one right answer" },
      { id: "duel-game.rate", he: "שלחתי דירוג ב-🧪 ואמרתי באיזה משחק הדו קרב הכי כיף", en: "I sent a rating with 🧪 and said in which game the duel is the most fun" },
    ],
  },
  {
    id: "duel-online", he: "דו קרב: מישהו שמחובר עכשיו, ורובוט המילים", en: "Duel: Someone online now, and Word Bot", where: DUEL,
    how: {
      he: [
        "את זה עושים לבד, לא אחד נגד השני: כאן היריב הוא תמיד מישהו ממשפחה אחרת",
        "'מישהו שמחובר עכשיו' מופיע רק כש-Gadit בעברית, ורק אחרי שאבא או אמא הדליקו את זה בהגדרות המשפחה",
        "לוחצים 'מישהו שמחובר עכשיו' ומחכים עד חצי דקה",
        "אם אף אחד לא מחובר, משחקים נגד משחק מוקלט של שחקן אחר או נגד רובוט המילים",
        "רואים רק כינוי ודמות מצוירת של היריב. אין שמות ואין צ'אט",
        "'נגד רובוט המילים' עובד תמיד, בלי לחכות",
      ],
      en: [
        "Do this one alone, not against each other: here the other player is always from another family",
        "'Someone online now' shows only when Gadit is in Hebrew, and only after Dad or Mom turned it on in the family settings",
        "Press 'Someone online now' and wait up to half a minute",
        "If nobody is online, you play against a recorded game of another player or against Word Bot",
        "You see only a nickname and a drawn figure of the other player. No names and no chat",
        "'Against Word Bot' always works, with no waiting",
      ],
    },
    items: [
      { id: "duel-online.find", he: "לחצתי 'מישהו שמחובר עכשיו' וקיבלתי יריב תוך חצי דקה", en: "I pressed 'Someone online now' and got an opponent within half a minute" },
      { id: "duel-online.play", he: "שיחקתי עד הסוף בלי שהמשחק נתקע", en: "I played to the end without it getting stuck" },
      { id: "duel-online.safe", he: "ראיתי רק כינוי ודמות של היריב, בלי שם אמיתי ובלי תמונה", en: "I saw only the opponent's nickname and figure, no real name and no photo" },
      { id: "duel-online.bot", he: "שיחקתי 'נגד רובוט המילים': הוא לפעמים טועה ואפשר לנצח אותו", en: "I played 'Against Word Bot': it is sometimes wrong and can be beaten" },
      { id: "duel-online.rate", he: "שלחתי דירוג ב-🧪", en: "I sent a rating with 🧪" },
    ],
  },

  // More practice
  game("spell", "הכתבה", "Spelling", { he: "שיעורי בית ← הכתבה", en: "Homework → Spelling" }, [
    ["הקריין אומר את המילה ואני מקליד אותה", "The speaker says the word and I type it"],
    ["כשטעיתי, ראיתי איפה הטעות", "When I was wrong I saw where the mistake was"],
  ]),
  game("say", "תגידו את זה", "Say it", { he: "תגידו את זה", en: "Say it" }, [
    ["אמרתי מילה במיקרופון וקיבלתי תשובה אם אמרתי נכון", "I said a word into the microphone and it told me if I said it right"],
  ]),
  {
    id: "rewards", he: "דרגות ותלבושות", en: "Ranks and skins", where: { he: "האזור האישי", en: "My area" },
    items: [
      { id: "rewards.rank", he: "אחרי תרגול, הנקודות והדרגה שלי עלו", en: "After practice my points and rank went up" },
      { id: "rewards.skin", he: "נפתחה לי תלבושת חדשה ואפשר לבחור אותה", en: "A new skin opened and I can pick it" },
    ],
  },

  // ── All over Gadit, not only the games (Gadi 2026-12-01) ──
  {
    id: "site-search", he: "כל Gadit: מחפשים מילה", en: "All of Gadit: Looking up a word", where: SITE,
    items: [
      { id: "site-search.he", he: "חיפשתי מילה בעברית וקיבלתי את כל ההגדרות שלה", en: "I looked up a Hebrew word and got all of its definitions" },
      { id: "site-search.en", he: "חיפשתי מילה באנגלית וקיבלתי את כל ההגדרות שלה", en: "I looked up an English word and got all of its definitions" },
      { id: "site-search.school", he: "חיפשתי 5 מילים משיעורי הבית שלי: כל ההסברים נכונים", en: "I looked up 5 words from my homework: every explanation is right" },
      { id: "site-search.hard", he: "חיפשתי מילה שלא הכרתי, והבנתי אותה מההסבר", en: "I looked up a word I did not know, and I understood it from the explanation" },
      { id: "site-search.typo", he: "כתבתי מילה עם שגיאה בכוונה, וברור לי מה קרה", en: "I typed a word with a mistake on purpose, and it was clear what happened" },
      { id: "site-search.fast", he: "המילה נפתחה מהר, לא חיכיתי הרבה", en: "The word opened fast, I did not wait long" },
    ],
  },
  {
    id: "site-word", he: "כל Gadit: עמוד המילה", en: "All of Gadit: The word page", where: SITE,
    items: [
      { id: "site-word.simple", he: "ההסברים קצרים ופשוטים, והמילה עצמה לא מופיעה בתוך ההסבר שלה", en: "The explanations are short and simple, and the word itself is not inside its own explanation" },
      { id: "site-word.more", he: "לחצתי 'עוד הגדרות' וראיתי עוד הגדרות", en: "I pressed 'More definitions' and saw more definitions" },
      { id: "site-word.examples", he: "קראתי את הדוגמאות: כל אחת מתאימה להגדרה שלה", en: "I read the examples: each one fits its definition" },
      { id: "site-word.pics", he: "לכל הגדרה יש תמונה משלה, והיא מתאימה", en: "Each definition has its own picture, and it fits" },
      { id: "site-word.origin", he: "קראתי מאיפה המילה באה, וזה מובן", en: "I read where the word comes from, and it makes sense" },
      { id: "site-word.listen", he: "לחצתי על הרמקול: המילה והדוגמאות נקראו נכון", en: "I pressed the speaker: the word and the examples were read right" },
      { id: "site-word.niqqud", he: "הדלקתי ניקוד, והמילים מנוקדות נכון", en: "I turned on vowel signs, and the words have the right signs" },
      { id: "site-word.ask", he: "לחצתי על שאלה מוכנה על המילה וקיבלתי תשובה נכונה", en: "I pressed a ready question about the word and got a right answer" },
      { id: "site-word.idioms", he: "ראיתי ביטויים עם המילה ולחצתי + כדי לקבל עוד", en: "I saw idioms with the word and pressed + to get more" },
      { id: "site-word.tap", he: "לחצתי על מילה בתוך ההסבר, קיבלתי את הפירוש שלה, וחזרתי", en: "I tapped a word inside the explanation, got its definition, and came back" },
    ],
  },
  {
    id: "site-notebook", he: "כל Gadit: המחברת", en: "All of Gadit: The notebook", where: SITE,
    items: [
      { id: "site-notebook.save", he: "שמרתי מילה, והיא הופיעה במחברת", en: "I saved a word and it showed up in the notebook" },
      { id: "site-notebook.open", he: "לחצתי על מילה במחברת והיא נפתחה", en: "I tapped a word in the notebook and it opened" },
      { id: "site-notebook.play", he: "התחלתי משחק מתוך המחברת, והוא שיחק על המילים שלי", en: "I started a game from the notebook, and it played on my words" },
      { id: "site-notebook.del", he: "מחקתי מילה אחת, והיא נעלמה", en: "I deleted one word and it was gone" },
      { id: "site-notebook.board", he: "ראיתי את טבלת המשפחה: מי אסף כמה מילים, והמספר שלי נכון", en: "I saw the family table: who collected how many words, and my number is right" },
    ],
  },
  {
    id: "site-read", he: "כל Gadit: קריאה", en: "All of Gadit: Reading", where: { he: "קריאה", en: "Reading" },
    items: [
      { id: "site-read.text", he: "הכנסתי טקסט קצר משיעורי הבית שלי", en: "I put in a short text from my homework" },
      { id: "site-read.listen", he: "הקשבתי לטקסט: הוא נקרא נכון ובקצב נוח", en: "I listened to the text: it was read right and at a good pace" },
      { id: "site-read.word", he: "לחצתי על מילה בטקסט וקיבלתי את הפירוש שמתאים למשפט", en: "I tapped a word in the text and got the definition that fits the sentence" },
      { id: "site-read.check", he: "עניתי על שאלות ההבנה: השאלות ברורות והתשובות נכונות", en: "I answered the reading questions: the questions are clear and the answers are right" },
    ],
  },
  {
    id: "site-screens", he: "כל Gadit: טלפון, טאבלט ומחשב", en: "All of Gadit: Phone, tablet and computer", where: SITE,
    items: [
      { id: "site-screens.phone", he: "עברתי על Gadit בטלפון: שום דבר לא יוצא מהמסך ולא צריך לגלול לצדדים", en: "I went over Gadit on a phone: nothing sticks out and I never scroll sideways" },
      { id: "site-screens.pc", he: "עברתי על Gadit במחשב: הכול מסודר ולא מתוח", en: "I went over Gadit on a computer: everything is tidy and not stretched" },
      { id: "site-screens.cover", he: "הלוגו, התמונה שלי והכפתורים הצפים לא מסתירים שום כפתור", en: "The logo, my picture and the floating buttons do not hide any button" },
      { id: "site-screens.turn", he: "סובבתי את הטלפון או הטאבלט באמצע משחק, והמשחק נשאר תקין", en: "I turned the phone or tablet in the middle of a game, and the game stayed fine" },
      { id: "site-screens.menu", he: "לחצתי על כל כפתור בתפריט, וכל אחד נפתח", en: "I pressed every button in the menu, and each one opened" },
      { id: "site-screens.back", he: "מכל מסך הצלחתי לחזור אחורה בלי כפתור 'חזרה' של הטלפון", en: "From every screen I could go back without the phone's own back button" },
    ],
  },
  {
    id: "site-lang", he: "כל Gadit: שפות", en: "All of Gadit: Languages", where: SITE,
    items: [
      { id: "site-lang.switch", he: "החלפתי את שפת Gadit לאנגלית וחזרה לעברית", en: "I switched Gadit to another language and back" },
      { id: "site-lang.all", he: "אחרי ההחלפה כל המסך בשפה החדשה, בלי מילים שנשארו בשפה הקודמת", en: "After the switch the whole screen is in the new language, with no words left in the old one" },
      { id: "site-lang.games", he: "פתחתי שלושה משחקים בשפה השנייה: גם ההוראות והכפתורים תורגמו", en: "I opened three games in the other language: the instructions and buttons were translated too" },
      { id: "site-lang.side", he: "בעברית הכול מיושר לימין, ובאנגלית לשמאל", en: "In Hebrew everything lines up to the right, and in English to the left" },
    ],
  },
  {
    id: "site-help", he: "כל Gadit: עזרה", en: "All of Gadit: Help", where: { he: "עזרה", en: "Help" },
    items: [
      { id: "site-help.find", he: "חיפשתי בעמוד העזרה איך עושים משהו, ומצאתי", en: "I looked in the help page for how to do something, and found it" },
      { id: "site-help.ask", he: "שאלתי את העוזר שאלה על Gadit וקיבלתי תשובה נכונה", en: "I asked the helper a question about Gadit and got a right answer" },
      { id: "site-help.odd", he: "שאלתי את העוזר שאלה שלא קשורה ל-Gadit, והוא ענה בנימוס", en: "I asked the helper something that is not about Gadit, and it answered politely" },
    ],
  },
  {
    id: "site-hunt", he: "כל Gadit: ציד באגים חופשי", en: "All of Gadit: Free bug hunt", where: SITE,
    items: [
      { id: "site-hunt.ten", he: "הסתובבתי 10 דקות ב-Gadit ולחצתי על דברים שעוד לא לחצתי עליהם", en: "I spent 10 minutes around Gadit pressing things I had not pressed before" },
      { id: "site-hunt.spell", he: "חיפשתי שגיאות כתיב בכפתורים ובכותרות", en: "I looked for spelling mistakes in buttons and headings" },
      { id: "site-hunt.fast", he: "לחצתי מהר הרבה פעמים על אותו כפתור, ושום דבר לא נשבר", en: "I pressed the same button many times fast, and nothing broke" },
      { id: "site-hunt.off", he: "סגרתי את Gadit באמצע משחק ופתחתי שוב: מה שהרווחתי נשמר", en: "I closed Gadit in the middle of a game and opened it again: what I earned was kept" },
      { id: "site-hunt.say", he: "על כל דבר מוזר שלחתי הקלטה ב-🧪: איפה הייתי, מה לחצתי ומה קרה", en: "For every odd thing I sent a voice note with 🧪: where I was, what I pressed and what happened" },
    ],
  },
];

/** Each section opens its game straight away (Gadi 2026-11-02); every game has its own link. */
const PLAY_IDS = new Set(["flashcards", "flashdefs", "truefalse", "quiz", "fillblank", "context", "memory", "anagram", "letters", "letterpairs", "vowels", "syllables", "wheel", "wordsearch", "crossword", "arrowword", "twin", "time", "passport", "friends", "root", "shade", "build", "idiom", "lens", "artist"]);
export function sectionLink(id: string): string {
  if (id === "start" || id === "play-page") return "/play";
  if (id === "fort-cards") return "/journey";
  if (id.startsWith("fort-")) return "/journey/run";
  if (id.startsWith("inv-")) return "/invaders";
  if (id === "site-notebook") return "/notebook";
  if (id === "site-read") return "/read";
  if (id === "site-help") return "/help";
  if (id === "fireflies") return "/catch?scene=fireflies";
  if (id === "fixed-catch") return "/catch?scene=fireflies";
  if (id === "fixed-duel") return "/play?game=duel";
  if (id.startsWith("coaster-")) return `/catch?scene=coaster&world=${id.slice(8)}`;
  if (id.startsWith("fair-")) return `/catch?scene=fair&stall=${id.slice(5)}`;
  if (id === "worlds-peek") return "/world/jungle?mode=peek";
  if (id === "worlds-stars") return "/world/jungle";
  if (id.startsWith("world-")) return `/world/${id.slice(6)}`;
  if (id.startsWith("worlds-")) return "/world";
  if (PLAY_IDS.has(id)) return `/play?game=${id}`;
  if (id.startsWith("duel-")) return "/play?game=duel";
  if (id === "spell") return "/homework";
  if (id === "say") return "/say";
  return "/";
}
for (const s of CHECKLIST) s.link = sectionLink(s.id);

/** Games that exist only on the Hebrew screen. A tester who works in English
 *  (Dean reads English only, Gadi 2026-12-01) does not get them in his list. */
// Syllables and the Words door play in every language since 2026-12-24/25 (waves A and stage 3).
const HE_ONLY = new Set(["letters", "letterpairs", "vowels", "wheel", "inv-niqqud"]);
for (const s of CHECKLIST) if (HE_ONLY.has(s.id)) s.heOnly = true;
/** The list one tester sees, by the language of his list. */
export const checklistFor = (l: "he" | "en"): CheckSection[] => (l === "he" ? CHECKLIST : CHECKLIST.filter((s) => !s.heOnly));

export const CHECK_IDS: string[] = CHECKLIST.flatMap((s) => s.items.map((i) => i.id));
export const CHECK_TOTAL = CHECK_IDS.length;
