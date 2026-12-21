"use client";

import { useState } from "react";
import { useLang } from "@/lib/lang-context";
import { buildHref } from "@/lib/href";
import { nativeShareFallback } from "@/lib/native-app";

/**
 * App-level share button for the topbar. Renders a single icon-only
 * pill matching the language switcher / avatar visual weight.
 *
 * Click behaviour:
 *   1. If the browser supports navigator.share (most mobiles + Safari
 *      desktop + Edge), opens the native OS share sheet.
 *   2. Otherwise copies the URL to the clipboard and flashes a small
 *      "Copied" toast so the user knows something happened.
 *
 * Per-page callers pass the URL + title + text they want shared; the
 * homepage / features / pricing send the gadit.app homepage so the
 * link is recipient-neutral, the /word page sends the current word
 * page so the recipient lands on the same definition.
 */
export function ShareButton({
  url,
  title,
  text,
  copiedLabel,
  shareLabel,
  currentPage = false,
}: {
  url: string;
  title: string;
  text: string;
  copiedLabel: string;
  shareLabel: string;
  /** When true, share the page the user is actually on (its own URL),
   *  not the passed `url`. Used by content/marketing pages so the topbar
   *  share sends a link to THIS page, not always the homepage. */
  currentPage?: boolean;
}) {
  const [flash, setFlash] = useState(false);
  const { lang } = useLang();

  // Localize any gadit.app URL to the CURRENT UI language before
  // sharing. Callers pass hardcoded unprefixed URLs (the homepage
  // share is "https://www.gadit.app/"), so a Hebrew user's native
  // share sheet sent the English site — Gadi hit this from his phone
  // on 2026-07-08. Desktop felt correct only because people copy the
  // address bar there. buildHref strips any existing prefix before
  // re-applying, so already-prefixed URLs pass through unharmed, and
  // non-gadit URLs are left untouched.
  function localizedUrl(): string {
    // Share the current page when asked (its path is re-localized below, so
    // the existing lang prefix is stripped + reapplied cleanly). Falls back to
    // the passed url during SSR / when currentPage is off.
    const target =
      currentPage && typeof window !== "undefined"
        ? window.location.origin + window.location.pathname
        : url;
    try {
      const u = new URL(target);
      if (u.hostname === "gadit.app" || u.hostname.endsWith(".gadit.app")) {
        u.pathname = buildHref(lang, u.pathname);
        return u.toString();
      }
    } catch {
      // Relative or malformed URL — share as given.
    }
    return target;
  }

  async function handleShare() {
    const shareUrl = localizedUrl();
    // Only pass title + url, NOT text. When text is passed, WhatsApp
    // (and Telegram, Messenger, etc.) show it as a separate message
    // line above the URL — which then duplicates the og:description
    // that already appears inside the rich preview card. Passing
    // only title + url lets the destination app generate the rich
    // card on its own from our OG meta and show no redundant text.
    //
    // We still accept a `text` prop for callers that explicitly want
    // it (e.g. per-word share that may need a custom blurb), but for
    // the app-wide topbar share, ShareButton renders with text=""
    // by convention.
    const data: ShareData = text
      ? { title, text, url: shareUrl }
      : { title, url: shareUrl };
    const nav = navigator as Navigator & {
      share?: (data: ShareData) => Promise<void>;
    };
    if (typeof nav.share === "function") {
      try {
        await nav.share(data);
        return;
      } catch {
        // user cancelled the share sheet — silent
      }
    } else if (nativeShareFallback(shareUrl, text || undefined)) {
      // iOS app without navigator.share: the app's own share sheet.
      return;
    }
    try {
      await nav.clipboard?.writeText(shareUrl);
      setFlash(true);
      window.setTimeout(() => setFlash(false), 1800);
    } catch {
      // clipboard blocked — silently no-op
    }
  }

  return (
    <>
      <button
        type="button"
        className="wb-shell-share"
        onClick={handleShare}
        aria-label={shareLabel}
        title={shareLabel}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98" />
        </svg>
      </button>
      {flash && (
        <div className="wb-share-toast" role="status">
          {copiedLabel}
        </div>
      )}
    </>
  );
}

