/**
 * The Invading Words: screen texts. Hebrew and English here; every other UI
 * language is one small file in ./copy/<lang>.json (scripts/games-copy-build.mjs,
 * Gadi 2026-12-24), loaded only for that language (InvGate).
 * Hebrew speaks to the children in the plural (Gadi's rule).
 */
import type { ReactNode } from "react";
import { makePack, useLangPacks, type Pack } from "@/lib/lang-pack";
import { compileCopy, type CopySpec } from "@/lib/game-copy";

export type InvCopy = {
  title: string;
  sub: string;
  start: string;
  loading: string;
  notOpen: string;
  noWords: string;
  yourWord: (i: number, n: number) => string;
  goal: (n: number) => string;
  go: string;
  tip: (w: string) => string;
  impostor: (w: string) => string;
  allFound: string;
  someFound: (k: number, n: number) => string;
  missed: string;
  knownNow: string;
  wordies: (n: number) => string;
  next: string;
  more: string;
  back: string;
  hear: string;
  roundDone: string;
  newToday: (n: number) => string;
  newTodayNone: string;
  speed: string;
  speedName: Record<"slow" | "mid" | "fast", string>;
};

const iso = (s: string) => `⁨${s}⁩`;

/** Hebrew counts meanings (feminine) in words, not digits: "את שתי ההגדרות", "את כל שלוש ההגדרות". */
const HE_COUNT = ["", "אחת", "שתי", "שלוש", "ארבע", "חמש", "שש", "שבע", "שמונה", "תשע", "עשר"];
const heGoal = (n: number) =>
  n === 1
    ? "תפסו את ההגדרה שלה, והיזהרו מהמתחזות"
    : n === 2
      ? "תפסו את שתי ההגדרות שלה, והיזהרו מהמתחזות"
      : `תפסו את כל ${HE_COUNT[n] ?? n} ההגדרות שלה, והיזהרו מהמתחזות`;

const HE: InvCopy = {
  title: "מילים פולשות",
  sub: "מילים מתחפשות נופלות מהשמיים. תפסו רק את ההגדרות האמיתיות של המילה.",
  start: "מתחילים",
  loading: "טוענים מילים",
  notOpen: "המשחק הזה עוד בבנייה, ובינתיים פתוח רק לבודקים.",
  noWords: "אין עדיין מילים למשחק הזה.",
  yourWord: (i, n) => `מילה ${i} מתוך ${n}`,
  goal: heGoal,
  go: "קדימה",
  tip: (w) => `תפסו את ההגדרות של ${iso(w)}`,
  impostor: (w) => `מתחזה! זו המילה ${iso(w)}`,
  allFound: "תפסתם את כל ההגדרות!",
  someFound: (k, n) => `תפסתם ${k} מתוך ${n} הגדרות`,
  missed: "עוד נחזור אליה",
  knownNow: "עכשיו אתם יודעים אותה",
  wordies: (n) => `+${n} Wordies`,
  next: "למילה הבאה",
  more: "עוד מילים",
  back: "חזרה למשחקים",
  hear: "השמיעו את המילה",
  roundDone: "סיבוב שלם!",
  newToday: (n) => (n === 1 ? "היום הכרתם הגדרה חדשה אחת" : `היום הכרתם ${n} הגדרות חדשות`),
  newTodayNone: "היום חזרתם על הגדרות שכבר הכרתם",
  speed: "מהירות",
  speedName: { slow: "איטי", mid: "בינוני", fast: "מהיר" },
};

