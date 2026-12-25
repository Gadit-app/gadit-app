"use client";

/**
 * /homework (was /spell) — the spelling / dictation trainer. A kid practices ALONE (like "Say
 * it"): pick a category, pick a direction (Hebrew->English or English->Hebrew),
 * the app reads each word aloud (TTS, like a teacher dictating) and the kid types
 * the answer. Exact spelling only, with letter-level feedback, and it re-quizzes
 * the misses until they are clean. Built-in curriculum categories mean no parent
 * has to set anything up. Gadi 2026-09-19 (from Ziv's daughter's school
 * dictations). Finger-trace mode is a planned phase 2.
 */

import { testKindsCopy } from "@/lib/test-kinds-i18n";
import { subjectsLangFor, SUBJECTS_NAV } from "@/lib/subjects-langs";
import { AppIntentPing } from "@/components/AppIntentPing";
import { WaitText, WaitDots } from "@/components/WaitText";
import { GaditIcon } from "@/components/design/GaditIcon";
import { ReportQuestionButton } from "@/components/play/ReportQuestionButton";
import { QText } from "@/components/play/QText";
import { useRouter } from "next/navigation";
import { homeworkCopy } from "@/lib/homework-i18n";
import { practiceCopy, PRACTICE_DICTATION_FOR_INDIVIDUAL } from "@/lib/practice-i18n";
import { learnCopy } from "@/components/play/learn/learn-i18n";
import { useKidsMode } from "@/lib/use-kids-mode";
import { intakeCopy } from "@/lib/homework-intake-i18n";
import { dictCopy } from "@/lib/dictation-i18n";
import { picCopy } from "@/lib/picture-pick-i18n";
import { PIC_DICT_SET_IDS, isPicBandSet, picDistractors, picPool, picPoolToDraw } from "@/lib/picture-pick";
import { notifyActivity } from "@/lib/notify-activity-client";
import { BAND_SETS, BAND_COPY, BAND_TOPIC_ICON, bandSetTitle, type BandSet } from "@/lib/band-sets";
import { HomeworkIntake, type SavedTask } from "@/components/homework/HomeworkIntake";
import { LearnCard } from "@/components/play/learn/LearnCard";
import { LEARN_CSS } from "@/components/play/learn/learn-css";
import { ToolPage } from "@/components/design/ToolPage";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLang } from "@/lib/lang-context";
import { useHref } from "@/lib/href";
import { useAuth } from "@/lib/auth-context";
import { TTSButton } from "@/components/design/TTSButton";
import { KidsCelebration } from "@/components/design/KidsCelebration";
import { langNameIn, LANGUAGES } from "@/lib/i18n";
import { DICTATION_SETS, getCatTitle, listSourceOf, type DictationSet, type WordPair } from "@/lib/dictation-sets";
import { nativeSet } from "@/lib/dictation-sets-native";
import { SPELL_T_EXTRA, CELEBRATIONS_EXTRA } from "@/lib/spell-i18n";
import { CURSIVE_FAMILY, PRINT_FAMILY, drawCursiveStart, drawLetterStart, isLatinWord, loadTraceFont, traceStyleCopy } from "@/lib/trace-letters";
import { misc } from "@/lib/misc-i18n";
import { ml } from "@/lib/my-lists-i18n";
import { playNotActive } from "@/lib/play-copy";
import { ocrForm } from "@/lib/ocr-upload";
import { inventedBy } from "@/lib/game-inventors";

// Internal direction ids: "he2en" = native → English, "en2he" = English →
// native. The "he" in the name is legacy — the non-English side is the
// learner's OWN language, not necessarily Hebrew. "he2he" and "en2en" are
// the same-language dictation (Gadi 2026-10-12, Homework stage 3: hear a
// word, write the SAME word; the school dictation of grades 1 to 3 and the
// weekly spelling test). The word is not shown, only heard.
type Dir = "he2en" | "en2he" | "he2he" | "en2en";
const isDir = (d: unknown): d is Dir => d === "he2en" || d === "en2he" || d === "he2he" || d === "en2en";
/** "Hear and write in {lang}" for the same-language buttons. */
const SAME_LANG: Record<string, string> = {
  he: "שומעים וכותבים ב{lang}",
  en: "Hear and write in {lang}",
  ar: "{lang}: نسمع ونكتب",
  ru: "{lang}: слушаем и пишем",
  es: "{lang}: escuchar y escribir",
  pt: "{lang}: ouvir e escrever",
  fr: "{lang} : écouter et écrire",
  de: "{lang}: hören und schreiben",
  cs: "{lang}: poslouchat a psát",
  sk: "{lang}: počúvať a písať",
  it: "{lang}: ascolta e scrivi",
  ja: "{lang}：聞いて書く",
  hi: "{lang}: सुनें और लिखें",
  am: "{lang}፦ ሰምቶ መጻፍ",
  uk: "{lang}: слухаємо й пишемо",
  tr: "{lang}: dinle ve yaz",
  pl: "{lang}: słuchamy i piszemy",
  fa: "{lang}: بشنوید و بنویسید",
  id: "{lang}: dengar dan tulis",
  nl: "{lang}: luisteren en schrijven",
  el: "{lang}: ακούμε και γράφουμε",
  zu: "{lang}: lalela ubhale",
  xh: "Mamela uze ubhale nge-{lang}",
  nso: "Theeletša o ngwale ka {lang}",
  tn: "Reetsa o kwale ka {lang}",
  st: "Mamela mme o ngole ka {lang}",
  ts: "Yingisa u tsala hi {lang}",
  ss: "Lalela ubhale ngelulwimi: {lang}",
  ve: "Pfani ni ṅwale nga {lang}",
  nr: "Lalela bese utlola nge-{lang}",
  vi: "{lang}: nghe và viết",
  fil: "{lang}: makinig at isulat",
  af: "{lang}: luister en skryf",
  sw: "{lang}: sikiliza uandike",
  "zh-CN": "{lang}：听写",
  "zh-TW": "{lang}：聽寫",
  ko: "{lang}: 듣고 쓰기",
  th: "{lang}: ฟังแล้วเขียน",
  bn: "{lang}: শুনে লিখুন",
  da: "{lang}: lyt og skriv",
  hu: "{lang}: hallgasd és írd le",
};
const RTL_SET = new Set(["he", "ar", "fa"]);

// Language-major so translated languages can be appended verbatim from the
// localization batch (Gadi 2026-09-19). en is the fallback for any missing key.
type SpellKey =
  | "title" | "sub" | "pickCat" | "writeEn" | "writeNative" | "check" | "next"
  | "correct" | "almost" | "listen" | "back" | "again" | "doneTitle" | "doneBody"
  | "retryMisses" | "loginTitle" | "createTitle" | "createSub" | "topicPlaceholder"
  | "generate" | "creating" | "unsafe" | "createErr" | "modeType" | "modeTrace"
  | "traceHint" | "clear" | "pasteTitle" | "pasteSub" | "pastePlaceholder"
  | "pasteBtn" | "yourDictations" | "practiceAgain" | "correctWord" | "allFilter"
  | "photoBtn" | "photoReading" | "photoFail";
const SPELL_STRINGS: Record<string, Record<SpellKey, string>> = {
  en: {
    title: "Spelling practice",
    sub: "Practice your school spelling words. The app reads a word, you write it.",
    pickCat: "Pick a topic",
    writeEn: "Write in English",
    writeNative: "Write in {lang}",
    check: "Check", next: "Next", correct: "Correct!",
    almost: "Not quite. The correct spelling:",
    listen: "Listen", back: "Back", again: "Practice again",
    doneTitle: "Great work!",
    doneBody: "{a} of {b} right on the first try.",
    retryMisses: "Now let's fix the ones you missed.",
    loginTitle: "Sign in to practice",
    createTitle: "Create your own set",
    createSub: "Type any topic and get 10 words to practice.",
    topicPlaceholder: "A topic, e.g. aliens",
    generate: "Create set", creating: "Creating…",
    unsafe: "Let's pick a different topic 🙂",
    createErr: "Could not create that. Try another topic.",
    modeType: "Type it", modeTrace: "Trace it",
    traceHint: "Trace the word with your finger", clear: "Clear",
    pasteTitle: "Paste your own list",
    pasteSub: "One word per line, in your language or English.",
    pastePlaceholder: "yellow\ndog\nteacher", pasteBtn: "Create set",
    photoBtn: "Photo from the workbook", photoReading: "Reading the page…", photoFail: "We couldn't read the photo. Try a sharper one, or type the words.",
    yourDictations: "Your dictations", practiceAgain: "Practice again",
    correctWord: "correct", allFilter: "All",
  },
  he: {
    title: "תרגול הכתבה",
    sub: "מתרגלים את מילות ההכתבה מבית הספר. האפליקציה מקריאה מילה, ואתם כותבים אותה.",
    pickCat: "בחרו נושא",
    writeEn: "כתבו באנגלית",
    writeNative: "כתבו ב{lang}",
    check: "בדיקה", next: "הבא", correct: "נכון!",
    almost: "לא בדיוק. הכתיב הנכון:",
    listen: "האזנה", back: "חזרה", again: "לתרגל שוב",
    doneTitle: "כל הכבוד!",
    doneBody: "{a} מתוך {b} נכון בפעם הראשונה.",
    retryMisses: "עכשיו נתקן את אלה שטעיתם בהם.",
    loginTitle: "התחברו כדי לתרגל",
    createTitle: "יצירת סט משלך",
    createSub: "הקלידו נושא וקבלו 10 מילים לתרגול.",
    topicPlaceholder: "נושא, למשל חייזרים",
    generate: "יצירת סט", creating: "יוצר…",
    unsafe: "בואו נבחר נושא אחר 🙂",
    createErr: "לא הצלחנו. נסו נושא אחר.",
    modeType: "הקלדה", modeTrace: "כתיבה ביד",
    traceHint: "עקבו על המילה עם האצבע", clear: "ניקוי",
    pasteTitle: "הדבקת רשימה משלך",
    pasteSub: "מילה בכל שורה, בשפה שלכם או באנגלית.",
    pastePlaceholder: "צהוב\nכלב\nמורה", pasteBtn: "יצירת סט",
    photoBtn: "צילום מהחוברת", photoReading: "קוראים את הדף…", photoFail: "לא הצלחנו לקרוא את התמונה. נסו צילום חד יותר, או הקלידו את המילים.",
    yourDictations: "התרגולים שלך", practiceAgain: "לתרגל שוב",
    correctWord: "נכון", allFilter: "הכול",
  },
};
const t = (k: SpellKey, lang: string): string =>
  SPELL_STRINGS[lang]?.[k] ?? SPELL_T_EXTRA[lang]?.[k] ?? SPELL_STRINGS.en[k] ?? k;
const fmt = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

// Kid-friendly, GENDER-NEUTRAL celebrations shown on finishing (Gadi 2026-09-19:
// avoid gendered 2nd-person verbs; use interjections + neutral phrases). One is
// picked at random each time.
// Kept deliberately SIMPLE and clear for young kids (Gadi 2026-09-19: no slang
// that could confuse, e.g. "חבל על הזמן" a child could read literally). All
// gender-neutral (no 2nd-person gendered verbs).
const CELEBRATIONS: Record<string, string[]> = {
  he: [
    "אליפות! 🏆", "מושלם! ⭐", "כל הכבוד! 👏", "מדהים! 🤩", "פצצה! 💥",
    "וואו, איזה יופי!", "עשר מתוך עשר! 🎯", "יופי של עבודה! 💪", "נהדר! 🌟", "פשוט מעולה!",
  ],
  en: [
    "Awesome! 🏆", "Perfect! ⭐", "Well done! 👏", "Amazing! 🤩", "Great job! 💪",
    "Wonderful! 🌟", "10 out of 10! 🎯", "Fantastic! ✨", "Brilliant! 💡", "Super work!",
  ],
};
function randomCelebration(lang: string): string {
  const arr = CELEBRATIONS[lang] ?? CELEBRATIONS_EXTRA[lang] ?? CELEBRATIONS.en;
  return arr[Math.floor(Math.random() * arr.length)];
}

// "From my notebook" in Listen and pick (Gadi 2026-10-20, asked by Gat for
// Ziv): the child's own looked-up words, played aloud, picked from three.
// Words only (no pictures), so it costs nothing and works for any word.
const NB_COPY: Record<string, [string, string]> = {
  en: ["From my notebook", "{n} words you looked up"],
  he: ["מהמחברת שלי", "{n} מילים שחיפשתם"],
  ar: ["من دفتري", "{n} كلمة بحثتم عنها"],
  ru: ["Из моей тетради", "Слов, которые вы искали: {n}"],
  es: ["De mi cuaderno", "{n} palabras que buscaste"],
  pt: ["Do meu caderno", "{n} palavras que você procurou"],
  fr: ["De mon carnet", "{n} mots que vous avez cherchés"],
  de: ["Aus meinem Heft", "{n} Wörter, die ihr nachgeschlagen habt"],
  cs: ["Z mého sešitu", "Hledaná slova: {n}"],
  sk: ["Z môjho zošita", "Hľadané slová: {n}"],
  it: ["Dal mio quaderno", "{n} parole che hai cercato"],
  ja: ["わたしのノートから", "調べた単語 {n} 個"],
  hi: ["मेरी कॉपी से", "आपने {n} शब्द खोजे"],
  am: ["ከማስታወሻዬ", "የፈለጋችኋቸው {n} ቃላት"],
  uk: ["З мого зошита", "Слів, які ви шукали: {n}"],
  tr: ["Defterimden", "Aradığınız {n} kelime"],
  pl: ["Z mojego zeszytu", "Wyszukane słowa: {n}"],
  fa: ["از دفترم", "{n} واژه که جست‌وجو کردید"],
  id: ["Dari buku catatanku", "{n} kata yang kamu cari"],
  nl: ["Uit mijn schrift", "{n} woorden die je opzocht"],
  el: ["Από το τετράδιό μου", "{n} λέξεις που αναζητήσατε"],
  zu: ["Encwadini yami", "Amagama angu-{n} owaseshile"],
  vi: ["Từ sổ tay của tôi", "{n} từ bạn đã tra"],
  fil: ["Mula sa notebook ko", "{n} salitang hinanap mo"],
  af: ["Uit my notaboek", "{n} woorde wat jy opgesoek het"],
  sw: ["Kutoka daftari langu", "Maneno {n} uliyotafuta"],
  "zh-CN": ["来自我的笔记本", "你查过的 {n} 个词"],
  "zh-TW": ["來自我的筆記本", "你查過的 {n} 個詞"],
  ko: ["내 단어장에서", "찾아본 단어 {n}개"],
  th: ["จากสมุดของฉัน", "คำที่ค้นหา {n} คำ"],
  bn: ["আমার খাতা থেকে", "তোমার খোঁজা {n}টি শব্দ"],
  da: ["Fra mit hæfte", "{n} ord, du har slået op"],
  hu: ["A füzetemből", "{n} szó, amit kerestél"],
};
/** The notebook stores the language by its English name ("Hebrew"). */
const NB_LANG: Record<string, string> = { hebrew: "he", english: "en", arabic: "ar", russian: "ru", spanish: "es", portuguese: "pt", french: "fr", german: "de", czech: "cs", slovak: "sk", italian: "it", japanese: "ja", hindi: "hi", amharic: "am", ukrainian: "uk", turkish: "tr", polish: "pl", persian: "fa", farsi: "fa", indonesian: "id", dutch: "nl", greek: "el", zulu: "zu", vietnamese: "vi", filipino: "fil", tagalog: "fil", afrikaans: "af", swahili: "sw", korean: "ko", thai: "th", bengali: "bn", danish: "da", hungarian: "hu" };

