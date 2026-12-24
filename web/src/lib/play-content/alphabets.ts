/**
 * The alphabet of each interface language, in the order its children learn
 * it, for "Alphabet order" (game id "abc", every language beyond Hebrew since
 * 2026-12-25). One entry is one letter as a child names it: Czech CH,
 * Hungarian CS and DZS, Filipino NG are single letters there. Capitals where
 * the script has them, as on a classroom alphabet chart.
 *
 *   Latin languages: the official alphabet of the language (Spanish Ñ after N,
 *   Danish Æ Ø Å at the end, Czech, Slovak and Hungarian with their long and
 *   marked letters, Turkish, Polish, Vietnamese with their own letters). The
 *   South African languages, Swahili and Indonesian are taught the 26 letters
 *   A to Z.
 *   Arabic: the hijaʾi order (أ ب ت ث); Persian: its 32 letters.
 *   Amharic: the fidel order of the first forms (ሀ ለ ሐ መ).
 *   Hindi and Bengali: the varnamala, vowels then consonants (Bengali up to
 *   হ: ড় ঢ় য় never start a word, and dictionaries file them under ড ঢ য).
 *   Thai: the 44 consonants ก to ฮ. Korean: 가나다 order (the 14 consonants
 *   with their first vowel, as Korean children recite it). Japanese: the 46
 *   hiragana in あいうえお order.
 *   Chinese has no alphabet: no entry, so no game there.
 *
 * Checked by a script against each language's collation (Intl.Collator):
 * every alphabet is strictly in that language's dictionary order.
 */

const AZ = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
const split = (s: string) => s.split(" ");

export const ALPHABETS: Record<string, string[]> = {
  en: AZ, af: AZ, de: AZ, fr: AZ, it: AZ, nl: AZ, pt: AZ, id: AZ, sw: AZ,
  zu: AZ, xh: AZ, st: AZ, tn: AZ, nso: AZ, ts: AZ, ss: AZ, ve: AZ, nr: AZ,
  es: split("A B C D E F G H I J K L M N Ñ O P Q R S T U V W X Y Z"),
  fil: split("A B C D E F G H I J K L M N Ñ NG O P Q R S T U V W X Y Z"),
  da: split("A B C D E F G H I J K L M N O P Q R S T U V W X Y Z Æ Ø Å"),
  tr: split("A B C Ç D E F G Ğ H I İ J K L M N O Ö P R S Ş T U Ü V Y Z"),
  pl: split("A Ą B C Ć D E Ę F G H I J K L Ł M N Ń O Ó P R S Ś T U W Y Z Ź Ż"),
  cs: split("A Á B C Č D Ď E É Ě F G H CH I Í J K L M N Ň O Ó P Q R Ř S Š T Ť U Ú Ů V W X Y Ý Z Ž"),
  sk: split("A Á Ä B C Č D Ď DZ DŽ E É F G H CH I Í J K L Ĺ Ľ M N Ň O Ó Ô P Q R Ŕ S Š T Ť U Ú V W X Y Ý Z Ž"),
  hu: split("A Á B C CS D DZ DZS E É F G GY H I Í J K L LY M N NY O Ó Ö Ő P Q R S SZ T TY U Ú Ü Ű V W X Y Z ZS"),
  vi: split("A Ă Â B C D Đ E Ê G H I K L M N O Ô Ơ P Q R S T U Ư V X Y"),
  el: split("Α Β Γ Δ Ε Ζ Η Θ Ι Κ Λ Μ Ν Ξ Ο Π Ρ Σ Τ Υ Φ Χ Ψ Ω"),
  ru: split("А Б В Г Д Е Ё Ж З И Й К Л М Н О П Р С Т У Ф Х Ц Ч Ш Щ Ъ Ы Ь Э Ю Я"),
  uk: split("А Б В Г Ґ Д Е Є Ж З И І Ї Й К Л М Н О П Р С Т У Ф Х Ц Ч Ш Щ Ь Ю Я"),
  ar: split("ا ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي"),
  fa: split("ا ب پ ت ث ج چ ح خ د ذ ر ز ژ س ش ص ض ط ظ ع غ ف ق ک گ ل م ن و ه ی"),
  am: split("ሀ ለ ሐ መ ሠ ረ ሰ ሸ ቀ በ ቨ ተ ቸ ኀ ነ ኘ አ ከ ኸ ወ ዐ ዘ ዠ የ ደ ጀ ገ ጠ ጨ ጰ ጸ ፀ ፈ ፐ"),
  hi: split("अ आ इ ई उ ऊ ऋ ए ऐ ओ औ क ख ग घ ङ च छ ज झ ञ ट ठ ड ढ ण त थ द ध न प फ ब भ म य र ल व श ष स ह"),
  bn: split("অ আ ই ঈ উ ঊ ঋ এ ঐ ও ঔ ক খ গ ঘ ঙ চ ছ জ ঝ ঞ ট ঠ ড ঢ ণ ত থ দ ধ ন প ফ ব ভ ম য র ল শ ষ স হ"),
  th: split("ก ข ฃ ค ฅ ฆ ง จ ฉ ช ซ ฌ ญ ฎ ฏ ฐ ฑ ฒ ณ ด ต ถ ท ธ น บ ป ผ ฝ พ ฟ ภ ม ย ร ล ว ศ ษ ส ห ฬ อ ฮ"),
  ko: split("가 나 다 라 마 바 사 아 자 차 카 타 파 하"),
  ja: split("あ い う え お か き く け こ さ し す せ そ た ち つ て と な に ぬ ね の は ひ ふ へ ほ ま み む め も や ゆ よ ら り る れ ろ わ を ん"),
};

