/**
 * Search-result description of a word page (SEO step 2, wording approved by
 * Gadi 2026-11-15 after the council review).
 *
 * Opens with the form people search, gives the first meaning, ends with what
 * the page really holds. Hebrew pages only; every other language keeps the
 * plain "{word}: {first meaning}" until its wording is approved.
 *
 *   Hebrew word:   "פירוש המילה מרגליות: {meaning} עם דוגמאות ומקור המילה."
 *   many meanings: "פירוש המילה ציר (8 משמעויות): {meaning} עם דוגמאות, ניבים ומקור המילה."
 *   foreign word:  "enhance בעברית: {meaning} עם דוגמאות באנגלית ובעברית."
 *
 * Rules: at most 160 characters; the count comes before the meaning (a
 * searcher of a word with many senses must see at once that the page holds
 * them all); the meaning is cut at the end of a sentence, never the ending;
 * the ending names only what exists on this page.
 */
import { isForeignWord } from "./word-title";

type Meaning = { meaning?: unknown; examples?: unknown; examplesEn?: unknown; idioms?: unknown };
type Result = {
  language?: unknown;
  meanings?: unknown;
  generalIdioms?: unknown;
  etymology?: unknown;
};

const MAX = 160;
const len = (v: unknown) => (Array.isArray(v) ? v.length : 0);

/** The meaning, whole when it fits; else whole sentences; else cut at a comma or a word. */
function fit(text: string, room: number): string {
  const whole = /[.!?]$/.test(text) ? text : `${text}.`;
  if (whole.length <= room) return whole;
  const sentences = whole.match(/[^.!?]+[.!?]+/g) ?? [whole];
  let out = "";
  for (const s of sentences) {
    const next = (out ? `${out} ` : "") + s.trim();
    if (next.length > room) break;
    out = next;
  }
  if (out) return out;
  const head = whole.slice(0, room - 1);
  const comma = head.lastIndexOf(", ");
  if (comma > room * 0.5) return `${head.slice(0, comma)}.`;
  const space = head.lastIndexOf(" ");
  return `${head.slice(0, space > 0 ? space : head.length)}…`;
}

