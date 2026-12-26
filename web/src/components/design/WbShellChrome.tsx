"use client";

/**
 * WbShellNav + WbShellBurger — THE canonical topbar navigation.
 *
 * Before 2026-07-08 every shell page carried its own inline copy of
 * the nav, each with a different subset of links: Schools existed only
 * on the homepage, Play's nav lacked Schools, and five pages (word,
 * notebook, play, account, contact) had no mobile burger at all — on
 * a phone those pages showed no navigation whatsoever. Gadi: "דברים
 * לא צריכים להיעלם מהתפריט" (links must not vanish when moving
 * between pages).
 *
 * One component pair, one link list, one gating policy:
 *   - Search icon → home        (hidden on the homepage itself — the
 *                                 big search box IS the homepage)
 *   - Features                   always
 *   - Notebook                   signed-in Clear/Deep
 *   - Play                       signed-in Deep
 *   - Schools                    always
 *   - Pricing                    always
 *   - Affiliates                 signed-in Clear/Deep
 *
 * Plan gating is identical on every page, so the set the user sees is
 * stable across the whole app (it only changes when they sign in or
 * upgrade, which is expected).
 *
 * The kid classroom topbar (/c/CODE) intentionally does NOT use this —
 * its two links (Class Notebook / Word Games) are a separate, minimal
 * surface for shared classroom devices.
 */

import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { TesterButton } from "@/components/TesterButton";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { CLASSROOM_HUB_PATH } from "@/lib/classroom-account";
import { classroomCopy } from "@/lib/classroom-i18n";
import { useKidsMode } from "@/lib/use-kids-mode";
import { resolvePartnerArea } from "@/lib/partner-nav";
import { useLang } from "@/lib/lang-context";
import { LANGUAGES, langNameIn, type Lang } from "@/lib/i18n";
import { toggleLangGroup } from "@/lib/lang-groups";
import { LangSearchList } from "@/components/LangSearch";
import { v2 } from "@/lib/i18n-v2";
import { useHref } from "@/lib/href";
import { isPwaInstalledOrDone } from "@/components/InstallPwaPrompt";
import { requestInstallOpen } from "@/lib/install-bus";
import { isInAppBrowser } from "@/lib/in-app-browser";
import { isIosApp } from "@/lib/native-app";
import { canBuyInApp } from "@/lib/native-iap";
import { subscribeCopy } from "@/lib/subscribe-copy";
import { track } from "@/lib/track";
import { practiceNav } from "@/lib/practice-i18n";
import { subjectsLangFor, SUBJECTS_NAV } from "@/lib/subjects-langs";

// Nav keys that lead to a purchase surface — tagged .gd-buy so they are
// hidden inside the Google Play consumption-only TWA (html[data-play="1"]).
const BUY_NAV_KEYS = new Set(["pricing", "families", "individuals", "schools", "features"]);
import { useTheme } from "@/lib/appearance";
import { DARK_LABEL } from "@/components/design/WbUserMenu";

// "Say it" is a page in the shared tool frame since 2026-10-11 (it was a
// popup so a kid kept their skin and a way back; the frame does both).

// "Install the app" burger entry — permanent, discoverable install
// path. Users kept asking Gadi "how do I download it?" because the
// bottom banner is the ONLY install surface and one dismissal hid it
// for days (2026-07-09). Label per language, local to the chrome.
const INSTALL_LABELS: Record<string, string> = {
  he: "התקינו את האפליקציה",
  en: "Install the app",
  ar: "ثبّت التطبيق",
  ru: "Установить приложение",
  es: "Instalar la app",
  pt: "Instalar o app",
  fr: "Installer l'app",
  de: "App installieren",
  cs: "Nainstalovat aplikaci",
  sk: "Nainštalovať aplikáciu",
  it: "Installa l'app",
  ja: "アプリをインストール",
  hi: "ऐप इंस्टॉल करें",
  am: "መተግበሪያውን ይጫኑ",
  uk: "Встановити застосунок",
  tr: "Uygulamayı yükle",
  pl: "Zainstaluj aplikację",
  fa: "نصب برنامه",
  id: "Pasang aplikasi",
  nl: "Installeer de app",
  el: "Εγκατάσταση εφαρμογής",
  zu: "Faka uhlelo lokusebenza",
  xh: "Faka iapp",
  nso: "Tsenya tirišo",
  tn: "Tsenya tiriso",
  st: "Kenya app",
  ts: "Nghenisa app",
  ss: "Faka i-app",
  ve: "Dzhenisani apuḽikhesheni",
  nr: "Faka i-app",
  vi: "Cài đặt ứng dụng",
  fil: "I-install ang app",
  af: "Installeer die toep",
  sw: "Sakinisha programu",
  "zh-CN": "安装应用",
  "zh-TW": "安裝應用程式",
  ko: "앱 설치하기",
  th: "ติดตั้งแอป",
  bn: "অ্যাপ ইনস্টল করুন",
  da: "Installer appen",
  hu: "Alkalmazás telepítése",
};

