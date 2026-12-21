"use client";

/**
 * Homepage — CrispTech aesthetic. Search-as-CTA hero, minimal chrome,
 * shares the wordbook palette + typography with the word result page.
 *
 * Designed for the launch demo: land → type a word → /word/<word>.
 * No marketing fluff, no animated chrome, no V2 navy.
 */

import { isIosApp } from "@/lib/native-app";
import { isPlayModeClient } from "@/lib/play-copy";
import { relinkCopy } from "@/lib/family-relink-i18n";
import { ToolKidsToggle } from "@/components/design/ToolKidsToggle";
import { planCopy } from "@/lib/plan-copy";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { TokushohoLink } from "@/components/legal/TokushohoLink";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/lang-context";
import { v2 } from "@/lib/i18n-v2";
import { useAuth } from "@/lib/auth-context";
import { useHref, wordPath } from "@/lib/href";
import nextDynamic from "next/dynamic";
import { ShareButton, APP_SHARE_COPY } from "@/components/ShareButton";
import { StartFreeCTA } from "@/components/StartFreeCTA";
import { GadVerbStamp } from "@/components/GadVerbStamp";
import { WbUserMenu } from "@/components/design/WbUserMenu";
import VoiceInput from "@/components/VoiceInput";
import { type UpgradeTrigger } from "@/components/UpgradeModal";
import { LangSwitchMobile } from "@/components/LangSwitchMobile";
import { WbShellNav, WbShellBurger } from "@/components/design/WbShellChrome";
import { LANGUAGES, langNameIn } from "@/lib/i18n";
import { toggleLangGroup } from "@/lib/lang-groups";
import { LangSearchList } from "@/components/LangSearch";

// Code-split off the anonymous marketing homepage's critical bundle (Gadi
// 2026-09-23 PageSpeed pass): AppearancePicker + KidsGameHeader render only
// for kids, and UpgradeModal only on a paid gate, so their JS loads on demand
// rather than on first paint.
const AppearancePicker = nextDynamic(() => import("@/components/AppearancePicker").then((m) => m.AppearancePicker), { ssr: false });
const KidsGameHeader = nextDynamic(() => import("@/components/design/KidsGameHeader").then((m) => m.KidsGameHeader), { ssr: false });
const UpgradeModal = nextDynamic(() => import("@/components/UpgradeModal").then((m) => m.UpgradeModal), { ssr: false });
// First-steps card for a new Family owner (Gadi 2026-10-21); its 41-language
// copy loads only for a signed-in family, never on the anonymous homepage.
const FamilySetupChecklist = nextDynamic(() => import("./family/FamilySetupChecklist").then((m) => m.FamilySetupChecklist), { ssr: false });
const WhatsNewReadingCheck = nextDynamic(() => import("@/components/WhatsNewReadingCheck").then((m) => m.WhatsNewReadingCheck), { ssr: false });
const NewsCard = nextDynamic(() => import("@/components/NewsCard").then((m) => m.NewsCard), { ssr: false });
const WordOfDayCard = nextDynamic(() => import("@/components/WordOfDayCard").then((m) => m.WordOfDayCard), { ssr: false });

// Single source of truth: the shared LANGUAGES registry, so the homepage
// switcher never drifts behind newly-added UI languages (it used to be a
// hand-maintained copy that got stuck at 14).
const LANGS = LANGUAGES;

// Footer sales-deck labels, all 33 UI languages (English fallback).
// The deck FILE stays he/en only (see the href ternaries below).
type DeckKey = "decks" | "schools" | "families" | "individuals";
const FOOTER_DECK_COPY: Record<string, Record<DeckKey, string>> = {
  en: { decks: "Decks:", schools: "Schools", families: "Families", individuals: "Individuals" },
  he: { decks: "מצגות:", schools: "בתי ספר", families: "משפחות", individuals: "יחידים" },
  ar: { decks: "عروض:", schools: "المدارس", families: "العائلات", individuals: "الأفراد" },
  ru: { decks: "Презентации:", schools: "Школы", families: "Семьи", individuals: "Частным лицам" },
  es: { decks: "Presentaciones:", schools: "Escuelas", families: "Familias", individuals: "Particulares" },
  pt: { decks: "Apresentações:", schools: "Escolas", families: "Famílias", individuals: "Pessoas" },
  fr: { decks: "Présentations :", schools: "Écoles", families: "Familles", individuals: "Particuliers" },
  de: { decks: "Präsentationen:", schools: "Schulen", families: "Familien", individuals: "Einzelpersonen" },
  cs: { decks: "Prezentace:", schools: "Školy", families: "Rodiny", individuals: "Jednotlivci" },
  sk: { decks: "Prezentácie:", schools: "Školy", families: "Rodiny", individuals: "Jednotlivci" },
  it: { decks: "Presentazioni:", schools: "Scuole", families: "Famiglie", individuals: "Privati" },
  ja: { decks: "資料:", schools: "学校", families: "家族", individuals: "個人" },
  hi: { decks: "प्रस्तुतियाँ:", schools: "स्कूल", families: "परिवार", individuals: "व्यक्तिगत" },
  am: { decks: "ማቅረቢያዎች:", schools: "ትምህርት ቤቶች", families: "ቤተሰቦች", individuals: "ግለሰቦች" },
  uk: { decks: "Презентації:", schools: "Школи", families: "Сім'ї", individuals: "Приватним особам" },
  tr: { decks: "Sunumlar:", schools: "Okullar", families: "Aileler", individuals: "Bireyler" },
  pl: { decks: "Prezentacje:", schools: "Szkoły", families: "Rodziny", individuals: "Osoby prywatne" },
  fa: { decks: "ارائه‌ها:", schools: "مدارس", families: "خانواده‌ها", individuals: "افراد" },
  id: { decks: "Presentasi:", schools: "Sekolah", families: "Keluarga", individuals: "Perorangan" },
  nl: { decks: "Presentaties:", schools: "Scholen", families: "Gezinnen", individuals: "Particulieren" },
  el: { decks: "Παρουσιάσεις:", schools: "Σχολεία", families: "Οικογένειες", individuals: "Ιδιώτες" },
  zu: { decks: "Izethulo:", schools: "Izikole", families: "Imindeni", individuals: "Abantu ngabanye" },
  xh: { decks: "Imiboniso:", schools: "Izikolo", families: "Iintsapho", individuals: "Abantu ngabanye" },
  nso: { decks: "Dipukwana:", schools: "Dikolo", families: "Malapa", individuals: "Motho ka noši" },
  tn: { decks: "Dipontsho:", schools: "Dikolo", families: "Malapa", individuals: "Batho ka bonosi" },
  st: { decks: "Ditlhahiso:", schools: "Dikolo", families: "Malapa", individuals: "Batho ka bomong" },
  ts: { decks: "Tiphrezentexini:", schools: "Swikolo", families: "Mindyangu", individuals: "Munhu hi yexe" },
  ss: { decks: "Tetfulo:", schools: "Tikolwa", families: "Imindeni", individuals: "Bantfu ngamunye" },
  ve: { decks: "Phurezenteishini:", schools: "Zwikolo", families: "Miṱa", individuals: "Vhathu nga vhoṱhe" },
  nr: { decks: "Iinethulo:", schools: "Schools", families: "Imindeni", individuals: "Abantu ngamunye" },
  vi: { decks: "Bài thuyết trình:", schools: "Trường học", families: "Gia đình", individuals: "Cá nhân" },
  fil: { decks: "Mga presentasyon:", schools: "Mga paaralan", families: "Mga pamilya", individuals: "Mga indibidwal" },
  af: { decks: "Aanbiedings:", schools: "Skole", families: "Gesinne", individuals: "Individue" },
  sw: { decks: "Mawasilisho:", schools: "Shule", families: "Familia", individuals: "Watu binafsi" },
  "zh-CN": { decks: "演示文稿：", schools: "学校", families: "家庭", individuals: "个人" },
  "zh-TW": { decks: "簡報：", schools: "學校", families: "家庭", individuals: "個人" },
  ko: { decks: "소개 자료:", schools: "학교", families: "가족", individuals: "개인" },
  th: { decks: "งานนำเสนอ:", schools: "โรงเรียน", families: "ครอบครัว", individuals: "บุคคลทั่วไป" },
  bn: { decks: "উপস্থাপনা:", schools: "স্কুল", families: "পরিবার", individuals: "ব্যক্তিগত" },
  da: { decks: "Præsentationer:", schools: "Skoler", families: "Familier", individuals: "Privatpersoner" },
  hu: { decks: "Bemutatók:", schools: "Iskolák", families: "Családok", individuals: "Magánszemélyek" },
};
function footerDeck(lang: string, key: DeckKey): string {
  return (FOOTER_DECK_COPY[lang] ?? FOOTER_DECK_COPY.en)[key];
}

