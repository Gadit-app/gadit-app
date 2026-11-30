/**
 * The button under the first definitions (Gadi 2026-11-30, after Romi's note
 * that a word opens with too much): the page shows the most common
 * definitions, three at most and two for a child (Kids Mode or a child's
 * profile), and this button shows the
 * rest. Every UI language, with each language's own word for a definition.
 */
export const MEANINGS_FIRST = 3;
export const MEANINGS_FIRST_KIDS = 2;

const L: Record<string, string> = {
  he: "עוד הגדרות", en: "More definitions", ar: "المزيد من المعاني", ru: "Ещё значения", uk: "Ще значення",
  es: "Más significados", pt: "Mais significados", fr: "Plus de sens", de: "Weitere Bedeutungen", cs: "Další významy",
  sk: "Ďalšie významy", pl: "Więcej znaczeń", it: "Altri significati", nl: "Meer betekenissen", da: "Flere betydninger",
  el: "Περισσότερες σημασίες", hu: "További jelentések", tr: "Daha fazla anlam", id: "Arti lainnya", vi: "Thêm nghĩa",
  fil: "Iba pang kahulugan", af: "Meer betekenisse", sw: "Maana zaidi", ja: "ほかの意味", ko: "다른 뜻 더 보기",
  "zh-CN": "更多含义", "zh-TW": "更多釋義", th: "ความหมายเพิ่มเติม", hi: "और अर्थ", bn: "আরও অর্থ", fa: "معناهای بیشتر",
  am: "ተጨማሪ ትርጉሞች", zu: "Ezinye izincazelo", xh: "Ezinye iintsingiselo", nso: "Ditlhalošo tše dingwe", tn: "Ditlhaloso tse dingwe",
  st: "Ditlhaloso tse ding", ts: "Tinhlamuselo tin'wana", ss: "Letinye tinchazelo", ve: "Dziṅwe ṱhalutshedzo", nr: "Ezinye iinhlathululo",
};

export function meaningsMoreLabel(lang: string): string {
  return L[lang] ?? L.en;
}