const TEAL = "#0B7F7F"; // white text on it passes AA (#0EA5A5 was 3.0)
const TEAL_INK = "var(--teal-deep, #0A7472)"; // teal TEXT: follows the kid skins

/** "2026-10-14" → "14/10" (the test date on the "for tonight" strip). */
function fmtDate(d: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d);
  return m ? `${+m[3]}/${+m[2]}` : d;
}
/** A stable shuffle (no randomness while rendering): order by a hash of the
 *  word and a salt, so the options stay put for one question. */
function stableShuffle(items: string[], salt: string): string[] {
  const h = (x: string) => { let n = 2166136261; for (const ch of x + "|" + salt) { n ^= ch.charCodeAt(0); n = Math.imul(n, 16777619); } return n >>> 0; };
  return [...items].sort((a, b) => h(a) - h(b));
}

function norm(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}
/** Cut a long list into even parts of at most `max` words (283 → 8 × ~36). */
function splitList(words: WordPair[], max: number): WordPair[][] {
  const k = Math.max(1, Math.ceil(words.length / max));
  const size = Math.ceil(words.length / k);
  const out: WordPair[][] = [];
  for (let i = 0; i < words.length; i += size) out.push(words.slice(i, i + size));
  return out;
}
// Stable id for a custom (topic/list) set, so re-practicing upserts one doc.
function hashWords(words: WordPair[]): string {
  const s = words.map((w) => w.en.toLowerCase()).join("|");
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return "custom_" + h.toString(36);
}

/** Finger-tracing canvas: the word is drawn faintly as a guide, and the child
 *  traces over it with a finger. Writing practice, no grading; the type mode is
 *  the test. Gadi 2026-09-19. English words come in two styles (Gadi
 *  2026-10-18): print, with a small dot and arrow on each letter showing where
 *  it starts and which way the first stroke goes, or joined school cursive. */