/** The alphabet of `lang`, or null where there is none (Chinese). Hebrew's is lib/play-content/abc.ts ABC. */
export const alphabetFor = (lang: string): string[] | null => ALPHABETS[lang] ?? null;

/**
 * What the voice says for a letter where a lone letter would be misread: the
 * letter's name. Arabic and Persian (a lone ب can come out as a bare sound).
 * Elsewhere the letter is said inside the question line, where the voice
 * reads it in the language of the sentence.
 */
const NAMES: Record<string, Record<string, string>> = {
  ar: {
    ا: "ألف", ب: "باء", ت: "تاء", ث: "ثاء", ج: "جيم", ح: "حاء", خ: "خاء", د: "دال", ذ: "ذال", ر: "راء", ز: "زاي", س: "سين", ش: "شين", ص: "صاد",
    ض: "ضاد", ط: "طاء", ظ: "ظاء", ع: "عين", غ: "غين", ف: "فاء", ق: "قاف", ك: "كاف", ل: "لام", م: "ميم", ن: "نون", ه: "هاء", و: "واو", ي: "ياء",
  },
  fa: {
    ا: "الف", ب: "بِ", پ: "پِ", ت: "تِ", ث: "ثِ", ج: "جیم", چ: "چِ", ح: "حِ جیمی", خ: "خِ", د: "دال", ذ: "ذال", ر: "رِ", ز: "زِ", ژ: "ژِ", س: "سین", ش: "شین",
    ص: "صاد", ض: "ضاد", ط: "طا", ظ: "ظا", ع: "عین", غ: "غین", ف: "فِ", ق: "قاف", ک: "کاف", گ: "گاف", ل: "لام", م: "میم", ن: "نون", و: "واو", ه: "هِ دوچشم", ی: "یِ",
  },
};
/** The name of letter `l` as the voice says it in `lang` (the letter itself where no name is needed). */
export const spokenLetter = (lang: string, l: string): string => NAMES[lang]?.[l] ?? l;

/**
 * Languages whose letter tiles also speak when tapped: a lone letter there is
 * one clear sound or name (a kana, a Hangul or Thai letter, an Indic or
 * Ethiopic syllable, or a named Arabic letter). A lone Latin, Cyrillic or
 * Greek capital is read as an English letter by the voice, so there only the
 * question and the line after it are said, with the letters inside them.
 */
export const LETTER_TILES_SPEAK = new Set(["ar", "fa", "ja", "ko", "th", "hi", "bn", "am"]);