export function wordDescription(lang: string, word: string, result: Result | null): string | null {
  if (lang !== "he" || !result) return null;
  const meanings = (Array.isArray(result.meanings) ? result.meanings : []) as Meaning[];
  const first = typeof meanings[0]?.meaning === "string" ? meanings[0].meaning.trim() : "";
  if (!first) return null;

  const foreign = isForeignWord(lang, result);
  const n = meanings.length;
  const count = n >= 3 ? ` (${n} משמעויות)` : n === 2 ? " (שתי משמעויות)" : "";
  const prefix = foreign
    ? `${word} בעברית${count}: `
    : `${/\s/.test(word) ? "פירוש הביטוי" : "פירוש המילה"} ${word}${count}: `;

  // The ending: only what this page shows.
  const hasExamples = meanings.some((m) => len(m.examples) > 0);
  const hasEnglish =
    foreign &&
    typeof result.language === "string" &&
    result.language.trim().toLowerCase().startsWith("english") &&
    meanings.some((m) => len(m.examplesEn) > 0);
  const hasIdioms = len(result.generalIdioms) > 0 || meanings.some((m) => len(m.idioms) > 0);
  const ety = result.etymology as { historyNote?: unknown; sourceLanguage?: unknown } | null | undefined;
  const hasOrigin = !!ety && [ety.historyNote, ety.sourceLanguage].some((v) => typeof v === "string" && v.trim().length > 0);
  const parts = [
    hasEnglish ? "דוגמאות באנגלית ובעברית" : hasExamples ? "דוגמאות" : "",
    hasIdioms ? "ניבים" : "",
    hasOrigin && !hasEnglish ? "מקור המילה" : "",
  ].filter(Boolean);
  const tail =
    parts.length === 0 ? "" : ` עם ${parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} ו${parts[parts.length - 1]}`}.`;

  return prefix + fit(first, MAX - prefix.length - tail.length) + tail;
}

/* ------------------------------------------------------------------------
 * English, Spanish and Arabic word pages (council round 2, 2026-11-17,
 * Gadi delegated the approval). The Hebrew function above is untouched and
 * must stay byte-identical (its December measurement).
 *
 *   {prefix}{meaning}{separator}{ending}
 *   "Meaning of clay: A natural earthy material that is plastic when wet,
 *    consisting essentially of hydrated silicates of aluminum. With examples
 *    and word origin."
 *   "Significado de easy: algo que no requiere mucho esfuerzo o dificultad
 *    para hacer o entender. Con ejemplos en inglés y en español."
 *
 * Rules: a count only for a word in the page's language and only from 2
 * meanings; the ending names only what the page holds and is never cut;
 * at most 160 characters; the meaning is whole, else whole sentences, else
 * cut at a comma, else at a word with "…".
 * ---------------------------------------------------------------------- */
type IntlCopy = {
  prefix: (w: string, count: string) => string;
  count: (n: number) => string;
  items: { examples: string; idioms: string; origin: string };
  list: (items: string[]) => string;
  bothLanguages?: string;
  /** Punctuation of the language (2026-12-25, the other 37 UI languages).
   *  Every field is optional and defaults to what en/es/ar always used, so
   *  those three stay byte-identical. `stop` ends a sentence and `space`
   *  follows it ("." and " "); `breaks` are the marks that end a sentence
   *  inside the meaning, `ends` those after which no stop is added; `marks`
   *  are the comma-like cut points; `trailing` is stripped from the end of
   *  the meaning; `charCut` cuts at a character (no spaces between words);
   *  `lower` lower-cases the first letter like Spanish. */
  stop?: string;
  space?: string;
  breaks?: RegExp;
  ends?: RegExp;
  marks?: string[];
  trailing?: RegExp;
  charCut?: boolean;
  lower?: boolean;
};

/** "a, b and c" with the language's own comma and "and". */
const join = (it: string[], comma: string, and: string) =>
  it.length === 1 ? it[0] : `${it.slice(0, -1).join(comma)}${and}${it[it.length - 1]}`;

/** Nguni "and/with" (na + izibonelo = nezibonelo): the vowels merge. */
const na = (w: string) => (/^[iI]/.test(w) ? `ne${w.slice(1)}` : /^[uU]/.test(w) ? `no${w.slice(1)}` : /^[aA]/.test(w) ? `na${w.slice(1)}` : `na${w}`);
const nguniList = (lead: string) => (it: string[]) =>
  `${lead} ${it.length === 1 ? it[0] : `${it.slice(0, -1).join(", ")} ${na(it[it.length - 1])}`}.`;

/** Chinese and Japanese punctuation. */
const CJK = {
  stop: "。",
  space: "",
  breaks: /[。？！?!]/,
  ends: /[？！?!]$/,
  marks: ["、", "，", "；", ", ", "; "],
  trailing: /[\s.,;:…。、，；：．]+$/,
  charCut: true,
};
/** Hindi and Bengali: the danda. */
const DANDA = { stop: "।", breaks: /[।?!]/, trailing: /[\s.,;:…।]+$/ };
const INTL: Record<string, IntlCopy> = {
  en: {
    prefix: (w, c) => `Meaning of ${w}${c}: `,
    count: (n) => (n === 2 ? " (two meanings)" : ` (${n} meanings)`),
    items: { examples: "examples", idioms: "idioms", origin: "word origin" },
    list: (it) => `With ${it.length === 1 ? it[0] : `${it.slice(0, -1).join(", ")} and ${it[it.length - 1]}`}.`,
  },
  es: {
    prefix: (w, c) => `Significado de ${w}${c}: `,
    count: (n) => (n === 2 ? " (dos significados)" : ` (${n} significados)`),
    items: { examples: "ejemplos", idioms: "modismos", origin: "el origen de la palabra" },
    list: (it) => `Con ${it.length === 1 ? it[0] : `${it.slice(0, -1).join(", ")} y ${it[it.length - 1]}`}.`,
    bothLanguages: "Con ejemplos en inglés y en español.",
  },
  ar: {
    prefix: (w, c) => `معنى كلمة ${w}${c}: `,
    count: (n) => (n === 2 ? " (معنيان)" : n <= 10 ? ` (${n} معانٍ)` : ` (${n} معنى)`),
    items: { examples: "أمثلة", idioms: "تعابير اصطلاحية", origin: "أصل الكلمة" },
    list: (it) => `مع ${it.join(" و")}.`,
    bothLanguages: "مع أمثلة بالإنجليزية والعربية.",
  },
  // The other 37 UI languages (2026-12-25 language sweep): the same three
  // parts in each language's own search phrase for "meaning of X".
  af: {
    prefix: (w, c) => `Betekenis van ${w}${c}: `,
    count: (n) => (n === 2 ? " (twee betekenisse)" : ` (${n} betekenisse)`),
    items: { examples: "voorbeelde", idioms: "idiome", origin: "die woord se oorsprong" },
    list: (it) => `Met ${join(it, ", ", " en ")}.`,
    bothLanguages: "Met voorbeelde in Engels en in Afrikaans.",
  },
  am: {
    prefix: (w, c) => `የ${w} ትርጉም${c}፦ `,
    count: (n) => (n === 2 ? " (ሁለት ትርጉሞች)" : ` (${n} ትርጉሞች)`),
    items: { examples: "ምሳሌዎች", idioms: "ፈሊጦች", origin: "የቃሉ መነሻ" },
    list: (it) => `${join(it, "፣ ", " እና ")} ተካትተዋል።`,
    bothLanguages: "በእንግሊዝኛ እና በአማርኛ ምሳሌዎች ተካትተዋል።",
    stop: "።",
    breaks: /[።?!]/,
    marks: ["፣ ", "፤ ", ", ", "; "],
    trailing: /[\s.,;:…።፣፤፥፦]+$/,
  },
  bn: {
    prefix: (w, c) => `${w} শব্দের অর্থ${c}: `,
    count: (n) => ` (${n}টি অর্থ)`,
    items: { examples: "উদাহরণ", idioms: "বাগধারা", origin: "শব্দের উৎস" },
    list: (it) => `${join(it, ", ", " ও ")} সহ।`,
    bothLanguages: "ইংরেজি ও বাংলায় উদাহরণ সহ।",
    ...DANDA,
  },
  cs: {
    prefix: (w, c) => `Význam slova ${w}${c}: `,
    count: (n) => (n === 2 ? " (dva významy)" : n <= 4 ? ` (${n} významy)` : ` (${n} významů)`),
    items: { examples: "příklady", idioms: "ustálená spojení", origin: "původ slova" },
    list: (it) => `Obsahuje ${join(it, ", ", " a ")}.`,
    bothLanguages: "Obsahuje příklady v angličtině i v češtině.",
  },
  da: {
    prefix: (w, c) => `Betydning af ${w}${c}: `,
    count: (n) => (n === 2 ? " (to betydninger)" : ` (${n} betydninger)`),
    items: { examples: "eksempler", idioms: "faste udtryk", origin: "ordets oprindelse" },
    list: (it) => `Med ${join(it, ", ", " og ")}.`,
    bothLanguages: "Med eksempler på engelsk og på dansk.",
  },
  de: {
    prefix: (w, c) => `Bedeutung von ${w}${c}: `,
    count: (n) => (n === 2 ? " (zwei Bedeutungen)" : ` (${n} Bedeutungen)`),
    items: { examples: "Beispielen", idioms: "Redewendungen", origin: "der Herkunft des Wortes" },
    list: (it) => `Mit ${join(it, ", ", " und ")}.`,
    bothLanguages: "Mit Beispielen auf Englisch und auf Deutsch.",
  },
  el: {
    prefix: (w, c) => `Σημασία της λέξης ${w}${c}: `,
    count: (n) => (n === 2 ? " (δύο σημασίες)" : ` (${n} σημασίες)`),
    items: { examples: "παραδείγματα", idioms: "ιδιωματισμούς", origin: "την προέλευση της λέξης" },
    list: (it) => `Με ${join(it, ", ", " και ")}.`,
    bothLanguages: "Με παραδείγματα στα αγγλικά και στα ελληνικά.",
    breaks: /[.;!?]/,
    ends: /[;!?]$/,
  },
  fa: {
    prefix: (w, c) => `معنی ${w}${c}: `,
    count: (n) => (n === 2 ? " (دو معنی)" : ` (${n} معنی)`),
    items: { examples: "مثال‌ها", idioms: "اصطلاح‌ها", origin: "ریشهٔ واژه" },
    list: (it) => `همراه با ${join(it, "، ", " و ")}.`,
    bothLanguages: "همراه با مثال‌هایی به انگلیسی و فارسی.",
  },
  fil: {
    prefix: (w, c) => `Kahulugan ng ${w}${c}: `,
    count: (n) => (n === 2 ? " (dalawang kahulugan)" : ` (${n} kahulugan)`),
    items: { examples: "mga halimbawa", idioms: "mga idyoma", origin: "pinagmulan ng salita" },
    list: (it) => `May ${join(it, ", ", " at ")}.`,
    bothLanguages: "May mga halimbawa sa Ingles at sa Filipino.",
  },
  fr: {
    prefix: (w, c) => `Signification du mot ${w}${c} : `,
    count: (n) => (n === 2 ? " (deux sens)" : ` (${n} sens)`),
    items: { examples: "des exemples", idioms: "des expressions", origin: "l'origine du mot" },
    list: (it) => `Avec ${join(it, ", ", " et ")}.`,
    bothLanguages: "Avec des exemples en anglais et en français.",
    lower: true,
  },
  hi: {
    prefix: (w, c) => `${w} का अर्थ${c}: `,
    count: (n) => (n === 2 ? " (दो अर्थ)" : ` (${n} अर्थ)`),
    items: { examples: "उदाहरण", idioms: "मुहावरे", origin: "शब्द की उत्पत्ति" },
    list: (it) => `${join(it, ", ", " और ")} के साथ।`,
    bothLanguages: "अंग्रेज़ी और हिंदी में उदाहरणों के साथ।",
    ...DANDA,
  },
  hu: {
    prefix: (w, c) => `${w} jelentése${c}: `,
    count: (n) => (n === 2 ? " (két jelentés)" : ` (${n} jelentés)`),
    items: { examples: "példákkal", idioms: "szólásokkal", origin: "a szó eredetével" },
    list: (it) => {
      const s = join(it, ", ", " és ");
      return `${s.charAt(0).toLocaleUpperCase("hu")}${s.slice(1)}.`;
    },
    bothLanguages: "Angol és magyar példákkal.",
  },
  id: {
    prefix: (w, c) => `Arti ${w}${c}: `,
    count: (n) => (n === 2 ? " (dua arti)" : ` (${n} arti)`),
    items: { examples: "contoh", idioms: "ungkapan", origin: "asal kata" },
    list: (it) => `Dengan ${join(it, ", ", it.length > 2 ? ", dan " : " dan ")}.`,
    bothLanguages: "Dengan contoh dalam bahasa Inggris dan bahasa Indonesia.",
  },
  it: {
    prefix: (w, c) => `Significato di ${w}${c}: `,
    count: (n) => (n === 2 ? " (due significati)" : ` (${n} significati)`),
    items: { examples: "esempi", idioms: "modi di dire", origin: "l'origine della parola" },
    list: (it) => `Con ${join(it, ", ", " e ")}.`,
    bothLanguages: "Con esempi in inglese e in italiano.",
    lower: true,
  },
  ja: {
    prefix: (w, c) => `${w}の意味${c}：`,
    count: (n) => `（${n}通りの意味）`,
    items: { examples: "例文", idioms: "慣用句", origin: "語源" },
    list: (it) => `${it.join("、")}つき。`,
    bothLanguages: "英語と日本語の例文つき。",
    ...CJK,
  },
  ko: {
    prefix: (w, c) => `${w} 뜻${c}: `,
    count: (n) => ` (뜻 ${n}개)`,
    items: { examples: "예문", idioms: "관용구", origin: "어원" },
    list: (it) => `${it.join(", ")} 포함.`,
    bothLanguages: "영어와 한국어 예문 포함.",
  },
  nl: {
    prefix: (w, c) => `Betekenis van ${w}${c}: `,
    count: (n) => (n === 2 ? " (twee betekenissen)" : ` (${n} betekenissen)`),
    items: { examples: "voorbeelden", idioms: "uitdrukkingen", origin: "de herkomst van het woord" },
    list: (it) => `Met ${join(it, ", ", " en ")}.`,
    bothLanguages: "Met voorbeelden in het Engels en in het Nederlands.",
  },
  nr: {
    prefix: (w, c) => `Ihlathululo yelizwi elithi ${w}${c}: `,
    count: (n) => (n === 2 ? " (iinhlathululo ezimbili)" : ` (iinhlathululo ezi-${n})`),
    items: { examples: "izibonelo", idioms: "izaga", origin: "umsuka welizwi" },
    list: nguniList("Kukhona"),
    bothLanguages: "Kukhona izibonelo ngesiNgisi nangesiNdebele.",
  },
  nso: {
    prefix: (w, c) => `Tlhalošo ya lentšu ${w}${c}: `,
    count: (n) => (n === 2 ? " (ditlhalošo tše pedi)" : ` (ditlhalošo tše ${n})`),
    items: { examples: "mehlala", idioms: "dika", origin: "mothopo wa lentšu" },
    list: (it) => `Go na le ${join(it, ", ", " le ")}.`,
    bothLanguages: "Go na le mehlala ka Seisemane le ka Sepedi.",
  },
  pl: {
    prefix: (w, c) => `Znaczenie słowa ${w}${c}: `,
    count: (n) => {
      if (n === 2) return " (dwa znaczenia)";
      const few = n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14);
      return ` (${n} ${few ? "znaczenia" : "znaczeń"})`;
    },
    items: { examples: "przykładami", idioms: "idiomami", origin: "pochodzeniem słowa" },
    list: (it) => `Z ${join(it, ", ", " i ")}.`,
    bothLanguages: "Z przykładami po angielsku i po polsku.",
  },
  pt: {
    prefix: (w, c) => `Significado de ${w}${c}: `,
    count: (n) => (n === 2 ? " (dois significados)" : ` (${n} significados)`),
    items: { examples: "exemplos", idioms: "expressões idiomáticas", origin: "a origem da palavra" },
    list: (it) => `Com ${join(it, ", ", " e ")}.`,
    bothLanguages: "Com exemplos em inglês e em português.",
    lower: true,
  },
  ru: {
    prefix: (w, c) => `Значение слова ${w}${c}: `,
    count: (n) => {
      if (n === 2) return " (два значения)";
      const d = n % 10, h = n % 100;
      const form = d === 1 && h !== 11 ? "значение" : d >= 2 && d <= 4 && !(h >= 12 && h <= 14) ? "значения" : "значений";
      return ` (${n} ${form})`;
    },
    items: { examples: "примерами", idioms: "идиомами", origin: "происхождением слова" },
    list: (it) => `С ${join(it, ", ", " и ")}.`,
    bothLanguages: "С примерами на английском и на русском.",
  },
  sk: {
    prefix: (w, c) => `Význam slova ${w}${c}: `,
    count: (n) => (n === 2 ? " (dva významy)" : n <= 4 ? ` (${n} významy)` : ` (${n} významov)`),
    items: { examples: "príklady", idioms: "ustálené spojenia", origin: "pôvod slova" },
    list: (it) => `Obsahuje ${join(it, ", ", " a ")}.`,
    bothLanguages: "Obsahuje príklady v angličtine aj v slovenčine.",
  },
  ss: {
    prefix: (w, c) => `Inchazelo yeligama lelitsi ${w}${c}: `,
    count: (n) => (n === 2 ? " (tinchazelo letimbili)" : ` (tinchazelo leti-${n})`),
    items: { examples: "tibonelo", idioms: "tisho", origin: "imvelaphi yeligama" },
    list: (it) => `Kukhona ${it.length === 1 ? it[0] : `${it.slice(0, -1).join(", ")} ${/^t/.test(it[it.length - 1]) ? `ne${it[it.length - 1]}` : na(it[it.length - 1])}`}.`,
    bothLanguages: "Kukhona tibonelo ngesiNgisi nangesiSwati.",
  },
  st: {
    prefix: (w, c) => `Tlhaloso ya lentswe ${w}${c}: `,
    count: (n) => (n === 2 ? " (ditlhaloso tse pedi)" : ` (ditlhaloso tse ${n})`),
    items: { examples: "mehlala", idioms: "dikapolelo", origin: "tshimoloho ya lentswe" },
    list: (it) => `Ho na le ${join(it, ", ", " le ")}.`,
    bothLanguages: "Ho na le mehlala ka Senyesemane le ka Sesotho.",
  },
  sw: {
    prefix: (w, c) => `Maana ya ${w}${c}: `,
    count: (n) => (n === 2 ? " (maana mbili)" : ` (maana ${n})`),
    items: { examples: "mifano", idioms: "nahau", origin: "asili ya neno" },
    list: (it) => `Pamoja na ${join(it, ", ", " na ")}.`,
    bothLanguages: "Pamoja na mifano kwa Kiingereza na kwa Kiswahili.",
  },
  th: {
    prefix: (w, c) => `ความหมายของ ${w}${c}: `,
    count: (n) => ` (${n} ความหมาย)`,
    items: { examples: "ตัวอย่าง", idioms: "สำนวน", origin: "ที่มาของคำ" },
    list: (it) => `พร้อม${it.length === 1 ? it[0] : it.length === 2 ? `${it[0]}และ${it[1]}` : `${it.slice(0, -1).join(" ")} และ${it[it.length - 1]}`}`,
    bothLanguages: "พร้อมตัวอย่างภาษาอังกฤษและภาษาไทย",
    stop: "",
    breaks: /(?!)/,
    ends: /[?!]$/,
  },
  tn: {
    prefix: (w, c) => `Tlhaloso ya lefoko ${w}${c}: `,
    count: (n) => (n === 2 ? " (ditlhaloso tse pedi)" : ` (ditlhaloso di le ${n})`),
    items: { examples: "dikai", idioms: "dikapolelo", origin: "tshimologo ya lefoko" },
    list: (it) => `Go na le ${join(it, ", ", " le ")}.`,
    bothLanguages: "Go na le dikai ka Seesimane le ka Setswana.",
  },
  tr: {
    prefix: (w, c) => `${w} anlamı${c}: `,
    count: (n) => (n === 2 ? " (iki anlam)" : ` (${n} anlam)`),
    items: { examples: "örnekler", idioms: "deyimler", origin: "kelimenin kökeni" },
    list: (it) => `İçinde ${join(it, ", ", " ve ")} var.`,
    bothLanguages: "İçinde İngilizce ve Türkçe örnekler var.",
  },
  ts: {
    prefix: (w, c) => `Nhlamuselo ya rito ${w}${c}: `,
    count: (n) => (n === 2 ? " (tinhlamuselo timbirhi)" : ` (tinhlamuselo ta ${n})`),
    items: { examples: "swikombiso", idioms: "swivulavulelo", origin: "masungulo ya rito" },
    list: (it) => `Ku na ${join(it, ", ", " na ")}.`,
    bothLanguages: "Ku na swikombiso hi Xinghezi na hi Xitsonga.",
  },
  uk: {
    prefix: (w, c) => `Значення слова ${w}${c}: `,
    count: (n) => (n === 2 ? " (два значення)" : ` (${n} значення)`),
    items: { examples: "прикладами", idioms: "ідіомами", origin: "походженням слова" },
    list: (it) => `З ${join(it, ", ", " і ")}.`,
    bothLanguages: "З прикладами англійською та українською.",
  },
  ve: {
    prefix: (w, c) => `Ṱhalutshedzo ya ipfi ${w}${c}: `,
    count: (n) => (n === 2 ? " (ṱhalutshedzo mbili)" : ` (ṱhalutshedzo dza ${n})`),
    items: { examples: "tsumbo", idioms: "mirero", origin: "vhubvo ha ipfi" },
    list: (it) => `Hu na ${join(it, ", ", " na ")}.`,
    bothLanguages: "Hu na tsumbo nga Luisimane na nga Tshivenḓa.",
  },
  vi: {
    prefix: (w, c) => `Nghĩa của từ ${w}${c}: `,
    count: (n) => ` (${n} nghĩa)`,
    items: { examples: "ví dụ", idioms: "thành ngữ", origin: "nguồn gốc của từ" },
    list: (it) => `Kèm ${join(it, ", ", " và ")}.`,
    bothLanguages: "Kèm ví dụ bằng tiếng Anh và tiếng Việt.",
  },
  xh: {
    prefix: (w, c) => `Intsingiselo yegama elithi ${w}${c}: `,
    count: (n) => (n === 2 ? " (iintsingiselo ezimbini)" : ` (iintsingiselo ezi-${n})`),
    items: { examples: "imizekelo", idioms: "izaci", origin: "imvelaphi yegama" },
    list: nguniList("Kukho"),
    bothLanguages: "Kukho imizekelo ngesiNgesi nangesiXhosa.",
  },
  "zh-CN": {
    prefix: (w, c) => `${w}的意思${c}：`,
    count: (n) => (n === 2 ? "（两个意思）" : `（${n}个意思）`),
    items: { examples: "例句", idioms: "习语", origin: "词源" },
    list: (it) => `附${join(it, "、", "和")}。`,
    bothLanguages: "附英文和中文例句。",
    ...CJK,
  },
  "zh-TW": {
    prefix: (w, c) => `${w}的意思${c}：`,
    count: (n) => (n === 2 ? "（兩個意思）" : `（${n}個意思）`),
    items: { examples: "例句", idioms: "慣用語", origin: "詞源" },
    list: (it) => `附${join(it, "、", "和")}。`,
    bothLanguages: "附英文和中文例句。",
    ...CJK,
  },
  zu: {
    prefix: (w, c) => `Incazelo yegama elithi ${w}${c}: `,
    count: (n) => (n === 2 ? " (izincazelo ezimbili)" : ` (izincazelo ezi-${n})`),
    items: { examples: "izibonelo", idioms: "izisho", origin: "umsuka wegama" },
    list: nguniList("Kukhona"),
    bothLanguages: "Kukhona izibonelo ngesiNgisi nangesiZulu.",
  },
};

const TRAILING = /[\s.,;:…،؛]+$/;

/** A language's punctuation, with the defaults en/es/ar always had. */
type Punct = { stop: string; space: string; breaks: RegExp; ends: RegExp; marks: string[]; trailing: RegExp; charCut: boolean };
const punctOf = (c: IntlCopy): Punct => ({
  stop: c.stop ?? ".",
  space: c.space ?? " ",
  breaks: c.breaks ?? /[.?!؟]/,
  ends: c.ends ?? /[?!؟]$/,
  marks: c.marks ?? [", ", "; ", "، ", "؛ "],
  trailing: c.trailing ?? TRAILING,
  charCut: c.charCut ?? false,
});

/** Spanish: lower-case the first letter unless the first word has another capital ("ONU"). */
function lowerFirst(s: string): string {
  const first = s.split(/\s/)[0] ?? "";
  if (/\p{Lu}/u.test(first.slice(1))) return s;
  return s.charAt(0).toLocaleLowerCase("es") + s.slice(1);
}

/** The meaning fitted into `room`: [text, separator]. Separator stop + space
 *  (". "), the space alone (after ?!؟) or "…" + space ("… "). */
function fitIntl(m: string, room: number, p: Punct): [string, string] | null {
  const sepFor = (t: string) => (p.ends.test(t) ? p.space : p.stop + p.space);
  if (m.length <= room) return [m, sepFor(m)];
  // Whole leading sentences.
  let best = "";
  for (let i = 0; i < m.length - 1; i++) {
    if (p.breaks.test(m[i]) && (p.space ? m[i + 1] === p.space : true) && i + 1 <= room) best = m.slice(0, i + 1);
  }
  if (best) {
    const t = p.stop && best.endsWith(p.stop) ? best.slice(0, -p.stop.length) : best;
    return [t, sepFor(t)];
  }
  // A comma (or semicolon) that falls in the second half of the room.
  let cut = -1;
  for (const mark of p.marks) {
    let i = m.indexOf(mark);
    while (i !== -1) {
      if (i >= room / 2 && i <= room) cut = Math.max(cut, i);
      i = m.indexOf(mark, i + 1);
    }
  }
  if (cut > 0) return [m.slice(0, cut).replace(p.trailing, ""), p.stop + p.space];
  // No spaces between words: cut at a character.
  if (p.charCut) return [m.slice(0, room - 1).replace(p.trailing, ""), "…" + p.space];
  // A word.
  const sp = m.lastIndexOf(" ", room - 1);
  if (sp <= 0) return null;
  return [m.slice(0, sp).replace(p.trailing, ""), "…" + p.space];
}

export function wordDescriptionIntl(lang: string, word: string, result: Result | null): string | null {
  const c = INTL[lang];
  if (!c || !result) return null;
  const meanings = (Array.isArray(result.meanings) ? result.meanings : []) as Meaning[];
  const p = punctOf(c);
  let m = typeof meanings[0]?.meaning === "string" ? meanings[0].meaning.trim().replace(p.trailing, "") : "";
  if (!m) return null;
  if (lang === "es" || c.lower) m = lowerFirst(m);

  const foreign = isForeignWord(lang, result);
  const n = meanings.length;
  const hasExamples = meanings.some((x) => len(x.examples) > 0);
  const hasIdioms = len(result.generalIdioms) > 0 || meanings.some((x) => len(x.idioms) > 0);
  const ety = result.etymology as { historyNote?: unknown; sourceLanguage?: unknown } | null | undefined;
  const hasOrigin = !!ety && [ety.historyNote, ety.sourceLanguage].some((v) => typeof v === "string" && v.trim().length > 0);
  const both =
    foreign &&
    !!c.bothLanguages &&
    typeof result.language === "string" &&
    result.language.trim().toLowerCase().startsWith("english") &&
    meanings.some((x) => len(x.examplesEn) > 0) &&
    hasExamples;
  const items = [hasExamples && c.items.examples, hasIdioms && c.items.idioms, hasOrigin && c.items.origin].filter(Boolean) as string[];
  const ending = both ? c.bothLanguages! : items.length ? c.list(items) : "";

  let count = !foreign && n >= 2 ? c.count(n) : "";
  let prefix = c.prefix(word, count);
  let room = MAX - prefix.length - 2 - ending.length;
  if (room < 40 && count) {
    count = "";
    prefix = c.prefix(word, count);
    room = MAX - prefix.length - 2 - ending.length;
  }
  if (room < 20) return null;
  const fitted = fitIntl(m, room, p);
  if (!fitted) return null;
  const [text, sep] = fitted;
  if (!ending) return prefix + text + (sep === "…" + p.space ? "…" : sep === p.space ? "" : p.stop);
  return prefix + text + sep + ending;
}