function LangSwitch() {
  const { lang, setLang } = useLang();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const active = LANGS.find((l) => l.code === lang) ?? LANGS[0];
  return (
    <div ref={wrapRef} className="wb-lang-chip-wrap">
      <button
        type="button"
        className="wb-lang-chip"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18" />
        </svg>
        {active.label}
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <ul className="wb-lang-menu" role="listbox">
          <LangSearchList lang={lang} onPick={(c) => { setLang(c); setOpen(false); }} onClose={() => setOpen(false)}>
          {(langRows) => langRows.map((l) => (
            <li key={l.code}>
              <button
                type="button"
                role="option"
                aria-selected={l.code === lang}
                className={l.code === lang ? "is-active" : ""}
                onClick={() => { if (toggleLangGroup(l.code)) return; setLang(l.code); setOpen(false); }}
              >
                <img className="wb-lang-flag" src={`https://flagcdn.com/40x30/${l.flag}.png`} srcSet={`https://flagcdn.com/80x60/${l.flag}.png 2x`} width="20" height="15" alt="" loading="lazy" /><span style={{ display: "inline-flex", flexDirection: "column", lineHeight: 1.2, verticalAlign: "middle" }}><span>{langNameIn(l.code, lang)}</span>{langNameIn(l.code, lang) !== l.label && <span dir={l.dir} style={{ fontSize: 11, opacity: 0.5, unicodeBidi: "isolate" }}>{l.label}</span>}</span>
              </button>
            </li>
          ))}
          </LangSearchList>
        </ul>
      )}
    </div>
  );
}

const COPY: Record<
  string,
  {
    tagline: string;
    placeholder: string;
    tryLabel: string;
    signin: string;
    pricing: string;
    search: string;
    features: string;
    addSentence: string;
    sentencePlaceholder: string;
    optional: string;
    founderNote: string;
    founderSign: string;
  }