const EN: InvCopy = {
  title: "The Impostor Words",
  sub: "Words in disguise fall from the sky. Catch only the real definitions of the word.",
  start: "Start",
  loading: "Loading words",
  notOpen: "This game is still being built and is open to testers only.",
  noWords: "There are no words for this game yet.",
  yourWord: (i, n) => `Word ${i} of ${n}`,
  goal: (n) => (n === 1 ? "Catch its definition and watch out for impostors" : `Catch all ${n} of its definitions and watch out for impostors`),
  go: "Go",
  tip: (w) => `Catch the definitions of ${iso(w)}`,
  impostor: (w) => `Impostor! That's the word ${iso(w)}`,
  allFound: "You caught every definition!",
  someFound: (k, n) => `You caught ${k} of ${n} definitions`,
  missed: "We'll come back to it",
  knownNow: "Now you know it",
  wordies: (n) => `+${n} Wordies`,
  next: "Next word",
  more: "More words",
  back: "Back to games",
  hear: "Hear the word",
  roundDone: "Round complete!",
  newToday: (n) => (n === 1 ? "Today you met one new definition" : `Today you met ${n} new definitions`),
  newTodayNone: "Today you practised definitions you already knew",
  speed: "Speed",
  speedName: { slow: "Slow", mid: "Medium", fast: "Fast" },
};

export const INV_PACK = makePack<{ invaders?: Record<string, unknown> }>({}, {
  "ar": () => import("./copy/ar.json"),
  "ru": () => import("./copy/ru.json"),
  "es": () => import("./copy/es.json"),
  "pt": () => import("./copy/pt.json"),
  "fr": () => import("./copy/fr.json"),
  "de": () => import("./copy/de.json"),
  "cs": () => import("./copy/cs.json"),
  "sk": () => import("./copy/sk.json"),
  "it": () => import("./copy/it.json"),
  "ja": () => import("./copy/ja.json"),
  "hi": () => import("./copy/hi.json"),
  "am": () => import("./copy/am.json"),
  "uk": () => import("./copy/uk.json"),
  "tr": () => import("./copy/tr.json"),
  "pl": () => import("./copy/pl.json"),
  "fa": () => import("./copy/fa.json"),
  "id": () => import("./copy/id.json"),
  "nl": () => import("./copy/nl.json"),
  "el": () => import("./copy/el.json"),
  "zu": () => import("./copy/zu.json"),
  "vi": () => import("./copy/vi.json"),
  "fil": () => import("./copy/fil.json"),
  "af": () => import("./copy/af.json"),
  "sw": () => import("./copy/sw.json"),
  "zh-CN": () => import("./copy/zh-CN.json"),
  "zh-TW": () => import("./copy/zh-TW.json"),
  "ko": () => import("./copy/ko.json"),
  "th": () => import("./copy/th.json"),
  "bn": () => import("./copy/bn.json"),
  "da": () => import("./copy/da.json"),
  "hu": () => import("./copy/hu.json"),
  "xh": () => import("./copy/xh.json"),
  "nso": () => import("./copy/nso.json"),
  "tn": () => import("./copy/tn.json"),
  "st": () => import("./copy/st.json"),
  "ts": () => import("./copy/ts.json"),
  "ss": () => import("./copy/ss.json"),
  "ve": () => import("./copy/ve.json"),
  "nr": () => import("./copy/nr.json"),
});

/** Waits for the screen's language before the game renders (no hooks of its own: see lang-pack). */
export function InvGate({ lang, children }: { lang: string; children: ReactNode }) {
  useLangPacks([INV_PACK] as Pack<unknown>[], lang);
  return children;
}

const SPEC: CopySpec = {
  yourWord: { a: ["i", "n"] },
  goal: { a: ["n"] },
  tip: { a: ["w"], iso: ["w"] },
  impostor: { a: ["w"], iso: ["w"] },
  someFound: { a: ["k", "n"] },
  newToday: { a: ["n"] },
};
const compiled = new Map<string, InvCopy>();

export function invCopy(lang: string): InvCopy {
  if (lang === "he") return HE;
  const raw = INV_PACK.data[lang]?.invaders;
  if (!raw) return EN;
  let c = compiled.get(lang);
  if (!c) { c = compileCopy(raw, EN, SPEC, lang); compiled.set(lang, c); }
  return c;
}
