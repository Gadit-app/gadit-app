/**
 * What's new in Gadit (Gadi 2026-12-15): "how do subscribers know? they won't
 * get an email about everything". One list of news, read in four quiet places:
 *   - a bell in the top bar with a dot while something is unseen
 *     (components/design/NewsBell.tsx), opening a short list;
 *   - one card on a child's home for the newest unseen item, closed with one
 *     tap (components/NewsCard.tsx);
 *   - a "חדש" tag on the card of a new game for 21 days (app/play);
 *   - a "new this week" part in the Sunday parent report (email-drip/weekly-report).
 * No pop-ups and no push for news. Personal items ("your idea became a game")
 * come from users/{uid}/notices through /api/notices and sit in the same list.
 *
 * An item shows only in a language it has text for (the platform language
 * rule): most new games are Hebrew, so they have he only.
 */

export type NewsWho = "all" | "kids" | "parents";
export type NewsText = { title: string; body: string };
export type NewsItem = {
  id: string;
  /** The day it opened, YYYY-MM-DD (Israel). */
  date: string;
  who: NewsWho;
  href: string;
  image?: string;
  /** Game ids that carry the "new" tag on their cards. */
  games?: string[];
  text: Partial<Record<string, NewsText>>;
};

/** Testers only until Gadi approves the wording of the items and the bell. */
export const NEWS_OPEN = true; // Gadi approved the wording 2026-12-15 ("מאשר לך את הכל")

/** Newest first. */
export const NEWS: NewsItem[] = [
  {
    id: "2026-12-15-jump",
    date: "2026-12-15",
    who: "all",
    href: "/play?game=jump",
    image: "/play/jump.webp?v=3",
    games: ["jump"],
    text: {
      he: { title: "משחק חדש: קופצים למילה", body: "רצים, קופצים ופוגעים בקובייה עם המילה הנכונה. רעיון: הודיה." },
      en: { title: "New game: Word Jump", body: "Run, jump and hit the block with the right word. An idea by Hodaya." },
    },
  },
  {
    id: "2026-12-15-antonyms-synonyms",
    date: "2026-12-15",
    who: "all",
    href: "/play?game=antonyms",
    image: "/play/antonyms.webp?v=3",
    games: ["antonyms", "synonyms"],
    text: {
      he: { title: "שני משחקים חדשים: מילים מנוגדות ומילים נרדפות", body: "משחק אחד רק להפכים, ומשחק אחד רק למילים שאומרות כמעט אותו דבר." },
    },
  },
  {
    id: "2026-12-15-light-skins",
    date: "2026-12-15",
    who: "kids",
    href: "/",
    image: "/skins/clouds.webp",
    text: {
      he: { title: "שלושה רקעים בהירים חדשים", body: "עננים, גינה ועפרונות. בוחרים אותם בכפתור הרקע שבראש המסך." },
      en: { title: "Three new light backgrounds", body: "Clouds, Garden and Crayons. Pick one with the background button at the top of the screen." },
    },
  },
  {
    id: "2026-12-15-hidden-saying",
    date: "2026-12-15",
    who: "all",
    href: "/play?game=arrowword",
    image: "/play/arrowword.webp?v=3",
    text: {
      he: { title: "חדש בתשחצים: הפתגם הנסתר", body: "בתשחץ הבינוני והקשה מסתתר פתגם. פותרים ומגלים אותו." },
    },
  },
  {
    id: "2026-12-14-five-games",
    date: "2026-12-14",
    who: "all",
    href: "/play",
    image: "/play/storyorder.webp?v=3",
    games: ["fullspell", "storyorder", "groups", "chain", "transsearch"],
    text: {
      he: { title: "חמישה משחקים חדשים", body: "מניקוד לכתיב מלא, סיפור ברצף, מיון לקבוצות, שרשרת מילים ותפזורת תרגום." },
    },
  },
  {
    id: "2026-12-13-echo",
    date: "2026-12-13",
    who: "all",
    href: "/play?game=echo",
    image: "/play/echo.webp?v=3",
    games: ["echo"],
    text: {
      he: { title: "זוכרים את הרצף", body: "צלילים ואורות נדלקים אחד אחרי השני, וחוזרים על הרצף. כל פעם הוא מתארך." },
    },
  },
  {
    id: "2026-12-13-abc-guide-dagesh",
    date: "2026-12-13",
    who: "all",
    href: "/play?game=abc",
    image: "/play/abc.webp?v=3",
    games: ["abc", "guide", "dagesh"],
    text: {
      he: { title: "שלושה משחקים לאותיות ולמילון", body: "סדר האלף-בית, מילים מנחות, ודגושה או רפויה?" },
    },
  },
];

/** How long a game card says "new". */
export const NEW_GAME_DAYS = 21;
/** How far back the list goes. */
export const NEWS_LIST_DAYS = 45;

const dayMs = (d: string) => Date.parse(`${d}T06:00:00Z`);

/** The items for this interface language and this reader, newest first. */
export function newsFor(lang: string, kid: boolean, now = Date.now()): Array<NewsItem & { t: NewsText }> {
  return NEWS.filter((n) => n.text[lang] && (kid ? n.who !== "parents" : n.who !== "kids") && now - dayMs(n.date) < NEWS_LIST_DAYS * 86_400_000 && dayMs(n.date) <= now)
    .map((n) => ({ ...n, t: n.text[lang]! }));
}

/** Does a game's card carry the "new" tag today? */
export function isNewGame(id: string, now = Date.now()): boolean {
  return NEWS.some((n) => n.games?.includes(id) && now - dayMs(n.date) < NEW_GAME_DAYS * 86_400_000 && dayMs(n.date) <= now);
}

/** Items of the last `days` days in a language, for the parent report. */
export function newsSince(lang: string, days: number, now = Date.now()): Array<NewsItem & { t: NewsText }> {
  return NEWS.filter((n) => n.text[lang] && now - dayMs(n.date) < days * 86_400_000 && dayMs(n.date) <= now).map((n) => ({ ...n, t: n.text[lang]! }));
}