> = {
  uk: { tagline: "Розумій слова до кінця", placeholder: "Введіть слово", tryLabel: "Спробувати", signin: "Увійти", pricing: "Ціни", search: "Пошук", features: "Можливості", addSentence: "Додайте речення, у якому вживається слово, щоб отримати одне точне визначення", sentencePlaceholder: "(Необовʼязково) Введіть речення, у якому вживається слово, щоб отримати одне точне визначення", optional: "Необовʼязково", founderNote: "Щоразу, коли щось не сходиться, на шляху стоїть одне слово. Впіймай його, і все відкриється.", founderSign: "Ґаді, засновник Gadit" },
  tr: { tagline: "Kelimeleri sonuna kadar anla", placeholder: "Bir kelime yaz", tryLabel: "Dene", signin: "Giriş yap", pricing: "Fiyatlar", search: "Ara", features: "Özellikler", addSentence: "Tek ve kesin bir tanım almak için kelimenin geçtiği cümleyi ekle", sentencePlaceholder: "(İsteğe bağlı) Tek ve kesin bir tanım almak için kelimenin geçtiği cümleyi yaz", optional: "İsteğe bağlı", founderNote: "Bir şey her oturmadığında, yolda duran tek bir kelime vardır. Onu yakala, her şey açılsın.", founderSign: "Gadi, Gadit'in kurucusu" },
  pl: { tagline: "Zrozum słowa do końca", placeholder: "Wpisz słowo", tryLabel: "Wypróbuj", signin: "Zaloguj się", pricing: "Cennik", search: "Szukaj", features: "Funkcje", addSentence: "Dodaj zdanie, w którym występuje słowo, aby otrzymać jedną precyzyjną definicję", sentencePlaceholder: "(Opcjonalnie) Wpisz zdanie, w którym występuje słowo, aby otrzymać jedną precyzyjną definicję", optional: "Opcjonalnie", founderNote: "Za każdym razem, gdy coś nie zaskakuje, na drodze stoi jedno słowo. Złap je, a wszystko się otworzy.", founderSign: "Gadi, założyciel Gadit" },
  fa: { tagline: "کلمه‌ها را تا آخر بفهم", placeholder: "یک کلمه بنویس", tryLabel: "امتحان", signin: "ورود", pricing: "قیمت‌ها", search: "جستجو", features: "امکانات", addSentence: "جمله‌ای که کلمه در آن آمده را اضافه کن تا یک تعریف دقیق بگیری", sentencePlaceholder: "(اختیاری) جمله‌ای که کلمه در آن آمده را بنویس تا یک تعریف دقیق بگیری", optional: "اختیاری", founderNote: "هر بار که چیزی جا نمی‌افتد، یک کلمه سر راه است. آن را بگیر، و همه چیز باز می‌شود.", founderSign: "گادی، بنیان‌گذار Gadit" },
  id: { tagline: "Pahami kata sampai tuntas", placeholder: "Ketik sebuah kata", tryLabel: "Coba", signin: "Masuk", pricing: "Harga", search: "Cari", features: "Fitur", addSentence: "Tambahkan kalimat tempat kata itu muncul untuk mendapatkan satu definisi yang tepat", sentencePlaceholder: "(Opsional) Ketik kalimat tempat kata itu muncul untuk mendapatkan satu definisi yang tepat", optional: "Opsional", founderNote: "Setiap kali sesuatu terasa tidak masuk, ada satu kata yang menghalangi. Tangkap kata itu, dan semuanya terbuka.", founderSign: "Gadi, pendiri Gadit" },
  nl: { tagline: "Begrijp woorden tot het einde", placeholder: "Typ een woord", tryLabel: "Probeer", signin: "Inloggen", pricing: "Prijzen", search: "Zoeken", features: "Functies", addSentence: "Voeg de zin toe waarin het woord voorkomt voor een precieze definitie", sentencePlaceholder: "(Optioneel) Typ de zin waarin het woord voorkomt voor een precieze definitie", optional: "Optioneel", founderNote: "Elke keer dat iets niet klikt, staat er een woord in de weg. Vang het, en alles gaat open.", founderSign: "Gadi, oprichter van Gadit" },
  he: { tagline: "להבין כל מילה עד הסוף", placeholder: "הקלידו מילה",       tryLabel: "לדוגמה", signin: "התחברות",     pricing: "תמחור", search: "חיפוש", features: "פיצ'רים", addSentence: "הוסיפו את המשפט שבו מופיעה המילה כדי לקבל הגדרה אחת מדויקת", sentencePlaceholder: "(אופציונלי) הקלידו את המשפט שבו מופיעה המילה כדי לקבל הגדרה אחת מדויקת", optional: "אופציונלי", founderNote: "בכל פעם שמשהו לא ברור, יש שם מילה אחת. תפסת אותה, הבנת הכל.", founderSign: "גדי, מייסד Gadit" },
  en: { tagline: "Understand every word, all the way", placeholder: "Type a word", tryLabel: "Try", signin: "Sign in", pricing: "Pricing", search: "Search", features: "Features", addSentence: "Add the sentence where the word appears to get one precise definition", sentencePlaceholder: "(Optional) Type the sentence where the word appears to get one precise definition", optional: "Optional", founderNote: "Every time something doesn't click, there's one word in the way. Catch it, and everything opens.", founderSign: "Gadi, founder of Gadit" },
  zu: { tagline: "Qonda amagama kuze kube sekugcineni", placeholder: "Bhala igama", tryLabel: "Zama", signin: "Ngena", pricing: "Amanani", search: "Sesha", features: "Izici", addSentence: "Faka umusho lapho igama livela khona ukuthola incazelo eyodwa enembayo", sentencePlaceholder: "(Okukhethwayo) Bhala umusho lapho igama livela khona ukuthola incazelo eyodwa enembayo", optional: "Okukhethwayo", founderNote: "Njalo lapho okuthile kunganamathiseli, kukhona igama elilodwa endleleni. Libambe, futhi konke kuvuleke.", founderSign: "UGadi, umsunguli weGadit" },
  xh: { tagline: "Qonda amagama ukuya esiphelweni", placeholder: "Chwetheza igama", tryLabel: "Zama", signin: "Ngena", pricing: "Amaxabiso", search: "Khangela", features: "Iimpawu", addSentence: "Yongeza isivakalisi elivela kuso igama ukuze ufumane intsingiselo enye echanekileyo", sentencePlaceholder: "(Akunyanzelekanga) Chwetheza isivakalisi elivela kuso igama ukuze ufumane intsingiselo enye echanekileyo", optional: "Akunyanzelekanga", founderNote: "Qho xa kukho into engaqondakaliyo, kukho igama elinye elivalayo. Libambe, kwaye yonke into iyavuleka.", founderSign: "Gadi, umseki we-Gadit" },
  nso: { tagline: "Kwešiša mantšu go fihla mafelelong", placeholder: "Tlanya lentšu", tryLabel: "Leka", signin: "Tsena", pricing: "Ditheko", search: "Nyaka", features: "Dikarolo", addSentence: "Oketša lefoko leo lentšu le tšwelelago go lona gore o hwetše tlhalošo e tee ye e nepagetšego", sentencePlaceholder: "(Ga go gapeletšwe) Tlanya lefoko leo lentšu le tšwelelago go lona gore o hwetše tlhalošo e tee ye e nepagetšego", optional: "Ga go gapeletšwe", founderNote: "Nako le nako ge se sengwe se sa kwagale, go na le lentšu le tee leo le thibelago. Le swara, gomme tšohle di a bulega.", founderSign: "Gadi, mothei wa Gadit" },
  tn: { tagline: "Tlhaloganya mafoko go fitlha kwa bofelong", placeholder: "Kwala lefoko", tryLabel: "Leka", signin: "Tsena", pricing: "Ditlhwatlhwa", search: "Batla", features: "Dintlha", addSentence: "Tsenya polelo e lefoko le leng mo go yone go bona tlhaloso e le nngwe e e tlhomameng", sentencePlaceholder: "(Ga go patelediwe) Kwala polelo e lefoko le leng mo go yone go bona tlhaloso e le nngwe e e tlhomameng", optional: "Ga go patelediwe", founderNote: "Nako nngwe le nngwe fa sengwe se sa tlhaloganyesege, go na le lefoko le le lengwe le le kgoreletsang. Le tshware, mme sengwe le sengwe se a bulega.", founderSign: "Gadi, mothei wa Gadit" },
  st: { tagline: "Utlwisisa mantswe ho fihlela qetellong", placeholder: "Ngola lentswe", tryLabel: "Leka", signin: "Kena", pricing: "Ditheko", search: "Batla", features: "Dikarolo", addSentence: "Eketsa polelo eo lentswe le hlahang ho yona hore o fumane tlhaloso e le nngwe e nepahetseng", sentencePlaceholder: "(Ha ho qobellwe) Ngola polelo eo lentswe le hlahang ho yona hore o fumane tlhaloso e le nngwe e nepahetseng", optional: "Ha ho qobellwe", founderNote: "Nako le nako ha ho hong ho sa utlwahale, ho na le lentswe le le leng le kenang tseleng. Le tshware, mme tsohle di a buleha.", founderSign: "Gadi, mothehi wa Gadit" },
  ts: { tagline: "Twisisa marito ku fikela emakumu", placeholder: "Tsala rito", tryLabel: "Ringeta", signin: "Nghena", pricing: "Minxavo", search: "Lava", features: "Swihlawulekisi", addSentence: "Engetela xivulwa lexi rito ri kumekaka eka xona leswaku u kuma nhlamuselo yin'we leyi kongomeke", sentencePlaceholder: "(A swi boheki) Tsala xivulwa lexi rito ri kumekaka eka xona leswaku u kuma nhlamuselo yin'we leyi kongomeke", optional: "A swi boheki", founderNote: "Nkarhi wun'wana na wun'wana loko swin'wana swi nga twali, ku na rito rin'we leri sivelaka. Ri khome, kutani hinkwaswo swa pfuleka.", founderSign: "Gadi, musunguri wa Gadit" },
  ss: { tagline: "Condza emagama kuze kube sekugcineni", placeholder: "Bhala ligama", tryLabel: "Zama", signin: "Ngena", pricing: "Emanani", search: "Sesha", features: "Lokukhona", addSentence: "Engeta umusho lelivela kuwo ligama kute utfole inchazelo yinye lecondzile", sentencePlaceholder: "(Uma utsandza) Bhala umusho lelivela kuwo ligama kute utfole inchazelo yinye lecondzile", optional: "Uma utsandza", founderNote: "Njalo nakukhona lokungacondzakali, kukhona ligama linye lelivimbako. Libambe, futsi konkhe kuyavuleka.", founderSign: "Gadi, umsunguli we-Gadit" },
  ve: { tagline: "Pfesesani maipfi u swika magumoni", placeholder: "Ṅwalani ipfi", tryLabel: "Lingedzani", signin: "Dzhenani", pricing: "Mitengo", search: "Ṱoḓani", features: "Zwine ya ita", addSentence: "Engedzani mutaladzi une ipfi ḽa wanala khawo uri ni wane ṱhalutshedzo ithihi yone-yone", sentencePlaceholder: "(A zwi kombetshedzwi) Ṅwalani mutaladzi une ipfi ḽa wanala khawo uri ni wane ṱhalutshedzo ithihi yone-yone", optional: "A zwi kombetshedzwi", founderNote: "Tshifhinga tshiṅwe na tshiṅwe musi zwiṅwe zwi sa pfesesei, hu na ipfi ḽithihi ḽine ḽa thivhela. Ḽi fareni, zwoṱhe zwi a vulea.", founderSign: "Gadi, muthomi wa Gadit" },
  nr: { tagline: "Zwisisa amezwi bekube sekupheleni", placeholder: "Tlola ilizwi", tryLabel: "Linga", signin: "Ngena", pricing: "Amanani", search: "Funa", features: "Iinzuzo", addSentence: "Faka umutjho ilizwi elivela kiwo bona uthole ihlathululo eqondileko", sentencePlaceholder: "(Akukateleleki) Tlola umutjho ilizwi elivela kiwo bona uthole ihlathululo eqondileko", optional: "Akukateleleki", founderNote: "Qobe lokha okuthileko kungazwisiseki, kunelizwi linye elivimbako. Libambe, begodu koke kuyavuleka.", founderSign: "Gadi, umsunguli we-Gadit" },
  el: { tagline: "Κατάλαβε τις λέξεις μέχρι το τέλος", placeholder: "Γράψε μια λέξη", tryLabel: "Δοκίμασε", signin: "Σύνδεση", pricing: "Τιμές", search: "Αναζήτηση", features: "Δυνατότητες", addSentence: "Πρόσθεσε την πρόταση όπου εμφανίζεται η λέξη για να πάρεις έναν ακριβή ορισμό", sentencePlaceholder: "(Προαιρετικό) Γράψε την πρόταση όπου εμφανίζεται η λέξη για να πάρεις έναν ακριβή ορισμό", optional: "Προαιρετικό", founderNote: "Κάθε φορά που κάτι δεν κουμπώνει, υπάρχει μία λέξη στη μέση. Πιάσε την, και όλα ανοίγουν.", founderSign: "Ο Γκάντι, ιδρυτής του Gadit" },
  ar: { tagline: "افهم الكلمات حتى النهاية", placeholder: "اكتب كلمة",     tryLabel: "جرّب", signin: "تسجيل دخول",  pricing: "الأسعار", search: "بحث", features: "المزايا", addSentence: "أضف الجملة التي تظهر فيها الكلمة للحصول على تعريف واحد دقيق", sentencePlaceholder: "(اختياري) اكتب الجملة التي تظهر فيها الكلمة للحصول على تعريف واحد دقيق", optional: "اختياري", founderNote: "في كل مرة لا يتضح فيها شيء، هناك كلمة واحدة في الطريق. التقطها، وكل شيء ينفتح.", founderSign: "غادي، مؤسس Gadit" },
  ru: { tagline: "Понять слова до конца",   placeholder: "Введите слово", tryLabel: "Пример", signin: "Войти",     pricing: "Цены", search: "Поиск", features: "Возможности", addSentence: "Добавьте предложение со словом, чтобы получить одно точное определение", sentencePlaceholder: "(Необязательно) Введите предложение со словом, чтобы получить одно точное определение", optional: "Необязательно", founderNote: "Каждый раз, когда что-то не складывается, на пути есть одно слово. Найди его, и всё открывается.", founderSign: "Гади, основатель Gadit" },
  es: { tagline: "Entender palabras hasta el final", placeholder: "Escribe una palabra", tryLabel: "Prueba", signin: "Iniciar sesión", pricing: "Precios", search: "Búsqueda", features: "Funciones", addSentence: "Añade la frase donde aparece la palabra para obtener una definición precisa", sentencePlaceholder: "(Opcional) Escribe la frase donde aparece la palabra para obtener una definición precisa", optional: "Opcional", founderNote: "Cada vez que algo no encaja, hay una palabra en el camino. Atrápala, y todo se abre.", founderSign: "Gadi, fundador de Gadit" },
  pt: { tagline: "Entender palavras até o fim", placeholder: "Escreva uma palavra", tryLabel: "Exemplo", signin: "Entrar", pricing: "Preços", search: "Buscar", features: "Recursos", addSentence: "Adicione a frase onde a palavra aparece para obter uma definição precisa", sentencePlaceholder: "(Opcional) Escreva a frase onde a palavra aparece para obter uma definição precisa", optional: "Opcional", founderNote: "Toda vez que algo não faz sentido, há uma palavra no caminho. Pegue-a, e tudo se abre.", founderSign: "Gadi, fundador do Gadit" },
  fr: { tagline: "Comprendre les mots jusqu'au bout", placeholder: "Tapez un mot", tryLabel: "Essayez", signin: "Connexion", pricing: "Tarifs", search: "Recherche", features: "Fonctionnalités", addSentence: "Ajoutez la phrase où le mot apparaît pour obtenir une définition précise", sentencePlaceholder: "(Optionnel) Tapez la phrase où le mot apparaît pour obtenir une définition précise", optional: "Optionnel", founderNote: "Chaque fois que quelque chose ne tilte pas, il y a un mot sur le chemin. Saisissez-le, et tout s'ouvre.", founderSign: "Gadi, fondateur de Gadit" },
  de: { tagline: "Wörter bis zum Ende verstehen", placeholder: "Wort eingeben", tryLabel: "Beispiel", signin: "Anmelden", pricing: "Preise", search: "Suche", features: "Funktionen", addSentence: "Füge den Satz hinzu, in dem das Wort vorkommt, um eine genaue Definition zu erhalten", sentencePlaceholder: "(Optional) Tippe den Satz ein, in dem das Wort vorkommt, um eine genaue Definition zu erhalten", optional: "Optional", founderNote: "Jedes Mal, wenn etwas nicht klickt, steht ein Wort im Weg. Fang es ein, und alles öffnet sich.", founderSign: "Gadi, Gründer von Gadit" },
  cs: { tagline: "Pochopit slova až do konce", placeholder: "Napiš slovo", tryLabel: "Příklad", signin: "Přihlásit se", pricing: "Ceník", search: "Hledat", features: "Funkce", addSentence: "Přidej větu, ve které se slovo objevuje, abys získal přesnou definici", sentencePlaceholder: "(Volitelné) Napiš větu, ve které se slovo objevuje, abys získal jednu přesnou definici", optional: "Volitelné", founderNote: "Pokaždé, když něco nedává smysl, je v cestě jedno slovo. Zachyť ho, a všechno se otevře.", founderSign: "Gadi, zakladatel Gaditu" },
  sk: { tagline: "Pochopiť slová až do konca", placeholder: "Napíš slovo", tryLabel: "Príklad", signin: "Prihlásiť sa", pricing: "Cenník", search: "Hľadať", features: "Funkcie", addSentence: "Pridaj vetu, v ktorej sa slovo nachádza, aby si získal presnú definíciu", sentencePlaceholder: "(Voliteľné) Napíš vetu, v ktorej sa slovo nachádza, aby si získal jednu presnú definíciu", optional: "Voliteľné", founderNote: "Zakaždým, keď niečo nedáva zmysel, stojí v ceste jedno slovo. Zachyť ho, a všetko sa otvorí.", founderSign: "Gadi, zakladateľ Gaditu" },
  it: { tagline: "Capire le parole fino in fondo", placeholder: "Scrivi una parola", tryLabel: "Prova", signin: "Accedi", pricing: "Prezzi", search: "Cerca", features: "Funzionalità", addSentence: "Aggiungi la frase in cui appare la parola per ottenere una definizione precisa", sentencePlaceholder: "(Opzionale) Scrivi la frase in cui appare la parola per ottenere una definizione precisa", optional: "Opzionale", founderNote: "Ogni volta che qualcosa non torna, c'è una parola sulla strada. Coglila, e tutto si apre.", founderSign: "Gadi, fondatore di Gadit" },
  ja: { tagline: "言葉を最後まで理解する", placeholder: "単語を入力", tryLabel: "例", signin: "ログイン", pricing: "料金", search: "検索", features: "機能", addSentence: "単語が出てくる文を追加すると、ぴったりの意味が一つだけ表示されます", sentencePlaceholder: "（任意）単語が出てくる文を入力すると、ぴったりの意味が一つだけ表示されます", optional: "任意", founderNote: "何かがしっくりこないとき、必ず一つの言葉が間にある。それを掴めば、すべてが開く。", founderSign: "ガディ、Gadit 創業者" },
  hi: { tagline: "शब्दों को पूरी तरह समझें", placeholder: "कोई शब्द लिखें", tryLabel: "आज़माएँ", signin: "साइन इन", pricing: "क़ीमत", search: "खोज", features: "सुविधाएँ", addSentence: "वह वाक्य जोड़ें जिसमें शब्द आया है, सटीक एक परिभाषा मिलेगी", sentencePlaceholder: "(वैकल्पिक) वह वाक्य लिखें जिसमें शब्द आया है, सटीक एक परिभाषा मिलेगी", optional: "वैकल्पिक", founderNote: "जब भी कुछ क्लिक नहीं करता, बीच में एक शब्द होता है। उसे पकड़ लो, सब खुल जाता है।", founderSign: "गादी, Gadit के संस्थापक" },
  am: { tagline: "ቃላትን እስከ መጨረሻው መረዳት", placeholder: "ቃል ይጻፉ", tryLabel: "ይሞክሩ", signin: "ይግቡ", pricing: "ዋጋዎች", search: "ፍለጋ", features: "ባህሪያት", addSentence: "ቃሉ የሚገኝበትን ዓረፍተ ነገር ያክሉ፣ አንድ ትክክለኛ ትርጉም ያገኛሉ", sentencePlaceholder: "(አማራጭ) ቃሉ የሚገኝበትን ዓረፍተ ነገር ይጻፉ፣ አንድ ትክክለኛ ትርጉም ያገኛሉ", optional: "አማራጭ", founderNote: "አንድ ነገር ግልጽ ባልሆነ ቁጥር በመንገዱ ላይ አንድ ቃል አለ። ያዙት፣ ሁሉም ነገር ይከፈታል።", founderSign: "ጋዲ፣ የGadit መስራች" },
  vi: {"tagline":"Hiểu từ ngữ đến tận cùng","placeholder":"Nhập một từ","tryLabel":"Thử","signin":"Đăng nhập","pricing":"Bảng giá","search":"Tìm kiếm","features":"Tính năng","addSentence":"Thêm câu chứa từ đó để nhận một định nghĩa chính xác","sentencePlaceholder":"(Tùy chọn) Nhập câu chứa từ đó để nhận một định nghĩa chính xác","optional":"Tùy chọn","founderNote":"Mỗi khi có điều gì đó không thông, luôn có một từ cản đường. Nắm được nó, mọi thứ sẽ mở ra.","founderSign":"Gadi, người sáng lập Gadit"},
  fil: {"tagline":"Unawain ang mga salita hanggang dulo","placeholder":"Mag-type ng salita","tryLabel":"Subukan","signin":"Mag-sign in","pricing":"Presyo","search":"Maghanap","features":"Mga feature","addSentence":"Idagdag ang pangungusap kung saan lumalabas ang salita para makakuha ng isang tiyak na kahulugan","sentencePlaceholder":"(Opsyonal) I-type ang pangungusap kung saan lumalabas ang salita para makakuha ng isang tiyak na kahulugan","optional":"Opsyonal","founderNote":"Sa tuwing may hindi maintindihan, may isang salitang humaharang. Mahuli mo lang ito, at magbubukas ang lahat.","founderSign":"Si Gadi, tagapagtatag ng Gadit"},
  af: {"tagline":"Verstaan woorde tot op die einde","placeholder":"Tik 'n woord","tryLabel":"Probeer","signin":"Meld aan","pricing":"Pryse","search":"Soek","features":"Kenmerke","addSentence":"Voeg die sin by waar die woord voorkom om een presiese definisie te kry","sentencePlaceholder":"(Opsioneel) Tik die sin waar die woord voorkom om een presiese definisie te kry","optional":"Opsioneel","founderNote":"Elke keer as iets nie klik nie, staan daar een woord in die pad. Vang dit, en alles maak oop.","founderSign":"Gadi, stigter van Gadit"},
  sw: {"tagline":"Elewa maneno hadi mwisho","placeholder":"Andika neno","tryLabel":"Jaribu","signin":"Ingia","pricing":"Bei","search":"Tafuta","features":"Vipengele","addSentence":"Ongeza sentensi ambapo neno linapatikana ili upate maana moja sahihi","sentencePlaceholder":"(Si lazima) Andika sentensi ambapo neno linapatikana ili upate maana moja sahihi","optional":"Si lazima","founderNote":"Kila mara jambo linaposhindwa kueleweka, kuna neno moja linalozuia. Likamate, na kila kitu kitafunguka.","founderSign":"Gadi, mwanzilishi wa Gadit"},
  "zh-CN": {"tagline":"把每个词彻底读懂","placeholder":"输入一个词","tryLabel":"试试","signin":"登录","pricing":"定价","search":"搜索","features":"功能","addSentence":"添加这个词所在的句子，获得一个精准的释义","sentencePlaceholder":"（可选）输入这个词所在的句子，获得一个精准的释义","optional":"可选","founderNote":"每当有什么读不通的时候，总有一个词挡在中间。抓住它，一切就豁然开朗。","founderSign":"Gadi，Gadit 创始人"},
  "zh-TW": {"tagline":"把每個詞徹底讀懂","placeholder":"輸入一個詞","tryLabel":"試試","signin":"登入","pricing":"定價","search":"搜尋","features":"功能","addSentence":"加入這個詞所在的句子，獲得一個精準的釋義","sentencePlaceholder":"（選填）輸入這個詞所在的句子，獲得一個精準的釋義","optional":"選填","founderNote":"每當有什麼讀不通的時候，總有一個詞擋在中間。抓住它，一切就豁然開朗。","founderSign":"Gadi，Gadit 創辦人"},
  ko: {"tagline":"단어를 끝까지 이해하기","placeholder":"단어를 입력하세요","tryLabel":"예시","signin":"로그인","pricing":"요금제","search":"검색","features":"기능","addSentence":"단어가 나오는 문장을 추가하면 정확한 뜻 하나를 알려드립니다","sentencePlaceholder":"(선택) 단어가 나오는 문장을 입력하면 정확한 뜻 하나를 알려드립니다","optional":"선택","founderNote":"무언가 이해되지 않을 때는 늘 가로막는 단어 하나가 있습니다. 그 단어를 붙잡으면 모든 것이 열립니다.","founderSign":"Gadit 창립자, 가디"},
  th: {"tagline":"เข้าใจทุกคำจนถึงที่สุด","placeholder":"พิมพ์คำ","tryLabel":"ลองดู","signin":"เข้าสู่ระบบ","pricing":"ราคา","search":"ค้นหา","features":"ฟีเจอร์","addSentence":"เพิ่มประโยคที่มีคำนั้นอยู่ เพื่อรับความหมายที่ตรงที่สุดเพียงหนึ่งเดียว","sentencePlaceholder":"(ไม่บังคับ) พิมพ์ประโยคที่มีคำนั้นอยู่ เพื่อรับความหมายที่ตรงที่สุดเพียงหนึ่งเดียว","optional":"ไม่บังคับ","founderNote":"ทุกครั้งที่มีอะไรไม่เข้าใจ มักมีคำหนึ่งขวางอยู่ จับคำนั้นให้ได้ แล้วทุกอย่างจะเปิดออก","founderSign":"กาดี ผู้ก่อตั้ง Gadit"},
  bn: {"tagline":"প্রতিটি শব্দ শেষ পর্যন্ত বুঝুন","placeholder":"একটি শব্দ লিখুন","tryLabel":"চেষ্টা করুন","signin":"সাইন ইন","pricing":"মূল্য","search":"খুঁজুন","features":"বৈশিষ্ট্য","addSentence":"শব্দটি যে বাক্যে আছে সেটি যোগ করুন, একটি নির্ভুল অর্থ পেতে","sentencePlaceholder":"(ঐচ্ছিক) শব্দটি যে বাক্যে আছে সেটি লিখুন, একটি নির্ভুল অর্থ পেতে","optional":"ঐচ্ছিক","founderNote":"যখনই কিছু বোঝা যায় না, তখন একটি শব্দ পথ আটকে থাকে। সেটি ধরতে পারলেই সব খুলে যায়।","founderSign":"গাদি, Gadit-এর প্রতিষ্ঠাতা"},
  da: {"tagline":"Forstå ord helt til bunds","placeholder":"Skriv et ord","tryLabel":"Prøv","signin":"Log ind","pricing":"Priser","search":"Søg","features":"Funktioner","addSentence":"Tilføj sætningen, hvor ordet optræder, for at få én præcis betydning","sentencePlaceholder":"(Valgfrit) Skriv sætningen, hvor ordet optræder, for at få én præcis betydning","optional":"Valgfrit","founderNote":"Hver gang noget ikke giver mening, står der ét ord i vejen. Fang det, og alt åbner sig.","founderSign":"Gadi, grundlægger af Gadit"},
  hu: {"tagline":"Értsd meg a szavakat, a végükig","placeholder":"Írj be egy szót","tryLabel":"Kipróbálás","signin":"Bejelentkezés","pricing":"Árak","search":"Keresés","features":"Funkciók","addSentence":"Add meg a mondatot, amelyben a szó szerepel, hogy egyetlen pontos jelentést kapj","sentencePlaceholder":"(Nem kötelező) Írd be a mondatot, amelyben a szó szerepel, hogy egyetlen pontos jelentést kapj","optional":"Nem kötelező","founderNote":"Valahányszor valami nem áll össze, mindig egyetlen szó áll az útban. Kapd el, és minden megnyílik.","founderSign":"Gadi, a Gadit alapítója"},
};

function SearchIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4-4" />
    </svg>
  );
}

export function HomePage() {
  const { lang, dir, setLang } = useLang();
  const { user, loading: authLoading, plan, schoolId, promptLogin, familyRole, familyId } = useAuth();
  // Opened from an app or a home-screen icon (Play, iPhone app, saved web app):
  // a child's device usually lands here signed out, so the "enter a code from
  // a parent" entry is shown big under the search (Gadi 2026-10-25, Shani).
  const [appMode, setAppMode] = useState(false);
  useEffect(() => {
    try {
      const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
      setAppMode(Boolean(standalone || isPlayModeClient() || isIosApp()));
    } catch { /* keep false */ }
  }, []);
  const router = useRouter();
  const href = useHref();
  const [query, setQuery] = useState("");
  const [sentence, setSentence] = useState("");
  const [upgradeTrigger, setUpgradeTrigger] = useState<UpgradeTrigger | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const c = COPY[lang] ?? COPY.en;

  // Kids gamification on the child's landing page — the first thing they
  // see when they open their profile (Gadi 2026-08-12). Kid profiles only;
  // fetches the notebook's addedAt dates to drive streak/goal/rank.
  const [kidDates, setKidDates] = useState<string[] | null>(null);
  useEffect(() => {
    if (familyRole !== "kid" || !user) { setKidDates(null); return; }
    let cancelled = false;
    (async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch("/api/notebook", { headers: { Authorization: `Bearer ${idToken}` } });
        if (!res.ok) return;
        const data = (await res.json()) as { items?: Array<{ addedAt?: string }> };
        const items = data.items ?? [];
        if (!cancelled) setKidDates(items.map((i) => i.addedAt || "").filter(Boolean));
      } catch { /* gamification is a nice-to-have; stay silent */ }
    })();
    return () => { cancelled = true; };
  }, [familyRole, user]);

  async function getIdToken(): Promise<string | null> {
    if (!user) return null;
    try { return await user.getIdToken(); } catch { return null; }
  }

  function go(word: string, ctxSentence?: string) {
    const trimmed = word.trim();
    if (!trimmed) return;
    const ctx = (ctxSentence ?? sentence).trim();
    const qs = ctx ? `?sentence=${encodeURIComponent(ctx)}` : "";
    router.push(href(wordPath(trimmed, qs)));
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    go(query);
  }

  return (
    <div className={`wordbook wb-shell-page${familyRole === "kid" ? " wb-kid-area" : ""}`} dir={dir}>
      <header className="wb-shell-topbar">
        <Link href={href("/")} className="wb-wordmark" dir="ltr" translate="no">
          Gad<span className="wb-wordmark-it">it</span>
        </Link>
        <ToolKidsToggle />
        <WbShellNav active="home" />
        <div className="wb-shell-actions">
          {familyRole === "kid" && <AppearancePicker scope="kid" />}
          {user && (
            <ShareButton
              url="https://www.gadit.app/"
              title={(APP_SHARE_COPY[lang] ?? APP_SHARE_COPY.en).title}
              text=""
              shareLabel={(APP_SHARE_COPY[lang] ?? APP_SHARE_COPY.en).shareLabel}
              copiedLabel={(APP_SHARE_COPY[lang] ?? APP_SHARE_COPY.en).copiedLabel}
            />
          )}
          <LangSwitch />
          {user ? (
            <WbUserMenu />
          ) : (
            <>
              <StartFreeCTA />
              <button
                type="button"
                className="wb-shell-link"
                onClick={() => promptLogin({ mode: "signin" })}
              >
                {c.signin}
              </button>
            </>
          )}
        </div>
        <div className="wb-shell-mobile-cta">
          <StartFreeCTA />
        </div>
        {/* Mobile identity cluster, sits inline next to the wordmark
            so the share button visually attaches to the Gadit logo
            (Gadi's 2026-06-19 ask: "את הכופתור שיתוף הייתי שם טיפה
            יותר ימינה צמוד לגדית, ללוגו"), and the avatar lives in
            the natural corner exactly like Google's mobile chrome. */}
        {user && (
          <div className="wb-shell-mobile-identity">
            {/* Skin picker on MOBILE for kids — the desktop one lives in
                .wb-shell-actions which is hidden on phones, so a kid on a
                phone had no way to change their skin (Gadi 2026-08-19). */}
            {familyRole === "kid" && <AppearancePicker scope="kid" />}
            <ShareButton
              url="https://www.gadit.app/"
              title={(APP_SHARE_COPY[lang] ?? APP_SHARE_COPY.en).title}
              text=""
              shareLabel={(APP_SHARE_COPY[lang] ?? APP_SHARE_COPY.en).shareLabel}
              copiedLabel={(APP_SHARE_COPY[lang] ?? APP_SHARE_COPY.en).copiedLabel}
            />
            <WbUserMenu />
          </div>
        )}
        <div className="wb-shell-mobile-menu-cluster">
        <WbShellBurger active="home" />
        <LangSwitchMobile />
        </div>
      </header>

      <main className="wb-home-main">
        <div className="wb-home-center">
          <div className="wb-home-logo" translate="no">
            Gad<span className="wb-home-logo-it">it</span>
          </div>
          {/* The page's main heading for search engines (Gadi 2026-11-17, SEO
              audit: the homepage had no h1). Same look: .wb-home-tagline sets
              every size, weight and margin. */}
          <h1 className="wb-home-tagline">{c.tagline}</h1>

          <form className="wb-home-search" onSubmit={onSubmit}>
            <div className="wb-home-search-box">
              {/* Convention layout, LLM Council R3 2026-06-20 ruled
                  4-of-5 that input lives on the START edge (where the
                  caret lands when reading begins) and the magnifier
                  submit lives on the END edge (where the search
                  terminates). The mic is an alternative submit (auto-
                  fires go() on transcription), so it sits adjacent to
                  the magnifier in the END cluster. Kids stays inline
                  between input and the submit cluster — it modifies
                  the lookup the user is about to fire.
                  Pattern matches Google / YouTube / Bing / Wikipedia
                  / Amazon / DuckDuckGo / Spotify / ChatGPT. RTL
                  auto-mirrors via the wordbook[dir] cascade — no
                  manual swap. */}
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={c.placeholder}
                autoFocus
                className="wb-home-search-input"
                aria-label={c.placeholder}
                enterKeyHint="search"
                onKeyDown={(e) => {
                  // The tablet keyboard's action key: with a second field in the
                  // form it would only jump to that field, so search explicitly.
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
              />
              <div className="wb-home-search-mic">
                <VoiceInput
                  uiLang={lang}
                  getIdToken={getIdToken}
                  onResult={(text) => {
                    setQuery(text);
                    go(text);
                  }}
                  enabled={plan === "clear" || plan === "deep"}
                  title={v2(lang, "voiceInputTitle")}
                  size="sm"
                />
              </div>
              <button
                type="submit"
                className="wb-home-search-submit"
                aria-label={c.search}
                title={c.search}
                onClick={(e) => {
                  // iOS Safari fallback. When the keyboard is open and
                  // the user taps the round submit button, iOS sometimes
                  // routes the touch as a blur on the input instead of
                  // a click on the button, eating the form's onSubmit
                  // entirely. A friend pilot-testing on iPhone reported
                  // typing "Supply", hitting search, and the page going
                  // blank (input cleared, no navigation). By calling
                  // go() directly here we guarantee navigation. The
                  // preventDefault stops a duplicate submission if the
                  // form's onSubmit DOES fire. Keyboard "Go" path stays
                  // unaffected — it bypasses the button entirely.
                  e.preventDefault();
                  go(query);
                }}
              >
                <SearchIcon size={22} />
              </button>
            </div>
            {/* Sentence input, Gadi 2026-06-19 v2: the OPTIONAL cue
                lives INSIDE the field now (prepended to the
                placeholder in parens) so the marker disappears the
                moment the user starts typing — no separate eyebrow
                competing for attention above the field. */}
            <div className="wb-home-sentence-wrap">
              <textarea
                value={sentence}
                onChange={(e) => setSentence(e.target.value)}
                placeholder={c.sentencePlaceholder}
                rows={2}
                className="wb-home-sentence-input"
                aria-label={c.sentencePlaceholder}
              />
            </div>
          </form>

          {!authLoading && !user && appMode && (
            <a href={href("/join")} className="wb-home-join" dir={dir}>
              <span className="wb-home-join-title">{relinkCopy(lang).joinTitle}</span>
              <span className="wb-home-join-btn">{relinkCopy(lang).joinBtn}</span>
            </a>
          )}

          {/* What's new for a child: one card, the newest unseen item (2026-12-15). */}
          {familyRole === "kid" && <NewsCard />}
          {familyRole === "kid" && <WordOfDayCard />}
          {/* Kid's own progress, right under the search — their streak,
              weekly goal and explorer rank the moment they open the app. */}
          {familyRole === "kid" && kidDates && kidDates.length > 0 && (
            <div className="wb-home-game">
              <KidsGameHeader addedAtDates={kidDates} lang={lang} dir={dir} compact />
            </div>
          )}

          {/* New Family owner: first steps (add a child, first word, first
              game, home screen). The card checks owner + plan itself and
              renders nothing for anyone else. */}
          {/* "What's new" for the reading check (23.10 to 6.11, once). */}
          {user && !schoolId && <WhatsNewReadingCheck lang={lang} />}
          {user && familyId === user.uid && !familyRole && !schoolId && (
            <FamilySetupChecklist
              placement="home"
              lang={lang}
              onFirstWord={() => {
                const el = inputRef.current;
                if (!el) return;
                el.scrollIntoView({ behavior: "smooth", block: "center" });
                el.focus();
              }}
            />
          )}
        </div>
      </main>

      <UpgradeModal
        trigger={upgradeTrigger}
        lang={lang as "he" | "en" | "ar" | "ru" | "es" | "pt" | "fr" | "de" | "cs" | "sk" | "it" | "ja"}
        dir={dir}
        onClose={() => setUpgradeTrigger(null)}
      />

      <GadVerbStamp />

      <footer className="wb-home-footer">
        <Link href={href("/pricing")} className="gd-buy">{c.pricing}</Link>
        <span className="gd-buy">·</span>
        <Link href={href("/contact")}>{v2(lang, "footerContact")}</Link>
        <span>·</span>
        <Link href={href("/privacy")}>{v2(lang, "footerPrivacy")}</Link>
        <span>·</span>
        <Link href={href("/terms")}>{v2(lang, "footerTerms")}</Link>
        <TokushohoLink separator />
        {/* Product sales decks (Gadi 2026-08-18), static HTML in /public/decks.
            EN + HE only; other UI languages fall back to the English deck.
            Tagged gd-buy — sales collateral is hidden in the Play app. */}
        <span className="gd-buy">·</span>
        <span className="gd-buy" style={{ opacity: 0.55 }}>{footerDeck(lang, "decks")}</span>
        <a className="gd-buy" href={`/decks/schools-${lang === "he" ? "he" : "en"}.html`} target="_blank" rel="noopener noreferrer">{footerDeck(lang, "schools")}</a>
        <span className="gd-buy">·</span>
        <a className="gd-buy" href={`/decks/families-${lang === "he" ? "he" : "en"}.html`} target="_blank" rel="noopener noreferrer">{footerDeck(lang, "families")}</a>
        <span className="gd-buy">·</span>
        <a className="gd-buy" href={`/decks/individuals-${lang === "he" ? "he" : "en"}.html`} target="_blank" rel="noopener noreferrer">{footerDeck(lang, "individuals")}</a>
      </footer>
    </div>
  );
}
