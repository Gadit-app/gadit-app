/**
 * The search field of the notebook (Gadi 2026-11-30: "how do I find a word in
 * my notebook?"). It narrows the saved words by the word or by its meaning.
 * Every UI language.
 */
const L: Record<string, string> = {
  he: "חיפוש במחברת", en: "Search my notebook", ar: "ابحث في دفتري", ru: "Поиск в тетради", uk: "Пошук у зошиті",
  es: "Buscar en mi cuaderno", pt: "Buscar no meu caderno", fr: "Chercher dans mon carnet", de: "In meinem Heft suchen", cs: "Hledat v sešitu",
  sk: "Hľadať v zošite", pl: "Szukaj w zeszycie", it: "Cerca nel mio quaderno", nl: "Zoek in mijn schrift", da: "Søg i mit hæfte",
  el: "Αναζήτηση στο τετράδιο", hu: "Keresés a füzetben", tr: "Defterimde ara", id: "Cari di buku catatan", vi: "Tìm trong sổ tay",
  fil: "Maghanap sa kuwaderno", af: "Soek in my notaboek", sw: "Tafuta kwenye daftari", ja: "ノートの中をさがす", ko: "내 노트에서 찾기",
  "zh-CN": "在我的笔记本中搜索", "zh-TW": "在我的筆記本中搜尋", th: "ค้นหาในสมุดของฉัน", hi: "मेरी कॉपी में खोजें", bn: "আমার খাতায় খুঁজুন",
  fa: "جستجو در دفتر من", am: "በማስታወሻ ደብተሬ ውስጥ ፈልግ", zu: "Sesha encwadini yami", xh: "Khangela kwincwadi yam", nso: "Nyaka ka pukung ya ka",
  tn: "Batla mo bukeng ya me", st: "Batla bukeng ya ka", ts: "Lava ebukwini ya mina", ss: "Sesha encwadzini yami", ve: "Ṱoḓani buguni yanga",
  nr: "Funa encwadini yami",
};

export function notebookSearchLabel(lang: string): string {
  return L[lang] ?? L.en;
}

/** Lower case, no Hebrew points or Arabic marks, single spaces. */
export function normalizeNotebookSearch(s: string): string {
  return s.toLocaleLowerCase().replace(/[\u0591-\u05C7\u064B-\u065F\u0670]/g, "").replace(/\s+/g, " ").trim();
}