export type NavKey =
  | "home"
  | "features"
  | "notebook"
  | "play"
  | "journey"
  | "say"
  | "read"
  | "spell"
  | "practice"
  | "subjects"
  | "individuals"
  | "schools"
  | "families"
  | "pricing"
  | "plans"
  | "class"
  | "affiliates";

type NavLink = { key: NavKey; href: string; label: string };

// "Families" nav label. Kept local rather than in i18n-v2 so we don't have
// to touch all 30+ language blocks for one word (Gadi 2026-07-29: make the
// three products — individuals, Families, Schools — visible in the top nav).
const FAMILIES_LABEL: Record<string, string> = {
  he: "משפחות", en: "Families", ar: "العائلات", ru: "Семьи", es: "Familias",
  pt: "Famílias", fr: "Familles", de: "Familien", cs: "Rodiny", sk: "Rodiny",
  it: "Famiglie", ja: "ファミリー", hi: "परिवार", am: "ቤተሰቦች",
  uk: "Родини",
  tr: "Aileler",
  pl: "Rodziny",
  fa: "خانواده‌ها",
  id: "Keluarga",
  nl: "Gezinnen",
  el: "Οικογένειες",
  zu: "Imindeni",
  xh: "Iintsapho",
  nso: "Malapa",
  tn: "Malapa",
  st: "Malapa",
  ts: "Mindyangu",
  ss: "Imindeni",
  ve: "Miṱa",
  nr: "Imindeni",
  vi: "Gia đình",
  fil: "Pamilya",
  af: "Gesinne",
  sw: "Familia",
  "zh-CN": "家庭",
  "zh-TW": "家庭",
  ko: "가족",
  th: "ครอบครัว",
  bn: "পরিবার",
  da: "Familier",
  hu: "Családok",
};

// "Individuals" nav label — the solo/single-user product area (Gadi 2026-08-15,
// multi-AI panel picked "Individuals / יחידים" to keep the three nav tabs
// parallel plural nouns: יחידים / משפחות / בתי ספר). Links to /pricing, which
// leads with the individual tiers. Same local-map pattern as FAMILIES_LABEL;
// en fallback for the other languages.
const INDIVIDUALS_LABEL: Record<string, string> = {
  he: "יחידים", en: "Individuals", ar: "الأفراد", ru: "Индивидуальный",
  es: "Individual", pt: "Individual", fr: "Particuliers", de: "Einzelpersonen",
  cs: "Jednotlivci", sk: "Jednotlivci", it: "Individuale", ja: "個人",
  hi: "व्यक्तिगत", am: "ግለሰቦች",
  uk: "Індивідуальний",
  tr: "Bireysel",
  pl: "Indywidualnie",
  fa: "فردی",
  id: "Individu",
  nl: "Particulieren",
  el: "Ιδιώτες",
  zu: "Abantu ngabanye",
  xh: "Abantu ngabanye",
  nso: "Motho ka noši",
  tn: "Batho ka bonosi",
  st: "Batho ka bomong",
  ts: "Munhu hi yexe",
  ss: "Bantfu ngamunye",
  ve: "Vhathu nga vhoṱhe",
  nr: "Abantu ngamunye",
  vi: "Cá nhân",
  fil: "Indibidwal",
  af: "Individue",
  sw: "Mtu binafsi",
  "zh-CN": "个人",
  "zh-TW": "個人",
  ko: "개인",
  th: "บุคคล",
  bn: "ব্যক্তিগত",
  da: "Enkeltpersoner",
  hu: "Magánszemélyek",
};

// Kids see their notebook as "אוצר המילים שלי" (= vocabulary in Hebrew,
// playful to a child + mature to a teen; LLM council + Gadi 2026-08-12).
// Short nav form; en fallback for languages not listed.
// "Say it" nav label — the pronunciation-practice tool (/say). Local map
// like the others so a new tool doesn't force a full i18n sweep;
// en fallback for the rest. (Gadi 2026-08-18)
export const SAY_NAV: Record<string, string> = {
  en: "Say it", he: "תגיד את זה", ar: "قلها", ru: "Скажи это",
  es: "Dilo", pt: "Diga", fr: "Dis-le", de: "Sag es", cs: "Řekni to",
  sk: "Povedz to", it: "Dillo", nl: "Zeg het", uk: "Скажи це",
  tr: "Söyle", pl: "Powiedz to", fa: "بگو", id: "Ucapkan", el: "Πες το",
  hi: "कहो", ja: "言ってみて", am: "ተናገረው", zu: "Yisho",
  xh: "Yithethe",
  nso: "E bolele",
  tn: "E bue",
  st: "E bue",
  ts: "Swi vule",
  ss: "Kusho",
  ve: "Ḽi ambeni",
  nr: "Kutjho",
  vi: "Nói thử",
  fil: "Sabihin",
  af: "Sê dit",
  sw: "Sema",
  "zh-CN": "说一说",
  "zh-TW": "說一說",
  ko: "말해 보기",
  th: "ลองพูด",
  bn: "বলে দেখো",
  da: "Sig det",
  hu: "Mondd ki",
};

