import type { Metadata, Viewport } from "next";
import "@/lib/lang-packs-all"; // server: every language of the text packs
import { cookies, headers } from "next/headers";
import "./fonts.css";
import "./globals.css";
import { CjkFonts } from "@/components/CjkFonts";
import { cjkHref } from "@/lib/cjk-fonts";
import { AuthProvider } from "@/lib/auth-context";
import { TesterFab } from "@/components/TesterButton";
import { SkinFx } from "@/components/SkinFx";
import { LangProvider } from "@/lib/lang-context";
import { CoachSessionBanner } from "@/components/CoachSessionBanner";
import { AdminImpersonationBanner } from "@/components/AdminImpersonationBanner";
import { PastDueBanner } from "@/components/PastDueBanner";
import { KidsModeBar } from "@/components/KidsModeBar";
import type { Lang } from "@/lib/i18n";
import { LANGUAGES } from "@/lib/i18n";
import LoginModal from "@/components/LoginModal";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import { AutoUpdater } from "@/components/AutoUpdater";
import { InstallPwaPrompt } from "@/components/InstallPwaPrompt";
import { RefCapture } from "@/components/RefCapture";
import { VoiceAssistant } from "@/components/VoiceAssistant";
import { GuideOverlay } from "@/components/GuideOverlay";
import { HelpChat } from "@/components/HelpChat";
import { BrandMark } from "@/components/BrandMark";
import { KidRouteGuard } from "@/components/KidRouteGuard";
import { ClassroomGuard } from "@/components/classroom/ClassroomGuard";
import { TwaInit } from "@/components/TwaInit";
import { NativeAppBridge } from "@/components/NativeAppBridge";
import { SessionBridge } from "@/components/SessionBridge";
import { Analytics } from "@vercel/analytics/next";
import { isIosAppUA } from "@/lib/native-app";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import MetaPixel from "@/components/MetaPixel";
import { AiDataConsent } from "@/components/AiDataConsent";
import TikTokPixel from "@/components/TikTokPixel";
import AffonsoPixel from "@/components/AffonsoPixel";

// Fonts are SELF-HOSTED from /public/fonts via ./fonts.css (downloaded once
// from Google Fonts, 2026-09-30). The build used to fetch them from
// fonts.googleapis.com through next/font/google, and a slow Google response
// failed whole deploys. The CSS variables (--font-rubik, --font-inter, ...)
// keep their old names, so no component changes. Chinese, Japanese and
// Korean are loaded at RUNTIME from Google only on those UI languages
// (CjkFonts), because their glyph sets are tens of MB split into ~100 slices.