function TraceCanvas({ word: given, rtl, clearLabel, cursive = false }: { word: string; rtl: boolean; clearLabel: string; cursive?: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const latin = isLatinWord(given);
  // English is traced the way it is written by hand: small letters, in a
  // handwriting font (one-story a and g), never the computer's letters
  // (Gadi 2026-10-18).
  const word = latin ? given.toLowerCase() : given;
  const joined = cursive && latin;

  function guide() {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth || 300;
    const h = c.clientHeight || 150;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const baseline = (y: number) => {
      ctx.strokeStyle = "#EEF2F3";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(w - 12, y); ctx.stroke();
    };
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";

    if (joined) {
      // Joined handwriting is drawn as ONE string so the letters connect.
      let size = Math.min(h * 0.5, 72);
      const fit = () => {
        ctx.font = `400 ${size}px "${CURSIVE_FAMILY}", cursive`;
        return ctx.measureText(word);
      };
      let m = fit();
      while ((m.actualBoundingBoxLeft + m.actualBoundingBoxRight > w - 32
        || m.actualBoundingBoxAscent + m.actualBoundingBoxDescent > h - 24) && size > 14) { size -= 2; m = fit(); }
      const inkW = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
      const inkH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
      const x = (w - inkW) / 2 + m.actualBoundingBoxLeft;
      const y = (h - inkH) / 2 + m.actualBoundingBoxAscent;
      baseline(y);
      ctx.fillStyle = "#CFD8E0";
      ctx.strokeStyle = "#CFD8E0";
      ctx.lineWidth = Math.max(1.5, size * 0.035); // a thicker ghost line to trace on
      ctx.lineJoin = "round";
      ctx.fillText(word, x, y);
      ctx.strokeText(word, x, y);
      // One start arrow, where the pen first touches: the first letter's lead-in.
      drawCursiveStart(ctx, word, x, y, size);
      return;
    }

    baseline(h * 0.80);
    // Draw the word letter-by-letter with a GENEROUS gap so a finger has room
    // between letters (Gadi 2026-09-19). Bigger letters, too. Per-letter draw
    // also lets us honor RTL (Hebrew answers) by laying out right-to-left.
    const letters = Array.from(word);
    const GAP = 0.42; // gap as a fraction of the font size
    let size = Math.min(h * 0.74, 96); // bigger than before
    const setFont = () => { ctx.font = latin ? `700 ${size}px "${PRINT_FAMILY}", "Rubik", sans-serif` : `700 ${size}px "Rubik", system-ui, sans-serif`; };
    const totalW = () => {
      setFont();
      let s = 0;
      for (const ch of letters) s += ctx.measureText(ch).width;
      return s + GAP * size * Math.max(0, letters.length - 1);
    };
    while (totalW() > w - 24 && size > 16) size -= 2;
    setFont();
    ctx.fillStyle = "#CFD8E0";
    const gap = GAP * size;
    const tw = totalW();
    const y = h * 0.80;
    if (rtl) {
      let x = (w + tw) / 2; // right edge
      for (const ch of letters) {
        const cw = ctx.measureText(ch).width;
        x -= cw;
        ctx.fillText(ch, x, y);
        x -= gap;
      }
    } else {
      let x = (w - tw) / 2; // left edge
      const starts: { ch: string; x: number }[] = [];
      for (const ch of letters) {
        ctx.fillText(ch, x, y);
        starts.push({ ch, x });
        x += ctx.measureText(ch).width + gap;
      }
      // English print: where each letter starts (drawn after all the letters,
      // so no letter covers an arrow).
      if (latin) for (const st of starts) drawLetterStart(ctx, st.ch, st.x, y, size);
    }
  }

  useEffect(() => {
    // redraw on word or style change; English waits for its handwriting font
    let live = true;
    if (latin) void loadTraceFont(joined ? CURSIVE_FAMILY : PRINT_FAMILY).then(() => { if (live) guide(); });
    else guide();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word, joined]);
  useEffect(() => {
    const onR = () => guide();
    window.addEventListener("resize", onR);
    return () => window.removeEventListener("resize", onR);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function xy(e: React.PointerEvent) {
    const r = ref.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function down(e: React.PointerEvent) { drawing.current = true; last.current = xy(e); ref.current?.setPointerCapture(e.pointerId); }
  function move(e: React.PointerEvent) {
    if (!drawing.current || !last.current) return;
    const ctx = ref.current!.getContext("2d")!;
    const p = xy(e);
    ctx.strokeStyle = TEAL; ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(last.current.x, last.current.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last.current = p;
  }
  function up() { drawing.current = false; last.current = null; }

  return (
    <div>
      <canvas
        ref={ref}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        style={{ width: "100%", height: 150, touchAction: "none", borderRadius: 12, background: "#fff", border: "1px solid var(--hairline,#E5E7EB)", display: "block", cursor: "crosshair" }}
      />
      <button type="button" onClick={guide} style={{ marginTop: 8, background: "none", border: "1px solid var(--hairline,#E5E7EB)", borderRadius: 9, padding: "6px 14px", fontSize: 13, color: "var(--ink-muted,#6B7280)", cursor: "pointer" }}>
        ↺ {clearLabel}
      </button>
    </div>
  );
}

/**
 * area "practice" (Gadi 2026-10-22): the same page as a grown-up's
 * Practice at /exercises. Four cards (reading with a comprehension check,
 * getting ready for a test, dictation, learning a language) in place of the
 * child's three, adult copy, no "to do" strip or "add homework", and the
 * sections open straight from the cards. A child (a kid profile, or Kids
 * Mode on) is sent to Homework instead.
 */
export function SpellClient({ area = "homework" }: { area?: "homework" | "practice" } = {}) {
  const { lang, dir } = useLang();
  const adult = area === "practice";
  const pr = practiceCopy(lang);
  const hc = homeworkCopy(lang);
  const ic = intakeCopy(lang);
  const dc = dictCopy(lang);
  const href = useHref();
  const router = useRouter();
  const { user, plan, planReady, kidsAccess, familyRole, loading: authLoading } = useAuth();
  // Homework (the kids' area) is a Family tool (Gadi 2026-09-19, narrowed
  // 2026-10-06): a Deep account with kids access, i.e. the Family plan,
  // schools and the older standalone Deep plan. Not Clear, not Basic.
  // Practice is every Deep account (Individual too). Its dictation and test
  // cards are shown to Individual as well while PRACTICE_DICTATION_FOR_INDIVIDUAL
  // (practice-i18n.ts) is true, as it is now; set to false, they are Family only.
  const hasAccess = adult ? plan === "deep" : plan === "deep" && kidsAccess;
  const listTools = !adult || kidsAccess || PRACTICE_DICTATION_FOR_INDIVIDUAL;
  const navKey = adult ? ("practice" as const) : ("spell" as const);
  // A child keeps Homework: a kid profile, or Kids Mode on, lands there.
  const [kidsMode] = useKidsMode();
  useEffect(() => {
    if (!adult || authLoading || !planReady) return;
    if (familyRole === "kid" || (kidsAccess && kidsMode)) router.replace(href("/homework") + window.location.search);
  }, [adult, authLoading, planReady, familyRole, kidsAccess, kidsMode, router, href]);

  // The non-English side of every pair = the learner's own language. Gadi
  // 2026-09-19: make dictation work in every language, not only Hebrew↔English.
  // The English interface (the 41-language audit, 2026-12-26: an English family
  // saw Hebrew beside its English words): the other side is the family's home
  // language, guessed once from the browser's languages and changeable on the
  // dictation screen; with none, dictation is in English only. An English-only
  // family keeps the Hebrew pair data internally (the ready-made sets are
  // English and Hebrew, so nothing is generated), but the Hebrew is never shown.
  const HOME_KEY = "gadit-dict-home";
  const [homeLang, setHomeLang] = useState("");
  useEffect(() => {
    if (lang !== "en") return;
    let v: string | null = null;
    try { v = localStorage.getItem(HOME_KEY); } catch { /* no storage */ }
    if (v === null) {
      const ours = new Set(LANGUAGES.map((l) => l.code as string));
      for (const raw of (typeof navigator !== "undefined" ? navigator.languages ?? [] : [])) {
        const full = raw === "zh-TW" || raw === "zh-HK" ? "zh-TW" : raw.startsWith("zh") ? "zh-CN" : raw.split("-")[0].toLowerCase();
        const code = full === "iw" ? "he" : full === "tl" ? "fil" : full;
        if (code !== "en" && ours.has(code)) { v = code; break; }
      }
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHomeLang(v ?? "");
  }, [lang]);
  const chooseHome = (code: string) => { setHomeLang(code); try { localStorage.setItem(HOME_KEY, code); } catch { /* this visit only */ } };
  const englishOnly = lang === "en" && !homeLang;
  const nativeLang = lang === "en" ? (homeLang || "he") : lang;
  // Listen and pick from the child's own notebook: one set per language the
  // game can play (the child's language and English), 4+ words each.
  const [nbSets, setNbSets] = useState<{ side: "native" | "en"; code: string; words: WordPair[] }[]>([]);
  // Language names shown in the VIEWER's language (Hebrew user sees עברית/אנגלית).
  const nativeName = langNameIn(nativeLang, lang);
  const englishName = langNameIn("en", lang);
  const arrow = dir === "rtl" ? "←" : "→";
  const dirText = (d: Dir) => (d === "he2en" ? `${nativeName} ${arrow} ${englishName}`
    : d === "en2he" ? `${englishName} ${arrow} ${nativeName}`
    : (SAME_LANG[lang] ?? SAME_LANG.en).replace("{lang}", d === "he2he" ? nativeName : englishName));
  // The set's display title: he UI → Hebrew title; en UI → English title; any
  // other UI → the localized title we stored in titleHe when generating.
  const setTitle = (s: DictationSet) => (lang === "en" ? s.titleEn || s.titleHe : lang === "he" || nativeLang !== "he" ? s.titleHe : s.titleEn);

  const [qdir, setQdir] = useState<Dir>("he2en");
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (englishOnly && qdir !== "en2en") setQdir("en2en"); }, [englishOnly, qdir]);
  const [mode, setModeState] = useState<"type" | "trace">("type");
  // Dictation choices are asked once, on one screen, then remembered on this
  // device (Gadi 2026-10-12, the council): "which language do we write in?"
  // and "what do we hear?". Typing or tracing is a small switch inside the
  // exercise. "Change" on the exercise reopens the screen.
  const DIR_KEY = "gadit-dict-dir";
  const MODE_KEY = "gadit-dict-mode";
  const [dirRemembered, setDirRemembered] = useState(false);
  // "Listen and pick" (Gadi 2026-10-12, the council's one new practice):
  // hear a word, pick it from three of the same set. Same word sources as
  // dictation; asks once which language is heard.
  const PICK_KEY = "gadit-pick-lang";
  // "pic" (approved 2026-10-14): the same game with three PICTURES instead of
  // three written words, for children who don't read yet. Ready topics only
  // (lib/picture-pick.ts); one picture per word, made on first use for everyone.
  type Drill = "spell" | "pick" | "pic";
  const [drill, setDrillState] = useState<Drill>("spell");
  const drillRef = useRef<Drill>("spell");
  const setDrill = (d: Drill) => { drillRef.current = d; setDrillState(d); };
  const pc = picCopy(lang);
  // The pictures of the words being played ({ English word: url }), and the
  // progress while missing ones are drawn. `picFew`: fewer than three pictures.
  const [pics, setPics] = useState<Record<string, string>>({});
  const [picLoad, setPicLoad] = useState<null | { done: number; total: number }>(null);
  const [picFew, setPicFew] = useState(false);
  const picRun = useRef(0);
  const [pickLang, setPickLang] = useState<"native" | "en" | null>(null);
  // English only: a choice remembered on this device or saved with a list
  // never brings the hidden Hebrew side back.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (englishOnly && pickLang === "native") setPickLang("en"); }, [englishOnly, pickLang]);
  const [picked, setPicked] = useState<string | null>(null);
  const hearRef = useRef<HTMLSpanElement>(null);
  const [setupFor, setSetupFor] = useState<DictationSet | null>(null);
  const [setupWrite, setSetupWrite] = useState<"native" | "en">("en");
  const [setupHear, setSetupHear] = useState<"same" | "other">("other");
  const setMode = (m: "type" | "trace") => {
    setModeState(m);
    try { localStorage.setItem(MODE_KEY, m); } catch { /* this visit only */ }
  };
  // English tracing: print or joined (cursive), remembered on this device.
  const STYLE_KEY = "gadit-trace-style";
  const [traceStyle, setTraceStyleState] = useState<"print" | "cursive">("print");
  const setTraceStyle = (v: "print" | "cursive") => {
    setTraceStyleState(v);
    try { localStorage.setItem(STYLE_KEY, v); } catch { /* this visit only */ }
  };
  const [set, setSet] = useState<DictationSet | null>(null);
  const setIdRef = useRef<string>("");
  const [queue, setQueue] = useState<WordPair[]>([]);
  const [idx, setIdx] = useState(0);
  const [misses, setMisses] = useState<WordPair[]>([]);
  const [wrongEver, setWrongEver] = useState<Set<string>>(new Set());
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<null | "correct" | "wrong">(null);
  const [phase, setPhase] = useState<"pick" | "quiz" | "done">("pick");
  // Homework is three sections (Gadi 2026-10-12, after the six-AI council):
  // getting ready for a test (a dictation is a test too), learning words,
  // reading a text. Dictation is a way to practise, not a place. Each opens
  // its own view; the browser's back button returns to the sections.
  type HwView = "hub" | "test" | "learn" | "add" | "dict";
  const [hw, setHwState] = useState<HwView>("hub");
  // Getting ready for a test: first which test (the tiles), then the list box.
  const [testKind, setTestKind] = useState<null | "list">(null);
  // Dictation opened from the test tiles: its back button returns to them, not to Learning words.
  const [dictFromTest, setDictFromTest] = useState(false);
  const setHw = useCallback((v: HwView, fromTest = false) => {
    setHwState(v);
    setDictFromTest(v === "dict" && fromTest);
    if (v !== "test") setTestKind(null);
    try {
      const u = new URL(window.location.href);
      if (v === "hub") u.searchParams.delete("v"); else u.searchParams.set("v", v);
      window.history.pushState({ hw: v }, "", u.toString());
      window.scrollTo({ top: 0 });
    } catch { /* view still switches */ }
  }, []);
  useEffect(() => {
    const read = (e?: PopStateEvent) => {
      const v = new URLSearchParams(window.location.search).get("v");
      // The browser's back button also leaves an exercise or the setup screen,
      // so the page always matches the address (navigation QA, 2026-10-12).
      if (e) { setSetupFor(null); setPhase("pick"); setTestKind(null); }
      // ?v=dict and ?v=langs were the old four cards' views.
      setHwState(v === "test" ? "test" : v === "add" ? "add" : v === "dict" ? "dict" : v === "learn" || v === "langs" ? "learn" : "hub");
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  // "To do": only what a grown-up set (a word list with its test date,
  // or a lesson from workbook pages), never a generic suggestion.
  const [tonight, setTonight] = useState<null | { title: string; words: number; testDate: string | null; lesson: boolean }>(null);
  // What a grown-up added through "add homework" (stage 2); it wins over the
  // older learning-card list. learnLang = the language workbook pages use.
  const [task, setTask] = useState<SavedTask | null>(null);
  const [taskReady, setTaskReady] = useState(false);
  const [learnLang, setLearnLang] = useState<string | null>(null);
  const [intakeFiles, setIntakeFiles] = useState<File[] | null>(null);
  const bigPhotoRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  // "Photograph" only where there is a camera to open (phones, tablets);
  // on a computer the same button would open the file picker (Gadi 2026-10-12).
  const [canCamera, setCanCamera] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the device
    try { setCanCamera(window.matchMedia("(pointer: coarse)").matches); } catch { /* upload only */ }
  }, []);
  const takeFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (f.length) { setIntakeFiles(f); setHw("add"); }
  };
  // Practice has no "to do" strip and no "add homework", and its list
  // sections are Family tools: an address that opens one of them without
  // access (?v=test, ?v=dict, ?v=add) shows the cards.
  useEffect(() => {
    if (!adult) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address asked for a section this account does not have
    if (hw === "add" || (!listTools && (hw === "test" || hw === "dict"))) setHwState("hub");
  }, [adult, hw, listTools]);
  useEffect(() => {
    if (!user || adult) return;
    let alive = true;
    void (async () => {
      const headers = { Authorization: `Bearer ${await user.getIdToken()}` };
      try {
        const r = await fetch("/api/homework-task", { headers, cache: "no-store" });
        const j = (await r.json().catch(() => ({}))) as { task?: SavedTask | null };
        if (alive) setTask(j.task ?? null);
      } catch { /* no task card */ }
      if (alive) setTaskReady(true);
      try {
        const r = await fetch(`/api/learn?ui=${encodeURIComponent(lang)}`, { headers, cache: "no-store" });
        const j = await r.json();
        if (!alive) return;
        setLearnLang(j?.profile?.lang ?? (Array.isArray(j?.targets) ? j.targets[0] ?? null : null));
        const list = j?.stats?.list as { total: number; testDate: string | null } | null | undefined;
        if (!list || !list.total) return;
        setTonight({ title: j.lesson?.topic ?? "", words: list.total, testDate: list.testDate ?? null, lesson: !!j.lesson });
      } catch { /* no strip */ }
    })();
    return () => { alive = false; };
  }, [user, lang, adult]);

  // Open the saved task: a list starts its dictation, a text opens in the
  // reader inside Homework, workbook pages play their lesson.
  function openTask(tk: SavedTask) {
    setDrill("spell");
    if (tk.kind === "list" && tk.words && tk.words.length >= 2) {
      begin({ id: `hw-${tk.at}`, icon: "📝", titleEn: tk.title || ic.kList, titleHe: tk.title || ic.kList, words: tk.words, src: tk.src });
    } else if (tk.kind === "text" && tk.text) {
      try { sessionStorage.setItem("gadit-reader-text", tk.text); } catch { /* the reader opens empty */ }
      router.push(href("/read?from=homework"));
    } else if (tk.kind === "pages") {
      router.push(href("/play?lesson=photo"));
    }
  }
  async function removeTask() {
    if (!user) return;
    setTask(null);
    try { await fetch("/api/homework-task", { method: "DELETE", headers: { Authorization: `Bearer ${await user.getIdToken()}` } }); } catch { /* gone locally */ }
  }
  const [celebration, setCelebration] = useState("");
  // Bumped on a successful finish → fires the full-screen confetti burst
  // (same KidsCelebration used on rank-up), Gadi 2026-09-19.
  const [celebrateId, setCelebrateId] = useState(0);
  // Previously practiced sets, to re-practice a whole series (esp. missed
  // words). Shown at the top of the pick screen. Gadi 2026-09-19.
  const [history, setHistory] = useState<Array<{
    setId: string; title: string; icon: string; direction?: string;
    timesPracticed?: number; lastScore?: number; lastTotal?: number; custom?: boolean;
  }>>([]);
  // The child's own lists (Gat's request, Gadi 2026-10-15): a name for each
  // new list, rename and delete in "My practice".
  const [listName, setListName] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; value: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState("");
  const kidFirst = (user?.displayName ?? "").trim().split(/\s+/)[0] ?? "";
  const defaultListName = () => {
    const n = history.filter((h) => h.custom || h.setId.startsWith("custom_")).length + 1;
    return kidFirst ? ml("defaultNameKid", lang, { name: kidFirst, n }) : ml("defaultName", lang, { n });
  };
  // Save a list the child just made, named, before it is practiced.
  async function saveNewList(words: WordPair[], name: string, icon: string) {
    if (!user) return;
    try {
      await fetch("/api/dictation-sets", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ setId: hashWords(words), title: name, icon, direction: qdir, words, saveOnly: true }),
      });
      void loadHistory();
    } catch { /* the practice still runs */ }
  }
  async function renameList(id: string, title: string) {
    const name = title.trim();
    setRenaming(null);
    if (!user || !name) return;
    setHistory((h) => h.map((x) => (x.setId === id ? { ...x, title: name, custom: true } : x)));
    try {
      await fetch("/api/dictation-sets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ setId: id, title: name }),
      });
    } catch { /* shown locally */ }
  }
  async function deleteList(id: string) {
    setConfirmDel("");
    if (!user) return;
    setHistory((h) => h.filter((x) => x.setId !== id));
    try {
      await fetch("/api/dictation-sets?id=" + encodeURIComponent(id), { method: "DELETE", headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
    } catch { /* removed locally */ }
  }
  const listCamRef = useRef<HTMLInputElement>(null);
  const upRef = useRef<HTMLInputElement>(null);
  const [topic, setTopic] = useState("");
  const [listText, setListText] = useState("");
  const [creating, setCreating] = useState(false);
  const [createMsg, setCreateMsg] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Photograph a workbook page (Gadi 2026-10-11, the same reader as "every
  // word"): the page is read, its words become the dictation straight away.
  const photoRef = useRef<HTMLInputElement>(null);
  async function fromPhoto(file: File) {
    if (!user || creating) return;
    setCreating(true);
    setCreateMsg(t("photoReading", lang));
    try {
      const fd = await ocrForm(file);
      fd.append("kind", "words"); // a spelling list: Hebrew is read with its niqqud
      const r = await fetch("/api/ocr", { method: "POST", headers: { Authorization: `Bearer ${await user.getIdToken()}` }, body: fd });
      const j = (await r.json().catch(() => ({}))) as { text?: string };
      const text = (j.text ?? "").trim();
      if (!r.ok || text.length < 2) { setCreateMsg(t("photoFail", lang)); return; }
      setCreating(false);
      await createFromList(text, true);
    } catch {
      setCreateMsg(t("photoFail", lang));
    } finally {
      setCreating(false);
    }
  }

  async function createFromList(override?: string, photo = false) {
    setDrill("spell");
    const lt = (override ?? listText).trim();
    if (lt.length < 2 || creating || !user) return;
    setCreating(true);
    setCreateMsg("");
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/spell-set", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ list: lt, uiLang: lang, nativeLang, ...(photo ? { fromPhoto: true } : {}) }),
      });
      const data = (await res.json().catch(() => ({}))) as { safe?: boolean; title?: string; words?: WordPair[] };
      if (!res.ok || !data.safe || !Array.isArray(data.words) || data.words.length < 2) {
        setCreateMsg(data.safe === false ? t("unsafe", lang) : t("createErr", lang));
        return;
      }
      const name = listName.trim() || defaultListName();
      // A long list (a whole school list, Gadi 2026-10-27) becomes several
      // saved lists of up to 40 words, "name (1/7)", and the first one starts.
      const parts = splitList(data.words, 40);
      const partName = (i: number) => (parts.length > 1 ? `${name} (${i + 1}/${parts.length})` : name);
      begin({ id: "custom", icon: "📝", titleEn: partName(0), titleHe: partName(0), words: parts[0], src: listSourceOf(lt, data.words, nativeLang) });
      void (async () => { for (let i = 0; i < parts.length; i++) await saveNewList(parts[i], partName(i), "📝"); })();
      setListText("");
      setListName("");
    } catch {
      setCreateMsg(t("createErr", lang));
    } finally {
      setCreating(false);
    }
  }

  async function createSet() {
    const tp = topic.trim();
    if (tp.length < 2 || creating || !user) return;
    setCreating(true);
    setCreateMsg("");
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/spell-set", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ topic: tp, uiLang: lang, nativeLang }),
      });
      const data = (await res.json().catch(() => ({}))) as { safe?: boolean; title?: string; words?: WordPair[] };
      if (!res.ok || !data.safe || !Array.isArray(data.words) || data.words.length < 3) {
        setCreateMsg(data.safe === false ? t("unsafe", lang) : t("createErr", lang));
        return;
      }
      const name = listName.trim() || data.title || tp;
      begin({ id: "custom", icon: "✨", titleEn: name, titleHe: name, words: data.words });
      void saveNewList(data.words, name, "✨");
      setTopic("");
      setListName("");
    } catch {
      setCreateMsg(t("createErr", lang));
    } finally {
      setCreating(false);
    }
  }

  // Start a curated category. The built-in sets are Hebrew↔English, so for a
  // learner whose language isn't Hebrew we generate the SAME topic in their
  // language on the fly (cached server-side per language). Gadi 2026-09-19.
  const [loadingCat, setLoadingCat] = useState<string>("");
  // The Ministry's Band sets (Israeli interface languages): English words,
  // paired in the child's language by /api/spell-set, cached per set.
  const [bandSel, setBandSel] = useState<"band1" | "band2">("band1");
  // Topics first, then that topic's parts (not 70 tiles at once).
  const [bandTopic, setBandTopic] = useState<string | null>(null);
  // The picture game: Band I topics a picture can tell apart.
  const bandShown = drill === "pic" ? BAND_SETS.filter(isPicBandSet) : BAND_SETS.filter((b) => b.band === bandSel);
  const bandShownKey = drill === "pic" ? "band1" : bandSel;
  async function startBand(b: BandSet) {
    if (!user || loadingCat) return;
    setLoadingCat(b.id);
    setCreateMsg("");
    try {
      const res = await fetch("/api/spell-set", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ list: b.words.join(", "), uiLang: lang, nativeLang, cacheId: b.id }),
      });
      const data = (await res.json().catch(() => ({}))) as { safe?: boolean; words?: WordPair[] };
      if (!res.ok || !data.safe || !Array.isArray(data.words) || data.words.length < 2) { setCreateMsg(t("createErr", lang)); return; }
      const title = bandSetTitle(b, lang);
      begin({ id: `moe-${b.id}`, icon: BAND_TOPIC_ICON[b.topic] ?? "📘", titleEn: bandSetTitle(b, "en"), titleHe: title, words: data.words });
    } catch {
      setCreateMsg(t("createErr", lang));
    } finally {
      setLoadingCat("");
    }
  }

  async function startCategory(s: DictationSet) {
    if (nativeLang === "he") { begin(s); return; }
    const curated = nativeSet(nativeLang, s.id);
    if (curated) { begin({ id: s.id, icon: s.icon, titleEn: s.titleEn, titleHe: curated.title, words: curated.words }); return; }
    if (!user || loadingCat) return;
    setLoadingCat(s.id);
    setCreateMsg("");
    try {
      const idToken = await user.getIdToken();
      // The picture game keeps the topic's own English words (each has its
      // picture), paired in the child's language and cached per topic.
      const res = await fetch("/api/spell-set", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify(drillRef.current === "pic"
          ? { list: s.words.map((w) => w.en).join(", "), uiLang: lang, nativeLang, cacheId: `dict-${s.id}` }
          : { topic: s.titleEn, uiLang: lang, nativeLang }),
      });
      const data = (await res.json().catch(() => ({}))) as { safe?: boolean; title?: string; words?: WordPair[] };
      if (!res.ok || !data.safe || !Array.isArray(data.words) || data.words.length < 3) {
        setCreateMsg(t("createErr", lang));
        return;
      }
      // Keep the curated icon + stable id so re-practice + history line up.
      begin({ id: s.id, icon: s.icon, titleEn: s.titleEn, titleHe: drillRef.current === "pic" ? getCatTitle(s.id, lang) : data.title || s.titleEn, words: data.words });
    } catch {
      setCreateMsg(t("createErr", lang));
    } finally {
      setLoadingCat("");
    }
  }

  // Save the practiced set to the kid's notebook ("Dictations" section) so they
  // can come back and re-practice it. Fire-and-forget.
  async function saveSet() {
    if (!user || !set || !setIdRef.current) return;
    try {
      const idToken = await user.getIdToken();
      await fetch("/api/dictation-sets", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({
          setId: setIdRef.current,
          title: setTitle(set),
          icon: set.icon,
          direction: qdir,
          words: set.words,
          score: set.words.length - wrongEver.size,
          total: set.words.length,
        }),
      });
      void loadHistory();
    } catch { /* non-blocking */ }
  }

  // Tell the parent the child finished a dictation (push + email if enabled).
  // Silent no-op for non-kids — the endpoint decides. Gadi 2026-09-19.
  async function notifyParentDictation() {
    if (!user || !set) return;
    // Also a completed practice for the rank (2026-10-21).
    await notifyActivity(user, { kind: "spell", label: setTitle(set), score: set.words.length - wrongEver.size, total: set.words.length });
  }

  // Open a previously practiced set from the history list.
  async function openSaved(setId: string) {
    if (!user) return;
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/dictation-sets?id=" + encodeURIComponent(setId), { headers: { Authorization: `Bearer ${idToken}` } });
      if (!res.ok) return;
      const data = (await res.json()) as { set?: { setId?: string; title?: string; icon?: string; direction?: string; words?: WordPair[] } };
      const sv = data.set;
      if (sv && Array.isArray(sv.words) && sv.words.length >= 2) {
        if (isDir(sv.direction)) setQdir(sv.direction);
        start({ id: sv.setId || setId, icon: sv.icon || "📝", titleEn: sv.title || "", titleHe: sv.title || "", words: sv.words });
      }
    } catch { /* ignore */ }
  }

  // Load the kid's practiced-sets history for the pick screen.
  const loadHistory = useCallback(async () => {
    if (!user) return;
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/dictation-sets", { headers: { Authorization: `Bearer ${idToken}` } });
      if (!res.ok) return;
      const data = (await res.json()) as { sets?: typeof history };
      if (Array.isArray(data.sets)) setHistory(data.sets);
    } catch { /* best-effort */ }
  }, [user]);
  useEffect(() => { void loadHistory(); }, [loadHistory]);

  // Deep link: /homework?set=<id> re-opens a saved set to practice again.
  useEffect(() => {
    if (!user) return;
    let id = "";
    try { id = new URLSearchParams(window.location.search).get("set") || ""; } catch { /* ignore */ }
    if (!id) return;
    (async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch("/api/dictation-sets?id=" + encodeURIComponent(id), { headers: { Authorization: `Bearer ${idToken}` } });
        if (!res.ok) return;
        const data = (await res.json()) as { set?: { setId?: string; title?: string; icon?: string; direction?: string; words?: WordPair[] } };
        const sv = data.set;
        if (sv && Array.isArray(sv.words) && sv.words.length >= 2) {
          if (isDir(sv.direction)) setQdir(sv.direction);
          start({ id: sv.setId || id, icon: sv.icon || "📝", titleEn: sv.title || "", titleHe: sv.title || "", words: sv.words });
        }
      } catch { /* ignore */ }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // The "he" slot holds the native-language word (see WordPair note).
  const sameLang = qdir === "he2he" || qdir === "en2en";
  const nativeSide = qdir === "he2en" || qdir === "he2he";
  const promptOf = (w: WordPair) => (nativeSide ? w.he : w.en);
  const answerOf = (w: WordPair) => (qdir === "he2en" || qdir === "en2en" ? w.en : w.he);
  // Same-language: the word in the other language, as a hint to the meaning.
  // The small hint under a same-language dictation: the child's own word for an
  // English list (en2en). A Hebrew dictation shows none: the English beside it
  // looked like "something in English" to a mother (Chemda 2026-12-16).
  const hintOf = (w: WordPair) => (qdir === "he2he" || englishOnly ? "" : w.he);
  const answerLang = qdir === "he2en" || qdir === "en2en" ? "en" : nativeLang;
  const promptLang = nativeSide ? nativeLang : "en";
  const answerRtl = RTL_SET.has(answerLang);
  const promptRtl = RTL_SET.has(promptLang);

  const current = queue[idx] ?? null;
  const pickSide = (w: WordPair) => (pickLang === "en" ? w.en : w.he);
  const pickAudio = pickLang === "en" ? "en" : nativeLang;
  const pickOptions = useMemo(() => {
    if (drill !== "pick" || !current || !set) return [] as string[];
    const ans = pickSide(current);
    const others = [...new Set(set.words.map(pickSide))].filter((x) => x && norm(x) !== norm(ans));
    return stableShuffle([ans, ...stableShuffle(others, ans).slice(0, 2)], ans + idx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drill, current, set, pickLang, idx]);
  // The picture game: the right picture and two that cannot be it, from
  // another topic first (lib/picture-pick.ts, Gadi 2026-10-19). Fixed for
  // the round, while more pictures keep arriving in the background.
  const picOptsRef = useRef(new Map<string, string[]>());
  const picOptions = useMemo(() => {
    if (drill !== "pic" || !current) return [] as string[];
    const ans = norm(current.en);
    const k = `${idx}|${ans}`;
    const known = picOptsRef.current.get(k);
    if (known) return known;
    const others = picDistractors(ans, Object.keys(pics).filter((x) => pics[x] !== pics[ans]), ans + idx);
    const opts = stableShuffle([ans, ...others], ans + idx);
    picOptsRef.current.set(k, opts);
    return opts;
  }, [drill, current, pics, idx]);
  // The word plays by itself on every new question.
  useEffect(() => {
    if (phase !== "quiz" || drill === "spell" || !current) return;
    const tm = setTimeout(() => hearRef.current?.querySelector("button")?.click(), 350);
    return () => clearTimeout(tm);
  }, [phase, drill, current, idx]);
  // Leaving the game stops drawing the pictures still missing.
  useEffect(() => {
    if (phase !== "quiz") picRun.current++;
  }, [phase]);
  const total = set?.words.length ?? 0;

  // Remembered choices on this device.
  useEffect(() => {
    try {
      const d = localStorage.getItem(DIR_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the device
      if (isDir(d)) { setQdir(d); setDirRemembered(true); }
      const m = localStorage.getItem(MODE_KEY);
      if (m === "type" || m === "trace") setModeState(m);
      const ts = localStorage.getItem(STYLE_KEY);
      if (ts === "print" || ts === "cursive") setTraceStyleState(ts);
      const pl = localStorage.getItem(PICK_KEY);
      if (pl === "native" || pl === "en") setPickLang(pl);
    } catch { /* ask each time */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (hw !== "dict" || drill !== "pick" || !user) return;
    let cancelled = false;
    void (async () => {
      try {
        const r = await fetch("/api/notebook", { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        if (!r.ok) return;
        const items = ((await r.json()).items ?? []) as { word?: string; language?: string }[];
        const by: Record<string, string[]> = {};
        for (const it of items) {
          const w = (it.word ?? "").trim();
          const code = NB_LANG[(it.language ?? "").trim().toLowerCase()];
          if (!w || !code) continue;
          const list = (by[code] ??= []);
          if (!list.includes(w)) list.push(w);
        }
        const out: { side: "native" | "en"; code: string; words: WordPair[] }[] = [];
        const sides: ReadonlyArray<readonly ["native" | "en", string]> = englishOnly ? [["en", "en"]] : [["native", nativeLang], ["en", "en"]];
        for (const [side, code] of sides) {

          const ws = by[code] ?? [];
          if (ws.length >= 4) out.push({ side, code, words: ws.map((w) => ({ en: w, he: w })) });
        }
        if (!cancelled) setNbSets(out);
      } catch { /* no notebook card */ }
    })();
    return () => { cancelled = true; };
  }, [hw, drill, user, nativeLang, englishOnly]);

  function startNotebook(nb: { side: "native" | "en"; code: string; words: WordPair[] }) {
    const words = [...nb.words].sort(() => Math.random() - 0.5).slice(0, 10);
    const [title] = NB_COPY[lang] ?? NB_COPY.en;
    setPickLang(nb.side); // this set only: not saved as the device's choice
    start({ id: `notebook-${nb.code}`, icon: "📒", titleEn: title, titleHe: title, words });
  }

  /** Start a set: straight away when the choices are known, else ask once. */
  function begin(s: DictationSet) {
    // English only: there is one language, so there is nothing to ask.
    if (englishOnly) {
      if (drillRef.current === "spell") setQdir("en2en"); else setPickLang("en");
      start(s);
      return;
    }
    if (drillRef.current !== "spell") {
      if (pickLang) { start(s); return; }
      setSetupWrite(nativeLang === "he" ? "en" : "native");
      setSetupFor(s);
      try { window.scrollTo({ top: 0 }); } catch { /* fine */ }
      return;
    }
    // A list given in the child's own letters is a dictation in that language:
    // it opens on native-to-native, shown so the parent sees it, even when the
    // device remembers another direction (Chemda 2026-12-16).
    if (s.src === "native" && qdir !== "he2he") {
      setSetupWrite("native");
      setSetupHear("same");
      setSetupFor(s);
      try { window.scrollTo({ top: 0 }); } catch { /* fine */ }
      return;
    }
    if (s.src === "en" && qdir === "he2he") {
      setSetupWrite("en");
      setSetupHear("other");
      setSetupFor(s);
      try { window.scrollTo({ top: 0 }); } catch { /* fine */ }
      return;
    }
    if (dirRemembered) { start(s); return; }
    setSetupWrite(qdir === "he2en" || qdir === "en2en" ? "en" : "native");
    setSetupHear(qdir === "he2he" || qdir === "en2en" ? "same" : "other");
    setSetupFor(s);
    try { window.scrollTo({ top: 0 }); } catch { /* fine */ }
  }
  function confirmSetup() {
    if (!setupFor) return;
    if (drillRef.current !== "spell") {
      setPickLang(setupWrite);
      try { localStorage.setItem(PICK_KEY, setupWrite); } catch { /* this visit only */ }
      const s1 = setupFor;
      setSetupFor(null);
      start(s1);
      return;
    }
    const d: Dir = setupWrite === "en" ? (setupHear === "same" ? "en2en" : "he2en") : (setupHear === "same" ? "he2he" : "en2he");
    setQdir(d);
    setDirRemembered(true);
    try { localStorage.setItem(DIR_KEY, d); } catch { /* this visit only */ }
    const s0 = setupFor;
    setSetupFor(null);
    start(s0);
  }

  function start(s: DictationSet) {
    setIdRef.current = s.id === "custom" ? hashWords(s.words) : s.id;
    const shuffled = [...s.words].sort(() => Math.random() - 0.5);
    setSet(s);
    setQueue(shuffled);
    setIdx(0);
    setMisses([]);
    setWrongEver(new Set());
    setTyped("");
    setResult(null);
    setPicked(null);
    setPhase("quiz");
    picOptsRef.current.clear();
    if (drillRef.current === "pic") void loadPictures(s);
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  /** The picture game: the topic's pictures and other topics' pictures from
   *  the shared cache in one request, the missing ones drawn now, five at a
   *  time (once per word for everyone). The game starts as soon as one round
   *  is ready and each word joins it when its picture lands (Gadi
   *  2026-10-19: 0/10 for ten seconds, 30 to 40 seconds in all). Only words
   *  with a picture and two safe other pictures are played. */
  async function loadPictures(s: DictationSet) {
    if (!user) return;
    const run = ++picRun.current;
    const words = [...new Set(s.words.map((w) => norm(w.en)).filter(Boolean))];
    const pool = picPool(words);
    setPics({});
    setPicFew(false);
    setQueue([]);
    setIdx(0);
    setPicLoad({ done: 0, total: words.length });
    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` };
    let have: Record<string, string> = {};
    try {
      const r = await fetch("/api/pick-pictures", { method: "POST", headers, body: JSON.stringify({ words: [...words, ...pool] }) });
      const got = ((await r.json().catch(() => ({}))) as { images?: Record<string, string> }).images ?? {};
      for (const [w, url] of Object.entries(got)) have[norm(w)] = url;
    } catch { /* drawn below */ }
    if (run !== picRun.current) return;
    // Other topics' pictures the rounds still need come first, then the set's own.
    const extra = picPoolToDraw(words, pool, new Set(Object.keys(have)));
    const missing = words.filter((w) => !have[w]);
    const toDraw = [...extra, ...missing];
    const total = words.length + extra.length;
    let done = total - toDraw.length;
    setPicLoad({ done, total });
    // Words join the game as soon as their round can be played.
    const queued = new Set<string>();
    const release = () => {
      const ready = s.words.filter((w) => {
        const k = norm(w.en);
        if (queued.has(k) || !have[k]) return false;
        return picDistractors(k, Object.keys(have).filter((x) => have[x] !== have[k]), k).length >= 2;
      });
      if (!ready.length) return;
      for (const w of ready) queued.add(norm(w.en));
      // Fetch the pictures now, so the round shows them at once.
      for (const url of Object.values(have)) { try { new Image().src = url; } catch { /* shown when needed */ } }
      setPics({ ...have });
      setQueue((q) => [...q, ...[...ready].sort(() => Math.random() - 0.5)]);
    };
    release();
    let at = 0;
    let stop = false;
    const worker = async () => {
      while (!stop && run === picRun.current) {
        const w = toDraw[at++];
        if (w === undefined) return;
        try {
          const r = await fetch("/api/pick-pictures", { method: "POST", headers, body: JSON.stringify({ words: [w], create: true }) });
          // The monthly limit or no access: stop asking, play what there is.
          if (r.status === 429 || r.status === 402 || r.status === 401) stop = true;
          const url = ((await r.json().catch(() => ({}))) as { images?: Record<string, string> }).images?.[w];
          if (url) have = { ...have, [w]: url };
        } catch { /* this word is left out */ }
        done++;
        if (run !== picRun.current) return;
        setPicLoad({ done, total });
        release();
      }
    };
    await Promise.all([worker(), worker(), worker(), worker(), worker()]);
    if (run !== picRun.current) return;
    setPicLoad(null);
    const played = s.words.filter((w) => queued.has(norm(w.en)));
    if (!played.length) { setPicFew(true); return; }
    setSet({ ...s, words: played });
  }

  function check() {
    if (!current || result) return;
    const ok = norm(typed) === norm(answerOf(current));
    if (ok) {
      setResult("correct");
    } else {
      setResult("wrong");
      setMisses((m) => [...m, current]);
      setWrongEver((s) => new Set(s).add(promptOf(current) + "|" + answerOf(current)));
    }
  }

  function choose(opt: string) {
    if (!current || result) return;
    setPicked(opt);
    if (norm(opt) === norm(pickSide(current))) {
      setResult("correct");
      setTimeout(() => nextRef.current(), 900);
    } else {
      setResult("wrong");
      setMisses((m) => [...m, current]);
      setWrongEver((s) => new Set(s).add(pickSide(current) + "|pick"));
    }
  }

  // The picture game: the option is the picture's English word.
  function choosePic(en: string) {
    if (!current || result) return;
    setPicked(en);
    if (norm(en) === norm(current.en)) {
      setResult("correct");
      setTimeout(() => nextRef.current(), 1100);
    } else {
      setResult("wrong");
      setMisses((m) => [...m, current]);
      setWrongEver((s) => new Set(s).add(current.en + "|pic"));
    }
  }

  function next() {
    setResult(null);
    setTyped("");
    setPicked(null);
    // The picture game while pictures are still being drawn: wait for the
    // next word on the "getting the pictures ready" screen.
    if (idx + 1 < queue.length || (drill === "pic" && picLoad)) {
      setIdx(idx + 1);
      setTimeout(() => inputRef.current?.focus(), 50);
      return;
    }
    // End of this pass. Re-quiz the misses, or finish.
    if (misses.length > 0) {
      setQueue(misses);
      setMisses([]);
      setIdx(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      // "Listen and pick" is not a dictation: not saved under "my dictations",
      // reported to the parent as its own activity.
      // The picture game counts as the same "listen and pick" practice.
      if (drill === "spell") void saveSet();
      setCelebration(randomCelebration(lang));
      setCelebrateId((n) => n + 1);
      setPhase("done");
      if (drill === "spell") void notifyParentDictation();
      else if (set) void notifyActivity(user, { kind: "pick", label: setTitle(set), score: set.words.length - wrongEver.size, total: set.words.length });
    }
  }
  const nextRef = useRef(next);
  nextRef.current = next;
  // The pictures finished while the child was waiting for one more word:
  // the pass ends as usual (misses again, or done).
  useEffect(() => {
    if (phase === "quiz" && drill === "pic" && !picLoad && !picFew && queue.length > 0 && idx >= queue.length) nextRef.current();
  }, [phase, drill, picLoad, picFew, queue.length, idx]);

  // Letter-level highlight of the correct answer vs what the kid typed.
  function AnswerDiff({ answer, typedVal }: { answer: string; typedVal: string }) {
    const a = answer.split("");
    const ty = typedVal.trim();
    return (
      <span dir={answerRtl ? "rtl" : "ltr"} style={{ fontWeight: 800, fontSize: 22, letterSpacing: 1 }}>
        {a.map((ch, i) => {
          const wrong = norm(ty[i] ?? "") !== norm(ch);
          return (
            <span key={i} style={{ color: wrong ? "#B91C1C" : TEAL, textDecoration: wrong ? "underline" : "none" }}>{ch}</span>
          );
        })}
      </span>
    );
  }


  // Sign-in is still being restored: a quiet frame, never the sign-in
  // prompt (Gadi 2026-10-12: it flashed for signed-in users).
  if (authLoading) {
    return <ToolPage active={navKey} width={640}><div style={{ minHeight: 240 }} /></ToolPage>;
  }
  if (!user) {
    return (
      <ToolPage active={navKey} width={640}>
        <div>
          <div style={{ textAlign: "center", marginTop: 80 }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>✍️</div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: "var(--ink,#0B1220)" }}>{t("loginTitle", lang)}</h1>
          </div>
        </div>
      </ToolPage>
    );
  }

  // Family / Deep only. Wait for the plan to resolve (planReady) so a paying
  // subscriber never sees the gate flash, then send non-Deep users to pricing.
  if (planReady && !hasAccess) {
    return (
      <ToolPage active={navKey} width={640}>
        <div>
          <div style={{ textAlign: "center", marginTop: 70 }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>✍️</div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: "var(--ink,#0B1220)", marginBottom: 8 }}>{adult ? pr.nav : t("title", lang)}</h1>
            {/* whose idea the dictation trainer was (Gadi 2026-11-12) */}
            {!adult && inventedBy("spell", lang) ? <div style={{ display: "inline-block", margin: "0 0 10px", padding: "2px 12px", borderRadius: 999, background: "#fff3c4", color: "#5b3a00", fontSize: 13, fontWeight: 800 }}>💡 {inventedBy("spell", lang)}</div> : null}
            {/* Inside the Play / iOS app: one neutral line, no plan or link. */}
            <p className="gd-buy" style={{ fontSize: 15, color: "var(--ink-muted,#6B7280)", maxWidth: "42ch", margin: "0 auto 20px" }}>
              {adult ? pr.gate : misc("spellGate", lang)}
            </p>
            <p className="gd-play-only" style={{ fontSize: 15, color: "var(--ink-muted,#6B7280)", maxWidth: "42ch", margin: "0 auto 20px" }}>
              {playNotActive(lang)}
            </p>
            <AppIntentPing feature="dictation" />
            <Link className="gd-buy" href={href(adult ? "/pricing" : "/families")} style={{ display: "inline-block", padding: "12px 24px", borderRadius: 12, background: TEAL, color: "#fff", fontSize: 15, fontWeight: 700, textDecoration: "none" }}>
              {misc("seePlans", lang)}
            </Link>
          </div>
        </div>
      </ToolPage>
    );
  }

  // The shared tool frame (Gadi 2026-10-11): the top bar stays, the title
  // looks like every other tool's.
  return (
    // Learning words is a grid of tiles as wide as the games' grid (four in a row).
    <ToolPage active={navKey} width={phase === "pick" && !setupFor && ((hw === "learn" && !adult) || (hw === "test" && !testKind) || (hw === "hub" && adult && listTools)) ? 880 : 640} title={phase !== "pick" || hw === "hub" ? (adult ? pr.nav : hc.title) : setupFor || hw === "dict" ? (drill === "pic" ? pc.name : drill === "pick" ? dc.pickName : adult ? pr.dict : dc.name) : hw === "add" ? ic.add : adult ? (hw === "learn" ? pr.lang : pr.test) : hc[hw]} sub={phase === "pick" && hw === "hub" ? (adult ? pr.sub : hc.sub) : undefined}>
      <div style={{ fontFamily: '"Rubik", system-ui, sans-serif' }}>
        {phase === "pick" && hw === "hub" && adult && (
          <div className="wb-hw-hub">
            {/* Practice (Gadi 2026-10-22): the four cards, in his order. */}
            <div className={`wb-hw-grid wb-hw-tiles wb-pr-grid${listTools ? " is-four" : ""}`}>
              <Link href={href("/read?from=practice")} className="wb-play-card has-cover wb-play-cat-precision">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="wb-play-card-cover" src="/play/hw-read.webp" alt="" width={720} height={480} />
                <span className="wb-play-card-text"><span className="wb-play-card-title">{pr.read}</span><span className="wb-play-card-desc">{pr.readD}</span></span>
              </Link>
              {listTools && (
                <button type="button" className="wb-play-card has-cover wb-play-cat-origin" onClick={() => setHw("test")}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="wb-play-card-cover" src="/play/hw-test.webp" alt="" width={720} height={480} />
                  <span className="wb-play-card-text"><span className="wb-play-card-title">{pr.test}</span><span className="wb-play-card-desc">{pr.testD}</span></span>
                </button>
              )}
              {listTools && (
                <button type="button" className="wb-play-card has-cover wb-play-cat-structure" onClick={() => { setDrill("spell"); setHw("dict"); }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="wb-play-card-cover" src="/play/hw-dict.webp" alt="" width={720} height={480} />
                  <span className="wb-play-card-text"><span className="wb-play-card-title">{pr.dict}</span><span className="wb-play-card-desc">{pr.dictD}</span></span>
                </button>
              )}
              <button type="button" className="wb-play-card has-cover wb-play-cat-notebook" onClick={() => setHw("learn")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="wb-play-card-cover" src="/play/hw-lessons.webp" alt="" width={720} height={480} />
                <span className="wb-play-card-text"><span className="wb-play-card-title">{pr.lang}</span><span className="wb-play-card-desc">{pr.langD}</span></span>
              </button>
            </div>
          </div>
        )}
        {phase === "pick" && hw === "hub" && !adult && (
          <div className="wb-hw-hub">
            {task && (
              <div className="wb-hw-tonight">
                <button type="button" className="wb-hw-tonight-main" onClick={() => openTask(task)}>
                  <GaditIcon name="todo" size={40} className="wb-hw-tonight-ico" />
                  <span className="wb-hw-tonight-k">{hc.tonight}</span>
                  <span className="wb-hw-tonight-t">
                    {task.title || (task.kind === "list" ? ic.kList : task.kind === "text" ? ic.kText : ic.kPages)}
                    {task.kind === "list" && task.words && <span className="wb-hw-tonight-d"> · <span dir="ltr" style={{ unicodeBidi: "isolate" }}>{task.words.length}</span> {misc("words", lang)}</span>}
                    {task.testDate && <span className="wb-hw-tonight-d"> · {hc.testOn} <span dir="ltr" style={{ unicodeBidi: "isolate" }}>{fmtDate(task.testDate)}</span></span>}
                  </span>
                  <span className="wb-hw-tonight-go">{hc.start}</span>
                </button>
                <button type="button" className="wb-hw-tonight-x" aria-label={ic.remove} title={ic.remove} onClick={() => void removeTask()}>✕</button>
              </div>
            )}
            {!task && tonight && (
              <button type="button" className="wb-hw-tonight"
                onClick={() => (tonight.lesson ? router.push(href("/play?lesson=photo")) : setHw("learn"))}>
                <span className="wb-hw-tonight-k">{hc.tonight}</span>
                <span className="wb-hw-tonight-t">
                  {tonight.title || <><span dir="ltr" style={{ unicodeBidi: "isolate" }}>{tonight.words}</span> {misc("words", lang)}</>}
                  {tonight.testDate && <span className="wb-hw-tonight-d"> · {hc.testOn} <span dir="ltr" style={{ unicodeBidi: "isolate" }}>{fmtDate(tonight.testDate)}</span></span>}
                </span>
                <span className="wb-hw-tonight-go">{hc.start}</span>
              </button>
            )}
            {/* Adding homework: one big photo button when nothing is set,
                a small link once something is. */}
            {taskReady && !task && !tonight ? (
              <div className="wb-hw-add-big">
                <span className="wb-hw-add-label">{ic.add}</span>
                <div className="wb-hw-add-btns">
                  {canCamera && (
                    <button type="button" className="wb-hw-add-btn" onClick={() => camRef.current?.click()}>
                      <GaditIcon name="photo" size={26} /> {ic.photo}
                    </button>
                  )}
                  <button type="button" className="wb-hw-add-btn" onClick={() => bigPhotoRef.current?.click()}>
                    <GaditIcon name="upload" size={26} /> {ic.upload}
                  </button>
                  <button type="button" className="wb-hw-add-btn" onClick={() => { setIntakeFiles(null); setHw("add"); }}>
                    <GaditIcon name="paste" size={26} /> {ic.pasteBtn}
                  </button>
                </div>
              </div>
            ) : taskReady ? (
              <button type="button" className="wb-hw-add-small" onClick={() => { setIntakeFiles(null); setHw("add"); }}>+ {ic.add}</button>
            ) : null}
            <input ref={bigPhotoRef} type="file" accept="image/*" multiple hidden onChange={takeFiles} />
            <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={takeFiles} />
            {/* Order (Gadi 2026-10-12): learn the words, read, then get ready for the test. */}
            <div className="wb-hw-grid wb-hw-tiles">
              <button type="button" className="wb-play-card has-cover wb-play-cat-notebook" onClick={() => setHw("learn")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="wb-play-card-cover" src="/play/hw-learn.webp" alt="" width={720} height={480} />
                <span className="wb-play-card-text"><span className="wb-play-card-title">{hc.learn}</span><span className="wb-play-card-desc">{hc.learnD}</span></span>
              </button>
              {/* Every Word inside Homework: the reader keeps a way back. */}
              <Link href={href("/read?from=homework")} className="wb-play-card has-cover wb-play-cat-precision">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="wb-play-card-cover" src="/play/hw-read.webp" alt="" width={720} height={480} />
                <span className="wb-play-card-text"><span className="wb-play-card-title">{hc.read}</span><span className="wb-play-card-desc">{hc.readD}</span></span>
              </Link>
              <button type="button" className="wb-play-card has-cover wb-play-cat-origin" onClick={() => setHw("test")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="wb-play-card-cover" src="/play/hw-test.webp" alt="" width={720} height={480} />
                <span className="wb-play-card-text"><span className="wb-play-card-title">{hc.test}</span><span className="wb-play-card-desc">{hc.testD}</span></span>
              </button>
            </div>
          </div>
        )}

        {/* One step back, named after where it goes (navigation QA,
            2026-10-12): the setup screen goes back to the words, "choose
            words" to Learning words, every section to the Homework page. */}
        {(phase !== "pick" || hw !== "hub" || setupFor) && (() => {
          // The section the child is in, by name (for the exercise and setup).
          const all = adult ? pr.back : hc.back;
          const here = hw === "hub" ? all : hw === "dict" ? dc.pick : hw === "test" ? (adult ? pr.test : hc.test) : hw === "learn" ? (adult ? pr.lang : hc.learn) : all;
          // In Practice, dictation opens from its own card: back goes to the cards.
          const back = phase !== "pick"
            ? { label: here, go: () => setPhase("pick") }
            : setupFor
            ? { label: here, go: () => setSetupFor(null) }
            : hw === "test" && testKind
              ? { label: here, go: () => setTestKind(null) }
            : hw === "dict" && dictFromTest
              ? { label: adult ? pr.test : hc.test, go: () => setHw("test") }
            : hw === "dict" && !adult
              ? { label: hc.learn, go: () => setHw("learn") }
              : { label: all, go: () => setHw("hub") };
          return (
            <button type="button" className="wb-hw-back" onClick={back.go}>
              {dir === "rtl" ? "→" : "←"} {back.label}
            </button>
          );
        })()}

        {phase === "pick" && hw === "add" && (
          <HomeworkIntake lang={lang} dir={dir} nativeLang={nativeLang} learnLang={learnLang} initialFiles={intakeFiles}
            onSaved={(tk) => { setTask(tk); setIntakeFiles(null); setHw("hub"); }}
            onCancel={() => { setIntakeFiles(null); setHw("hub"); }} />
        )}

        {/* The one dictation setup screen (asked once, then remembered). */}
        {phase === "pick" && setupFor && drill !== "spell" && (
          <div className="wb-dict-setup">
            <div className="wb-hw-intake-q">{dc.hearIn}</div>
            <div className="wb-hw-intake-chips" role="radiogroup" aria-label={dc.hearIn}>
              {([["native", nativeName], ["en", englishName]] as const).map(([k, label]) => (
                <button key={k} type="button" role="radio" aria-checked={setupWrite === k} className={`wb-hw-chip${setupWrite === k ? " is-on" : ""}`} onClick={() => setSetupWrite(k)}>{label}</button>
              ))}
            </div>
            <button type="button" className="wb-hw-intake-save" onClick={confirmSetup}>{dc.go}</button>
          </div>
        )}
        {phase === "pick" && setupFor && drill === "spell" && (
          <div className="wb-dict-setup">
            <div className="wb-hw-intake-q">{dc.writeIn}</div>
            <div className="wb-hw-intake-chips" role="radiogroup" aria-label={dc.writeIn}>
              {([["native", nativeName], ["en", englishName]] as const).map(([k, label]) => (
                <button key={k} type="button" role="radio" aria-checked={setupWrite === k} className={`wb-hw-chip${setupWrite === k ? " is-on" : ""}`} onClick={() => setSetupWrite(k)}>{label}</button>
              ))}
            </div>
            <div className="wb-hw-intake-q">{dc.hearQ}</div>
            <div className="wb-hw-intake-chips" role="radiogroup" aria-label={dc.hearQ}>
              <button type="button" role="radio" aria-checked={setupHear === "same"} className={`wb-hw-chip${setupHear === "same" ? " is-on" : ""}`} onClick={() => setSetupHear("same")}>{dc.hearSame}</button>
              <button type="button" role="radio" aria-checked={setupHear === "other"} className={`wb-hw-chip${setupHear === "other" ? " is-on" : ""}`} onClick={() => setSetupHear("other")}>
                {dc.hearOther.replace("{lang}", setupWrite === "en" ? nativeName : englishName)}
              </button>
            </div>
            <button type="button" className="wb-hw-intake-save" onClick={confirmSetup}>{dc.go}</button>
          </div>
        )}

        {/* Learning words: two cards, the language course and dictation
            (Gadi 2026-10-12, the council). */}
        {/* Learning words (Gadi 2026-10-19): tiles like the games' tiles,
            four in a row on a computer and two on a phone, so a new tool is
            one more tile. A tap opens the tool; the course's lessons and
            the language choice open on a row under the tiles. */}
        {phase === "pick" && !setupFor && hw === "learn" && (
          <div className="wb-learn-home">
            <style>{LEARN_CSS}</style>
            <ul className={`wb-play-grid wb-hw-tiles${adult ? " wb-pr-learn" : ""}`}>
              <LearnCard tile lang={lang} dir={dir} refreshKey={0} onState={() => {}} onLesson={(l) => router.push(href(`/play?lesson=${encodeURIComponent(l.id ?? "photo")}&from=${adult ? "practice" : "learn"}`))} />
              {/* Practice: the language course only (dictation has its own card). */}
              {!adult && <>
              <li>
                <button type="button" className="wb-play-card has-cover wb-play-cat-precision" onClick={() => { setDrill("spell"); setHw("dict"); }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="wb-play-card-cover" src="/play/hw-dict.webp" alt="" width={720} height={480} />
                  <span className="wb-play-card-text"><span className="wb-play-card-title">{dc.name}</span><span className="wb-play-card-desc">{dc.sub}</span></span>
                </button>
              </li>
              <li>
                <button type="button" className="wb-play-card has-cover wb-play-cat-origin" onClick={() => { setDrill("pick"); setHw("dict"); }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="wb-play-card-cover" src="/play/hw-pick-word.webp" alt="" width={720} height={480} />
                  <span className="wb-play-card-text"><span className="wb-play-card-title">{dc.pickName}</span><span className="wb-play-card-desc">{dc.pickSub}</span></span>
                </button>
              </li>
              {/* The same game with pictures, for children who don't read yet. */}
              <li>
                <button type="button" className="wb-play-card has-cover wb-play-cat-structure" onClick={() => { setDrill("pic"); setBandTopic(null); setCreateMsg(""); setHw("dict"); }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="wb-play-card-cover" src="/play/hw-pick.webp" alt="" width={720} height={480} />
                  <span className="wb-play-card-text"><span className="wb-play-card-title">{pc.name}</span><span className="wb-play-card-desc">{pc.sub}</span></span>
                </button>
              </li>
              </>}
            </ul>
          </div>
        )}

        {/* Dictation, step 1: which words. */}
        {phase === "pick" && !setupFor && hw === "dict" && (
          <>
            {/* The picture game is on the ready topics only: no own lists. */}
            {drill !== "pic" && history.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <h2 style={{ fontSize: 13, fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase", color: "var(--teal-deep,#0A7472)", margin: "0 0 10px" }}>
                  {ml("myPractices", lang)}
                </h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {history.map((h) => (
                    <div key={h.setId} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {renaming?.id === h.setId ? (
                      <form onSubmit={(e) => { e.preventDefault(); void renameList(h.setId, renaming.value); }}
                        style={{ display: "flex", gap: 8, background: "var(--surface,#fff)", border: `1px solid ${TEAL}55`, borderRadius: 13, padding: "9px 11px" }}>
                        <input autoFocus value={renaming.value} maxLength={60} dir={dir === "rtl" ? "rtl" : "auto"}
                          aria-label={ml("listName", lang)}
                          onChange={(e) => setRenaming({ id: h.setId, value: e.target.value })}
                          style={{ flex: 1, minWidth: 0, padding: "9px 11px", fontSize: 15, borderRadius: 10, border: "1px solid var(--hairline,#E5E7EB)", background: "var(--paper,#F9FAFB)", color: "var(--ink,#0B1220)" }} />
                        <button type="submit" style={{ flex: "none", padding: "9px 14px", borderRadius: 10, border: "none", background: TEAL, color: "#fff", fontWeight: 700, cursor: "pointer" }}>{ml("save", lang)}</button>
                        <button type="button" onClick={() => setRenaming(null)} style={{ flex: "none", padding: "9px 12px", borderRadius: 10, border: "1px solid var(--hairline,#E5E7EB)", background: "transparent", color: "var(--ink,#0B1220)", cursor: "pointer" }}>{ml("cancel", lang)}</button>
                      </form>
                    ) : (
                    <div style={{ display: "flex", alignItems: "stretch", gap: 6 }}>
                    <button type="button" onClick={() => openSaved(h.setId)}
                      style={{
                        display: "flex", alignItems: "center", gap: 12, textAlign: dir === "rtl" ? "right" : "left",
                        background: "var(--surface,#fff)", border: "1px solid var(--hairline,#E5E7EB)", borderRadius: 13,
                        padding: "11px 13px", cursor: "pointer", fontFamily: "inherit",
                      }}>
                      <span style={{ width: 34, height: 34, flex: "none", borderRadius: 10, display: "grid", placeItems: "center", fontSize: 18, background: TEAL + "1A" }}>{h.icon || "✏️"}</span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: "block", fontSize: 14.5, fontWeight: 700, color: "var(--ink,#0B1220)" }}>{h.title}</span>
                        {h.timesPracticed === 0 ? (
                          <span style={{ display: "block", fontSize: 12, color: "var(--ink-muted,#6B7280)" }}>{ml("notYet", lang)}</span>
                        ) : typeof h.lastScore === "number" && typeof h.lastTotal === "number" && (
                          <span style={{ display: "block", fontSize: 12, color: "var(--ink-muted,#6B7280)" }}>
                            <span dir="ltr" style={{ unicodeBidi: "isolate" }}>{h.lastScore}/{h.lastTotal}</span>{" "}
                            {t("correctWord", lang)}
                          </span>
                        )}
                      </span>
                      <span style={{ flex: "none", fontSize: 13, fontWeight: 700, color: TEAL_INK }}>
                        {t("practiceAgain", lang)}
                      </span>
                    </button>
                    <button type="button" aria-label={ml("rename", lang)} title={ml("rename", lang)}
                      onClick={() => { setConfirmDel(""); setRenaming({ id: h.setId, value: h.title }); }}
                      style={{ flex: "none", width: 40, borderRadius: 12, border: "1px solid var(--hairline,#E5E7EB)", background: "var(--surface,#fff)", color: "var(--ink-muted,#6B7280)", cursor: "pointer", display: "grid", placeItems: "center" }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                    </button>
                    <button type="button" aria-label={ml("del", lang)} title={ml("del", lang)}
                      onClick={() => { setRenaming(null); setConfirmDel(confirmDel === h.setId ? "" : h.setId); }}
                      style={{ flex: "none", width: 40, borderRadius: 12, border: "1px solid var(--hairline,#E5E7EB)", background: "var(--surface,#fff)", color: "#B91C1C", cursor: "pointer", display: "grid", placeItems: "center" }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></svg>
                    </button>
                    </div>
                    )}
                    {confirmDel === h.setId && (
                      <div role="alert" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, padding: "9px 12px", borderRadius: 12, background: "#FEF2F2", border: "1px solid #FCD4D4", color: "#7F1D1D", fontSize: 14 }}>
                        <span style={{ flex: 1, minWidth: 140 }}>{ml("confirmDel", lang, { name: h.title })}</span>
                        <button type="button" onClick={() => void deleteList(h.setId)} style={{ padding: "8px 14px", borderRadius: 10, border: "none", background: "#B91C1C", color: "#fff", fontWeight: 700, cursor: "pointer" }}>{ml("yesDel", lang)}</button>
                        <button type="button" onClick={() => setConfirmDel("")} style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid #FCD4D4", background: "transparent", color: "#7F1D1D", cursor: "pointer" }}>{ml("cancel", lang)}</button>
                      </div>
                    )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {drill === "pick" && nbSets.map((nb) => {
              const [title, sub] = NB_COPY[lang] ?? NB_COPY.en;
              let langName = nb.code;
              try { langName = new Intl.DisplayNames([lang], { type: "language" }).of(nb.code) ?? nb.code; } catch { /* code */ }
              return (
                <button key={nb.code} type="button" onClick={() => startNotebook(nb)}
                  style={{ marginTop: 16, width: "100%", display: "flex", alignItems: "center", gap: 12, textAlign: "start", background: "var(--surface,#fff)", border: `1px solid ${TEAL}55`, borderRadius: 16, padding: "14px 16px", boxShadow: `0 6px 18px ${TEAL}12`, cursor: "pointer", font: "inherit", color: "inherit" }}>
                  <span style={{ width: 34, height: 34, flex: "none", borderRadius: 10, background: TEAL + "1A", display: "grid", placeItems: "center", fontSize: 18 }} aria-hidden>📒</span>
                  <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                    <span style={{ fontSize: 15.5, fontWeight: 800, color: "var(--ink,#0B1220)" }}>{title}{nbSets.length > 1 ? ` · ${langName}` : ""}</span>
                    <span style={{ fontSize: 12.5, color: "var(--ink-muted,#6B7280)" }}>{sub.replace("{n}", String(nb.words.length))}</span>
                  </span>
                </button>
              );
            })}

            {/* The child's own list first (Gat, 2026-10-15): it was hidden below every topic. */}
            {drill !== "pic" && <div style={{ marginTop: 16, background: "var(--surface,#fff)", border: `1px solid ${TEAL}55`, borderRadius: 16, padding: "16px 16px 14px", boxShadow: `0 6px 18px ${TEAL}12` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                <span style={{ width: 34, height: 34, flex: "none", borderRadius: 10, background: TEAL + "1A", display: "grid", placeItems: "center", fontSize: 18 }}>✨</span>
                <div>
                  <div style={{ fontSize: 15.5, fontWeight: 800, color: "var(--ink,#0B1220)" }}>{t("createTitle", lang)}</div>
                  <div style={{ fontSize: 12.5, color: "var(--ink-muted,#6B7280)" }}>{ml("createSubAll", lang)}</div>
                </div>
              </div>
              <input
                value={listName}
                onChange={(e) => setListName(e.target.value)}
                placeholder={defaultListName()}
                aria-label={ml("listName", lang)}
                dir={dir === "rtl" ? "rtl" : "auto"}
                maxLength={60}
                style={{ width: "100%", marginTop: 10, padding: "10px 13px", fontSize: 14.5, borderRadius: 11, border: "1px solid var(--hairline,#E5E7EB)", outline: "none", background: "var(--paper,#F9FAFB)", color: "var(--ink,#0B1220)" }}
              />
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <input
                  value={topic}
                  onChange={(e) => { setTopic(e.target.value); setCreateMsg(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter") createSet(); }}
                  placeholder={t("topicPlaceholder", lang)}
                  dir={dir === "rtl" ? "rtl" : "auto"}
                  maxLength={40}
                  style={{ flex: 1, minWidth: 0, padding: "11px 13px", fontSize: 15, borderRadius: 11, border: "1px solid var(--hairline,#E5E7EB)", outline: "none", background: "var(--paper,#F9FAFB)", color: "var(--ink,#0B1220)" }}
                />
                <button type="button" onClick={createSet} disabled={creating || topic.trim().length < 2}
                  style={{ flex: "none", padding: "11px 16px", borderRadius: 11, border: "none", background: TEAL, color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", opacity: creating || topic.trim().length < 2 ? 0.6 : 1 }}>
                  {creating ? <WaitText text={t("creating", lang)} /> : t("generate", lang)}
                </button>
              </div>
              <div style={{ marginTop: 14, fontSize: 13, fontWeight: 700, color: "var(--ink-muted,#6B7280)" }}>{ml("orPaste", lang)}</div>
              <textarea
                value={listText}
                onChange={(e) => { setListText(e.target.value); setCreateMsg(""); }}
                placeholder={ml("pastePh", lang)}
                dir={dir === "rtl" ? "rtl" : "auto"}
                rows={3}
                maxLength={4000}
                style={{ width: "100%", marginTop: 6, padding: "10px 13px", fontSize: 15, borderRadius: 11, border: "1px solid var(--hairline,#E5E7EB)", outline: "none", background: "var(--paper,#F9FAFB)", color: "var(--ink,#0B1220)", resize: "vertical", lineHeight: 1.6 }}
              />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                <button type="button" onClick={() => void createFromList()} disabled={creating || listText.trim().length < 2}
                  style={{ padding: "10px 16px", borderRadius: 11, border: "none", background: TEAL, color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", opacity: creating || listText.trim().length < 2 ? 0.6 : 1 }}>
                  {creating ? <WaitText text={t("creating", lang)} /> : ml("makeList", lang)}
                </button>
                {canCamera && (
                <button type="button" onClick={() => listCamRef.current?.click()} disabled={creating}
                  style={{ padding: "10px 14px", borderRadius: 11, border: `1.5px solid ${TEAL}`, background: "transparent", color: TEAL_INK, fontSize: 14, fontWeight: 700, cursor: "pointer", opacity: creating ? 0.6 : 1 }}>
                  📷 {ml("takePhoto", lang)}
                </button>
                )}
                <button type="button" onClick={() => upRef.current?.click()} disabled={creating}
                  style={{ padding: "10px 14px", borderRadius: 11, border: `1.5px solid ${TEAL}`, background: "transparent", color: TEAL_INK, fontSize: 14, fontWeight: 700, cursor: "pointer", opacity: creating ? 0.6 : 1 }}>
                  🖼️ {ml("uploadPic", lang)}
                </button>
                <input ref={listCamRef} type="file" accept="image/*" capture="environment" hidden
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) void fromPhoto(f); e.target.value = ""; }} />
                <input ref={upRef} type="file" accept="image/*" hidden
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) void fromPhoto(f); e.target.value = ""; }} />
              </div>
              {createMsg && <div style={{ marginTop: 8, fontSize: 13, color: "var(--ink-muted,#6B7280)" }}>{creating ? <WaitText text={createMsg} live /> : createMsg}</div>}
            </div>}

            {/* The English interface only: the family's home language for the other side of each word. */}
            {lang === "en" && (
              <label style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 18, fontSize: 14, color: "var(--ink,#0B1220)" }}>
                <span style={{ fontWeight: 600 }}>Your home language</span>
                <select value={homeLang} onChange={(e) => chooseHome(e.target.value)}
                  style={{ padding: "7px 10px", borderRadius: 10, border: "1px solid var(--hairline,#E5E7EB)", background: "var(--paper,#F9FAFB)", color: "var(--ink,#0B1220)", fontSize: 14 }}>
                  <option value="">English only</option>
                  {LANGUAGES.filter((l) => l.code !== "en").map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
                </select>
              </label>
            )}
            <h2 style={{ fontSize: 13, fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase", color: "var(--teal-deep,#0A7472)", margin: "22px 0 12px" }}>{t("pickCat", lang)}</h2>
            {drill === "pic" && createMsg && <div style={{ margin: "-4px 0 10px", fontSize: 13, color: "var(--ink-muted,#6B7280)" }}>{creating ? <WaitText text={createMsg} live /> : createMsg}</div>}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12 }}>
              {DICTATION_SETS.filter((s) => drill !== "pic" || PIC_DICT_SET_IDS.has(s.id)).map((s) => (
                <button key={s.id} type="button" onClick={() => startCategory(s)} disabled={!!loadingCat}
                  style={{
                    display: "flex", alignItems: "center", gap: 12, textAlign: dir === "rtl" ? "right" : "left",
                    background: "var(--surface,#fff)", border: "1px solid var(--hairline,#E5E7EB)", borderRadius: 15,
                    padding: "14px 15px", cursor: loadingCat ? "default" : "pointer", fontFamily: "inherit",
                    opacity: loadingCat && loadingCat !== s.id ? 0.5 : 1,
                  }}>
                  <span style={{ width: 40, height: 40, flex: "none", borderRadius: 12, display: "grid", placeItems: "center", fontSize: 20, background: TEAL + "1A" }}>{loadingCat === s.id ? <WaitDots /> : s.icon}</span>
                  <span>
                    <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: "var(--ink,#0B1220)" }}>{getCatTitle(s.id, lang)}</span>
                    <span style={{ display: "block", fontSize: 12, color: "var(--ink-muted,#6B7280)" }}>{s.words.length} {misc("words", lang)}</span>
                  </span>
                </button>
              ))}
            </div>
            {/* The Ministry of Education's English lists, by Band (Israel). */}
            {BAND_COPY[lang] && (
              <>
                <h2 style={{ fontSize: 13, fontWeight: 700, letterSpacing: ".06em", color: "var(--teal-deep,#0A7472)", margin: "26px 0 10px" }}><GaditIcon name="topics" size={26} className="wb-h-ico" />{BAND_COPY[lang].title}</h2>
                {drill !== "pic" && <div className="wb-hw-intake-chips" role="radiogroup" aria-label={BAND_COPY[lang].title} style={{ marginBottom: 12 }}>
                  {(["band1", "band2"] as const).map((b) => (
                    <button key={b} type="button" role="radio" aria-checked={bandSel === b} className={`wb-hw-chip${bandSel === b ? " is-on" : ""}`} onClick={() => { setBandSel(b); setBandTopic(null); }}>{BAND_COPY[lang][b]}</button>
                  ))}
                </div>}
                {!bandTopic && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
                    {[...new Set(bandShown.map((b) => b.topic))].map((tp) => {
                      const parts = bandShown.filter((b) => b.topic === tp);
                      const n = parts.reduce((a, b) => a + b.words.length, 0);
                      return (
                        <button key={tp} type="button" disabled={!!loadingCat}
                          onClick={() => (parts.length === 1 ? void startBand(parts[0]) : setBandTopic(tp))}
                          style={{
                            display: "flex", alignItems: "center", gap: 10, textAlign: dir === "rtl" ? "right" : "left",
                            background: "var(--surface,#fff)", border: "1px solid var(--hairline,#E5E7EB)", borderRadius: 14,
                            padding: "11px 12px", cursor: loadingCat ? "default" : "pointer", fontFamily: "inherit",
                          }}>
                          <span style={{ width: 34, height: 34, flex: "none", borderRadius: 10, display: "grid", placeItems: "center", fontSize: 17, background: TEAL + "1A" }}>{parts.length === 1 && loadingCat === parts[0].id ? <WaitDots /> : BAND_TOPIC_ICON[tp] ?? "📘"}</span>
                          <span>
                            <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: "var(--ink,#0B1220)" }}>{bandSetTitle({ ...parts[0], part: 0 }, lang)}</span>
                            <span style={{ display: "block", fontSize: 12, color: "var(--ink-muted,#6B7280)" }}>{n} {misc("words", lang)}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {bandTopic && (
                  <button type="button" className="wb-hw-back" onClick={() => setBandTopic(null)}>{dir === "rtl" ? "→" : "←"} {BAND_COPY[lang]?.[bandShownKey] ?? ""}</button>
                )}
                {bandTopic && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
                  {bandShown.filter((b) => b.topic === bandTopic).map((b) => (
                    <button key={b.id} type="button" onClick={() => void startBand(b)} disabled={!!loadingCat}
                      style={{
                        display: "flex", alignItems: "center", gap: 10, textAlign: dir === "rtl" ? "right" : "left",
                        background: "var(--surface,#fff)", border: "1px solid var(--hairline,#E5E7EB)", borderRadius: 14,
                        padding: "11px 12px", cursor: loadingCat ? "default" : "pointer", fontFamily: "inherit",
                        opacity: loadingCat && loadingCat !== b.id ? 0.5 : 1,
                      }}>
                      <span style={{ width: 34, height: 34, flex: "none", borderRadius: 10, display: "grid", placeItems: "center", fontSize: 17, background: TEAL + "1A" }}>{loadingCat === b.id ? <WaitDots /> : BAND_TOPIC_ICON[b.topic] ?? "📘"}</span>
                      <span>
                        <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: "var(--ink,#0B1220)" }}>{bandSetTitle(b, lang)}</span>
                        <span style={{ display: "block", fontSize: 12, color: "var(--ink-muted,#6B7280)" }}>{b.words.length} {misc("words", lang)}</span>
                      </span>
                    </button>
                  ))}
                </div>}
              </>
            )}

          </>
        )}

        {/* Getting ready for a test: paste or photograph the word list. */}
        {/* Which test? (Gadi 2026-11-12, after the AI panel): five tiles with
            pictures, each one opens the tool that fits that test. */}
        {phase === "pick" && !setupFor && hw === "test" && !testKind && (
          <div className="wb-learn-home">
            <h2 className="wb-test-q">{testKindsCopy(lang).q}</h2>
            <ul className="wb-play-grid wb-hw-tiles wb-test-tiles">
              <li>
                <button type="button" className="wb-play-card has-cover wb-play-cat-precision" onClick={() => { setDrill("spell"); setHw("dict", true); }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="wb-play-card-cover" src="/play/hw-dict.webp" alt="" width={720} height={480} />
                  <span className="wb-play-card-text"><span className="wb-play-card-title">{dc.name}</span></span>
                </button>
              </li>
              {lang !== "en" && (
                <li>
                  <button type="button" className="wb-play-card has-cover wb-play-cat-notebook" onClick={() => setTestKind("list")}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="wb-play-card-cover" src="/play/hw-test-english.webp" alt="" width={720} height={480} />
                    <span className="wb-play-card-text"><span className="wb-play-card-title">{englishName}</span></span>
                  </button>
                </li>
              )}
              <li>
                <Link href={href(`/read?from=${adult ? "practice" : "homework"}`)} className="wb-play-card has-cover wb-play-cat-origin">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="wb-play-card-cover" src="/play/hw-read.webp" alt="" width={720} height={480} />
                  <span className="wb-play-card-text"><span className="wb-play-card-title">{adult ? pr.read : hc.read}</span></span>
                </Link>
              </li>
              {subjectsLangFor(lang) && (
                <li>
                  <Link href={href("/subjects")} className="wb-play-card has-cover wb-play-cat-structure">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="wb-play-card-cover" src="/play/hw-test-subject.webp" alt="" width={720} height={480} />
                    <span className="wb-play-card-text"><span className="wb-play-card-title">{SUBJECTS_NAV[subjectsLangFor(lang)!]}</span></span>
                  </Link>
                </li>
              )}
              <li>
                <button type="button" className="wb-play-card has-cover wb-play-cat-origin" onClick={() => setTestKind("list")}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="wb-play-card-cover" src="/play/hw-test.webp" alt="" width={720} height={480} />
                  <span className="wb-play-card-text"><span className="wb-play-card-title">{testKindsCopy(lang).other}</span></span>
                </button>
              </li>
            </ul>
          </div>
        )}
        {phase === "pick" && !setupFor && hw === "test" && testKind && (
          <>
            <div style={{ marginTop: 4, marginBottom: 4, background: "var(--surface,#fff)", border: "1px solid var(--hairline,#E5E7EB)", borderRadius: 16, padding: "16px 16px 14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <span style={{ width: 34, height: 34, flex: "none", borderRadius: 10, background: "#EEF2F3", display: "grid", placeItems: "center", fontSize: 18 }}>📝</span>
                <div>
                  <div style={{ fontSize: 15.5, fontWeight: 800, color: "var(--ink,#0B1220)" }}>{adult ? learnCopy(lang).listTitle : t("pasteTitle", lang)}</div>
                  <div style={{ fontSize: 12.5, color: "var(--ink-muted,#6B7280)" }}>{t("pasteSub", lang)}</div>
                </div>
              </div>
              <textarea
                value={listText}
                onChange={(e) => { setListText(e.target.value); setCreateMsg(""); }}
                placeholder={adult ? learnCopy(lang).listPlaceholder : t("pastePlaceholder", lang)}
                dir={dir === "rtl" ? "rtl" : "auto"}
                rows={4}
                maxLength={4000}
                style={{ width: "100%", padding: "11px 13px", fontSize: 15, borderRadius: 11, border: "1px solid var(--hairline,#E5E7EB)", outline: "none", background: "var(--paper,#F9FAFB)", color: "var(--ink,#0B1220)", resize: "vertical", lineHeight: 1.6 }}
              />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                <button type="button" onClick={() => void createFromList()} disabled={creating || listText.trim().length < 2}
                  style={{ padding: "10px 18px", borderRadius: 11, border: "none", background: TEAL, color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", opacity: creating || listText.trim().length < 2 ? 0.6 : 1 }}>
                  {creating ? <WaitText text={t("creating", lang)} /> : t("pasteBtn", lang)}
                </button>
                <button type="button" onClick={() => photoRef.current?.click()} disabled={creating}
                  style={{ padding: "10px 16px", borderRadius: 11, border: `1.5px solid ${TEAL}`, background: "transparent", color: TEAL_INK, fontSize: 14, fontWeight: 700, cursor: "pointer", opacity: creating ? 0.6 : 1 }}>
                  📷 {adult ? learnCopy(lang).photo : t("photoBtn", lang)}
                </button>
                <input ref={photoRef} type="file" accept="image/*" hidden
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) void fromPhoto(f); e.target.value = ""; }} />
              </div>
            </div>
            {createMsg && <div style={{ marginTop: 8, fontSize: 13, color: "var(--ink-muted,#6B7280)" }}>{creating ? <WaitText text={createMsg} live /> : createMsg}</div>}
          </>
        )}

        {/* The picture game while its pictures are made (once per word). */}
        {phase === "quiz" && !current && drill === "pic" && (picLoad || picFew) && (
          <div className="wb-pic-prep" style={{ marginTop: 24 }} role="status">
            {picFew ? (
              <>
                <span>{pc.few}</span>
                <button type="button" className="wb-learn-simple-go" style={{ maxWidth: 320 }} onClick={() => setPhase("pick")}>{t("back", lang)}</button>
              </>
            ) : picLoad && (
              <>
                {/* Moving from the first moment (Gadi 2026-10-19: a bar stuck
                    at 0 for ten seconds looked frozen); the count once a
                    picture has landed. */}
                <span aria-hidden className="wb-pic-prep-ico">🖼️</span>
                <span><WaitText text={pc.prep} /></span>
                <span className="wb-pic-bar is-busy" aria-hidden><span style={{ width: `${Math.max(12, Math.round((picLoad.done / Math.max(1, picLoad.total)) * 100))}%` }} /></span>
                {picLoad.done > 0 && <span dir="ltr" style={{ unicodeBidi: "isolate", fontSize: 13 }}>{picLoad.done} / {picLoad.total}</span>}
              </>
            )}
          </div>
        )}

        {phase === "quiz" && current && (
          <div style={{ marginTop: 24 }}>
            {/* Which topic this is, on top (Gadi 2026-10-19). */}
            {set && <h2 className="wb-dict-topic"><span aria-hidden>{set.icon}</span> <QText text={setTitle(set)} /></h2>}
            <div className="wb-dict-bar">
              <span dir="ltr" style={{ unicodeBidi: "isolate", display: "inline-block" }}>{idx + 1} / {queue.length}</span>
              {drill === "spell" && <span className="wb-dict-modes" role="radiogroup" aria-label={t("modeType", lang)}>
                {(["type", "trace"] as const).map((m) => (
                  <button key={m} type="button" role="radio" aria-checked={mode === m} className={`wb-dict-mode${mode === m ? " is-on" : ""}`} onClick={() => setMode(m)}>
                    {m === "type" ? "⌨️" : "✍️"} {t(m === "type" ? "modeType" : "modeTrace", lang)}
                  </button>
                ))}
              </span>}
              {set && current && (
                <ReportQuestionButton where={drill === "pic" ? "homework-pick-picture" : drill === "pick" ? "homework-pick" : "homework-dictation"} snapshot={() => ({ set: setTitle(set), word: current, dir: qdir, drill, ...(drill === "pic" ? { pictures: picOptions.map((o) => ({ word: o, url: pics[o] })) } : {}) })} />
              )}
              {set && !englishOnly && (
                <button type="button" className="wb-dict-change" onClick={() => {
                  if (drill !== "spell") setSetupWrite(pickLang ?? "en");
                  else { setSetupWrite(qdir === "he2en" || qdir === "en2en" ? "en" : "native"); setSetupHear(sameLang ? "same" : "other"); }
                  setSetupFor(set); setPhase("pick");
                }}>{dc.change}</button>
              )}
            </div>

            {drill === "pick" && (
              <div className="wb-pick">
                <span ref={hearRef} className="wb-spell-hear"><TTSButton text={pickSide(current)} audioLang={pickAudio} useOpenAI={pickAudio === "he"} ariaLabel={t("listen", lang)} rate={0.7} /></span>
                <div className="wb-pick-opts">
                  {pickOptions.map((o) => {
                    const right = !!result && norm(o) === norm(pickSide(current));
                    const wrong = result === "wrong" && picked === o;
                    return (
                      <button key={o} type="button" dir="auto" aria-disabled={!!result || undefined} onClick={() => { if (!result) choose(o); }}
                        className={`wb-pick-opt${right ? " is-right" : ""}${wrong ? " is-wrong" : ""}`}>
                        {/* The words are the answer: tappable only once it is revealed. */}
                        {result ? <QText text={o} wordLang={pickAudio} /> : o}
                      </button>
                    );
                  })}
                </div>
                {result === "correct" && <div className="wb-pick-ok">✓ {t("correct", lang)}</div>}
                {result === "wrong" && <button type="button" className="wb-learn-simple-go" onClick={next}>{dc.cont}</button>}
              </div>
            )}

            {/* Prompt word + speaker (reads it aloud like a teacher dictating) */}
            {/* Listen and pick the picture: the word plays, three pictures, no text. */}
            {drill === "pic" && (
              <div className="wb-pick">
                <span ref={hearRef} className="wb-spell-hear"><TTSButton text={pickSide(current)} audioLang={pickAudio} useOpenAI={pickAudio === "he"} ariaLabel={t("listen", lang)} rate={0.7} /></span>
                <div className="wb-pic-opts" dir="ltr">
                  {picOptions.map((o, i) => {
                    const right = !!result && norm(o) === norm(current.en);
                    const wrong = result === "wrong" && picked === o;
                    return (
                      <button key={o} type="button" disabled={!!result} onClick={() => choosePic(o)} aria-label={String(i + 1)}
                        className={`wb-pic-opt${right ? " is-right" : ""}${wrong ? " is-wrong" : ""}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={pics[o]} alt="" width={240} height={240} draggable={false} />
                      </button>
                    );
                  })}
                </div>
                {result === "correct" && <div className="wb-pick-ok">✓ {t("correct", lang)}</div>}
                {result === "wrong" && <button type="button" className="wb-learn-simple-go" onClick={next}>{dc.cont}</button>}
              </div>
            )}

            {drill === "spell" && <div style={{ background: "var(--surface,#fff)", border: "1px solid var(--hairline,#E5E7EB)", borderRadius: 18, padding: "26px 20px", textAlign: "center" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12 }}>
                {sameLang ? (
                  // Same-language dictation: hear it, don't see it.
                  <span className="wb-spell-hear"><TTSButton text={promptOf(current)} audioLang={promptLang} useOpenAI={promptLang === "he"} ariaLabel={t("listen", lang)} rate={0.7} /></span>
                ) : (
                  <>
                    <span dir={promptRtl ? "rtl" : "ltr"} style={{ fontSize: 30, fontWeight: 800, color: "var(--ink,#0B1220)" }}>{promptOf(current)}</span>
                    {/* Tracing shows the answer word already, so the speaker
                        says THAT word (Gadi 2026-10-27: a mother tracing "trip"
                        heard "טיול"); typing keeps the prompt, the test. */}
                    <TTSButton text={mode === "type" ? promptOf(current) : answerOf(current)} audioLang={mode === "type" ? promptLang : answerLang} useOpenAI={(mode === "type" ? promptLang : answerLang) === "he"} ariaLabel={t("listen", lang)} />
                  </>
                )}
              </div>
              {sameLang && hintOf(current) && (
                <div dir="auto" style={{ marginTop: 10, fontSize: 14, color: "var(--ink-muted,#6B7280)" }}>({hintOf(current)})</div>
              )}

              {mode === "type" ? (
                <>
                  <div style={{ fontSize: 12.5, color: "var(--ink-muted,#9CA3AF)", marginTop: 14 }}>
                    {answerLang === "en" ? t("writeEn", lang) : fmt(t("writeNative", lang), { lang: nativeName })}
                  </div>
                  <input
                    ref={inputRef}
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { result ? next() : check(); } }}
                    dir={answerRtl ? "rtl" : "ltr"}
                    autoCapitalize="off" autoCorrect="off" spellCheck={false}
                    disabled={result === "correct"}
                    style={{
                      width: "100%", marginTop: 8, padding: "12px 14px", fontSize: 22, fontWeight: 700, textAlign: "center",
                      borderRadius: 12, border: "2px solid", outline: "none",
                      borderColor: result === "correct" ? TEAL : result === "wrong" ? "#FCA5A5" : "var(--hairline,#E5E7EB)",
                      background: result === "correct" ? "#ECFDF5" : "var(--paper,#F9FAFB)", color: "var(--ink,#0B1220)",
                    }}
                  />

                  {/* Feedback */}
                  {result === "correct" && (
                    <div style={{ marginTop: 14, fontSize: 16, fontWeight: 800, color: TEAL_INK }}>✓ {t("correct", lang)}</div>
                  )}
                  {result === "wrong" && (
                    <div style={{ marginTop: 14 }}>
                      <div style={{ fontSize: 13.5, color: "#B91C1C", marginBottom: 6 }}>{t("almost", lang)}</div>
                      <AnswerDiff answer={answerOf(current)} typedVal={typed} />
                    </div>
                  )}

                  <button type="button" onClick={() => (result ? next() : check())}
                    style={{ marginTop: 18, width: "100%", padding: "13px", borderRadius: 12, border: "none", background: TEAL, color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
                    {result ? t("next", lang) : t("check", lang)}
                  </button>
                </>
              ) : (
                <>
                  <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, margin: "14px 0 8px" }}>
                    <span style={{ fontSize: 12.5, color: "var(--ink-muted,#9CA3AF)" }}>{t("traceHint", lang)}</span>
                    {isLatinWord(answerOf(current)) && (
                      <span className="wb-dict-modes" role="radiogroup" aria-label={traceStyleCopy(lang).cursive}>
                        {(["print", "cursive"] as const).map((v) => (
                          <button key={v} type="button" role="radio" aria-checked={traceStyle === v} className={`wb-dict-mode${traceStyle === v ? " is-on" : ""}`} onClick={() => setTraceStyle(v)}>
                            <span aria-hidden="true" style={v === "cursive" ? { fontFamily: "cursive", fontStyle: "italic" } : undefined}>Aa</span> {traceStyleCopy(lang)[v]}
                          </button>
                        ))}
                      </span>
                    )}
                  </div>
                  <TraceCanvas key={promptOf(current) + ":" + idx} word={answerOf(current)} rtl={answerRtl} clearLabel={t("clear", lang)} cursive={traceStyle === "cursive"} />
                  <button type="button" onClick={next}
                    style={{ marginTop: 16, width: "100%", padding: "13px", borderRadius: 12, border: "none", background: TEAL, color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
                    {t("next", lang)}
                  </button>
                </>
              )}
            </div>}

          </div>
        )}

        {phase === "done" && set && (
          <div style={{ marginTop: 30, textAlign: "center" }}>
            <KidsCelebration runId={celebrateId} />
            <h2 style={{ fontSize: 26, fontWeight: 800, color: "var(--ink,#0B1220)", margin: "8px 0 6px" }}>{celebration || t("doneTitle", lang)}</h2>
            <p style={{ fontSize: 15, color: "var(--ink-muted,#6B7280)" }}>{fmt(t("doneBody", lang), { a: total - wrongEver.size, b: total })}</p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 18 }}>
              <button type="button" onClick={() => start(set)} style={{ padding: "11px 20px", borderRadius: 12, border: "none", background: TEAL, color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>{t("again", lang)}</button>
              <button type="button" onClick={() => setPhase("pick")} style={{ padding: "11px 20px", borderRadius: 12, border: "1px solid var(--hairline,#E5E7EB)", background: "transparent", color: "var(--ink,#0B1220)", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>{t("back", lang)}</button>
            </div>
          </div>
        )}
      </div>
    </ToolPage>
  );
}