// "Every Word" nav label for the Reader (/read). Renamed from "Read a text" via
// the LLM naming council (Gadi 2026-08-27): it names the promise that no word is
// left un-understood, straight from the brand tagline, and avoids "read" reading
// as text-to-speech (which would clash with "Say it"). Shown to deep-tier users
// (Family + Deep) and Family kids. All 33 langs.
const READ_NAV: Record<string, string> = {
  en: "Every Word", he: "כל מילה", ar: "كل كلمة", ru: "Каждое слово",
  es: "Cada palabra", pt: "Cada palavra", fr: "Chaque mot", de: "Jedes Wort",
  cs: "Každé slovo", sk: "Každé slovo", it: "Ogni parola", nl: "Elk woord",
  uk: "Кожне слово", tr: "Her kelime", pl: "Każde słowo", fa: "هر واژه",
  id: "Setiap kata", el: "Κάθε λέξη", hi: "हर शब्द", ja: "すべての単語",
  am: "እያንዳንዱ ቃል", zu: "Wonke amagama", xh: "Lonke igama", nso: "Lentšu le Lengwe le le Lengwe", tn: "Lefoko Lengwe le Lengwe", st: "Lentswe ka Leng", ts: "Rito rin'wana na rin'wana", ss: "Onkhe Emagama", ve: "Ipfi ḽiṅwe na ḽiṅwe", nr: "Ilizwi Ngalinye", vi: "Mọi từ", fil: "Bawat salita",
  af: "Elke woord", sw: "Kila neno", "zh-CN": "每个词", "zh-TW": "每個詞",
  ko: "모든 단어", th: "ทุกคำ", bn: "প্রতিটি শব্দ", da: "Hvert ord", hu: "Minden szó",
};

// "Spelling practice" nav label for the dictation trainer (/spell). Local map,
// en fallback (Gadi 2026-09-19, from Ziv's daughter's school dictations).
// "Homework" (Gadi 2026-10-11): dictation, workbook lessons and lessons by
// topic, everything school sent home. Replaced "Dictation".
const SPELL_NAV: Record<string, string> = {
  en: "Homework", he: "שיעורי בית", ar: "الواجبات", ru: "Домашка", es: "Deberes",
  pt: "Tarefas", fr: "Devoirs", de: "Hausaufgaben", it: "Compiti", nl: "Huiswerk",
  cs: "Úkoly", sk: "Úlohy", ja: "宿題", hi: "होमवर्क", am: "የቤት ሥራ", uk: "Домашка",
  tr: "Ödevler", pl: "Prace domowe", fa: "تکالیف", id: "PR", el: "Εργασίες",
  zu: "Umsebenzi wasekhaya", xh: "Umsebenzi wasekhaya", nso: "Mošomo wa gae", tn: "Tiro ya gae", st: "Mosebetsi wa hae", ts: "Ntirho wa le kaya", ss: "Umsebenti wasekhaya", ve: "Mushumo wa hayani", nr: "Umsebenzi wekhaya", vi: "Bài tập", fil: "Takdang-aralin", af: "Huiswerk",
  sw: "Kazi ya nyumbani", "zh-CN": "作业", "zh-TW": "作業", ko: "숙제", th: "การบ้าน",
  bn: "বাড়ির কাজ", da: "Lektier", hu: "Házi feladat",
};

const TREASURE_NAV: Record<string, string> = {
  en: "My words", he: "אוצר המילים", ar: "كلماتي", ru: "Мои слова",
  es: "Mis palabras", pt: "Minhas palavras", fr: "Mes mots", de: "Meine Wörter",
  cs: "Moje slova", sk: "Moje slová", it: "Le mie parole", ja: "わたしのことば",
  hi: "मेरे शब्द", am: "የእኔ ቃላት", uk: "Мої слова", tr: "Kelimelerim",
  pl: "Moje słowa", fa: "کلمات من", id: "Kata-kataku", nl: "Mijn woorden",
  el: "Οι λέξεις μου", zu: "Amagama ami",
  xh: "Amagama am",
  nso: "Mantšu a ka",
  tn: "Mafoko a me",
  st: "Mantswe a ka",
  ts: "Marito ya mina",
  ss: "Emagama ami",
  ve: "Maipfi anga",
  nr: "Amezwi wami",
  vi: "Từ của em",
  fil: "Aking mga salita",
  af: "My woorde",
  sw: "Maneno yangu",
  "zh-CN": "我的词汇",
  "zh-TW": "我的詞彙",
  ko: "내 단어",
  th: "คำของฉัน",
  bn: "আমার শব্দ",
  da: "Mine ord",
  hu: "Szavaim",
};

/** The anonymous (marketing) nav. */
function anonymousLinks(lang: Lang, href: (p: string) => string): NavLink[] {
  return [
    { key: "features", href: href("/features"), label: v2(lang, "navFeatures") },
    { key: "individuals", href: href("/individuals"), label: INDIVIDUALS_LABEL[lang] ?? INDIVIDUALS_LABEL.en },
    { key: "families", href: href("/families"), label: FAMILIES_LABEL[lang] ?? FAMILIES_LABEL.en },
    { key: "schools", href: href("/schools"), label: v2(lang, "navSchools") },
    { key: "pricing", href: href("/pricing"), label: v2(lang, "navPricing") },
  ];
}