// Per-language metadata strings used by generateMetadata below. The
// description is the same first-person share blurb that ShareButton
// uses for the Web Share API, so the social-card preview that gets
// posted on WhatsApp / Twitter / Telegram says the same thing as
// when a user invokes the in-app share. Title is third-person.
const META: Record<Lang, { title: string; description: string; locale: string }> = {
  he: {
    title: "Gadit, להבין כל מילה עד הסוף",
    description:
      "כלי חדש שעוזר להבין כל מילה באמת. כל ההגדרות, דוגמאות, ניבים, ומקור המילה. חינמי להתחיל, שדרוג בעלות מאוד נמוכה. שווה לנסות.",
    locale: "he_IL",
  },
  en: {
    title: "Gadit, understand every word, all the way",
    description:
      "A new tool that helps you really understand every word. All the definitions, examples, idioms, and where the word comes from. Free to start, very low-cost upgrade. Worth a try.",
    locale: "en_US",
  },
  uk: {
    title: "Gadit, Зрозуміти слова до кінця",
    description:
      "Новий інструмент, що допомагає по-справжньому зрозуміти кожне слово. Усі значення, приклади, ідіоми та походження слова. Безкоштовно почати, дешеве оновлення. Варто спробувати.",
    locale: "uk_UA",
  },
  tr: {
    title: "Gadit, Kelimeleri sonuna kadar anla",
    description:
      "Her kelimeyi gerçekten anlamana yardımcı olan yeni bir araç. Tüm anlamlar, örnekler, deyimler ve kelimenin kökeni. Başlaması ücretsiz, yükseltme çok uygun. Denemeye değer.",
    locale: "tr_TR",
  },
  pl: {
    title: "Gadit, Zrozum słowa do końca",
    description:
      "Nowe narzędzie, które pomaga naprawdę zrozumieć każde słowo. Wszystkie znaczenia, przykłady, idiomy i pochodzenie słowa. Zacznij za darmo, tania aktualizacja. Warto spróbować.",
    locale: "pl_PL",
  },
  fa: {
    title: "Gadit، درک کامل واژه‌ها",
    description:
      "ابزاری تازه که کمک می‌کند هر واژه را واقعاً بفهمید. همه معناها، مثال‌ها، اصطلاح‌ها و ریشه واژه. شروع رایگان، ارتقای بسیار کم‌هزینه. ارزش امتحان دارد.",
    locale: "fa_IR",
  },
  id: {
    title: "Gadit, Pahami kata sampai tuntas",
    description:
      "Alat baru yang membantu kamu benar-benar memahami setiap kata. Semua makna, contoh, idiom, dan asal kata. Gratis untuk memulai, peningkatan berbiaya sangat rendah. Layak dicoba.",
    locale: "id_ID",
  },
  ar: {
    title: "Gadit, لفهم الكلمات حتى النهاية",
    description:
      "أداة جديدة تساعدك على فهم كل كلمة حقًا. كل المعاني، أمثلة، تعابير، وأصل الكلمة. مجاني للبدء، ترقية بتكلفة منخفضة جدًا. تستحق التجربة.",
    locale: "ar",
  },
  ru: {
    title: "Gadit, Понять слова до конца",
    description:
      "Новый инструмент, который помогает по-настоящему понять каждое слово. Все значения, примеры, идиомы и происхождение слова. Бесплатно для начала, апгрейд по очень низкой цене. Стоит попробовать.",
    locale: "ru_RU",
  },
  es: {
    title: "Gadit, Entender las palabras hasta el final",
    description:
      "Una nueva herramienta que te ayuda a entender de verdad cada palabra. Todos los significados, ejemplos, modismos y el origen de la palabra. Gratis para empezar, upgrade a muy bajo costo. Vale la pena probar.",
    locale: "es_ES",
  },
  pt: {
    title: "Gadit, Entender as palavras até o fim",
    description:
      "Uma nova ferramenta que ajuda a entender de verdade cada palavra. Todos os significados, exemplos, expressões idiomáticas e a origem da palavra. Grátis para começar, upgrade com custo muito baixo. Vale a pena experimentar.",
    locale: "pt_BR",
  },
  de: {
    title: "Gadit, Wörter bis zum Ende verstehen",
    description:
      "Ein neues Tool, das dir hilft, jedes Wort wirklich zu verstehen. Alle Bedeutungen, Beispiele, Redewendungen und die Herkunft des Wortes. Kostenlos zum Starten, Upgrade zu sehr günstigen Preisen. Einen Versuch wert.",
    locale: "de_DE",
  },
  cs: {
    title: "Gadit, Pochopit slova do konce",
    description:
      "Nový nástroj, který vám pomůže opravdu pochopit každé slovo. Všechny významy, příklady, idiomy a původ slova. Zdarma na začátek, vylepšení za velmi nízkou cenu. Stojí za vyzkoušení.",
    locale: "cs_CZ",
  },
  sk: {
    title: "Gadit, Pochopiť slová do konca",
    description:
      "Nový nástroj, ktorý vám pomôže naozaj pochopiť každé slovo. Všetky významy, príklady, idiómy a pôvod slova. Zadarmo na začiatok, vylepšenie za veľmi nízku cenu. Stojí za vyskúšanie.",
    locale: "sk_SK",
  },
  fr: {
    title: "Gadit, Comprendre les mots jusqu'au bout",
    description:
      "Un nouvel outil qui aide à vraiment comprendre chaque mot. Tous les sens, exemples, expressions et l'origine du mot. Gratuit pour commencer, mise à niveau à très bas prix. Ça vaut le coup d'essayer.",
    locale: "fr_FR",
  },
  it: {
    title: "Gadit, Capire le parole fino in fondo",
    description:
      "Un nuovo strumento che aiuta a capire davvero ogni parola. Tutti i significati, esempi, modi di dire e l'origine della parola. Gratis per iniziare, upgrade a costo molto basso. Vale la pena provarlo.",
    locale: "it_IT",
  },
  ja: {
    title: "Gadit, 言葉を最後まで理解する",
    description:
      "すべての言葉を本当に理解できる新しいツール。すべての意味、例文、イディオム、語源まで。無料で始められて、有料プランも非常に手頃。試す価値があります。",
    locale: "ja_JP",
  },
  hi: {
    title: "Gadit, हर शब्द को पूरी तरह समझें",
    description:
      "हर शब्द को सच में समझने का नया तरीका। हर अर्थ, असली वाक्य, मुहावरे और शब्द का इतिहास, सब एक जगह। मुफ्त शुरू करें, बहुत किफायती दामों पर अपग्रेड करें। आज़माने लायक।",
    locale: "hi_IN",
  },
  am: {
    title: "Gadit, ቃላትን እስከ መጨረሻው ይረዱ",
    description:
      "እያንዳንዱን ቃል በእውነት እንዲረዱ የሚያግዝ አዲስ መሣሪያ። ሁሉም ትርጉሞች፣ ምሳሌዎች፣ ፈሊጦች እና የቃሉ መነሻ። ለመጀመር ነፃ ነው፣ ማሻሻያውም በጣም ተመጣጣኝ ዋጋ አለው። መሞከር ተገቢ ነው።",
    locale: "am_ET",
  },
  nl: {
    title: "Gadit, begrijp elk woord volledig",
    description:
      "Een nieuwe tool die je elk woord echt laat begrijpen. Alle betekenissen, voorbeelden, uitdrukkingen en de herkomst van het woord. Gratis om te beginnen, en de upgrade is heel betaalbaar. Zeker het proberen waard.",
    locale: "nl_NL",
  },
  el: {
    title: "Gadit, κατανόησε πλήρως κάθε λέξη",
    description:
      "Ένα νέο εργαλείο που σε βοηθά να κατανοήσεις πραγματικά κάθε λέξη. Όλες οι σημασίες, παραδείγματα, εκφράσεις και η προέλευση της λέξης. Δωρεάν για να ξεκινήσεις, και η αναβάθμιση είναι πολύ προσιτή. Αξίζει να το δοκιμάσεις.",
    locale: "el_GR",
  },
  zu: {
    title: "Gadit, qonda igama ngalinye ngokugcwele",
    description:
      "Ithuluzi elisha elikusiza uqonde ngempela igama ngalinye. Zonke izincazelo, izibonelo, izisho, nemvelaphi yegama. Kumahhala ukuqala, futhi ukuthuthukisa kubiza kancane. Kufanele ukuzame.",
    locale: "zu_ZA",
  },
  vi: {
    title: "Gadit, Hiểu trọn vẹn từng từ",
    description:
      "Một công cụ mới giúp bạn thực sự hiểu từng từ. Tất cả các nghĩa, ví dụ, thành ngữ và nguồn gốc của từ. Miễn phí để bắt đầu, nâng cấp với chi phí rất thấp. Đáng để thử.",
    locale: "vi_VN",
  },
  fil: {
    title: "Gadit, Unawain ang bawat salita nang lubusan",
    description:
      "Isang bagong tool na tumutulong sa iyong tunay na maunawaan ang bawat salita. Lahat ng kahulugan, halimbawa, idyoma, at kung saan nagmula ang salita. Libre pagsimula, napakamura ng upgrade. Sulit subukan.",
    locale: "fil_PH",
  },
  af: {
    title: "Gadit, Verstaan elke woord tot in die kern",
    description:
      "'n Nuwe hulpmiddel wat jou help om elke woord regtig te verstaan. Al die betekenisse, voorbeelde, idiome, en waar die woord vandaan kom. Gratis om te begin, baie bekostigbare opgradering. Die moeite werd om te probeer.",
    locale: "af_ZA",
  },
  sw: {
    title: "Gadit, Elewa kila neno kikamilifu",
    description:
      "Zana mpya inayokusaidia kuelewa kwa kweli kila neno. Maana zote, mifano, nahau, na neno limetoka wapi. Bila malipo kuanza, uboreshaji wa gharama nafuu sana. Inafaa kujaribu.",
    locale: "sw_TZ",
  },
  "zh-CN": {
    title: "Gadit, 把每个词彻底理解",
    description:
      "一个帮助你真正理解每个词的新工具。所有释义、例句、习语，以及词的来源。免费开始，升级价格非常低。值得一试。",
    locale: "zh_CN",
  },
  "zh-TW": {
    title: "Gadit, 把每個字徹底理解",
    description:
      "一個幫助你真正理解每個字的新工具。所有解釋、例句、慣用語，以及字的來源。免費開始，升級價格非常低。值得一試。",
    locale: "zh_TW",
  },
  ko: {
    title: "Gadit, 모든 단어를 끝까지 이해하세요",
    description:
      "모든 단어를 진짜로 이해하도록 돕는 새로운 도구. 모든 뜻과 예문, 관용구, 그리고 단어의 유래까지. 무료로 시작하고, 업그레이드도 매우 저렴합니다. 한번 써볼 만합니다.",
    locale: "ko_KR",
  },
  th: {
    title: "Gadit, เข้าใจทุกคำอย่างถ่องแท้",
    description:
      "เครื่องมือใหม่ที่ช่วยให้คุณเข้าใจทุกคำอย่างแท้จริง ทั้งความหมายทั้งหมด ตัวอย่าง สำนวน และที่มาของคำ เริ่มใช้ฟรี อัปเกรดราคาถูกมาก คุ้มค่าที่จะลอง",
    locale: "th_TH",
  },
  bn: {
    title: "Gadit, প্রতিটি শব্দ পুরোপুরি বুঝুন",
    description:
      "প্রতিটি শব্দ সত্যিকারভাবে বুঝতে সাহায্য করে এমন একটি নতুন টুল। সব অর্থ, উদাহরণ, বাগধারা, আর শব্দটি কোথা থেকে এসেছে। শুরু করা বিনামূল্যে, আপগ্রেড খুব সাশ্রয়ী। চেষ্টা করে দেখার মতো।",
    locale: "bn_BD",
  },
  da: {
    title: "Gadit, Forstå hvert ord helt til bunds",
    description:
      "Et nyt værktøj, der hjælper dig med virkelig at forstå hvert ord. Alle betydninger, eksempler, idiomer, og hvor ordet kommer fra. Gratis at starte, opgradering til meget lav pris. Værd at prøve.",
    locale: "da_DK",
  },
  hu: {
    title: "Gadit, Érts meg minden szót az utolsó betűig",
    description:
      "Egy új eszköz, amely segít, hogy tényleg megérts minden szót. Minden jelentés, példa, kifejezés, és hogy honnan ered a szó. Ingyenes a kezdés, a bővítés nagyon olcsó. Érdemes kipróbálni.",
    locale: "hu_HU",
  },
  xh: {
    title: "Gadit, Lonke igama, liqondakele.",
    description:
      "Gadit icacisa igama ngalinye ngokunzulu, ngolwimi lwakho.",
    locale: "xh_ZA",
  },
  nso: {
    title: "Gadit, Lentšu le lengwe le le lengwe, le kwešišwa.",
    description:
      "Gadit e hlaloša lentšu le lengwe le le lengwe ka botebo, ka polelo ya gago.",
    locale: "nso_ZA",
  },
  tn: {
    title: "Gadit, Lefoko lengwe le lengwe, le tlhaloganngwe.",
    description:
      "Gadit e tlhalosa lefoko lengwe le lengwe ka botlalo, ka puo ya gago.",
    locale: "tn_ZA",
  },
  st: {
    title: "Gadit, Lentswe le leng le le leng, le utlwisisehile.",
    description:
      "Gadit e hlalosa lentswe le leng le le leng ka botebo, ka puo ya hao.",
    locale: "st_ZA",
  },
  ts: {
    title: "Gadit, Rito rin'wana na rin'wana, ri twisisiwa.",
    description:
      "Gadit yi hlamusela rito rin'wana na rin'wana hi vuenti, hi ririmi ra n'wina.",
    locale: "ts_ZA",
  },
  ss: {
    title: "Gadit, Ligama ngalinye, licondzakele.",
    description:
      "Gadit ichaza ligama ngalinye ngekujula, ngelulwimi lwakho.",
    locale: "ss_ZA",
  },
  ve: {
    title: "Gadit, Ipfi ḽiṅwe na ḽiṅwe, ḽo pfesesea.",
    description:
      "Gadit i ṱalutshedza ipfi ḽiṅwe na ḽiṅwe nga vhuḓalo, nga luambo lwaṋu.",
    locale: "ve_ZA",
  },
  nr: {
    title: "Gadit, Ilizwi ngalinye, lizwisisekile.",
    description:
      "Gadit ihlathulula ilizwi ngalinye ngokuzeleko, ngelimi lakho.",
    locale: "nr_ZA",
  },
};