/** Localised default copy for the homepage share. */
export const APP_SHARE_COPY: Record<
  string,
  { title: string; text: string; shareLabel: string; copiedLabel: string }
> = {
  he: {
    title: "Gadit, להבין כל מילה עד הסוף",
    text: "כלי חדש שעוזר להבין כל מילה באמת. כל ההגדרות, דוגמאות, ניבים, ומקור המילה. חינמי להתחיל, שדרוג בעלות מאוד נמוכה. שווה לנסות:",
    shareLabel: "שתפו את Gadit",
    copiedLabel: "הקישור הועתק",
  },
  en: {
    title: "Gadit, understand every word, all the way",
    text: "A new tool that helps you really understand every word. All the definitions, examples, idioms, and where the word comes from. Free to start, very low-cost upgrade. Worth a try:",
    shareLabel: "Share Gadit",
    copiedLabel: "Link copied",
  },
  zu: {
    title: "Gadit, Qonda amagama ngokugcwele",
    text: "Ithuluzi elisha elikusiza uqonde ngempela igama ngalinye. Zonke izincazelo, izibonelo, izisho, nokuthi igama livelaphi. Mahhala ukuqala, ukuthuthukisa ngezindleko eziphansi kakhulu. Kufanele ukuzame:",
    shareLabel: "Yabelana nge-Gadit",
    copiedLabel: "Isixhumanisi sikopishiwe",
  },
  xh: {
    title: "Gadit, Qonda amagama ukuya esiphelweni",
    text: "Isixhobo esitsha esikunceda uqonde ngokwenene lonke igama. Zonke iintsingiselo, imizekelo, izaci, kunye nalapho igama livela khona. Kusimahla ukuqalisa, ukunyusela kubiza kancinci kakhulu. Kufanelekile ukuyizama:",
    shareLabel: "Yabelana nge-Gadit",
    copiedLabel: "Ilinki ikhutshelwe",
  },
  nso: {
    title: "Gadit, Kwešiša mantšu go fihla mafelelong",
    text: "Sedirišwa se seswa se se go thušago go kwešiša ka nnete lentšu le lengwe le le lengwe. Ditlhalošo ka moka, mehlala, dika, le moo lentšu le tšwago gona. Go thoma ke mahala, go kaonafatša go tura gannyane kudu. Go swanetše go lekwa:",
    shareLabel: "Abelana Gadit",
    copiedLabel: "Linki e kopilwe",
  },
  tn: {
    title: "Gadit, Tlhaloganya mafoko go fitlha kwa bofelong",
    text: "Sedirisiwa se seša se se go thusang go tlhaloganya lefoko lengwe le lengwe tota. Ditlhaloso tsotlhe, dikai, dikapolelo, le kwa lefoko le tswang teng. Go simolola ke mahala, go tlhatlosa go tlhwatlhwa e e kwa tlase thata. Go botoka go e leka:",
    shareLabel: "Abelana Gadit",
    copiedLabel: "Kgolagano e kopolotswe",
  },
  st: {
    title: "Gadit, Utlwisisa mantswe ho fihlela qetellong",
    text: "Sesebediswa se setjha se o thusang ho utlwisisa lentswe le leng le le leng ka nnete. Meelelo yohle, mehlala, dikapolelo, le moo lentswe le tswang teng. Ho qala ke mahala, ho ntlafatsa ho tura hanyane haholo. Ho bohlokwa ho e leka:",
    shareLabel: "Arolelana Gadit",
    copiedLabel: "Lehokela le kopilwe",
  },
  ts: {
    title: "Gadit, Twisisa marito ku fikela emakumu",
    text: "Xitirhisiwa lexintshwa lexi ku pfunaka ku twisisa hakunene rito rin'wana na rin'wana. Tinhlamuselo hinkwato, swikombiso, swivulavulelo, na laha rito ri humaka kona. U sungula mahala, ku tlakusa i ka nxavo wa le hansi swinene. Swa fanela ku ringetiwa:",
    shareLabel: "Avelana Gadit",
    copiedLabel: "Linki yi kopiwile",
  },
  ss: {
    title: "Gadit, Condza emagama kuze kube sekugcineni",
    text: "Lithuluzi lelisha lelikusita ucondze ngempela onkhe emagama. Tonkhe tinchazelo, tibonelo, tisho, nekutsi ligama livelaphi. Kucala kumahhala, kukhuphula kushibhile kakhulu. Kufanele uzame:",
    shareLabel: "Yabelana nge-Gadit",
    copiedLabel: "Lilinki likopishiwe",
  },
  ve: {
    title: "Gadit, Pfesesani maipfi u swika magumoni",
    text: "Tshishumiswa tshiswa tshine tsha ni thusa u pfesesa vhukuma ipfi ḽiṅwe na ḽiṅwe. Ndeme dzoṱhe, tsumbo, mirero, na hune ipfi ḽa bva hone. Ni thoma mahala, u khwinifhadza ndi nga mutengo wa fhasi vhukuma. Zwi a fanela u lingedzwa:",
    shareLabel: "Kovhekanyani Gadit",
    copiedLabel: "Vhukwamani ho kopiwa",
  },
  nr: {
    title: "Gadit, Zwisisa amezwi bekube sekupheleni",
    text: "Ithulusi elitjha elikusiza bona uzwisise ngamambala ilizwi ngalinye. Zoke iinhlathululo, izibonelo, izaga, nalapho ilizwi livela khona. Kumahala ukuthoma, ukuthuthukisa kubiza kancani khulu. Kufanele ukulingwa:",
    shareLabel: "Abelana nge-Gadit",
    copiedLabel: "Ilinki ikopiwe",
  },
  el: {
    title: "Gadit, να καταλαβαίνεις τις λέξεις μέχρι το τέλος",
    text: "Ένα νέο εργαλείο που σε βοηθά να καταλάβεις πραγματικά κάθε λέξη. Όλες οι σημασίες, παραδείγματα, ιδιωματισμοί και η προέλευση της λέξης. Δωρεάν για ξεκίνημα, αναβάθμιση με πολύ χαμηλό κόστος. Αξίζει μια δοκιμή:",
    shareLabel: "Μοιράσου το Gadit",
    copiedLabel: "Ο σύνδεσμος αντιγράφηκε",
  },
  ar: {
    title: "Gadit, لفهم الكلمات حتى النهاية",
    text: "أداة جديدة تساعدك على فهم كل كلمة حقًا. كل المعاني، أمثلة، تعابير، وأصل الكلمة. مجاني للبدء، ترقية بتكلفة منخفضة جدًا. تستحق التجربة:",
    shareLabel: "شارك Gadit",
    copiedLabel: "تم نسخ الرابط",
  },
  ru: {
    title: "Gadit, Понять слова до конца",
    text: "Новый инструмент, который помогает по-настоящему понять каждое слово. Все значения, примеры, идиомы и происхождение слова. Бесплатно для начала, апгрейд по очень низкой цене. Стоит попробовать:",
    shareLabel: "Поделиться Gadit",
    copiedLabel: "Ссылка скопирована",
  },
  es: {
    title: "Gadit, Entender las palabras hasta el final",
    text: "Una nueva herramienta que te ayuda a entender de verdad cada palabra. Todos los significados, ejemplos, modismos y el origen de la palabra. Gratis para empezar, upgrade a muy bajo costo. Vale la pena probar:",
    shareLabel: "Compartir Gadit",
    copiedLabel: "Enlace copiado",
  },
  pt: {
    title: "Gadit, Entender as palavras até o fim",
    text: "Uma nova ferramenta que ajuda a entender de verdade cada palavra. Todos os significados, exemplos, expressões idiomáticas e a origem da palavra. Grátis para começar, upgrade com custo muito baixo. Vale a pena experimentar:",
    shareLabel: "Compartilhar Gadit",
    copiedLabel: "Link copiado",
  },
  fr: {
    title: "Gadit, Comprendre les mots jusqu'au bout",
    text: "Un nouvel outil qui aide à vraiment comprendre chaque mot. Tous les sens, exemples, expressions et l'origine du mot. Gratuit pour commencer, mise à niveau à très bas prix. Ça vaut le coup d'essayer :",
    shareLabel: "Partager Gadit",
    copiedLabel: "Lien copié",
  },
  de: {
    title: "Gadit, Wörter bis zum Ende verstehen",
    text: "Ein neues Tool, das dir hilft, jedes Wort wirklich zu verstehen. Alle Bedeutungen, Beispiele, Redewendungen und die Herkunft des Wortes. Kostenlos zum Starten, Upgrade zu sehr günstigen Preisen. Einen Versuch wert:",
    shareLabel: "Gadit teilen",
    copiedLabel: "Link kopiert",
  },
  cs: {
    title: "Gadit, Pochopit slova do konce",
    text: "Nový nástroj, který vám pomůže opravdu pochopit každé slovo. Všechny významy, příklady, idiomy a původ slova. Zdarma na začátek, vylepšení za velmi nízkou cenu. Stojí za vyzkoušení:",
    shareLabel: "Sdílet Gadit",
    copiedLabel: "Odkaz zkopírován",
  },
  sk: {
    title: "Gadit, Pochopiť slová do konca",
    text: "Nový nástroj, ktorý vám pomôže naozaj pochopiť každé slovo. Všetky významy, príklady, idiómy a pôvod slova. Zadarmo na začiatok, vylepšenie za veľmi nízku cenu. Stojí za vyskúšanie:",
    shareLabel: "Zdieľať Gadit",
    copiedLabel: "Odkaz skopírovaný",
  },
  it: {
    title: "Gadit, Capire le parole fino in fondo",
    text: "Un nuovo strumento che aiuta a capire davvero ogni parola. Tutti i significati, esempi, modi di dire e l'origine della parola. Gratis per iniziare, upgrade a costo molto basso. Vale la pena provarlo:",
    shareLabel: "Condividi Gadit",
    copiedLabel: "Link copiato",
  },
  ja: {
    title: "Gadit, 言葉を最後まで理解する",
    text: "すべての言葉を本当に理解できる新しいツール。すべての意味、例文、イディオム、語源まで。無料で始められて、有料プランも非常に手頃。試す価値があります:",
    shareLabel: "Gaditをシェア",
    copiedLabel: "リンクをコピーしました",
  },
  hi: {
    title: "Gadit, हर शब्द को पूरी तरह समझें",
    text: "हर शब्द को सच में समझने का नया तरीका। हर अर्थ, असली वाक्य, मुहावरे और शब्द का इतिहास, सब एक जगह। मुफ्त शुरू करें, बहुत किफायती दामों पर अपग्रेड करें। आज़माने लायक:",
    shareLabel: "Gadit साझा करें",
    copiedLabel: "लिंक कॉपी हो गया",
  },
  am: {
    title: "Gadit፣ ቃላትን እስከ መጨረሻው መረዳት",
    text: "እያንዳንዱን ቃል በእውነት እንዲረዱ የሚያግዝ አዲስ መሣሪያ። ሁሉም ትርጉሞች፣ ምሳሌዎች፣ ፈሊጣዊ አገላለጾች እና የቃሉ መነሻ፣ ሁሉም በአንድ ቦታ። በነጻ ይጀምሩ፣ በጣም ተመጣጣኝ በሆነ ዋጋ ያሻሽሉ። መሞከር ተገቢ ነው:",
    shareLabel: "Gaditን ያጋሩ",
    copiedLabel: "አገናኙ ተቀድቷል",
  },
  uk: {
    title: "Gadit, зрозуміти кожне слово до кінця",
    text: "Новий інструмент, який допомагає по-справжньому зрозуміти кожне слово. Усі значення, приклади, ідіоми та походження слова. Почати можна безкоштовно, а розширений доступ коштує зовсім недорого. Варто спробувати:",
    shareLabel: "Поділитися Gadit",
    copiedLabel: "Посилання скопійовано",
  },
  tr: {
    title: "Gadit, her kelimeyi sonuna kadar anla",
    text: "Her kelimeyi gerçekten anlamaya yardımcı olan yeni bir araç. Tüm anlamlar, örnekler, deyimler ve kelimenin kökeni. Başlamak ücretsiz, yükseltmesi çok uygun. Denemeye değer:",
    shareLabel: "Gadit'i paylaş",
    copiedLabel: "Bağlantı kopyalandı",
  },
  pl: {
    title: "Gadit, zrozumieć każde słowo do końca",
    text: "Nowe narzędzie, które pomaga naprawdę zrozumieć każde słowo. Wszystkie znaczenia, przykłady, idiomy i pochodzenie słowa. Na start za darmo, rozszerzenie za bardzo niską cenę. Warto spróbować:",
    shareLabel: "Udostępnij Gadit",
    copiedLabel: "Link skopiowany",
  },
  fa: {
    title: "Gadit، هر کلمه را تا انتها بفهم",
    text: "ابزاری تازه که کمک می‌کند هر کلمه را واقعاً بفهمی. همه معناها، مثال‌ها، اصطلاح‌ها و ریشه کلمه. شروعش رایگان است و ارتقا هزینه بسیار کمی دارد. ارزش امتحان کردن دارد:",
    shareLabel: "اشتراک‌گذاری Gadit",
    copiedLabel: "پیوند کپی شد",
  },
  id: {
    title: "Gadit, pahami setiap kata sampai tuntas",
    text: "Alat baru yang membantumu benar-benar memahami setiap kata. Semua makna, contoh, idiom, dan asal-usul kata. Gratis untuk memulai, upgrade dengan biaya sangat rendah. Layak dicoba:",
    shareLabel: "Bagikan Gadit",
    copiedLabel: "Tautan disalin",
  },
  nl: {
    title: "Gadit, elk woord tot op de bodem begrijpen",
    text: "Een nieuwe tool die je helpt elk woord echt te begrijpen. Alle betekenissen, voorbeelden, uitdrukkingen en waar het woord vandaan komt. Gratis om te beginnen, upgraden kost heel weinig. Het proberen waard:",
    shareLabel: "Deel Gadit",
    copiedLabel: "Link gekopieerd",
  },
  vi: {
    title: "Gadit, hiểu mỗi từ đến tận cùng",
    text: "Một công cụ mới giúp bạn thật sự hiểu từng từ. Tất cả các nghĩa, ví dụ, thành ngữ và nguồn gốc của từ. Bắt đầu miễn phí, nâng cấp với chi phí rất thấp. Đáng để thử:",
    shareLabel: "Chia sẻ Gadit",
    copiedLabel: "Đã sao chép liên kết",
  },
  fil: {
    title: "Gadit, unawain ang bawat salita hanggang dulo",
    text: "Bagong tool na tumutulong para talagang maunawaan ang bawat salita. Lahat ng kahulugan, halimbawa, idyoma, at pinagmulan ng salita. Libreng magsimula, napakamura ng upgrade. Sulit subukan:",
    shareLabel: "I-share ang Gadit",
    copiedLabel: "Nakopya ang link",
  },
  af: {
    title: "Gadit, verstaan elke woord tot op die bodem",
    text: "'n Nuwe hulpmiddel wat jou help om elke woord regtig te verstaan. Al die betekenisse, voorbeelde, idiome en waar die woord vandaan kom. Gratis om te begin, opgradering teen baie lae koste. Die moeite werd om te probeer:",
    shareLabel: "Deel Gadit",
    copiedLabel: "Skakel gekopieer",
  },
  sw: {
    title: "Gadit, elewa kila neno hadi mwisho",
    text: "Zana mpya inayokusaidia kuelewa kweli kila neno. Maana zote, mifano, nahau, na asili ya neno. Bure kuanza, kuboresha kwa gharama ndogo sana. Inafaa kujaribu:",
    shareLabel: "Shiriki Gadit",
    copiedLabel: "Kiungo kimenakiliwa",
  },
  "zh-CN": {
    title: "Gadit，把每个词彻底弄懂",
    text: "一个帮你真正弄懂每个词的新工具。所有词义、例句、习语，还有词的来源。免费开始，升级费用很低。值得一试：",
    shareLabel: "分享 Gadit",
    copiedLabel: "链接已复制",
  },
  "zh-TW": {
    title: "Gadit，把每個詞徹底弄懂",
    text: "一個幫你真正弄懂每個詞的新工具。所有詞義、例句、慣用語，還有詞的來源。免費開始，升級費用很低。值得一試：",
    shareLabel: "分享 Gadit",
    copiedLabel: "連結已複製",
  },
  ko: {
    title: "Gadit, 모든 단어를 끝까지 이해하기",
    text: "모든 단어를 제대로 이해하도록 도와주는 새로운 도구예요. 모든 뜻, 예문, 관용구, 그리고 단어의 유래까지. 무료로 시작하고, 업그레이드도 아주 저렴해요. 한번 써 보세요:",
    shareLabel: "Gadit 공유하기",
    copiedLabel: "링크가 복사되었어요",
  },
  th: {
    title: "Gadit เข้าใจทุกคำอย่างถ่องแท้",
    text: "เครื่องมือใหม่ที่ช่วยให้เข้าใจทุกคำได้จริง ทุกความหมาย ตัวอย่าง สำนวน และที่มาของคำ เริ่มต้นฟรี อัปเกรดในราคาที่ต่ำมาก น่าลองนะ:",
    shareLabel: "แชร์ Gadit",
    copiedLabel: "คัดลอกลิงก์แล้ว",
  },
  bn: {
    title: "Gadit, প্রতিটি শব্দ শেষ পর্যন্ত বুঝুন",
    text: "প্রতিটি শব্দ সত্যিই বুঝতে সাহায্য করে এমন একটি নতুন টুল। সব অর্থ, উদাহরণ, বাগধারা আর শব্দের উৎস। শুরু করা বিনামূল্যে, আপগ্রেড খুবই কম খরচে। একবার চেষ্টা করে দেখার মতো:",
    shareLabel: "Gadit শেয়ার করুন",
    copiedLabel: "লিংক কপি হয়েছে",
  },
  da: {
    title: "Gadit, forstå hvert ord helt til bunds",
    text: "Et nyt værktøj, der hjælper dig med virkelig at forstå hvert ord. Alle betydninger, eksempler, udtryk og hvor ordet kommer fra. Gratis at starte, opgradering til en meget lav pris. Værd at prøve:",
    shareLabel: "Del Gadit",
    copiedLabel: "Link kopieret",
  },
  hu: {
    title: "Gadit, érts meg minden szót a végéig",
    text: "Új eszköz, amely segít igazán megérteni minden szót. Az összes jelentés, példák, szólások és a szó eredete. Ingyen elkezdheted, a bővítés pedig nagyon olcsó. Érdemes kipróbálni:",
    shareLabel: "Gadit megosztása",
    copiedLabel: "Link kimásolva",
  },
};