// "More": the last item of the children's bottom bar (Gadi 2026-12-06). Local map, en fallback.
const MORE_NAV: Record<string, string> = {
  en: "More", he: "עוד", ar: "المزيد", ru: "Ещё", es: "Más", pt: "Mais", fr: "Plus", de: "Mehr",
  cs: "Více", sk: "Viac", it: "Altro", nl: "Meer", uk: "Ще", tr: "Daha", pl: "Więcej", fa: "بیشتر",
  id: "Lainnya", el: "Άλλα", hi: "और", ja: "その他", am: "ተጨማሪ", zu: "Okuningi", xh: "Okungakumbi",
  nso: "Tše dingwe", tn: "Tse dingwe", st: "Tse ding", ts: "Swin'wana", ss: "Lokunye", ve: "Zwiṅwe",
  nr: "Okunengi", vi: "Thêm", fil: "Iba pa", af: "Meer", sw: "Zaidi", "zh-CN": "更多", "zh-TW": "更多",
  ko: "더보기", th: "เพิ่มเติม", bn: "আরও", da: "Mere", hu: "Több",
};

/** A child at the screen: a child's own profile, or a Family account with Kids Mode on. Such a
 *  viewer gets the bottom bar on a phone or tablet (Gadi 2026-12-06: a young child does not
 *  always guess that the games are behind the three lines). Same test as the children's nav. */
export function useKidNav(): boolean {
  const { user, plan, familyRole, kidsAccess } = useAuth();
  const [kidsMode] = useKidsMode();
  return familyRole === "kid" || (!!user && plan === "deep" && kidsAccess && kidsMode);
}

/** Homework and Subjects are one item in the children's bottom bar ("the school things"), so
 *  each of the two pages shows these two tabs on a phone. Nothing in a language without the
 *  subjects catalog, and nothing for a grown-up. */
export function KidSchoolTabs({ active }: { active: "spell" | "subjects" }) {
  const kid = useKidNav();
  const { lang } = useLang();
  const href = useHref();
  const subjLang = subjectsLangFor(lang);
  if (!kid || !subjLang) return null;
  return (
    <div className="wb-kid-school-tabs">
      <Link href={href("/homework")} className={active === "spell" ? "is-active" : ""} onClick={(e) => backToStart(e, href("/homework"))}>
        {SPELL_NAV[lang] ?? SPELL_NAV.en}
      </Link>
      <Link href={href("/subjects")} className={active === "subjects" ? "is-active" : ""} onClick={(e) => backToStart(e, href("/subjects"))}>
        {SUBJECTS_NAV[subjLang]}
      </Link>
    </div>
  );
}

/** `placeholder`: while sign-in resolves, return the anonymous links instead
 *  of none, for the caller to render invisibly (Gadi 2026-11-18, SEO: the
 *  server HTML then holds the links to the landing pages, which search
 *  engines read before any script runs; nothing shows until it is known
 *  who is signed in, so no one sees the wrong nav). */