const ALL_LANGS: Lang[] = LANGUAGES.map((l) => l.code);

export async function generateMetadata(): Promise<Metadata> {
  // Resolve language for this request, exactly the same chain the
  // RootLayout uses below: URL-prefix header set by middleware first
  // (so /he/pricing gets HE metadata even on a cookieless OG fetcher),
  // then the persisted gadit-lang cookie, then EN default.
  const headersList = await headers();
  const cookieStore = await cookies();
  const headerLang  = headersList.get("x-gadit-lang") as Lang | null;
  const cookieLang  = cookieStore.get("gadit-lang")?.value as Lang | undefined;
  const lang: Lang =
    (headerLang && ALL_LANGS.includes(headerLang) && headerLang) ||
    (cookieLang && ALL_LANGS.includes(cookieLang) && cookieLang) ||
    "en";

  const m = META[lang];
  // .jpg, not .png — WhatsApp's OG scraper silently dropped the
  // gradient-heavy 928 KB PNG in our 2026-06-18 launch test. Same
  // pixels at JPEG q85 are ~25 KB and scrape reliably.
  const ogImage = `/og/${lang}.jpg`;

  // Per-page canonical + hreflang. The middleware forwards the
  // ORIGINAL request path (with any /he, /de... prefix) in
  // x-gadit-path. Before 2026-07-04 the canonical was hardcoded to
  // the homepage for every route, which told Google to drop every
  // other page from the index ("Alternate page with proper canonical
  // tag" in the GSC report). Now each URL is canonical to itself and
  // its hreflang alternates point at the SAME page in each language.
  // Routes that define their own alternates (e.g. /word/[word])
  // override this wholesale, unchanged.
  const rawPath = headersList.get("x-gadit-path") || "/";
  const trimmed =
    rawPath !== "/" && rawPath.endsWith("/") ? rawPath.slice(0, -1) : rawPath;
  const pathSegs = trimmed.split("/").filter(Boolean);
  const hasLangPrefix = !!pathSegs[0] && ALL_LANGS.includes(pathSegs[0] as Lang);
  const logicalPath = "/" + (hasLangPrefix ? pathSegs.slice(1) : pathSegs).join("/");
  const BASE = "https://www.gadit.app";
  const urlForLang = (l: Lang) =>
    l === "en"
      ? `${BASE}${logicalPath === "/" ? "" : logicalPath}`
      : `${BASE}/${l}${logicalPath === "/" ? "" : logicalPath}`;
  const canonical = trimmed === "/" ? BASE : `${BASE}${trimmed}`;

  return {
    metadataBase: new URL("https://www.gadit.app"),
    title: m.title,
    description: m.description,
    applicationName: "Gadit",
    manifest: "/manifest.json",
    appleWebApp: {
      capable: true,
      // "default" makes iOS RESERVE the status-bar strip above the web view,
      // so the topbar sits below the clock. "black-translucent" overlaid the
      // status bar ON the topbar, which hid the language/menu controls behind
      // the clock and swallowed taps there (Gadi 2026-08-22, iPhone partner).
      statusBarStyle: "default",
      title: "Gadit",
    },
    icons: {
      icon: [
        { url: "/favicon.svg", type: "image/svg+xml" },
        { url: "/favicon.ico" },
        { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    alternates: {
      canonical,
      languages: {
        ...Object.fromEntries(ALL_LANGS.map((l) => [l, urlForLang(l)])),
        "x-default": urlForLang("en"),
      },
    },
    openGraph: {
      title: m.title,
      description: m.description,
      url: canonical,
      siteName: "Gadit",
      type: "website",
      locale: m.locale,
      alternateLocale: ALL_LANGS.filter((l) => l !== lang).map((l) => META[l].locale),
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: m.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: m.title,
      description: m.description,
      images: [ogImage],
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#0EA5A5",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const SUPPORTED_LANGS: Lang[] = LANGUAGES.map((l) => l.code);

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Resolve initial lang: URL-prefix header (set by middleware for
  // /he/, /en/ etc.) first, so the very first HTML painted matches
  // the URL the user shared. Then cookie. Then English default.
  const cookieStore = await cookies();
  const headersList = await headers();
  const headerLang  = headersList.get("x-gadit-lang") as Lang | null;
  const cookieLang  = cookieStore.get("gadit-lang")?.value as Lang | undefined;
  const initialLang: Lang =
    (headerLang && SUPPORTED_LANGS.includes(headerLang) && headerLang) ||
    (cookieLang && SUPPORTED_LANGS.includes(cookieLang) && cookieLang) ||
    "en";
  const initialDir: "ltr" | "rtl" =
    initialLang === "he" || initialLang === "ar" || initialLang === "fa" ? "rtl" : "ltr";

  // Google Play consumption-only: the middleware stamps x-gadit-play on
  // requests inside the Play TWA. Stamp data-play on <html> so purchase CTAs
  // are hidden by CSS from the first server-rendered paint (no flash of a
  // "Subscribe" button), and blocked routes are already redirected upstream.
  const playMode = headersList.get("x-gadit-play") === "1";
  // The iOS App Store app: no ad or analytics trackers and no install
  // prompt inside it, so the app does no "tracking" in Apple's sense (no
  // App Tracking Transparency prompt) and its privacy label stays short.
  const iosApp = isIosAppUA(headersList.get("user-agent"));

  return (
    <html
      lang={initialLang}
      dir={initialDir}
      translate="no"
      {...(playMode ? { "data-play": "1" } : {})}
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <head>
        {/* No browser auto-translation (Gadi 2026-12-01): a phone with "always translate" turned
            a Hebrew word page into broken Hebrew and the brand into a translated word. Every page
            is already served in the language the visitor chose. */}
        <meta name="google" content="notranslate" />
        {/* First-paint fonts preloaded (Rubik + Inter). Gadi 2026-11-18, speed:
            Heebo is no longer preloaded (no page renders with it; it still
            loads on demand), and Rubik's Hebrew file only on right-to-left
            pages, so a phone spends that bandwidth on the page's own CSS. */}
        {initialDir === "rtl" && <link rel="preload" href="/fonts/rubik-hebrew-366f4809.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />}
        <link rel="preload" href="/fonts/rubik-latin-0ae40db1.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/inter-latin-6ab57b19.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        {cjkHref(initialLang) && <link rel="stylesheet" href={cjkHref(initialLang)!} />}
      </head>
      <body className="min-h-full flex flex-col">
          {/* Apply the saved appearance/skin (data-theme) before first paint
              so there is no flash of the default light theme. Kept tiny and
              inline; the React useTheme() hook keeps it in sync afterwards. */}
          {/* Play mode is PER TAB (Gadi 2026-10-06). The Play app (TWA) and
              Chrome on the same phone share one cookie jar, so the sticky
              gadit_play cookie set inside the app also blocked buying in the
              phone's normal Chrome, for a year. Now the app's own tab carries
              the mark (sessionStorage, set from ?src=play or the
              android-app:// referrer, kept for a standalone window), keeps the
              cookie and data-play on; a normal browser tab that inherits the
              cookie clears it, drops data-play, and returns to the page the
              server bounced it from (?from=). Never on the purchase host gadit.app,
              which is never Play mode (middleware.ts). The iOS App Store app
              (user agent "GaditApp-iOS") is always Play mode, every tab
              (App Review 3.1.1, lib/native-app.ts). */}
          <script
            dangerouslySetInnerHTML={{
              __html:
                "try{if(location.hostname!=='gadit.app'){var q=new URLSearchParams(location.search),r=document.referrer||'',d=document.documentElement,c=/(?:^|; )gadit_play=1/.test(document.cookie),s=window.matchMedia&&matchMedia('(display-mode: standalone)').matches;if(q.get('src')==='play'||r.indexOf('android-app://')===0||(c&&s)||navigator.userAgent.indexOf('GaditApp-iOS')>=0)sessionStorage.setItem('gadit_play_tab','1');if(sessionStorage.getItem('gadit_play_tab')==='1'){d.setAttribute('data-play','1');if(!c)document.cookie='gadit_play=1; path=/; max-age=31536000; samesite=lax';}else if(c){document.cookie='gadit_play=; path=/; max-age=0; samesite=lax';d.removeAttribute('data-play');var f=q.get('from');if(f&&f.charAt(0)==='/'&&f.charAt(1)!=='/')location.replace(f);}}}catch(e){}",
            }}
          />
          <script
            dangerouslySetInnerHTML={{
              __html:
                "try{var t=localStorage.getItem('gadit-theme');if(t&&t!=='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}",
            }}
          />
          <LangProvider initialLang={initialLang}>
            <CjkFonts />
            <AuthProvider>
              {/* MarketingHeader is rendered per-route from each page's
                  Client component, so it sits inside the dark canvas
                  with the rest of the chrome. Header is no longer
                  global. */}
              <LoginModal />
              {/* KidRouteGuard reads useAuth()/useHref(), so it MUST live
                  inside AuthProvider + LangProvider (not next to
                  RefCapture, which is provider-free). */}
              <KidRouteGuard />
              {/* The school's classroom account (2026-12-13): device check, notice, no family pages. */}
              <ClassroomGuard />
              <TwaInit />
              {/* iOS App Store app: auth state + Expo push token bridge (no-op elsewhere). */}
              <NativeAppBridge />
              <SessionBridge />
              <PastDueBanner />
              <CoachSessionBanner />
              <AdminImpersonationBanner />
              <KidsModeBar />
              <SkinFx />
              {children}
              {/* Game testers' 🧪 note button (Gadi 2026-11-02), testers only. */}
              <TesterFab />
              <VoiceAssistant />
              {/* The help assistant (2026-11-15): on only where config/helpChat says so. */}
              <HelpChat />
              {/* The Gadit logo on every page without a header logo (2026-11-15; the rights line was dropped 2026-11-18). */}
              <BrandMark />
              <GuideOverlay />
              {/* iOS app: ask before what the user types, says or photographs goes to OpenAI or Google (App Review 2026-12-09). */}
              {iosApp && <AiDataConsent />}
              {!iosApp && <InstallPwaPrompt />}
              {/* GA4 (G-28987K226D). Inside AuthProvider: it waits for the
                  role, and never loads or sends a hit for a child (kid
                  routes, a kid session, Kids Mode). See the component. */}
              {!iosApp && <GoogleAnalytics />}
              {/* TikTok Pixel: adult pages only (landing, pricing, checkout,
                  partners), never for a child or in Kids Mode. */}
              {!iosApp && <TikTokPixel />}
              {/* Meta Pixel: same scope (lib/ad-scope.ts), inside the auth
                  provider so it knows a kid profile from a parent. */}
              {!iosApp && <MetaPixel />}
              {/* Affonso affiliate pixel: landing pages only (Gadi 10/11),
                  never for a child. See components/AffonsoPixel.tsx. */}
              {!iosApp && <AffonsoPixel />}
            </AuthProvider>
          </LangProvider>
          <ServiceWorkerRegister />
          <AutoUpdater />
          <RefCapture />
          <Analytics />
        </body>
    </html>
  );
}
