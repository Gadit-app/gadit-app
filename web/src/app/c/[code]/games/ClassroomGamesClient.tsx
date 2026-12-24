"use client";

/**
 * Classroom Games — anonymous (no auth) games hub for the kid view.
 *
 * Renders the curated games that ship with their own content and don't
 * depend on a notebook. The notebook-driven games (Quiz, FillBlank,
 * Memory, Anagram, Speed) require Deep auth + a vocabulary pool of
 * 4+ words — irrelevant here.
 *
 * The eight curated games show up directly. Picking one swaps out the
 * hub for the game component. The components are the same ones used
 * by /play so we get all the per-language Hebrew/Arabic/Russian
 * content for free.
 */

import { useEffect, useState } from "react";
import { skinStyleVars, readStashedSkin } from "@/lib/school-skin";
import Link from "next/link";
import { useLang } from "@/lib/lang-context";
import { useHref } from "@/lib/href";
import { BackLink } from "@/components/BackLink";
import { ensurePlayContent } from "@/lib/play-content/remote";
import type { PlayT } from "@/components/play/GameQuiz";
import { GameTwinTrap } from "@/components/play/GameTwinTrap";
import { GameTimeTraveler } from "@/components/play/GameTimeTraveler";
import { GameWordPassport } from "@/components/play/GameWordPassport";
import { GameFalseFriends } from "@/components/play/GameFalseFriends";
import { GameRootRush } from "@/components/play/GameRootRush";
import { GameShadeSlider } from "@/components/play/GameShadeSlider";
import { GameBuildAWord } from "@/components/play/GameBuildAWord";
import { GameIdiomDecoder } from "@/components/play/GameIdiomDecoder";
import { GameMeaningLens } from "@/components/play/GameMeaningLens";
import { GameEtymologyArtist } from "@/components/play/GameEtymologyArtist";

type GameId =
  | "twin" | "time" | "passport" | "friends" | "root"
  | "shade" | "build" | "idiom" | "lens" | "artist";

/** Localized chrome. Game-internal strings come from the same PlayT
 *  the regular /play page uses — we just pass it through. Defined
 *  inline so the file is self-contained for the kid-view route. */
const COPY: Record<string, {
  hubTitle: string;
  hubLede: string;
  backToClassroom: string;
}> = {
  he: {
    hubTitle: "משחקי מילים",
    hubLede: "בחרו משחק להתאמן עליו",
    backToClassroom: "← חזרה לכיתה",
  },
  en: {
    hubTitle: "Word Games",
    hubLede: "Pick a game to sharpen your vocabulary",
    backToClassroom: "← Back to classroom",
  },
  zu: {
    hubTitle: "Imidlalo Yamagama",
    hubLede: "Khetha umdlalo ukuze ulole isilulumagama sakho",
    backToClassroom: "← Buyela ekilasini",
  },
  xh: {
    hubTitle: "Imidlalo yamagama",
    hubLede: "Khetha umdlalo ukuze uphucule isigama sakho",
    backToClassroom: "← Buyela eklasini",
  },
  nso: {
    hubTitle: "Dipapadi tša Mantšu",
    hubLede: "Kgetha papadi gore o matlafatše mantšu a gago",
    backToClassroom: "← Boela phapošing",
  },
  tn: {
    hubTitle: "Metshameko ya Mafoko",
    hubLede: "Tlhopha motshameko go tokafatsa mafoko a gago",
    backToClassroom: "← Boela kwa phaposing",
  },
  st: {
    hubTitle: "Dipapadi tsa Mantswe",
    hubLede: "Kgetha papadi ho matlafatsa tlotlontswe ya hao",
    backToClassroom: "← Kgutlela tlelaseng",
  },
  ts: {
    hubTitle: "Mintlangu ya Marito",
    hubLede: "Hlawula ntlangu leswaku u kulisa vutivi bya wena bya marito",
    backToClassroom: "← Tlhelela etlilasini",
  },
  ss: {
    hubTitle: "Imidlalo Yemagama",
    hubLede: "Khetsa umdlalo kute ucijise emagama akho",
    backToClassroom: "← Buyela ekilasini",
  },
  ve: {
    hubTitle: "Mitambo ya maipfi",
    hubLede: "Khethani mutambo uri ni khwinise maipfi aṋu",
    backToClassroom: "← Humelani kha kilasi",
  },
  nr: {
    hubTitle: "Imidlalo Yamezwi",
    hubLede: "Khetha umdlalo bona uqinise amezwi wakho",
    backToClassroom: "← Buyela ekilasini",
  },
  el: {
    hubTitle: "Παιχνίδια λέξεων",
    hubLede: "Διάλεξε ένα παιχνίδι για να βελτιώσεις το λεξιλόγιό σου",
    backToClassroom: "← Πίσω στην τάξη",
  },
  ar: {
    hubTitle: "ألعاب الكلمات",
    hubLede: "اختر لعبة لتقوية مفرداتك",
    backToClassroom: "← العودة إلى الصف",
  },
  ru: {
    hubTitle: "Игры со словами",
    hubLede: "Выбери игру, чтобы отточить словарный запас",
    backToClassroom: "← Вернуться в класс",
  },
  hi: {
    hubTitle: "शब्द खेल",
    hubLede: "शब्दावली निखारने के लिए खेल चुनें",
    backToClassroom: "← कक्षा में वापस",
  },
  am: {
    hubTitle: "የቃላት ጨዋታዎች",
    hubLede: "ቃላታችሁን ለማጠንከር ጨዋታ ምረጡ",
    backToClassroom: "← ወደ ክፍል ተመለሱ",
  },
  es: {
    hubTitle: "Juegos de palabras",
    hubLede: "Elige un juego para mejorar tu vocabulario",
    backToClassroom: "← Volver a la clase",
  },
  pt: {
    hubTitle: "Jogos de palavras",
    hubLede: "Escolha um jogo para treinar seu vocabulário",
    backToClassroom: "← Voltar para a turma",
  },
  fr: {
    hubTitle: "Jeux de mots",
    hubLede: "Choisis un jeu pour enrichir ton vocabulaire",
    backToClassroom: "← Retour à la classe",
  },
  de: {
    hubTitle: "Wortspiele",
    hubLede: "Wähle ein Spiel und trainiere deinen Wortschatz",
    backToClassroom: "← Zurück zur Klasse",
  },
  cs: {
    hubTitle: "Slovní hry",
    hubLede: "Vyber si hru a procvič si slovní zásobu",
    backToClassroom: "← Zpět do třídy",
  },
  sk: {
    hubTitle: "Slovné hry",
    hubLede: "Vyber si hru a precvič si slovnú zásobu",
    backToClassroom: "← Späť do triedy",
  },
  it: {
    hubTitle: "Giochi di parole",
    hubLede: "Scegli un gioco per allenare il tuo vocabolario",
    backToClassroom: "← Torna alla classe",
  },
  ja: {
    hubTitle: "ことばゲーム",
    hubLede: "ゲームをえらんで、ことばの力をきたえよう",
    backToClassroom: "← クラスにもどる",
  },
  uk: {
    hubTitle: "Ігри зі словами",
    hubLede: "Обери гру, щоб потренувати свій словниковий запас",
    backToClassroom: "← Повернутися до класу",
  },
  tr: {
    hubTitle: "Kelime Oyunları",
    hubLede: "Kelime bilgini geliştirmek için bir oyun seç",
    backToClassroom: "← Sınıfa dön",
  },
  pl: {
    hubTitle: "Gry słowne",
    hubLede: "Wybierz grę i poćwicz swoje słownictwo",
    backToClassroom: "← Wróć do klasy",
  },
  fa: {
    hubTitle: "بازی‌های کلمات",
    hubLede: "یک بازی انتخاب کن تا دایره واژگانت قوی‌تر شود",
    backToClassroom: "← بازگشت به کلاس",
  },
  id: {
    hubTitle: "Permainan Kata",
    hubLede: "Pilih permainan untuk mengasah kosakatamu",
    backToClassroom: "← Kembali ke kelas",
  },
  nl: {
    hubTitle: "Woordspellen",
    hubLede: "Kies een spel om je woordenschat te oefenen",
    backToClassroom: "← Terug naar de klas",
  },
  vi: {
    hubTitle: "Trò chơi từ vựng",
    hubLede: "Chọn một trò chơi để luyện vốn từ của bạn",
    backToClassroom: "← Quay lại lớp học",
  },
  fil: {
    hubTitle: "Mga Laro ng Salita",
    hubLede: "Pumili ng laro para mahasa ang iyong bokabularyo",
    backToClassroom: "← Bumalik sa klase",
  },
  af: {
    hubTitle: "Woordspeletjies",
    hubLede: "Kies 'n speletjie om jou woordeskat te oefen",
    backToClassroom: "← Terug na die klas",
  },
  sw: {
    hubTitle: "Michezo ya Maneno",
    hubLede: "Chagua mchezo ili kunoa msamiati wako",
    backToClassroom: "← Rudi darasani",
  },
  "zh-CN": {
    hubTitle: "单词游戏",
    hubLede: "选一个游戏，练练你的词汇",
    backToClassroom: "← 返回班级",
  },
  "zh-TW": {
    hubTitle: "單字遊戲",
    hubLede: "選一個遊戲，練練你的詞彙",
    backToClassroom: "← 返回班級",
  },
  ko: {
    hubTitle: "단어 게임",
    hubLede: "게임을 골라 어휘력을 키워 보세요",
    backToClassroom: "← 반으로 돌아가기",
  },
  th: {
    hubTitle: "เกมคำศัพท์",
    hubLede: "เลือกเกมมาฝึกคำศัพท์กันเถอะ",
    backToClassroom: "← กลับไปที่ห้องเรียน",
  },
  bn: {
    hubTitle: "শব্দের খেলা",
    hubLede: "শব্দভান্ডার বাড়াতে একটা খেলা বেছে নাও",
    backToClassroom: "← ক্লাসে ফিরে যাও",
  },
  da: {
    hubTitle: "Ordspil",
    hubLede: "Vælg et spil og træn dit ordforråd",
    backToClassroom: "← Tilbage til klassen",
  },
  hu: {
    hubTitle: "Szójátékok",
    hubLede: "Válassz egy játékot, és fejleszd a szókincsedet",
    backToClassroom: "← Vissza az osztályhoz",
  },
};

/** Minimal PlayT factory. We only need the fields the 10 curated games
 *  reference (their own title/prompt). The notebook-game and
 *  menu/streak fields go unused here — they belong to the auth-gated
 *  /play surface, not to the classroom hub. */
function classroomPlayT(lang: string): PlayT {
  // Hebrew strings — used as the authoritative example below. Default
  // fallback when a key isn't in the requested lang.
  const he = {
    menuTitle: "משחקי מילים", menuLede: "", streakOne: "", streakMany: (n: number) => `${n}`, bestEver: (n: number) => `${n}`,
    notEnoughWords: "", notEnoughHint: "", goNotebook: "", comingSoon: "",
    quizTitle: "חידון הגדרות", quizDesc: "", fillblankTitle: "השלמת משפט", fillblankDesc: "",
    memoryTitle: "זיכרון", memoryDesc: "", anagramTitle: "ערבול אותיות", anagramDesc: "",
    speedTitle: "חידון מהיר", speedDesc: "",
    twinTitle: "מלכודת תאומים", twinDesc: "", twinPrompt: "בחרו את המילה המתאימה",
    timeTitle: "מסע בזמן", timeDesc: "", timePrompt: "פעם זו הייתה ההגדרה:",
    passportTitle: "דרכון מילים", passportDesc: "", passportPrompt: "מאיפה המילה הזו במקור?",
    friendsTitle: "חברים מזויפים", friendsDesc: "", friendsPrompt: "האם המילים האלה אומרות אותו דבר?",
    friendsTrue: "אמיתי", friendsFalse: "מלכודת",
    rootTitle: "ציד שורשים", rootDesc: "", rootPrompt: "השורש הזה ילד שלוש מילים מודרניות",
    rootProgress: (n: number) => (n === 0 ? "מצאו 3 מילים" : n === 3 ? "כל השלוש נמצאו!" : `${n}/3 נמצאו`),
    shadeTitle: "סולם עוצמה", shadeDesc: "", shadePrompt: "מהמתון לחזק ביותר",
    shadeMild: "מתון", shadeStrong: "חזק", shadeReveal: "הסדר הנכון",
    buildTitle: "בונים מילה", buildDesc: "", buildPrompt: "בנו את המילה שמתאימה לרמז",
    idiomTitle: "מפענח ניבים", idiomDesc: "", idiomPrompt: "אם נקח את הניב מילולית, מה הוא באמת אומר?",
    lensTitle: "עדשת ההגדרות", lensDesc: "", lensPrompt: "איזו הגדרה של המילה מתאימה כאן?",
    artistTitle: "אמן אטימולוגיה", artistDesc: "", artistPrompt: "השורש העתיק הזה נתן לנו איזו מילה מודרנית?",
    catNotebook: "", catOrigin: "", catPrecision: "", catStructure: "",
    exit: "סגירה",
    quizPromptWord: "מה ההגדרה?", quizPromptMeaning: "איזו מילה?",
    fillblankPrompt: "השלם את המילה",
    anagramPrompt: "סדרו את האותיות", anagramHint: "רמז:", anagramSubmit: "בדיקה", anagramReset: "איפוס",
    speedReady: "מוכנים?", speedGo: "צאו!", speedSeconds: (n: number) => `${n}`,
    memoryFlipPrompt: "התאם זוגות", memoryMoves: (n: number) => `${n}`,
    resultGreat: "נהדר!", resultGood: "יפה",
    resultKeepGoing: "ממשיכים להתאמן", resultYouMissed: "מילים לחזרה",
    resultPlayAgain: "משחקים שוב", resultBackToGames: "חזרה למשחקים",
    resultFinalScore: (s: number) => `${s} נקודות`,
    playNext: "הבא", playFinish: "סיום",
  } as PlayT;
  const en = {
    ...he,
    menuTitle: "Word Games",
    twinTitle: "Twin Trap", twinPrompt: "Pick the right word",
    timeTitle: "Time Traveler", timePrompt: "Centuries ago, this word meant:",
    passportTitle: "Word Passport", passportPrompt: "Which language did this word come from?",
    friendsTitle: "False Friends", friendsPrompt: "Do these two words mean the same thing?",
    friendsTrue: "Real twin", friendsFalse: "Trap",
    rootTitle: "Root Rush", rootPrompt: "This root grew into three modern words. Find them.",
    rootProgress: (n: number) => (n === 0 ? "Find 3 words" : n === 3 ? "All three found!" : `${n}/3 found`),
    shadeTitle: "Shade Slider", shadePrompt: "Tap the cards in order, mildest first.",
    shadeMild: "Mild", shadeStrong: "Intense", shadeReveal: "Correct order",
    buildTitle: "Build-a-Word", buildPrompt: "Build the word that matches the clue",
    idiomTitle: "Idiom Decoder", idiomPrompt: "If we took this idiom at face value, what does it actually mean?",
    lensTitle: "Definition Lens", lensPrompt: "Which sense of this word does the sentence use?",
    artistTitle: "Etymology Artist", artistPrompt: "Which modern word grew from this ancient root?",
    quizTitle: "Definition Quiz", fillblankTitle: "Fill the Blank", memoryTitle: "Memory Match",
    anagramTitle: "Letter Scramble", speedTitle: "Speed Round",
    exit: "Close",
    quizPromptWord: "What does this word mean?", quizPromptMeaning: "Which word fits?",
    fillblankPrompt: "Pick the missing word",
    anagramPrompt: "Unscramble the letters", anagramHint: "Hint:", anagramSubmit: "Check", anagramReset: "Reset",
    speedReady: "Get ready", speedGo: "Go!", speedSeconds: (n: number) => (n === 1 ? "1 word!" : `${n} words!`),
    memoryFlipPrompt: "Match each word with its definition", memoryMoves: (n: number) => (n === 1 ? "1 move" : `${n} moves`),
    resultGreat: "Great job!", resultGood: "Nice work",
    resultKeepGoing: "Keep practicing", resultYouMissed: "Words to review",
    resultPlayAgain: "Play again", resultBackToGames: "Back to games",
    resultFinalScore: (s: number) => `${s} points`,
    playNext: "Next", playFinish: "Finish",
  } as PlayT;
  if (lang === "he") return he;
  const more = MORE[lang];
  return more ? ({ ...en, ...more } as PlayT) : en;
}

/** The other UI languages (2026-10-18), laid over the English: the same
 *  game names and prompts the /play page uses, so a game keeps its name
 *  in class. */