function useNavLinks(placeholder = false): NavLink[] {
  const { user, plan, planReady, loading, familyRole, kidsAccess, classroom } = useAuth();
  const [kidsMode] = useKidsMode();
  const { lang } = useLang();
  const href = useHref();
  // The iOS build that sells through the App Store (App Review 2.1(b),
  // 2026-11-25: the reviewer could not find the plans, which were reachable
  // only from a locked feature). Read once on the device after mount.
  const [inAppPlans, setInAppPlans] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the device
    setInAppPlans(canBuyInApp());
  }, []);

  // Until auth AND the plan are resolved, render no nav rather than the wrong
  // nav: otherwise a logged-in user briefly sees the anonymous marketing links
  // (or a paid user sees the basic upsell) before it flips to their tools.
  // (Gadi 2026-08-27: kill the topbar flashes.)
  if (loading || (user && !planReady)) return placeholder ? anonymousLinks(lang, href) : [];

  // Key words by subject (Gadi 2026-10-26): its own tab, only in the UI
  // languages that have the catalog (he, en, and de once its data exists).
  const subjLang = subjectsLangFor(lang);
  const subjects: NavLink[] = subjLang ? [{ key: "subjects", href: href("/subjects"), label: SUBJECTS_NAV[subjLang] }] : [];
  // The road to the fortress lives inside Games, not in this menu (Gadi and
  // the council, 2026-11-15: a link in two languages of forty reads as a bug).

  // A kid on a Family plan gets a stripped-down, commerce-free nav
  // (council 2026-08-04): only their own words + games. No Features,
  // Families, Schools, Pricing or Partners — a child can't buy, can't
  // recruit, can't switch schools, so those links are noise or a trap.
  // The parent/subscriber nav below is unchanged (Gadi's call).
  if (familyRole === "kid") {
    // A kid on a Family plan is "deep", so the Say-it pronunciation tool
    // works for them (it's the literal Zulu-learner use case). Surface it
    // in the stripped kid nav alongside their words + games. Still no
    // commercial links (KidRouteGuard backstops the address bar).
    return [
      // The nav council's order (Gadi 2026-10-11): your words, tonight's
      // homework, the tools for words you meet (reading, then speaking),
      // and the games last, as the reward.
      { key: "notebook", href: href("/notebook"), label: TREASURE_NAV[lang] ?? TREASURE_NAV.en },
      { key: "spell", href: href("/homework"), label: SPELL_NAV[lang] ?? SPELL_NAV.en },
      ...subjects,
      { key: "read", href: href("/read"), label: READ_NAV[lang] ?? READ_NAV.en },
      { key: "say", href: href("/say"), label: SAY_NAV[lang] ?? SAY_NAV.en },
      { key: "play", href: href("/play"), label: v2(lang, "navPlay") },
    ];
  }

  // The school's classroom account (2026-12-13): the class hub first, then
  // the tools a lesson uses. No notebook, homework or anything to buy.
  if (classroom) {
    return [
      { key: "class", href: href(CLASSROOM_HUB_PATH), label: classroomCopy(lang).menuHub },
      ...subjects,
      { key: "read", href: href("/read"), label: READ_NAV[lang] ?? READ_NAV.en },
      { key: "say", href: href("/say"), label: SAY_NAV[lang] ?? SAY_NAV.en },
      { key: "play", href: href("/play?present=1"), label: v2(lang, "navPlay") },
    ];
  }

  const paid = !!user && (plan === "clear" || plan === "deep");

  // Context-aware nav (Gadi 2026-08-20): a signed-in user sees only what's
  // relevant to THEIR use, not the marketing pages. This also fixes the nav
  // overflow in long-label languages (Russian/German) — the old 9-item
  // marketing+tools nav couldn't fit. Partners moved to the footer.
  if (user) {
    if (paid) {
      // Paying member — their tools only. No Features/Pricing/Individuals/
      // Schools (noise once subscribed).
      // Same order as the kid nav (Gadi 2026-10-11). Reader + games are
      // deep-tier tools (Family maps to deep); Homework is a Family tool.
      const deep = plan === "deep";
      const links: NavLink[] = [
        { key: "notebook", href: href("/notebook"), label: v2(lang, "navNotebook") },
        // Homework is for children only (Gadi 2026-10-12): a grown-up sees
        // it only while Kids Mode is on, i.e. a child is at the screen.
        // In its place a grown-up has Practice (Gadi 2026-10-22): reading
        // with a comprehension check, test prep, dictation, a language.
        ...(deep && kidsAccess && kidsMode
          ? [{ key: "spell" as const, href: href("/homework"), label: SPELL_NAV[lang] ?? SPELL_NAV.en }]
          : deep ? [{ key: "practice" as const, href: href("/exercises"), label: practiceNav(lang) }] : []),
        ...subjects,
        ...(deep ? [{ key: "read" as const, href: href("/read"), label: READ_NAV[lang] ?? READ_NAV.en }] : []),
        { key: "say", href: href("/say"), label: SAY_NAV[lang] ?? SAY_NAV.en },
        ...(deep ? [{ key: "play" as const, href: href("/play"), label: v2(lang, "navPlay") }] : []),
      ];
      return links;
    }
    // Basic (signed in, free): their free notebook (Gadi 2026-10-06) and a
    // single gentle upsell. Inside the iOS app the upsell is the App Store
    // plans screen (/subscribe), never /pricing, and never in Kids Mode.
    return [
      { key: "notebook", href: href("/notebook"), label: v2(lang, "navNotebook") },
      inAppPlans && !kidsMode
        ? { key: "plans", href: href("/subscribe"), label: subscribeCopy(lang).seePlans }
        : { key: "pricing", href: href("/pricing"), label: v2(lang, "navPricing") },
    ];
  }

  // Anonymous — the marketing nav.
  return anonymousLinks(lang, href);
}

/** Desktop centre nav. Drop-in replacement for the old inline
 *  <nav className="wb-shell-nav"> blocks. */
/** A top-menu item for the page you are already on still takes you to that
 *  page's start (Gadi 2026-10-17: "שיעורי בית" inside a dictation did
 *  nothing, because the URL was the same). Same path: load it fresh, so any
 *  inner step (a game, a set, a lesson) closes. */
function backToStart(e: ReactMouseEvent<HTMLAnchorElement>, url: string) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  try {
    const to = new URL(url, window.location.href);
    if (to.pathname === window.location.pathname) {
      e.preventDefault();
      window.location.assign(to.pathname + to.search);
    }
  } catch { /* let the link work normally */ }
}

export function WbShellNav({ active }: { active?: NavKey }) {
  const links = useNavLinks(true);
  const { lang } = useLang();
  const href = useHref();
  const { user, loading, planReady } = useAuth();
  // Not yet known who is signed in: the anonymous links are in the page but
  // invisible and out of the tab order (see useNavLinks).
  const pending = loading || (!!user && !planReady);
  const hide = pending ? ({ "aria-hidden": true, tabIndex: -1, style: { visibility: "hidden" } } as const) : {};
  const router = useRouter();
  // On a wide screen the nav is centred on the page (position absolute, see
  // globals.css). When the side items are wide it ran into them: a child's
  // bar (Wordies, FAMILY, the appearance button) covered "משחקים" (Gadi
  // 2026-11-24). Measure: if the centred nav would touch a side item, the
  // bar gets .wb-nav-inflow and the nav takes its place in the row instead.
  const navRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const nav = navRef.current;
    const bar = nav?.parentElement;
    if (!nav || !bar || typeof ResizeObserver === "undefined") return;
    let raf = 0;
    const check = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        bar.classList.remove("wb-nav-inflow", "wb-nav-tight", "wb-nav-tighter");
        if (getComputedStyle(nav).display === "none") return;
        if (getComputedStyle(nav).position === "absolute") {
          const n = nav.getBoundingClientRect();
          const crowded = Array.from(bar.children).some((el) => {
            if (el === nav) return false;
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.left < n.right + 12 && r.right > n.left - 12;
          });
          if (!crowded) return;
          bar.classList.add("wb-nav-inflow");
        }
        // In the row, a long-label language cut the first and last links
        // (isiZulu, Kiswahili, German on a 1280 screen, 2026-12-26). The
        // side items give way first, in two steps, so every link shows.
        const cut = () => nav.scrollWidth > nav.clientWidth + 1;
        if (cut()) bar.classList.add("wb-nav-tight");
        if (cut()) bar.classList.add("wb-nav-tighter");
      });
    };
    const ro = new ResizeObserver(check);
    const watch = () => {
      ro.disconnect();
      ro.observe(bar);
      Array.from(bar.children).forEach((el) => ro.observe(el));
      check();
    };
    const mo = new MutationObserver(watch);
    mo.observe(bar, { childList: true });
    watch();
    return () => {
      ro.disconnect();
      mo.disconnect();
      cancelAnimationFrame(raf);
      bar.classList.remove("wb-nav-inflow", "wb-nav-tight", "wb-nav-tighter");
    };
  }, []);
  return (
    <nav className="wb-shell-nav" ref={navRef}>
      {/* Always there, so the bar sits the same on every page (Gadi 2026-10-12). */}
      {(
        <Link
          href={href("/")}
          onClick={(e) => backToStart(e, href("/"))}
          className={`wb-shell-navlink wb-shell-navlink-icon${active === "home" ? " is-active" : ""}`}
          aria-label={v2(lang, "navSearch")}
          title={v2(lang, "navSearch")}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="6.5" />
            <path d="m20 20-4-4" />
          </svg>
        </Link>
      )}
      {links.map((l) =>
        l.key === "affiliates" ? (
          <button
            key={l.key}
            type="button"
            className={`wb-shell-navlink${active === l.key ? " is-active" : ""}`}
            onClick={async () => router.push(await resolvePartnerArea(user, href))}
          >
            {l.label}
          </button>
        ) : (
          <Link
            key={l.key}
            href={l.href}
            onClick={(e) => backToStart(e, l.href)}
            className={`wb-shell-navlink${active === l.key ? " is-active" : ""}${BUY_NAV_KEYS.has(l.key) ? " gd-buy" : ""}`}
            // Where "I Gad it" sends the word (result.tsx flyToNotebook).
            data-nav={l.key}
            {...hide}
          >
            {l.label}
          </Link>
        ),
      )}
    </nav>
  );
}

/** Mobile burger + dropdown. Render inside the topbar's
 *  .wb-shell-mobile-menu-cluster; owns its own open state, closes on
 *  outside tap / Escape / navigation.
 *
 *  `extra` lets one page add its own items to the top of the menu without
 *  the shared chrome having to know about them. It receives the menu's
 *  `close` callback so an item can dismiss the dropdown after acting.
 *  Added for the schools present-mode entry, which has nowhere else to
 *  live on a phone once it was pulled out of the topbar corner where it
 *  covered this very button (Gadi 2026-09-08). */