const MORE: Record<string, Partial<PlayT>> = {
  ar: {
    menuTitle: "ألعاب الكلمات", twinTitle: "فخ التوائم", twinPrompt: "اختر الكلمة المناسبة",
    timeTitle: "السفر عبر الزمن", timePrompt: "قبل قرون، كانت هذه الكلمة تعني:", passportTitle: "جواز سفر الكلمات",
    passportPrompt: "من أي لغة جاءت هذه الكلمة؟", friendsTitle: "أصدقاء كاذبون", friendsPrompt: "هل الكلمتان تعنيان نفس الشيء؟",
    friendsTrue: "توأم حقيقي", friendsFalse: "فخ", rootTitle: "صيد الجذور",
    rootPrompt: "هذا الجذر أنجب ثلاث كلمات حديثة. اعثر عليها.", rootProgress: (n) => n === 0 ? "اعثر على ٣ كلمات" : n === 3 ? "وجدت الثلاثة!" : `${n}/3`, shadeTitle: "منزلق الشدة",
    shadePrompt: "اضغط البطاقات بالترتيب من اللطيف", shadeMild: "لطيف", shadeStrong: "شديد",
    shadeReveal: "الترتيب الصحيح", buildTitle: "ابنِ كلمة", buildPrompt: "ابنِ الكلمة المطابقة للتلميح",
    idiomTitle: "فك التعابير", idiomPrompt: "إذا أخذنا التعبير حرفياً، ماذا يعني فعلاً؟", lensTitle: "عدسة المعنى",
    lensPrompt: "بأي معنى تستخدم الكلمة هنا؟", artistTitle: "فنان الاشتقاق", artistPrompt: "أي كلمة حديثة نمت من هذا الجذر القديم؟",
    quizTitle: "اختبار التعريفات", fillblankTitle: "املأ الفراغ", memoryTitle: "لعبة الذاكرة",
    anagramTitle: "ترتيب الحروف", speedTitle: "الجولة السريعة", exit: "إغلاق",
    quizPromptWord: "ما معنى هذه الكلمة؟", quizPromptMeaning: "أي كلمة تطابق هذا المعنى؟", fillblankPrompt: "اختر الكلمة المفقودة",
    anagramPrompt: "رتب الحروف", anagramHint: "تلميح:", anagramSubmit: "تحقق",
    anagramReset: "إعادة", speedReady: "استعد", speedGo: "هيا!",
    speedSeconds: (n) => `${n} كلمة!`, memoryFlipPrompt: "اربط كل كلمة بمعناها, اقلب بطاقتين في كل مرة", memoryMoves: (n) => `${n} حركة`,
    resultGreat: "أحسنت!", resultGood: "عمل جيد", resultKeepGoing: "استمر بالتمرين",
    resultYouMissed: "كلمات للمراجعة", resultPlayAgain: "العب مرة أخرى", resultBackToGames: "العودة للألعاب",
    resultFinalScore: (s) => `${s} نقطة`, playNext: "التالي", playFinish: "إنهاء",
  },
  ru: {
    menuTitle: "Игры со словами", twinTitle: "Двойная ловушка", twinPrompt: "Выбери правильное слово",
    timeTitle: "Машина времени", timePrompt: "Когда-то это слово значило:", passportTitle: "Паспорт слова",
    passportPrompt: "Из какого языка пришло это слово?", friendsTitle: "Ложные друзья", friendsPrompt: "Эти два слова значат одно и то же?",
    friendsTrue: "Настоящий брат", friendsFalse: "Ловушка", rootTitle: "Охота за корнями",
    rootPrompt: "От этого корня выросли три современных слова. Найди их.", rootProgress: (n) => n === 0 ? "Найди 3 слова" : n === 3 ? "Все три!" : `${n}/3`, shadeTitle: "Шкала оттенков",
    shadePrompt: "Нажимай карточки по порядку, от слабого", shadeMild: "Мягко", shadeStrong: "Сильно",
    shadeReveal: "Правильный порядок", buildTitle: "Собери слово", buildPrompt: "Собери слово, подходящее к подсказке",
    idiomTitle: "Декодер идиом", idiomPrompt: "Если понимать идиому буквально, что она значит?", lensTitle: "Линза смысла",
    lensPrompt: "В каком значении использовано слово здесь?", artistTitle: "Этимолог-художник", artistPrompt: "Какое современное слово выросло из этого корня?",
    quizTitle: "Викторина определений", fillblankTitle: "Заполни пропуск", memoryTitle: "Игра памяти",
    anagramTitle: "Анаграмма", speedTitle: "Спринт", exit: "Закрыть",
    quizPromptWord: "Что означает это слово?", quizPromptMeaning: "Какое слово подходит?", fillblankPrompt: "Выбери пропущенное слово",
    anagramPrompt: "Собери буквы", anagramHint: "Подсказка:", anagramSubmit: "Проверить",
    anagramReset: "Сброс", speedReady: "Готов?", speedGo: "Старт!",
    speedSeconds: (n) => `${n} слов!`, memoryFlipPrompt: "Сопоставь слово с значением, переворачивай по 2 карты", memoryMoves: (n) => `${n} ходов`,
    resultGreat: "Отлично!", resultGood: "Хорошо", resultKeepGoing: "Продолжаем тренировку",
    resultYouMissed: "Слова для повторения", resultPlayAgain: "Ещё раз", resultBackToGames: "К играм",
    resultFinalScore: (s) => `${s} очков`, playNext: "Далее", playFinish: "Готово",
  },
  es: {
    menuTitle: "Juegos de Palabras", twinTitle: "Trampa Gemela", twinPrompt: "Elige la palabra correcta",
    timeTitle: "Viajero del Tiempo", timePrompt: "Hace siglos, esta palabra significaba:", passportTitle: "Pasaporte de Palabras",
    passportPrompt: "¿De qué idioma viene esta palabra?", friendsTitle: "Falsos Amigos", friendsPrompt: "¿Estas dos palabras significan lo mismo?",
    friendsTrue: "Gemelo real", friendsFalse: "Trampa", rootTitle: "Caza de Raíces",
    rootPrompt: "Esta raíz dio tres palabras modernas. Encuéntralas.", rootProgress: (n) => n === 0 ? "Encuentra 3" : n === 3 ? "¡Las tres!" : `${n}/3`, shadeTitle: "Escala de Intensidad",
    shadePrompt: "Toca las cartas en orden, de la más suave", shadeMild: "Suave", shadeStrong: "Intenso",
    shadeReveal: "Orden correcto", buildTitle: "Construye una Palabra", buildPrompt: "Construye la palabra que coincide con la pista",
    idiomTitle: "Decodificador de Modismos", idiomPrompt: "Si tomamos el modismo al pie de la letra, ¿qué significa?", lensTitle: "Lente de Significado",
    lensPrompt: "¿En qué sentido se usa la palabra aquí?", artistTitle: "Artista Etimológico", artistPrompt: "¿Qué palabra moderna nació de esta raíz antigua?",
    quizTitle: "Quiz de Definiciones", fillblankTitle: "Completa la Frase", memoryTitle: "Memoria",
    anagramTitle: "Anagramas", speedTitle: "Ronda Rápida", exit: "Cerrar",
    quizPromptWord: "¿Qué significa esta palabra?", quizPromptMeaning: "¿Qué palabra encaja?", fillblankPrompt: "Elige la palabra que falta",
    anagramPrompt: "Ordena las letras", anagramHint: "Pista:", anagramSubmit: "Comprobar",
    anagramReset: "Reiniciar", speedReady: "Prepárate", speedGo: "¡Ya!",
    speedSeconds: (n) => `¡${n} palabras!`, memoryFlipPrompt: "Empareja cada palabra con su significado, voltea 2 cartas", memoryMoves: (n) => `${n} movimientos`,
    resultGreat: "¡Muy bien!", resultGood: "Buen trabajo", resultKeepGoing: "Sigue practicando",
    resultYouMissed: "Palabras para repasar", resultPlayAgain: "Jugar de nuevo", resultBackToGames: "Volver a juegos",
    resultFinalScore: (s) => `${s} puntos`, playNext: "Siguiente", playFinish: "Terminar",
  },
  pt: {
    menuTitle: "Jogos de Palavras", twinTitle: "Armadilha Gêmea", twinPrompt: "Escolha a palavra certa",
    timeTitle: "Viajante do Tempo", timePrompt: "Há séculos, esta palavra significava:", passportTitle: "Passaporte de Palavras",
    passportPrompt: "De que idioma veio essa palavra?", friendsTitle: "Falsos Amigos", friendsPrompt: "Essas duas palavras significam o mesmo?",
    friendsTrue: "Gêmeo real", friendsFalse: "Armadilha", rootTitle: "Caça às Raízes",
    rootPrompt: "Esta raiz deu três palavras modernas. Encontre-as.", rootProgress: (n) => n === 0 ? "Encontre 3" : n === 3 ? "Todas as três!" : `${n}/3`, shadeTitle: "Escala de Intensidade",
    shadePrompt: "Toque as cartas em ordem, da mais suave", shadeMild: "Suave", shadeStrong: "Intenso",
    shadeReveal: "Ordem correta", buildTitle: "Construa uma Palavra", buildPrompt: "Construa a palavra que combina com a pista",
    idiomTitle: "Decodificador de Expressões", idiomPrompt: "Se levarmos a expressão ao pé da letra, o que ela quer dizer?", lensTitle: "Lente de Significado",
    lensPrompt: "Em que sentido a palavra é usada aqui?", artistTitle: "Artista da Etimologia", artistPrompt: "Que palavra moderna nasceu desta raiz antiga?",
    quizTitle: "Quiz de Definições", fillblankTitle: "Complete a Frase", memoryTitle: "Memória",
    anagramTitle: "Anagramas", speedTitle: "Rodada Rápida", exit: "Fechar",
    quizPromptWord: "O que esta palavra significa?", quizPromptMeaning: "Qual palavra encaixa?", fillblankPrompt: "Escolha a palavra que falta",
    anagramPrompt: "Ordene as letras", anagramHint: "Dica:", anagramSubmit: "Conferir",
    anagramReset: "Reiniciar", speedReady: "Prepare-se", speedGo: "Vai!",
    speedSeconds: (n) => `${n} palavras!`, memoryFlipPrompt: "Combine cada palavra ao significado, vire 2 cartas", memoryMoves: (n) => `${n} jogadas`,
    resultGreat: "Ótimo!", resultGood: "Bom trabalho", resultKeepGoing: "Continue praticando",
    resultYouMissed: "Palavras para revisar", resultPlayAgain: "Jogar de novo", resultBackToGames: "Voltar aos jogos",
    resultFinalScore: (s) => `${s} pontos`, playNext: "Próxima", playFinish: "Terminar",
  },
  fr: {
    menuTitle: "Jeux de Mots", twinTitle: "Piège Jumeau", twinPrompt: "Choisis le bon mot",
    timeTitle: "Voyageur du Temps", timePrompt: "Autrefois, ce mot signifiait :", passportTitle: "Passeport des Mots",
    passportPrompt: "De quelle langue vient ce mot ?", friendsTitle: "Faux Amis", friendsPrompt: "Ces deux mots veulent-ils dire la même chose ?",
    friendsTrue: "Vrai jumeau", friendsFalse: "Piège", rootTitle: "Chasse aux Racines",
    rootPrompt: "Cette racine a donné trois mots modernes. Trouve-les.", rootProgress: (n) => n === 0 ? "Trouve 3 mots" : n === 3 ? "Les trois !" : `${n}/3`, shadeTitle: "Curseur d'Intensité",
    shadePrompt: "Touche les cartes dans l'ordre, du plus doux", shadeMild: "Doux", shadeStrong: "Intense",
    shadeReveal: "Bon ordre", buildTitle: "Construis un Mot", buildPrompt: "Construis le mot qui correspond à l'indice",
    idiomTitle: "Décodeur d'Expressions", idiomPrompt: "Si on prend l'expression au pied de la lettre, que veut-elle dire ?", lensTitle: "Lentille de Sens",
    lensPrompt: "Dans quel sens le mot est-il utilisé ici ?", artistTitle: "Artiste d'Étymologie", artistPrompt: "Quel mot moderne est né de cette racine ancienne ?",
    quizTitle: "Quiz de Définitions", fillblankTitle: "Complétez la Phrase", memoryTitle: "Mémoire",
    anagramTitle: "Anagrammes", speedTitle: "Manche Éclair", exit: "Fermer",
    quizPromptWord: "Que signifie ce mot ?", quizPromptMeaning: "Quel mot convient ?", fillblankPrompt: "Choisissez le mot manquant",
    anagramPrompt: "Remettez les lettres", anagramHint: "Indice :", anagramSubmit: "Vérifier",
    anagramReset: "Réinitialiser", speedReady: "Prêt ?", speedGo: "Go !",
    speedSeconds: (n) => `${n} mots !`, memoryFlipPrompt: "Associez chaque mot à son sens, retournez 2 cartes", memoryMoves: (n) => `${n} coups`,
    resultGreat: "Excellent !", resultGood: "Bien joué", resultKeepGoing: "Continuez à pratiquer",
    resultYouMissed: "Mots à revoir", resultPlayAgain: "Rejouer", resultBackToGames: "Retour aux jeux",
    resultFinalScore: (s) => `${s} points`, playNext: "Suivant", playFinish: "Terminer",
  },
  de: {
    menuTitle: "Wortspiele", twinTitle: "Zwillingsfalle", twinPrompt: "Wähle das richtige Wort",
    timeTitle: "Zeitreisender", timePrompt: "Vor Jahrhunderten bedeutete dieses Wort:", passportTitle: "Wort-Pass",
    passportPrompt: "Aus welcher Sprache stammt dieses Wort?", friendsTitle: "Falsche Freunde", friendsPrompt: "Bedeuten diese zwei Wörter dasselbe?",
    friendsTrue: "Echter Zwilling", friendsFalse: "Falle", rootTitle: "Wurzeljagd",
    rootPrompt: "Diese Wurzel gab drei moderne Wörter. Finde sie.", rootProgress: (n) => n === 0 ? "Finde 3" : n === 3 ? "Alle drei!" : `${n}/3`, shadeTitle: "Intensitätsskala",
    shadePrompt: "Tippe die Karten in der richtigen Reihenfolge", shadeMild: "Mild", shadeStrong: "Intensiv",
    shadeReveal: "Richtige Reihenfolge", buildTitle: "Wort-Baukasten", buildPrompt: "Baue das Wort, das zum Hinweis passt",
    idiomTitle: "Redewendungs-Decoder", idiomPrompt: "Wörtlich genommen, was bedeutet die Redewendung wirklich?", lensTitle: "Bedeutungslinse",
    lensPrompt: "In welcher Bedeutung wird das Wort hier benutzt?", artistTitle: "Etymologie-Künstler", artistPrompt: "Welches moderne Wort ist aus dieser alten Wurzel gewachsen?",
    quizTitle: "Definitions-Quiz", fillblankTitle: "Lücke füllen", memoryTitle: "Memory",
    anagramTitle: "Buchstaben-Scramble", speedTitle: "Speed-Runde", exit: "Schließen",
    quizPromptWord: "Was bedeutet dieses Wort?", quizPromptMeaning: "Welches Wort passt?", fillblankPrompt: "Wähle das fehlende Wort",
    anagramPrompt: "Ordne die Buchstaben", anagramHint: "Hinweis:", anagramSubmit: "Prüfen",
    anagramReset: "Zurücksetzen", speedReady: "Bereit?", speedGo: "Los!",
    speedSeconds: (n) => `${n} Wörter!`, memoryFlipPrompt: "Verbinde Wort mit Bedeutung, dreh 2 Karten", memoryMoves: (n) => `${n} Züge`,
    resultGreat: "Klasse!", resultGood: "Gut gemacht", resultKeepGoing: "Weiter üben",
    resultYouMissed: "Wörter zum Wiederholen", resultPlayAgain: "Nochmal spielen", resultBackToGames: "Zurück zu den Spielen",
    resultFinalScore: (s) => `${s} Punkte`, playNext: "Weiter", playFinish: "Fertig",
  },
  cs: {
    menuTitle: "Slovní hry", twinTitle: "Dvojitá past", twinPrompt: "Vyber správné slovo",
    timeTitle: "Cestovatel časem", timePrompt: "Před staletími toto slovo znamenalo:", passportTitle: "Pas slov",
    passportPrompt: "Z jakého jazyka pochází toto slovo?", friendsTitle: "Falešní přátelé", friendsPrompt: "Znamenají tato dvě slova totéž?",
    friendsTrue: "Skutečné dvojče", friendsFalse: "Past", rootTitle: "Hon na kořeny",
    rootPrompt: "Tento kořen dal tři moderní slova. Najdi je.", rootProgress: (n) => n === 0 ? "Najdi 3" : n === 3 ? "Všechna tři!" : `${n}/3`, shadeTitle: "Stupnice intenzity",
    shadePrompt: "Klepej na karty v pořadí, od nejmírnějšího", shadeMild: "Mírné", shadeStrong: "Silné",
    shadeReveal: "Správné pořadí", buildTitle: "Postav slovo", buildPrompt: "Postav slovo odpovídající nápovědě",
    idiomTitle: "Dekodér frází", idiomPrompt: "Kdybychom vzali frázi doslova, co skutečně znamená?", lensTitle: "Čočka významu",
    lensPrompt: "V jakém významu je slovo použito zde?", artistTitle: "Etymologický umělec", artistPrompt: "Jaké moderní slovo vyrostlo z tohoto starého kořene?",
    quizTitle: "Kvíz definic", fillblankTitle: "Doplň větu", memoryTitle: "Pexeso",
    anagramTitle: "Přesmyčky", speedTitle: "Rychlé kolo", exit: "Zavřít",
    quizPromptWord: "Co znamená toto slovo?", quizPromptMeaning: "Které slovo sedí?", fillblankPrompt: "Vyber chybějící slovo",
    anagramPrompt: "Seřaď písmena", anagramHint: "Nápověda:", anagramSubmit: "Zkontrolovat",
    anagramReset: "Reset", speedReady: "Připraven?", speedGo: "Start!",
    speedSeconds: (n) => `${n} slov!`, memoryFlipPrompt: "Spáruj slovo s významem, otoč 2 karty", memoryMoves: (n) => `${n} tahů`,
    resultGreat: "Skvělé!", resultGood: "Hezky", resultKeepGoing: "Trénuj dál",
    resultYouMissed: "Slova k opakování", resultPlayAgain: "Hrát znovu", resultBackToGames: "Zpět ke hrám",
    resultFinalScore: (s) => `${s} bodů`, playNext: "Další", playFinish: "Dokončit",
  },
  sk: {
    menuTitle: "Slovné hry", twinTitle: "Dvojitá pasca", twinPrompt: "Vyber správne slovo",
    timeTitle: "Cestovateľ časom", timePrompt: "Pred storočiami toto slovo znamenalo:", passportTitle: "Pas slov",
    passportPrompt: "Z akého jazyka pochádza toto slovo?", friendsTitle: "Falošní priatelia", friendsPrompt: "Znamenajú tieto dve slová to isté?",
    friendsTrue: "Skutočné dvojča", friendsFalse: "Pasca", rootTitle: "Lov koreňov",
    rootPrompt: "Tento koreň dal tri moderné slová. Nájdi ich.", rootProgress: (n) => n === 0 ? "Nájdi 3" : n === 3 ? "Všetky tri!" : `${n}/3`, shadeTitle: "Stupnica intenzity",
    shadePrompt: "Klepkaj na karty v poradí, od najjemnejšieho", shadeMild: "Jemné", shadeStrong: "Silné",
    shadeReveal: "Správne poradie", buildTitle: "Postav slovo", buildPrompt: "Postav slovo zodpovedajúce nápovede",
    idiomTitle: "Dekodér fráz", idiomPrompt: "Keby sme vzali frázu doslova, čo skutočne znamená?", lensTitle: "Šošovka významu",
    lensPrompt: "V akom význame je slovo použité tu?", artistTitle: "Etymologický umelec", artistPrompt: "Aké moderné slovo vyrástlo z tohto starého koreňa?",
    quizTitle: "Kvíz definícií", fillblankTitle: "Doplň vetu", memoryTitle: "Pexeso",
    anagramTitle: "Presmyčky", speedTitle: "Rýchle kolo", exit: "Zavrieť",
    quizPromptWord: "Čo znamená toto slovo?", quizPromptMeaning: "Ktoré slovo sedí?", fillblankPrompt: "Vyber chýbajúce slovo",
    anagramPrompt: "Usporiadaj písmená", anagramHint: "Pomôcka:", anagramSubmit: "Skontrolovať",
    anagramReset: "Reset", speedReady: "Pripravený?", speedGo: "Štart!",
    speedSeconds: (n) => `${n} slov!`, memoryFlipPrompt: "Spáruj slovo s významom, otoč 2 karty", memoryMoves: (n) => `${n} ťahov`,
    resultGreat: "Skvelé!", resultGood: "Pekne", resultKeepGoing: "Trénuj ďalej",
    resultYouMissed: "Slová na opakovanie", resultPlayAgain: "Hrať znova", resultBackToGames: "Späť ku hrám",
    resultFinalScore: (s) => `${s} bodov`, playNext: "Ďalej", playFinish: "Dokončiť",
  },
  it: {
    menuTitle: "Giochi di Parole", twinTitle: "Trappola dei Gemelli", twinPrompt: "Scegli la parola giusta",
    timeTitle: "Viaggio nel Tempo", timePrompt: "Secoli fa, questa parola voleva dire:", passportTitle: "Passaporto delle Parole",
    passportPrompt: "Da quale lingua viene questa parola?", friendsTitle: "Falsi Amici", friendsPrompt: "Queste due parole vogliono dire la stessa cosa?",
    friendsTrue: "Gemelli veri", friendsFalse: "Trappola", rootTitle: "Caccia alle Radici",
    rootPrompt: "Da questa radice sono nate tre parole moderne. Trovale.", rootProgress: (n) => n === 0 ? "Trova 3 parole" : n === 3 ? "Trovate tutte e tre!" : `${n}/3 trovate`, shadeTitle: "Scala di Intensità",
    shadePrompt: "Tocca le carte in ordine, prima la più leggera.", shadeMild: "Leggero", shadeStrong: "Intenso",
    shadeReveal: "Ordine giusto", buildTitle: "Costruisci la Parola", buildPrompt: "Costruisci la parola che corrisponde all'indizio",
    idiomTitle: "Decodifica Modi di Dire", idiomPrompt: "Se prendiamo questo modo di dire alla lettera... cosa vuol dire davvero?", lensTitle: "Lente dei Significati",
    lensPrompt: "In quale senso la frase usa questa parola?", artistTitle: "Artista delle Origini", artistPrompt: "Quale parola moderna è nata da questa radice antica?",
    quizTitle: "Quiz delle Definizioni", fillblankTitle: "Completa la Frase", memoryTitle: "Memory",
    anagramTitle: "Lettere Mescolate", speedTitle: "Round Veloce", exit: "Chiudi",
    quizPromptWord: "Cosa vuol dire questa parola?", quizPromptMeaning: "Quale parola va con questo significato?", fillblankPrompt: "Scegli la parola che manca",
    anagramPrompt: "Rimetti in ordine le lettere", anagramHint: "Indizio:", anagramSubmit: "Controlla",
    anagramReset: "Ricomincia", speedReady: "Pronti", speedGo: "Via!",
    speedSeconds: (n) => n === 1 ? "1 parola!" : `${n} parole!`, memoryFlipPrompt: "Abbina ogni parola al suo significato, gira 2 carte alla volta", memoryMoves: (n) => n === 1 ? "1 mossa" : `${n} mosse`,
    resultGreat: "Fantastico!", resultGood: "Bel lavoro", resultKeepGoing: "Continua ad allenarti",
    resultYouMissed: "Parole da ripassare", resultPlayAgain: "Gioca ancora", resultBackToGames: "Torna ai giochi",
    resultFinalScore: (s) => `${s} punti`, playNext: "Avanti", playFinish: "Fine",
  },
  ja: {
    menuTitle: "ことばゲーム", twinTitle: "ふたごのワナ", twinPrompt: "正しいことばを選ぼう",
    timeTitle: "タイムトラベラー", timePrompt: "何百年も前、このことばの意味は:", passportTitle: "ことばのパスポート",
    passportPrompt: "このことばはどの言語から来たの？", friendsTitle: "ニセの友だち", friendsPrompt: "この2つのことば、同じ意味かな？",
    friendsTrue: "本物のふたご", friendsFalse: "ワナ", rootTitle: "語源さがし",
    rootPrompt: "この語源から3つの今のことばが生まれたよ。見つけてね。", rootProgress: (n) => n === 0 ? "3つ見つけよう" : n === 3 ? "3つとも見つけた！" : `${n}/3 見つけた`, shadeTitle: "つよさのものさし",
    shadePrompt: "弱いものから順番にカードをタップしてね。", shadeMild: "弱い", shadeStrong: "強い",
    shadeReveal: "正しい順番", buildTitle: "ことばづくり", buildPrompt: "ヒントに合うことばを組み立てよう",
    idiomTitle: "慣用句デコーダー", idiomPrompt: "この慣用句を文字どおりに受け取ったら... 本当の意味は何かな？", lensTitle: "意味のレンズ",
    lensPrompt: "この文では、どの意味で使われているかな？", artistTitle: "語源アーティスト", artistPrompt: "この古い語源から生まれた今のことばはどれ？",
    quizTitle: "意味クイズ", fillblankTitle: "空らんうめ", memoryTitle: "神経衰弱",
    anagramTitle: "文字ならべかえ", speedTitle: "スピードラウンド", exit: "閉じる",
    quizPromptWord: "このことばの意味は？", quizPromptMeaning: "この意味に合うことばはどれ？", fillblankPrompt: "ぬけたことばを選ぼう",
    anagramPrompt: "文字をならべかえよう", anagramHint: "ヒント:", anagramSubmit: "チェック",
    anagramReset: "やり直す", speedReady: "準備はいい？", speedGo: "スタート！",
    speedSeconds: (n) => `${n}個！`, memoryFlipPrompt: "ことばと意味を合わせよう。カードは2枚ずつめくってね", memoryMoves: (n) => `${n}手`,
    resultGreat: "すごい！", resultGood: "よくできました", resultKeepGoing: "練習を続けよう",
    resultYouMissed: "復習することば", resultPlayAgain: "もう一度あそぶ", resultBackToGames: "ゲームにもどる",
    resultFinalScore: (s) => `${s}ポイント`, playNext: "次へ", playFinish: "おわり",
  },
  hi: {
    menuTitle: "शब्द खेल", twinTitle: "जुड़वां जाल", twinPrompt: "सही शब्द चुनें",
    timeTitle: "समय यात्री", timePrompt: "सदियों पहले इस शब्द का मतलब था:", passportTitle: "शब्द पासपोर्ट",
    passportPrompt: "यह शब्द किस भाषा से आया है?", friendsTitle: "झूठे दोस्त", friendsPrompt: "क्या ये दोनों शब्द एक ही चीज़ कहते हैं?",
    friendsTrue: "सच्चा जुड़वां", friendsFalse: "जाल", rootTitle: "जड़ शिकार",
    rootPrompt: "इस जड़ से तीन आधुनिक शब्द निकले. उन्हें ढूंढें.", rootProgress: (n) => n === 0 ? "3 शब्द ढूंढें" : n === 3 ? "तीनों मिले!" : `${n}/3`, shadeTitle: "तीव्रता स्लाइडर",
    shadePrompt: "कार्ड्स को क्रम से टैप करें, हल्के से शुरू करें", shadeMild: "हल्का", shadeStrong: "तीव्र",
    shadeReveal: "सही क्रम", buildTitle: "शब्द बनाएँ", buildPrompt: "संकेत से मेल खाता शब्द बनाएँ",
    idiomTitle: "मुहावरा डिकोडर", idiomPrompt: "अगर मुहावरे को शाब्दिक रूप से लें, तो असली अर्थ क्या है?", lensTitle: "अर्थ लेंस",
    lensPrompt: "यहाँ शब्द किस अर्थ में प्रयोग हुआ है?", artistTitle: "व्युत्पत्ति कलाकार", artistPrompt: "इस प्राचीन मूल से कौन सा आधुनिक शब्द निकला?",
    quizTitle: "परिभाषा क्विज़", fillblankTitle: "ख़ाली भरें", memoryTitle: "मेमोरी मैच",
    anagramTitle: "अक्षर पहेली", speedTitle: "तेज़ राउंड", exit: "बंद करें",
    quizPromptWord: "इस शब्द का क्या अर्थ है?", quizPromptMeaning: "कौन सा शब्द इस अर्थ से मेल खाता है?", fillblankPrompt: "लापता शब्द चुनें",
    anagramPrompt: "अक्षर पुनः क्रमित करें", anagramHint: "संकेत:", anagramSubmit: "जाँचें",
    anagramReset: "रीसेट", speedReady: "तैयार", speedGo: "शुरू!",
    speedSeconds: (n) => n === 1 ? "1 शब्द!" : `${n} शब्द!`, memoryFlipPrompt: "हर शब्द को उसके अर्थ से मिलाएँ, एक बार में 2 कार्ड पलटें", memoryMoves: (n) => n === 1 ? "1 चाल" : `${n} चालें`,
    resultGreat: "शानदार!", resultGood: "बढ़िया", resultKeepGoing: "अभ्यास जारी रखें",
    resultYouMissed: "दोहराने के लिए शब्द", resultPlayAgain: "फिर से खेलें", resultBackToGames: "खेलों पर वापस",
    resultFinalScore: (s) => `${s} अंक`, playNext: "अगला", playFinish: "समाप्त",
  },
  am: {
    menuTitle: "የቃላት ጨዋታዎች", twinTitle: "የመንትዮች ወጥመድ", twinPrompt: "ትክክለኛውን ቃል ይምረጡ",
    timeTitle: "የጊዜ ተጓዥ", timePrompt: "ከዘመናት በፊት የዚህ ቃል ትርጉም ይህ ነበር፡", passportTitle: "የቃላት ፓስፖርት",
    passportPrompt: "ይህ ቃል ከየትኛው ቋንቋ መጣ?", friendsTitle: "ሐሰተኛ ወዳጆች", friendsPrompt: "እነዚህ ሁለት ቃላት አንድ ነገር ይላሉ?",
    friendsTrue: "እውነተኛ መንትያ", friendsFalse: "ወጥመድ", rootTitle: "የሥር አደን",
    rootPrompt: "ይህ ሥር ሦስት ዘመናዊ ቃላት ወልዷል። ያግኟቸው።", rootProgress: (n) => n === 0 ? "3 ያግኙ" : n === 3 ? "ሦስቱም ተገኙ!" : `${n}/3`, shadeTitle: "የጥንካሬ መለኪያ",
    shadePrompt: "ካርዶቹን በቅደም ተከተል ይንኩ፣ ከለስላሳው ይጀምሩ", shadeMild: "ለስላሳ", shadeStrong: "ኃይለኛ",
    shadeReveal: "ትክክለኛው ቅደም ተከተል", buildTitle: "ቃል ይገንቡ", buildPrompt: "ከፍንጩ ጋር የሚዛመድ ቃል ይገንቡ",
    idiomTitle: "የፈሊጥ ፈቺ", idiomPrompt: "ፈሊጡን ቃል በቃል ብንወስደው፣ በእውነት ምን ማለት ነው?", lensTitle: "የትርጉም መነጽር",
    lensPrompt: "እዚህ ቃሉ በየትኛው ትርጉም ተጠቅሟል?", artistTitle: "የሥርወ ቃል ሠዓሊ", artistPrompt: "ከዚህ ጥንታዊ ሥር የትኛው ዘመናዊ ቃል ወጣ?",
    quizTitle: "የትርጓሜ ኩዊዝ", fillblankTitle: "ክፍት ቦታውን ይሙሉ", memoryTitle: "የማስታወስ ጨዋታ",
    anagramTitle: "የፊደላት እንቆቅልሽ", speedTitle: "ፈጣን ዙር", exit: "ዝጋ",
    quizPromptWord: "ይህ ቃል ምን ማለት ነው?", quizPromptMeaning: "የትኛው ቃል ከዚህ ትርጉም ጋር ይዛመዳል?", fillblankPrompt: "የጎደለውን ቃል ይምረጡ",
    anagramPrompt: "ፊደላቱን እንደገና ደርድሩ", anagramHint: "ፍንጭ፡", anagramSubmit: "አረጋግጥ",
    anagramReset: "እንደገና ጀምር", speedReady: "ዝግጁ ነዎት?", speedGo: "ጀምር!",
    speedSeconds: (n) => n === 1 ? "1 ቃል!" : `${n} ቃላት!`, memoryFlipPrompt: "እያንዳንዱን ቃል ከትርጉሙ ጋር ያዛምዱ፣ በአንድ ጊዜ 2 ካርዶች ይግለጡ", memoryMoves: (n) => n === 1 ? "1 እንቅስቃሴ" : `${n} እንቅስቃሴዎች`,
    resultGreat: "ግሩም!", resultGood: "ጥሩ", resultKeepGoing: "ልምምዱን ይቀጥሉ",
    resultYouMissed: "የሚደገሙ ቃላት", resultPlayAgain: "እንደገና ይጫወቱ", resultBackToGames: "ወደ ጨዋታዎች ተመለስ",
    resultFinalScore: (s) => `${s} ነጥብ`, playNext: "ቀጣይ", playFinish: "ጨርስ",
  },
  uk: {
    menuTitle: "Ігри зі словами", twinTitle: "Пастка близнюків", twinPrompt: "Обери правильне слово",
    timeTitle: "Мандрівник у часі", timePrompt: "Кілька століть тому це слово означало:", passportTitle: "Паспорт слова",
    passportPrompt: "З якої мови прийшло це слово?", friendsTitle: "Фальшиві друзі", friendsPrompt: "Ці два слова означають те саме?",
    friendsTrue: "Справжні близнюки", friendsFalse: "Пастка", rootTitle: "Полювання на корені",
    rootPrompt: "З цього кореня виросли три сучасні слова. Знайди їх.", rootProgress: (n) => n === 0 ? "Знайди 3 слова" : n === 3 ? "Усі три знайдено!" : `Знайдено ${n}/3`, shadeTitle: "Шкала сили",
    shadePrompt: "Торкайся карток по черзі, спочатку найм'якше.", shadeMild: "М'яко", shadeStrong: "Сильно",
    shadeReveal: "Правильний порядок", buildTitle: "Збери слово", buildPrompt: "Збери слово, яке підходить до підказки",
    idiomTitle: "Розгадай вислів", idiomPrompt: "Якщо зрозуміти цей вислів дослівно... що він означає насправді?", lensTitle: "Лінза значень",
    lensPrompt: "У якому значенні слово вжито в цьому реченні?", artistTitle: "Митець етимології", artistPrompt: "Яке сучасне слово виросло з цього давнього кореня?",
    quizTitle: "Вікторина значень", fillblankTitle: "Заповни пропуск", memoryTitle: "Гра на пам'ять",
    anagramTitle: "Переплутані літери", speedTitle: "Швидкий раунд", exit: "Закрити",
    quizPromptWord: "Що означає це слово?", quizPromptMeaning: "Яке слово підходить до цього значення?", fillblankPrompt: "Обери слово, якого бракує",
    anagramPrompt: "Розплутай літери", anagramHint: "Підказка:", anagramSubmit: "Перевірити",
    anagramReset: "Скинути", speedReady: "Приготуйся", speedGo: "Старт!",
    speedSeconds: (n) => `Слів: ${n}!`, memoryFlipPrompt: "Поєднай кожне слово з його значенням, відкривай по 2 картки", memoryMoves: (n) => `Ходів: ${n}`,
    resultGreat: "Чудово!", resultGood: "Гарна робота", resultKeepGoing: "Тренуйся далі",
    resultYouMissed: "Слова для повторення", resultPlayAgain: "Зіграти ще", resultBackToGames: "Назад до ігор",
    resultFinalScore: (s) => `Балів: ${s}`, playNext: "Далі", playFinish: "Завершити",
  },
  tr: {
    menuTitle: "Kelime Oyunları", twinTitle: "İkiz Tuzağı", twinPrompt: "Doğru kelimeyi seç",
    timeTitle: "Zaman Yolcusu", timePrompt: "Yüzyıllar önce bu kelime şu demekti:", passportTitle: "Kelime Pasaportu",
    passportPrompt: "Bu kelime hangi dilden geldi?", friendsTitle: "Sahte Arkadaşlar", friendsPrompt: "Bu iki kelime aynı şeyi mi anlatıyor?",
    friendsTrue: "Gerçek ikiz", friendsFalse: "Tuzak", rootTitle: "Kök Avı",
    rootPrompt: "Bu kökten üç modern kelime doğdu. Onları bul.", rootProgress: (n) => n === 0 ? "3 kelime bul" : n === 3 ? "Üçü de bulundu!" : `${n}/3 bulundu`, shadeTitle: "Şiddet Merdiveni",
    shadePrompt: "Kartlara sırayla dokun, önce en hafifi.", shadeMild: "Hafif", shadeStrong: "Güçlü",
    shadeReveal: "Doğru sıra", buildTitle: "Kelime Kur", buildPrompt: "İpucuna uyan kelimeyi kur",
    idiomTitle: "Deyim Çözücü", idiomPrompt: "Bu deyimi kelimesi kelimesine alsaydık... aslında ne anlatıyor?", lensTitle: "Anlam Merceği",
    lensPrompt: "Cümle bu kelimeyi hangi anlamda kullanıyor?", artistTitle: "Köken Sanatçısı", artistPrompt: "Bu eski kökten hangi modern kelime doğdu?",
    quizTitle: "Anlam Testi", fillblankTitle: "Boşluğu Doldur", memoryTitle: "Hafıza Oyunu",
    anagramTitle: "Harf Karmaşası", speedTitle: "Hız Turu", exit: "Kapat",
    quizPromptWord: "Bu kelime ne demek?", quizPromptMeaning: "Bu anlama hangi kelime uyar?", fillblankPrompt: "Eksik kelimeyi seç",
    anagramPrompt: "Harfleri sırala", anagramHint: "İpucu:", anagramSubmit: "Kontrol et",
    anagramReset: "Sıfırla", speedReady: "Hazır ol", speedGo: "Başla!",
    speedSeconds: (n) => `${n} kelime!`, memoryFlipPrompt: "Her kelimeyi anlamıyla eşleştir, her seferinde 2 kart çevir", memoryMoves: (n) => `${n} hamle`,
    resultGreat: "Harika!", resultGood: "Güzel iş", resultKeepGoing: "Pratik yapmaya devam",
    resultYouMissed: "Tekrar edilecek kelimeler", resultPlayAgain: "Tekrar oyna", resultBackToGames: "Oyunlara dön",
    resultFinalScore: (s) => `${s} puan`, playNext: "Sonraki", playFinish: "Bitir",
  },
  pl: {
    menuTitle: "Gry słowne", twinTitle: "Pułapka bliźniaków", twinPrompt: "Wybierz właściwe słowo",
    timeTitle: "Podróżnik w czasie", timePrompt: "Wieki temu to słowo znaczyło:", passportTitle: "Paszport słowa",
    passportPrompt: "Z jakiego języka pochodzi to słowo?", friendsTitle: "Fałszywi przyjaciele", friendsPrompt: "Czy te dwa słowa znaczą to samo?",
    friendsTrue: "Prawdziwe bliźniaki", friendsFalse: "Pułapka", rootTitle: "Łowy na rdzenie",
    rootPrompt: "Z tego rdzenia wyrosły trzy współczesne słowa. Znajdź je.", rootProgress: (n) => n === 0 ? "Znajdź 3 słowa" : n === 3 ? "Wszystkie trzy znalezione!" : `Znalezione: ${n}/3`, shadeTitle: "Skala mocy",
    shadePrompt: "Dotykaj kart po kolei, najpierw najłagodniejsze.", shadeMild: "Łagodnie", shadeStrong: "Mocno",
    shadeReveal: "Właściwa kolejność", buildTitle: "Zbuduj słowo", buildPrompt: "Zbuduj słowo pasujące do podpowiedzi",
    idiomTitle: "Dekoder idiomów", idiomPrompt: "Gdyby wziąć ten idiom dosłownie... co on naprawdę znaczy?", lensTitle: "Soczewka znaczeń",
    lensPrompt: "W jakim znaczeniu zdanie używa tego słowa?", artistTitle: "Artysta etymologii", artistPrompt: "Jakie współczesne słowo wyrosło z tego dawnego rdzenia?",
    quizTitle: "Quiz znaczeń", fillblankTitle: "Uzupełnij lukę", memoryTitle: "Memory",
    anagramTitle: "Pomieszane litery", speedTitle: "Szybka runda", exit: "Zamknij",
    quizPromptWord: "Co znaczy to słowo?", quizPromptMeaning: "Które słowo pasuje do tego znaczenia?", fillblankPrompt: "Wybierz brakujące słowo",
    anagramPrompt: "Ułóż litery", anagramHint: "Podpowiedź:", anagramSubmit: "Sprawdź",
    anagramReset: "Od nowa", speedReady: "Przygotuj się", speedGo: "Start!",
    speedSeconds: (n) => `Słowa: ${n}!`, memoryFlipPrompt: "Połącz każde słowo z jego znaczeniem, odkrywaj po 2 karty", memoryMoves: (n) => `Ruchy: ${n}`,
    resultGreat: "Super!", resultGood: "Dobra robota", resultKeepGoing: "Ćwicz dalej",
    resultYouMissed: "Słowa do powtórki", resultPlayAgain: "Zagraj jeszcze raz", resultBackToGames: "Wróć do gier",
    resultFinalScore: (s) => `Punkty: ${s}`, playNext: "Dalej", playFinish: "Koniec",
  },
  fa: {
    menuTitle: "بازی‌های واژه", twinTitle: "تله‌ی دوقلوها", twinPrompt: "واژه‌ی درست را انتخاب کن",
    timeTitle: "مسافر زمان", timePrompt: "قرن‌ها پیش، این واژه یعنی:", passportTitle: "گذرنامه‌ی واژه",
    passportPrompt: "این واژه از کدام زبان آمده؟", friendsTitle: "دوستان دروغین", friendsPrompt: "آیا این دو واژه یک معنی دارند؟",
    friendsTrue: "دوقلوی واقعی", friendsFalse: "تله", rootTitle: "شکار ریشه",
    rootPrompt: "از این ریشه سه واژه‌ی امروزی رشد کرده. پیدایشان کن.", rootProgress: (n) => n === 0 ? "۳ واژه پیدا کن" : n === 3 ? "هر سه پیدا شد!" : `${n}/3 پیدا شد`, shadeTitle: "نردبان شدت",
    shadePrompt: "به ترتیب روی کارت‌ها بزن، اول ملایم‌ترین.", shadeMild: "ملایم", shadeStrong: "قوی",
    shadeReveal: "ترتیب درست", buildTitle: "واژه بساز", buildPrompt: "واژه‌ای را بساز که با راهنما جور است",
    idiomTitle: "رمزگشای اصطلاح", idiomPrompt: "اگر این اصطلاح را کلمه به کلمه بفهمیم... واقعاً یعنی چه؟", lensTitle: "ذره‌بین معنی",
    lensPrompt: "جمله این واژه را در کدام معنی به کار برده؟", artistTitle: "هنرمند ریشه‌شناسی", artistPrompt: "کدام واژه‌ی امروزی از این ریشه‌ی کهن رشد کرده؟",
    quizTitle: "مسابقه‌ی معنی", fillblankTitle: "جای خالی را پر کن", memoryTitle: "بازی حافظه",
    anagramTitle: "حروف درهم", speedTitle: "دور سریع", exit: "بستن",
    quizPromptWord: "این واژه یعنی چه؟", quizPromptMeaning: "کدام واژه با این معنی جور است؟", fillblankPrompt: "واژه‌ی گمشده را انتخاب کن",
    anagramPrompt: "حروف را مرتب کن", anagramHint: "راهنما:", anagramSubmit: "بررسی",
    anagramReset: "از نو", speedReady: "آماده باش", speedGo: "برو!",
    speedSeconds: (n) => `${n} واژه!`, memoryFlipPrompt: "هر واژه را با معنی‌اش جفت کن، هر بار ۲ کارت را برگردان", memoryMoves: (n) => `${n} حرکت`,
    resultGreat: "عالی بود!", resultGood: "آفرین", resultKeepGoing: "به تمرین ادامه بده",
    resultYouMissed: "واژه‌هایی برای مرور", resultPlayAgain: "دوباره بازی کن", resultBackToGames: "بازگشت به بازی‌ها",
    resultFinalScore: (s) => `${s} امتیاز`, playNext: "بعدی", playFinish: "پایان",
  },
  id: {
    menuTitle: "Permainan Kata", twinTitle: "Jebakan Kembar", twinPrompt: "Pilih kata yang tepat",
    timeTitle: "Penjelajah Waktu", timePrompt: "Berabad-abad lalu, kata ini berarti:", passportTitle: "Paspor Kata",
    passportPrompt: "Kata ini berasal dari bahasa apa?", friendsTitle: "Teman Palsu", friendsPrompt: "Apakah dua kata ini artinya sama?",
    friendsTrue: "Kembar sungguhan", friendsFalse: "Jebakan", rootTitle: "Buru Akar Kata",
    rootPrompt: "Akar ini tumbuh menjadi tiga kata modern. Temukan semuanya.", rootProgress: (n) => n === 0 ? "Temukan 3 kata" : n === 3 ? "Ketiganya ketemu!" : `${n}/3 ketemu`, shadeTitle: "Tangga Kekuatan",
    shadePrompt: "Ketuk kartu secara berurutan, mulai dari yang paling lembut.", shadeMild: "Lembut", shadeStrong: "Kuat",
    shadeReveal: "Urutan yang benar", buildTitle: "Rakit Kata", buildPrompt: "Rakit kata yang cocok dengan petunjuknya",
    idiomTitle: "Pemecah Ungkapan", idiomPrompt: "Kalau ungkapan ini diartikan apa adanya... apa arti sebenarnya?", lensTitle: "Lensa Makna",
    lensPrompt: "Arti mana dari kata ini yang dipakai dalam kalimat?", artistTitle: "Seniman Asal Kata", artistPrompt: "Kata modern apa yang tumbuh dari akar kuno ini?",
    quizTitle: "Kuis Arti", fillblankTitle: "Isi yang Kosong", memoryTitle: "Pasangan Memori",
    anagramTitle: "Acak Huruf", speedTitle: "Ronde Kilat", exit: "Tutup",
    quizPromptWord: "Apa arti kata ini?", quizPromptMeaning: "Kata mana yang cocok dengan arti ini?", fillblankPrompt: "Pilih kata yang hilang",
    anagramPrompt: "Susun ulang hurufnya", anagramHint: "Petunjuk:", anagramSubmit: "Periksa",
    anagramReset: "Ulangi", speedReady: "Bersiap", speedGo: "Mulai!",
    speedSeconds: (n) => `${n} kata!`, memoryFlipPrompt: "Pasangkan setiap kata dengan artinya, buka 2 kartu sekaligus", memoryMoves: (n) => `${n} langkah`,
    resultGreat: "Hebat!", resultGood: "Kerja bagus", resultKeepGoing: "Terus berlatih",
    resultYouMissed: "Kata untuk diulang", resultPlayAgain: "Main lagi", resultBackToGames: "Kembali ke permainan",
    resultFinalScore: (s) => `${s} poin`, playNext: "Berikutnya", playFinish: "Selesai",
  },
  nl: {
    menuTitle: "Woordspellen", twinTitle: "Tweelingval", twinPrompt: "Kies het juiste woord",
    timeTitle: "Tijdreiziger", timePrompt: "Eeuwen geleden betekende dit woord:", passportTitle: "Woordpaspoort",
    passportPrompt: "Uit welke taal komt dit woord?", friendsTitle: "Valse Vrienden", friendsPrompt: "Betekenen deze twee woorden hetzelfde?",
    friendsTrue: "Echte tweeling", friendsFalse: "Val", rootTitle: "Worteljacht",
    rootPrompt: "Uit deze wortel groeiden drie moderne woorden. Vind ze.", rootProgress: (n) => n === 0 ? "Vind 3 woorden" : n === 3 ? "Alle drie gevonden!" : `${n}/3 gevonden`, shadeTitle: "Krachtschaal",
    shadePrompt: "Tik de kaarten op volgorde, de zwakste eerst.", shadeMild: "Zwak", shadeStrong: "Sterk",
    shadeReveal: "Juiste volgorde", buildTitle: "Bouw een Woord", buildPrompt: "Bouw het woord dat bij de hint past",
    idiomTitle: "Uitdrukkingen Kraken", idiomPrompt: "Als we deze uitdrukking letterlijk nemen... wat betekent ze eigenlijk?", lensTitle: "Betekenislens",
    lensPrompt: "In welke betekenis gebruikt de zin dit woord?", artistTitle: "Woordoorsprong-artiest", artistPrompt: "Welk modern woord groeide uit deze oude wortel?",
    quizTitle: "Betekenisquiz", fillblankTitle: "Vul het Gat", memoryTitle: "Memory",
    anagramTitle: "Letterhusselaar", speedTitle: "Snelle Ronde", exit: "Sluiten",
    quizPromptWord: "Wat betekent dit woord?", quizPromptMeaning: "Welk woord past bij deze betekenis?", fillblankPrompt: "Kies het ontbrekende woord",
    anagramPrompt: "Zet de letters goed", anagramHint: "Hint:", anagramSubmit: "Controleer",
    anagramReset: "Opnieuw", speedReady: "Maak je klaar", speedGo: "Start!",
    speedSeconds: (n) => n === 1 ? "1 woord!" : `${n} woorden!`, memoryFlipPrompt: "Koppel elk woord aan de betekenis, draai 2 kaarten per keer om", memoryMoves: (n) => n === 1 ? "1 zet" : `${n} zetten`,
    resultGreat: "Goed gedaan!", resultGood: "Mooi werk", resultKeepGoing: "Blijf oefenen",
    resultYouMissed: "Woorden om te herhalen", resultPlayAgain: "Nog een keer", resultBackToGames: "Terug naar de spellen",
    resultFinalScore: (s) => `${s} punten`, playNext: "Volgende", playFinish: "Klaar",
  },
  el: {
    menuTitle: "Παιχνίδια λέξεων", twinTitle: "Παγίδα διδύμων", twinPrompt: "Διάλεξε τη σωστή λέξη",
    timeTitle: "Ταξιδιώτης του χρόνου", timePrompt: "Πριν από αιώνες, αυτή η λέξη σήμαινε:", passportTitle: "Διαβατήριο λέξεων",
    passportPrompt: "Από ποια γλώσσα προήλθε αυτή η λέξη;", friendsTitle: "Ψεύτικοι φίλοι", friendsPrompt: "Σημαίνουν αυτές οι δύο λέξεις το ίδιο πράγμα;",
    friendsTrue: "Πραγματικό δίδυμο", friendsFalse: "Παγίδα", rootTitle: "Κυνήγι ριζών",
    rootPrompt: "Αυτή η ρίζα γέννησε τρεις σύγχρονες λέξεις. Βρες τες.", rootProgress: (n) => n === 0 ? "Βρες 3 λέξεις" : n === 3 ? "Βρέθηκαν και οι τρεις!" : `${n}/3 βρέθηκαν`, shadeTitle: "Ρυθμιστικό έντασης",
    shadePrompt: "Πάτησε τις κάρτες με τη σειρά, από την πιο ήπια.", shadeMild: "Ήπια", shadeStrong: "Έντονη",
    shadeReveal: "Σωστή σειρά", buildTitle: "Φτιάξε λέξη", buildPrompt: "Φτιάξε τη λέξη που ταιριάζει στο στοιχείο",
    idiomTitle: "Αποκωδικοποιητής ιδιωματισμών", idiomPrompt: "Αν παίρναμε αυτόν τον ιδιωματισμό κυριολεκτικά... τι σημαίνει στην πραγματικότητα;", lensTitle: "Φακός νοήματος",
    lensPrompt: "Με ποια σημασία χρησιμοποιείται η λέξη εδώ;", artistTitle: "Καλλιτέχνης ετυμολογίας", artistPrompt: "Ποια σύγχρονη λέξη προήλθε από αυτή την αρχαία ρίζα;",
    quizTitle: "Κουίζ ορισμών", fillblankTitle: "Συμπλήρωσε το κενό", memoryTitle: "Παιχνίδι μνήμης",
    anagramTitle: "Ανακάτεμα γραμμάτων", speedTitle: "Γρήγορος γύρος", exit: "Κλείσιμο",
    quizPromptWord: "Τι σημαίνει αυτή η λέξη;", quizPromptMeaning: "Ποια λέξη ταιριάζει σε αυτό το νόημα;", fillblankPrompt: "Διάλεξε τη λέξη που λείπει",
    anagramPrompt: "Ξεμπέρδεψε τα γράμματα", anagramHint: "Βοήθεια:", anagramSubmit: "Έλεγχος",
    anagramReset: "Επαναφορά", speedReady: "Ετοιμάσου", speedGo: "Πάμε!",
    speedSeconds: (n) => n === 1 ? "1 λέξη!" : `${n} λέξεις!`, memoryFlipPrompt: "Ταίριαξε κάθε λέξη με το νόημά της, γύρνα 2 κάρτες κάθε φορά", memoryMoves: (n) => n === 1 ? "1 κίνηση" : `${n} κινήσεις`,
    resultGreat: "Μπράβο!", resultGood: "Ωραία δουλειά", resultKeepGoing: "Συνέχισε την εξάσκηση",
    resultYouMissed: "Λέξεις για επανάληψη", resultPlayAgain: "Παίξε ξανά", resultBackToGames: "Πίσω στα παιχνίδια",
    resultFinalScore: (s) => `${s} πόντοι`, playNext: "Επόμενο", playFinish: "Τέλος",
  },
  zu: {
    menuTitle: "Imidlalo Yamagama", twinTitle: "Ugibe Lwamawele", twinPrompt: "Khetha igama elifanele",
    timeTitle: "Umhambi Wesikhathi", timePrompt: "Emakhulwini eminyaka edlule, leli gama lalisho:", passportTitle: "Ipasipoti Yegama",
    passportPrompt: "Leli gama livela kuluphi ulimi?", friendsTitle: "Abangani Bamanga", friendsPrompt: "Ingabe la magama amabili asho into efanayo?",
    friendsTrue: "Iwele langempela", friendsFalse: "Ugibe", rootTitle: "Ukugijima Kwezimpande",
    rootPrompt: "Le mpande yakhula yaba amagama amathathu esimanje. Wathole.", rootProgress: (n) => n === 0 ? "Thola amagama ama-3" : n === 3 ? "Womathathu atholakele!" : `${n}/3 atholakele`, shadeTitle: "Isilayidi Sezinga",
    shadePrompt: "Thepha amakhadi ngokulandelana, elithambile kuqala.", shadeMild: "Thambile", shadeStrong: "Namandla",
    shadeReveal: "Ukulandelana okulungile", buildTitle: "Yakha-Igama", buildPrompt: "Yakha igama elihambisana nomkhondo",
    idiomTitle: "Umhumushi Wezisho", idiomPrompt: "Uma sithatha lesi sisho ngokwezwi... sisho ukuthini ngempela?", lensTitle: "Ilensi Yencazelo",
    lensPrompt: "Umusho usebenzisa muphi umqondo waleli gama?", artistTitle: "Umbumbi Womsuka Wegama", artistPrompt: "Iliphi igama lesimanje elakhula kule mpande yasendulo?",
    quizTitle: "Uvivinyo Lwezincazelo", fillblankTitle: "Gcwalisa Isikhala", memoryTitle: "Umdlalo Wenkumbulo",
    anagramTitle: "Ukuxutshwa Kwezinhlamvu", speedTitle: "Umjikelezo Wesivinini", exit: "Vala",
    quizPromptWord: "Lisho ukuthini leli gama?", quizPromptMeaning: "Iliphi igama elifanele le ncazelo?", fillblankPrompt: "Khetha igama elingekho",
    anagramPrompt: "Hlela kabusha izinhlamvu", anagramHint: "Umkhondo:", anagramSubmit: "Hlola",
    anagramReset: "Setha kabusha", speedReady: "Zilungiselele", speedGo: "Hamba!",
    speedSeconds: (n) => n === 1 ? "Igama eli-1!" : `Amagama angu-${n}!`, memoryFlipPrompt: "Fanisa igama ngalinye nencazelo yalo, phendula amakhadi ama-2 ngesikhathi", memoryMoves: (n) => n === 1 ? "Umnyakazo owu-1" : `Iminyakazo engu-${n}`,
    resultGreat: "Umsebenzi omuhle!", resultGood: "Kuhle lokho", resultKeepGoing: "Qhubeka uzijwayeza",
    resultYouMissed: "Amagama okumele uwabuyekeze", resultPlayAgain: "Dlala futhi", resultBackToGames: "Buyela emidlalweni",
    resultFinalScore: (s) => `Amaphuzu angu-${s}`, playNext: "Okulandelayo", playFinish: "Qeda",
  },
  xh: {
    menuTitle: "Imidlalo yamagama", twinTitle: "Umgibe Wamawele", twinPrompt: "Khetha igama elichanekileyo",
    timeTitle: "Umhambi Wexesha", timePrompt: "Kwiinkulungwane ezadlulayo, eli gama lalithetha:", passportTitle: "Ipaspoti Yegama",
    passportPrompt: "Eli gama livela kweyiphi ilwimi?", friendsTitle: "Abahlobo Bobuxoki", friendsPrompt: "Ingaba la magama mabini athetha into enye?",
    friendsTrue: "Ngamawele okwenyani", friendsFalse: "Ngumgibe", rootTitle: "Ugqatso Lweengcambu",
    rootPrompt: "Le ngcambu yakhula yaba ngamagama amathathu anamhlanje. Wafumane.", rootProgress: (n) => n === 0 ? "Fumana amagama ama-3" : n === 3 ? "Onke amathathu afunyenwe!" : `${n}/3 afunyenwe`, shadeTitle: "Isilinganisi Samandla",
    shadePrompt: "Cofa amakhadi ngokulandelelana, elithambileyo kuqala.", shadeMild: "Ithambile", shadeStrong: "Yomelele",
    shadeReveal: "Ulandelelwano oluchanekileyo", buildTitle: "Yakha Igama", buildPrompt: "Yakha igama elihambelana nesikhokelo",
    idiomTitle: "Umcacisi Wezaci", idiomPrompt: "Ukuba besinokusithatha esi saci ngokoqobo... sithetha ntoni ngokwenene?", lensTitle: "Ilensi Yentsingiselo",
    lensPrompt: "Isivakalisi sisebenzisa eyiphi intsingiselo yeli gama?", artistTitle: "Umzobi Wemvelaphi", artistPrompt: "Leliphi igama lanamhlanje elakhula kule ngcambu yamandulo?",
    quizTitle: "Imibuzo yeentsingiselo", fillblankTitle: "Gcwalisa isithuba", memoryTitle: "Umdlalo wenkumbulo",
    anagramTitle: "Hlengahlengisa oonobumba", speedTitle: "Umjikelo okhawulezayo", exit: "Vala",
    quizPromptWord: "Eli gama lithetha ntoni?", quizPromptMeaning: "Leliphi igama elingena kule ntsingiselo?", fillblankPrompt: "Khetha igama elingekhoyo",
    anagramPrompt: "Lungelelanisa oonobumba", anagramHint: "Isikhokelo:", anagramSubmit: "Jonga",
    anagramReset: "Qala kwakhona", speedReady: "Zilungiselele", speedGo: "Hamba!",
    speedSeconds: (n) => n === 1 ? "Igama eli-1!" : `Amagama angama-${n}!`, memoryFlipPrompt: "Dibanisa igama ngalinye nentsingiselo yalo, jika amakhadi ama-2 ngexesha", memoryMoves: (n) => n === 1 ? "Intshukumo e-1" : `Iintshukumo ezi-${n}`,
    resultGreat: "Wenze kakuhle kakhulu!", resultGood: "Umsebenzi omhle", resultKeepGoing: "Qhubeka uziqhelisa",
    resultYouMissed: "Amagama ekufuneka uphinde uwajonge", resultPlayAgain: "Dlala kwakhona", resultBackToGames: "Buyela kwimidlalo",
    resultFinalScore: (s) => `Amanqaku angama-${s}`, playNext: "Okulandelayo", playFinish: "Gqiba",
  },
  nso: {
    menuTitle: "Dipapadi tša Mantšu", twinTitle: "Molaba wa Mafahla", twinPrompt: "Kgetha lentšu le le nepagetšego",
    timeTitle: "Mosepedi wa Nako", timePrompt: "Makgolong a mengwaga a go feta, lentšu le le be le ra:", passportTitle: "Phasepoto ya Lentšu",
    passportPrompt: "Lentšu le le tšwa polelong efe?", friendsTitle: "Bagwera ba Maaka", friendsPrompt: "Na mantšu a a mabedi a ra selo se tee?",
    friendsTrue: "Mafahla a nnete", friendsFalse: "Molaba", rootTitle: "Lebelo la Medu",
    rootPrompt: "Modu wo o tšweleditše mantšu a mararo a sebjale. A hwetše.", rootProgress: (n) => n === 0 ? "Hwetša mantšu a 3" : n === 3 ? "A mararo ka moka a hweditšwe!" : `A ${n}/3 a hweditšwe`, shadeTitle: "Maemo a Bokao",
    shadePrompt: "Kgotla dikarata ka tatelano, le le boleta pele.", shadeMild: "Boleta", shadeStrong: "Matla",
    shadeReveal: "Tatelano ye e nepagetšego", buildTitle: "Aga Lentšu", buildPrompt: "Aga lentšu leo le sepelelanago le sešupo",
    idiomTitle: "Mohlalošetši wa Dika", idiomPrompt: "Ge re ka tšea seka se ka mantšu a sona fela... ruri se ra eng?", lensTitle: "Lenso la Bokao",
    lensPrompt: "Lefoko le šomiša tlhalošo efe ya lentšu le?", artistTitle: "Setaki sa Mothopo", artistPrompt: "Ke lentšu lefe la sebjale leo le tšwilego modung wo wa kgale?",
    quizTitle: "Tlhahlobo ya Ditlhalošo", fillblankTitle: "Tlatša Sekgoba", memoryTitle: "Go Gopola",
    anagramTitle: "Ditlhaka tše di Hlakantšhitšwego", speedTitle: "Lebelo", exit: "Tswalela",
    quizPromptWord: "Lentšu le le ra eng?", quizPromptMeaning: "Ke lentšu lefe leo le sepelelanago le tlhalošo ye?", fillblankPrompt: "Kgetha lentšu le le hlaelago",
    anagramPrompt: "Rulaganya ditlhaka", anagramHint: "Sešupo:", anagramSubmit: "Lekola",
    anagramReset: "Thoma lefsa", speedReady: "Itokišetše", speedGo: "Thoma!",
    speedSeconds: (n) => n === 1 ? "Lentšu le 1!" : `Mantšu a ${n}!`, memoryFlipPrompt: "Hlakanya lentšu le lengwe le le lengwe le tlhalošo ya lona, phetla dikarata tše 2 ka nako", memoryMoves: (n) => n === 1 ? "Mogato o 1" : `Megato ye ${n}`,
    resultGreat: "O dirile gabotse kudu!", resultGood: "Mošomo o mobotse", resultKeepGoing: "Tšwela pele o itlwaetša",
    resultYouMissed: "Mantšu a go boeletšwa", resultPlayAgain: "Raloka gape", resultBackToGames: "Boela dipapading",
    resultFinalScore: (s) => `Dintlha tše ${s}`, playNext: "E latelago", playFinish: "Fetša",
  },
  tn: {
    menuTitle: "Metshameko ya Mafoko", twinTitle: "Serai sa Mawelana", twinPrompt: "Tlhopha lefoko le le nepagetseng",
    timeTitle: "Mosepele wa Nako", timePrompt: "Makgolo a dingwaga a a fetileng, lefoko le le ne le raya:", passportTitle: "Phasepoto ya Lefoko",
    passportPrompt: "Lefoko le le tswa mo puong efe?", friendsTitle: "Ditsala tsa Maaka", friendsPrompt: "A mafoko a mabedi a a raya selo se le sengwe?",
    friendsTrue: "Mawelana a nnete", friendsFalse: "Serai", rootTitle: "Lebelo la Modi",
    rootPrompt: "Modi o o ntshitse mafoko a le mararo a segompieno. A bone.", rootProgress: (n) => n === 0 ? "Bona mafoko a le 3" : n === 3 ? "A le mararo otlhe a bonwe!" : `${n}/3 a bonwe`, shadeTitle: "Selekanyo sa Bokao",
    shadePrompt: "Tobetsa dikarata ka thulaganyo, e e bonolo pele.", shadeMild: "Bonolo", shadeStrong: "Maatla",
    shadeReveal: "Thulaganyo e e nepagetseng", buildTitle: "Aga Lefoko", buildPrompt: "Aga lefoko le le tsamaisanang le sesupo",
    idiomTitle: "Mosekaseki wa Dikapolelo", idiomPrompt: "Fa re ka tsaya kapolelo e jaaka e kwadilwe... tota e raya eng?", lensTitle: "Lensa ya Bokao",
    lensPrompt: "Polelo e dirisa tlhaloso efe ya lefoko le?", artistTitle: "Motaki wa Tshimologo", artistPrompt: "Ke lefoko lefe la segompieno le le tswang mo modi o wa bogologolo?",
    quizTitle: "Tlhatlhobo ya Ditlhaloso", fillblankTitle: "Tlatsa Phatlha", memoryTitle: "Go Gopola le go Tsamaisa",
    anagramTitle: "Ditlhaka tse di Tlhakantsweng", speedTitle: "Kgaisano ya Lebelo", exit: "Tswala",
    quizPromptWord: "Lefoko le le raya eng?", quizPromptMeaning: "Ke lefoko lefe le le tsamaisanang le tlhaloso e?", fillblankPrompt: "Tlhopha lefoko le le tlhaelang",
    anagramPrompt: "Rulaganya ditlhaka", anagramHint: "Sesupo:", anagramSubmit: "Tlhola",
    anagramReset: "Simolola sešwa", speedReady: "Ipaakanye", speedGo: "Tsamaya!",
    speedSeconds: (n) => n === 1 ? "Lefoko le le 1!" : `Mafoko a le ${n}!`, memoryFlipPrompt: "Tsamaisa lefoko lengwe le lengwe le tlhaloso ya lone, phetla dikarata di le 2 ka nako", memoryMoves: (n) => n === 1 ? "Motsamao o le 1" : `Metsamao e le ${n}`,
    resultGreat: "O dirile sentle thata!", resultGood: "Tiro e ntle", resultKeepGoing: "Tswelela o ikatisa",
    resultYouMissed: "Mafoko a go boeletswa", resultPlayAgain: "Tshameka gape", resultBackToGames: "Boela kwa metshamekong",
    resultFinalScore: (s) => `Dintlha di le ${s}`, playNext: "E e latelang", playFinish: "Fetsa",
  },
  st: {
    menuTitle: "Dipapadi tsa Mantswe", twinTitle: "Leraba la Mafahla", twinPrompt: "Kgetha lentswe le nepahetseng",
    timeTitle: "Moeti wa Nako", timePrompt: "Dilemong tse makgolo tse fetileng, lentswe lena le ne le bolela:", passportTitle: "Phasepoto ya Lentswe",
    passportPrompt: "Lentswe lena le tswa puong efe?", friendsTitle: "Metswalle ya Bohata", friendsPrompt: "Na mantswe ana a mabedi a bolela ntho e le nngwe?",
    friendsTrue: "Lefahla la nnete", friendsFalse: "Leraba", rootTitle: "Lebelo la Metso",
    rootPrompt: "Motso ona o hotse mme wa fetoha mantswe a mararo a sejwale. A fumane.", rootProgress: (n) => n === 0 ? "Fumana mantswe a 3" : n === 3 ? "A mararo kaofela a fumanwe!" : `${n}/3 a fumanwe`, shadeTitle: "Mekgahlelo ya Moelelo",
    shadePrompt: "Tobetsa dikarete ka tatellano, le bonolo pele.", shadeMild: "Bonolo", shadeStrong: "Matla",
    shadeReveal: "Tatellano e nepahetseng", buildTitle: "Aha Lentswe", buildPrompt: "Aha lentswe le tsamaisanang le leseli",
    idiomTitle: "Mohlalosi wa Dikapolelo", idiomPrompt: "Haeba re ka nka kapolelo ena ka sebele... ha e le hantle e bolelang?", lensTitle: "Lense ya Moelelo",
    lensPrompt: "Polelo e sebedisa moelelo ofe wa lentswe lena?", artistTitle: "Setaki sa Tshimoloho", artistPrompt: "Ke lentswe lefe la sejwale le hotseng motsong ona wa kgale?",
    quizTitle: "Kwisi ya Ditlhaloso", fillblankTitle: "Tlatsa Sekgeo", memoryTitle: "Papadi ya Mohopolo",
    anagramTitle: "Ho Kopanya Ditlhaku", speedTitle: "Lebelo", exit: "Kwala",
    quizPromptWord: "Lentswe lena le bolelang?", quizPromptMeaning: "Ke lentswe lefe le tsamaisanang le moelelo ona?", fillblankPrompt: "Kgetha lentswe le sieo",
    anagramPrompt: "Hlophisa ditlhaku", anagramHint: "Leseli:", anagramSubmit: "Hlahloba",
    anagramReset: "Qala botjha", speedReady: "Itokise", speedGo: "Qala!",
    speedSeconds: (n) => n === 1 ? "Lentswe le 1!" : `Mantswe a ${n}!`, memoryFlipPrompt: "Kopanya lentswe le leng le le leng le moelelo wa lona, phetla dikarete tse 2 ka nako", memoryMoves: (n) => n === 1 ? "Mohato o 1" : `Mehato e ${n}`,
    resultGreat: "O entse hantle haholo!", resultGood: "Mosebetsi o motle", resultKeepGoing: "Tswela pele ho ikwetlisa",
    resultYouMissed: "Mantswe ao o lokelang ho a pheta", resultPlayAgain: "Bapala hape", resultBackToGames: "Kgutlela dipapading",
    resultFinalScore: (s) => `Dintlha tse ${s}`, playNext: "E latelang", playFinish: "Qetela",
  },
  ts: {
    menuTitle: "Mintlangu ya Marito", twinTitle: "Ntlhamu wa Mahahla", twinPrompt: "Hlawula rito leri lulameke",
    timeTitle: "Mufambi wa Nkarhi", timePrompt: "Emalembe-xidzana lama hundzeke, rito leri a ri vula:", passportTitle: "Phaspoto ya Rito",
    passportPrompt: "Xana rito leri ri huma eka ririmi rihi?", friendsTitle: "Vanghana va Mavunwa", friendsPrompt: "Xana marito lawa mambirhi ma vula nchumu wun'we?",
    friendsTrue: "Mahahla ya xiviri", friendsFalse: "Ntlhamu", rootTitle: "Ku Tsutsumela Rimitsu",
    rootPrompt: "Rimitsu leri ri kurile ri va marito manharhu ya manguva lawa. Ma kume.", rootProgress: (n) => n === 0 ? "Kuma marito ya 3" : n === 3 ? "Hinkwawo manharhu ma kumekile!" : `${n}/3 ma kumekile`, shadeTitle: "Xitepisi xa Matimba",
    shadePrompt: "Thinta makhadi hi ku landzelelana, leri olovaka ri sungula.", shadeMild: "Swi olovile", shadeStrong: "Swi tiyile",
    shadeReveal: "Ku landzelelana loku lulameke", buildTitle: "Aka Rito", buildPrompt: "Aka rito leri fambelanaka na xitsundzuxo",
    idiomTitle: "Muhlamuseri wa Swivulavulelo", idiomPrompt: "Loko hi teka xivulavulelo lexi hi ku kongoma... xana xi vula yini hakunene?", lensTitle: "Lensi ya Nhlamuselo",
    lensPrompt: "Xana xivulwa xi tirhisa nhlamuselo yihi ya rito leri?", artistTitle: "Mutshila wa Masungulo", artistPrompt: "Xana i rito rihi ra manguva lawa leri kuleke eka rimitsu leri ra khale?",
    quizTitle: "Mavutiso ya Tinhlamuselo", fillblankTitle: "Tata Vuhlongo", memoryTitle: "Ku Tsundzuka",
    anagramTitle: "Hlela Maletere", speedTitle: "Rhavi ro Hatlisa", exit: "Pfala",
    quizPromptWord: "Xana rito leri ri vula yini?", quizPromptMeaning: "Xana i rito rihi leri fambelanaka na nhlamuselo leyi?", fillblankPrompt: "Hlawula rito leri pfumalekaka",
    anagramPrompt: "Hlela maletere", anagramHint: "Xitsundzuxo:", anagramSubmit: "Kambela",
    anagramReset: "Sungula nakambe", speedReady: "Tilunghiselele", speedGo: "Sungula!",
    speedSeconds: (n) => n === 1 ? "Rito rin'we!" : `Marito ya ${n}!`, memoryFlipPrompt: "Hlanganisa rito rin'wana na rin'wana na nhlamuselo ya rona, pfula makhadi ya 2 hi nkarhi", memoryMoves: (n) => n === 1 ? "Goza rin'we" : `Magoza ya ${n}`,
    resultGreat: "U tirhile kahle swinene!", resultGood: "Ntirho lowunene", resultKeepGoing: "Yana emahlweni u titoloveta",
    resultYouMissed: "Marito yo vuyelela", resultPlayAgain: "Tlanga nakambe", resultBackToGames: "Tlhelela eka mintlangu",
    resultFinalScore: (s) => `Tinhlayo ta ${s}`, playNext: "Leswi landzelaka", playFinish: "Heta",
  },
  ss: {
    menuTitle: "Imidlalo Yemagama", twinTitle: "Lugibe Lwemawele", twinPrompt: "Khetsa ligama lelilungile",
    timeTitle: "Umhambi Wesikhatsi", timePrompt: "Emakhulu eminyaka lendlulile, leligama belisho:", passportTitle: "Liphasiphoti Leligama",
    passportPrompt: "Leligama livela kuluphi lulwimi?", friendsTitle: "Bangani Bemanga", friendsPrompt: "Lamagama lamabili asho intfo yinye yini?",
    friendsTrue: "Liwele langempela", friendsFalse: "Lugibe", rootTitle: "Kugijimela Umsuka",
    rootPrompt: "Lomsuka ukhule waba ngemagama lamatsatfu anyalo. Watfole.", rootProgress: (n) => n === 0 ? "Tfola emagama la-3" : n === 3 ? "Onkhe lamatsatfu atfolakele!" : `${n}/3 atfolakele`, shadeTitle: "Lizinga Lemandla",
    shadePrompt: "Cindzetela emakhadi ngekulandzelana, lelincane kucala.", shadeMild: "Lokuncane", shadeStrong: "Lokunemandla",
    shadeReveal: "Kulandzelana lokulungile", buildTitle: "Yakha Ligama", buildPrompt: "Yakha ligama lelihambisana nesikhombiso",
    idiomTitle: "Kucacisa Tisho", idiomPrompt: "Uma singatsatsa lesisho njengobe sinjalo... sisho kutsini ngempela?", lensTitle: "Libhonsela Lenchazelo",
    lensPrompt: "Umusho usebentisa yiphi inchazelo yaleligama?", artistTitle: "Umdvwebi Wemvelaphi", artistPrompt: "Nguliphi ligama lanyalo lelakhula kulomsuka wakadzeni?",
    quizTitle: "Imibuto Yetinchazelo", fillblankTitle: "Gcwalisa Sikhala", memoryTitle: "Kufanisa Ngenkhumbulo",
    anagramTitle: "Hlela Tinhlamvu", speedTitle: "Umjikeleto Wesivinini", exit: "Vala",
    quizPromptWord: "Leligama lisho kutsini?", quizPromptMeaning: "Nguliphi ligama lelifanele lenchazelo?", fillblankPrompt: "Khetsa ligama lelingekho",
    anagramPrompt: "Hlela kabusha tinhlamvu", anagramHint: "Sikhombiso:", anagramSubmit: "Hlola",
    anagramReset: "Cala kabusha", speedReady: "Tilungiselele", speedGo: "Hamba!",
    speedSeconds: (n) => n === 1 ? "Ligama linye!" : `Emagama langu-${n}!`, memoryFlipPrompt: "Fanisa ligama ngalinye nenchazelo yalo, phendvula emakhadi la-2 ngesikhatsi", memoryMoves: (n) => n === 1 ? "Sinyatselo sinye" : `Tinyatselo letingu-${n}`,
    resultGreat: "Wente kahle kakhulu!", resultGood: "Umsebenti lomuhle", resultKeepGoing: "Chubeka uticecesha",
    resultYouMissed: "Emagama lokufanele uwabuyeketa", resultPlayAgain: "Dlala futsi", resultBackToGames: "Buyela emidlalweni",
    resultFinalScore: (s) => `Emaphuzu langu-${s}`, playNext: "Lokulandzelako", playFinish: "Qedza",
  },
  ve: {
    menuTitle: "Mitambo ya maipfi", twinTitle: "Maipfi a Fanaho", twinPrompt: "Khethani ipfi ḽo teaho",
    timeTitle: "Mutshimbili wa Tshifhinga", timePrompt: "Ḓana dza miṅwaha yo fhiraho, ipfi iḽi ḽo vha ḽi tshi amba:", passportTitle: "Phasipoto ya Ipfi",
    passportPrompt: "Ipfi iḽi ḽo bva kha luambo lufhio?", friendsTitle: "Khonani dza Mazwifhi", friendsPrompt: "Naa maipfi aya mavhili a amba tshithu tshithihi?",
    friendsTrue: "Mapfundu a vhukuma", friendsFalse: "Tshiswi", rootTitle: "Mutambo wa Midzi",
    rootPrompt: "Mudzi uyu wo aluwa wa vha maipfi mararu a ṋamusi. A waneni.", rootProgress: (n) => n === 0 ? "Wanani maipfi mararu" : n === 3 ? "Oṱhe mararu o wanala!" : `${n}/3 o wanala`, shadeTitle: "Mutevhe wa Maanḓa",
    shadePrompt: "Kwamani garaṱa nga u tevhekana, ḽi re fhasi u thoma.", shadeMild: "Fhasi", shadeStrong: "Maanḓa",
    shadeReveal: "Nzudzanyo yo teaho", buildTitle: "Fhaṱani Ipfi", buildPrompt: "Fhaṱani ipfi ḽine ḽa tshimbilelana na tsumbo",
    idiomTitle: "Ṱalutshedzani Murero", idiomPrompt: "Arali ra dzhia murero uyu nga maipfi awo... u amba mini vhukuma?", lensTitle: "Ṱhoḓisiso ya Ndeme",
    lensPrompt: "Mutaladzi u shumisa ndeme ifhio ya ipfi iḽi?", artistTitle: "Mutali wa Vhubvo", artistPrompt: "Ndi ipfi ḽifhio ḽa ṋamusi ḽe ḽa aluwa u bva kha mudzi uyu wa kale?",
    quizTitle: "Mbudziso dza ṱhalutshedzo", fillblankTitle: "Ḓadzani tshikhala", memoryTitle: "Mutambo wa u humbula",
    anagramTitle: "Ḽeḓere dzo ṱanganyiswaho", speedTitle: "Mutambo wa u ṱavhanya", exit: "Valani",
    quizPromptWord: "Ipfi iḽi ḽi amba mini?", quizPromptMeaning: "Ndi ipfi ḽifhio ḽine ḽa tshimbilelana na ndeme iyi?", fillblankPrompt: "Khethani ipfi ḽi si ho",
    anagramPrompt: "Dzudzanyani ḽeḓere", anagramHint: "Tsumbo:", anagramSubmit: "Ṱolani",
    anagramReset: "Thomani hafhu", speedReady: "Ḓilugiseleni", speedGo: "Thomani!",
    speedSeconds: (n) => n === 1 ? "Ipfi ḽithihi!" : `Maipfi a ${n}!`, memoryFlipPrompt: "Ṱanganyisani ipfi ḽiṅwe na ḽiṅwe na ndeme yaḽo, ni pfulutshele garaṱa mbili nga tshifhinga", memoryMoves: (n) => n === 1 ? "U tshimbila luthihi" : `U tshimbila lwa ${n}`,
    resultGreat: "No shuma zwavhuḓi vhukuma!", resultGood: "Mushumo wavhuḓi", resultKeepGoing: "Bvelani phanḓa ni tshi ḓowela",
    resultYouMissed: "Maipfi a u sedza hafhu", resultPlayAgain: "Tambani hafhu", resultBackToGames: "Humelani kha mitambo",
    resultFinalScore: (s) => `Maraga a ${s}`, playNext: "Tevhelaho", playFinish: "Fhedzani",
  },
  nr: {
    menuTitle: "Imidlalo Yamezwi", twinTitle: "Isiphiyo Samawele", twinPrompt: "Khetha ilizwi elilungileko",
    timeTitle: "Umkhambi Wesikhathi", timePrompt: "Emakhulwini weminyaka adlulileko, ilizwi leli belitjho:", passportTitle: "Iphasporto Lelizwi",
    passportPrompt: "Ilizwi leli livela kiliphi ilimi?", friendsTitle: "Abangani Bamanga", friendsPrompt: "Amezwi la amabili atjho into efanako?",
    friendsTrue: "Amawele wamambala", friendsFalse: "Isiphiyo", rootTitle: "Ukugijima Kwempande",
    rootPrompt: "Impande le ikhule yaba mezwi amathathu wanje. Wathole.", rootProgress: (n) => n === 0 ? "Thola amezwi ama-3" : n === 3 ? "Woke amathathu atholakele!" : `${n}/3 atholakele`, shadeTitle: "Isilinganisi Samandla",
    shadePrompt: "Thinta amakarada ngokulandelana, obuthakathaka kuqala.", shadeMild: "Kuthakathaka", shadeStrong: "Kunamandla",
    shadeReveal: "Ukulandelana okulungileko", buildTitle: "Yakha Ilizwi", buildPrompt: "Yakha ilizwi elifanelana nesikhombisi",
    idiomTitle: "Isihlathululi Sezaga", idiomPrompt: "Nange besingathatha isaga lesi ngokwamezwi aso... kanti sitjho ini ngamambala?", lensTitle: "Ilensi Yehlathululo",
    lensPrompt: "Umutjho lo usebenzisa yiphi ihlathululo yelizwi leli?", artistTitle: "Umdwebi Womsuka", artistPrompt: "Ngiliphi ilizwi lanje elikhule empandeni le yakade?",
    quizTitle: "Ikhwizi Yeenhlathululo", fillblankTitle: "Gcwalisa Isikhala", memoryTitle: "Ukufanisa Ngokukhumbula",
    anagramTitle: "Hlela Amalembu", speedTitle: "Umjikelezo Osheshako", exit: "Vala",
    quizPromptWord: "Ilizwi leli litjho ini?", quizPromptMeaning: "Ngiliphi ilizwi elifanelana nehlathululo le?", fillblankPrompt: "Khetha ilizwi elingekho",
    anagramPrompt: "Hlela amalembu", anagramHint: "Isikhombisi:", anagramSubmit: "Hlola",
    anagramReset: "Thoma butjha", speedReady: "Lungela", speedGo: "Thoma!",
    speedSeconds: (n) => n === 1 ? "Ilizwi elilodwa!" : `Amezwi ali-${n}!`, memoryFlipPrompt: "Fanisa ilizwi ngalinye nehlathululo yalo, phenya amakarada ama-2 ngesikhathi", memoryMoves: (n) => n === 1 ? "Ukudlala okukodwa" : `Ukudlala oku-${n}`,
    resultGreat: "Umsebenzi omuhle khulu!", resultGood: "Wenze kuhle", resultKeepGoing: "Ragela phambili uzilolonga",
    resultYouMissed: "Amezwi okufuze uwabuyekeze", resultPlayAgain: "Dlala godu", resultBackToGames: "Buyela emidlalweni",
    resultFinalScore: (s) => `Amaphuzu ali-${s}`, playNext: "Okulandelako", playFinish: "Qeda",
  },
  vi: {
    menuTitle: "Trò chơi từ vựng", twinTitle: "Bẫy song sinh", twinPrompt: "Chọn từ đúng",
    timeTitle: "Du hành thời gian", timePrompt: "Nhiều thế kỷ trước, từ này có nghĩa là:", passportTitle: "Hộ chiếu của từ",
    passportPrompt: "Từ này đến từ ngôn ngữ nào?", friendsTitle: "Bạn giả", friendsPrompt: "Hai từ này có cùng nghĩa không?",
    friendsTrue: "Song sinh thật", friendsFalse: "Bẫy", rootTitle: "Săn gốc từ",
    rootPrompt: "Gốc từ này đã sinh ra ba từ hiện đại. Tìm chúng nhé.", rootProgress: (n) => n === 0 ? "Tìm 3 từ" : n === 3 ? "Tìm đủ cả ba!" : `Đã tìm ${n}/3`, shadeTitle: "Thang mức độ",
    shadePrompt: "Chạm vào các thẻ theo thứ tự, nhẹ nhất trước.", shadeMild: "Nhẹ", shadeStrong: "Mạnh",
    shadeReveal: "Thứ tự đúng", buildTitle: "Ghép thành từ", buildPrompt: "Ghép từ khớp với gợi ý",
    idiomTitle: "Giải mã thành ngữ", idiomPrompt: "Nếu hiểu thành ngữ này theo nghĩa đen... thật ra nó có nghĩa là gì?", lensTitle: "Kính lúp nghĩa",
    lensPrompt: "Câu này dùng từ theo nghĩa nào?", artistTitle: "Họa sĩ nguồn gốc từ", artistPrompt: "Từ hiện đại nào sinh ra từ gốc cổ này?",
    quizTitle: "Đố nghĩa của từ", fillblankTitle: "Điền vào chỗ trống", memoryTitle: "Lật thẻ ghi nhớ",
    anagramTitle: "Xáo trộn chữ cái", speedTitle: "Vòng tốc độ", exit: "Đóng",
    quizPromptWord: "Từ này có nghĩa là gì?", quizPromptMeaning: "Từ nào hợp với nghĩa này?", fillblankPrompt: "Chọn từ còn thiếu",
    anagramPrompt: "Sắp xếp lại chữ cái", anagramHint: "Gợi ý:", anagramSubmit: "Kiểm tra",
    anagramReset: "Làm lại", speedReady: "Sẵn sàng", speedGo: "Bắt đầu!",
    speedSeconds: (n) => `${n} từ!`, memoryFlipPrompt: "Ghép mỗi từ với nghĩa của nó, lật 2 thẻ mỗi lần", memoryMoves: (n) => `${n} lượt`,
    resultGreat: "Tuyệt vời!", resultGood: "Làm tốt lắm", resultKeepGoing: "Tiếp tục luyện tập nhé",
    resultYouMissed: "Từ cần ôn lại", resultPlayAgain: "Chơi lại", resultBackToGames: "Về trò chơi",
    resultFinalScore: (s) => `${s} điểm`, playNext: "Tiếp", playFinish: "Xong",
  },
  fil: {
    menuTitle: "Mga Laro ng Salita", twinTitle: "Bitag ng Kambal", twinPrompt: "Piliin ang tamang salita",
    timeTitle: "Manlalakbay sa Panahon", timePrompt: "Ilang siglo na ang nakaraan, ang ibig sabihin ng salitang ito ay:", passportTitle: "Pasaporte ng Salita",
    passportPrompt: "Saang wika nagmula ang salitang ito?", friendsTitle: "Pekeng Kaibigan", friendsPrompt: "Pareho ba ang ibig sabihin ng dalawang salitang ito?",
    friendsTrue: "Tunay na kambal", friendsFalse: "Bitag", rootTitle: "Hanap-Ugat",
    rootPrompt: "Tatlong makabagong salita ang tumubo mula sa ugat na ito. Hanapin sila.", rootProgress: (n) => n === 0 ? "Maghanap ng 3 salita" : n === 3 ? "Nahanap lahat ng tatlo!" : `${n}/3 nahanap`, shadeTitle: "Hagdan ng Tindi",
    shadePrompt: "I-tap ang mga card nang sunud-sunod, unahin ang pinakamahina.", shadeMild: "Mahina", shadeStrong: "Matindi",
    shadeReveal: "Tamang pagkakasunod", buildTitle: "Buuin ang Salita", buildPrompt: "Buuin ang salitang tugma sa clue",
    idiomTitle: "Tagasalin ng Idyoma", idiomPrompt: "Kung literal nating uunawain ang idyomang ito... ano talaga ang ibig sabihin nito?", lensTitle: "Lente ng Kahulugan",
    lensPrompt: "Aling kahulugan ng salita ang gamit sa pangungusap?", artistTitle: "Artista ng Pinagmulan", artistPrompt: "Anong makabagong salita ang tumubo mula sa sinaunang ugat na ito?",
    quizTitle: "Quiz ng Kahulugan", fillblankTitle: "Punan ang Patlang", memoryTitle: "Memory Match",
    anagramTitle: "Gulong Letra", speedTitle: "Mabilis na Round", exit: "Isara",
    quizPromptWord: "Ano ang ibig sabihin ng salitang ito?", quizPromptMeaning: "Aling salita ang bagay sa kahulugang ito?", fillblankPrompt: "Piliin ang nawawalang salita",
    anagramPrompt: "Ayusin ang mga letra", anagramHint: "Clue:", anagramSubmit: "Suriin",
    anagramReset: "Ulitin", speedReady: "Humanda", speedGo: "Go!",
    speedSeconds: (n) => n === 1 ? "1 salita!" : `${n} salita!`, memoryFlipPrompt: "Itugma ang bawat salita sa kahulugan nito, magbaliktad ng 2 card bawat beses", memoryMoves: (n) => n === 1 ? "1 galaw" : `${n} galaw`,
    resultGreat: "Ang galing!", resultGood: "Magaling", resultKeepGoing: "Tuloy lang sa pagsasanay",
    resultYouMissed: "Mga salitang babalikan", resultPlayAgain: "Maglaro ulit", resultBackToGames: "Bumalik sa mga laro",
    resultFinalScore: (s) => `${s} puntos`, playNext: "Susunod", playFinish: "Tapusin",
  },
  af: {
    menuTitle: "Woordspeletjies", twinTitle: "Tweelingstrik", twinPrompt: "Kies die regte woord",
    timeTitle: "Tydreisiger", timePrompt: "Eeue gelede het hierdie woord beteken:", passportTitle: "Woordpaspoort",
    passportPrompt: "Uit watter taal kom hierdie woord?", friendsTitle: "Vals Vriende", friendsPrompt: "Beteken hierdie twee woorde dieselfde ding?",
    friendsTrue: "Egte tweeling", friendsFalse: "Strik", rootTitle: "Worteljag",
    rootPrompt: "Uit hierdie wortel het drie moderne woorde gegroei. Vind hulle.", rootProgress: (n) => n === 0 ? "Vind 3 woorde" : n === 3 ? "Al drie gevind!" : `${n}/3 gevind`, shadeTitle: "Kragskaal",
    shadePrompt: "Tik die kaarte in volgorde, die sagste eerste.", shadeMild: "Sag", shadeStrong: "Sterk",
    shadeReveal: "Regte volgorde", buildTitle: "Bou 'n Woord", buildPrompt: "Bou die woord wat by die leidraad pas",
    idiomTitle: "Idioomkraker", idiomPrompt: "As ons hierdie idioom letterlik opneem... wat beteken dit eintlik?", lensTitle: "Betekenislens",
    lensPrompt: "In watter betekenis gebruik die sin hierdie woord?", artistTitle: "Woordoorsprong-kunstenaar", artistPrompt: "Watter moderne woord het uit hierdie ou wortel gegroei?",
    quizTitle: "Betekenisvasvra", fillblankTitle: "Vul die Gaping", memoryTitle: "Geheuespel",
    anagramTitle: "Letterdeurmekaar", speedTitle: "Spoedrondte", exit: "Maak toe",
    quizPromptWord: "Wat beteken hierdie woord?", quizPromptMeaning: "Watter woord pas by hierdie betekenis?", fillblankPrompt: "Kies die woord wat ontbreek",
    anagramPrompt: "Sit die letters reg", anagramHint: "Wenk:", anagramSubmit: "Kontroleer",
    anagramReset: "Begin oor", speedReady: "Maak gereed", speedGo: "Gaan!",
    speedSeconds: (n) => n === 1 ? "1 woord!" : `${n} woorde!`, memoryFlipPrompt: "Pas elke woord by sy betekenis, draai 2 kaarte op 'n slag om", memoryMoves: (n) => n === 1 ? "1 skuif" : `${n} skuiwe`,
    resultGreat: "Uitstekend!", resultGood: "Mooi so", resultKeepGoing: "Hou aan oefen",
    resultYouMissed: "Woorde om te hersien", resultPlayAgain: "Speel weer", resultBackToGames: "Terug na speletjies",
    resultFinalScore: (s) => `${s} punte`, playNext: "Volgende", playFinish: "Klaar",
  },
  sw: {
    menuTitle: "Michezo ya Maneno", twinTitle: "Mtego wa Mapacha", twinPrompt: "Chagua neno sahihi",
    timeTitle: "Msafiri wa Wakati", timePrompt: "Karne nyingi zilizopita, neno hili lilimaanisha:", passportTitle: "Pasipoti ya Neno",
    passportPrompt: "Neno hili limetoka lugha gani?", friendsTitle: "Marafiki Bandia", friendsPrompt: "Je, maneno haya mawili yana maana moja?",
    friendsTrue: "Mapacha halisi", friendsFalse: "Mtego", rootTitle: "Uwindaji wa Mizizi",
    rootPrompt: "Mzizi huu ulizaa maneno matatu ya kisasa. Yatafute.", rootProgress: (n) => n === 0 ? "Tafuta maneno 3" : n === 3 ? "Yote matatu yamepatikana!" : `${n}/3 yamepatikana`, shadeTitle: "Ngazi ya Nguvu",
    shadePrompt: "Gusa kadi kwa mpangilio, laini zaidi kwanza.", shadeMild: "Laini", shadeStrong: "Kali",
    shadeReveal: "Mpangilio sahihi", buildTitle: "Unda Neno", buildPrompt: "Unda neno linalolingana na kidokezo",
    idiomTitle: "Mfumbuzi wa Nahau", idiomPrompt: "Tukichukua nahau hii neno kwa neno... kwa kweli inamaanisha nini?", lensTitle: "Lenzi ya Maana",
    lensPrompt: "Sentensi inatumia neno hili kwa maana gani?", artistTitle: "Msanii wa Asili ya Maneno", artistPrompt: "Ni neno gani la kisasa lililotokana na mzizi huu wa kale?",
    quizTitle: "Chemsha Bongo ya Maana", fillblankTitle: "Jaza Pengo", memoryTitle: "Mchezo wa Kumbukumbu",
    anagramTitle: "Herufi Zilizochanganyika", speedTitle: "Raundi ya Kasi", exit: "Funga",
    quizPromptWord: "Neno hili linamaanisha nini?", quizPromptMeaning: "Ni neno gani linalofaa maana hii?", fillblankPrompt: "Chagua neno linalokosekana",
    anagramPrompt: "Panga upya herufi", anagramHint: "Kidokezo:", anagramSubmit: "Kagua",
    anagramReset: "Anza upya", speedReady: "Jiandae", speedGo: "Anza!",
    speedSeconds: (n) => n === 1 ? "Neno 1!" : `Maneno ${n}!`, memoryFlipPrompt: "Oanisha kila neno na maana yake, geuza kadi 2 kwa wakati mmoja", memoryMoves: (n) => `Hatua ${n}`,
    resultGreat: "Hongera sana!", resultGood: "Kazi nzuri", resultKeepGoing: "Endelea kufanya mazoezi",
    resultYouMissed: "Maneno ya kurudia", resultPlayAgain: "Cheza tena", resultBackToGames: "Rudi kwenye michezo",
    resultFinalScore: (s) => `Pointi ${s}`, playNext: "Inayofuata", playFinish: "Maliza",
  },
  "zh-CN": {
    menuTitle: "单词游戏", twinTitle: "双胞胎陷阱", twinPrompt: "选出正确的单词",
    timeTitle: "时空旅行者", timePrompt: "几百年前，这个词的意思是：", passportTitle: "单词护照",
    passportPrompt: "这个词来自哪种语言？", friendsTitle: "假朋友", friendsPrompt: "这两个词的意思一样吗？",
    friendsTrue: "真双胞胎", friendsFalse: "陷阱", rootTitle: "词根大搜索",
    rootPrompt: "这个词根长出了三个现代单词。把它们找出来。", rootProgress: (n) => n === 0 ? "找出 3 个单词" : n === 3 ? "三个全找到了！" : `已找到 ${n}/3`, shadeTitle: "强度阶梯",
    shadePrompt: "按顺序点卡片，最弱的先点。", shadeMild: "弱", shadeStrong: "强",
    shadeReveal: "正确顺序", buildTitle: "拼个单词", buildPrompt: "拼出符合提示的单词",
    idiomTitle: "习语解码器", idiomPrompt: "如果按字面理解这个习语……它真正的意思是什么？", lensTitle: "词义放大镜",
    lensPrompt: "这句话用的是这个词的哪个意思？", artistTitle: "词源艺术家", artistPrompt: "哪个现代单词来自这个古老词根？",
    quizTitle: "词义问答", fillblankTitle: "填空", memoryTitle: "记忆配对",
    anagramTitle: "字母大乱斗", speedTitle: "极速挑战", exit: "关闭",
    quizPromptWord: "这个单词是什么意思？", quizPromptMeaning: "哪个单词符合这个意思？", fillblankPrompt: "选出缺少的单词",
    anagramPrompt: "把字母排好", anagramHint: "提示：", anagramSubmit: "检查",
    anagramReset: "重来", speedReady: "准备好", speedGo: "开始！",
    speedSeconds: (n) => `${n} 个单词！`, memoryFlipPrompt: "把每个单词和它的意思配对，每次翻 2 张卡", memoryMoves: (n) => `${n} 步`,
    resultGreat: "太棒了！", resultGood: "做得好", resultKeepGoing: "继续练习吧",
    resultYouMissed: "要复习的单词", resultPlayAgain: "再玩一次", resultBackToGames: "返回游戏",
    resultFinalScore: (s) => `${s} 分`, playNext: "下一个", playFinish: "完成",
  },
  "zh-TW": {
    menuTitle: "單字遊戲", twinTitle: "雙胞胎陷阱", twinPrompt: "選出正確的單字",
    timeTitle: "時空旅行者", timePrompt: "幾百年前，這個字的意思是：", passportTitle: "單字護照",
    passportPrompt: "這個字來自哪種語言？", friendsTitle: "假朋友", friendsPrompt: "這兩個字的意思一樣嗎？",
    friendsTrue: "真雙胞胎", friendsFalse: "陷阱", rootTitle: "字根大搜索",
    rootPrompt: "這個字根長出了三個現代單字。把它們找出來。", rootProgress: (n) => n === 0 ? "找出 3 個單字" : n === 3 ? "三個全找到了！" : `已找到 ${n}/3`, shadeTitle: "強度階梯",
    shadePrompt: "按順序點卡片，最弱的先點。", shadeMild: "弱", shadeStrong: "強",
    shadeReveal: "正確順序", buildTitle: "拼個單字", buildPrompt: "拼出符合提示的單字",
    idiomTitle: "慣用語解碼器", idiomPrompt: "如果照字面理解這個慣用語……它真正的意思是什麼？", lensTitle: "詞義放大鏡",
    lensPrompt: "這句話用的是這個字的哪個意思？", artistTitle: "字源藝術家", artistPrompt: "哪個現代單字來自這個古老字根？",
    quizTitle: "詞義問答", fillblankTitle: "填空", memoryTitle: "記憶配對",
    anagramTitle: "字母大亂鬥", speedTitle: "極速挑戰", exit: "關閉",
    quizPromptWord: "這個單字是什麼意思？", quizPromptMeaning: "哪個單字符合這個意思？", fillblankPrompt: "選出缺少的單字",
    anagramPrompt: "把字母排好", anagramHint: "提示：", anagramSubmit: "檢查",
    anagramReset: "重來", speedReady: "準備好", speedGo: "開始！",
    speedSeconds: (n) => `${n} 個單字！`, memoryFlipPrompt: "把每個單字和它的意思配對，每次翻 2 張卡", memoryMoves: (n) => `${n} 步`,
    resultGreat: "太棒了！", resultGood: "做得好", resultKeepGoing: "繼續練習吧",
    resultYouMissed: "要複習的單字", resultPlayAgain: "再玩一次", resultBackToGames: "返回遊戲",
    resultFinalScore: (s) => `${s} 分`, playNext: "下一個", playFinish: "完成",
  },
  ko: {
    menuTitle: "단어 게임", twinTitle: "쌍둥이 함정", twinPrompt: "맞는 단어를 골라요",
    timeTitle: "시간 여행자", timePrompt: "몇백 년 전, 이 단어의 뜻은:", passportTitle: "단어 여권",
    passportPrompt: "이 단어는 어느 언어에서 왔을까요?", friendsTitle: "가짜 친구", friendsPrompt: "이 두 단어는 같은 뜻일까요?",
    friendsTrue: "진짜 쌍둥이", friendsFalse: "함정", rootTitle: "어근 찾기",
    rootPrompt: "이 어근에서 현대 단어 세 개가 자라났어요. 찾아 봐요.", rootProgress: (n) => n === 0 ? "단어 3개 찾기" : n === 3 ? "세 개 모두 찾았어요!" : `${n}/3 찾음`, shadeTitle: "강도 사다리",
    shadePrompt: "가장 약한 것부터 차례대로 카드를 눌러요.", shadeMild: "약함", shadeStrong: "강함",
    shadeReveal: "정답 순서", buildTitle: "단어 만들기", buildPrompt: "힌트에 맞는 단어를 만들어요",
    idiomTitle: "관용구 해독기", idiomPrompt: "이 관용구를 글자 그대로 받아들이면... 실제로는 무슨 뜻일까요?", lensTitle: "뜻 돋보기",
    lensPrompt: "이 문장은 단어를 어떤 뜻으로 썼을까요?", artistTitle: "어원 아티스트", artistPrompt: "이 오래된 어근에서 자라난 현대 단어는 무엇일까요?",
    quizTitle: "뜻 맞히기 퀴즈", fillblankTitle: "빈칸 채우기", memoryTitle: "기억력 짝 맞추기",
    anagramTitle: "글자 뒤섞기", speedTitle: "스피드 라운드", exit: "닫기",
    quizPromptWord: "이 단어는 무슨 뜻일까요?", quizPromptMeaning: "이 뜻에 맞는 단어는 무엇일까요?", fillblankPrompt: "빠진 단어를 골라요",
    anagramPrompt: "글자를 바로 맞춰요", anagramHint: "힌트:", anagramSubmit: "확인",
    anagramReset: "다시 하기", speedReady: "준비", speedGo: "시작!",
    speedSeconds: (n) => `${n}개!`, memoryFlipPrompt: "단어와 뜻을 짝지어요. 카드는 한 번에 2장씩 뒤집어요", memoryMoves: (n) => `${n}번 이동`,
    resultGreat: "정말 잘했어요!", resultGood: "잘했어요", resultKeepGoing: "계속 연습해요",
    resultYouMissed: "복습할 단어", resultPlayAgain: "다시 하기", resultBackToGames: "게임으로 돌아가기",
    resultFinalScore: (s) => `${s}점`, playNext: "다음", playFinish: "끝내기",
  },
  th: {
    menuTitle: "เกมคำศัพท์", twinTitle: "กับดักคำแฝด", twinPrompt: "เลือกคำที่ถูกต้อง",
    timeTitle: "นักเดินทางข้ามเวลา", timePrompt: "เมื่อหลายร้อยปีก่อน คำนี้หมายถึง:", passportTitle: "พาสปอร์ตคำศัพท์",
    passportPrompt: "คำนี้มาจากภาษาอะไร?", friendsTitle: "เพื่อนปลอม", friendsPrompt: "สองคำนี้มีความหมายเหมือนกันไหม?",
    friendsTrue: "แฝดจริง", friendsFalse: "กับดัก", rootTitle: "ล่ารากศัพท์",
    rootPrompt: "รากศัพท์นี้งอกเป็นคำสมัยใหม่สามคำ หาให้เจอนะ", rootProgress: (n) => n === 0 ? "หา 3 คำ" : n === 3 ? "เจอครบทั้งสามคำ!" : `เจอแล้ว ${n}/3`, shadeTitle: "บันไดความแรง",
    shadePrompt: "แตะการ์ดตามลำดับ เริ่มจากเบาที่สุด", shadeMild: "เบา", shadeStrong: "แรง",
    shadeReveal: "ลำดับที่ถูกต้อง", buildTitle: "ประกอบคำ", buildPrompt: "ประกอบคำที่ตรงกับคำใบ้",
    idiomTitle: "ถอดรหัสสำนวน", idiomPrompt: "ถ้าแปลสำนวนนี้ตรงตัว... จริงๆ แล้วมันหมายความว่าอะไร?", lensTitle: "แว่นขยายความหมาย",
    lensPrompt: "ประโยคนี้ใช้คำนี้ในความหมายไหน?", artistTitle: "ศิลปินที่มาของคำ", artistPrompt: "คำสมัยใหม่คำไหนงอกมาจากรากศัพท์โบราณนี้?",
    quizTitle: "ทายความหมาย", fillblankTitle: "เติมคำในช่องว่าง", memoryTitle: "จับคู่ความจำ",
    anagramTitle: "สลับตัวอักษร", speedTitle: "รอบความเร็ว", exit: "ปิด",
    quizPromptWord: "คำนี้หมายความว่าอะไร?", quizPromptMeaning: "คำไหนตรงกับความหมายนี้?", fillblankPrompt: "เลือกคำที่หายไป",
    anagramPrompt: "เรียงตัวอักษรใหม่", anagramHint: "คำใบ้:", anagramSubmit: "ตรวจ",
    anagramReset: "เริ่มใหม่", speedReady: "เตรียมตัว", speedGo: "ไปเลย!",
    speedSeconds: (n) => `${n} คำ!`, memoryFlipPrompt: "จับคู่แต่ละคำกับความหมาย เปิดการ์ดครั้งละ 2 ใบ", memoryMoves: (n) => `${n} ครั้ง`,
    resultGreat: "เยี่ยมมาก!", resultGood: "ทำได้ดี", resultKeepGoing: "ฝึกต่อไปนะ",
    resultYouMissed: "คำที่ต้องทบทวน", resultPlayAgain: "เล่นอีกครั้ง", resultBackToGames: "กลับไปที่เกม",
    resultFinalScore: (s) => `${s} คะแนน`, playNext: "ถัดไป", playFinish: "จบ",
  },
  bn: {
    menuTitle: "শব্দের খেলা", twinTitle: "যমজের ফাঁদ", twinPrompt: "ঠিক শব্দটি বেছে নাও",
    timeTitle: "সময়ের যাত্রী", timePrompt: "কয়েকশো বছর আগে এই শব্দের মানে ছিল:", passportTitle: "শব্দের পাসপোর্ট",
    passportPrompt: "এই শব্দটি কোন ভাষা থেকে এসেছে?", friendsTitle: "নকল বন্ধু", friendsPrompt: "এই দুটি শব্দের মানে কি একই?",
    friendsTrue: "আসল যমজ", friendsFalse: "ফাঁদ", rootTitle: "মূল শব্দের খোঁজ",
    rootPrompt: "এই মূল থেকে তিনটি আধুনিক শব্দ জন্মেছে। খুঁজে বের করো।", rootProgress: (n) => n === 0 ? "৩টি শব্দ খোঁজো" : n === 3 ? "তিনটিই পাওয়া গেছে!" : `${n}/3 পাওয়া গেছে`, shadeTitle: "তীব্রতার সিঁড়ি",
    shadePrompt: "ক্রমানুসারে কার্ডে ট্যাপ করো, সবচেয়ে মৃদুটি আগে।", shadeMild: "মৃদু", shadeStrong: "তীব্র",
    shadeReveal: "সঠিক ক্রম", buildTitle: "শব্দ বানাও", buildPrompt: "সূত্রের সাথে মেলে এমন শব্দ বানাও",
    idiomTitle: "বাগধারা রহস্যভেদ", idiomPrompt: "এই বাগধারাটিকে যদি আক্ষরিক অর্থে ধরি... আসলে এর মানে কী?", lensTitle: "অর্থের লেন্স",
    lensPrompt: "বাক্যটি শব্দটিকে কোন অর্থে ব্যবহার করেছে?", artistTitle: "শব্দের উৎস শিল্পী", artistPrompt: "এই প্রাচীন মূল থেকে কোন আধুনিক শব্দ জন্মেছে?",
    quizTitle: "অর্থের কুইজ", fillblankTitle: "শূন্যস্থান পূরণ", memoryTitle: "স্মৃতির জোড়া",
    anagramTitle: "অক্ষরের গোলমাল", speedTitle: "দ্রুত রাউন্ড", exit: "বন্ধ করো",
    quizPromptWord: "এই শব্দের মানে কী?", quizPromptMeaning: "কোন শব্দটি এই অর্থের সাথে মেলে?", fillblankPrompt: "হারিয়ে যাওয়া শব্দটি বেছে নাও",
    anagramPrompt: "অক্ষরগুলো সাজাও", anagramHint: "সূত্র:", anagramSubmit: "যাচাই করো",
    anagramReset: "আবার শুরু", speedReady: "তৈরি হও", speedGo: "শুরু!",
    speedSeconds: (n) => `${n}টি শব্দ!`, memoryFlipPrompt: "প্রতিটি শব্দকে তার অর্থের সাথে মেলাও, একবারে ২টি কার্ড উল্টাও", memoryMoves: (n) => `${n}টি চাল`,
    resultGreat: "দারুণ!", resultGood: "ভালো হয়েছে", resultKeepGoing: "অনুশীলন চালিয়ে যাও",
    resultYouMissed: "আবার দেখার শব্দ", resultPlayAgain: "আবার খেলো", resultBackToGames: "খেলায় ফিরে যাও",
    resultFinalScore: (s) => `${s} পয়েন্ট`, playNext: "পরেরটি", playFinish: "শেষ",
  },
  da: {
    menuTitle: "Ordspil", twinTitle: "Tvillingefælden", twinPrompt: "Vælg det rigtige ord",
    timeTitle: "Tidsrejsende", timePrompt: "For flere hundrede år siden betød dette ord:", passportTitle: "Ordpas",
    passportPrompt: "Hvilket sprog kommer dette ord fra?", friendsTitle: "Falske Venner", friendsPrompt: "Betyder de to ord det samme?",
    friendsTrue: "Ægte tvilling", friendsFalse: "Fælde", rootTitle: "Rodjagt",
    rootPrompt: "Denne rod er vokset til tre moderne ord. Find dem.", rootProgress: (n) => n === 0 ? "Find 3 ord" : n === 3 ? "Alle tre fundet!" : `${n}/3 fundet`, shadeTitle: "Styrkeskala",
    shadePrompt: "Tryk på kortene i rækkefølge, det mildeste først.", shadeMild: "Mild", shadeStrong: "Stærk",
    shadeReveal: "Rigtig rækkefølge", buildTitle: "Byg et Ord", buildPrompt: "Byg det ord, der passer til ledetråden",
    idiomTitle: "Udtryksknækkeren", idiomPrompt: "Hvis vi tog dette udtryk helt bogstaveligt... hvad betyder det så egentlig?", lensTitle: "Betydningslinsen",
    lensPrompt: "Hvilken betydning af ordet bruger sætningen?", artistTitle: "Ordoprindelseskunstner", artistPrompt: "Hvilket moderne ord voksede ud af denne gamle rod?",
    quizTitle: "Betydningsquiz", fillblankTitle: "Udfyld Hullet", memoryTitle: "Vendespil",
    anagramTitle: "Bogstavrod", speedTitle: "Lynrunde", exit: "Luk",
    quizPromptWord: "Hvad betyder dette ord?", quizPromptMeaning: "Hvilket ord passer til denne betydning?", fillblankPrompt: "Vælg det manglende ord",
    anagramPrompt: "Sæt bogstaverne på plads", anagramHint: "Ledetråd:", anagramSubmit: "Tjek",
    anagramReset: "Nulstil", speedReady: "Gør dig klar", speedGo: "Start!",
    speedSeconds: (n) => `${n} ord!`, memoryFlipPrompt: "Match hvert ord med dets betydning, vend 2 kort ad gangen", memoryMoves: (n) => n === 1 ? "1 træk" : `${n} træk`,
    resultGreat: "Godt klaret!", resultGood: "Flot arbejde", resultKeepGoing: "Bliv ved med at øve",
    resultYouMissed: "Ord at øve igen", resultPlayAgain: "Spil igen", resultBackToGames: "Tilbage til spillene",
    resultFinalScore: (s) => `${s} point`, playNext: "Næste", playFinish: "Færdig",
  },
  hu: {
    menuTitle: "Szójátékok", twinTitle: "Ikercsapda", twinPrompt: "Válaszd ki a helyes szót",
    timeTitle: "Időutazó", timePrompt: "Évszázadokkal ezelőtt ez a szó ezt jelentette:", passportTitle: "Szóútlevél",
    passportPrompt: "Melyik nyelvből jött ez a szó?", friendsTitle: "Hamis barátok", friendsPrompt: "Ugyanazt jelenti ez a két szó?",
    friendsTrue: "Igazi iker", friendsFalse: "Csapda", rootTitle: "Gyökérvadászat",
    rootPrompt: "Ebből a gyökből három mai szó nőtt ki. Keresd meg őket.", rootProgress: (n) => n === 0 ? "Keress 3 szót" : n === 3 ? "Mind a hármat megtaláltad!" : `${n}/3 megvan`, shadeTitle: "Erősségi skála",
    shadePrompt: "Koppints a kártyákra sorban, a legenyhébbel kezdd.", shadeMild: "Enyhe", shadeStrong: "Erős",
    shadeReveal: "Helyes sorrend", buildTitle: "Szóépítő", buildPrompt: "Építsd meg a tippnek megfelelő szót",
    idiomTitle: "Szólásfejtő", idiomPrompt: "Ha ezt a szólást szó szerint vennénk... mit jelent valójában?", lensTitle: "Jelentésnagyító",
    lensPrompt: "Melyik jelentésében használja a mondat ezt a szót?", artistTitle: "Szóeredet-művész", artistPrompt: "Melyik mai szó nőtt ki ebből az ősi gyökből?",
    quizTitle: "Jelentéskvíz", fillblankTitle: "Töltsd ki a hiányt", memoryTitle: "Memóriajáték",
    anagramTitle: "Betűkavaró", speedTitle: "Villámkör", exit: "Bezárás",
    quizPromptWord: "Mit jelent ez a szó?", quizPromptMeaning: "Melyik szó illik ehhez a jelentéshez?", fillblankPrompt: "Válaszd ki a hiányzó szót",
    anagramPrompt: "Rakd sorba a betűket", anagramHint: "Tipp:", anagramSubmit: "Ellenőrzés",
    anagramReset: "Újra", speedReady: "Készülj", speedGo: "Rajt!",
    speedSeconds: (n) => `${n} szó!`, memoryFlipPrompt: "Párosíts minden szót a jelentésével, egyszerre 2 kártyát fordíts fel", memoryMoves: (n) => `${n} lépés`,
    resultGreat: "Szuper!", resultGood: "Szép munka", resultKeepGoing: "Gyakorolj tovább",
    resultYouMissed: "Ismétlendő szavak", resultPlayAgain: "Újra játszom", resultBackToGames: "Vissza a játékokhoz",
    resultFinalScore: (s) => `${s} pont`, playNext: "Tovább", playFinish: "Befejezés",
  },
};