export function WbShellBurger({
  active,
  extra,
  hideKidNav = false,
}: {
  active?: NavKey;
  extra?: (close: () => void) => ReactNode;
  /** A game or a lesson fills the screen: the children's bottom bar steps aside. */
  hideKidNav?: boolean;
}) {
  const links = useNavLinks();
  const { user, promptLogin, familyRole, tester, classroom } = useAuth();
  const { lang, setLang, dir } = useLang();
  const href = useHref();
  const router = useRouter();
  const [theme, setTheme] = useTheme();
  const [open, setOpen] = useState(false);
  // Language lives INSIDE the burger now (Gadi 2026-09-19): people open the
  // hamburger looking for settings, and it frees the crowded mobile topbar
  // where the standalone globe was clipping off the edge. Collapsed by default.
  const [langOpen, setLangOpen] = useState(false);
  // Show the install entry only where installing is actually possible:
  // a real mobile browser (not an Instagram/Facebook webview), not
  // already running as the installed app. Resolved post-hydration so
  // SSR markup stays UA-independent.
  const [showInstall, setShowInstall] = useState(false);
  useEffect(() => {
    const ua = navigator.userAgent.toLowerCase();
    const isMobile = /iphone|ipod|ipad|android/.test(ua) ||
      (/mac/.test(ua) && navigator.maxTouchPoints > 1);
    // Never inside the native iOS app: it IS the installed app (App Review, 2026-11-11).
    setShowInstall(isMobile && !isPwaInstalledOrDone() && !isInAppBrowser() && !isIosApp());
  }, []);
  // A classroom computer is not installed by a family (2026-12-13).
  const installOffer = showInstall && !classroom;
  const burgerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  // The children's bottom bar (see useKidNav). It is drawn into this page's own .wordbook
  // root, so it keeps the page's colours and skin, and stays fixed to the screen.
  const kidViewer = useKidNav();
  const kidNavOn = kidViewer && !hideKidNav;
  // A child at the screen: the page footers (pricing, terms, the "Gad v." line) are hidden,
  // on every screen size and also while the bar steps aside for a game (Gadi 2026-12-06:
  // that text is not for children and only confuses them).
  useEffect(() => {
    if (!kidViewer) return;
    document.body.classList.add("is-kid-viewer");
    return () => document.body.classList.remove("is-kid-viewer");
  }, [kidViewer]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [navRoot, setNavRoot] = useState<Element | null>(null);
  useEffect(() => {
    if (!kidNavOn) return;
    setNavRoot(burgerRef.current?.closest(".wordbook") ?? document.body);
    document.body.classList.add("has-kid-nav");
    return () => document.body.classList.remove("has-kid-nav");
  }, [kidNavOn]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (
        !menuRef.current?.contains(e.target as Node) &&
        !burgerRef.current?.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Language, install and account: the same rows in the dropdown and in the children's "More" sheet.
  const settings = (
    <>
          {/* Language — expandable so the 30+ list doesn't dominate the menu.
              Names in the viewer's own language (native label as a hint). */}
          <div className="wb-shell-mobile-menu-sep" />
          <button
            type="button"
            aria-expanded={langOpen}
            onClick={() => setLangOpen((v) => !v)}
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18" />
              </svg>
              {langNameIn(lang, lang)}
            </span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true" style={{ transform: langOpen ? "rotate(180deg)" : "none", transition: "transform .15s" }}>
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {langOpen && (
            <div style={{ maxHeight: 260, overflowY: "auto", overscrollBehavior: "contain", background: "inherit" }}>
              <LangSearchList lang={lang} item="div" onPick={(c) => { setLang(c); setLangOpen(false); setOpen(false); }}>
              {(langRows) => langRows.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  className={l.code === lang ? "is-active" : ""}
                  onClick={() => { if (toggleLangGroup(l.code)) return; setLang(l.code as Lang); setLangOpen(false); setOpen(false); }}
                  style={{ paddingInlineStart: 30, textAlign: dir === "rtl" ? "right" : "left" }}
                >
                  <span style={{ display: "inline-flex", flexDirection: "column", lineHeight: 1.2 }}>
                    <span>{langNameIn(l.code, lang)}</span>
                    {langNameIn(l.code, lang) !== l.label && (
                      <span dir={l.dir} style={{ fontSize: 11, opacity: 0.5, unicodeBidi: "isolate" }}>{l.label}</span>
                    )}
                  </span>
                </button>
              ))}
              </LangSearchList>
            </div>
          )}
          {installOffer && (
            <>
              <div className="wb-shell-mobile-menu-sep" />
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  track("install_menu_tapped", { lang });
                  requestInstallOpen();
                }}
              >
                {INSTALL_LABELS[lang] ?? INSTALL_LABELS.en}
              </button>
            </>
          )}
          <div className="wb-shell-mobile-menu-sep" />
          {user && classroom ? null : user ? (
            <Link href={href("/account")} onClick={() => setOpen(false)}>
              {(user.email?.[0] || "G").toUpperCase()} · {user.email ?? "Account"}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                promptLogin({ mode: "signin" });
              }}
            >
              {v2(lang, "signIn")}
            </button>
          )}
    </>
  );

  return (
    <>
      <button
        ref={burgerRef}
        type="button"
        className="wb-shell-burger"
        aria-label={v2(lang, open ? "a11yCloseMenu" : "a11yOpenMenu")}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        )}
      </button>
      {open && (
        <div ref={menuRef} className="wb-shell-mobile-menu" role="menu">
          {extra && (
            <>
              {extra(() => setOpen(false))}
              <div className="wb-shell-mobile-menu-sep" />
            </>
          )}
          {active !== "home" && (
            <Link href={href("/")} className="wb-shell-mobile-link" onClick={() => setOpen(false)}>
              {v2(lang, "navSearch")}
            </Link>
          )}
          {links.map((l) =>
            l.key === "affiliates" ? (
              <button
                key={l.key}
                type="button"
                className={`wb-shell-mobile-link${active === l.key ? " is-active" : ""}`}
                onClick={async () => { setOpen(false); router.push(await resolvePartnerArea(user, href)); }}
              >
                {l.label}
              </button>
            ) : (
              <Link
                key={l.key}
                href={l.href}
                className={`wb-shell-mobile-link${active === l.key ? " is-active" : ""}${BUY_NAV_KEYS.has(l.key) ? " gd-buy" : ""}`}
                onClick={(e) => { setOpen(false); backToStart(e, l.href); }}
              >
                {l.label}
              </Link>
            ),
          )}
          {settings}
          {/* Dark mode also lives here, not only in the avatar menu: people
              open the hamburger looking for settings, so hiding the toggle in
              a different menu made it undiscoverable (Gadi 2026-08-21). Adults
              only, kids get skins instead. */}
          {familyRole !== "kid" && (
            <>
              <div className="wb-shell-mobile-menu-sep" />
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={theme === "dark"}
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}
              >
                <span>{DARK_LABEL[lang] ?? DARK_LABEL.en}</span>
                <span aria-hidden="true" style={{ position: "relative", width: 38, height: 22, borderRadius: 999, flexShrink: 0, background: theme === "dark" ? "#2DD4BF" : "var(--rule, #D1D5DB)", transition: "background .16s ease" }}>
                  <span style={{ position: "absolute", top: 2, insetInlineStart: theme === "dark" ? 18 : 2, width: 18, height: 18, borderRadius: "50%", background: "#fff", transition: "inset-inline-start .16s ease", boxShadow: "0 1px 2px rgba(0,0,0,.3)" }} />
                </span>
              </button>
            </>
          )}
        </div>
      )}
      {kidNavOn && navRoot && createPortal(
        <>
          {moreOpen && (
            <>
              <div className="wb-kidnav-scrim" onClick={() => setMoreOpen(false)} />
              <div className="wb-kidnav-sheet" role="dialog" aria-label={MORE_NAV[lang] ?? MORE_NAV.en}>
                <div className="wb-kidnav-tiles">
                  <Link href={href("/read")} className={active === "read" ? "is-active" : ""} onClick={(e) => { setMoreOpen(false); backToStart(e, href("/read")); }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a small drawn icon */}
                    <img src="/icons/read.webp" alt="" width={56} height={56} />
                    <span>{READ_NAV[lang] ?? READ_NAV.en}</span>
                  </Link>
                  <Link href={href("/say")} className={active === "say" ? "is-active" : ""} onClick={(e) => { setMoreOpen(false); backToStart(e, href("/say")); }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a small drawn icon */}
                    <img src="/icons/say.webp" alt="" width={56} height={56} />
                    <span>{SAY_NAV[lang] ?? SAY_NAV.en}</span>
                  </Link>
                </div>
                <div className="wb-shell-mobile-menu wb-kidnav-list">{settings}</div>
                {/* Testers (the children who test for us): their report button, checklist and pay page
                    live here, not as round buttons over every screen (Gadi 2026-12-06). */}
                {tester && (
                  <div className="wb-kidnav-testers">
                    <TesterButton game={active ?? "home"} />
                    <a href={`${href("/tester")}#checks`}>✅ {lang === "he" ? "רשימת הבדיקות שלי" : "My checklist"}</a>
                    <a href={href("/tester")}>💰 {lang === "he" ? "התשלום החודשי שלי" : "My monthly pay"}</a>
                  </div>
                )}
              </div>
            </>
          )}
          <nav className="wb-kidnav" aria-label={MORE_NAV[lang] ?? MORE_NAV.en}>
            {([
              ["/kidnav/search.webp", href("/"), v2(lang, "navSearch"), active === "home"],
              ["/icons/spell.webp", href("/homework"), SPELL_NAV[lang] ?? SPELL_NAV.en, active === "spell" || active === "subjects"],
              ["/icons/play.webp", href("/play"), v2(lang, "navPlay"), active === "play"],
              ["/icons/notebook.webp", href("/notebook"), TREASURE_NAV[lang] ?? TREASURE_NAV.en, active === "notebook"],
            ] as [string, string, string, boolean][]).map(([icon, to, label, on]) => (
              <Link key={icon} href={to} className={`wb-kidnav-item${on && !moreOpen ? " is-active" : ""}`} onClick={(e) => { setMoreOpen(false); backToStart(e, to); }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a small drawn icon */}
                <img src={icon} alt="" width={34} height={34} />
                <span>{label}</span>
              </Link>
            ))}
            <button type="button" className={`wb-kidnav-item${moreOpen || active === "read" || active === "say" ? " is-active" : ""}`} aria-expanded={moreOpen} onClick={() => setMoreOpen((v) => !v)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a small drawn icon */}
              <img src="/kidnav/more.webp" alt="" width={34} height={34} />
              <span>{MORE_NAV[lang] ?? MORE_NAV.en}</span>
            </button>
          </nav>
        </>,
        navRoot,
      )}
    </>
  );
}