const GAMES: Array<{
  id: GameId;
  titleHe: string;
  titleEn: string;
  desc: string;
  accent: string;
  icon: React.ReactNode;
}> = [
  { id: "twin", titleHe: "מלכודת תאומים", titleEn: "Twin Trap", desc: "", accent: "sky",
    icon: (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="12" r="4" /><circle cx="16" cy="12" r="4" /></svg>) },
  { id: "time", titleHe: "מסע בזמן", titleEn: "Time Traveler", desc: "", accent: "emerald",
    icon: (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>) },
  { id: "passport", titleHe: "דרכון מילים", titleEn: "Word Passport", desc: "", accent: "violet",
    icon: (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18" /></svg>) },
  { id: "friends", titleHe: "חברים מזויפים", titleEn: "False Friends", desc: "", accent: "coral",
    icon: (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9 12c2.2 0 4-2 4-4.5S11.2 3 9 3 5 5 5 7.5 6.8 12 9 12Z" /><path d="M15 21c2.2 0 4-2 4-4.5S17.2 12 15 12s-4 2-4 4.5S12.8 21 15 21Z" /></svg>) },
  { id: "root", titleHe: "ציד שורשים", titleEn: "Root Rush", desc: "", accent: "lime",
    icon: (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v18" /><path d="M12 13c-3-2-6-2-9 0" /><path d="M12 13c3-2 6-2 9 0" /></svg>) },
  { id: "shade", titleHe: "סולם עוצמה", titleEn: "Shade Slider", desc: "", accent: "amber",
    icon: (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 18h18" /><path d="M5 14l3-4 4 6 4-9 3 7" /></svg>) },
  { id: "build", titleHe: "בנה מילה", titleEn: "Build-a-Word", desc: "", accent: "indigo",
    icon: (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="9" width="5" height="6" rx="1.5" /><rect x="9.5" y="9" width="5" height="6" rx="1.5" /><rect x="16" y="9" width="5" height="6" rx="1.5" /></svg>) },
  { id: "idiom", titleHe: "מפענח ניבים", titleEn: "Idiom Decoder", desc: "", accent: "fuchsia",
    icon: (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /></svg>) },
  { id: "lens", titleHe: "עדשת ההגדרות", titleEn: "Definition Lens", desc: "", accent: "cyan",
    icon: (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>) },
  { id: "artist", titleHe: "אמן אטימולוגיה", titleEn: "Etymology Artist", desc: "", accent: "pink",
    icon: (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v6m0 0 3-3m-3 3-3-3" /><path d="M5 14a7 7 0 0 0 14 0" /><path d="M12 21v-7" /></svg>) },
];

export function ClassroomGamesClient({ code }: { code: string }) {
  const { lang, dir } = useLang();
  const href = useHref();
  const c = COPY[lang] ?? COPY.en;
  const [active, setActive] = useState<GameId | null>(null);
  const t = classroomPlayT(lang);
  const [skin, setSkin] = useState<string | null>(null);
  useEffect(() => { setSkin(readStashedSkin(code)); }, [code]);
  const skinVars = skinStyleVars(skin);
  // The 37 languages beyond he/en/ar/ru keep their rounds in files; a game
  // starts only after they load, or a class in Greek played English rounds
  // (2026-12-24).
  const [contentReady, setContentReady] = useState(["en", "he", "ar", "ru"].includes(lang));
  useEffect(() => {
    let alive = true;
    void ensurePlayContent(lang).then(() => { if (alive) setContentReady(true); });
    return () => { alive = false; };
  }, [lang]);

  // When the player exits a game, return to the games hub. Same UX as
  // /play but without the streak update side-effect.
  const exit = () => setActive(null);
  const props = { onExit: exit, lang, t };

  // Active game stage — renders the same game components as /play.
  if (active) {
    return (
      <div className="wordbook wb-play-page" dir={dir} style={skinVars}>
        {active === "twin"     && <GameTwinTrap {...props} />}
        {active === "time"     && <GameTimeTraveler {...props} />}
        {active === "passport" && <GameWordPassport {...props} />}
        {active === "friends"  && <GameFalseFriends {...props} />}
        {active === "root"     && <GameRootRush {...props} />}
        {active === "shade"    && <GameShadeSlider {...props} />}
        {active === "build"    && <GameBuildAWord {...props} />}
        {active === "idiom"    && <GameIdiomDecoder {...props} />}
        {active === "lens"     && <GameMeaningLens {...props} />}
        {active === "artist"   && <GameEtymologyArtist {...props} />}
      </div>
    );
  }

  // Hub
  return (
    <div className="wordbook wb-school-page" dir={dir} style={skinVars}>
      <header className="wb-classroom-topbar">
        <Link href={href("/")} aria-label="Gadit" dir="ltr" className="wb-classroom-wordmark">
          Gad<span className="wb-classroom-wordmark-it">it</span>
        </Link>
        <nav className="wb-classroom-nav">
          <BackLink href={href(`/c/${code}`)} className="wb-classroom-nav-link">
            {c.backToClassroom}
          </BackLink>
        </nav>
      </header>

      <main className="wb-school-main" style={{ paddingTop: 32, paddingBottom: 80 }}>
        <h1 style={{
          fontFamily: "var(--wb-serif)",
          fontSize: "clamp(28px, 5vw, 40px)",
          fontWeight: 700,
          color: "var(--ink)",
          margin: "0 0 8px",
          textAlign: "center",
        }}>
          {c.hubTitle}
        </h1>
        <p style={{
          fontFamily: "var(--wb-sans)",
          fontSize: 15,
          color: "var(--ink-soft)",
          margin: "0 0 28px",
          textAlign: "center",
        }}>
          {c.hubLede}
        </p>

        <ul className="wb-classroom-games-grid">
          {GAMES.map((g) => (
            <li key={g.id}>
              <button
                type="button"
                onClick={() => setActive(g.id)}
                disabled={!contentReady}
                aria-busy={!contentReady}
                className={`wb-play-card wb-play-card-${g.accent}`}
              >
                <span className="wb-play-card-icon">{g.icon}</span>
                <span className="wb-play-card-text">
                  <span className="wb-play-card-title">
                    {lang === "he" ? g.titleHe : lang === "en" ? g.titleEn : t[`${g.id}Title`]}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
