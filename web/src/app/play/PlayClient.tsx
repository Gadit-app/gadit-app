"use client";

/**
 * /play — Word Games hub.
 *
 * Page states:
 *   1. "loading"   — fetching notebook + hydrating cache
 *   2. "menu"      — 5 game tiles; insufficient-words games are disabled
 *   3. "playing"   — one of the five game components owns the screen
 *
 * Game finish is handled by each game component itself (renders
 * GameResult, which calls back to onExit → returns here to "menu").
 */

import { WaitDots } from "@/components/WaitText";
import { GaditIcon } from "@/components/design/GaditIcon";
import { ml } from "@/lib/my-lists-i18n";
import { ToolKidsToggle } from "@/components/design/ToolKidsToggle";
import { planCopy } from "@/lib/plan-copy";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { BANDS, bandCopy, isBand, shelfOf, type Band } from "@/lib/grade-bands";
import { TOPICS, allTopicsLabel, topicCopy, topicOf } from "@/lib/play-topics";
import { ALL_GOAL_ICON, GOALS, goalCopy, goalsOnFor } from "@/lib/play-goals";
import { subjectsLangFor } from "@/lib/subjects-langs";
import { DICTATION_SETS, getCatTitle, getSet } from "@/lib/dictation-sets";
import { LANGUAGES, langNameIn as uiLangName } from "@/lib/i18n";
import { toggleLangGroup } from "@/lib/lang-groups";
import { LangSearchList } from "@/components/LangSearch";
import Link from "next/link";
import { TokushohoLink } from "@/components/legal/TokushohoLink";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useLang } from "@/lib/lang-context";
import { v2 } from "@/lib/i18n-v2";
import { useHref } from "@/lib/href";
import { ShareButton, APP_SHARE_COPY } from "@/components/ShareButton";
import { LangSwitchMobile } from "@/components/LangSwitchMobile";
import { KidSkinsCard } from "@/components/design/KidsGameHeader";
import { WbShellNav, WbShellBurger } from "@/components/design/WbShellChrome";
import { WbUserMenu } from "@/components/design/WbUserMenu";
import { useKidsMode } from "@/lib/use-kids-mode";
import { AppearancePicker } from "@/components/AppearancePicker";
import { getCuratedPlayPool } from "@/lib/play-content/curated-play-words";
import {
  loadPlayWords,
  hydrateExamples,
  usableFillBlankExamples,
  MIN_WORDS_FOR_GAME,
  SESSION_SIZE,
  wordLangOf,
  type GameId,
  type PlayWord,
} from "@/lib/play-engine";
import { notifyActivity } from "@/lib/notify-activity-client";
import { getStreak, syncFromServer } from "@/lib/play-streak";
import { GameQuiz, type PlayT } from "@/components/play/GameQuiz";
import { GameFillBlank } from "@/components/play/GameFillBlank";
import { WorldStage } from "@/components/play/WorldStage";
import { GameContextDetective } from "@/components/play/GameContextDetective";
import { ctxCopy } from "@/components/play/context-detective-i18n";
import { NiqqudProvider } from "@/lib/niqqud-display";
import { GameMemory } from "@/components/play/GameMemory";
import { GameFlashcards, flashCopy } from "@/components/play/GameFlashcards";
import { GameTrueFalse, tfCopy } from "@/components/play/GameTrueFalse";
import { GameAnagram } from "@/components/play/GameAnagram";
import { GameSpeed } from "@/components/play/GameSpeed";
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
import { DuelHub } from "@/components/play/duel/DuelHub";
import { GameJump, jumpCopy, jumpLettersCopy } from "@/components/play/GameJump";
import { GamePuzzle, puzzleCopy } from "@/components/play/GamePuzzle";
import { GameSyllables, hasSyllables, syllablesCopy } from "@/components/play/GameSyllables";
import { GameScramble, GameHearBuild, HEARBUILD_DESC, HEARBUILD_TITLE, hearSentences, scrambleSentences } from "@/components/play/GameScramble";
import { GameConnectives, connectivesCopy } from "@/components/play/GameConnectives";
import { GameRelations, relationsCopy } from "@/components/play/GameRelations";
import { GameForms, formsCopy } from "@/components/play/GameForms";
import { GameRiddles, riddlesCopy, riddleWordCount } from "@/components/play/GameRiddles";
import { PREVIEW_LOCAL, WAVE1_OPEN, WAVE2_OPEN, WAVE3_OPEN, WAVE4_OPEN, WAVE5_OPEN, WAVE6_OPEN, WAVE7_OPEN, RELATIONS_SPLIT_OPEN, JUMP_OPEN, JUMP_LETTERS_OPEN, PUZZLE_OPEN } from "@/lib/preview-games";
import { NEWS_OPEN, isNewGame } from "@/lib/whats-new";
import { GameSounds, soundsCopy } from "@/components/play/GameSounds";
import { GameAbc, abcCopy, abcOpen } from "@/components/play/GameAbc";
import { GameGuideWords, guideCopy } from "@/components/play/GameGuideWords";
import { GameDagesh, dageshCopy } from "@/components/play/GameDagesh";
import { GameEcho, echoCopy, echoOpen } from "@/components/play/GameEcho";
import { GameNumSpan, numSpanCopy } from "@/components/play/GameNumSpan";
import { GameNonsense, nonsenseCopy } from "@/components/play/GameNonsense";
import { GameSnatch, snatchCopy } from "@/components/play/GameSnatch";
import { GameFullSpell, fullSpellCopy } from "@/components/play/GameFullSpell";
import { GameStoryOrder, storyOrderCopy } from "@/components/play/GameStoryOrder";
import { GameGroups, groupsCopy } from "@/components/play/GameGroups";
import { GameChain, chainCopy, chainOpen } from "@/components/play/GameChain";
import { GameOddOne, oddOneCopy } from "@/components/play/GameOddOne";
import { GameLadder, ladderCopy } from "@/components/play/GameLadder";
import { ladderStages } from "@/lib/play-content/ladder";
import { GameMySentence, mySentenceCopy, mySentenceWordCount } from "@/components/play/GameMySentence";
import { nextHoliday } from "@/lib/holidays";
import { lessonCopy } from "@/components/play/learn/lesson-i18n";
import { GameLetterWheel, letterWheelCopy } from "@/components/play/GameLetterWheel";
import { GameVowelSteps, vowelStepsCopy } from "@/components/play/GameVowelSteps";
import { GameLetterSounds, letterSoundsCopy } from "@/components/play/GameLetterSounds";
import { GameLetterPairs, letterPairsCopy } from "@/components/play/GameLetterPairs";
import { GameIdea } from "@/components/play/GameIdea";
import { inventedBy, inventorName } from "@/lib/game-inventors";
import { GameWordSearch, transSearchCopy, transSearchOpen, wordSearchCopy } from "@/components/play/GameWordSearch";
import { GameCrossword, crosswordCopy } from "@/components/play/GameCrossword";
import { GameArrowword, arrowwordCopy } from "@/components/play/GameArrowword";
import { worldCardCopy } from "@/lib/world/world-card-i18n";
import { catchCopy } from "@/app/catch/catch-i18n";
import { setTesterGame } from "@/lib/tester";
import { setAnswerListener } from "@/lib/learn/report";
import { setDuelLauncher } from "@/lib/duel-launch";
import { duelCopy } from "@/components/play/duel/duel-i18n";
import { DUEL_GAMES, duelQuestionsFor } from "@/lib/duel-games";
import type { DuelQuestion } from "@/lib/duel";
import { TF_COPY } from "@/components/play/GameTrueFalse";
import { ensurePlayContent, ensurePlayWords } from "@/lib/play-content/remote";
import { ensureSounds, hasSounds, hasOddOne, hasGuide } from "@/lib/play-content/sounds-remote";
import { englishTLang, englishTopicSets, ensureEnglishT } from "@/lib/play-content/english-bank-remote";
import { ensureGroups, hasGroups } from "@/lib/play-content/groups-remote";
import { ensureStoryOrder, hasStoryOrder } from "@/lib/play-content/story-order-remote";
import { hasRelations, hasConnectives, ensureRelations, ensureConnectives } from "@/lib/play-content/relations-remote";
import { ensureForms, hasForms } from "@/lib/play-content/forms-remote";
import { gridGameHidden } from "@/lib/puzzles/word-search";
import { LessonPath, type Lesson } from "@/components/play/learn/LessonPath";

// Single source of truth: shared LANGUAGES registry (never drifts behind new langs).
const LANGS = LANGUAGES;


// Localized strings — kept inline rather than added to i18n-v2 to keep
// the games self-contained and easy to ship. Will be migrated into
// V2Strings if anything else needs them.
export const COPY: Record<string, PlayT> = {
  he: {
    menuTitle: "משחקי מילים",
    menuLede: "מחזקים את אוצר המילים בכיף · בלי קליקים מיותרים",
    streakOne: "יום אחד ברצף",
    streakMany: (n) => `${n} ימים ברצף`,
    bestEver: (n) => `שיא אישי: ${n}`,
    notEnoughWords: "צריך עוד קצת מילים כדי להתחיל",
    notEnoughHint: "שמרו 4 מילים במחברת וחזרו לכאן.",
    goNotebook: "פתיחת המחברת",
    comingSoon: "בקרוב",
    quizTitle: "חידון הגדרות",
    quizDesc: "מילה והגדרה, מוצאים את ההתאמה הנכונה",
    fillblankTitle: "משלימים את המשפט",
    fillblankDesc: "המילה החסרה במשפט, מי היא?",
    memoryTitle: "משחק זיכרון",
    memoryDesc: "מתאימים זוגות של מילה והגדרה",
    anagramTitle: "ערבול אותיות",
    anagramDesc: "מסדרים את האותיות לפי הרמז",
    speedTitle: "חידון מהיר",
    speedDesc: "כמה מילים תזהו ב-60 שניות?",
    twinTitle: "מלכודת תאומים",
    twinDesc: "בא או בה? בוחרים את המילה שמתאימה למשפט",
    twinPrompt: "בחרו את המילה המתאימה",
    timeTitle: "מסע בזמן",
    timeDesc: "מה המילה הזו הייתה אומרת פעם?",
    timePrompt: "פעם זו הייתה ההגדרה:",
    passportTitle: "דרכון מילים",
    passportDesc: "מאיזו שפה הגיעה המילה?",
    passportPrompt: "מאיפה המילה הזו במקור?",
    friendsTitle: "חברים מזויפים",
    friendsDesc: "מילה אמיתית או מלכודת בין-לשונית?",
    friendsPrompt: "האם המילים האלה אומרות אותו דבר?",
    friendsTrue: "אמיתי",
    friendsFalse: "מלכודת",
    rootTitle: "ציד שורשים",
    rootDesc: "מוצאים 3 מילים שצמחו מאותו שורש",
    rootPrompt: "השורש הזה ילד שלוש מילים מודרניות",
    rootProgress: (n) => n === 0 ? "מצאו 3 מילים" : n === 3 ? "כל השלוש נמצאו!" : `${n}/3 נמצאו`,
    shadeTitle: "סולם עוצמה",
    shadeDesc: "מסדרים 5 מילים מעדין לעוצמתי",
    shadePrompt: "מהמתון לחזק ביותר. לחצו לפי הסדר.",
    shadeMild: "מתון",
    shadeStrong: "חזק",
    shadeReveal: "הסדר הנכון",
    buildTitle: "בונים מילה",
    buildDesc: "מרכיבים מילה מקידומת, שורש וסיומת",
    buildPrompt: "בנו את המילה שמתאימה לרמז",
    idiomTitle: "מפענח ניבים",
    idiomDesc: "תיאור מילולי של ניב, מה הוא באמת אומר?",
    idiomPrompt: "אם ניקח את הניב מילולית. מה הוא באמת אומר?",
    lensTitle: "עדשת ההגדרות",
    lensDesc: "אותה מילה, ארבע הגדרות, איזו במשפט?",
    lensPrompt: "איזו הגדרה של המילה מתאימה כאן?",
    artistTitle: "אמן אטימולוגיה",
    artistDesc: "תרגום מילולי של שורש עתיק. מה המילה המודרנית?",
    artistPrompt: "השורש העתיק הזה נתן לנו איזו מילה מודרנית?",
    catNotebook: "מהמחברת שלכם",
    catOrigin: "מקור והיסטוריה",
    catPrecision: "דיוק במילים",
    catStructure: "מבנה והגדרה",
    exit: "סגירה",
    quizPromptWord: "מה ההגדרה של המילה",
    quizPromptMeaning: "איזו מילה מתאימה להגדרה",
    fillblankPrompt: "השלימו את המילה החסרה",
    anagramPrompt: "סדרו את האותיות",
    anagramHint: "רמז:",
    anagramSubmit: "בדיקה",
    anagramReset: "איפוס",
    speedReady: "מוכנים?",
    speedGo: "צאו!",
    speedSeconds: (n) => n === 1 ? "מילה אחת!" : `${n} מילים!`,
    memoryFlipPrompt: "התאימו כל מילה להגדרה שלה, הפכו 2 קלפים בכל פעם",
    memoryMoves: (n) => n === 1 ? "מהלך אחד" : `${n} מהלכים`,
    resultGreat: "נהדר!",
    resultGood: "יפה",
    resultKeepGoing: "ממשיכים להתאמן",
    resultYouMissed: "מילים לחזרה",
    resultPlayAgain: "משחקים שוב",
    resultBackToGames: "חזרה למשחקים",
    resultFinalScore: (s) => `${s} נקודות`,
    playNext: "הבא",
    playFinish: "סיום",
  },
  en: {
    menuTitle: "Word Games",
    menuLede: "Sharpen your vocabulary · five quick modes",
    streakOne: "1-day streak",
    streakMany: (n) => `${n}-day streak`,
    bestEver: (n) => `Best: ${n}`,
    notEnoughWords: "You need a few more words first",
    notEnoughHint: "Save 4 words to your notebook and come back.",
    goNotebook: "Open my notebook",
    comingSoon: "Soon",
    quizTitle: "Definition Quiz",
    quizDesc: "Match the word to its definition",
    fillblankTitle: "Fill the Blank",
    fillblankDesc: "Find the missing word in the sentence",
    memoryTitle: "Memory Match",
    memoryDesc: "Pair every word with its definition",
    anagramTitle: "Letter Scramble",
    anagramDesc: "Unscramble the word from the hint",
    speedTitle: "Speed Round",
    speedDesc: "How many words can you nail in 60 seconds?",
    twinTitle: "Twin Trap",
    twinDesc: "Effect or affect? Lay or lie?",
    twinPrompt: "Pick the right word",
    timeTitle: "Time Traveler",
    timeDesc: "What did this word USED to mean?",
    timePrompt: "Centuries ago, this word meant:",
    passportTitle: "Word Passport",
    passportDesc: "Guess where the word was born",
    passportPrompt: "Which language did this word come from?",
    friendsTitle: "False Friends",
    friendsDesc: "Real cognate or cross-language trap?",
    friendsPrompt: "Do these two words mean the same thing?",
    friendsTrue: "Real twin",
    friendsFalse: "Trap",
    rootTitle: "Root Rush",
    rootDesc: "Find the 3 words from this ancient root",
    rootPrompt: "This root grew into three modern words. Find them.",
    rootProgress: (n) => n === 0 ? "Find 3 words" : n === 3 ? "All three found!" : `${n}/3 found`,
    shadeTitle: "Shade Slider",
    shadeDesc: "Order 5 words from mildest to strongest",
    shadePrompt: "Tap the cards in order, mildest first.",
    shadeMild: "Mild",
    shadeStrong: "Intense",
    shadeReveal: "Correct order",
    buildTitle: "Build-a-Word",
    buildDesc: "Snap together a word from prefix + root + suffix",
    buildPrompt: "Build the word that matches the clue",
    idiomTitle: "Idiom Decoder",
    idiomDesc: "The literal scene. What does it really mean?",
    idiomPrompt: "If we took this idiom at face value... what does it actually mean?",
    lensTitle: "Definition Lens",
    lensDesc: "Same word, four definitions. Which one fits?",
    lensPrompt: "Which sense of this word does the sentence use?",
    artistTitle: "Etymology Artist",
    artistDesc: "Literal translation of an ancient root. Modern word?",
    artistPrompt: "Which modern English word grew from this ancient root?",
    catNotebook: "From your notebook",
    catOrigin: "Origin & History",
    catPrecision: "Precision & Confusables",
    catStructure: "Structure & Sense",
    exit: "Close",
    quizPromptWord: "What does this word mean?",
    quizPromptMeaning: "Which word fits this definition?",
    fillblankPrompt: "Pick the missing word",
    anagramPrompt: "Unscramble the letters",
    anagramHint: "Hint:",
    anagramSubmit: "Check",
    anagramReset: "Reset",
    speedReady: "Get ready",
    speedGo: "Go!",
    speedSeconds: (n) => n === 1 ? "1 word!" : `${n} words!`,
    memoryFlipPrompt: "Match each word with its definition, flip 2 cards at a time",
    memoryMoves: (n) => n === 1 ? "1 move" : `${n} moves`,
    resultGreat: "Great job!",
    resultGood: "Nice work",
    resultKeepGoing: "Keep practicing",
    resultYouMissed: "Words to review",
    resultPlayAgain: "Play again",
    resultBackToGames: "Back to games",
    resultFinalScore: (s) => `${s} points`,
    playNext: "Next",
    playFinish: "Finish",
  },
  zu: {
    menuTitle: "Imidlalo Yamagama",
    menuLede: "Lolonga isilulumagama sakho · izindlela ezinhlanu ezisheshayo",
    streakOne: "Usuku olu-1 olulandelanayo",
    streakMany: (n) => `Izinsuku ezingu-${n} ezilandelanayo`,
    bestEver: (n) => `Okuhle kunakho konke: ${n}`,
    notEnoughWords: "Udinga amanye amagama ambalwa kuqala",
    notEnoughHint: "Gcina amagama ama-4 ebhukwini lakho lamanothi bese ubuya.",
    goNotebook: "Vula ibhuku lami lamanothi",
    comingSoon: "Maduze",
    quizTitle: "Uvivinyo Lwezincazelo",
    quizDesc: "Fanisa igama nencazelo yalo",
    fillblankTitle: "Gcwalisa Isikhala",
    fillblankDesc: "Thola igama elingekho emushweni",
    memoryTitle: "Umdlalo Wenkumbulo",
    memoryDesc: "Bhangqanisa igama ngalinye nencazelo yalo",
    anagramTitle: "Ukuxutshwa Kwezinhlamvu",
    anagramDesc: "Hlela kabusha igama usuka emkhondweni",
    speedTitle: "Umjikelezo Wesivinini",
    speedDesc: "Mangaki amagama ongawaqagela emasekhondini angu-60?",
    twinTitle: "Ugibe Lwamawele",
    twinDesc: "Effect noma affect? Lay noma lie?",
    twinPrompt: "Khetha igama elifanele",
    timeTitle: "Umhambi Wesikhathi",
    timeDesc: "Leli gama belivamise ukusho ukuthini KUDALA?",
    timePrompt: "Emakhulwini eminyaka edlule, leli gama lalisho:",
    passportTitle: "Ipasipoti Yegama",
    passportDesc: "Qagela lapho igama lazalwa khona",
    passportPrompt: "Leli gama livela kuluphi ulimi?",
    friendsTitle: "Abangani Bamanga",
    friendsDesc: "Isihlobo sangempela noma ugibe lolimi?",
    friendsPrompt: "Ingabe la magama amabili asho into efanayo?",
    friendsTrue: "Iwele langempela",
    friendsFalse: "Ugibe",
    rootTitle: "Ukugijima Kwezimpande",
    rootDesc: "Thola amagama ama-3 asukela kule mpande yasendulo",
    rootPrompt: "Le mpande yakhula yaba amagama amathathu esimanje. Wathole.",
    rootProgress: (n) => n === 0 ? "Thola amagama ama-3" : n === 3 ? "Womathathu atholakele!" : `${n}/3 atholakele`,
    shadeTitle: "Isilayidi Sezinga",
    shadeDesc: "Hlela amagama ama-5 kusukela kwelithambe kakhulu kuye kwelinamandla",
    shadePrompt: "Thepha amakhadi ngokulandelana, elithambile kuqala.",
    shadeMild: "Thambile",
    shadeStrong: "Namandla",
    shadeReveal: "Ukulandelana okulungile",
    buildTitle: "Yakha-Igama",
    buildDesc: "Hlanganisa igama ngesiqalo + impande + isijobelelo",
    buildPrompt: "Yakha igama elihambisana nomkhondo",
    idiomTitle: "Umhumushi Wezisho",
    idiomDesc: "Isigcawu ngokoqobo. Sisho ukuthini ngempela?",
    idiomPrompt: "Uma sithatha lesi sisho ngokwezwi... sisho ukuthini ngempela?",
    lensTitle: "Ilensi Yencazelo",
    lensDesc: "Igama elifanayo, izincazelo ezine. Iyiphi efanele?",
    lensPrompt: "Umusho usebenzisa muphi umqondo waleli gama?",
    artistTitle: "Umbumbi Womsuka Wegama",
    artistDesc: "Ukuhumusha okuqondile kwempande yasendulo. Igama lesimanje?",
    artistPrompt: "Iliphi igama lesimanje elakhula kule mpande yasendulo?",
    catNotebook: "Elivela ebhukwini lakho lamanothi",
    catOrigin: "Umsuka Nomlando",
    catPrecision: "Ukunemba Namagama Adidayo",
    catStructure: "Isakhiwo Nomqondo",
    exit: "Vala",
    quizPromptWord: "Lisho ukuthini leli gama?",
    quizPromptMeaning: "Iliphi igama elifanele le ncazelo?",
    fillblankPrompt: "Khetha igama elingekho",
    anagramPrompt: "Hlela kabusha izinhlamvu",
    anagramHint: "Umkhondo:",
    anagramSubmit: "Hlola",
    anagramReset: "Setha kabusha",
    speedReady: "Zilungiselele",
    speedGo: "Hamba!",
    speedSeconds: (n) => n === 1 ? "Igama eli-1!" : `Amagama angu-${n}!`,
    memoryFlipPrompt: "Fanisa igama ngalinye nencazelo yalo, phendula amakhadi ama-2 ngesikhathi",
    memoryMoves: (n) => n === 1 ? "Umnyakazo owu-1" : `Iminyakazo engu-${n}`,
    resultGreat: "Umsebenzi omuhle!",
    resultGood: "Kuhle lokho",
    resultKeepGoing: "Qhubeka uzijwayeza",
    resultYouMissed: "Amagama okumele uwabuyekeze",
    resultPlayAgain: "Dlala futhi",
    resultBackToGames: "Buyela emidlalweni",
    resultFinalScore: (s) => `Amaphuzu angu-${s}`,
    playNext: "Okulandelayo",
    playFinish: "Qeda",
  },
  xh: {
    menuTitle: "Imidlalo yamagama",
    menuLede: "Phucula isigama sakho · iindlela ezintlanu ezikhawulezayo",
    streakOne: "Usuku olu-1 ngokulandelelana",
    streakMany: (n) => `Iintsuku ezi-${n} zilandelelana`,
    bestEver: (n) => `Eyona ibalaseleyo: ${n}`,
    notEnoughWords: "Kuqala ufuna amagama ambalwa ngakumbi",
    notEnoughHint: "Gcina amagama ama-4 encwadini yakho uze ubuye.",
    goNotebook: "Vula incwadi yam",
    comingSoon: "Kungekudala",
    quizTitle: "Imibuzo yeentsingiselo",
    quizDesc: "Dibanisa igama nentsingiselo yalo",
    fillblankTitle: "Gcwalisa isithuba",
    fillblankDesc: "Fumana igama elingekhoyo esivakalisini",
    memoryTitle: "Umdlalo wenkumbulo",
    memoryDesc: "Dibanisa igama ngalinye nentsingiselo yalo",
    anagramTitle: "Hlengahlengisa oonobumba",
    anagramDesc: "Lungelelanisa igama ngokwesikhokelo",
    speedTitle: "Umjikelo okhawulezayo",
    speedDesc: "Mangaphi amagama onokuwafumana kwimizuzwana engama-60?",
    twinTitle: "Umgibe Wamawele",
    twinDesc: "Effect okanye affect? Lay okanye lie?",
    twinPrompt: "Khetha igama elichanekileyo",
    timeTitle: "Umhambi Wexesha",
    timeDesc: "Eli gama lalithetha ntoni KUDALA?",
    timePrompt: "Kwiinkulungwane ezadlulayo, eli gama lalithetha:",
    passportTitle: "Ipaspoti Yegama",
    passportDesc: "Qikelela apho igama lazalelwa khona",
    passportPrompt: "Eli gama livela kweyiphi ilwimi?",
    friendsTitle: "Abahlobo Bobuxoki",
    friendsDesc: "Ngamawele okwenyani okanye ngumgibe phakathi kweelwimi?",
    friendsPrompt: "Ingaba la magama mabini athetha into enye?",
    friendsTrue: "Ngamawele okwenyani",
    friendsFalse: "Ngumgibe",
    rootTitle: "Ugqatso Lweengcambu",
    rootDesc: "Fumana amagama ama-3 avela kule ngcambu yamandulo",
    rootPrompt: "Le ngcambu yakhula yaba ngamagama amathathu anamhlanje. Wafumane.",
    rootProgress: (n) => n === 0 ? "Fumana amagama ama-3" : n === 3 ? "Onke amathathu afunyenwe!" : `${n}/3 afunyenwe`,
    shadeTitle: "Isilinganisi Samandla",
    shadeDesc: "Lungelelanisa amagama ama-5 ukusuka kwelithambileyo ukuya kwelona lomeleleyo",
    shadePrompt: "Cofa amakhadi ngokulandelelana, elithambileyo kuqala.",
    shadeMild: "Ithambile",
    shadeStrong: "Yomelele",
    shadeReveal: "Ulandelelwano oluchanekileyo",
    buildTitle: "Yakha Igama",
    buildDesc: "Dibanisa igama ngesimaphambili + ingcambu + isimamva",
    buildPrompt: "Yakha igama elihambelana nesikhokelo",
    idiomTitle: "Umcacisi Wezaci",
    idiomDesc: "Umfanekiso ngokoqobo. Ithetha ntoni ngokwenene?",
    idiomPrompt: "Ukuba besinokusithatha esi saci ngokoqobo... sithetha ntoni ngokwenene?",
    lensTitle: "Ilensi Yentsingiselo",
    lensDesc: "Igama elinye, iintsingiselo ezine. Yeyiphi engenayo?",
    lensPrompt: "Isivakalisi sisebenzisa eyiphi intsingiselo yeli gama?",
    artistTitle: "Umzobi Wemvelaphi",
    artistDesc: "Uguqulelo lwangokoqobo lwengcambu yamandulo. Ligama elinjani namhlanje?",
    artistPrompt: "Leliphi igama lanamhlanje elakhula kule ngcambu yamandulo?",
    catNotebook: "Kwincwadi yakho",
    catOrigin: "Imvelaphi nembali",
    catPrecision: "Ukuchana namagama abhidekayo",
    catStructure: "Ulwakhiwo nentsingiselo",
    exit: "Vala",
    quizPromptWord: "Eli gama lithetha ntoni?",
    quizPromptMeaning: "Leliphi igama elingena kule ntsingiselo?",
    fillblankPrompt: "Khetha igama elingekhoyo",
    anagramPrompt: "Lungelelanisa oonobumba",
    anagramHint: "Isikhokelo:",
    anagramSubmit: "Jonga",
    anagramReset: "Qala kwakhona",
    speedReady: "Zilungiselele",
    speedGo: "Hamba!",
    speedSeconds: (n) => n === 1 ? "Igama eli-1!" : `Amagama angama-${n}!`,
    memoryFlipPrompt: "Dibanisa igama ngalinye nentsingiselo yalo, jika amakhadi ama-2 ngexesha",
    memoryMoves: (n) => n === 1 ? "Intshukumo e-1" : `Iintshukumo ezi-${n}`,
    resultGreat: "Wenze kakuhle kakhulu!",
    resultGood: "Umsebenzi omhle",
    resultKeepGoing: "Qhubeka uziqhelisa",
    resultYouMissed: "Amagama ekufuneka uphinde uwajonge",
    resultPlayAgain: "Dlala kwakhona",
    resultBackToGames: "Buyela kwimidlalo",
    resultFinalScore: (s) => `Amanqaku angama-${s}`,
    playNext: "Okulandelayo",
    playFinish: "Gqiba",
  },
  nso: {
    menuTitle: "Dipapadi tša Mantšu",
    menuLede: "Matlafatša mantšu a gago · mekgwa ye mehlano ya ka pela",
    streakOne: "Letšatši le 1 ka go latelana",
    streakMany: (n) => `Matšatši a ${n} ka go latelana`,
    bestEver: (n) => `Ye kaone: ${n}`,
    notEnoughWords: "O nyaka mantšu a mangwe a mmalwa pele",
    notEnoughHint: "Boloka mantšu a 4 pukung ya gago gomme o boe.",
    goNotebook: "Bula puku ya ka",
    comingSoon: "Kgauswinyane",
    quizTitle: "Tlhahlobo ya Ditlhalošo",
    quizDesc: "Hlakanya lentšu le tlhalošo ya lona",
    fillblankTitle: "Tlatša Sekgoba",
    fillblankDesc: "Hwetša lentšu le le hlaelago lefokong",
    memoryTitle: "Go Gopola",
    memoryDesc: "Hlakanya lentšu le lengwe le le lengwe le tlhalošo ya lona",
    anagramTitle: "Ditlhaka tše di Hlakantšhitšwego",
    anagramDesc: "Rulaganya lentšu go ya ka sešupo",
    speedTitle: "Lebelo",
    speedDesc: "O ka hwetša mantšu a makae ka metsotswana ye 60?",
    twinTitle: "Molaba wa Mafahla",
    twinDesc: "Effect goba affect? Lay goba lie?",
    twinPrompt: "Kgetha lentšu le le nepagetšego",
    timeTitle: "Mosepedi wa Nako",
    timeDesc: "Lentšu le le be le ra eng KGALE?",
    timePrompt: "Makgolong a mengwaga a go feta, lentšu le le be le ra:",
    passportTitle: "Phasepoto ya Lentšu",
    passportDesc: "Akanya gore lentšu le belegetšwe kae",
    passportPrompt: "Lentšu le le tšwa polelong efe?",
    friendsTitle: "Bagwera ba Maaka",
    friendsDesc: "Mafahla a nnete goba molaba magareng ga dipolelo?",
    friendsPrompt: "Na mantšu a a mabedi a ra selo se tee?",
    friendsTrue: "Mafahla a nnete",
    friendsFalse: "Molaba",
    rootTitle: "Lebelo la Medu",
    rootDesc: "Hwetša mantšu a 3 a tšwago modung wo wa kgale",
    rootPrompt: "Modu wo o tšweleditše mantšu a mararo a sebjale. A hwetše.",
    rootProgress: (n) => n === 0 ? "Hwetša mantšu a 3" : n === 3 ? "A mararo ka moka a hweditšwe!" : `A ${n}/3 a hweditšwe`,
    shadeTitle: "Maemo a Bokao",
    shadeDesc: "Rulaganya mantšu a 5 go tloga go le le boleta go ya go le le tiilego",
    shadePrompt: "Kgotla dikarata ka tatelano, le le boleta pele.",
    shadeMild: "Boleta",
    shadeStrong: "Matla",
    shadeReveal: "Tatelano ye e nepagetšego",
    buildTitle: "Aga Lentšu",
    buildDesc: "Kopanya lentšu ka hlogo + modu + mohlatlami",
    buildPrompt: "Aga lentšu leo le sepelelanago le sešupo",
    idiomTitle: "Mohlalošetši wa Dika",
    idiomDesc: "Seemo sa mantšu ka bona. Ruri se ra eng?",
    idiomPrompt: "Ge re ka tšea seka se ka mantšu a sona fela... ruri se ra eng?",
    lensTitle: "Lenso la Bokao",
    lensDesc: "Lentšu le tee, ditlhalošo tše nne. Ke efe ye e sepelelanago?",
    lensPrompt: "Lefoko le šomiša tlhalošo efe ya lentšu le?",
    artistTitle: "Setaki sa Mothopo",
    artistDesc: "Phetolelo ya mantšu ka bona ya modu wa kgale. Lentšu la sebjale?",
    artistPrompt: "Ke lentšu lefe la sebjale leo le tšwilego modung wo wa kgale?",
    catNotebook: "Go tšwa pukung ya gago",
    catOrigin: "Mothopo le Histori",
    catPrecision: "Go Nepiša le Mantšu a a Gakantšhago",
    catStructure: "Sebopego le Bokao",
    exit: "Tswalela",
    quizPromptWord: "Lentšu le le ra eng?",
    quizPromptMeaning: "Ke lentšu lefe leo le sepelelanago le tlhalošo ye?",
    fillblankPrompt: "Kgetha lentšu le le hlaelago",
    anagramPrompt: "Rulaganya ditlhaka",
    anagramHint: "Sešupo:",
    anagramSubmit: "Lekola",
    anagramReset: "Thoma lefsa",
    speedReady: "Itokišetše",
    speedGo: "Thoma!",
    speedSeconds: (n) => n === 1 ? "Lentšu le 1!" : `Mantšu a ${n}!`,
    memoryFlipPrompt: "Hlakanya lentšu le lengwe le le lengwe le tlhalošo ya lona, phetla dikarata tše 2 ka nako",
    memoryMoves: (n) => n === 1 ? "Mogato o 1" : `Megato ye ${n}`,
    resultGreat: "O dirile gabotse kudu!",
    resultGood: "Mošomo o mobotse",
    resultKeepGoing: "Tšwela pele o itlwaetša",
    resultYouMissed: "Mantšu a go boeletšwa",
    resultPlayAgain: "Raloka gape",
    resultBackToGames: "Boela dipapading",
    resultFinalScore: (s) => `Dintlha tše ${s}`,
    playNext: "E latelago",
    playFinish: "Fetša",
  },
  tn: {
    menuTitle: "Metshameko ya Mafoko",
    menuLede: "Tokafatsa mafoko a gago · mekgwa e metlhano e e bonako",
    streakOne: "Letsatsi le le 1 le latelana",
    streakMany: (n) => `Malatsi a le ${n} a latelana`,
    bestEver: (n) => `Maduo a a gaisang: ${n}`,
    notEnoughWords: "O tlhoka mafoko a mangwe a le mmalwa pele",
    notEnoughHint: "Boloka mafoko a le 4 mo bukaneng ya gago mme o boe.",
    goNotebook: "Bula bukana ya me",
    comingSoon: "Go a tla",
    quizTitle: "Tlhatlhobo ya Ditlhaloso",
    quizDesc: "Tsamaisa lefoko le tlhaloso ya lone",
    fillblankTitle: "Tlatsa Phatlha",
    fillblankDesc: "Bona lefoko le le tlhaelang mo polelong",
    memoryTitle: "Go Gopola le go Tsamaisa",
    memoryDesc: "Kopanya lefoko lengwe le lengwe le tlhaloso ya lone",
    anagramTitle: "Ditlhaka tse di Tlhakantsweng",
    anagramDesc: "Rulaganya lefoko go ya ka sesupo",
    speedTitle: "Kgaisano ya Lebelo",
    speedDesc: "O ka nepa mafoko a le kae mo metsotswaneng e le 60?",
    twinTitle: "Serai sa Mawelana",
    twinDesc: "Effect kgotsa affect? Lay kgotsa lie?",
    twinPrompt: "Tlhopha lefoko le le nepagetseng",
    timeTitle: "Mosepele wa Nako",
    timeDesc: "Lefoko le le neng le RAYA eng bogologolo?",
    timePrompt: "Makgolo a dingwaga a a fetileng, lefoko le le ne le raya:",
    passportTitle: "Phasepoto ya Lefoko",
    passportDesc: "Fopola gore lefoko le tsaletswe kae",
    passportPrompt: "Lefoko le le tswa mo puong efe?",
    friendsTitle: "Ditsala tsa Maaka",
    friendsDesc: "Mawelana a nnete kgotsa serai sa dipuo?",
    friendsPrompt: "A mafoko a mabedi a a raya selo se le sengwe?",
    friendsTrue: "Mawelana a nnete",
    friendsFalse: "Serai",
    rootTitle: "Lebelo la Modi",
    rootDesc: "Bona mafoko a le 3 a a tswang mo modi o wa bogologolo",
    rootPrompt: "Modi o o ntshitse mafoko a le mararo a segompieno. A bone.",
    rootProgress: (n) => n === 0 ? "Bona mafoko a le 3" : n === 3 ? "A le mararo otlhe a bonwe!" : `${n}/3 a bonwe`,
    shadeTitle: "Selekanyo sa Bokao",
    shadeDesc: "Rulaganya mafoko a le 5 go tloga go a a bonolo go ya go a a maatla",
    shadePrompt: "Tobetsa dikarata ka thulaganyo, e e bonolo pele.",
    shadeMild: "Bonolo",
    shadeStrong: "Maatla",
    shadeReveal: "Thulaganyo e e nepagetseng",
    buildTitle: "Aga Lefoko",
    buildDesc: "Kopanya lefoko go tswa mo tlhogwana + modi + sejatlhogo",
    buildPrompt: "Aga lefoko le le tsamaisanang le sesupo",
    idiomTitle: "Mosekaseki wa Dikapolelo",
    idiomDesc: "Setshwantsho sa mafoko ka bone. Tota go raya eng?",
    idiomPrompt: "Fa re ka tsaya kapolelo e jaaka e kwadilwe... tota e raya eng?",
    lensTitle: "Lensa ya Bokao",
    lensDesc: "Lefoko le le lengwe, ditlhaloso di le nne. Ke efe e e tshwanetseng?",
    lensPrompt: "Polelo e dirisa tlhaloso efe ya lefoko le?",
    artistTitle: "Motaki wa Tshimologo",
    artistDesc: "Phetolelo ya mafoko ka bone ya modi wa bogologolo. Lefoko la segompieno?",
    artistPrompt: "Ke lefoko lefe la segompieno le le tswang mo modi o wa bogologolo?",
    catNotebook: "Go tswa mo bukaneng ya gago",
    catOrigin: "Tshimologo le Hisitori",
    catPrecision: "Go nepa le Mafoko a a Tlhakatlhakanngwang",
    catStructure: "Popego le Bokao",
    exit: "Tswala",
    quizPromptWord: "Lefoko le le raya eng?",
    quizPromptMeaning: "Ke lefoko lefe le le tsamaisanang le tlhaloso e?",
    fillblankPrompt: "Tlhopha lefoko le le tlhaelang",
    anagramPrompt: "Rulaganya ditlhaka",
    anagramHint: "Sesupo:",
    anagramSubmit: "Tlhola",
    anagramReset: "Simolola sešwa",
    speedReady: "Ipaakanye",
    speedGo: "Tsamaya!",
    speedSeconds: (n) => n === 1 ? "Lefoko le le 1!" : `Mafoko a le ${n}!`,
    memoryFlipPrompt: "Tsamaisa lefoko lengwe le lengwe le tlhaloso ya lone, phetla dikarata di le 2 ka nako",
    memoryMoves: (n) => n === 1 ? "Motsamao o le 1" : `Metsamao e le ${n}`,
    resultGreat: "O dirile sentle thata!",
    resultGood: "Tiro e ntle",
    resultKeepGoing: "Tswelela o ikatisa",
    resultYouMissed: "Mafoko a go boeletswa",
    resultPlayAgain: "Tshameka gape",
    resultBackToGames: "Boela kwa metshamekong",
    resultFinalScore: (s) => `Dintlha di le ${s}`,
    playNext: "E e latelang",
    playFinish: "Fetsa",
  },
  st: {
    menuTitle: "Dipapadi tsa Mantswe",
    menuLede: "Matlafatsa tlotlontswe ya hao · mekgwa e mehlano e potlakileng",
    streakOne: "Letsatsi le 1 le latellanang",
    streakMany: (n) => `Matsatsi a ${n} a latellanang`,
    bestEver: (n) => `E molemo ka ho fetisisa: ${n}`,
    notEnoughWords: "O hloka mantswe a mmalwa a mang pele",
    notEnoughHint: "Boloka mantswe a 4 bukaneng ya hao mme o kgutle.",
    goNotebook: "Bula bukana ya ka",
    comingSoon: "Haufinyane",
    quizTitle: "Kwisi ya Ditlhaloso",
    quizDesc: "Tsamaisa lentswe le moelelo wa lona",
    fillblankTitle: "Tlatsa Sekgeo",
    fillblankDesc: "Fumana lentswe le sieo polelong",
    memoryTitle: "Papadi ya Mohopolo",
    memoryDesc: "Kopanya lentswe le leng le le leng le moelelo wa lona",
    anagramTitle: "Ho Kopanya Ditlhaku",
    anagramDesc: "Hlophisa ditlhaku tsa lentswe ka thuso ya leseli",
    speedTitle: "Lebelo",
    speedDesc: "O ka nepa mantswe a makae ka metsotswana e 60?",
    twinTitle: "Leraba la Mafahla",
    twinDesc: "Effect kapa affect? Lay kapa lie?",
    twinPrompt: "Kgetha lentswe le nepahetseng",
    timeTitle: "Moeti wa Nako",
    timeDesc: "Lentswe lena le ne le bolela eng KGALE?",
    timePrompt: "Dilemong tse makgolo tse fetileng, lentswe lena le ne le bolela:",
    passportTitle: "Phasepoto ya Lentswe",
    passportDesc: "Hakanya moo lentswe le tswetsweng teng",
    passportPrompt: "Lentswe lena le tswa puong efe?",
    friendsTitle: "Metswalle ya Bohata",
    friendsDesc: "Mafahla a nnete kapa leraba pakeng tsa dipuo?",
    friendsPrompt: "Na mantswe ana a mabedi a bolela ntho e le nngwe?",
    friendsTrue: "Lefahla la nnete",
    friendsFalse: "Leraba",
    rootTitle: "Lebelo la Metso",
    rootDesc: "Fumana mantswe a 3 a tswang motsong ona wa kgale",
    rootPrompt: "Motso ona o hotse mme wa fetoha mantswe a mararo a sejwale. A fumane.",
    rootProgress: (n) => n === 0 ? "Fumana mantswe a 3" : n === 3 ? "A mararo kaofela a fumanwe!" : `${n}/3 a fumanwe`,
    shadeTitle: "Mekgahlelo ya Moelelo",
    shadeDesc: "Hlophisa mantswe a 5 ho tloha ho le bonolo ho isa ho le matla",
    shadePrompt: "Tobetsa dikarete ka tatellano, le bonolo pele.",
    shadeMild: "Bonolo",
    shadeStrong: "Matla",
    shadeReveal: "Tatellano e nepahetseng",
    buildTitle: "Aha Lentswe",
    buildDesc: "Kopanya lentswe ka sehlomathiso sa pele + motso + sehlomathiso sa morao",
    buildPrompt: "Aha lentswe le tsamaisanang le leseli",
    idiomTitle: "Mohlalosi wa Dikapolelo",
    idiomDesc: "Ponahalo ya sebele. Ha e le hantle e bolelang?",
    idiomPrompt: "Haeba re ka nka kapolelo ena ka sebele... ha e le hantle e bolelang?",
    lensTitle: "Lense ya Moelelo",
    lensDesc: "Lentswe le le leng, meelelo e mene. Ke ofe o tsamaisanang?",
    lensPrompt: "Polelo e sebedisa moelelo ofe wa lentswe lena?",
    artistTitle: "Setaki sa Tshimoloho",
    artistDesc: "Phetolelo ya sebele ya motso wa kgale. Ke lentswe lefe la sejwale?",
    artistPrompt: "Ke lentswe lefe la sejwale le hotseng motsong ona wa kgale?",
    catNotebook: "Ho tswa bukaneng ya hao",
    catOrigin: "Tshimoloho le Nalane",
    catPrecision: "Ho Nepahala le Mantswe a Ferekanyang",
    catStructure: "Sebopeho le Moelelo",
    exit: "Kwala",
    quizPromptWord: "Lentswe lena le bolelang?",
    quizPromptMeaning: "Ke lentswe lefe le tsamaisanang le moelelo ona?",
    fillblankPrompt: "Kgetha lentswe le sieo",
    anagramPrompt: "Hlophisa ditlhaku",
    anagramHint: "Leseli:",
    anagramSubmit: "Hlahloba",
    anagramReset: "Qala botjha",
    speedReady: "Itokise",
    speedGo: "Qala!",
    speedSeconds: (n) => n === 1 ? "Lentswe le 1!" : `Mantswe a ${n}!`,
    memoryFlipPrompt: "Kopanya lentswe le leng le le leng le moelelo wa lona, phetla dikarete tse 2 ka nako",
    memoryMoves: (n) => n === 1 ? "Mohato o 1" : `Mehato e ${n}`,
    resultGreat: "O entse hantle haholo!",
    resultGood: "Mosebetsi o motle",
    resultKeepGoing: "Tswela pele ho ikwetlisa",
    resultYouMissed: "Mantswe ao o lokelang ho a pheta",
    resultPlayAgain: "Bapala hape",
    resultBackToGames: "Kgutlela dipapading",
    resultFinalScore: (s) => `Dintlha tse ${s}`,
    playNext: "E latelang",
    playFinish: "Qetela",
  },
  ts: {
    menuTitle: "Mintlangu ya Marito",
    menuLede: "Kulisa vutivi bya wena bya marito · tindlela ta ntlhanu to hatlisa",
    streakOne: "Siku rin'we hi ku landzelelana",
    streakMany: (n) => `Masiku ya ${n} hi ku landzelelana`,
    bestEver: (n) => `Leswi antswisiseke: ${n}`,
    notEnoughWords: "U lava marito man'wana ma nga ri mangani ku sungula",
    notEnoughHint: "Hlayisa marito ya 4 ebukwini ya wena kutani u vuya.",
    goNotebook: "Pfula buku ya mina",
    comingSoon: "Ku nga ri khale",
    quizTitle: "Mavutiso ya Tinhlamuselo",
    quizDesc: "Fambisa rito na nhlamuselo ya rona",
    fillblankTitle: "Tata Vuhlongo",
    fillblankDesc: "Kuma rito leri pfumalekaka eka xivulwa",
    memoryTitle: "Ku Tsundzuka",
    memoryDesc: "Hlanganisa rito rin'wana na rin'wana na nhlamuselo ya rona",
    anagramTitle: "Hlela Maletere",
    anagramDesc: "Hlela rito hi ku pfuniwa hi xitsundzuxo",
    speedTitle: "Rhavi ro Hatlisa",
    speedDesc: "U nga kuma marito mangani hi tisekoni ta 60?",
    twinTitle: "Ntlhamu wa Mahahla",
    twinDesc: "Effect kumbe affect? Lay kumbe lie?",
    twinPrompt: "Hlawula rito leri lulameke",
    timeTitle: "Mufambi wa Nkarhi",
    timeDesc: "Xana rito leri A RI VULA yini khale?",
    timePrompt: "Emalembe-xidzana lama hundzeke, rito leri a ri vula:",
    passportTitle: "Phaspoto ya Rito",
    passportDesc: "Ringanyeta laha rito ri velekiweke kona",
    passportPrompt: "Xana rito leri ri huma eka ririmi rihi?",
    friendsTitle: "Vanghana va Mavunwa",
    friendsDesc: "Marito lama fanaka hakunene kumbe ntlhamu exikarhi ka tindzimi?",
    friendsPrompt: "Xana marito lawa mambirhi ma vula nchumu wun'we?",
    friendsTrue: "Mahahla ya xiviri",
    friendsFalse: "Ntlhamu",
    rootTitle: "Ku Tsutsumela Rimitsu",
    rootDesc: "Kuma marito ya 3 lama humaka eka rimitsu leri ra khale",
    rootPrompt: "Rimitsu leri ri kurile ri va marito manharhu ya manguva lawa. Ma kume.",
    rootProgress: (n) => n === 0 ? "Kuma marito ya 3" : n === 3 ? "Hinkwawo manharhu ma kumekile!" : `${n}/3 ma kumekile`,
    shadeTitle: "Xitepisi xa Matimba",
    shadeDesc: "Hlela marito ya 5 ku suka eka leri olovaka ku ya eka leri nga na matimba",
    shadePrompt: "Thinta makhadi hi ku landzelelana, leri olovaka ri sungula.",
    shadeMild: "Swi olovile",
    shadeStrong: "Swi tiyile",
    shadeReveal: "Ku landzelelana loku lulameke",
    buildTitle: "Aka Rito",
    buildDesc: "Hlanganisa rito hi xisunguri + rimitsu + xihetelo",
    buildPrompt: "Aka rito leri fambelanaka na xitsundzuxo",
    idiomTitle: "Muhlamuseri wa Swivulavulelo",
    idiomDesc: "Xifaniso xa marito hi ku kongoma. Xana xi vula yini hakunene?",
    idiomPrompt: "Loko hi teka xivulavulelo lexi hi ku kongoma... xana xi vula yini hakunene?",
    lensTitle: "Lensi ya Nhlamuselo",
    lensDesc: "Rito rin'we, tinhlamuselo ta mune. Xana i yihi leyi fambelanaka?",
    lensPrompt: "Xana xivulwa xi tirhisa nhlamuselo yihi ya rito leri?",
    artistTitle: "Mutshila wa Masungulo",
    artistDesc: "Vuhundzuluxeri bya rimitsu ra khale hi ku kongoma. Rito ra manguva lawa?",
    artistPrompt: "Xana i rito rihi ra manguva lawa leri kuleke eka rimitsu leri ra khale?",
    catNotebook: "Ku suka ebukwini ya wena",
    catOrigin: "Masungulo na Matimu",
    catPrecision: "Ku Kongoma na Marito lama Pfanganyisaka",
    catStructure: "Xivumbeko na Nhlamuselo",
    exit: "Pfala",
    quizPromptWord: "Xana rito leri ri vula yini?",
    quizPromptMeaning: "Xana i rito rihi leri fambelanaka na nhlamuselo leyi?",
    fillblankPrompt: "Hlawula rito leri pfumalekaka",
    anagramPrompt: "Hlela maletere",
    anagramHint: "Xitsundzuxo:",
    anagramSubmit: "Kambela",
    anagramReset: "Sungula nakambe",
    speedReady: "Tilunghiselele",
    speedGo: "Sungula!",
    speedSeconds: (n) => n === 1 ? "Rito rin'we!" : `Marito ya ${n}!`,
    memoryFlipPrompt: "Hlanganisa rito rin'wana na rin'wana na nhlamuselo ya rona, pfula makhadi ya 2 hi nkarhi",
    memoryMoves: (n) => n === 1 ? "Goza rin'we" : `Magoza ya ${n}`,
    resultGreat: "U tirhile kahle swinene!",
    resultGood: "Ntirho lowunene",
    resultKeepGoing: "Yana emahlweni u titoloveta",
    resultYouMissed: "Marito yo vuyelela",
    resultPlayAgain: "Tlanga nakambe",
    resultBackToGames: "Tlhelela eka mintlangu",
    resultFinalScore: (s) => `Tinhlayo ta ${s}`,
    playNext: "Leswi landzelaka",
    playFinish: "Heta",
  },
  ss: {
    menuTitle: "Imidlalo Yemagama",
    menuLede: "Cijisa emagama akho · tindlela letisihlanu letisheshako",
    streakOne: "Lilanga linye ngekulandzelana",
    streakMany: (n) => `Emalanga langu-${n} ngekulandzelana`,
    bestEver: (n) => `Lokuncono: ${n}`,
    notEnoughWords: "Udzinga emagama lambalwa langetiwe kucala",
    notEnoughHint: "Gcina emagama la-4 encwadzini yakho bese ubuya.",
    goNotebook: "Vula incwadzi yami",
    comingSoon: "Masinyane",
    quizTitle: "Imibuto Yetinchazelo",
    quizDesc: "Fanisa ligama nenchazelo yalo",
    fillblankTitle: "Gcwalisa Sikhala",
    fillblankDesc: "Tfola ligama lelingekho emushweni",
    memoryTitle: "Kufanisa Ngenkhumbulo",
    memoryDesc: "Fanisa ligama ngalinye nenchazelo yalo",
    anagramTitle: "Hlela Tinhlamvu",
    anagramDesc: "Hlela kabusha ligama ngelusito lwesikhombiso",
    speedTitle: "Umjikeleto Wesivinini",
    speedDesc: "Mangakhi emagama longawatfola ngemizuzwana lengu-60?",
    twinTitle: "Lugibe Lwemawele",
    twinDesc: "Effect nobe affect? Lay nobe lie?",
    twinPrompt: "Khetsa ligama lelilungile",
    timeTitle: "Umhambi Wesikhatsi",
    timeDesc: "Leligama BELISHO kutsini kadzeni?",
    timePrompt: "Emakhulu eminyaka lendlulile, leligama belisho:",
    passportTitle: "Liphasiphoti Leligama",
    passportDesc: "Cagela kutsi ligama latalelwa kuphi",
    passportPrompt: "Leligama livela kuluphi lulwimi?",
    friendsTitle: "Bangani Bemanga",
    friendsDesc: "Ligama lelihlobene ngempela nobe lugibe phakatsi kwetilwimi?",
    friendsPrompt: "Lamagama lamabili asho intfo yinye yini?",
    friendsTrue: "Liwele langempela",
    friendsFalse: "Lugibe",
    rootTitle: "Kugijimela Umsuka",
    rootDesc: "Tfola emagama la-3 lavela kulomsuka wakadzeni",
    rootPrompt: "Lomsuka ukhule waba ngemagama lamatsatfu anyalo. Watfole.",
    rootProgress: (n) => n === 0 ? "Tfola emagama la-3" : n === 3 ? "Onkhe lamatsatfu atfolakele!" : `${n}/3 atfolakele`,
    shadeTitle: "Lizinga Lemandla",
    shadeDesc: "Hlela emagama la-5 kusukela kulelincane kuya kulelinemandla kakhulu",
    shadePrompt: "Cindzetela emakhadi ngekulandzelana, lelincane kucala.",
    shadeMild: "Lokuncane",
    shadeStrong: "Lokunemandla",
    shadeReveal: "Kulandzelana lokulungile",
    buildTitle: "Yakha Ligama",
    buildDesc: "Hlanganisa ligama ngesichalo + umsuka + sijobelelo",
    buildPrompt: "Yakha ligama lelihambisana nesikhombiso",
    idiomTitle: "Kucacisa Tisho",
    idiomDesc: "Sitfombe njengobe sinjalo. Sisho kutsini ngempela?",
    idiomPrompt: "Uma singatsatsa lesisho njengobe sinjalo... sisho kutsini ngempela?",
    lensTitle: "Libhonsela Lenchazelo",
    lensDesc: "Ligama linye, tinchazelo letine. Nguyiphi lefanele?",
    lensPrompt: "Umusho usebentisa yiphi inchazelo yaleligama?",
    artistTitle: "Umdvwebi Wemvelaphi",
    artistDesc: "Kuhunyushwa njengobe kunjalo kwemsuka wakadzeni. Ligama lanyalo?",
    artistPrompt: "Nguliphi ligama lanyalo lelakhula kulomsuka wakadzeni?",
    catNotebook: "Kusuka encwadzini yakho",
    catOrigin: "Imvelaphi Nemlandvo",
    catPrecision: "Kunemba Nemagama Ladidako",
    catStructure: "Kwakheka Nenchazelo",
    exit: "Vala",
    quizPromptWord: "Leligama lisho kutsini?",
    quizPromptMeaning: "Nguliphi ligama lelifanele lenchazelo?",
    fillblankPrompt: "Khetsa ligama lelingekho",
    anagramPrompt: "Hlela kabusha tinhlamvu",
    anagramHint: "Sikhombiso:",
    anagramSubmit: "Hlola",
    anagramReset: "Cala kabusha",
    speedReady: "Tilungiselele",
    speedGo: "Hamba!",
    speedSeconds: (n) => n === 1 ? "Ligama linye!" : `Emagama langu-${n}!`,
    memoryFlipPrompt: "Fanisa ligama ngalinye nenchazelo yalo, phendvula emakhadi la-2 ngesikhatsi",
    memoryMoves: (n) => n === 1 ? "Sinyatselo sinye" : `Tinyatselo letingu-${n}`,
    resultGreat: "Wente kahle kakhulu!",
    resultGood: "Umsebenti lomuhle",
    resultKeepGoing: "Chubeka uticecesha",
    resultYouMissed: "Emagama lokufanele uwabuyeketa",
    resultPlayAgain: "Dlala futsi",
    resultBackToGames: "Buyela emidlalweni",
    resultFinalScore: (s) => `Emaphuzu langu-${s}`,
    playNext: "Lokulandzelako",
    playFinish: "Qedza",
  },
  ve: {
    menuTitle: "Mitambo ya maipfi",
    menuLede: "Khwinisani maipfi aṋu · mitambo miṱanu ya u ṱavhanya",
    streakOne: "Ḓuvha ḽithihi nga u tevhekana",
    streakMany: (n) => `Maḓuvha a ${n} nga u tevhekana`,
    bestEver: (n) => `Zwa nṱha: ${n}`,
    notEnoughWords: "Ni ṱoḓa maipfi mashoni u thoma",
    notEnoughHint: "Vhulungani maipfi a 4 kha bugu yaṋu ni vhuye.",
    goNotebook: "Vulani bugu yanga",
    comingSoon: "Hu si kale",
    quizTitle: "Mbudziso dza ṱhalutshedzo",
    quizDesc: "Ṱanganyisani ipfi na ndeme yaḽo",
    fillblankTitle: "Ḓadzani tshikhala",
    fillblankDesc: "Wanani ipfi ḽi si ho kha mutaladzi",
    memoryTitle: "Mutambo wa u humbula",
    memoryDesc: "Ṱanganyisani ipfi ḽiṅwe na ḽiṅwe na ndeme yaḽo",
    anagramTitle: "Ḽeḓere dzo ṱanganyiswaho",
    anagramDesc: "Dzudzanyani ipfi nga u shumisa tsumbo",
    speedTitle: "Mutambo wa u ṱavhanya",
    speedDesc: "Ni nga wana maipfi mangana nga tshekoni dza 60?",
    twinTitle: "Maipfi a Fanaho",
    twinDesc: "Effect kana affect? Lay kana lie?",
    twinPrompt: "Khethani ipfi ḽo teaho",
    timeTitle: "Mutshimbili wa Tshifhinga",
    timeDesc: "Ipfi iḽi ḽo vha ḽi tshi amba mini KALE?",
    timePrompt: "Ḓana dza miṅwaha yo fhiraho, ipfi iḽi ḽo vha ḽi tshi amba:",
    passportTitle: "Phasipoto ya Ipfi",
    passportDesc: "Humbulelani hune ipfi ḽa bebelwa hone",
    passportPrompt: "Ipfi iḽi ḽo bva kha luambo lufhio?",
    friendsTitle: "Khonani dza Mazwifhi",
    friendsDesc: "Mapfundu a vhukuma kana tshiswi tsha nyambo?",
    friendsPrompt: "Naa maipfi aya mavhili a amba tshithu tshithihi?",
    friendsTrue: "Mapfundu a vhukuma",
    friendsFalse: "Tshiswi",
    rootTitle: "Mutambo wa Midzi",
    rootDesc: "Wanani maipfi mararu a bvaho kha mudzi uyu wa kale",
    rootPrompt: "Mudzi uyu wo aluwa wa vha maipfi mararu a ṋamusi. A waneni.",
    rootProgress: (n) => n === 0 ? "Wanani maipfi mararu" : n === 3 ? "Oṱhe mararu o wanala!" : `${n}/3 o wanala`,
    shadeTitle: "Mutevhe wa Maanḓa",
    shadeDesc: "Dzudzanyani maipfi maṱanu u bva kha a re fhasi u ya kha a re na maanḓa",
    shadePrompt: "Kwamani garaṱa nga u tevhekana, ḽi re fhasi u thoma.",
    shadeMild: "Fhasi",
    shadeStrong: "Maanḓa",
    shadeReveal: "Nzudzanyo yo teaho",
    buildTitle: "Fhaṱani Ipfi",
    buildDesc: "Ṱanganyisani ipfi u bva kha tshithomi + mudzi + tshigumi",
    buildPrompt: "Fhaṱani ipfi ḽine ḽa tshimbilelana na tsumbo",
    idiomTitle: "Ṱalutshedzani Murero",
    idiomDesc: "Tshifanyiso tsha maipfi. Zwi amba mini vhukuma?",
    idiomPrompt: "Arali ra dzhia murero uyu nga maipfi awo... u amba mini vhukuma?",
    lensTitle: "Ṱhoḓisiso ya Ndeme",
    lensDesc: "Ipfi ḽithihi, ndeme ṋa. Ndi ifhio ine ya tshimbilelana?",
    lensPrompt: "Mutaladzi u shumisa ndeme ifhio ya ipfi iḽi?",
    artistTitle: "Mutali wa Vhubvo",
    artistDesc: "Ṱhalutshedzo ya maipfi ya mudzi wa kale. Ipfi ḽa ṋamusi?",
    artistPrompt: "Ndi ipfi ḽifhio ḽa ṋamusi ḽe ḽa aluwa u bva kha mudzi uyu wa kale?",
    catNotebook: "U bva kha bugu yaṋu",
    catOrigin: "Vhubvo na Mvelaphanḓa",
    catPrecision: "Zwone-zwone na Zwi Vhilaedzaho",
    catStructure: "Tshivhumbeo na Ndeme",
    exit: "Valani",
    quizPromptWord: "Ipfi iḽi ḽi amba mini?",
    quizPromptMeaning: "Ndi ipfi ḽifhio ḽine ḽa tshimbilelana na ndeme iyi?",
    fillblankPrompt: "Khethani ipfi ḽi si ho",
    anagramPrompt: "Dzudzanyani ḽeḓere",
    anagramHint: "Tsumbo:",
    anagramSubmit: "Ṱolani",
    anagramReset: "Thomani hafhu",
    speedReady: "Ḓilugiseleni",
    speedGo: "Thomani!",
    speedSeconds: (n) => n === 1 ? "Ipfi ḽithihi!" : `Maipfi a ${n}!`,
    memoryFlipPrompt: "Ṱanganyisani ipfi ḽiṅwe na ḽiṅwe na ndeme yaḽo, ni pfulutshele garaṱa mbili nga tshifhinga",
    memoryMoves: (n) => n === 1 ? "U tshimbila luthihi" : `U tshimbila lwa ${n}`,
    resultGreat: "No shuma zwavhuḓi vhukuma!",
    resultGood: "Mushumo wavhuḓi",
    resultKeepGoing: "Bvelani phanḓa ni tshi ḓowela",
    resultYouMissed: "Maipfi a u sedza hafhu",
    resultPlayAgain: "Tambani hafhu",
    resultBackToGames: "Humelani kha mitambo",
    resultFinalScore: (s) => `Maraga a ${s}`,
    playNext: "Tevhelaho",
    playFinish: "Fhedzani",
  },
  nr: {
    menuTitle: "Imidlalo Yamezwi",
    menuLede: "Qinisa amezwi wakho · iindlela ezihlanu ezisheshako",
    streakOne: "Ilanga linye ngokulandelana",
    streakMany: (n) => `Amalanga ali-${n} ngokulandelana`,
    bestEver: (n) => `Okuhle khulu: ${n}`,
    notEnoughWords: "Utlhoga amezwi ambalwa ngaphezulu kuqala",
    notEnoughHint: "Bulunga amezwi ama-4 ebhukwini lakho bese ubuya.",
    goNotebook: "Vula ibhuku lami lamezwi",
    comingSoon: "Msinyana",
    quizTitle: "Ikhwizi Yeenhlathululo",
    quizDesc: "Fanisa ilizwi nehlathululo yalo",
    fillblankTitle: "Gcwalisa Isikhala",
    fillblankDesc: "Thola ilizwi elingekho emutjhweni",
    memoryTitle: "Ukufanisa Ngokukhumbula",
    memoryDesc: "Hlanganisa ilizwi ngalinye nehlathululo yalo",
    anagramTitle: "Hlela Amalembu",
    anagramDesc: "Hlela ilizwi ngesikhombisi",
    speedTitle: "Umjikelezo Osheshako",
    speedDesc: "Mangaki amezwi ongawathola emizuzwaneni ema-60?",
    twinTitle: "Isiphiyo Samawele",
    twinDesc: "Effect namkha affect? Lay namkha lie?",
    twinPrompt: "Khetha ilizwi elilungileko",
    timeTitle: "Umkhambi Wesikhathi",
    timeDesc: "Ilizwi leli BELITJHO ini kade?",
    timePrompt: "Emakhulwini weminyaka adlulileko, ilizwi leli belitjho:",
    passportTitle: "Iphasporto Lelizwi",
    passportDesc: "Qagela bona ilizwi labelethwa kuphi",
    passportPrompt: "Ilizwi leli livela kiliphi ilimi?",
    friendsTitle: "Abangani Bamanga",
    friendsDesc: "Amezwi afanako ngamambala namkha isiphiyo samalimi?",
    friendsPrompt: "Amezwi la amabili atjho into efanako?",
    friendsTrue: "Amawele wamambala",
    friendsFalse: "Isiphiyo",
    rootTitle: "Ukugijima Kwempande",
    rootDesc: "Thola amezwi ama-3 avela empandeni le yakade",
    rootPrompt: "Impande le ikhule yaba mezwi amathathu wanje. Wathole.",
    rootProgress: (n) => n === 0 ? "Thola amezwi ama-3" : n === 3 ? "Woke amathathu atholakele!" : `${n}/3 atholakele`,
    shadeTitle: "Isilinganisi Samandla",
    shadeDesc: "Hlela amezwi ama-5 kusukela kobuthakathaka bekube kobunamandla khulu",
    shadePrompt: "Thinta amakarada ngokulandelana, obuthakathaka kuqala.",
    shadeMild: "Kuthakathaka",
    shadeStrong: "Kunamandla",
    shadeReveal: "Ukulandelana okulungileko",
    buildTitle: "Yakha Ilizwi",
    buildDesc: "Hlanganisa ilizwi ngesiqalo + impande + isijamiso",
    buildPrompt: "Yakha ilizwi elifanelana nesikhombisi",
    idiomTitle: "Isihlathululi Sezaga",
    idiomDesc: "Isithombe ngokwamezwi. Kanti sitjho ini ngamambala?",
    idiomPrompt: "Nange besingathatha isaga lesi ngokwamezwi aso... kanti sitjho ini ngamambala?",
    lensTitle: "Ilensi Yehlathululo",
    lensDesc: "Ilizwi linye, iinhlathululo ezine. Ngiyiphi efanelako?",
    lensPrompt: "Umutjho lo usebenzisa yiphi ihlathululo yelizwi leli?",
    artistTitle: "Umdwebi Womsuka",
    artistDesc: "Ukutjhugululwa kwempande yakade ngokwamezwi. Ilizwi lanje?",
    artistPrompt: "Ngiliphi ilizwi lanje elikhule empandeni le yakade?",
    catNotebook: "Ebhukwini lakho lamezwi",
    catOrigin: "Umsuka Nomlando",
    catPrecision: "Ukuqondisa Namezwi Adidekako",
    catStructure: "Isakhiwo Nehlathululo",
    exit: "Vala",
    quizPromptWord: "Ilizwi leli litjho ini?",
    quizPromptMeaning: "Ngiliphi ilizwi elifanelana nehlathululo le?",
    fillblankPrompt: "Khetha ilizwi elingekho",
    anagramPrompt: "Hlela amalembu",
    anagramHint: "Isikhombisi:",
    anagramSubmit: "Hlola",
    anagramReset: "Thoma butjha",
    speedReady: "Lungela",
    speedGo: "Thoma!",
    speedSeconds: (n) => n === 1 ? "Ilizwi elilodwa!" : `Amezwi ali-${n}!`,
    memoryFlipPrompt: "Fanisa ilizwi ngalinye nehlathululo yalo, phenya amakarada ama-2 ngesikhathi",
    memoryMoves: (n) => n === 1 ? "Ukudlala okukodwa" : `Ukudlala oku-${n}`,
    resultGreat: "Umsebenzi omuhle khulu!",
    resultGood: "Wenze kuhle",
    resultKeepGoing: "Ragela phambili uzilolonga",
    resultYouMissed: "Amezwi okufuze uwabuyekeze",
    resultPlayAgain: "Dlala godu",
    resultBackToGames: "Buyela emidlalweni",
    resultFinalScore: (s) => `Amaphuzu ali-${s}`,
    playNext: "Okulandelako",
    playFinish: "Qeda",
  },
  el: {
    menuTitle: "Παιχνίδια λέξεων",
    menuLede: "Ακόνισε το λεξιλόγιό σου · πέντε γρήγορες λειτουργίες",
    streakOne: "Σερί 1 ημέρας",
    streakMany: (n) => `Σερί ${n} ημερών`,
    bestEver: (n) => `Ρεκόρ: ${n}`,
    notEnoughWords: "Χρειάζεσαι λίγες ακόμη λέξεις πρώτα",
    notEnoughHint: "Αποθήκευσε 4 λέξεις στο τετράδιό σου και γύρνα πίσω.",
    goNotebook: "Άνοιξε το τετράδιό μου",
    comingSoon: "Σύντομα",
    quizTitle: "Κουίζ ορισμών",
    quizDesc: "Ταίριαξε τη λέξη με το νόημά της",
    fillblankTitle: "Συμπλήρωσε το κενό",
    fillblankDesc: "Βρες τη λέξη που λείπει στην πρόταση",
    memoryTitle: "Παιχνίδι μνήμης",
    memoryDesc: "Ταίριαξε κάθε λέξη με το νόημά της",
    anagramTitle: "Ανακάτεμα γραμμάτων",
    anagramDesc: "Ξεμπέρδεψε τη λέξη από τη βοήθεια",
    speedTitle: "Γρήγορος γύρος",
    speedDesc: "Πόσες λέξεις μπορείς να βρεις σε 60 δευτερόλεπτα;",
    twinTitle: "Παγίδα διδύμων",
    twinDesc: "Effect ή affect; Lay ή lie;",
    twinPrompt: "Διάλεξε τη σωστή λέξη",
    timeTitle: "Ταξιδιώτης του χρόνου",
    timeDesc: "Τι σήμαινε ΚΑΠΟΤΕ αυτή η λέξη;",
    timePrompt: "Πριν από αιώνες, αυτή η λέξη σήμαινε:",
    passportTitle: "Διαβατήριο λέξεων",
    passportDesc: "Μάντεψε πού γεννήθηκε η λέξη",
    passportPrompt: "Από ποια γλώσσα προήλθε αυτή η λέξη;",
    friendsTitle: "Ψεύτικοι φίλοι",
    friendsDesc: "Πραγματικό συγγενές ή διαγλωσσική παγίδα;",
    friendsPrompt: "Σημαίνουν αυτές οι δύο λέξεις το ίδιο πράγμα;",
    friendsTrue: "Πραγματικό δίδυμο",
    friendsFalse: "Παγίδα",
    rootTitle: "Κυνήγι ριζών",
    rootDesc: "Βρες τις 3 λέξεις από αυτή την αρχαία ρίζα",
    rootPrompt: "Αυτή η ρίζα γέννησε τρεις σύγχρονες λέξεις. Βρες τες.",
    rootProgress: (n) => n === 0 ? "Βρες 3 λέξεις" : n === 3 ? "Βρέθηκαν και οι τρεις!" : `${n}/3 βρέθηκαν`,
    shadeTitle: "Ρυθμιστικό έντασης",
    shadeDesc: "Βάλε 5 λέξεις σε σειρά από την πιο ήπια στην πιο έντονη",
    shadePrompt: "Πάτησε τις κάρτες με τη σειρά, από την πιο ήπια.",
    shadeMild: "Ήπια",
    shadeStrong: "Έντονη",
    shadeReveal: "Σωστή σειρά",
    buildTitle: "Φτιάξε λέξη",
    buildDesc: "Ένωσε μια λέξη από πρόθεμα + ρίζα + κατάληξη",
    buildPrompt: "Φτιάξε τη λέξη που ταιριάζει στο στοιχείο",
    idiomTitle: "Αποκωδικοποιητής ιδιωματισμών",
    idiomDesc: "Η κυριολεκτική σκηνή. Τι σημαίνει στ' αλήθεια;",
    idiomPrompt: "Αν παίρναμε αυτόν τον ιδιωματισμό κυριολεκτικά... τι σημαίνει στην πραγματικότητα;",
    lensTitle: "Φακός νοήματος",
    lensDesc: "Ίδια λέξη, τέσσερα νοήματα. Ποιο ταιριάζει;",
    lensPrompt: "Με ποια σημασία χρησιμοποιείται η λέξη εδώ;",
    artistTitle: "Καλλιτέχνης ετυμολογίας",
    artistDesc: "Κυριολεκτική μετάφραση μιας αρχαίας ρίζας. Σύγχρονη λέξη;",
    artistPrompt: "Ποια σύγχρονη λέξη προήλθε από αυτή την αρχαία ρίζα;",
    catNotebook: "Από το τετράδιό σου",
    catOrigin: "Προέλευση & Ιστορία",
    catPrecision: "Ακρίβεια & Παρόμοιες λέξεις",
    catStructure: "Δομή & Νόημα",
    exit: "Κλείσιμο",
    quizPromptWord: "Τι σημαίνει αυτή η λέξη;",
    quizPromptMeaning: "Ποια λέξη ταιριάζει σε αυτό το νόημα;",
    fillblankPrompt: "Διάλεξε τη λέξη που λείπει",
    anagramPrompt: "Ξεμπέρδεψε τα γράμματα",
    anagramHint: "Βοήθεια:",
    anagramSubmit: "Έλεγχος",
    anagramReset: "Επαναφορά",
    speedReady: "Ετοιμάσου",
    speedGo: "Πάμε!",
    speedSeconds: (n) => n === 1 ? "1 λέξη!" : `${n} λέξεις!`,
    memoryFlipPrompt: "Ταίριαξε κάθε λέξη με το νόημά της, γύρνα 2 κάρτες κάθε φορά",
    memoryMoves: (n) => n === 1 ? "1 κίνηση" : `${n} κινήσεις`,
    resultGreat: "Μπράβο!",
    resultGood: "Ωραία δουλειά",
    resultKeepGoing: "Συνέχισε την εξάσκηση",
    resultYouMissed: "Λέξεις για επανάληψη",
    resultPlayAgain: "Παίξε ξανά",
    resultBackToGames: "Πίσω στα παιχνίδια",
    resultFinalScore: (s) => `${s} πόντοι`,
    playNext: "Επόμενο",
    playFinish: "Τέλος",
  },
  ar: {
    menuTitle: "ألعاب الكلمات",
    menuLede: "اشحذ مفرداتك · خمسة أوضاع سريعة",
    streakOne: "يوم واحد متواصل",
    streakMany: (n) => `${n} أيام متواصلة`,
    bestEver: (n) => `الأفضل: ${n}`,
    notEnoughWords: "أنت بحاجة لمزيد من الكلمات أولاً",
    notEnoughHint: "احفظ 4 كلمات في دفترك ثم عُد.",
    goNotebook: "افتح دفتري",
    comingSoon: "قريباً",
    quizTitle: "اختبار التعريفات",
    quizDesc: "اختر المعنى الصحيح للكلمة",
    fillblankTitle: "املأ الفراغ",
    fillblankDesc: "اعثر على الكلمة المفقودة في الجملة",
    memoryTitle: "لعبة الذاكرة",
    memoryDesc: "اقرن كل كلمة بمعناها",
    anagramTitle: "ترتيب الحروف",
    anagramDesc: "رتب الحروف من خلال التلميح",
    speedTitle: "الجولة السريعة",
    speedDesc: "كم كلمة تعرف خلال 60 ثانية؟",
    twinTitle: "فخ التوائم",
    twinDesc: "كلمتان متشابهتان: أيهما الصواب؟",
    twinPrompt: "اختر الكلمة المناسبة",
    timeTitle: "السفر عبر الزمن",
    timeDesc: "ماذا كانت هذه الكلمة تعني قبل قرون؟",
    timePrompt: "قبل قرون، كانت هذه الكلمة تعني:",
    passportTitle: "جواز سفر الكلمات",
    passportDesc: "خمن من أي لغة جاءت الكلمة",
    passportPrompt: "من أي لغة جاءت هذه الكلمة؟",
    friendsTitle: "أصدقاء كاذبون",
    friendsDesc: "تطابق حقيقي أم فخ بين اللغات؟",
    friendsPrompt: "هل الكلمتان تعنيان نفس الشيء؟",
    friendsTrue: "توأم حقيقي",
    friendsFalse: "فخ",
    rootTitle: "صيد الجذور",
    rootDesc: "اعثر على ٣ كلمات من جذر واحد",
    rootPrompt: "هذا الجذر أنجب ثلاث كلمات حديثة. اعثر عليها.",
    rootProgress: (n) => n === 0 ? "اعثر على ٣ كلمات" : n === 3 ? "وجدت الثلاثة!" : `${n}/3`,
    shadeTitle: "منزلق الشدة",
    shadeDesc: "رتب ٥ كلمات من اللطيف إلى الأقوى",
    shadePrompt: "اضغط البطاقات بالترتيب من اللطيف",
    shadeMild: "لطيف",
    shadeStrong: "شديد",
    shadeReveal: "الترتيب الصحيح",
    buildTitle: "ابنِ كلمة",
    buildDesc: "ركّب كلمة من بادئة وجذر ولاحقة",
    buildPrompt: "ابنِ الكلمة المطابقة للتلميح",
    idiomTitle: "فك التعابير",
    idiomDesc: "المشهد الحرفي. ما المعنى الحقيقي؟",
    idiomPrompt: "إذا أخذنا التعبير حرفياً، ماذا يعني فعلاً؟",
    lensTitle: "عدسة المعنى",
    lensDesc: "نفس الكلمة، أربع معاني. أيها يناسب؟",
    lensPrompt: "بأي معنى تستخدم الكلمة هنا؟",
    artistTitle: "فنان الاشتقاق",
    artistDesc: "ترجمة حرفية لجذر قديم. الكلمة الحديثة؟",
    artistPrompt: "أي كلمة حديثة نمت من هذا الجذر القديم؟",
    catNotebook: "من دفترك",
    catOrigin: "الأصل والتاريخ",
    catPrecision: "الدقة في الكلمات",
    catStructure: "البنية والمعنى",
    exit: "إغلاق",
    quizPromptWord: "ما معنى هذه الكلمة؟",
    quizPromptMeaning: "أي كلمة تطابق هذا المعنى؟",
    fillblankPrompt: "اختر الكلمة المفقودة",
    anagramPrompt: "رتب الحروف",
    anagramHint: "تلميح:",
    anagramSubmit: "تحقق",
    anagramReset: "إعادة",
    speedReady: "استعد",
    speedGo: "هيا!",
    speedSeconds: (n) => `${n} كلمة!`,
    memoryFlipPrompt: "اربط كل كلمة بمعناها, اقلب بطاقتين في كل مرة",
    memoryMoves: (n) => `${n} حركة`,
    resultGreat: "أحسنت!",
    resultGood: "عمل جيد",
    resultKeepGoing: "استمر بالتمرين",
    resultYouMissed: "كلمات للمراجعة",
    resultPlayAgain: "العب مرة أخرى",
    resultBackToGames: "العودة للألعاب",
    resultFinalScore: (s) => `${s} نقطة`,
    playNext: "التالي",
    playFinish: "إنهاء",
  },
  ru: {
    menuTitle: "Игры со словами",
    menuLede: "Отточи словарный запас · пять быстрых режимов",
    streakOne: "1 день подряд",
    streakMany: (n) => `${n} дней подряд`,
    bestEver: (n) => `Рекорд: ${n}`,
    notEnoughWords: "Сначала нужно больше слов",
    notEnoughHint: "Сохрани 4 слова в тетрадь и возвращайся.",
    goNotebook: "Открыть тетрадь",
    comingSoon: "Скоро",
    quizTitle: "Викторина определений",
    quizDesc: "Подбери слово к значению",
    fillblankTitle: "Заполни пропуск",
    fillblankDesc: "Найди пропущенное слово в предложении",
    memoryTitle: "Игра памяти",
    memoryDesc: "Сопоставь каждое слово с значением",
    anagramTitle: "Анаграмма",
    anagramDesc: "Собери слово по подсказке",
    speedTitle: "Спринт",
    speedDesc: "Сколько слов узнаешь за 60 секунд?",
    twinTitle: "Двойная ловушка",
    twinDesc: "Слова-близнецы: какое верное?",
    twinPrompt: "Выбери правильное слово",
    timeTitle: "Машина времени",
    timeDesc: "Что это слово значило раньше?",
    timePrompt: "Когда-то это слово значило:",
    passportTitle: "Паспорт слова",
    passportDesc: "Угадай язык происхождения слова",
    passportPrompt: "Из какого языка пришло это слово?",
    friendsTitle: "Ложные друзья",
    friendsDesc: "Настоящее родство или языковая ловушка?",
    friendsPrompt: "Эти два слова значат одно и то же?",
    friendsTrue: "Настоящий брат",
    friendsFalse: "Ловушка",
    rootTitle: "Охота за корнями",
    rootDesc: "Найди 3 слова с одним корнем",
    rootPrompt: "От этого корня выросли три современных слова. Найди их.",
    rootProgress: (n) => n === 0 ? "Найди 3 слова" : n === 3 ? "Все три!" : `${n}/3`,
    shadeTitle: "Шкала оттенков",
    shadeDesc: "Расположи 5 слов от слабого к сильному",
    shadePrompt: "Нажимай карточки по порядку, от слабого",
    shadeMild: "Мягко",
    shadeStrong: "Сильно",
    shadeReveal: "Правильный порядок",
    buildTitle: "Собери слово",
    buildDesc: "Собери слово из приставки, корня и суффикса",
    buildPrompt: "Собери слово, подходящее к подсказке",
    idiomTitle: "Декодер идиом",
    idiomDesc: "Буквальная сцена. Что значит на самом деле?",
    idiomPrompt: "Если понимать идиому буквально, что она значит?",
    lensTitle: "Линза смысла",
    lensDesc: "Одно слово, четыре смысла. Какой подходит?",
    lensPrompt: "В каком значении использовано слово здесь?",
    artistTitle: "Этимолог-художник",
    artistDesc: "Буквальный перевод древнего корня. Современное слово?",
    artistPrompt: "Какое современное слово выросло из этого корня?",
    catNotebook: "Из твоего блокнота",
    catOrigin: "Происхождение и история",
    catPrecision: "Точность в словах",
    catStructure: "Структура и смысл",
    exit: "Закрыть",
    quizPromptWord: "Что означает это слово?",
    quizPromptMeaning: "Какое слово подходит?",
    fillblankPrompt: "Выбери пропущенное слово",
    anagramPrompt: "Собери буквы",
    anagramHint: "Подсказка:",
    anagramSubmit: "Проверить",
    anagramReset: "Сброс",
    speedReady: "Готов?",
    speedGo: "Старт!",
    speedSeconds: (n) => `${n} слов!`,
    memoryFlipPrompt: "Сопоставь слово с значением, переворачивай по 2 карты",
    memoryMoves: (n) => `${n} ходов`,
    resultGreat: "Отлично!",
    resultGood: "Хорошо",
    resultKeepGoing: "Продолжаем тренировку",
    resultYouMissed: "Слова для повторения",
    resultPlayAgain: "Ещё раз",
    resultBackToGames: "К играм",
    resultFinalScore: (s) => `${s} очков`,
    playNext: "Далее",
    playFinish: "Готово",
  },
  es: {
    menuTitle: "Juegos de Palabras",
    menuLede: "Afila tu vocabulario · cinco modos rápidos",
    streakOne: "1 día seguido",
    streakMany: (n) => `${n} días seguidos`,
    bestEver: (n) => `Récord: ${n}`,
    notEnoughWords: "Necesitas más palabras primero",
    notEnoughHint: "Guarda 4 palabras en tu cuaderno y vuelve.",
    goNotebook: "Abrir mi cuaderno",
    comingSoon: "Próximamente",
    quizTitle: "Quiz de Definiciones",
    quizDesc: "Empareja la palabra con su significado",
    fillblankTitle: "Completa la Frase",
    fillblankDesc: "Encuentra la palabra que falta",
    memoryTitle: "Memoria",
    memoryDesc: "Empareja cada palabra con su significado",
    anagramTitle: "Anagramas",
    anagramDesc: "Ordena las letras con la pista",
    speedTitle: "Ronda Rápida",
    speedDesc: "¿Cuántas palabras en 60 segundos?",
    twinTitle: "Trampa Gemela",
    twinDesc: "Palabras casi gemelas: ¿cuál es la correcta?",
    twinPrompt: "Elige la palabra correcta",
    timeTitle: "Viajero del Tiempo",
    timeDesc: "¿Qué significaba esta palabra hace siglos?",
    timePrompt: "Hace siglos, esta palabra significaba:",
    passportTitle: "Pasaporte de Palabras",
    passportDesc: "Adivina de qué idioma nació la palabra",
    passportPrompt: "¿De qué idioma viene esta palabra?",
    friendsTitle: "Falsos Amigos",
    friendsDesc: "¿Cognado real o trampa entre lenguas?",
    friendsPrompt: "¿Estas dos palabras significan lo mismo?",
    friendsTrue: "Gemelo real",
    friendsFalse: "Trampa",
    rootTitle: "Caza de Raíces",
    rootDesc: "Encuentra 3 palabras de la misma raíz",
    rootPrompt: "Esta raíz dio tres palabras modernas. Encuéntralas.",
    rootProgress: (n) => n === 0 ? "Encuentra 3" : n === 3 ? "¡Las tres!" : `${n}/3`,
    shadeTitle: "Escala de Intensidad",
    shadeDesc: "Ordena 5 palabras de suave a intensa",
    shadePrompt: "Toca las cartas en orden, de la más suave",
    shadeMild: "Suave",
    shadeStrong: "Intenso",
    shadeReveal: "Orden correcto",
    buildTitle: "Construye una Palabra",
    buildDesc: "Arma una palabra con prefijo, raíz y sufijo",
    buildPrompt: "Construye la palabra que coincide con la pista",
    idiomTitle: "Decodificador de Modismos",
    idiomDesc: "La escena literal. ¿Qué significa de verdad?",
    idiomPrompt: "Si tomamos el modismo al pie de la letra, ¿qué significa?",
    lensTitle: "Lente de Significado",
    lensDesc: "Misma palabra, cuatro sentidos. ¿Cuál encaja?",
    lensPrompt: "¿En qué sentido se usa la palabra aquí?",
    artistTitle: "Artista Etimológico",
    artistDesc: "Traducción literal de una raíz antigua. ¿Palabra moderna?",
    artistPrompt: "¿Qué palabra moderna nació de esta raíz antigua?",
    catNotebook: "De tu cuaderno",
    catOrigin: "Origen e Historia",
    catPrecision: "Precisión y Trampas",
    catStructure: "Estructura y Sentido",
    exit: "Cerrar",
    quizPromptWord: "¿Qué significa esta palabra?",
    quizPromptMeaning: "¿Qué palabra encaja?",
    fillblankPrompt: "Elige la palabra que falta",
    anagramPrompt: "Ordena las letras",
    anagramHint: "Pista:",
    anagramSubmit: "Comprobar",
    anagramReset: "Reiniciar",
    speedReady: "Prepárate",
    speedGo: "¡Ya!",
    speedSeconds: (n) => `¡${n} palabras!`,
    memoryFlipPrompt: "Empareja cada palabra con su significado, voltea 2 cartas",
    memoryMoves: (n) => `${n} movimientos`,
    resultGreat: "¡Muy bien!",
    resultGood: "Buen trabajo",
    resultKeepGoing: "Sigue practicando",
    resultYouMissed: "Palabras para repasar",
    resultPlayAgain: "Jugar de nuevo",
    resultBackToGames: "Volver a juegos",
    resultFinalScore: (s) => `${s} puntos`,
    playNext: "Siguiente",
    playFinish: "Terminar",
  },
  pt: {
    menuTitle: "Jogos de Palavras",
    menuLede: "Afie seu vocabulário · cinco modos rápidos",
    streakOne: "1 dia seguido",
    streakMany: (n) => `${n} dias seguidos`,
    bestEver: (n) => `Recorde: ${n}`,
    notEnoughWords: "Você precisa de mais palavras primeiro",
    notEnoughHint: "Salve 4 palavras no caderno e volte.",
    goNotebook: "Abrir caderno",
    comingSoon: "Em breve",
    quizTitle: "Quiz de Definições",
    quizDesc: "Combine a palavra ao significado",
    fillblankTitle: "Complete a Frase",
    fillblankDesc: "Encontre a palavra que falta",
    memoryTitle: "Memória",
    memoryDesc: "Combine cada palavra ao significado",
    anagramTitle: "Anagramas",
    anagramDesc: "Ordene as letras com a dica",
    speedTitle: "Rodada Rápida",
    speedDesc: "Quantas palavras em 60 segundos?",
    twinTitle: "Armadilha Gêmea",
    twinDesc: "Palavras quase iguais: qual é a certa?",
    twinPrompt: "Escolha a palavra certa",
    timeTitle: "Viajante do Tempo",
    timeDesc: "O que essa palavra significava há séculos?",
    timePrompt: "Há séculos, esta palavra significava:",
    passportTitle: "Passaporte de Palavras",
    passportDesc: "Adivinhe de que idioma nasceu a palavra",
    passportPrompt: "De que idioma veio essa palavra?",
    friendsTitle: "Falsos Amigos",
    friendsDesc: "Cognato real ou armadilha entre línguas?",
    friendsPrompt: "Essas duas palavras significam o mesmo?",
    friendsTrue: "Gêmeo real",
    friendsFalse: "Armadilha",
    rootTitle: "Caça às Raízes",
    rootDesc: "Encontre 3 palavras da mesma raiz",
    rootPrompt: "Esta raiz deu três palavras modernas. Encontre-as.",
    rootProgress: (n) => n === 0 ? "Encontre 3" : n === 3 ? "Todas as três!" : `${n}/3`,
    shadeTitle: "Escala de Intensidade",
    shadeDesc: "Ordene 5 palavras de suave a intensa",
    shadePrompt: "Toque as cartas em ordem, da mais suave",
    shadeMild: "Suave",
    shadeStrong: "Intenso",
    shadeReveal: "Ordem correta",
    buildTitle: "Construa uma Palavra",
    buildDesc: "Monte uma palavra com prefixo, raiz e sufixo",
    buildPrompt: "Construa a palavra que combina com a pista",
    idiomTitle: "Decodificador de Expressões",
    idiomDesc: "A cena literal. O que realmente significa?",
    idiomPrompt: "Se levarmos a expressão ao pé da letra, o que ela quer dizer?",
    lensTitle: "Lente de Significado",
    lensDesc: "Mesma palavra, quatro sentidos. Qual cabe?",
    lensPrompt: "Em que sentido a palavra é usada aqui?",
    artistTitle: "Artista da Etimologia",
    artistDesc: "Tradução literal de uma raiz antiga. Palavra moderna?",
    artistPrompt: "Que palavra moderna nasceu desta raiz antiga?",
    catNotebook: "Do seu caderno",
    catOrigin: "Origem e História",
    catPrecision: "Precisão e Armadilhas",
    catStructure: "Estrutura e Sentido",
    exit: "Fechar",
    quizPromptWord: "O que esta palavra significa?",
    quizPromptMeaning: "Qual palavra encaixa?",
    fillblankPrompt: "Escolha a palavra que falta",
    anagramPrompt: "Ordene as letras",
    anagramHint: "Dica:",
    anagramSubmit: "Conferir",
    anagramReset: "Reiniciar",
    speedReady: "Prepare-se",
    speedGo: "Vai!",
    speedSeconds: (n) => `${n} palavras!`,
    memoryFlipPrompt: "Combine cada palavra ao significado, vire 2 cartas",
    memoryMoves: (n) => `${n} jogadas`,
    resultGreat: "Ótimo!",
    resultGood: "Bom trabalho",
    resultKeepGoing: "Continue praticando",
    resultYouMissed: "Palavras para revisar",
    resultPlayAgain: "Jogar de novo",
    resultBackToGames: "Voltar aos jogos",
    resultFinalScore: (s) => `${s} pontos`,
    playNext: "Próxima",
    playFinish: "Terminar",
  },
  fr: {
    menuTitle: "Jeux de Mots",
    menuLede: "Affûtez votre vocabulaire · cinq modes rapides",
    streakOne: "1 jour d'affilée",
    streakMany: (n) => `${n} jours d'affilée`,
    bestEver: (n) => `Record : ${n}`,
    notEnoughWords: "Il vous faut d'abord plus de mots",
    notEnoughHint: "Enregistrez 4 mots dans votre carnet et revenez.",
    goNotebook: "Ouvrir mon carnet",
    comingSoon: "Bientôt",
    quizTitle: "Quiz de Définitions",
    quizDesc: "Associez le mot à son sens",
    fillblankTitle: "Complétez la Phrase",
    fillblankDesc: "Trouvez le mot manquant",
    memoryTitle: "Mémoire",
    memoryDesc: "Associez chaque mot à son sens",
    anagramTitle: "Anagrammes",
    anagramDesc: "Remettez les lettres dans l'ordre",
    speedTitle: "Manche Éclair",
    speedDesc: "Combien de mots en 60 secondes ?",
    twinTitle: "Piège Jumeau",
    twinDesc: "Deux mots presque identiques. Lequel ?",
    twinPrompt: "Choisis le bon mot",
    timeTitle: "Voyageur du Temps",
    timeDesc: "Que voulait dire ce mot autrefois ?",
    timePrompt: "Autrefois, ce mot signifiait :",
    passportTitle: "Passeport des Mots",
    passportDesc: "Devine la langue d'origine du mot",
    passportPrompt: "De quelle langue vient ce mot ?",
    friendsTitle: "Faux Amis",
    friendsDesc: "Vrai cognat ou piège entre langues ?",
    friendsPrompt: "Ces deux mots veulent-ils dire la même chose ?",
    friendsTrue: "Vrai jumeau",
    friendsFalse: "Piège",
    rootTitle: "Chasse aux Racines",
    rootDesc: "Trouve 3 mots issus de la même racine",
    rootPrompt: "Cette racine a donné trois mots modernes. Trouve-les.",
    rootProgress: (n) => n === 0 ? "Trouve 3 mots" : n === 3 ? "Les trois !" : `${n}/3`,
    shadeTitle: "Curseur d'Intensité",
    shadeDesc: "Range 5 mots du plus doux au plus intense",
    shadePrompt: "Touche les cartes dans l'ordre, du plus doux",
    shadeMild: "Doux",
    shadeStrong: "Intense",
    shadeReveal: "Bon ordre",
    buildTitle: "Construis un Mot",
    buildDesc: "Assemble un mot avec préfixe, racine et suffixe",
    buildPrompt: "Construis le mot qui correspond à l'indice",
    idiomTitle: "Décodeur d'Expressions",
    idiomDesc: "La scène littérale. Que veut dire l'expression ?",
    idiomPrompt: "Si on prend l'expression au pied de la lettre, que veut-elle dire ?",
    lensTitle: "Lentille de Sens",
    lensDesc: "Même mot, quatre sens. Lequel convient ?",
    lensPrompt: "Dans quel sens le mot est-il utilisé ici ?",
    artistTitle: "Artiste d'Étymologie",
    artistDesc: "Traduction littérale d'une racine ancienne. Mot moderne ?",
    artistPrompt: "Quel mot moderne est né de cette racine ancienne ?",
    catNotebook: "Depuis ton cahier",
    catOrigin: "Origine et Histoire",
    catPrecision: "Précision et Pièges",
    catStructure: "Structure et Sens",
    exit: "Fermer",
    quizPromptWord: "Que signifie ce mot ?",
    quizPromptMeaning: "Quel mot convient ?",
    fillblankPrompt: "Choisissez le mot manquant",
    anagramPrompt: "Remettez les lettres",
    anagramHint: "Indice :",
    anagramSubmit: "Vérifier",
    anagramReset: "Réinitialiser",
    speedReady: "Prêt ?",
    speedGo: "Go !",
    speedSeconds: (n) => `${n} mots !`,
    memoryFlipPrompt: "Associez chaque mot à son sens, retournez 2 cartes",
    memoryMoves: (n) => `${n} coups`,
    resultGreat: "Excellent !",
    resultGood: "Bien joué",
    resultKeepGoing: "Continuez à pratiquer",
    resultYouMissed: "Mots à revoir",
    resultPlayAgain: "Rejouer",
    resultBackToGames: "Retour aux jeux",
    resultFinalScore: (s) => `${s} points`,
    playNext: "Suivant",
    playFinish: "Terminer",
  },
  de: {
    menuTitle: "Wortspiele",
    menuLede: "Schärfe deinen Wortschatz · fünf schnelle Modi",
    streakOne: "1 Tag in Folge",
    streakMany: (n) => `${n} Tage in Folge`,
    bestEver: (n) => `Bestwert: ${n}`,
    notEnoughWords: "Du brauchst erst ein paar Wörter mehr",
    notEnoughHint: "Speichere 4 Wörter im Notizbuch und komm zurück.",
    goNotebook: "Notizbuch öffnen",
    comingSoon: "Bald",
    quizTitle: "Definitions-Quiz",
    quizDesc: "Verbinde Wort mit Bedeutung",
    fillblankTitle: "Lücke füllen",
    fillblankDesc: "Finde das fehlende Wort",
    memoryTitle: "Memory",
    memoryDesc: "Verbinde jedes Wort mit seiner Bedeutung",
    anagramTitle: "Buchstaben-Scramble",
    anagramDesc: "Ordne die Buchstaben mit dem Hinweis",
    speedTitle: "Speed-Runde",
    speedDesc: "Wie viele Wörter in 60 Sekunden?",
    twinTitle: "Zwillingsfalle",
    twinDesc: "Zwei fast gleiche Wörter. Welches ist richtig?",
    twinPrompt: "Wähle das richtige Wort",
    timeTitle: "Zeitreisender",
    timeDesc: "Was bedeutete dieses Wort einst?",
    timePrompt: "Vor Jahrhunderten bedeutete dieses Wort:",
    passportTitle: "Wort-Pass",
    passportDesc: "Errate die Ursprungssprache des Wortes",
    passportPrompt: "Aus welcher Sprache stammt dieses Wort?",
    friendsTitle: "Falsche Freunde",
    friendsDesc: "Echter Verwandter oder Sprachfalle?",
    friendsPrompt: "Bedeuten diese zwei Wörter dasselbe?",
    friendsTrue: "Echter Zwilling",
    friendsFalse: "Falle",
    rootTitle: "Wurzeljagd",
    rootDesc: "Finde 3 Wörter aus derselben Wurzel",
    rootPrompt: "Diese Wurzel gab drei moderne Wörter. Finde sie.",
    rootProgress: (n) => n === 0 ? "Finde 3" : n === 3 ? "Alle drei!" : `${n}/3`,
    shadeTitle: "Intensitätsskala",
    shadeDesc: "Sortiere 5 Wörter von mild zu stark",
    shadePrompt: "Tippe die Karten in der richtigen Reihenfolge",
    shadeMild: "Mild",
    shadeStrong: "Intensiv",
    shadeReveal: "Richtige Reihenfolge",
    buildTitle: "Wort-Baukasten",
    buildDesc: "Setze ein Wort aus Vorsilbe, Stamm und Endung zusammen",
    buildPrompt: "Baue das Wort, das zum Hinweis passt",
    idiomTitle: "Redewendungs-Decoder",
    idiomDesc: "Die wörtliche Szene. Was meint sie wirklich?",
    idiomPrompt: "Wörtlich genommen, was bedeutet die Redewendung wirklich?",
    lensTitle: "Bedeutungslinse",
    lensDesc: "Selbes Wort, vier Bedeutungen. Welche passt?",
    lensPrompt: "In welcher Bedeutung wird das Wort hier benutzt?",
    artistTitle: "Etymologie-Künstler",
    artistDesc: "Wörtliche Übersetzung einer alten Wurzel. Modernes Wort?",
    artistPrompt: "Welches moderne Wort ist aus dieser alten Wurzel gewachsen?",
    catNotebook: "Aus deinem Heft",
    catOrigin: "Ursprung und Geschichte",
    catPrecision: "Präzision und Fallen",
    catStructure: "Struktur und Sinn",
    exit: "Schließen",
    quizPromptWord: "Was bedeutet dieses Wort?",
    quizPromptMeaning: "Welches Wort passt?",
    fillblankPrompt: "Wähle das fehlende Wort",
    anagramPrompt: "Ordne die Buchstaben",
    anagramHint: "Hinweis:",
    anagramSubmit: "Prüfen",
    anagramReset: "Zurücksetzen",
    speedReady: "Bereit?",
    speedGo: "Los!",
    speedSeconds: (n) => `${n} Wörter!`,
    memoryFlipPrompt: "Verbinde Wort mit Bedeutung, dreh 2 Karten",
    memoryMoves: (n) => `${n} Züge`,
    resultGreat: "Klasse!",
    resultGood: "Gut gemacht",
    resultKeepGoing: "Weiter üben",
    resultYouMissed: "Wörter zum Wiederholen",
    resultPlayAgain: "Nochmal spielen",
    resultBackToGames: "Zurück zu den Spielen",
    resultFinalScore: (s) => `${s} Punkte`,
    playNext: "Weiter",
    playFinish: "Fertig",
  },
  cs: {
    menuTitle: "Slovní hry",
    menuLede: "Vybrus si slovní zásobu · pět rychlých módů",
    streakOne: "1 den v řadě",
    streakMany: (n) => `${n} dní v řadě`,
    bestEver: (n) => `Rekord: ${n}`,
    notEnoughWords: "Nejdřív budeš potřebovat víc slov",
    notEnoughHint: "Ulož si 4 slova do sešitu a vrať se.",
    goNotebook: "Otevřít sešit",
    comingSoon: "Brzy",
    quizTitle: "Kvíz definic",
    quizDesc: "Spoj slovo s jeho významem",
    fillblankTitle: "Doplň větu",
    fillblankDesc: "Najdi chybějící slovo",
    memoryTitle: "Pexeso",
    memoryDesc: "Spáruj každé slovo s významem",
    anagramTitle: "Přesmyčky",
    anagramDesc: "Sestav slovo podle nápovědy",
    speedTitle: "Rychlé kolo",
    speedDesc: "Kolik slov za 60 sekund?",
    twinTitle: "Dvojitá past",
    twinDesc: "Skoro stejná slova. Které je správné?",
    twinPrompt: "Vyber správné slovo",
    timeTitle: "Cestovatel časem",
    timeDesc: "Co to slovo znamenalo před staletími?",
    timePrompt: "Před staletími toto slovo znamenalo:",
    passportTitle: "Pas slov",
    passportDesc: "Uhodni jazyk původu slova",
    passportPrompt: "Z jakého jazyka pochází toto slovo?",
    friendsTitle: "Falešní přátelé",
    friendsDesc: "Skutečný příbuzný nebo jazyková past?",
    friendsPrompt: "Znamenají tato dvě slova totéž?",
    friendsTrue: "Skutečné dvojče",
    friendsFalse: "Past",
    rootTitle: "Hon na kořeny",
    rootDesc: "Najdi 3 slova ze stejného kořene",
    rootPrompt: "Tento kořen dal tři moderní slova. Najdi je.",
    rootProgress: (n) => n === 0 ? "Najdi 3" : n === 3 ? "Všechna tři!" : `${n}/3`,
    shadeTitle: "Stupnice intenzity",
    shadeDesc: "Seřaď 5 slov od mírného po silné",
    shadePrompt: "Klepej na karty v pořadí, od nejmírnějšího",
    shadeMild: "Mírné",
    shadeStrong: "Silné",
    shadeReveal: "Správné pořadí",
    buildTitle: "Postav slovo",
    buildDesc: "Slož slovo z předpony, kořene a přípony",
    buildPrompt: "Postav slovo odpovídající nápovědě",
    idiomTitle: "Dekodér frází",
    idiomDesc: "Doslovná scéna. Co to skutečně znamená?",
    idiomPrompt: "Kdybychom vzali frázi doslova, co skutečně znamená?",
    lensTitle: "Čočka významu",
    lensDesc: "Stejné slovo, čtyři významy. Který sedí?",
    lensPrompt: "V jakém významu je slovo použito zde?",
    artistTitle: "Etymologický umělec",
    artistDesc: "Doslovný překlad starého kořene. Moderní slovo?",
    artistPrompt: "Jaké moderní slovo vyrostlo z tohoto starého kořene?",
    catNotebook: "Z tvého sešitu",
    catOrigin: "Původ a historie",
    catPrecision: "Přesnost a pasti",
    catStructure: "Stavba a význam",
    exit: "Zavřít",
    quizPromptWord: "Co znamená toto slovo?",
    quizPromptMeaning: "Které slovo sedí?",
    fillblankPrompt: "Vyber chybějící slovo",
    anagramPrompt: "Seřaď písmena",
    anagramHint: "Nápověda:",
    anagramSubmit: "Zkontrolovat",
    anagramReset: "Reset",
    speedReady: "Připraven?",
    speedGo: "Start!",
    speedSeconds: (n) => `${n} slov!`,
    memoryFlipPrompt: "Spáruj slovo s významem, otoč 2 karty",
    memoryMoves: (n) => `${n} tahů`,
    resultGreat: "Skvělé!",
    resultGood: "Hezky",
    resultKeepGoing: "Trénuj dál",
    resultYouMissed: "Slova k opakování",
    resultPlayAgain: "Hrát znovu",
    resultBackToGames: "Zpět ke hrám",
    resultFinalScore: (s) => `${s} bodů`,
    playNext: "Další",
    playFinish: "Dokončit",
  },
  sk: {
    menuTitle: "Slovné hry",
    menuLede: "Vybrús si slovnú zásobu · päť rýchlych módov",
    streakOne: "1 deň v rade",
    streakMany: (n) => `${n} dní v rade`,
    bestEver: (n) => `Rekord: ${n}`,
    notEnoughWords: "Najprv budeš potrebovať viac slov",
    notEnoughHint: "Ulož si 4 slová do zošita a vráť sa.",
    goNotebook: "Otvoriť zošit",
    comingSoon: "Čoskoro",
    quizTitle: "Kvíz definícií",
    quizDesc: "Spoj slovo s jeho významom",
    fillblankTitle: "Doplň vetu",
    fillblankDesc: "Nájdi chýbajúce slovo",
    memoryTitle: "Pexeso",
    memoryDesc: "Spáruj každé slovo s významom",
    anagramTitle: "Presmyčky",
    anagramDesc: "Zostav slovo podľa pomôcky",
    speedTitle: "Rýchle kolo",
    speedDesc: "Koľko slov za 60 sekúnd?",
    twinTitle: "Dvojitá pasca",
    twinDesc: "Takmer rovnaké slová. Ktoré je správne?",
    twinPrompt: "Vyber správne slovo",
    timeTitle: "Cestovateľ časom",
    timeDesc: "Čo toto slovo znamenalo pred storočiami?",
    timePrompt: "Pred storočiami toto slovo znamenalo:",
    passportTitle: "Pas slov",
    passportDesc: "Uhádni jazyk pôvodu slova",
    passportPrompt: "Z akého jazyka pochádza toto slovo?",
    friendsTitle: "Falošní priatelia",
    friendsDesc: "Skutočný príbuzný alebo jazyková pasca?",
    friendsPrompt: "Znamenajú tieto dve slová to isté?",
    friendsTrue: "Skutočné dvojča",
    friendsFalse: "Pasca",
    rootTitle: "Lov koreňov",
    rootDesc: "Nájdi 3 slová z toho istého koreňa",
    rootPrompt: "Tento koreň dal tri moderné slová. Nájdi ich.",
    rootProgress: (n) => n === 0 ? "Nájdi 3" : n === 3 ? "Všetky tri!" : `${n}/3`,
    shadeTitle: "Stupnica intenzity",
    shadeDesc: "Zoraď 5 slov od jemného po silné",
    shadePrompt: "Klepkaj na karty v poradí, od najjemnejšieho",
    shadeMild: "Jemné",
    shadeStrong: "Silné",
    shadeReveal: "Správne poradie",
    buildTitle: "Postav slovo",
    buildDesc: "Zlož slovo z predpony, koreňa a prípony",
    buildPrompt: "Postav slovo zodpovedajúce nápovede",
    idiomTitle: "Dekodér fráz",
    idiomDesc: "Doslovná scéna. Čo to skutočne znamená?",
    idiomPrompt: "Keby sme vzali frázu doslova, čo skutočne znamená?",
    lensTitle: "Šošovka významu",
    lensDesc: "To isté slovo, štyri významy. Ktorý sedí?",
    lensPrompt: "V akom význame je slovo použité tu?",
    artistTitle: "Etymologický umelec",
    artistDesc: "Doslovný preklad starého koreňa. Moderné slovo?",
    artistPrompt: "Aké moderné slovo vyrástlo z tohto starého koreňa?",
    catNotebook: "Z tvojho zošita",
    catOrigin: "Pôvod a história",
    catPrecision: "Presnosť a pasce",
    catStructure: "Stavba a význam",
    exit: "Zavrieť",
    quizPromptWord: "Čo znamená toto slovo?",
    quizPromptMeaning: "Ktoré slovo sedí?",
    fillblankPrompt: "Vyber chýbajúce slovo",
    anagramPrompt: "Usporiadaj písmená",
    anagramHint: "Pomôcka:",
    anagramSubmit: "Skontrolovať",
    anagramReset: "Reset",
    speedReady: "Pripravený?",
    speedGo: "Štart!",
    speedSeconds: (n) => `${n} slov!`,
    memoryFlipPrompt: "Spáruj slovo s významom, otoč 2 karty",
    memoryMoves: (n) => `${n} ťahov`,
    resultGreat: "Skvelé!",
    resultGood: "Pekne",
    resultKeepGoing: "Trénuj ďalej",
    resultYouMissed: "Slová na opakovanie",
    resultPlayAgain: "Hrať znova",
    resultBackToGames: "Späť ku hrám",
    resultFinalScore: (s) => `${s} bodov`,
    playNext: "Ďalej",
    playFinish: "Dokončiť",
  },
  hi: {
    menuTitle: "शब्द खेल",
    menuLede: "अपनी शब्दावली पैनी करें · पाँच तेज़ खेल",
    streakOne: "1 दिन का सिलसिला",
    streakMany: (n) => `${n} दिनों का सिलसिला`,
    bestEver: (n) => `सर्वश्रेष्ठ: ${n}`,
    notEnoughWords: "पहले कुछ और शब्द चाहिए",
    notEnoughHint: "अपनी नोटबुक में 4 शब्द सहेजें और वापस आएँ।",
    goNotebook: "मेरी नोटबुक खोलें",
    comingSoon: "जल्द",
    quizTitle: "परिभाषा क्विज़",
    quizDesc: "शब्द को उसके अर्थ से मिलाएँ",
    fillblankTitle: "ख़ाली भरें",
    fillblankDesc: "वाक्य में लापता शब्द ढूँढें",
    memoryTitle: "मेमोरी मैच",
    memoryDesc: "हर शब्द को उसके अर्थ से जोड़ें",
    anagramTitle: "अक्षर पहेली",
    anagramDesc: "संकेत से शब्द बनाएँ",
    speedTitle: "तेज़ राउंड",
    speedDesc: "60 सेकंड में कितने शब्द?",
    twinTitle: "जुड़वां जाल",
    twinDesc: "लगभग समान शब्द. कौन सा सही है?",
    twinPrompt: "सही शब्द चुनें",
    timeTitle: "समय यात्री",
    timeDesc: "सदियों पहले इस शब्द का क्या मतलब था?",
    timePrompt: "सदियों पहले इस शब्द का मतलब था:",
    passportTitle: "शब्द पासपोर्ट",
    passportDesc: "अनुमान लगाएँ कि शब्द किस भाषा से आया",
    passportPrompt: "यह शब्द किस भाषा से आया है?",
    friendsTitle: "झूठे दोस्त",
    friendsDesc: "सच्चा रिश्ता या भाषाओं के बीच जाल?",
    friendsPrompt: "क्या ये दोनों शब्द एक ही चीज़ कहते हैं?",
    friendsTrue: "सच्चा जुड़वां",
    friendsFalse: "जाल",
    rootTitle: "जड़ शिकार",
    rootDesc: "एक ही जड़ के 3 शब्द ढूंढें",
    rootPrompt: "इस जड़ से तीन आधुनिक शब्द निकले. उन्हें ढूंढें.",
    rootProgress: (n) => n === 0 ? "3 शब्द ढूंढें" : n === 3 ? "तीनों मिले!" : `${n}/3`,
    shadeTitle: "तीव्रता स्लाइडर",
    shadeDesc: "5 शब्दों को हल्के से तीव्र तक क्रम में रखें",
    shadePrompt: "कार्ड्स को क्रम से टैप करें, हल्के से शुरू करें",
    shadeMild: "हल्का",
    shadeStrong: "तीव्र",
    shadeReveal: "सही क्रम",
    buildTitle: "शब्द बनाएँ",
    buildDesc: "उपसर्ग, मूल और प्रत्यय से शब्द बनाएँ",
    buildPrompt: "संकेत से मेल खाता शब्द बनाएँ",
    idiomTitle: "मुहावरा डिकोडर",
    idiomDesc: "शाब्दिक दृश्य. असली मतलब क्या है?",
    idiomPrompt: "अगर मुहावरे को शाब्दिक रूप से लें, तो असली अर्थ क्या है?",
    lensTitle: "अर्थ लेंस",
    lensDesc: "एक ही शब्द, चार अर्थ. कौन फिट है?",
    lensPrompt: "यहाँ शब्द किस अर्थ में प्रयोग हुआ है?",
    artistTitle: "व्युत्पत्ति कलाकार",
    artistDesc: "प्राचीन मूल का शाब्दिक अनुवाद. आधुनिक शब्द?",
    artistPrompt: "इस प्राचीन मूल से कौन सा आधुनिक शब्द निकला?",
    catNotebook: "आपकी नोटबुक से",
    catOrigin: "उत्पत्ति और इतिहास",
    catPrecision: "सटीकता और जाल",
    catStructure: "संरचना और अर्थ",
    exit: "बंद करें",
    quizPromptWord: "इस शब्द का क्या अर्थ है?",
    quizPromptMeaning: "कौन सा शब्द इस अर्थ से मेल खाता है?",
    fillblankPrompt: "लापता शब्द चुनें",
    anagramPrompt: "अक्षर पुनः क्रमित करें",
    anagramHint: "संकेत:",
    anagramSubmit: "जाँचें",
    anagramReset: "रीसेट",
    speedReady: "तैयार",
    speedGo: "शुरू!",
    speedSeconds: (n) => n === 1 ? "1 शब्द!" : `${n} शब्द!`,
    memoryFlipPrompt: "हर शब्द को उसके अर्थ से मिलाएँ, एक बार में 2 कार्ड पलटें",
    memoryMoves: (n) => n === 1 ? "1 चाल" : `${n} चालें`,
    resultGreat: "शानदार!",
    resultGood: "बढ़िया",
    resultKeepGoing: "अभ्यास जारी रखें",
    resultYouMissed: "दोहराने के लिए शब्द",
    resultPlayAgain: "फिर से खेलें",
    resultBackToGames: "खेलों पर वापस",
    resultFinalScore: (s) => `${s} अंक`,
    playNext: "अगला",
    playFinish: "समाप्त",
  },
  am: {
    menuTitle: "የቃላት ጨዋታዎች",
    menuLede: "የቃላት ክምችትዎን ያሳድጉ · አምስት ፈጣን ጨዋታዎች",
    streakOne: "1 ቀን ተከታታይ",
    streakMany: (n) => `${n} ቀናት ተከታታይ`,
    bestEver: (n) => `ምርጥ ውጤት: ${n}`,
    notEnoughWords: "መጀመሪያ ጥቂት ተጨማሪ ቃላት ያስፈልጋሉ",
    notEnoughHint: "በማስታወሻ ደብተርዎ 4 ቃላት ያስቀምጡ እና ይመለሱ።",
    goNotebook: "ማስታወሻ ደብተሬን ክፈት",
    comingSoon: "በቅርቡ",
    quizTitle: "የትርጓሜ ኩዊዝ",
    quizDesc: "ቃሉን ከትርጉሙ ጋር ያዛምዱ",
    fillblankTitle: "ክፍት ቦታውን ይሙሉ",
    fillblankDesc: "በዓረፍተ ነገሩ ውስጥ የጎደለውን ቃል ያግኙ",
    memoryTitle: "የማስታወስ ጨዋታ",
    memoryDesc: "እያንዳንዱን ቃል ከትርጉሙ ጋር ያገናኙ",
    anagramTitle: "የፊደላት እንቆቅልሽ",
    anagramDesc: "ከፍንጩ ቃሉን ይገንቡ",
    speedTitle: "ፈጣን ዙር",
    speedDesc: "በ 60 ሰከንድ ስንት ቃላት?",
    twinTitle: "የመንትዮች ወጥመድ",
    twinDesc: "ተመሳሳይ የሚመስሉ ቃላት። የትኛው ትክክል ነው?",
    twinPrompt: "ትክክለኛውን ቃል ይምረጡ",
    timeTitle: "የጊዜ ተጓዥ",
    timeDesc: "ይህ ቃል ከዘመናት በፊት ምን ማለት ነበር?",
    timePrompt: "ከዘመናት በፊት የዚህ ቃል ትርጉም ይህ ነበር፡",
    passportTitle: "የቃላት ፓስፖርት",
    passportDesc: "ቃሉ ከየትኛው ቋንቋ እንደመጣ ይገምቱ",
    passportPrompt: "ይህ ቃል ከየትኛው ቋንቋ መጣ?",
    friendsTitle: "ሐሰተኛ ወዳጆች",
    friendsDesc: "እውነተኛ ዝምድና ወይስ የቋንቋዎች ወጥመድ?",
    friendsPrompt: "እነዚህ ሁለት ቃላት አንድ ነገር ይላሉ?",
    friendsTrue: "እውነተኛ መንትያ",
    friendsFalse: "ወጥመድ",
    rootTitle: "የሥር አደን",
    rootDesc: "ከአንድ ሥር የወጡ 3 ቃላት ያግኙ",
    rootPrompt: "ይህ ሥር ሦስት ዘመናዊ ቃላት ወልዷል። ያግኟቸው።",
    rootProgress: (n) => n === 0 ? "3 ያግኙ" : n === 3 ? "ሦስቱም ተገኙ!" : `${n}/3`,
    shadeTitle: "የጥንካሬ መለኪያ",
    shadeDesc: "5 ቃላትን ከለስላሳ እስከ ኃይለኛ ደርድሩ",
    shadePrompt: "ካርዶቹን በቅደም ተከተል ይንኩ፣ ከለስላሳው ይጀምሩ",
    shadeMild: "ለስላሳ",
    shadeStrong: "ኃይለኛ",
    shadeReveal: "ትክክለኛው ቅደም ተከተል",
    buildTitle: "ቃል ይገንቡ",
    buildDesc: "ከቅድመ ቅጥያ፣ ሥር እና ድህረ ቅጥያ ቃል ይስሩ",
    buildPrompt: "ከፍንጩ ጋር የሚዛመድ ቃል ይገንቡ",
    idiomTitle: "የፈሊጥ ፈቺ",
    idiomDesc: "ቃል በቃል የተሳለ ትዕይንት። እውነተኛው ትርጉም ምንድን ነው?",
    idiomPrompt: "ፈሊጡን ቃል በቃል ብንወስደው፣ በእውነት ምን ማለት ነው?",
    lensTitle: "የትርጉም መነጽር",
    lensDesc: "አንድ ቃል፣ አራት ትርጉሞች። የትኛው ይስማማል?",
    lensPrompt: "እዚህ ቃሉ በየትኛው ትርጉም ተጠቅሟል?",
    artistTitle: "የሥርወ ቃል ሠዓሊ",
    artistDesc: "የጥንታዊ ሥር ቃል በቃል ትርጉም። ዘመናዊው ቃል የትኛው ነው?",
    artistPrompt: "ከዚህ ጥንታዊ ሥር የትኛው ዘመናዊ ቃል ወጣ?",
    catNotebook: "ከማስታወሻ ደብተርዎ",
    catOrigin: "መነሻ እና ታሪክ",
    catPrecision: "ትክክለኛነት እና ወጥመዶች",
    catStructure: "አወቃቀር እና ትርጉም",
    exit: "ዝጋ",
    quizPromptWord: "ይህ ቃል ምን ማለት ነው?",
    quizPromptMeaning: "የትኛው ቃል ከዚህ ትርጉም ጋር ይዛመዳል?",
    fillblankPrompt: "የጎደለውን ቃል ይምረጡ",
    anagramPrompt: "ፊደላቱን እንደገና ደርድሩ",
    anagramHint: "ፍንጭ፡",
    anagramSubmit: "አረጋግጥ",
    anagramReset: "እንደገና ጀምር",
    speedReady: "ዝግጁ ነዎት?",
    speedGo: "ጀምር!",
    speedSeconds: (n) => n === 1 ? "1 ቃል!" : `${n} ቃላት!`,
    memoryFlipPrompt: "እያንዳንዱን ቃል ከትርጉሙ ጋር ያዛምዱ፣ በአንድ ጊዜ 2 ካርዶች ይግለጡ",
    memoryMoves: (n) => n === 1 ? "1 እንቅስቃሴ" : `${n} እንቅስቃሴዎች`,
    resultGreat: "ግሩም!",
    resultGood: "ጥሩ",
    resultKeepGoing: "ልምምዱን ይቀጥሉ",
    resultYouMissed: "የሚደገሙ ቃላት",
    resultPlayAgain: "እንደገና ይጫወቱ",
    resultBackToGames: "ወደ ጨዋታዎች ተመለስ",
    resultFinalScore: (s) => `${s} ነጥብ`,
    playNext: "ቀጣይ",
    playFinish: "ጨርስ",
  },
  it: {
    menuTitle: "Giochi di Parole",
    menuLede: "Allena il tuo vocabolario · cinque modalità veloci",
    streakOne: "1 giorno di fila",
    streakMany: (n) => `${n} giorni di fila`,
    bestEver: (n) => `Record: ${n}`,
    notEnoughWords: "Ti servono ancora un po' di parole",
    notEnoughHint: "Salva 4 parole nel tuo quaderno e torna qui.",
    goNotebook: "Apri il mio quaderno",
    comingSoon: "Presto",
    quizTitle: "Quiz delle Definizioni",
    quizDesc: "Abbina la parola al suo significato",
    fillblankTitle: "Completa la Frase",
    fillblankDesc: "Trova la parola che manca nella frase",
    memoryTitle: "Memory",
    memoryDesc: "Abbina ogni parola al suo significato",
    anagramTitle: "Lettere Mescolate",
    anagramDesc: "Rimetti in ordine la parola con l'indizio",
    speedTitle: "Round Veloce",
    speedDesc: "Quante parole riesci a indovinare in 60 secondi?",
    twinTitle: "Trappola dei Gemelli",
    twinDesc: "Parole quasi gemelle. Qual è quella giusta?",
    twinPrompt: "Scegli la parola giusta",
    timeTitle: "Viaggio nel Tempo",
    timeDesc: "Cosa voleva dire questa parola UNA VOLTA?",
    timePrompt: "Secoli fa, questa parola voleva dire:",
    passportTitle: "Passaporto delle Parole",
    passportDesc: "Indovina dove è nata la parola",
    passportPrompt: "Da quale lingua viene questa parola?",
    friendsTitle: "Falsi Amici",
    friendsDesc: "Gemelli veri o trappola tra lingue?",
    friendsPrompt: "Queste due parole vogliono dire la stessa cosa?",
    friendsTrue: "Gemelli veri",
    friendsFalse: "Trappola",
    rootTitle: "Caccia alle Radici",
    rootDesc: "Trova le 3 parole nate da questa radice antica",
    rootPrompt: "Da questa radice sono nate tre parole moderne. Trovale.",
    rootProgress: (n) => n === 0 ? "Trova 3 parole" : n === 3 ? "Trovate tutte e tre!" : `${n}/3 trovate`,
    shadeTitle: "Scala di Intensità",
    shadeDesc: "Metti in ordine 5 parole dalla più leggera alla più forte",
    shadePrompt: "Tocca le carte in ordine, prima la più leggera.",
    shadeMild: "Leggero",
    shadeStrong: "Intenso",
    shadeReveal: "Ordine giusto",
    buildTitle: "Costruisci la Parola",
    buildDesc: "Unisci prefisso + radice + suffisso per fare una parola",
    buildPrompt: "Costruisci la parola che corrisponde all'indizio",
    idiomTitle: "Decodifica Modi di Dire",
    idiomDesc: "La scena alla lettera. Cosa vuol dire davvero?",
    idiomPrompt: "Se prendiamo questo modo di dire alla lettera... cosa vuol dire davvero?",
    lensTitle: "Lente dei Significati",
    lensDesc: "Stessa parola, quattro significati. Quale va bene?",
    lensPrompt: "In quale senso la frase usa questa parola?",
    artistTitle: "Artista delle Origini",
    artistDesc: "Traduzione letterale di una radice antica. Parola moderna?",
    artistPrompt: "Quale parola moderna è nata da questa radice antica?",
    catNotebook: "Dal tuo quaderno",
    catOrigin: "Origine e Storia",
    catPrecision: "Precisione e Trappole",
    catStructure: "Struttura e Senso",
    exit: "Chiudi",
    quizPromptWord: "Cosa vuol dire questa parola?",
    quizPromptMeaning: "Quale parola va con questo significato?",
    fillblankPrompt: "Scegli la parola che manca",
    anagramPrompt: "Rimetti in ordine le lettere",
    anagramHint: "Indizio:",
    anagramSubmit: "Controlla",
    anagramReset: "Ricomincia",
    speedReady: "Pronti",
    speedGo: "Via!",
    speedSeconds: (n) => n === 1 ? "1 parola!" : `${n} parole!`,
    memoryFlipPrompt: "Abbina ogni parola al suo significato, gira 2 carte alla volta",
    memoryMoves: (n) => n === 1 ? "1 mossa" : `${n} mosse`,
    resultGreat: "Fantastico!",
    resultGood: "Bel lavoro",
    resultKeepGoing: "Continua ad allenarti",
    resultYouMissed: "Parole da ripassare",
    resultPlayAgain: "Gioca ancora",
    resultBackToGames: "Torna ai giochi",
    resultFinalScore: (s) => `${s} punti`,
    playNext: "Avanti",
    playFinish: "Fine",
  },
  ja: {
    menuTitle: "ことばゲーム",
    menuLede: "語彙をきたえよう · 5つのクイックモード",
    streakOne: "1日連続",
    streakMany: (n) => `${n}日連続`,
    bestEver: (n) => `最高記録: ${n}`,
    notEnoughWords: "まずはもう少しことばを集めよう",
    notEnoughHint: "ノートに4つのことばを保存して、また来てね。",
    goNotebook: "ノートを開く",
    comingSoon: "近日公開",
    quizTitle: "意味クイズ",
    quizDesc: "ことばと意味を合わせよう",
    fillblankTitle: "空らんうめ",
    fillblankDesc: "文の中のぬけたことばを見つけよう",
    memoryTitle: "神経衰弱",
    memoryDesc: "ことばと意味のペアを全部そろえよう",
    anagramTitle: "文字ならべかえ",
    anagramDesc: "ヒントを見て文字をならべかえよう",
    speedTitle: "スピードラウンド",
    speedDesc: "60秒で何個わかるかな？",
    twinTitle: "ふたごのワナ",
    twinDesc: "そっくりなことば。正しいのはどっち？",
    twinPrompt: "正しいことばを選ぼう",
    timeTitle: "タイムトラベラー",
    timeDesc: "このことば、昔はどんな意味だった？",
    timePrompt: "何百年も前、このことばの意味は:",
    passportTitle: "ことばのパスポート",
    passportDesc: "ことばが生まれた場所を当てよう",
    passportPrompt: "このことばはどの言語から来たの？",
    friendsTitle: "ニセの友だち",
    friendsDesc: "本物のふたご？それとも言語のワナ？",
    friendsPrompt: "この2つのことば、同じ意味かな？",
    friendsTrue: "本物のふたご",
    friendsFalse: "ワナ",
    rootTitle: "語源さがし",
    rootDesc: "この古い語源から生まれた3つのことばを見つけよう",
    rootPrompt: "この語源から3つの今のことばが生まれたよ。見つけてね。",
    rootProgress: (n) => n === 0 ? "3つ見つけよう" : n === 3 ? "3つとも見つけた！" : `${n}/3 見つけた`,
    shadeTitle: "つよさのものさし",
    shadeDesc: "5つのことばを弱い順から強い順にならべよう",
    shadePrompt: "弱いものから順番にカードをタップしてね。",
    shadeMild: "弱い",
    shadeStrong: "強い",
    shadeReveal: "正しい順番",
    buildTitle: "ことばづくり",
    buildDesc: "接頭辞 + 語根 + 接尾辞でことばを組み立てよう",
    buildPrompt: "ヒントに合うことばを組み立てよう",
    idiomTitle: "慣用句デコーダー",
    idiomDesc: "文字どおりの場面。本当の意味は？",
    idiomPrompt: "この慣用句を文字どおりに受け取ったら... 本当の意味は何かな？",
    lensTitle: "意味のレンズ",
    lensDesc: "同じことばに4つの意味。合うのはどれ？",
    lensPrompt: "この文では、どの意味で使われているかな？",
    artistTitle: "語源アーティスト",
    artistDesc: "古い語源をそのまま訳すと。今のことばは？",
    artistPrompt: "この古い語源から生まれた今のことばはどれ？",
    catNotebook: "あなたのノートから",
    catOrigin: "由来と歴史",
    catPrecision: "正確さとまぎらわしいことば",
    catStructure: "しくみと意味",
    exit: "閉じる",
    quizPromptWord: "このことばの意味は？",
    quizPromptMeaning: "この意味に合うことばはどれ？",
    fillblankPrompt: "ぬけたことばを選ぼう",
    anagramPrompt: "文字をならべかえよう",
    anagramHint: "ヒント:",
    anagramSubmit: "チェック",
    anagramReset: "やり直す",
    speedReady: "準備はいい？",
    speedGo: "スタート！",
    speedSeconds: (n) => `${n}個！`,
    memoryFlipPrompt: "ことばと意味を合わせよう。カードは2枚ずつめくってね",
    memoryMoves: (n) => `${n}手`,
    resultGreat: "すごい！",
    resultGood: "よくできました",
    resultKeepGoing: "練習を続けよう",
    resultYouMissed: "復習することば",
    resultPlayAgain: "もう一度あそぶ",
    resultBackToGames: "ゲームにもどる",
    resultFinalScore: (s) => `${s}ポイント`,
    playNext: "次へ",
    playFinish: "おわり",
  },
  uk: {
    menuTitle: "Ігри зі словами",
    menuLede: "Прокачуй свій словник · п'ять швидких режимів",
    streakOne: "1 день поспіль",
    streakMany: (n) => `Днів поспіль: ${n}`,
    bestEver: (n) => `Рекорд: ${n}`,
    notEnoughWords: "Спершу потрібно ще кілька слів",
    notEnoughHint: "Збережи 4 слова в зошит і повертайся.",
    goNotebook: "Відкрити мій зошит",
    comingSoon: "Скоро",
    quizTitle: "Вікторина значень",
    quizDesc: "Поєднай слово з його значенням",
    fillblankTitle: "Заповни пропуск",
    fillblankDesc: "Знайди слово, якого бракує в реченні",
    memoryTitle: "Гра на пам'ять",
    memoryDesc: "Склади пару з кожного слова і його значення",
    anagramTitle: "Переплутані літери",
    anagramDesc: "Склади слово з літер за підказкою",
    speedTitle: "Швидкий раунд",
    speedDesc: "Скільки слів вгадаєш за 60 секунд?",
    twinTitle: "Пастка близнюків",
    twinDesc: "Майже однакові слова. Яке правильне?",
    twinPrompt: "Обери правильне слово",
    timeTitle: "Мандрівник у часі",
    timeDesc: "Що це слово означало КОЛИСЬ?",
    timePrompt: "Кілька століть тому це слово означало:",
    passportTitle: "Паспорт слова",
    passportDesc: "Вгадай, де народилося слово",
    passportPrompt: "З якої мови прийшло це слово?",
    friendsTitle: "Фальшиві друзі",
    friendsDesc: "Справжні близнюки чи пастка між мовами?",
    friendsPrompt: "Ці два слова означають те саме?",
    friendsTrue: "Справжні близнюки",
    friendsFalse: "Пастка",
    rootTitle: "Полювання на корені",
    rootDesc: "Знайди 3 слова від цього давнього кореня",
    rootPrompt: "З цього кореня виросли три сучасні слова. Знайди їх.",
    rootProgress: (n) => n === 0 ? "Знайди 3 слова" : n === 3 ? "Усі три знайдено!" : `Знайдено ${n}/3`,
    shadeTitle: "Шкала сили",
    shadeDesc: "Розстав 5 слів від найм'якшого до найсильнішого",
    shadePrompt: "Торкайся карток по черзі, спочатку найм'якше.",
    shadeMild: "М'яко",
    shadeStrong: "Сильно",
    shadeReveal: "Правильний порядок",
    buildTitle: "Збери слово",
    buildDesc: "Склади слово з префікса + кореня + суфікса",
    buildPrompt: "Збери слово, яке підходить до підказки",
    idiomTitle: "Розгадай вислів",
    idiomDesc: "Сцена дослівно. А що це означає насправді?",
    idiomPrompt: "Якщо зрозуміти цей вислів дослівно... що він означає насправді?",
    lensTitle: "Лінза значень",
    lensDesc: "Одне слово, чотири значення. Яке підходить?",
    lensPrompt: "У якому значенні слово вжито в цьому реченні?",
    artistTitle: "Митець етимології",
    artistDesc: "Дослівний переклад давнього кореня. Яке сучасне слово?",
    artistPrompt: "Яке сучасне слово виросло з цього давнього кореня?",
    catNotebook: "З твого зошита",
    catOrigin: "Походження та історія",
    catPrecision: "Точність і плутанина",
    catStructure: "Будова і зміст",
    exit: "Закрити",
    quizPromptWord: "Що означає це слово?",
    quizPromptMeaning: "Яке слово підходить до цього значення?",
    fillblankPrompt: "Обери слово, якого бракує",
    anagramPrompt: "Розплутай літери",
    anagramHint: "Підказка:",
    anagramSubmit: "Перевірити",
    anagramReset: "Скинути",
    speedReady: "Приготуйся",
    speedGo: "Старт!",
    speedSeconds: (n) => `Слів: ${n}!`,
    memoryFlipPrompt: "Поєднай кожне слово з його значенням, відкривай по 2 картки",
    memoryMoves: (n) => `Ходів: ${n}`,
    resultGreat: "Чудово!",
    resultGood: "Гарна робота",
    resultKeepGoing: "Тренуйся далі",
    resultYouMissed: "Слова для повторення",
    resultPlayAgain: "Зіграти ще",
    resultBackToGames: "Назад до ігор",
    resultFinalScore: (s) => `Балів: ${s}`,
    playNext: "Далі",
    playFinish: "Завершити",
  },
  tr: {
    menuTitle: "Kelime Oyunları",
    menuLede: "Kelime hazneni geliştir · beş hızlı mod",
    streakOne: "1 günlük seri",
    streakMany: (n) => `${n} günlük seri`,
    bestEver: (n) => `Rekor: ${n}`,
    notEnoughWords: "Önce birkaç kelime daha lazım",
    notEnoughHint: "Defterine 4 kelime kaydet ve geri gel.",
    goNotebook: "Defterimi aç",
    comingSoon: "Yakında",
    quizTitle: "Anlam Testi",
    quizDesc: "Kelimeyi anlamıyla eşleştir",
    fillblankTitle: "Boşluğu Doldur",
    fillblankDesc: "Cümledeki eksik kelimeyi bul",
    memoryTitle: "Hafıza Oyunu",
    memoryDesc: "Her kelimeyi anlamıyla eşleştir",
    anagramTitle: "Harf Karmaşası",
    anagramDesc: "İpucuna bakarak harfleri sırala",
    speedTitle: "Hız Turu",
    speedDesc: "60 saniyede kaç kelime bilebilirsin?",
    twinTitle: "İkiz Tuzağı",
    twinDesc: "Neredeyse ikiz kelimeler. Hangisi doğru?",
    twinPrompt: "Doğru kelimeyi seç",
    timeTitle: "Zaman Yolcusu",
    timeDesc: "Bu kelime ESKİDEN ne demekti?",
    timePrompt: "Yüzyıllar önce bu kelime şu demekti:",
    passportTitle: "Kelime Pasaportu",
    passportDesc: "Kelimenin nerede doğduğunu tahmin et",
    passportPrompt: "Bu kelime hangi dilden geldi?",
    friendsTitle: "Sahte Arkadaşlar",
    friendsDesc: "Gerçek ikiz mi, diller arası tuzak mı?",
    friendsPrompt: "Bu iki kelime aynı şeyi mi anlatıyor?",
    friendsTrue: "Gerçek ikiz",
    friendsFalse: "Tuzak",
    rootTitle: "Kök Avı",
    rootDesc: "Bu eski kökten gelen 3 kelimeyi bul",
    rootPrompt: "Bu kökten üç modern kelime doğdu. Onları bul.",
    rootProgress: (n) => n === 0 ? "3 kelime bul" : n === 3 ? "Üçü de bulundu!" : `${n}/3 bulundu`,
    shadeTitle: "Şiddet Merdiveni",
    shadeDesc: "5 kelimeyi en hafiften en güçlüye sırala",
    shadePrompt: "Kartlara sırayla dokun, önce en hafifi.",
    shadeMild: "Hafif",
    shadeStrong: "Güçlü",
    shadeReveal: "Doğru sıra",
    buildTitle: "Kelime Kur",
    buildDesc: "Ön ek + kök + son ek ile bir kelime oluştur",
    buildPrompt: "İpucuna uyan kelimeyi kur",
    idiomTitle: "Deyim Çözücü",
    idiomDesc: "Kelimesi kelimesine sahne. Aslında ne demek?",
    idiomPrompt: "Bu deyimi kelimesi kelimesine alsaydık... aslında ne anlatıyor?",
    lensTitle: "Anlam Merceği",
    lensDesc: "Aynı kelime, dört anlam. Hangisi uyuyor?",
    lensPrompt: "Cümle bu kelimeyi hangi anlamda kullanıyor?",
    artistTitle: "Köken Sanatçısı",
    artistDesc: "Eski bir kökün birebir çevirisi. Modern kelime ne?",
    artistPrompt: "Bu eski kökten hangi modern kelime doğdu?",
    catNotebook: "Defterinden",
    catOrigin: "Köken ve Tarih",
    catPrecision: "Doğruluk ve Karıştırılanlar",
    catStructure: "Yapı ve Anlam",
    exit: "Kapat",
    quizPromptWord: "Bu kelime ne demek?",
    quizPromptMeaning: "Bu anlama hangi kelime uyar?",
    fillblankPrompt: "Eksik kelimeyi seç",
    anagramPrompt: "Harfleri sırala",
    anagramHint: "İpucu:",
    anagramSubmit: "Kontrol et",
    anagramReset: "Sıfırla",
    speedReady: "Hazır ol",
    speedGo: "Başla!",
    speedSeconds: (n) => `${n} kelime!`,
    memoryFlipPrompt: "Her kelimeyi anlamıyla eşleştir, her seferinde 2 kart çevir",
    memoryMoves: (n) => `${n} hamle`,
    resultGreat: "Harika!",
    resultGood: "Güzel iş",
    resultKeepGoing: "Pratik yapmaya devam",
    resultYouMissed: "Tekrar edilecek kelimeler",
    resultPlayAgain: "Tekrar oyna",
    resultBackToGames: "Oyunlara dön",
    resultFinalScore: (s) => `${s} puan`,
    playNext: "Sonraki",
    playFinish: "Bitir",
  },
  pl: {
    menuTitle: "Gry słowne",
    menuLede: "Poszerzaj słownictwo · pięć szybkich trybów",
    streakOne: "1 dzień z rzędu",
    streakMany: (n) => `Dni z rzędu: ${n}`,
    bestEver: (n) => `Rekord: ${n}`,
    notEnoughWords: "Najpierw potrzeba jeszcze kilku słów",
    notEnoughHint: "Zapisz 4 słowa w zeszycie i wróć tutaj.",
    goNotebook: "Otwórz mój zeszyt",
    comingSoon: "Wkrótce",
    quizTitle: "Quiz znaczeń",
    quizDesc: "Dopasuj słowo do jego znaczenia",
    fillblankTitle: "Uzupełnij lukę",
    fillblankDesc: "Znajdź brakujące słowo w zdaniu",
    memoryTitle: "Memory",
    memoryDesc: "Połącz każde słowo z jego znaczeniem",
    anagramTitle: "Pomieszane litery",
    anagramDesc: "Ułóż słowo z liter według podpowiedzi",
    speedTitle: "Szybka runda",
    speedDesc: "Ile słów zgadniesz w 60 sekund?",
    twinTitle: "Pułapka bliźniaków",
    twinDesc: "Prawie bliźniacze słowa. Które jest dobre?",
    twinPrompt: "Wybierz właściwe słowo",
    timeTitle: "Podróżnik w czasie",
    timeDesc: "Co to słowo znaczyło KIEDYŚ?",
    timePrompt: "Wieki temu to słowo znaczyło:",
    passportTitle: "Paszport słowa",
    passportDesc: "Zgadnij, gdzie urodziło się słowo",
    passportPrompt: "Z jakiego języka pochodzi to słowo?",
    friendsTitle: "Fałszywi przyjaciele",
    friendsDesc: "Prawdziwe bliźniaki czy pułapka między językami?",
    friendsPrompt: "Czy te dwa słowa znaczą to samo?",
    friendsTrue: "Prawdziwe bliźniaki",
    friendsFalse: "Pułapka",
    rootTitle: "Łowy na rdzenie",
    rootDesc: "Znajdź 3 słowa od tego dawnego rdzenia",
    rootPrompt: "Z tego rdzenia wyrosły trzy współczesne słowa. Znajdź je.",
    rootProgress: (n) => n === 0 ? "Znajdź 3 słowa" : n === 3 ? "Wszystkie trzy znalezione!" : `Znalezione: ${n}/3`,
    shadeTitle: "Skala mocy",
    shadeDesc: "Ułóż 5 słów od najłagodniejszego do najmocniejszego",
    shadePrompt: "Dotykaj kart po kolei, najpierw najłagodniejsze.",
    shadeMild: "Łagodnie",
    shadeStrong: "Mocno",
    shadeReveal: "Właściwa kolejność",
    buildTitle: "Zbuduj słowo",
    buildDesc: "Złóż słowo z przedrostka + rdzenia + przyrostka",
    buildPrompt: "Zbuduj słowo pasujące do podpowiedzi",
    idiomTitle: "Dekoder idiomów",
    idiomDesc: "Scena dosłownie. Co to naprawdę znaczy?",
    idiomPrompt: "Gdyby wziąć ten idiom dosłownie... co on naprawdę znaczy?",
    lensTitle: "Soczewka znaczeń",
    lensDesc: "To samo słowo, cztery znaczenia. Które pasuje?",
    lensPrompt: "W jakim znaczeniu zdanie używa tego słowa?",
    artistTitle: "Artysta etymologii",
    artistDesc: "Dosłowne tłumaczenie dawnego rdzenia. Jakie to dziś słowo?",
    artistPrompt: "Jakie współczesne słowo wyrosło z tego dawnego rdzenia?",
    catNotebook: "Z twojego zeszytu",
    catOrigin: "Pochodzenie i historia",
    catPrecision: "Precyzja i pomyłki",
    catStructure: "Budowa i sens",
    exit: "Zamknij",
    quizPromptWord: "Co znaczy to słowo?",
    quizPromptMeaning: "Które słowo pasuje do tego znaczenia?",
    fillblankPrompt: "Wybierz brakujące słowo",
    anagramPrompt: "Ułóż litery",
    anagramHint: "Podpowiedź:",
    anagramSubmit: "Sprawdź",
    anagramReset: "Od nowa",
    speedReady: "Przygotuj się",
    speedGo: "Start!",
    speedSeconds: (n) => `Słowa: ${n}!`,
    memoryFlipPrompt: "Połącz każde słowo z jego znaczeniem, odkrywaj po 2 karty",
    memoryMoves: (n) => `Ruchy: ${n}`,
    resultGreat: "Super!",
    resultGood: "Dobra robota",
    resultKeepGoing: "Ćwicz dalej",
    resultYouMissed: "Słowa do powtórki",
    resultPlayAgain: "Zagraj jeszcze raz",
    resultBackToGames: "Wróć do gier",
    resultFinalScore: (s) => `Punkty: ${s}`,
    playNext: "Dalej",
    playFinish: "Koniec",
  },
  fa: {
    menuTitle: "بازی‌های واژه",
    menuLede: "دایره‌ی واژگانت را قوی کن · پنج حالت سریع",
    streakOne: "۱ روز پشت سر هم",
    streakMany: (n) => `${n} روز پشت سر هم`,
    bestEver: (n) => `رکورد: ${n}`,
    notEnoughWords: "اول چند واژه‌ی دیگر لازم است",
    notEnoughHint: "۴ واژه در دفترت ذخیره کن و برگرد.",
    goNotebook: "باز کردن دفترم",
    comingSoon: "به‌زودی",
    quizTitle: "مسابقه‌ی معنی",
    quizDesc: "واژه را به معنی‌اش وصل کن",
    fillblankTitle: "جای خالی را پر کن",
    fillblankDesc: "واژه‌ی گمشده‌ی جمله را پیدا کن",
    memoryTitle: "بازی حافظه",
    memoryDesc: "هر واژه را با معنی‌اش جفت کن",
    anagramTitle: "حروف درهم",
    anagramDesc: "با کمک راهنما حروف را مرتب کن",
    speedTitle: "دور سریع",
    speedDesc: "در ۶۰ ثانیه چند واژه را درست می‌گویی؟",
    twinTitle: "تله‌ی دوقلوها",
    twinDesc: "واژه‌های تقریباً دوقلو. کدام درست است؟",
    twinPrompt: "واژه‌ی درست را انتخاب کن",
    timeTitle: "مسافر زمان",
    timeDesc: "این واژه قدیم‌ها چه معنی‌ای داشت؟",
    timePrompt: "قرن‌ها پیش، این واژه یعنی:",
    passportTitle: "گذرنامه‌ی واژه",
    passportDesc: "حدس بزن واژه کجا به دنیا آمده",
    passportPrompt: "این واژه از کدام زبان آمده؟",
    friendsTitle: "دوستان دروغین",
    friendsDesc: "دوقلوی واقعی یا تله‌ی بین زبان‌ها؟",
    friendsPrompt: "آیا این دو واژه یک معنی دارند؟",
    friendsTrue: "دوقلوی واقعی",
    friendsFalse: "تله",
    rootTitle: "شکار ریشه",
    rootDesc: "۳ واژه‌ای را که از این ریشه‌ی کهن آمده‌اند پیدا کن",
    rootPrompt: "از این ریشه سه واژه‌ی امروزی رشد کرده. پیدایشان کن.",
    rootProgress: (n) => n === 0 ? "۳ واژه پیدا کن" : n === 3 ? "هر سه پیدا شد!" : `${n}/3 پیدا شد`,
    shadeTitle: "نردبان شدت",
    shadeDesc: "۵ واژه را از ملایم‌ترین تا قوی‌ترین مرتب کن",
    shadePrompt: "به ترتیب روی کارت‌ها بزن، اول ملایم‌ترین.",
    shadeMild: "ملایم",
    shadeStrong: "قوی",
    shadeReveal: "ترتیب درست",
    buildTitle: "واژه بساز",
    buildDesc: "با پیشوند + ریشه + پسوند یک واژه بساز",
    buildPrompt: "واژه‌ای را بساز که با راهنما جور است",
    idiomTitle: "رمزگشای اصطلاح",
    idiomDesc: "صحنه‌ی کلمه به کلمه. واقعاً یعنی چه؟",
    idiomPrompt: "اگر این اصطلاح را کلمه به کلمه بفهمیم... واقعاً یعنی چه؟",
    lensTitle: "ذره‌بین معنی",
    lensDesc: "یک واژه، چهار معنی. کدام جور است؟",
    lensPrompt: "جمله این واژه را در کدام معنی به کار برده؟",
    artistTitle: "هنرمند ریشه‌شناسی",
    artistDesc: "ترجمه‌ی کلمه به کلمه‌ی یک ریشه‌ی کهن. واژه‌ی امروزی؟",
    artistPrompt: "کدام واژه‌ی امروزی از این ریشه‌ی کهن رشد کرده؟",
    catNotebook: "از دفتر تو",
    catOrigin: "ریشه و تاریخ",
    catPrecision: "دقت و واژه‌های گیج‌کننده",
    catStructure: "ساختار و معنی",
    exit: "بستن",
    quizPromptWord: "این واژه یعنی چه؟",
    quizPromptMeaning: "کدام واژه با این معنی جور است؟",
    fillblankPrompt: "واژه‌ی گمشده را انتخاب کن",
    anagramPrompt: "حروف را مرتب کن",
    anagramHint: "راهنما:",
    anagramSubmit: "بررسی",
    anagramReset: "از نو",
    speedReady: "آماده باش",
    speedGo: "برو!",
    speedSeconds: (n) => `${n} واژه!`,
    memoryFlipPrompt: "هر واژه را با معنی‌اش جفت کن، هر بار ۲ کارت را برگردان",
    memoryMoves: (n) => `${n} حرکت`,
    resultGreat: "عالی بود!",
    resultGood: "آفرین",
    resultKeepGoing: "به تمرین ادامه بده",
    resultYouMissed: "واژه‌هایی برای مرور",
    resultPlayAgain: "دوباره بازی کن",
    resultBackToGames: "بازگشت به بازی‌ها",
    resultFinalScore: (s) => `${s} امتیاز`,
    playNext: "بعدی",
    playFinish: "پایان",
  },
  id: {
    menuTitle: "Permainan Kata",
    menuLede: "Asah kosakatamu · lima mode cepat",
    streakOne: "1 hari berturut-turut",
    streakMany: (n) => `${n} hari berturut-turut`,
    bestEver: (n) => `Rekor: ${n}`,
    notEnoughWords: "Kamu butuh beberapa kata lagi dulu",
    notEnoughHint: "Simpan 4 kata di buku catatanmu lalu kembali lagi.",
    goNotebook: "Buka buku catatanku",
    comingSoon: "Segera",
    quizTitle: "Kuis Arti",
    quizDesc: "Cocokkan kata dengan artinya",
    fillblankTitle: "Isi yang Kosong",
    fillblankDesc: "Temukan kata yang hilang dalam kalimat",
    memoryTitle: "Pasangan Memori",
    memoryDesc: "Pasangkan setiap kata dengan artinya",
    anagramTitle: "Acak Huruf",
    anagramDesc: "Susun ulang kata dari petunjuknya",
    speedTitle: "Ronde Kilat",
    speedDesc: "Berapa kata yang bisa kamu tebak dalam 60 detik?",
    twinTitle: "Jebakan Kembar",
    twinDesc: "Kata yang hampir kembar. Mana yang benar?",
    twinPrompt: "Pilih kata yang tepat",
    timeTitle: "Penjelajah Waktu",
    timeDesc: "Apa arti kata ini DULU?",
    timePrompt: "Berabad-abad lalu, kata ini berarti:",
    passportTitle: "Paspor Kata",
    passportDesc: "Tebak dari mana kata ini lahir",
    passportPrompt: "Kata ini berasal dari bahasa apa?",
    friendsTitle: "Teman Palsu",
    friendsDesc: "Kembar sungguhan atau jebakan antarbahasa?",
    friendsPrompt: "Apakah dua kata ini artinya sama?",
    friendsTrue: "Kembar sungguhan",
    friendsFalse: "Jebakan",
    rootTitle: "Buru Akar Kata",
    rootDesc: "Temukan 3 kata dari akar kuno ini",
    rootPrompt: "Akar ini tumbuh menjadi tiga kata modern. Temukan semuanya.",
    rootProgress: (n) => n === 0 ? "Temukan 3 kata" : n === 3 ? "Ketiganya ketemu!" : `${n}/3 ketemu`,
    shadeTitle: "Tangga Kekuatan",
    shadeDesc: "Urutkan 5 kata dari yang paling lembut ke paling kuat",
    shadePrompt: "Ketuk kartu secara berurutan, mulai dari yang paling lembut.",
    shadeMild: "Lembut",
    shadeStrong: "Kuat",
    shadeReveal: "Urutan yang benar",
    buildTitle: "Rakit Kata",
    buildDesc: "Gabungkan awalan + akar + akhiran jadi satu kata",
    buildPrompt: "Rakit kata yang cocok dengan petunjuknya",
    idiomTitle: "Pemecah Ungkapan",
    idiomDesc: "Adegan harfiahnya. Apa arti sebenarnya?",
    idiomPrompt: "Kalau ungkapan ini diartikan apa adanya... apa arti sebenarnya?",
    lensTitle: "Lensa Makna",
    lensDesc: "Satu kata, empat arti. Mana yang pas?",
    lensPrompt: "Arti mana dari kata ini yang dipakai dalam kalimat?",
    artistTitle: "Seniman Asal Kata",
    artistDesc: "Terjemahan harfiah dari akar kuno. Kata modernnya?",
    artistPrompt: "Kata modern apa yang tumbuh dari akar kuno ini?",
    catNotebook: "Dari buku catatanmu",
    catOrigin: "Asal dan Sejarah",
    catPrecision: "Ketepatan dan Kata Mirip",
    catStructure: "Struktur dan Makna",
    exit: "Tutup",
    quizPromptWord: "Apa arti kata ini?",
    quizPromptMeaning: "Kata mana yang cocok dengan arti ini?",
    fillblankPrompt: "Pilih kata yang hilang",
    anagramPrompt: "Susun ulang hurufnya",
    anagramHint: "Petunjuk:",
    anagramSubmit: "Periksa",
    anagramReset: "Ulangi",
    speedReady: "Bersiap",
    speedGo: "Mulai!",
    speedSeconds: (n) => `${n} kata!`,
    memoryFlipPrompt: "Pasangkan setiap kata dengan artinya, buka 2 kartu sekaligus",
    memoryMoves: (n) => `${n} langkah`,
    resultGreat: "Hebat!",
    resultGood: "Kerja bagus",
    resultKeepGoing: "Terus berlatih",
    resultYouMissed: "Kata untuk diulang",
    resultPlayAgain: "Main lagi",
    resultBackToGames: "Kembali ke permainan",
    resultFinalScore: (s) => `${s} poin`,
    playNext: "Berikutnya",
    playFinish: "Selesai",
  },
  nl: {
    menuTitle: "Woordspellen",
    menuLede: "Maak je woordenschat sterker · vijf snelle spellen",
    streakOne: "1 dag op rij",
    streakMany: (n) => `${n} dagen op rij`,
    bestEver: (n) => `Record: ${n}`,
    notEnoughWords: "Je hebt eerst nog een paar woorden nodig",
    notEnoughHint: "Bewaar 4 woorden in je schrift en kom terug.",
    goNotebook: "Open mijn schrift",
    comingSoon: "Binnenkort",
    quizTitle: "Betekenisquiz",
    quizDesc: "Koppel het woord aan de betekenis",
    fillblankTitle: "Vul het Gat",
    fillblankDesc: "Vind het ontbrekende woord in de zin",
    memoryTitle: "Memory",
    memoryDesc: "Koppel elk woord aan de betekenis",
    anagramTitle: "Letterhusselaar",
    anagramDesc: "Zet de letters goed met behulp van de hint",
    speedTitle: "Snelle Ronde",
    speedDesc: "Hoeveel woorden raad je in 60 seconden?",
    twinTitle: "Tweelingval",
    twinDesc: "Woorden die bijna een tweeling zijn. Welke is goed?",
    twinPrompt: "Kies het juiste woord",
    timeTitle: "Tijdreiziger",
    timeDesc: "Wat betekende dit woord VROEGER?",
    timePrompt: "Eeuwen geleden betekende dit woord:",
    passportTitle: "Woordpaspoort",
    passportDesc: "Raad waar het woord geboren is",
    passportPrompt: "Uit welke taal komt dit woord?",
    friendsTitle: "Valse Vrienden",
    friendsDesc: "Echte tweeling of een val tussen talen?",
    friendsPrompt: "Betekenen deze twee woorden hetzelfde?",
    friendsTrue: "Echte tweeling",
    friendsFalse: "Val",
    rootTitle: "Worteljacht",
    rootDesc: "Vind de 3 woorden van deze oude wortel",
    rootPrompt: "Uit deze wortel groeiden drie moderne woorden. Vind ze.",
    rootProgress: (n) => n === 0 ? "Vind 3 woorden" : n === 3 ? "Alle drie gevonden!" : `${n}/3 gevonden`,
    shadeTitle: "Krachtschaal",
    shadeDesc: "Zet 5 woorden op volgorde, van zwakst naar sterkst",
    shadePrompt: "Tik de kaarten op volgorde, de zwakste eerst.",
    shadeMild: "Zwak",
    shadeStrong: "Sterk",
    shadeReveal: "Juiste volgorde",
    buildTitle: "Bouw een Woord",
    buildDesc: "Klik een woord in elkaar met voorvoegsel + stam + achtervoegsel",
    buildPrompt: "Bouw het woord dat bij de hint past",
    idiomTitle: "Uitdrukkingen Kraken",
    idiomDesc: "De letterlijke scène. Wat betekent het echt?",
    idiomPrompt: "Als we deze uitdrukking letterlijk nemen... wat betekent ze eigenlijk?",
    lensTitle: "Betekenislens",
    lensDesc: "Eén woord, vier betekenissen. Welke past?",
    lensPrompt: "In welke betekenis gebruikt de zin dit woord?",
    artistTitle: "Woordoorsprong-artiest",
    artistDesc: "Letterlijke vertaling van een oude wortel. Welk modern woord?",
    artistPrompt: "Welk modern woord groeide uit deze oude wortel?",
    catNotebook: "Uit je schrift",
    catOrigin: "Oorsprong en Geschiedenis",
    catPrecision: "Precisie en Verwarwoorden",
    catStructure: "Bouw en Betekenis",
    exit: "Sluiten",
    quizPromptWord: "Wat betekent dit woord?",
    quizPromptMeaning: "Welk woord past bij deze betekenis?",
    fillblankPrompt: "Kies het ontbrekende woord",
    anagramPrompt: "Zet de letters goed",
    anagramHint: "Hint:",
    anagramSubmit: "Controleer",
    anagramReset: "Opnieuw",
    speedReady: "Maak je klaar",
    speedGo: "Start!",
    speedSeconds: (n) => n === 1 ? "1 woord!" : `${n} woorden!`,
    memoryFlipPrompt: "Koppel elk woord aan de betekenis, draai 2 kaarten per keer om",
    memoryMoves: (n) => n === 1 ? "1 zet" : `${n} zetten`,
    resultGreat: "Goed gedaan!",
    resultGood: "Mooi werk",
    resultKeepGoing: "Blijf oefenen",
    resultYouMissed: "Woorden om te herhalen",
    resultPlayAgain: "Nog een keer",
    resultBackToGames: "Terug naar de spellen",
    resultFinalScore: (s) => `${s} punten`,
    playNext: "Volgende",
    playFinish: "Klaar",
  },
  vi: {
    menuTitle: "Trò chơi từ vựng",
    menuLede: "Rèn luyện vốn từ · năm chế độ nhanh",
    streakOne: "Chuỗi 1 ngày",
    streakMany: (n) => `Chuỗi ${n} ngày`,
    bestEver: (n) => `Kỷ lục: ${n}`,
    notEnoughWords: "Bạn cần thêm vài từ trước đã",
    notEnoughHint: "Lưu 4 từ vào sổ tay rồi quay lại nhé.",
    goNotebook: "Mở sổ tay của tôi",
    comingSoon: "Sắp có",
    quizTitle: "Đố nghĩa của từ",
    quizDesc: "Ghép từ với nghĩa của nó",
    fillblankTitle: "Điền vào chỗ trống",
    fillblankDesc: "Tìm từ còn thiếu trong câu",
    memoryTitle: "Lật thẻ ghi nhớ",
    memoryDesc: "Ghép mỗi từ với nghĩa của nó",
    anagramTitle: "Xáo trộn chữ cái",
    anagramDesc: "Sắp xếp lại chữ cái theo gợi ý",
    speedTitle: "Vòng tốc độ",
    speedDesc: "Bạn đoán được bao nhiêu từ trong 60 giây?",
    twinTitle: "Bẫy song sinh",
    twinDesc: "Những từ gần như sinh đôi. Từ nào đúng?",
    twinPrompt: "Chọn từ đúng",
    timeTitle: "Du hành thời gian",
    timeDesc: "Ngày xưa từ này có nghĩa là gì?",
    timePrompt: "Nhiều thế kỷ trước, từ này có nghĩa là:",
    passportTitle: "Hộ chiếu của từ",
    passportDesc: "Đoán xem từ này ra đời ở đâu",
    passportPrompt: "Từ này đến từ ngôn ngữ nào?",
    friendsTitle: "Bạn giả",
    friendsDesc: "Song sinh thật hay bẫy giữa các ngôn ngữ?",
    friendsPrompt: "Hai từ này có cùng nghĩa không?",
    friendsTrue: "Song sinh thật",
    friendsFalse: "Bẫy",
    rootTitle: "Săn gốc từ",
    rootDesc: "Tìm 3 từ sinh ra từ gốc cổ này",
    rootPrompt: "Gốc từ này đã sinh ra ba từ hiện đại. Tìm chúng nhé.",
    rootProgress: (n) => n === 0 ? "Tìm 3 từ" : n === 3 ? "Tìm đủ cả ba!" : `Đã tìm ${n}/3`,
    shadeTitle: "Thang mức độ",
    shadeDesc: "Xếp 5 từ từ nhẹ nhất đến mạnh nhất",
    shadePrompt: "Chạm vào các thẻ theo thứ tự, nhẹ nhất trước.",
    shadeMild: "Nhẹ",
    shadeStrong: "Mạnh",
    shadeReveal: "Thứ tự đúng",
    buildTitle: "Ghép thành từ",
    buildDesc: "Ghép tiền tố + gốc từ + hậu tố thành một từ",
    buildPrompt: "Ghép từ khớp với gợi ý",
    idiomTitle: "Giải mã thành ngữ",
    idiomDesc: "Cảnh theo nghĩa đen. Nghĩa thật là gì?",
    idiomPrompt: "Nếu hiểu thành ngữ này theo nghĩa đen... thật ra nó có nghĩa là gì?",
    lensTitle: "Kính lúp nghĩa",
    lensDesc: "Cùng một từ, bốn nghĩa. Nghĩa nào hợp?",
    lensPrompt: "Câu này dùng từ theo nghĩa nào?",
    artistTitle: "Họa sĩ nguồn gốc từ",
    artistDesc: "Dịch sát nghĩa một gốc từ cổ. Từ hiện đại là gì?",
    artistPrompt: "Từ hiện đại nào sinh ra từ gốc cổ này?",
    catNotebook: "Từ sổ tay của bạn",
    catOrigin: "Nguồn gốc và Lịch sử",
    catPrecision: "Chính xác và Dễ nhầm",
    catStructure: "Cấu trúc và Ý nghĩa",
    exit: "Đóng",
    quizPromptWord: "Từ này có nghĩa là gì?",
    quizPromptMeaning: "Từ nào hợp với nghĩa này?",
    fillblankPrompt: "Chọn từ còn thiếu",
    anagramPrompt: "Sắp xếp lại chữ cái",
    anagramHint: "Gợi ý:",
    anagramSubmit: "Kiểm tra",
    anagramReset: "Làm lại",
    speedReady: "Sẵn sàng",
    speedGo: "Bắt đầu!",
    speedSeconds: (n) => `${n} từ!`,
    memoryFlipPrompt: "Ghép mỗi từ với nghĩa của nó, lật 2 thẻ mỗi lần",
    memoryMoves: (n) => `${n} lượt`,
    resultGreat: "Tuyệt vời!",
    resultGood: "Làm tốt lắm",
    resultKeepGoing: "Tiếp tục luyện tập nhé",
    resultYouMissed: "Từ cần ôn lại",
    resultPlayAgain: "Chơi lại",
    resultBackToGames: "Về trò chơi",
    resultFinalScore: (s) => `${s} điểm`,
    playNext: "Tiếp",
    playFinish: "Xong",
  },
  fil: {
    menuTitle: "Mga Laro ng Salita",
    menuLede: "Palakasin ang bokabularyo mo · limang mabilis na mode",
    streakOne: "1 araw na tuloy-tuloy",
    streakMany: (n) => `${n} araw na tuloy-tuloy`,
    bestEver: (n) => `Pinakamataas: ${n}`,
    notEnoughWords: "Kailangan mo muna ng ilan pang salita",
    notEnoughHint: "Mag-save ng 4 na salita sa notebook mo at bumalik dito.",
    goNotebook: "Buksan ang notebook ko",
    comingSoon: "Malapit na",
    quizTitle: "Quiz ng Kahulugan",
    quizDesc: "Itugma ang salita sa kahulugan nito",
    fillblankTitle: "Punan ang Patlang",
    fillblankDesc: "Hanapin ang nawawalang salita sa pangungusap",
    memoryTitle: "Tandaan at Itugma",
    memoryDesc: "Ipares ang bawat salita sa kahulugan nito",
    anagramTitle: "Gulong Letra",
    anagramDesc: "Ayusin ang salita gamit ang clue",
    speedTitle: "Mabilis na Round",
    speedDesc: "Ilang salita ang kaya mo sa loob ng 60 segundo?",
    twinTitle: "Bitag ng Kambal",
    twinDesc: "Mga salitang halos kambal. Alin ang tama?",
    twinPrompt: "Piliin ang tamang salita",
    timeTitle: "Manlalakbay sa Panahon",
    timeDesc: "Ano ang DATING kahulugan ng salitang ito?",
    timePrompt: "Ilang siglo na ang nakaraan, ang ibig sabihin ng salitang ito ay:",
    passportTitle: "Pasaporte ng Salita",
    passportDesc: "Hulaan kung saan isinilang ang salita",
    passportPrompt: "Saang wika nagmula ang salitang ito?",
    friendsTitle: "Pekeng Kaibigan",
    friendsDesc: "Tunay na kambal o bitag sa pagitan ng mga wika?",
    friendsPrompt: "Pareho ba ang ibig sabihin ng dalawang salitang ito?",
    friendsTrue: "Tunay na kambal",
    friendsFalse: "Bitag",
    rootTitle: "Hanap-Ugat",
    rootDesc: "Hanapin ang 3 salita mula sa sinaunang ugat na ito",
    rootPrompt: "Tatlong makabagong salita ang tumubo mula sa ugat na ito. Hanapin sila.",
    rootProgress: (n) => n === 0 ? "Maghanap ng 3 salita" : n === 3 ? "Nahanap lahat ng tatlo!" : `${n}/3 nahanap`,
    shadeTitle: "Hagdan ng Tindi",
    shadeDesc: "Ayusin ang 5 salita mula pinakamahina hanggang pinakamalakas",
    shadePrompt: "I-tap ang mga card nang sunud-sunod, unahin ang pinakamahina.",
    shadeMild: "Mahina",
    shadeStrong: "Matindi",
    shadeReveal: "Tamang pagkakasunod",
    buildTitle: "Buuin ang Salita",
    buildDesc: "Pagdugtungin ang unlapi + ugat + hulapi para makabuo ng salita",
    buildPrompt: "Buuin ang salitang tugma sa clue",
    idiomTitle: "Tagasalin ng Idyoma",
    idiomDesc: "Ang literal na eksena. Ano talaga ang ibig sabihin?",
    idiomPrompt: "Kung literal nating uunawain ang idyomang ito... ano talaga ang ibig sabihin nito?",
    lensTitle: "Lente ng Kahulugan",
    lensDesc: "Iisang salita, apat na kahulugan. Alin ang bagay?",
    lensPrompt: "Aling kahulugan ng salita ang gamit sa pangungusap?",
    artistTitle: "Artista ng Pinagmulan",
    artistDesc: "Literal na salin ng sinaunang ugat. Anong makabagong salita?",
    artistPrompt: "Anong makabagong salita ang tumubo mula sa sinaunang ugat na ito?",
    catNotebook: "Mula sa notebook mo",
    catOrigin: "Pinagmulan at Kasaysayan",
    catPrecision: "Kawastuhan at Nakalilitong Salita",
    catStructure: "Estruktura at Kahulugan",
    exit: "Isara",
    quizPromptWord: "Ano ang ibig sabihin ng salitang ito?",
    quizPromptMeaning: "Aling salita ang bagay sa kahulugang ito?",
    fillblankPrompt: "Piliin ang nawawalang salita",
    anagramPrompt: "Ayusin ang mga letra",
    anagramHint: "Clue:",
    anagramSubmit: "Suriin",
    anagramReset: "Ulitin",
    speedReady: "Humanda",
    speedGo: "Go!",
    speedSeconds: (n) => n === 1 ? "1 salita!" : `${n} salita!`,
    memoryFlipPrompt: "Itugma ang bawat salita sa kahulugan nito, magbaliktad ng 2 card bawat beses",
    memoryMoves: (n) => n === 1 ? "1 galaw" : `${n} galaw`,
    resultGreat: "Ang galing!",
    resultGood: "Magaling",
    resultKeepGoing: "Tuloy lang sa pagsasanay",
    resultYouMissed: "Mga salitang babalikan",
    resultPlayAgain: "Maglaro ulit",
    resultBackToGames: "Bumalik sa mga laro",
    resultFinalScore: (s) => `${s} puntos`,
    playNext: "Susunod",
    playFinish: "Tapusin",
  },
  af: {
    menuTitle: "Woordspeletjies",
    menuLede: "Skerp jou woordeskat · vyf vinnige modusse",
    streakOne: "1 dag aaneen",
    streakMany: (n) => `${n} dae aaneen`,
    bestEver: (n) => `Beste: ${n}`,
    notEnoughWords: "Jy het eers nog 'n paar woorde nodig",
    notEnoughHint: "Stoor 4 woorde in jou notaboek en kom terug.",
    goNotebook: "Maak my notaboek oop",
    comingSoon: "Binnekort",
    quizTitle: "Betekenisvasvra",
    quizDesc: "Pas die woord by sy betekenis",
    fillblankTitle: "Vul die Gaping",
    fillblankDesc: "Vind die woord wat in die sin ontbreek",
    memoryTitle: "Geheuespel",
    memoryDesc: "Pas elke woord by sy betekenis",
    anagramTitle: "Letterdeurmekaar",
    anagramDesc: "Sit die letters reg met behulp van die wenk",
    speedTitle: "Spoedrondte",
    speedDesc: "Hoeveel woorde kan jy in 60 sekondes regkry?",
    twinTitle: "Tweelingstrik",
    twinDesc: "Woorde wat amper tweelinge is. Watter een is reg?",
    twinPrompt: "Kies die regte woord",
    timeTitle: "Tydreisiger",
    timeDesc: "Wat het hierdie woord VROEËR beteken?",
    timePrompt: "Eeue gelede het hierdie woord beteken:",
    passportTitle: "Woordpaspoort",
    passportDesc: "Raai waar die woord gebore is",
    passportPrompt: "Uit watter taal kom hierdie woord?",
    friendsTitle: "Vals Vriende",
    friendsDesc: "Egte tweeling of 'n strik tussen tale?",
    friendsPrompt: "Beteken hierdie twee woorde dieselfde ding?",
    friendsTrue: "Egte tweeling",
    friendsFalse: "Strik",
    rootTitle: "Worteljag",
    rootDesc: "Vind die 3 woorde uit hierdie ou wortel",
    rootPrompt: "Uit hierdie wortel het drie moderne woorde gegroei. Vind hulle.",
    rootProgress: (n) => n === 0 ? "Vind 3 woorde" : n === 3 ? "Al drie gevind!" : `${n}/3 gevind`,
    shadeTitle: "Kragskaal",
    shadeDesc: "Sit 5 woorde in volgorde, van sagste tot sterkste",
    shadePrompt: "Tik die kaarte in volgorde, die sagste eerste.",
    shadeMild: "Sag",
    shadeStrong: "Sterk",
    shadeReveal: "Regte volgorde",
    buildTitle: "Bou 'n Woord",
    buildDesc: "Klik 'n woord saam uit voorvoegsel + stam + agtervoegsel",
    buildPrompt: "Bou die woord wat by die leidraad pas",
    idiomTitle: "Idioomkraker",
    idiomDesc: "Die letterlike toneel. Wat beteken dit regtig?",
    idiomPrompt: "As ons hierdie idioom letterlik opneem... wat beteken dit eintlik?",
    lensTitle: "Betekenislens",
    lensDesc: "Dieselfde woord, vier betekenisse. Watter een pas?",
    lensPrompt: "In watter betekenis gebruik die sin hierdie woord?",
    artistTitle: "Woordoorsprong-kunstenaar",
    artistDesc: "Letterlike vertaling van 'n ou wortel. Watter moderne woord?",
    artistPrompt: "Watter moderne woord het uit hierdie ou wortel gegroei?",
    catNotebook: "Uit jou notaboek",
    catOrigin: "Oorsprong en Geskiedenis",
    catPrecision: "Presisie en Verwarwoorde",
    catStructure: "Bou en Betekenis",
    exit: "Maak toe",
    quizPromptWord: "Wat beteken hierdie woord?",
    quizPromptMeaning: "Watter woord pas by hierdie betekenis?",
    fillblankPrompt: "Kies die woord wat ontbreek",
    anagramPrompt: "Sit die letters reg",
    anagramHint: "Wenk:",
    anagramSubmit: "Kontroleer",
    anagramReset: "Begin oor",
    speedReady: "Maak gereed",
    speedGo: "Gaan!",
    speedSeconds: (n) => n === 1 ? "1 woord!" : `${n} woorde!`,
    memoryFlipPrompt: "Pas elke woord by sy betekenis, draai 2 kaarte op 'n slag om",
    memoryMoves: (n) => n === 1 ? "1 skuif" : `${n} skuiwe`,
    resultGreat: "Uitstekend!",
    resultGood: "Mooi so",
    resultKeepGoing: "Hou aan oefen",
    resultYouMissed: "Woorde om te hersien",
    resultPlayAgain: "Speel weer",
    resultBackToGames: "Terug na speletjies",
    resultFinalScore: (s) => `${s} punte`,
    playNext: "Volgende",
    playFinish: "Klaar",
  },
  sw: {
    menuTitle: "Michezo ya Maneno",
    menuLede: "Noa msamiati wako · njia tano za haraka",
    streakOne: "Siku 1 mfululizo",
    streakMany: (n) => `Siku ${n} mfululizo`,
    bestEver: (n) => `Rekodi: ${n}`,
    notEnoughWords: "Unahitaji maneno machache zaidi kwanza",
    notEnoughHint: "Hifadhi maneno 4 kwenye daftari lako kisha urudi.",
    goNotebook: "Fungua daftari langu",
    comingSoon: "Hivi karibuni",
    quizTitle: "Chemsha Bongo ya Maana",
    quizDesc: "Linganisha neno na maana yake",
    fillblankTitle: "Jaza Pengo",
    fillblankDesc: "Tafuta neno linalokosekana kwenye sentensi",
    memoryTitle: "Mchezo wa Kumbukumbu",
    memoryDesc: "Oanisha kila neno na maana yake",
    anagramTitle: "Herufi Zilizochanganyika",
    anagramDesc: "Panga upya herufi kwa kutumia kidokezo",
    speedTitle: "Raundi ya Kasi",
    speedDesc: "Unaweza kupata maneno mangapi kwa sekunde 60?",
    twinTitle: "Mtego wa Mapacha",
    twinDesc: "Maneno yanayokaribia kufanana. Lipi ni sahihi?",
    twinPrompt: "Chagua neno sahihi",
    timeTitle: "Msafiri wa Wakati",
    timeDesc: "Neno hili ZAMANI lilimaanisha nini?",
    timePrompt: "Karne nyingi zilizopita, neno hili lilimaanisha:",
    passportTitle: "Pasipoti ya Neno",
    passportDesc: "Kisia neno lilizaliwa wapi",
    passportPrompt: "Neno hili limetoka lugha gani?",
    friendsTitle: "Marafiki Bandia",
    friendsDesc: "Mapacha halisi au mtego kati ya lugha?",
    friendsPrompt: "Je, maneno haya mawili yana maana moja?",
    friendsTrue: "Mapacha halisi",
    friendsFalse: "Mtego",
    rootTitle: "Uwindaji wa Mizizi",
    rootDesc: "Tafuta maneno 3 kutoka kwenye mzizi huu wa kale",
    rootPrompt: "Mzizi huu ulizaa maneno matatu ya kisasa. Yatafute.",
    rootProgress: (n) => n === 0 ? "Tafuta maneno 3" : n === 3 ? "Yote matatu yamepatikana!" : `${n}/3 yamepatikana`,
    shadeTitle: "Ngazi ya Nguvu",
    shadeDesc: "Panga maneno 5 kutoka laini zaidi hadi yenye nguvu zaidi",
    shadePrompt: "Gusa kadi kwa mpangilio, laini zaidi kwanza.",
    shadeMild: "Laini",
    shadeStrong: "Kali",
    shadeReveal: "Mpangilio sahihi",
    buildTitle: "Unda Neno",
    buildDesc: "Unganisha kiambishi awali + mzizi + kiambishi tamati kuunda neno",
    buildPrompt: "Unda neno linalolingana na kidokezo",
    idiomTitle: "Mfumbuzi wa Nahau",
    idiomDesc: "Picha ya neno kwa neno. Kwa kweli inamaanisha nini?",
    idiomPrompt: "Tukichukua nahau hii neno kwa neno... kwa kweli inamaanisha nini?",
    lensTitle: "Lenzi ya Maana",
    lensDesc: "Neno moja, maana nne. Ipi inafaa?",
    lensPrompt: "Sentensi inatumia neno hili kwa maana gani?",
    artistTitle: "Msanii wa Asili ya Maneno",
    artistDesc: "Tafsiri ya moja kwa moja ya mzizi wa kale. Neno la kisasa?",
    artistPrompt: "Ni neno gani la kisasa lililotokana na mzizi huu wa kale?",
    catNotebook: "Kutoka daftari lako",
    catOrigin: "Asili na Historia",
    catPrecision: "Usahihi na Maneno Yanayochanganya",
    catStructure: "Muundo na Maana",
    exit: "Funga",
    quizPromptWord: "Neno hili linamaanisha nini?",
    quizPromptMeaning: "Ni neno gani linalofaa maana hii?",
    fillblankPrompt: "Chagua neno linalokosekana",
    anagramPrompt: "Panga upya herufi",
    anagramHint: "Kidokezo:",
    anagramSubmit: "Kagua",
    anagramReset: "Anza upya",
    speedReady: "Jiandae",
    speedGo: "Anza!",
    speedSeconds: (n) => n === 1 ? "Neno 1!" : `Maneno ${n}!`,
    memoryFlipPrompt: "Oanisha kila neno na maana yake, geuza kadi 2 kwa wakati mmoja",
    memoryMoves: (n) => `Hatua ${n}`,
    resultGreat: "Hongera sana!",
    resultGood: "Kazi nzuri",
    resultKeepGoing: "Endelea kufanya mazoezi",
    resultYouMissed: "Maneno ya kurudia",
    resultPlayAgain: "Cheza tena",
    resultBackToGames: "Rudi kwenye michezo",
    resultFinalScore: (s) => `Pointi ${s}`,
    playNext: "Inayofuata",
    playFinish: "Maliza",
  },
  "zh-CN": {
    menuTitle: "单词游戏",
    menuLede: "提升你的词汇量 · 五种快速模式",
    streakOne: "连续 1 天",
    streakMany: (n) => `连续 ${n} 天`,
    bestEver: (n) => `最佳：${n}`,
    notEnoughWords: "先再多收集几个单词吧",
    notEnoughHint: "在笔记本里保存 4 个单词，再回来玩。",
    goNotebook: "打开我的笔记本",
    comingSoon: "即将推出",
    quizTitle: "词义问答",
    quizDesc: "把单词和它的意思配对",
    fillblankTitle: "填空",
    fillblankDesc: "找出句子里缺少的单词",
    memoryTitle: "记忆配对",
    memoryDesc: "把每个单词和它的意思配成一对",
    anagramTitle: "字母大乱斗",
    anagramDesc: "根据提示把字母排回原样",
    speedTitle: "极速挑战",
    speedDesc: "60 秒内你能答对几个单词？",
    twinTitle: "双胞胎陷阱",
    twinDesc: "长得几乎一样的词。哪个才对？",
    twinPrompt: "选出正确的单词",
    timeTitle: "时空旅行者",
    timeDesc: "这个词以前是什么意思？",
    timePrompt: "几百年前，这个词的意思是：",
    passportTitle: "单词护照",
    passportDesc: "猜猜这个词诞生在哪里",
    passportPrompt: "这个词来自哪种语言？",
    friendsTitle: "假朋友",
    friendsDesc: "真双胞胎，还是跨语言陷阱？",
    friendsPrompt: "这两个词的意思一样吗？",
    friendsTrue: "真双胞胎",
    friendsFalse: "陷阱",
    rootTitle: "词根大搜索",
    rootDesc: "找出来自这个古老词根的 3 个单词",
    rootPrompt: "这个词根长出了三个现代单词。把它们找出来。",
    rootProgress: (n) => n === 0 ? "找出 3 个单词" : n === 3 ? "三个全找到了！" : `已找到 ${n}/3`,
    shadeTitle: "强度阶梯",
    shadeDesc: "把 5 个词从最弱到最强排好",
    shadePrompt: "按顺序点卡片，最弱的先点。",
    shadeMild: "弱",
    shadeStrong: "强",
    shadeReveal: "正确顺序",
    buildTitle: "拼个单词",
    buildDesc: "用前缀 + 词根 + 后缀拼出一个单词",
    buildPrompt: "拼出符合提示的单词",
    idiomTitle: "习语解码器",
    idiomDesc: "字面上的画面。真正的意思是什么？",
    idiomPrompt: "如果按字面理解这个习语……它真正的意思是什么？",
    lensTitle: "词义放大镜",
    lensDesc: "同一个词，四种意思。哪个合适？",
    lensPrompt: "这句话用的是这个词的哪个意思？",
    artistTitle: "词源艺术家",
    artistDesc: "古老词根的字面翻译。现代单词是？",
    artistPrompt: "哪个现代单词来自这个古老词根？",
    catNotebook: "来自你的笔记本",
    catOrigin: "来源与历史",
    catPrecision: "精准与易混词",
    catStructure: "结构与词义",
    exit: "关闭",
    quizPromptWord: "这个单词是什么意思？",
    quizPromptMeaning: "哪个单词符合这个意思？",
    fillblankPrompt: "选出缺少的单词",
    anagramPrompt: "把字母排好",
    anagramHint: "提示：",
    anagramSubmit: "检查",
    anagramReset: "重来",
    speedReady: "准备好",
    speedGo: "开始！",
    speedSeconds: (n) => `${n} 个单词！`,
    memoryFlipPrompt: "把每个单词和它的意思配对，每次翻 2 张卡",
    memoryMoves: (n) => `${n} 步`,
    resultGreat: "太棒了！",
    resultGood: "做得好",
    resultKeepGoing: "继续练习吧",
    resultYouMissed: "要复习的单词",
    resultPlayAgain: "再玩一次",
    resultBackToGames: "返回游戏",
    resultFinalScore: (s) => `${s} 分`,
    playNext: "下一个",
    playFinish: "完成",
  },
  "zh-TW": {
    menuTitle: "單字遊戲",
    menuLede: "提升你的詞彙量 · 五種快速模式",
    streakOne: "連續 1 天",
    streakMany: (n) => `連續 ${n} 天`,
    bestEver: (n) => `最佳：${n}`,
    notEnoughWords: "先再多收集幾個單字吧",
    notEnoughHint: "在筆記本裡儲存 4 個單字，再回來玩。",
    goNotebook: "打開我的筆記本",
    comingSoon: "即將推出",
    quizTitle: "詞義問答",
    quizDesc: "把單字和它的意思配對",
    fillblankTitle: "填空",
    fillblankDesc: "找出句子裡缺少的單字",
    memoryTitle: "記憶配對",
    memoryDesc: "把每個單字和它的意思配成一對",
    anagramTitle: "字母大亂鬥",
    anagramDesc: "根據提示把字母排回原樣",
    speedTitle: "極速挑戰",
    speedDesc: "60 秒內你能答對幾個單字？",
    twinTitle: "雙胞胎陷阱",
    twinDesc: "長得幾乎一樣的字。哪個才對？",
    twinPrompt: "選出正確的單字",
    timeTitle: "時空旅行者",
    timeDesc: "這個字以前是什麼意思？",
    timePrompt: "幾百年前，這個字的意思是：",
    passportTitle: "單字護照",
    passportDesc: "猜猜這個字誕生在哪裡",
    passportPrompt: "這個字來自哪種語言？",
    friendsTitle: "假朋友",
    friendsDesc: "真雙胞胎，還是跨語言陷阱？",
    friendsPrompt: "這兩個字的意思一樣嗎？",
    friendsTrue: "真雙胞胎",
    friendsFalse: "陷阱",
    rootTitle: "字根大搜索",
    rootDesc: "找出來自這個古老字根的 3 個單字",
    rootPrompt: "這個字根長出了三個現代單字。把它們找出來。",
    rootProgress: (n) => n === 0 ? "找出 3 個單字" : n === 3 ? "三個全找到了！" : `已找到 ${n}/3`,
    shadeTitle: "強度階梯",
    shadeDesc: "把 5 個字從最弱到最強排好",
    shadePrompt: "按順序點卡片，最弱的先點。",
    shadeMild: "弱",
    shadeStrong: "強",
    shadeReveal: "正確順序",
    buildTitle: "拼個單字",
    buildDesc: "用字首 + 字根 + 字尾拼出一個單字",
    buildPrompt: "拼出符合提示的單字",
    idiomTitle: "慣用語解碼器",
    idiomDesc: "字面上的畫面。真正的意思是什麼？",
    idiomPrompt: "如果照字面理解這個慣用語……它真正的意思是什麼？",
    lensTitle: "詞義放大鏡",
    lensDesc: "同一個字，四種意思。哪個合適？",
    lensPrompt: "這句話用的是這個字的哪個意思？",
    artistTitle: "字源藝術家",
    artistDesc: "古老字根的字面翻譯。現代單字是？",
    artistPrompt: "哪個現代單字來自這個古老字根？",
    catNotebook: "來自你的筆記本",
    catOrigin: "來源與歷史",
    catPrecision: "精準與易混字",
    catStructure: "結構與詞義",
    exit: "關閉",
    quizPromptWord: "這個單字是什麼意思？",
    quizPromptMeaning: "哪個單字符合這個意思？",
    fillblankPrompt: "選出缺少的單字",
    anagramPrompt: "把字母排好",
    anagramHint: "提示：",
    anagramSubmit: "檢查",
    anagramReset: "重來",
    speedReady: "準備好",
    speedGo: "開始！",
    speedSeconds: (n) => `${n} 個單字！`,
    memoryFlipPrompt: "把每個單字和它的意思配對，每次翻 2 張卡",
    memoryMoves: (n) => `${n} 步`,
    resultGreat: "太棒了！",
    resultGood: "做得好",
    resultKeepGoing: "繼續練習吧",
    resultYouMissed: "要複習的單字",
    resultPlayAgain: "再玩一次",
    resultBackToGames: "返回遊戲",
    resultFinalScore: (s) => `${s} 分`,
    playNext: "下一個",
    playFinish: "完成",
  },
  ko: {
    menuTitle: "단어 게임",
    menuLede: "어휘력을 키워요 · 다섯 가지 빠른 모드",
    streakOne: "1일 연속",
    streakMany: (n) => `${n}일 연속`,
    bestEver: (n) => `최고 기록: ${n}`,
    notEnoughWords: "먼저 단어가 몇 개 더 필요해요",
    notEnoughHint: "노트에 단어 4개를 저장하고 다시 와요.",
    goNotebook: "내 노트 열기",
    comingSoon: "곧 출시",
    quizTitle: "뜻 맞히기 퀴즈",
    quizDesc: "단어와 뜻을 짝지어요",
    fillblankTitle: "빈칸 채우기",
    fillblankDesc: "문장에서 빠진 단어를 찾아요",
    memoryTitle: "기억력 짝 맞추기",
    memoryDesc: "모든 단어를 뜻과 짝지어요",
    anagramTitle: "글자 뒤섞기",
    anagramDesc: "힌트를 보고 글자를 바로 맞춰요",
    speedTitle: "스피드 라운드",
    speedDesc: "60초 동안 몇 개나 맞힐 수 있을까요?",
    twinTitle: "쌍둥이 함정",
    twinDesc: "거의 쌍둥이 같은 단어. 어느 게 맞을까요?",
    twinPrompt: "맞는 단어를 골라요",
    timeTitle: "시간 여행자",
    timeDesc: "이 단어는 옛날에 무슨 뜻이었을까요?",
    timePrompt: "몇백 년 전, 이 단어의 뜻은:",
    passportTitle: "단어 여권",
    passportDesc: "단어가 어디서 태어났는지 맞혀요",
    passportPrompt: "이 단어는 어느 언어에서 왔을까요?",
    friendsTitle: "가짜 친구",
    friendsDesc: "진짜 쌍둥이일까, 언어 사이의 함정일까?",
    friendsPrompt: "이 두 단어는 같은 뜻일까요?",
    friendsTrue: "진짜 쌍둥이",
    friendsFalse: "함정",
    rootTitle: "어근 찾기",
    rootDesc: "이 오래된 어근에서 나온 단어 3개를 찾아요",
    rootPrompt: "이 어근에서 현대 단어 세 개가 자라났어요. 찾아 봐요.",
    rootProgress: (n) => n === 0 ? "단어 3개 찾기" : n === 3 ? "세 개 모두 찾았어요!" : `${n}/3 찾음`,
    shadeTitle: "강도 사다리",
    shadeDesc: "단어 5개를 가장 약한 것부터 가장 강한 것까지 나열해요",
    shadePrompt: "가장 약한 것부터 차례대로 카드를 눌러요.",
    shadeMild: "약함",
    shadeStrong: "강함",
    shadeReveal: "정답 순서",
    buildTitle: "단어 만들기",
    buildDesc: "접두사 + 어근 + 접미사로 단어를 조립해요",
    buildPrompt: "힌트에 맞는 단어를 만들어요",
    idiomTitle: "관용구 해독기",
    idiomDesc: "글자 그대로의 장면. 진짜 뜻은 뭘까요?",
    idiomPrompt: "이 관용구를 글자 그대로 받아들이면... 실제로는 무슨 뜻일까요?",
    lensTitle: "뜻 돋보기",
    lensDesc: "같은 단어, 네 가지 뜻. 어느 게 맞을까요?",
    lensPrompt: "이 문장은 단어를 어떤 뜻으로 썼을까요?",
    artistTitle: "어원 아티스트",
    artistDesc: "오래된 어근을 글자 그대로 옮기면. 현대 단어는?",
    artistPrompt: "이 오래된 어근에서 자라난 현대 단어는 무엇일까요?",
    catNotebook: "내 노트에서",
    catOrigin: "기원과 역사",
    catPrecision: "정확성과 헷갈리는 단어",
    catStructure: "구조와 뜻",
    exit: "닫기",
    quizPromptWord: "이 단어는 무슨 뜻일까요?",
    quizPromptMeaning: "이 뜻에 맞는 단어는 무엇일까요?",
    fillblankPrompt: "빠진 단어를 골라요",
    anagramPrompt: "글자를 바로 맞춰요",
    anagramHint: "힌트:",
    anagramSubmit: "확인",
    anagramReset: "다시 하기",
    speedReady: "준비",
    speedGo: "시작!",
    speedSeconds: (n) => `${n}개!`,
    memoryFlipPrompt: "단어와 뜻을 짝지어요. 카드는 한 번에 2장씩 뒤집어요",
    memoryMoves: (n) => `${n}번 이동`,
    resultGreat: "정말 잘했어요!",
    resultGood: "잘했어요",
    resultKeepGoing: "계속 연습해요",
    resultYouMissed: "복습할 단어",
    resultPlayAgain: "다시 하기",
    resultBackToGames: "게임으로 돌아가기",
    resultFinalScore: (s) => `${s}점`,
    playNext: "다음",
    playFinish: "끝내기",
  },
  th: {
    menuTitle: "เกมคำศัพท์",
    menuLede: "ฝึกคลังคำศัพท์ของคุณ · ห้าโหมดเล่นเร็ว",
    streakOne: "ต่อเนื่อง 1 วัน",
    streakMany: (n) => `ต่อเนื่อง ${n} วัน`,
    bestEver: (n) => `สถิติสูงสุด: ${n}`,
    notEnoughWords: "ต้องมีคำศัพท์เพิ่มอีกนิดก่อนนะ",
    notEnoughHint: "บันทึกคำ 4 คำลงในสมุดแล้วกลับมาเล่นกัน",
    goNotebook: "เปิดสมุดของฉัน",
    comingSoon: "เร็วๆ นี้",
    quizTitle: "ทายความหมาย",
    quizDesc: "จับคู่คำกับความหมายของมัน",
    fillblankTitle: "เติมคำในช่องว่าง",
    fillblankDesc: "หาคำที่หายไปในประโยค",
    memoryTitle: "จับคู่ความจำ",
    memoryDesc: "จับคู่ทุกคำกับความหมายของมัน",
    anagramTitle: "สลับตัวอักษร",
    anagramDesc: "เรียงตัวอักษรใหม่จากคำใบ้",
    speedTitle: "รอบความเร็ว",
    speedDesc: "ใน 60 วินาที คุณตอบถูกได้กี่คำ?",
    twinTitle: "กับดักคำแฝด",
    twinDesc: "คำที่เกือบเหมือนกัน คำไหนถูก?",
    twinPrompt: "เลือกคำที่ถูกต้อง",
    timeTitle: "นักเดินทางข้ามเวลา",
    timeDesc: "เมื่อก่อนคำนี้เคยหมายความว่าอะไร?",
    timePrompt: "เมื่อหลายร้อยปีก่อน คำนี้หมายถึง:",
    passportTitle: "พาสปอร์ตคำศัพท์",
    passportDesc: "ทายว่าคำนี้เกิดที่ไหน",
    passportPrompt: "คำนี้มาจากภาษาอะไร?",
    friendsTitle: "เพื่อนปลอม",
    friendsDesc: "แฝดจริง หรือกับดักข้ามภาษา?",
    friendsPrompt: "สองคำนี้มีความหมายเหมือนกันไหม?",
    friendsTrue: "แฝดจริง",
    friendsFalse: "กับดัก",
    rootTitle: "ล่ารากศัพท์",
    rootDesc: "หา 3 คำที่มาจากรากศัพท์โบราณนี้",
    rootPrompt: "รากศัพท์นี้งอกเป็นคำสมัยใหม่สามคำ หาให้เจอนะ",
    rootProgress: (n) => n === 0 ? "หา 3 คำ" : n === 3 ? "เจอครบทั้งสามคำ!" : `เจอแล้ว ${n}/3`,
    shadeTitle: "บันไดความแรง",
    shadeDesc: "เรียง 5 คำจากเบาที่สุดไปแรงที่สุด",
    shadePrompt: "แตะการ์ดตามลำดับ เริ่มจากเบาที่สุด",
    shadeMild: "เบา",
    shadeStrong: "แรง",
    shadeReveal: "ลำดับที่ถูกต้อง",
    buildTitle: "ประกอบคำ",
    buildDesc: "ต่อคำจากคำเติมหน้า + รากศัพท์ + คำเติมท้าย",
    buildPrompt: "ประกอบคำที่ตรงกับคำใบ้",
    idiomTitle: "ถอดรหัสสำนวน",
    idiomDesc: "ภาพตามตัวอักษร แล้วจริงๆ หมายความว่าอะไร?",
    idiomPrompt: "ถ้าแปลสำนวนนี้ตรงตัว... จริงๆ แล้วมันหมายความว่าอะไร?",
    lensTitle: "แว่นขยายความหมาย",
    lensDesc: "คำเดียว สี่ความหมาย อันไหนเข้ากัน?",
    lensPrompt: "ประโยคนี้ใช้คำนี้ในความหมายไหน?",
    artistTitle: "ศิลปินที่มาของคำ",
    artistDesc: "แปลตรงตัวจากรากศัพท์โบราณ คำสมัยใหม่คือ?",
    artistPrompt: "คำสมัยใหม่คำไหนงอกมาจากรากศัพท์โบราณนี้?",
    catNotebook: "จากสมุดของคุณ",
    catOrigin: "ที่มาและประวัติ",
    catPrecision: "ความแม่นยำและคำที่สับสนง่าย",
    catStructure: "โครงสร้างและความหมาย",
    exit: "ปิด",
    quizPromptWord: "คำนี้หมายความว่าอะไร?",
    quizPromptMeaning: "คำไหนตรงกับความหมายนี้?",
    fillblankPrompt: "เลือกคำที่หายไป",
    anagramPrompt: "เรียงตัวอักษรใหม่",
    anagramHint: "คำใบ้:",
    anagramSubmit: "ตรวจ",
    anagramReset: "เริ่มใหม่",
    speedReady: "เตรียมตัว",
    speedGo: "ไปเลย!",
    speedSeconds: (n) => `${n} คำ!`,
    memoryFlipPrompt: "จับคู่แต่ละคำกับความหมาย เปิดการ์ดครั้งละ 2 ใบ",
    memoryMoves: (n) => `${n} ครั้ง`,
    resultGreat: "เยี่ยมมาก!",
    resultGood: "ทำได้ดี",
    resultKeepGoing: "ฝึกต่อไปนะ",
    resultYouMissed: "คำที่ต้องทบทวน",
    resultPlayAgain: "เล่นอีกครั้ง",
    resultBackToGames: "กลับไปที่เกม",
    resultFinalScore: (s) => `${s} คะแนน`,
    playNext: "ถัดไป",
    playFinish: "จบ",
  },
  bn: {
    menuTitle: "শব্দের খেলা",
    menuLede: "তোমার শব্দভান্ডার শাণিত করো · পাঁচটি দ্রুত মোড",
    streakOne: "টানা ১ দিন",
    streakMany: (n) => `টানা ${n} দিন`,
    bestEver: (n) => `সেরা: ${n}`,
    notEnoughWords: "আগে আরও কয়েকটা শব্দ দরকার",
    notEnoughHint: "খাতায় ৪টি শব্দ সেভ করো, তারপর ফিরে এসো।",
    goNotebook: "আমার খাতা খোলো",
    comingSoon: "শীঘ্রই আসছে",
    quizTitle: "অর্থের কুইজ",
    quizDesc: "শব্দটিকে তার অর্থের সাথে মেলাও",
    fillblankTitle: "শূন্যস্থান পূরণ",
    fillblankDesc: "বাক্যে হারিয়ে যাওয়া শব্দটি খুঁজে বের করো",
    memoryTitle: "স্মৃতির জোড়া",
    memoryDesc: "প্রতিটি শব্দকে তার অর্থের সাথে জোড়া লাগাও",
    anagramTitle: "অক্ষরের গোলমাল",
    anagramDesc: "সূত্র দেখে অক্ষরগুলো ঠিকঠাক সাজাও",
    speedTitle: "দ্রুত রাউন্ড",
    speedDesc: "৬০ সেকেন্ডে কতগুলো শব্দ ঠিক বলতে পারবে?",
    twinTitle: "যমজের ফাঁদ",
    twinDesc: "প্রায় যমজ শব্দ। কোনটা ঠিক?",
    twinPrompt: "ঠিক শব্দটি বেছে নাও",
    timeTitle: "সময়ের যাত্রী",
    timeDesc: "এই শব্দটির আগে কী মানে ছিল?",
    timePrompt: "কয়েকশো বছর আগে এই শব্দের মানে ছিল:",
    passportTitle: "শব্দের পাসপোর্ট",
    passportDesc: "অনুমান করো শব্দটি কোথায় জন্মেছে",
    passportPrompt: "এই শব্দটি কোন ভাষা থেকে এসেছে?",
    friendsTitle: "নকল বন্ধু",
    friendsDesc: "আসল যমজ, নাকি দুই ভাষার ফাঁদ?",
    friendsPrompt: "এই দুটি শব্দের মানে কি একই?",
    friendsTrue: "আসল যমজ",
    friendsFalse: "ফাঁদ",
    rootTitle: "মূল শব্দের খোঁজ",
    rootDesc: "এই প্রাচীন মূল থেকে আসা ৩টি শব্দ খুঁজে বের করো",
    rootPrompt: "এই মূল থেকে তিনটি আধুনিক শব্দ জন্মেছে। খুঁজে বের করো।",
    rootProgress: (n) => n === 0 ? "৩টি শব্দ খোঁজো" : n === 3 ? "তিনটিই পাওয়া গেছে!" : `${n}/3 পাওয়া গেছে`,
    shadeTitle: "তীব্রতার সিঁড়ি",
    shadeDesc: "৫টি শব্দকে সবচেয়ে মৃদু থেকে সবচেয়ে তীব্র পর্যন্ত সাজাও",
    shadePrompt: "ক্রমানুসারে কার্ডে ট্যাপ করো, সবচেয়ে মৃদুটি আগে।",
    shadeMild: "মৃদু",
    shadeStrong: "তীব্র",
    shadeReveal: "সঠিক ক্রম",
    buildTitle: "শব্দ বানাও",
    buildDesc: "উপসর্গ + মূল + প্রত্যয় জুড়ে একটি শব্দ বানাও",
    buildPrompt: "সূত্রের সাথে মেলে এমন শব্দ বানাও",
    idiomTitle: "বাগধারা রহস্যভেদ",
    idiomDesc: "আক্ষরিক দৃশ্য। আসলে এর মানে কী?",
    idiomPrompt: "এই বাগধারাটিকে যদি আক্ষরিক অর্থে ধরি... আসলে এর মানে কী?",
    lensTitle: "অর্থের লেন্স",
    lensDesc: "একই শব্দ, চারটি অর্থ। কোনটা মানায়?",
    lensPrompt: "বাক্যটি শব্দটিকে কোন অর্থে ব্যবহার করেছে?",
    artistTitle: "শব্দের উৎস শিল্পী",
    artistDesc: "প্রাচীন মূলের আক্ষরিক অনুবাদ। আধুনিক শব্দটি কী?",
    artistPrompt: "এই প্রাচীন মূল থেকে কোন আধুনিক শব্দ জন্মেছে?",
    catNotebook: "তোমার খাতা থেকে",
    catOrigin: "উৎস ও ইতিহাস",
    catPrecision: "নির্ভুলতা ও বিভ্রান্তিকর শব্দ",
    catStructure: "গঠন ও অর্থ",
    exit: "বন্ধ করো",
    quizPromptWord: "এই শব্দের মানে কী?",
    quizPromptMeaning: "কোন শব্দটি এই অর্থের সাথে মেলে?",
    fillblankPrompt: "হারিয়ে যাওয়া শব্দটি বেছে নাও",
    anagramPrompt: "অক্ষরগুলো সাজাও",
    anagramHint: "সূত্র:",
    anagramSubmit: "যাচাই করো",
    anagramReset: "আবার শুরু",
    speedReady: "তৈরি হও",
    speedGo: "শুরু!",
    speedSeconds: (n) => `${n}টি শব্দ!`,
    memoryFlipPrompt: "প্রতিটি শব্দকে তার অর্থের সাথে মেলাও, একবারে ২টি কার্ড উল্টাও",
    memoryMoves: (n) => `${n}টি চাল`,
    resultGreat: "দারুণ!",
    resultGood: "ভালো হয়েছে",
    resultKeepGoing: "অনুশীলন চালিয়ে যাও",
    resultYouMissed: "আবার দেখার শব্দ",
    resultPlayAgain: "আবার খেলো",
    resultBackToGames: "খেলায় ফিরে যাও",
    resultFinalScore: (s) => `${s} পয়েন্ট`,
    playNext: "পরেরটি",
    playFinish: "শেষ",
  },
  da: {
    menuTitle: "Ordspil",
    menuLede: "Skærp dit ordforråd · fem hurtige spil",
    streakOne: "1 dag i træk",
    streakMany: (n) => `${n} dage i træk`,
    bestEver: (n) => `Rekord: ${n}`,
    notEnoughWords: "Du skal bruge et par ord mere først",
    notEnoughHint: "Gem 4 ord i din notesbog og kom tilbage.",
    goNotebook: "Åbn min notesbog",
    comingSoon: "Snart",
    quizTitle: "Betydningsquiz",
    quizDesc: "Match ordet med dets betydning",
    fillblankTitle: "Udfyld Hullet",
    fillblankDesc: "Find det ord, der mangler i sætningen",
    memoryTitle: "Vendespil",
    memoryDesc: "Par hvert ord med dets betydning",
    anagramTitle: "Bogstavrod",
    anagramDesc: "Sæt bogstaverne på plads ud fra ledetråden",
    speedTitle: "Lynrunde",
    speedDesc: "Hvor mange ord kan du klare på 60 sekunder?",
    twinTitle: "Tvillingefælden",
    twinDesc: "Ord, der næsten er tvillinger. Hvilket er rigtigt?",
    twinPrompt: "Vælg det rigtige ord",
    timeTitle: "Tidsrejsende",
    timeDesc: "Hvad betød dette ord FØR I TIDEN?",
    timePrompt: "For flere hundrede år siden betød dette ord:",
    passportTitle: "Ordpas",
    passportDesc: "Gæt hvor ordet blev født",
    passportPrompt: "Hvilket sprog kommer dette ord fra?",
    friendsTitle: "Falske Venner",
    friendsDesc: "Ægte tvilling eller en fælde mellem sprog?",
    friendsPrompt: "Betyder de to ord det samme?",
    friendsTrue: "Ægte tvilling",
    friendsFalse: "Fælde",
    rootTitle: "Rodjagt",
    rootDesc: "Find de 3 ord fra denne gamle rod",
    rootPrompt: "Denne rod er vokset til tre moderne ord. Find dem.",
    rootProgress: (n) => n === 0 ? "Find 3 ord" : n === 3 ? "Alle tre fundet!" : `${n}/3 fundet`,
    shadeTitle: "Styrkeskala",
    shadeDesc: "Sæt 5 ord i rækkefølge fra mildest til stærkest",
    shadePrompt: "Tryk på kortene i rækkefølge, det mildeste først.",
    shadeMild: "Mild",
    shadeStrong: "Stærk",
    shadeReveal: "Rigtig rækkefølge",
    buildTitle: "Byg et Ord",
    buildDesc: "Sæt et ord sammen af forstavelse + rod + endelse",
    buildPrompt: "Byg det ord, der passer til ledetråden",
    idiomTitle: "Udtryksknækkeren",
    idiomDesc: "Scenen helt bogstaveligt. Hvad betyder det egentlig?",
    idiomPrompt: "Hvis vi tog dette udtryk helt bogstaveligt... hvad betyder det så egentlig?",
    lensTitle: "Betydningslinsen",
    lensDesc: "Samme ord, fire betydninger. Hvilken passer?",
    lensPrompt: "Hvilken betydning af ordet bruger sætningen?",
    artistTitle: "Ordoprindelseskunstner",
    artistDesc: "Bogstavelig oversættelse af en gammel rod. Moderne ord?",
    artistPrompt: "Hvilket moderne ord voksede ud af denne gamle rod?",
    catNotebook: "Fra din notesbog",
    catOrigin: "Oprindelse og Historie",
    catPrecision: "Præcision og Forvekslinger",
    catStructure: "Opbygning og Betydning",
    exit: "Luk",
    quizPromptWord: "Hvad betyder dette ord?",
    quizPromptMeaning: "Hvilket ord passer til denne betydning?",
    fillblankPrompt: "Vælg det manglende ord",
    anagramPrompt: "Sæt bogstaverne på plads",
    anagramHint: "Ledetråd:",
    anagramSubmit: "Tjek",
    anagramReset: "Nulstil",
    speedReady: "Gør dig klar",
    speedGo: "Start!",
    speedSeconds: (n) => `${n} ord!`,
    memoryFlipPrompt: "Match hvert ord med dets betydning, vend 2 kort ad gangen",
    memoryMoves: (n) => n === 1 ? "1 træk" : `${n} træk`,
    resultGreat: "Godt klaret!",
    resultGood: "Flot arbejde",
    resultKeepGoing: "Bliv ved med at øve",
    resultYouMissed: "Ord at øve igen",
    resultPlayAgain: "Spil igen",
    resultBackToGames: "Tilbage til spillene",
    resultFinalScore: (s) => `${s} point`,
    playNext: "Næste",
    playFinish: "Færdig",
  },
  hu: {
    menuTitle: "Szójátékok",
    menuLede: "Fejleszd a szókincsed · öt gyors játékmód",
    streakOne: "1 napos sorozat",
    streakMany: (n) => `${n} napos sorozat`,
    bestEver: (n) => `Rekord: ${n}`,
    notEnoughWords: "Előbb kell még néhány szó",
    notEnoughHint: "Ments el 4 szót a füzetedbe, és gyere vissza.",
    goNotebook: "Füzetem megnyitása",
    comingSoon: "Hamarosan",
    quizTitle: "Jelentéskvíz",
    quizDesc: "Párosítsd a szót a jelentésével",
    fillblankTitle: "Töltsd ki a hiányt",
    fillblankDesc: "Keresd meg a mondatból hiányzó szót",
    memoryTitle: "Memóriajáték",
    memoryDesc: "Párosíts minden szót a jelentésével",
    anagramTitle: "Betűkavaró",
    anagramDesc: "Rakd sorba a betűket a tipp alapján",
    speedTitle: "Villámkör",
    speedDesc: "Hány szót találsz el 60 másodperc alatt?",
    twinTitle: "Ikercsapda",
    twinDesc: "Majdnem ikerszavak. Melyik a helyes?",
    twinPrompt: "Válaszd ki a helyes szót",
    timeTitle: "Időutazó",
    timeDesc: "Mit jelentett ez a szó RÉGEN?",
    timePrompt: "Évszázadokkal ezelőtt ez a szó ezt jelentette:",
    passportTitle: "Szóútlevél",
    passportDesc: "Találd ki, hol született a szó",
    passportPrompt: "Melyik nyelvből jött ez a szó?",
    friendsTitle: "Hamis barátok",
    friendsDesc: "Igazi iker vagy nyelvek közti csapda?",
    friendsPrompt: "Ugyanazt jelenti ez a két szó?",
    friendsTrue: "Igazi iker",
    friendsFalse: "Csapda",
    rootTitle: "Gyökérvadászat",
    rootDesc: "Keresd meg a 3 szót, amely ebből az ősi gyökből jön",
    rootPrompt: "Ebből a gyökből három mai szó nőtt ki. Keresd meg őket.",
    rootProgress: (n) => n === 0 ? "Keress 3 szót" : n === 3 ? "Mind a hármat megtaláltad!" : `${n}/3 megvan`,
    shadeTitle: "Erősségi skála",
    shadeDesc: "Rakj sorba 5 szót a legenyhébbtől a legerősebbig",
    shadePrompt: "Koppints a kártyákra sorban, a legenyhébbel kezdd.",
    shadeMild: "Enyhe",
    shadeStrong: "Erős",
    shadeReveal: "Helyes sorrend",
    buildTitle: "Szóépítő",
    buildDesc: "Rakj össze egy szót előtagból + tőből + utótagból",
    buildPrompt: "Építsd meg a tippnek megfelelő szót",
    idiomTitle: "Szólásfejtő",
    idiomDesc: "A szó szerinti jelenet. Mit jelent valójában?",
    idiomPrompt: "Ha ezt a szólást szó szerint vennénk... mit jelent valójában?",
    lensTitle: "Jelentésnagyító",
    lensDesc: "Ugyanaz a szó, négy jelentés. Melyik illik?",
    lensPrompt: "Melyik jelentésében használja a mondat ezt a szót?",
    artistTitle: "Szóeredet-művész",
    artistDesc: "Egy ősi gyök szó szerinti fordítása. Mi a mai szó?",
    artistPrompt: "Melyik mai szó nőtt ki ebből az ősi gyökből?",
    catNotebook: "A füzetedből",
    catOrigin: "Eredet és történet",
    catPrecision: "Pontosság és összetéveszthető szavak",
    catStructure: "Felépítés és jelentés",
    exit: "Bezárás",
    quizPromptWord: "Mit jelent ez a szó?",
    quizPromptMeaning: "Melyik szó illik ehhez a jelentéshez?",
    fillblankPrompt: "Válaszd ki a hiányzó szót",
    anagramPrompt: "Rakd sorba a betűket",
    anagramHint: "Tipp:",
    anagramSubmit: "Ellenőrzés",
    anagramReset: "Újra",
    speedReady: "Készülj",
    speedGo: "Rajt!",
    speedSeconds: (n) => `${n} szó!`,
    memoryFlipPrompt: "Párosíts minden szót a jelentésével, egyszerre 2 kártyát fordíts fel",
    memoryMoves: (n) => `${n} lépés`,
    resultGreat: "Szuper!",
    resultGood: "Szép munka",
    resultKeepGoing: "Gyakorolj tovább",
    resultYouMissed: "Ismétlendő szavak",
    resultPlayAgain: "Újra játszom",
    resultBackToGames: "Vissza a játékokhoz",
    resultFinalScore: (s) => `${s} pont`,
    playNext: "Tovább",
    playFinish: "Befejezés",
  },
};

function LangSwitch() {
  const { lang, setLang } = useLang();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);
  const active = LANGS.find((l) => l.code === lang) ?? LANGS[1];
  return (
    <div ref={wrapRef} className="wb-lang-chip-wrap">
      <button type="button" className="wb-lang-chip" onClick={() => setOpen((v) => !v)}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18" />
        </svg>
        {active.label}
      </button>
      {open && (
        <ul className="wb-lang-menu" role="listbox">
          <LangSearchList lang={lang} onPick={(c) => { setLang(c); setOpen(false); }} onClose={() => setOpen(false)}>
          {(langRows) => langRows.map((l) => (
            <li key={l.code}>
              <button
                type="button"
                className={l.code === lang ? "is-active" : ""}
                onClick={() => { if (toggleLangGroup(l.code)) return; setLang(l.code); setOpen(false); }}
              >
                <img className="wb-lang-flag" src={`https://flagcdn.com/40x30/${l.flag}.png`} srcSet={`https://flagcdn.com/80x60/${l.flag}.png 2x`} width="20" height="15" alt="" loading="lazy" /><span style={{ display: "inline-flex", flexDirection: "column", lineHeight: 1.2, verticalAlign: "middle" }}><span>{uiLangName(l.code, lang)}</span>{uiLangName(l.code, lang) !== l.label && <span dir={l.dir} style={{ fontSize: 11, opacity: 0.5, unicodeBidi: "isolate" }}>{l.label}</span>}</span>
              </button>
            </li>
          ))}
          </LangSearchList>
        </ul>
      )}
    </div>
  );
}

/** Words by topic, per subjects language: the choice, the two labels, the two empty choices, the two age groups.
 *  Every UI language (2026-12-24, scripts/games-copy-langs.mjs), ready for when /subjects opens in more of them
 *  (subjectsLangFor decides; today he, en, de and ar). */
const TOPIC_SRC: Record<string, [string, string, string, string, string, string, string]> = {
  en: ["Words by topic", "Subject", "Topic", "Pick a subject", "Pick a topic", "Younger", "Older"],
  he: ["מילים לפי נושא", "מקצוע", "נושא", "בוחרים מקצוע", "בוחרים נושא", "צעירים", "בוגרים"],
  ar: ["كلمات حسب الموضوع", "المادة", "الموضوع", "نختار مادة", "نختار موضوعًا", "الصغار", "الكبار"],
  ru: ["Слова по темам", "Предмет", "Тема", "Выберите предмет", "Выберите тему", "Младшие классы", "Старшие классы"],
  es: ["Palabras por tema", "Materia", "Tema", "Elige una materia", "Elige un tema", "Primeros grados", "Grados mayores"],
  pt: ["Palavras por tema", "Matéria", "Tema", "Escolha uma matéria", "Escolha um tema", "Mais novos", "Mais velhos"],
  fr: ["Mots par thème", "Matière", "Thème", "Choisis une matière", "Choisis un thème", "Plus jeunes", "Plus grands"],
  de: ["Wörter nach Thema", "Fach", "Thema", "Fach wählen", "Thema wählen", "Jüngere", "Ältere"],
  cs: ["Slova podle tématu", "Předmět", "Téma", "Vyber předmět", "Vyber téma", "Mladší", "Starší"],
  sk: ["Slová podľa témy", "Predmet", "Téma", "Vyber predmet", "Vyber tému", "Mladšie ročníky", "Staršie ročníky"],
  it: ["Parole per argomento", "Materia", "Argomento", "Scegli una materia", "Scegli un argomento", "Più piccoli", "Più grandi"],
  ja: ["テーマごとの単語", "教科", "テーマ", "教科をえらぶ", "テーマをえらぶ", "低学年向け", "高学年向け"],
  hi: ["विषय के हिसाब से शब्द", "विषय", "अध्याय", "कोई विषय चुनें", "कोई अध्याय चुनें", "छोटी कक्षाएँ", "बड़ी कक्षाएँ"],
  am: ["ቃላት በርዕስ", "ትምህርት", "ርዕስ", "ትምህርት ምረጥ", "ርዕስ ምረጥ", "ታናሾች", "ትልልቆች"],
  uk: ["Слова за темами", "Предмет", "Тема", "Виберіть предмет", "Виберіть тему", "Молодші класи", "Старші класи"],
  tr: ["Konuya göre kelimeler", "Ders", "Konu", "Bir ders seç", "Bir konu seç", "Küçük sınıflar", "Büyük sınıflar"],
  pl: ["Słowa według tematu", "Przedmiot", "Temat", "Wybierz przedmiot", "Wybierz temat", "Młodsze klasy", "Starsze klasy"],
  fa: ["کلمه‌ها بر پایه موضوع", "درس", "موضوع", "یک درس را انتخاب کنید", "یک موضوع را انتخاب کنید", "کوچک‌ترها", "بزرگ‌ترها"],
  id: ["Kata per topik", "Mata pelajaran", "Topik", "Pilih mata pelajaran", "Pilih topik", "Kelas kecil", "Kelas besar"],
  nl: ["Woorden per onderwerp", "Vak", "Onderwerp", "Kies een vak", "Kies een onderwerp", "Onderbouw", "Bovenbouw"],
  el: ["Λέξεις ανά θέμα", "Μάθημα", "Θέμα", "Διάλεξε μάθημα", "Διάλεξε θέμα", "Μικρότερες τάξεις", "Μεγαλύτερες τάξεις"],
  zu: ["Amagama ngesihloko", "Isifundo", "Isihloko", "Khetha isifundo", "Khetha isihloko", "Amabanga aphansi", "Amabanga aphezulu"],
  vi: ["Từ theo chủ đề", "Môn học", "Chủ đề", "Chọn môn học", "Chọn chủ đề", "Khối nhỏ", "Khối lớn"],
  fil: ["Mga salita ayon sa paksa", "Asignatura", "Paksa", "Pumili ng asignatura", "Pumili ng paksa", "Mas mababang baitang", "Mas mataas na baitang"],
  af: ["Woorde volgens onderwerp", "Vak", "Onderwerp", "Kies 'n vak", "Kies 'n onderwerp", "Jonger", "Ouer"],
  sw: ["Maneno kwa mada", "Somo", "Mada", "Chagua somo", "Chagua mada", "Madarasa ya chini", "Madarasa ya juu"],
  "zh-CN": ["按主题选单词", "学科", "主题", "选择学科", "选择主题", "低年级", "高年级"],
  "zh-TW": ["主題單字", "科目", "主題", "選擇科目", "選擇主題", "低年級", "高年級"],
  ko: ["주제별 단어", "과목", "주제", "과목을 골라요", "주제를 골라요", "저학년", "고학년"],
  th: ["คำตามหัวข้อ", "วิชา", "หัวข้อ", "เลือกวิชา", "เลือกหัวข้อ", "เด็กเล็ก", "เด็กโต"],
  bn: ["বিষয় অনুযায়ী শব্দ", "পাঠ্যবিষয়", "বিষয়", "একটা পাঠ্যবিষয় বেছে নাও", "একটা বিষয় বেছে নাও", "ছোটদের", "বড়দের"],
  da: ["Ord efter emne", "Fag", "Emne", "Vælg et fag", "Vælg et emne", "Yngre klasser", "Ældre klasser"],
  hu: ["Szavak témák szerint", "Tantárgy", "Téma", "Válassz tantárgyat", "Válassz témát", "Kisebbeknek", "Nagyobbaknak"],
  xh: ["Amagama ngomxholo", "Isifundo", "Umxholo", "Khetha isifundo", "Khetha umxholo", "Abancinci", "Abakhulu"],
  nso: ["Mantšu ka sehlogo", "Thuto", "Sehlogo", "Kgetha thuto", "Kgetha sehlogo", "Banyenyane", "Bagolo"],
  tn: ["Mafoko ka setlhogo", "Thuto", "Setlhogo", "Tlhopha thuto", "Tlhopha setlhogo", "Ba bannye", "Ba bagolo"],
  st: ["Mantswe ka sehlooho", "Thuto", "Sehlooho", "Kgetha thuto", "Kgetha sehlooho", "Tsa ba banyenyane", "Tsa ba baholo"],
  ts: ["Marito hi tinhlokomhaka", "Dyondzo", "Nhlokomhaka", "Hlawula dyondzo", "Hlawula nhlokomhaka", "Lavatsongo", "Lavakulu"],
  ss: ["Emagama ngetihloko", "Sifundvo", "Sihloko", "Khetsa sifundvo", "Khetsa sihloko", "Emabanga laphansi", "Emabanga lasetulu"],
  ve: ["Maipfi nga ṱhoho", "Thero", "Ṱhoho", "Nangani thero", "Nangani ṱhoho", "Vhaṱuku", "Vhahulwane"],
  nr: ["Amezwi ngesihloko", "Isifundo", "Isihloko", "Khetha isifundo", "Khetha isihloko", "Abancani", "Abakhulu"],
};


/** The card line of "Build a sentence" (2026-12-12): Hebrew first, in Gadi's wording sheet. */
const SCRAMBLE_DESC: Record<string, string> = {
  he: "המילים במשפט התבלבלו: מסדרים אותן בחזרה",
  en: "The words got mixed up: put the sentence back in order",
  // The other interface languages (scripts/sound-games-copy.mjs, 2026-12-24).
  af: "Die woorde is deurmekaar, sit die sin weer in volgorde",
  am: "ቃላቱ ተቀላቅለዋል, ዓረፍተ ነገሩን በቅደም ተከተል መልስ",
  ar: "اختلطت الكلمات، أعيدوا الجملة إلى ترتيبها",
  bn: "শব্দগুলো গুলিয়ে গেছে, বাক্যটা আবার ঠিক করে সাজাও",
  cs: "Slova se pomíchala, vrať větu do správného pořadí",
  da: "Ordene blev blandet. Sæt sætningen i rigtig rækkefølge",
  de: "Die Wörter sind durcheinander, bring den Satz wieder in die richtige Reihenfolge",
  el: "Οι λέξεις μπερδεύτηκαν, βάλτε την πρόταση ξανά στη σειρά",
  es: "Las palabras se mezclaron: pon la frase en orden",
  fa: "کلمه‌ها قاطی شده‌اند، جمله را دوباره به ترتیب بچینید",
  fil: "Nagkagulo ang mga salita, ayusin ulit ang pangungusap",
  fr: "Les mots sont mélangés, remets la phrase dans l'ordre",
  hi: "शब्द उलट-पुलट हो गए हैं, वाक्य फिर से सही क्रम में लगाएँ",
  hu: "Összekeveredtek a szavak, rakd vissza sorrendbe a mondatot",
  id: "Kata-katanya acak. Susun lagi jadi kalimat",
  it: "Le parole si sono mescolate, rimetti la frase in ordine",
  ja: "ばらばらのことばをならべて、文をもどそう",
  ko: "단어가 섞였어요. 문장을 다시 순서대로 놓아 봐요",
  nl: "De woorden staan door elkaar, zet de zin weer in de goede volgorde",
  nr: "Amezwi ahlangahlangene, buyisela umutjho ngendlela efaneleko",
  nso: "Mantšu a hlakane, bušetša lefoko ka tatelano ya lona",
  pl: "Słowa się pomieszały, ułóżcie zdanie po kolei",
  pt: "As palavras se misturaram: coloque a frase na ordem certa",
  ru: "Слова перепутались, расставьте предложение по порядку",
  sk: "Slová sa pomiešali, daj vetu znova do poradia",
  ss: "Emagama adidanile, buyisela umusho ngendlela yawo",
  st: "Mantswe a ferekanne, a behe hape ka tatellano",
  sw: "Maneno yamechanganyika, rudisha sentensi kwa mpangilio",
  th: "คำสลับกันอยู่ ช่วยเรียงประโยคให้ถูก",
  tn: "Mafoko a tlhakanetse, a busetse mo tatelanong",
  tr: "Kelimeler karıştı, cümleyi doğru sıraya koy",
  ts: "Marito ma hlanganile, tlherisela xivulwa hi ndlela leyinene",
  uk: "Слова переплуталися, складіть речення в правильному порядку",
  ve: "Maipfi o ṱanganelana, vhuyedzedzani fhungo nga nḓila yone",
  vi: "Các từ bị xáo trộn, hãy xếp lại thành câu đúng",
  xh: "Amagama axubekile, buyisela isivakalisi ngokolandelelwano",
  "zh-CN": "单词顺序打乱了，把句子排好",
  "zh-TW": "單字被打亂了，把句子排回正確順序",
  zu: "Amagama adidekile, buyisela umusho ngendlela efanele",
};

/** Games with words of their own, which a picked topic cannot change: they wait until the player is back on "my words". */
/** The games of the "letters" topic that are offered beyond Hebrew (sounds 2026-12-24; alphabet order, syllables and the sequence 2026-12-25). */
const LETTER_GAMES_EVERYWHERE = new Set(["sounds", "abc", "syllables", "echo"]);
const OFF_TOPIC = new Set(["scramble", "connect", "opposites", "antonyms", "synonyms", "forms", "riddles", "sounds", "oddone", "ladder", "mysentence", "abc", "guide", "dagesh", "echo", "numspan", "nonsense", "snatch", "hearbuild", "fullspell", "storyorder", "groups", "chain", "transsearch", "twin", "time", "passport", "friends", "root", "shade", "build", "idiom", "lens", "artist", "syllables", "wheel", "vowels", "letters", "letterpairs", "fillblank", "world", "catch", "catch-fair"]);

/** The everyday English topics among the subjects (Hebrew interface): the group's name and the one entry in it. */
const TOPIC_GENERAL: [string, string] = ["כללי", "אנגלית: נושאים כלליים"];

/** The "words in" chips above the notebook games. */
const WORDS_IN: Record<string, [string, string]> = {
  he: ["המילים ב:", "כל השפות"], en: ["Words in:", "All languages"], ar: ["الكلمات بـ:", "كل اللغات"],
  ru: ["Слова на:", "Все языки"], es: ["Palabras en:", "Todos los idiomas"], pt: ["Palavras em:", "Todos os idiomas"],
  fr: ["Mots en :", "Toutes les langues"], de: ["Wörter auf:", "Alle Sprachen"],
  cs: ["Jazyk slov:", "Všechny jazyky"], sk: ["Jazyk slov:", "Všetky jazyky"], it: ["Parole in:", "Tutte le lingue"],
  ja: ["単語の言語：", "すべての言語"], hi: ["शब्दों की भाषा:", "सभी भाषाएँ"], am: ["የቃላት ቋንቋ:", "ሁሉም ቋንቋዎች"],
  uk: ["Мова слів:", "Усі мови"], tr: ["Kelimelerin dili:", "Tüm diller"], pl: ["Język słów:", "Wszystkie języki"],
  fa: ["زبان واژه‌ها:", "همه‌ی زبان‌ها"], id: ["Bahasa kata:", "Semua bahasa"], nl: ["Woorden in:", "Alle talen"],
  el: ["Γλώσσα λέξεων:", "Όλες οι γλώσσες"], zu: ["Ulimi lwamagama:", "Zonke izilimi"], xh: ["Amagama nge:", "Zonke iilwimi"], nso: ["Mantšu ka:", "Dipolelo ka moka"], tn: ["Mafoko ka:", "Dipuo tsotlhe"], st: ["Mantswe ka:", "Dipuo tsohle"], ts: ["Marito hi:", "Tindzimi hinkwato"], ss: ["Emagama nga:", "Tonkhe tilwimi"], ve: ["Maipfi nga:", "Nyambo dzoṱhe"], nr: ["Amezwi nge:", "Woke amalimi"], vi: ["Ngôn ngữ của từ:", "Tất cả ngôn ngữ"],
  fil: ["Wika ng mga salita:", "Lahat ng wika"], af: ["Woorde in:", "Alle tale"], sw: ["Lugha ya maneno:", "Lugha zote"],
  "zh-CN": ["词语语言：", "所有语言"], "zh-TW": ["詞語語言：", "所有語言"], ko: ["단어 언어:", "모든 언어"],
  th: ["ภาษาของคำ:", "ทุกภาษา"], bn: ["শব্দের ভাষা:", "সব ভাষা"], da: ["Ord på:", "Alle sprog"],
  hu: ["Szavak nyelve:", "Minden nyelv"],
};
const wordsInLabel = (ui: string) => (WORDS_IN[ui] ?? WORDS_IN.en)[0];
// The shared names (lib/i18n): a browser with no data for the interface
// language (Zulu, Swati...) answered in its own language, so a Zulu screen
// on a Hebrew computer listed "זולו" (QA 2026-12-24).
const langNameIn = (code: string, ui: string): string => uiLangName(code, ui);

/** Games that can open on one notebook word (/play?game=<id>&word=<w>). */
const FOCUS_GAMES: GameId[] = ["flashcards", "flashdefs", "quiz", "memory", "anagram"];
/** Games still waiting for approval that open by link for testers only (Gadi 2026-12-27:
 *  a link to Letter Jump; 2026-12-29: a tester's link to the snatch game opened the games
 *  page). Anyone else lands on the games page. */
const WAVE7_GAMES = ["numspan", "nonsense", "snatch", "hearbuild"];
const TESTER_LINK_GAMES: string[] = [...(JUMP_LETTERS_OPEN ? [] : ["jumpletters"]), ...(PUZZLE_OPEN ? [] : ["puzzle"]), ...(WAVE7_OPEN ? [] : WAVE7_GAMES)];
/** Every game has its own link, /play?game=<id> (Gadi 2026-11-02: to send one game to a parent). */
const LINK_GAMES: string[] = ["quiz", "flashcards", "flashdefs", "truefalse", "fillblank", "context", "memory", "anagram", "speed", "twin", "time", "passport", "friends", "root", "shade", "build", "idiom", "lens", "artist", "letterpairs", "letters", "vowels", "syllables", "wheel", "wordsearch", "crossword", "arrowword", "duel", ...(WAVE1_OPEN ? ["scramble", "connect"] : []), ...(WAVE2_OPEN ? ["opposites", "forms", "riddles"] : []), ...(WAVE3_OPEN ? ["sounds", "oddone", "ladder", "mysentence"] : []), ...(WAVE4_OPEN ? ["abc", "guide", "dagesh"] : []), ...(WAVE5_OPEN ? ["echo"] : []), ...(WAVE6_OPEN ? ["fullspell", "storyorder", "groups", "chain", "transsearch"] : []), ...(RELATIONS_SPLIT_OPEN ? ["antonyms", "synonyms"] : []), ...(JUMP_OPEN ? ["jump"] : []), "jumpletters", "puzzle", ...WAVE7_GAMES];

/** The first-reader games, shown together as "Letters and vowel signs". */

/** Games with a cover picture in public/play/<id>.webp (Gadi 2026-10-09).
 *  Add an id here once its picture is in place; others keep their icon. */
/** Bump when covers are redrawn under the same file names (the service worker
 *  serves images cache-first, so a new name is the only sure way through). */
const COVER_V = 3;
const GAME_COVERS = new Set<GameId>([
  "flashcards", "flashdefs", "quiz", "fillblank", "memory", "anagram", "speed",
  "twin", "time", "passport", "friends", "root", "shade", "build", "idiom", "lens", "artist", "truefalse", "context",
  "syllables", "wheel", "wordsearch", "crossword", "arrowword", "letterpairs", "vowels", "letters",
  "scramble", "connect", "opposites", "antonyms", "synonyms", "jump", "jumpletters", "forms", "riddles", "sounds", "oddone", "ladder", "mysentence",
  "abc", "guide", "dagesh", "echo",
  "numspan", "nonsense", "snatch", "hearbuild",
  "fullspell", "storyorder", "groups", "chain", "transsearch",
]);

/** Games whose cover has a second drawing for children (Gadi 2026-11-12: the
 *  library-style covers stay for adults; a child sees a bright one). */
const KIDS_COVERS = new Set<GameId>(["twin", "time", "passport", "friends", "root", "shade", "build", "idiom", "lens", "artist"]);
const coverSrc = (id: GameId, kid: boolean) => `/play/${kid && KIDS_COVERS.has(id) ? "kids/" : ""}${id}.webp?v=${COVER_V}`;

/** A pool that is sure to include the focus word: the word first, then
 *  random others, sized to one session so the game's builder uses them all. */
const FOCUS_POOLS = new WeakMap<PlayWord[], Map<string, PlayWord[]>>();
function focusPool(pool: PlayWord[], word: string, game: GameId): PlayWord[] {
  const key = word.trim().toLowerCase();
  const hit = pool.find((p) => p.word.trim().toLowerCase() === key);
  if (!hit || game === "flashcards" || game === "flashdefs") return pool;
  // Called during render: the same pool, word and game must give the SAME array,
  // or the game rebuilds its questions on every re-render of the page.
  const made = FOCUS_POOLS.get(pool) ?? new Map<string, PlayWord[]>();
  FOCUS_POOLS.set(pool, made);
  const id = `${game}|${key}`;
  const kept = made.get(id);
  if (kept) return kept;
  const others = pool.filter((p) => p !== hit).sort(() => Math.random() - 0.5);
  const size = Math.max(SESSION_SIZE[game], MIN_WORDS_FOR_GAME[game]);
  const out = [hit, ...others.slice(0, Math.max(0, size - 1))];
  made.set(id, out);
  return out;
}

/** openingLesson: the page was opened to play a lesson (?lesson=), so it shows
 *  a loading screen, not the games menu, until the lesson arrives (Gadi
 *  2026-10-17: "Continue" flashed the games and then jumped). */
// The band a grown-up chose to browse the games by ("all" when none), kept on
// this device. A child's band comes from their profile, never from here.
const BAND_KEY = "gadit-play-band";
const bandListeners = new Set<() => void>();
function usePickedBand(): [Band | null, (b: Band | null) => void] {
  const v = useSyncExternalStore(
    (cb) => { bandListeners.add(cb); return () => { bandListeners.delete(cb); }; },
    () => { try { return localStorage.getItem(BAND_KEY); } catch { return null; } },
    () => null,
  );
  const set = (b: Band | null) => {
    try { if (b) localStorage.setItem(BAND_KEY, b); else localStorage.removeItem(BAND_KEY); } catch { /* this visit */ }
    bandListeners.forEach((f) => f());
  };
  return [isBand(v) ? v : null, set];
}

export function PlayPage({ openingLesson = false, openingGame = false }: { openingLesson?: boolean; openingGame?: boolean } = {}) {
  const { user, plan, planReady, loading, promptLogin, familyRole, kidsAccess, tester, memberBand, classroom } = useAuth();
  const isKidPlayer = familyRole === "kid";
  // Projector mode (2026-12-13): /play?present=1, kept for this visit, and
  // always on the school's classroom account. Larger type and tap targets
  // for the class screen, nothing personal (globals.css, data-play-present).
  // The games themselves are unchanged.
  const [present, setPresent] = useState(false);
  useEffect(() => {
    let on = classroom;
    try {
      const q = new URLSearchParams(window.location.search).get("present");
      if (q === "1") sessionStorage.setItem("gadit.play.present", "1");
      else if (q === "0") sessionStorage.removeItem("gadit.play.present");
      on = on || sessionStorage.getItem("gadit.play.present") === "1";
    } catch { /* private mode */ }
    setPresent(on);
    const el = document.documentElement;
    if (on) el.setAttribute("data-play-present", "1");
    return () => el.removeAttribute("data-play-present");
  }, [classroom]);
  const [pickedBand, setPickedBand] = usePickedBand();
  // The topic tab that is open; kept for this visit so coming back from a game lands on it.
  const [topic, setTopic] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the device
    try { const v = sessionStorage.getItem("gadit.play.topic"); if (v) setTopic(v); } catch { /* private mode */ }
  }, []);
  const { lang, dir } = useLang();
  const router = useRouter();
  const href = useHref();
  const t = COPY[lang] ?? COPY.en;

  type Stage = { kind: "menu" } | { kind: "lesson"; lesson: Lesson; learnLang: string; preReader?: boolean } | { kind: "playing"; game: GameId } | { kind: "duel"; code?: string; preset?: { title: string; questions: DuelQuestion[] } };
  const [stage, setStage] = useState<Stage>({ kind: "menu" });
  const [lessonPending, setLessonPending] = useState(openingLesson);
  // A game's own link (/play?game=...): the same quiet loading screen until the
  // game opens, instead of the games menu flashing by for a few seconds on every
  // refresh (Gadi 2026-11-12).
  const [gamePending, setGamePending] = useState(openingGame);
  // The tester's 🧪 note names the game on screen (Gadi 2026-11-02).
  useEffect(() => { setTesterGame(stage.kind === "playing" ? stage.game : stage.kind === "menu" ? "play-menu" : stage.kind); }, [stage]);
  // leaving /play: the next page names its own game (notes from /catch said "play-menu")
  useEffect(() => () => setTesterGame(""), []);
  // "Practice this word" from the notebook (Gadi 2026-10-09):
  // /play?game=<id>&word=<word> opens that game with the word in it.
  const [focus, setFocus] = useState<{ game: GameId; word: string } | null>(null);
  const [linkGame, setLinkGame] = useState<string | null>(null);
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      const g = q.get("game") as GameId | null;
      const w = (q.get("word") ?? "").trim();
      if (g && w && FOCUS_GAMES.includes(g)) setFocus({ game: g, word: w });
      else if (g && LINK_GAMES.includes(g)) setLinkGame(g);
      // not a game we open by link (or a word link, which opens on its own): show the page
      if (!(g && !w && LINK_GAMES.includes(g))) setGamePending(false);
    } catch { setGamePending(false); }
  }, []);
  const [pool, setPool] = useState<PlayWord[] | null>(null);
  const [fetchError, setFetchError] = useState<string>("");
  const [streak, setStreak] = useState(() => getStreak());
  // Kids Mode filters the games menu to only the 9 games we've curated
  // for younger players: the 5 notebook games (auto-adapt from the
  // child's own vocabulary) + Etymology Artist, Idiom Decoder, Meaning
  // Lens, and Twin Trap (which each ship a kid-friendly content pool).
  // The 6 remaining curated games — Time Traveler, Word Passport,
  // False Friends, Root Rush, Shade Slider, Build A Word — are hidden
  // because their content is genuinely too advanced (etymology roots,
  // cross-language cognates, historical meaning shifts). Gadi 2026-06-29.
  const [kidsMode, setKidsMode] = useKidsMode();
  const isPaid = plan === "clear" || plan === "deep";

  // Auth + tier gate — Deep only.
  //
  // The redirect uses explicit "basic" / "clear" checks (not `plan !== "deep"`)
  // because plan can be undefined for a tick after route navigation while
  // the auth context is rehydrating — `!== "deep"` would bounce a Deep
  // user straight to /pricing in that window. Match Notebook's pattern.
  useEffect(() => {
    if (loading) return;
    if (!user) {
      promptLogin(t.menuTitle);
      return;
    }
    // `loading` only covers Firebase auth; wait for the plan snapshot too, or a
    // Deep subscriber gets bounced to /pricing while `plan` is still "basic".
    if (!planReady) return;
    if (plan === "basic" || plan === "clear") {
      router.replace(href("/pricing"));
    }
  }, [loading, planReady, user, plan, t.menuTitle, promptLogin, router, href]);

  // Load notebook + hydrate from IDB.
  //
  // Two-stage hydration: (1) sync from IDB so the menu can paint with
  // whatever the user has cached locally; (2) async top-up from the
  // Firestore popular-words cache via /api/quick-define so the Fill-blank
  // game eventually unlocks for users whose notebook came from the
  // popular pack. Stage 2 mutates pool when it returns — fill-blank
  // disabled state in the menu flips to enabled with no user action.
  useEffect(() => {
    if (loading || !user) return;
    if (plan === "basic" || plan === "clear") return;
    let cancelled = false;
    (async () => {
      try {
        const idToken = await user.getIdToken();
        const words = await loadPlayWords(idToken, lang);
        if (cancelled) return;
        setPool(words);
        // Stage 2: fill in missing examples from Firestore cache.
        // Read-only, no OpenAI calls. Runs after first paint.
        const hydrated = await hydrateExamples(words);
        if (!cancelled) setPool(hydrated);
      } catch (e) {
        if (!cancelled) setFetchError(String(e));
      }
    })();
    return () => { cancelled = true; };
  }, [loading, user, plan, lang]);

  // Refresh streak when returning to menu (after a game finishes).
  // Local read is synchronous + instant; the Firestore sync runs in
  // the background and updates state again if the cross-device value
  // is higher than what this device has.
  useEffect(() => {
    if (stage.kind !== "menu") return;
    setStreak(getStreak());
    if (user) {
      syncFromServer(user).then(setStreak).catch(() => undefined);
    }
  }, [stage.kind, user]);

  // Effective pool for the 5 notebook-driven games: the user's notebook
  // MERGED with the curated pool that ships with the app (deduped by
  // word). Merging, not either/or, for two reasons found in the
  // 2026-07-03 QA:
  //  1. A first-time user (or a kid) can play every game with zero
  //     notebook words — Gadi: "the games should offer games regardless
  //     of the words the student chose".
  //  2. A small or mixed-script notebook (3 Hebrew + 2 English words)
  //     can't fill 4 same-script options on its own. The curated words
  //     backfill the distractor pool so the user's own words still
  //     appear in rounds instead of being dropped as degenerate.
  // Which words the notebook games use (Gat's question, Gadi 2026-10-15:
  // "when Ziv has 300 words, which ones does a game use?").
  //   smart (default): the newest words plus a fresh random handful of the
  //                    older ones, so a big notebook keeps today's words in play;
  //   all:             the whole notebook, as before;
  //   list:<id>:       one of the child's saved lists from Homework.
  // Remembered on this device.
  //   level:           words of the child's school grade, with or without a
  //                    notebook (Gadi 2026-11-15: "the games open for everyone").
  // Remembered on this device. With nothing remembered, a notebook that can
  // fill a game plays first; an empty one starts on the words of the grade.
  const [source, setSource] = useState("smart");
  const [sourceChosen, setSourceChosen] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the device
    try { const v = localStorage.getItem("gadit.play.source"); if (v) { setSource(v); setSourceChosen(true); } } catch { /* private mode */ }
  }, []);
  // A link straight to one topic's words (2026-12-13, the words for the Tnufa test:
  // /play?topic=<id>). For this visit only: the device keeps its own choice.
  useEffect(() => {
    try {
      const tp = new URLSearchParams(window.location.search).get("topic") ?? "";
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the link
      if (/^cur-[0-9a-z-]{4,40}$/.test(tp)) { setSource(`topic:${tp}`); setSourceChosen(true); }
    } catch { /* no link */ }
  }, []);
  // What was played today, on this device: a tick on the card and on the step of a path
  // (the council, 2026-11-29: the menu showed no sign of progress).
  const [playedToday, setPlayedToday] = useState<string[]>([]);
  useEffect(() => {
    const id = window.setTimeout(() => {
      try { const v = JSON.parse(localStorage.getItem("gadit.play.played") || "{}") as { day?: string; ids?: string[] }; if (v.day === new Date().toISOString().slice(0, 10) && Array.isArray(v.ids)) setPlayedToday(v.ids); } catch { /* private mode */ }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  const markPlayed = (id: string) => {
    setPlayedToday((cur) => {
      if (cur.includes(id)) return cur;
      const ids = [...cur, id];
      try { localStorage.setItem("gadit.play.played", JSON.stringify({ day: new Date().toISOString().slice(0, 10), ids })); } catch { /* private mode */ }
      return ids;
    });
  };
  const chooseSource = (v: string) => {
    setSource(v);
    setSourceChosen(true);
    try { localStorage.setItem("gadit.play.source", v); } catch { /* private mode */ }
  };
  // Words of the grade (/api/play/level-words): every interface language. Hebrew and English
  // from the curriculum units; the others from public/play-content/<lang>/level-words.json, with examples.
  const [levelWords, setLevelWords] = useState<PlayWord[]>([]);
  useEffect(() => {
    if (loading || !user) return;
    let alive = true;
    void (async () => {
      try {
        const r = await fetch(`/api/play/level-words?ui=${lang}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        const d = (await r.json()) as { words?: Array<{ word?: string; meaning?: string; examples?: unknown }> };
        if (!alive || !Array.isArray(d.words)) return;
        const all = d.words.filter((w) => w.word && w.meaning).map((w) => ({
          word: w.word as string, language: lang, meaning: w.meaning as string,
          examples: Array.isArray(w.examples) ? w.examples.filter((x): x is string => typeof x === "string") : [],
          uiLang: lang,
        }) as PlayWord);
        // The same forty all day, another forty tomorrow.
        const day = new Date().toISOString().slice(0, 10);
        const rank = (w: string) => { let h = 0; const k = day + "|" + w; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return h; };
        setLevelWords([...all].sort((a, b) => rank(a.word) - rank(b.word)).slice(0, 40));
      } catch { /* the notebook and the starter words still play */ }
    })();
    return () => { alive = false; };
  }, [loading, user, lang]);
  const levelOk = levelWords.length >= MIN_WORDS_FOR_GAME.quiz;
  const notebookOk = (pool?.length ?? 0) >= MIN_WORDS_FOR_GAME.quiz;
  // No "words of the grade" choice on the screen (Gadi 2026-11-26: "just the words
  // of the notebook"): they only fill in quietly while the notebook is too small to play.
  const src = !sourceChosen || source === "level" ? (notebookOk || !levelOk ? "smart" : "level") : source;
  // English for a Hebrew-speaking child (Gadi 2026-11-15): the Ministry of
  // Education Band I words, in topic sets, each with one checked Hebrew
  // translation (scripts/play-en-he-build.cjs). Four sets a day, in order.
  // Every other interface language but English (2026-12-25): the English bank's first words in
  // topic sets, each with its translation in the screen language (english-bank-remote.ts), loaded
  // for that language only. The same state also opens the translation word search.
  const [enSets, setEnSets] = useState<Array<{ topic: string; words: string[][] }>>([]);
  const [enTReady, setEnTReady] = useState<boolean | null>(lang === "he" ? true : null);
  useEffect(() => {
    if (lang !== "he") return;
    let alive = true;
    void import("@/lib/play-content/en-he-band1.json").then((m) => { if (alive) setEnSets((m.default ?? m) as Array<{ topic: string; words: string[][] }>); }).catch(() => undefined);
    return () => { alive = false; };
  }, [lang]);
  useEffect(() => {
    // Hebrew has its translations built in (a switch back to Hebrew never waits on another language's file).
    if (lang === "he") { setEnTReady(true); return; }
    let alive = true;
    setEnTReady(englishTLang(lang) ? null : false);
    setEnSets([]);
    void ensureEnglishT(lang).then((ok) => { if (!alive) return; setEnTReady(ok); setEnSets(ok ? englishTopicSets(lang) : []); });
    return () => { alive = false; };
  }, [lang]);
  const [dayIndex] = useState(() => Math.floor(Date.now() / 86400000));
  const builtinEn = useMemo((): PlayWord[] => {
    if (enSets.length === 0) return [];
    const start = (dayIndex * 4) % enSets.length;
    const out: PlayWord[] = [];
    // Two words with one translation (home, house) never share a day: a
    // question must have a single right answer.
    const used = new Set<string>();
    for (let i = 0; i < 4; i++) for (const [en, he] of enSets[(start + i) % enSets.length].words) {
      if (used.has(he)) continue;
      used.add(he);
      out.push({ word: en, language: "en", meaning: he, examples: [], uiLang: lang });
    }
    return out;
  }, [enSets, dayIndex, lang]);
  const [lists, setLists] = useState<Array<{ setId: string; title: string; words: Array<{ en: string; he: string }> }>>([]);
  useEffect(() => {
    if (loading || !user || !isPaid) return;
    let alive = true;
    void (async () => {
      try {
        const r = await fetch("/api/dictation-sets", { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        const d = (await r.json()) as { sets?: Array<{ setId?: string; title?: string; words?: Array<{ en: string; he: string }> }> };
        if (!alive || !Array.isArray(d.sets)) return;
        setLists(d.sets
          .filter((x) => x.setId && Array.isArray(x.words) && x.words.length >= MIN_WORDS_FOR_GAME.quiz)
          .map((x) => ({ setId: x.setId as string, title: x.title || "", words: x.words as Array<{ en: string; he: string }> })));
      } catch { /* the notebook still plays */ }
    })();
    return () => { alive = false; };
  }, [loading, user, isPaid]);
  // Words by topic (Gadi 2026-11-29): words that are not the player's own,
  // from the key words of the school subjects (/subjects). A topic plays
  // like a saved list: its words only, each with its subject definition.
  const subjLang = isPaid ? subjectsLangFor(lang) : null;
  const [subjCat, setSubjCat] = useState<Array<{ key: string; age: string; name: string; topics: Array<{ id: string; title: string }> }>>([]);
  const [subjPick, setSubjPick] = useState("");
  const [topicList, setTopicList] = useState<{ setId: string; title: string; words: Array<{ en: string; he: string }> } | null>(null);
  const topicMode = src === "topic" || src.startsWith("topic:");
  useEffect(() => {
    if (loading || !user || !subjLang || !topicMode || subjCat.length) return;
    let alive = true;
    void (async () => {
      try {
        const r = await fetch(`/api/subjects?lang=${subjLang}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        const d = (await r.json()) as { subjects?: Array<{ key: string; age: string; name: string; topics: Array<{ id: string; title: string }> }> };
        if (alive && Array.isArray(d.subjects)) setSubjCat(d.subjects.filter((x) => x.topics?.length));
      } catch { /* the notebook still plays */ }
    })();
    return () => { alive = false; };
  }, [loading, user, subjLang, topicMode, subjCat.length]);
  const topicId = src.startsWith("topic:") ? src.slice(6) : "";
  // The everyday English topics of the dictations (colours, animals, food...):
  // English words with their Hebrew translation, so on the Hebrew interface only.
  const generalCat = useMemo(() => (subjLang === "he"
    ? [{ key: "general", age: "general", name: TOPIC_GENERAL[1], topics: DICTATION_SETS.map((d) => ({ id: `set-${d.id}`, title: getCatTitle(d.id, "he") })) }]
    : []), [subjLang]);
  const generalList = useMemo(() => {
    const d = subjLang === "he" && topicId.startsWith("set-") ? getSet(topicId.slice(4)) : null;
    return d ? { setId: `topic:${topicId}`, title: getCatTitle(d.id, "he"), words: d.words } : null;
  }, [subjLang, topicId]);
  useEffect(() => {
    if (loading || !user || !subjLang || !topicId || topicId.startsWith("set-")) return;
    let alive = true;
    void (async () => {
      try {
        const r = await fetch(`/api/subjects?lang=${subjLang}&topic=${encodeURIComponent(topicId)}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        const d = (await r.json()) as { title?: string; words?: Array<{ w: string; d: string }> };
        if (alive && Array.isArray(d.words)) setTopicList({ setId: `topic:${topicId}`, title: d.title || "", words: d.words.map((x) => ({ en: x.w, he: x.d })) });
      } catch { /* the notebook still plays */ }
    })();
    return () => { alive = false; };
  }, [loading, user, subjLang, topicId]);
  const subjAll = useMemo(() => [...generalCat, ...subjCat], [generalCat, subjCat]);
  const subjOfTopic = topicId ? subjAll.find((x) => x.topics.some((t) => t.id === topicId)) : undefined;
  const subjValue = subjOfTopic ? `${subjOfTopic.key}|${subjOfTopic.age}` : subjPick;
  const activeList = src.startsWith("list:") ? lists.find((l) => l.setId === src.slice(5)) : topicId && subjLang ? (generalList ?? (topicList?.setId === src ? topicList : undefined)) : undefined;
  const sourceNotebook = useMemo((): PlayWord[] => {
    const nb = pool ?? [];
    if (activeList) {
      // The list's words, each with its notebook entry when the child saved it.
      const byWord = new Map(nb.map((p) => [p.word.trim().toLowerCase(), p]));
      const out: PlayWord[] = [];
      const seen = new Set<string>();
      for (const w of activeList.words) {
        const hit = byWord.get(w.en.trim().toLowerCase()) ?? byWord.get(w.he.trim().toLowerCase());
        const pw: PlayWord | null = hit ?? (w.en.trim() && w.he.trim() && w.en.trim() !== w.he.trim()
          ? { word: w.en.trim(), language: "", meaning: w.he.trim(), examples: [], uiLang: lang }
          : null);
        if (pw && !seen.has(pw.word.toLowerCase())) { seen.add(pw.word.toLowerCase()); out.push(pw); }
      }
      return out;
    }
    if (src === "level") return levelWords;
    // One choice, the whole notebook (Gadi 2026-11-29: "words to review" and
    // "all the words" were two names for one thing).
    return nb;
  }, [pool, src, activeList, lang, levelWords]);
  const listMode = !!activeList && sourceNotebook.length >= MIN_WORDS_FOR_GAME.quiz;

  // The starter words of the 39 languages beyond he/en load as a file; the
  // pool waits for it, so a Russian child never sees the English words first
  // (Gadi 2026-12-24).
  const [wordsReady, setWordsReady] = useState(lang === "he" || lang === "en");
  useEffect(() => {
    let alive = true;
    void ensurePlayWords(lang).then(() => { if (alive) setWordsReady(true); });
    // The opposites, connecting-words and word-forms banks load ahead, so the first round opens at once.
    if (lang !== "he") { void ensureRelations(lang); void ensureConnectives(lang); void ensureForms(lang); }
    return () => { alive = false; };
  }, [lang]);
  // The bank of the sound games, "Odd one out" and "Guide words" in every
  // language beyond Hebrew loads as a file too (2026-12-24). null while it loads,
  // so a direct link waits instead of bouncing to the menu.
  const [soundsReady, setSoundsReady] = useState<boolean | null>(lang === "he" ? true : null);
  useEffect(() => {
    let alive = true;
    setSoundsReady(lang === "he" ? true : null);
    void ensureSounds(lang).then((ok) => { if (alive) setSoundsReady(ok); });
    return () => { alive = false; };
  }, [lang]);
  // "Sort into groups" and "Story order" load their bank the same way.
  const [sortStoryReady, setSortStoryReady] = useState(lang === "he");
  useEffect(() => {
    let alive = true;
    setSortStoryReady(lang === "he");
    void Promise.all([ensureGroups(lang), ensureStoryOrder(lang)]).then(() => { if (alive) setSortStoryReady(true); });
    return () => { alive = false; };
  }, [lang]);
  const effectivePool = useMemo(() => {
    void wordsReady;
    const curated = getCuratedPlayPool(lang, kidsMode);
    const notebook = sourceNotebook;
    // A saved list plays on its own words only.
    if (listMode) return notebook;
    const seen = new Set(notebook.map((p) => p.word.trim().toLowerCase()));
    const merged = [...notebook];
    for (const c of curated) {
      if (!seen.has(c.word.trim().toLowerCase())) merged.push(c);
    }
    return merged;
  }, [sourceNotebook, listMode, lang, kidsMode, wordsReady]);

  // "Words in": which language the notebook games use (Gadi 2026-10-09: a
  // Hebrew UI showed English rounds). The languages present in the pool
  // become chips; the default is the UI language when it has enough words.
  // The choice is remembered on this device.
  const langCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of effectivePool) { const c = wordLangOf(p); m.set(c, (m.get(c) ?? 0) + 1); }
    // Only languages with enough words for a game get a chip; the rest
    // stay under "all languages".
    const out = [...m.entries()].filter(([, n]) => n >= MIN_WORDS_FOR_GAME.quiz).sort((a, b) => b[1] - a[1]);
    if (lang !== "en" && builtinEn.length >= MIN_WORDS_FOR_GAME.quiz && !out.some(([c]) => c === "en")) out.push(["en", builtinEn.length]);
    return out;
  }, [effectivePool, lang, builtinEn]);
  const [wordLang, setWordLang] = useState<string | null>(null);
  useEffect(() => {
    try { const v = localStorage.getItem("gadit.play.wordLang"); if (v) setWordLang(v); } catch { /* private mode */ }
  }, []);
  const activeWordLang = useMemo(() => {
    // No "all languages" choice (Gadi 2026-11-29: it read as "every language
    // Gadit has"): only the languages this player has words in. The interface
    // language first; without enough words in it, the language with the most.
    if (wordLang && langCounts.some(([c]) => c === wordLang)) return wordLang;
    if (langCounts.some(([c]) => c === lang)) return lang;
    return langCounts[0]?.[0] ?? "all";
  }, [wordLang, langCounts, lang]);
  const chooseWordLang = (v: string) => {
    setWordLang(v);
    try { localStorage.setItem("gadit.play.wordLang", v); } catch { /* private mode */ }
  };
  // Learning mode lives in Homework since 2026-10-11 (the nav council): the
  // games always play on the child's own words; a lesson opens here from
  // Homework (?lesson=<id> or ?lesson=photo) and reports its answers.
  // The curated games' own-language rounds for the 29 languages beyond
  // he/en/ar/ru load as files; their cards wait for them (Gadi 2026-10-11).
  const [curatedReady, setCuratedReady] = useState(["en", "he", "ar", "ru"].includes(lang));
  useEffect(() => {
    let alive = true;
    void ensurePlayContent(lang).then(() => { if (alive) setCuratedReady(true); });
    return () => { alive = false; };
  }, [lang]);
  // English with no English words of the child's own (or on the words of the
  // grade): the built-in topic sets, each word with its Hebrew translation.
  const ownEnglish = useMemo(() => effectivePool.filter((p) => wordLangOf(p) === "en").length, [effectivePool]);
  const useBuiltinEn = lang !== "en" && !listMode && activeWordLang === "en" && builtinEn.length >= MIN_WORDS_FOR_GAME.quiz && (src === "level" || ownEnglish < MIN_WORDS_FOR_GAME.quiz);
  const gamePool = useMemo(
    () => (useBuiltinEn ? builtinEn : listMode || activeWordLang === "all" ? effectivePool : effectivePool.filter((p) => wordLangOf(p) === activeWordLang)),
    [effectivePool, activeWordLang, listMode, useBuiltinEn, builtinEn],
  );
  const lessonLang = stage.kind === "lesson" ? stage.learnLang : null;
  // Every answer in learning mode goes to /api/learn, a few at a time.
  const learnBuf = useRef<Array<{ w: string; ok: boolean }>>([]);
  const flushLearn = useCallback(async () => {
    const lang = lessonLang;
    const batch = learnBuf.current.splice(0);
    if (!lang || !batch.length || !user) return;
    try {
      await fetch("/api/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ action: "results", lang, results: batch }),
      });
    } catch { /* the next batch carries on */ }
  }, [lessonLang, user]);
  useEffect(() => {
    if (!lessonLang) { setAnswerListener(null); return; }
    setAnswerListener((w, ok) => {
      learnBuf.current.push({ w, ok });
      if (learnBuf.current.length >= 6) void flushLearn();
    });
    return () => setAnswerListener(null);
  }, [lessonLang, flushLearn]);
  // Open the lesson Homework sent us to.
  const lessonOpenedRef = useRef(false);
  useEffect(() => {
    const lessonParam = new URLSearchParams(window.location.search).get("lesson");
    if (!lessonParam || !user || lessonOpenedRef.current) return;
    lessonOpenedRef.current = true;
    void (async () => {
      try {
        const q = lessonParam === "photo" ? `/api/learn?ui=${encodeURIComponent(lang)}` : `/api/learn?ui=${encodeURIComponent(lang)}&lesson=${encodeURIComponent(lessonParam)}`;
        const r = await fetch(q, { headers: { Authorization: `Bearer ${await user.getIdToken()}` }, cache: "no-store" });
        const j = await r.json();
        const l = j.lesson as Lesson | undefined;
        const ll = (j.lang ?? j.profile?.lang) as string | undefined;
        // "Not yet" to "do they already read it?": pictures and sound (2026-10-22).
        const preReader = (j.reads ?? j.profile?.reads) === "no";
        if (l && ll) setStage({ kind: "lesson", lesson: l, learnLang: ll, preReader });
      } catch { /* stays on the menu */ }
      setLessonPending(false);
    })();
  }, [user, lang]);
  // Signed out: there is no lesson to open, show the page.
  useEffect(() => { if (!loading && !user) { setLessonPending(false); setGamePending(false); } }, [loading, user]);
  // Never hold the page for long: if the words did not come, the menu shows.
  useEffect(() => { if (!gamePending) return; const tm = setTimeout(() => setGamePending(false), 12000); return () => clearTimeout(tm); }, [gamePending]);
  // A game's own link: open it once the words have loaded (the notebook and,
  // beyond Hebrew and English, the starter words of the language: a game that
  // picks its rounds once found none and went back to the menu, QA 2026-12-24).
  const linkStartedRef = useRef(false);
  useEffect(() => {
    if (!linkGame || linkStartedRef.current || pool === null || !wordsReady) return;
    // A game for testers waits until we know who this is (users/{uid}.tester).
    if (TESTER_LINK_GAMES.includes(linkGame) && !PREVIEW_LOCAL && !planReady) return;
    linkStartedRef.current = true;
    setGamePending(false);
    if (TESTER_LINK_GAMES.includes(linkGame) && !(tester || PREVIEW_LOCAL)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (linkGame === "duel") setStage({ kind: "duel" });
    else setStage({ kind: "playing", game: linkGame as GameId });
  }, [linkGame, pool, wordsReady, planReady, tester]);
  // The address bar always shows the game on screen, so its link can be copied
  // and sent; back on the menu it is the plain games page again.
  useEffect(() => {
    try {
      const u = new URL(window.location.href);
      const g = stage.kind === "playing" ? stage.game : stage.kind === "duel" ? "duel" : null;
      if (g) { if (u.searchParams.get("game") === g) return; u.searchParams.set("game", g); u.searchParams.delete("word"); }
      else if (stage.kind === "menu" && u.searchParams.has("game")) { u.searchParams.delete("game"); u.searchParams.delete("word"); }
      else return;
      window.history.replaceState(window.history.state, "", u.pathname + u.search);
    } catch { /* fine */ }
  }, [stage]);
  // Open the focus game once the notebook has loaded (so the word is in it).
  const focusStartedRef = useRef(false);
  useEffect(() => {
    if (!focus || focusStartedRef.current || pool === null) return;
    focusStartedRef.current = true;
    setStage({ kind: "playing", game: focus.game });
  }, [focus, pool]);

  const poolWithExamples = useMemo(
    () => gamePool.filter((p) => usableFillBlankExamples(p).length > 0).length,
    [gamePool],
  );
  // My own sentence needs words with a definition, in one language.
  const mySentenceCount = useMemo(() => mySentenceWordCount(gamePool), [gamePool]);
  // Who am I? needs words with a definition, in one language.
  const riddleCount = useMemo(() => riddleWordCount(gamePool), [gamePool]);
  // Build a sentence plays one sentence per word, in one language.
  const scrambleCount = useMemo(() => scrambleSentences(gamePool).sentences.length, [gamePool]);
  const hearCount = useMemo(() => hearSentences(gamePool).sentences.length, [gamePool]);
  // Context Detective writes its stories in ONE language: the biggest
  // language group of the pool is what counts.
  const contextWords = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of gamePool) { const c = wordLangOf(p); m.set(c, (m.get(c) ?? 0) + 1); }
    return Math.max(0, ...m.values());
  }, [gamePool]);

  // Game catalogue — grouped on the menu by category. Order within
  // each category matters: notebook games go first (familiar), then
  // origin/history (the etymology hook), then precision (single-pick
  // multi-choice fast games), then structure (the build/lens/idiom
  // assembly-style games). Each game has a single `category` that
  // drives which section it renders under on the menu.
  type GameCategory = "notebook" | "origin" | "precision" | "structure";
  const games: Array<{
    id: GameId;
    title: string;
    desc: string;
    enabled: boolean;
    icon: React.ReactNode;
    accent: string;
    category: GameCategory;
    /** True if this game has a kid-appropriate content pool AND its
     *  mechanic is understandable to a 6-12 year old. When Kids Mode
     *  is on, the menu shows only these games. */
    kidsFriendly?: boolean;
    /** Waits for Gadi's approval of its wording: testers only until its wave's switch in lib/preview-games.ts is on. */
    preview?: boolean;
    /** Hebrew content and copy only (the Mehadedim-inspired games, 2026-12-12). */
    heOnly?: boolean;
  }> = [
    {
      // Letter memory (Gadi 2026-11-14, Shani Kosta's idea): print and script
      // letters, regular and final. Hebrew letters, so shown to the Hebrew UI.
      id: "letterpairs",
      title: letterPairsCopy(lang).title,
      desc: letterPairsCopy(lang).desc,
      enabled: lang === "he",
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="5" width="8" height="12" rx="2" />
          <rect x="13" y="7" width="8" height="12" rx="2" />
          <path d="M6 9h2M16 11h2" />
        </svg>
      ),
    },
    {
      // The letter and its sound (Gadi approved 2026-11-16): the first two
      // steps of first steps in reading, before the vowel signs. Hebrew
      // letters, so shown to the Hebrew UI.
      id: "letters",
      title: letterSoundsCopy(lang).title,
      desc: letterSoundsCopy(lang).desc,
      enabled: lang === "he",
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="11" height="14" rx="3" />
          <path d="M17 9a3 3 0 0 1 0 6" />
          <path d="M19.5 6.5a6.5 6.5 0 0 1 0 11" />
        </svg>
      ),
    },
    {
      // Sound games before reading (2026-12-13, the Mehadedim scan, wave 3):
      // pictures and voice only, for a child who cannot read yet.
      id: "sounds",
      title: soundsCopy(lang).title,
      desc: soundsCopy(lang).desc,
      enabled: true,
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE3_OPEN,
      heOnly: !(soundsReady && hasSounds(lang)),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 10v4h4l5 4V6L8 10H4z" />
          <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" />
        </svg>
      ),
    },
    {
      // The reading ladder (2026-12-13, the Mehadedim scan, wave 3): words,
      // sentences and a short story with only the vowels already learned.
      id: "ladder",
      title: ladderCopy(lang).title,
      desc: ladderCopy(lang).desc,
      enabled: ladderStages().length > 0,
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE3_OPEN,
      heOnly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 3v18M17 3v18M7 7h10M7 12h10M7 17h10" />
        </svg>
      ),
    },
    {
      // Odd one out (2026-12-13, wave 3): four pictures, then name the group.
      id: "oddone",
      title: oddOneCopy(lang).title,
      desc: oddOneCopy(lang).desc,
      enabled: true,
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE3_OPEN,
      heOnly: !(soundsReady && hasOddOne(lang)),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="7" cy="7" r="3" /><circle cx="17" cy="7" r="3" /><circle cx="7" cy="17" r="3" /><rect x="14" y="14" width="6" height="6" rx="1" />
        </svg>
      ),
    },
    {
      // Alphabet order (2026-12-13, wave 4, from the lesson on teaching language
      // skills): after, before and between, then letters put in order both ways.
      id: "abc",
      title: abcCopy(lang).title,
      desc: abcCopy(lang).desc,
      enabled: true,
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE4_OPEN,
      // Every language with an alphabet (2026-12-25); not Chinese.
      heOnly: !abcOpen(lang),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="5" width="7" height="7" rx="2" /><rect x="14" y="12" width="7" height="7" rx="2" /><path d="M10 9h3a2 2 0 0 1 2 2v1" />
        </svg>
      ),
    },
    {
      // A strong or a weak letter (2026-12-13, wave 4): בּ or ב, כּ or כ, פּ or פ, by ear.
      id: "dagesh",
      title: dageshCopy(lang).title,
      desc: dageshCopy(lang).desc,
      enabled: true,
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE4_OPEN,
      heOnly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 6h10a3 3 0 0 1 3 3v9" /><path d="M5 18h15" /><circle cx="11.5" cy="12" r="1.4" fill="currentColor" />
        </svg>
      ),
    },
    {
      // Remember the sequence (2026-12-13, wave 5, the lesson's duplication exercise):
      // a growing sequence of sounds, or of syllables said aloud, to repeat exactly.
      id: "echo",
      title: echoCopy(lang).title,
      desc: echoCopy(lang).desc,
      enabled: true,
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE5_OPEN,
      // Every language (2026-12-25): the sounds need no words, the syllables come from its sound bank.
      heOnly: !echoOpen(lang),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="8" height="8" rx="3" /><rect x="13" y="3" width="8" height="8" rx="3" /><rect x="3" y="13" width="8" height="8" rx="3" /><rect x="13" y="13" width="8" height="8" rx="3" fill="currentColor" />
        </svg>
      ),
    },
    {
      // Repeat the numbers (2026-12-16, wave 7, the course's duplication check and exercise 7):
      // three two-digit numbers heard once and typed back, in the course's four steps.
      id: "numspan",
      title: numSpanCopy(lang).title,
      desc: numSpanCopy(lang).desc,
      enabled: true,
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE7_OPEN,
      heOnly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 9a8 8 0 0 1 16 0" /><rect x="2.5" y="9" width="4" height="6" rx="1.5" /><rect x="17.5" y="9" width="4" height="6" rx="1.5" /><path d="M8 19h2M11 19h2M14 19h2" />
        </svg>
      ),
    },
    {
      // Made-up words (2026-12-16, wave 7, the course's exercise 6): hear words that mean nothing, say them, find them.
      id: "nonsense",
      title: nonsenseCopy(lang).title,
      desc: nonsenseCopy(lang).desc,
      enabled: true,
      accent: "violet",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE7_OPEN,
      heOnly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 12c2-4 4 4 6 0s4 4 6 0 2-2 4 0" /><circle cx="12" cy="12" r="10" />
        </svg>
      ),
    },
    {
      // The snatch game (2026-12-16, wave 7, the course's key-word game, on question words):
      // four cards, a line describes one, snatch it before Gadit does.
      id: "snatch",
      title: snatchCopy(lang).title,
      desc: snatchCopy(lang).desc,
      enabled: true,
      accent: "rose",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE7_OPEN,
      heOnly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="8" height="7" rx="1.5" /><rect x="13" y="4" width="8" height="7" rx="1.5" /><rect x="3" y="13" width="8" height="7" rx="1.5" /><path d="M14 18l3-4 4 2" />
        </svg>
      ),
    },
    {
      // Hear and build the sentence (2026-12-16, wave 7, the course's exercise 8): a notebook sentence heard once, then built.
      id: "hearbuild",
      title: HEARBUILD_TITLE[lang] ?? HEARBUILD_TITLE.en,
      desc: HEARBUILD_DESC[lang] ?? HEARBUILD_DESC.en,
      enabled: hearCount >= MIN_WORDS_FOR_GAME.hearbuild,
      accent: "indigo",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE7_OPEN,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9a6 6 0 0 1 12 0c0 3-3 4-3 7a2 2 0 0 1-4 0" /><rect x="3" y="18" width="5" height="3" rx="1" /><rect x="10" y="18" width="5" height="3" rx="1" /><rect x="17" y="18" width="4" height="3" rx="1" />
        </svg>
      ),
    },
    {
      // Guide words (2026-12-13, wave 4): which word comes first in a dictionary,
      // and whether a word is on the page between two guide words.
      id: "guide",
      title: guideCopy(lang).title,
      desc: guideCopy(lang).desc,
      enabled: true,
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE4_OPEN,
      heOnly: !(soundsReady && hasGuide(lang)),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5z" /><path d="M12 6v13" /><path d="M6 8h3M15 8h3" />
        </svg>
      ),
    },
    {
      // The sound of the vowel signs (Gadi 2026-11-13): the step below the wheel,
      // for a child who reads every word with patah. One vowel at a time, by ear
      // first. Hebrew letters, so shown to the Hebrew UI.
      id: "vowels",
      title: vowelStepsCopy(lang).title,
      desc: vowelStepsCopy(lang).desc,
      enabled: lang === "he",
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="6" y="3" width="12" height="12" rx="3" />
          <path d="M8 19h8" />
          <path d="M12 19v2.5" />
        </svg>
      ),
    },
    {
      // Reading in syllables (Gadi 2026-11-11): for a child who knows the letters
      // and vowel signs but cannot blend them yet. Hebrew bank words, so it needs
      // no notebook; shown to the Hebrew UI.
      id: "syllables",
      title: syllablesCopy(lang).title,
      desc: syllablesCopy(lang).desc,
      // Every language whose sound bank splits its words into syllables (2026-12-25); not Persian.
      enabled: true,
      heOnly: !(soundsReady && hasSyllables(lang)),
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 15c0-2 1.5-3.5 3.5-3.5S11 13 11 15s-1.5 3-3.5 3S4 17 4 15z" />
          <path d="M13 11c0-2 1.5-3.5 3.5-3.5S20 9 20 11s-1.5 3-3.5 3S13 13 13 11z" />
          <path d="M9 6c0-1.2.9-2 2-2s2 .8 2 2-.9 2-2 2-2-.8-2-2z" />
        </svg>
      ),
    },
    {
      // The Letter Wheel (Gadi 2026-11-12, Shirli's paper wheel): a letter and a
      // vowel sign, said out loud. Hebrew letters, so shown to the Hebrew UI.
      id: "wheel",
      title: letterWheelCopy(lang).title,
      desc: letterWheelCopy(lang).desc,
      enabled: lang === "he",
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4" />
          <path d="M12 3v5M12 16v5M3 12h5M16 12h5" />
        </svg>
      ),
    },
    {
      // From niqqud to full spelling (2026-12-14, wave 6, from the nirim4kids scan):
      // a word as a children's book prints it with niqqud, and how it is written without.
      id: "fullspell",
      title: fullSpellCopy(lang).title,
      desc: fullSpellCopy(lang).desc,
      enabled: true,
      accent: "sky",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE6_OPEN,
      heOnly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 8h7M7.5 8v8" /><circle cx="7.5" cy="19" r="0.8" fill="currentColor" />
          <path d="M13 12h3l-1.5-1.5M16 12l-1.5 1.5" /><path d="M18 7v10" /><path d="M20.5 7v10" />
        </svg>
      ),
    },
    {
      // A story in order (2026-12-14, wave 6, from the nirim4kids scan): a short
      // story's sentences, mixed, tapped back into the order things happened.
      id: "storyorder",
      title: storyOrderCopy(lang).title,
      desc: storyOrderCopy(lang).desc,
      enabled: true,
      accent: "violet",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE6_OPEN,
      heOnly: !(sortStoryReady && hasStoryOrder(lang)),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="4" height="4" rx="1" /><rect x="3" y="10" width="4" height="4" rx="1" /><rect x="3" y="16" width="4" height="4" rx="1" />
          <path d="M10 6h11M10 12h11M10 18h8" />
        </svg>
      ),
    },
    {
      // Sort into groups (2026-12-14, wave 6, from the nirim4kids scan): one word
      // at a time into its basket; things, holidays, feelings, science and grammar.
      id: "groups",
      title: groupsCopy(lang).title,
      desc: groupsCopy(lang).desc,
      enabled: true,
      accent: "emerald",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE6_OPEN,
      heOnly: !(sortStoryReady && hasGroups(lang)),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 13h7l-1 7H4l-1-7zM14 13h7l-1 7h-5l-1-7z" /><rect x="9" y="3" width="6" height="5" rx="1.5" /><path d="M12 8v3" />
        </svg>
      ),
    },
    {
      // A word chain (2026-12-14, wave 6, from the nirim4kids scan): each word starts
      // with the letter the one before it ended with; the final letters on the way.
      id: "chain",
      title: chainCopy(lang).title,
      desc: chainCopy(lang).desc,
      enabled: true,
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE6_OPEN,
      // Every language whose sound bank chains (2026-12-25); not Chinese, Thai, the Indic scripts or Amharic.
      heOnly: !(soundsReady && chainOpen(lang)),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2.5" y="8.5" width="9" height="7" rx="3.5" /><rect x="12.5" y="8.5" width="9" height="7" rx="3.5" />
        </svg>
      ),
    },
    {
      // The translation word search (2026-12-14, wave 6, from the nirim4kids scan):
      // the list in Hebrew, the words in the grid in English.
      id: "transsearch",
      title: transSearchCopy(lang).title,
      desc: transSearchCopy(lang).desc,
      enabled: true,
      accent: "lime",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE6_OPEN,
      // Every interface language but English (2026-12-25), the list from its translations of the English bank.
      heOnly: !(enTReady && transSearchOpen(lang)),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="3" /><path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
          <path d="M5 21l3-3" />
        </svg>
      ),
    },
    {
      // Word search (Gadi 2026-11-11, Osher's idea): the practice words hidden in
      // a grid; the UI language's bank fills in when the notebook is small.
      id: "wordsearch",
      title: wordSearchCopy(lang).title,
      desc: wordSearchCopy(lang).desc,
      enabled: true,
      accent: "lime",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
        </svg>
      ),
    },
    {
      // Crossword (Gadi 2026-11-11, Osher's idea): the practice words crossing
      // each other; the meaning (or the picture) is the clue.
      id: "crossword",
      title: crosswordCopy(lang).title,
      desc: crosswordCopy(lang).desc,
      enabled: true,
      accent: "sky",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="8" width="18" height="5" rx="1" />
          <rect x="8" y="3" width="5" height="18" rx="1" />
          <path d="M8 8h5v5H8z" />
        </svg>
      ),
    },
    {
      // Arrowword (Gadi 2026-11-11, Osher's idea): the clues inside the grid with
      // arrows, newspaper style; short clues written once per word.
      id: "arrowword",
      title: arrowwordCopy(lang).title,
      desc: arrowwordCopy(lang).desc,
      enabled: true,
      accent: "violet",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <path d="M3 9h18M9 3v18" />
          <path d="M5 6h2M12 12l5 5m0-4v4h-4" />
        </svg>
      ),
    },
    {
      id: "flashcards",
      title: flashCopy(lang).wordsTitle,
      desc: flashCopy(lang).wordsDesc,
      enabled: lang !== "en" || gamePool.length >= MIN_WORDS_FOR_GAME.flashcards, // topics and pasted lists need no notebook
      accent: "teal",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="6" width="14" height="12" rx="2" />
          <path d="M7 4h12a2 2 0 0 1 2 2v10" />
          <path d="M7 12h6" />
        </svg>
      ),
    },
    {
      id: "flashdefs",
      title: flashCopy(lang).defsTitle,
      desc: flashCopy(lang).defsDesc,
      enabled: gamePool.length >= MIN_WORDS_FOR_GAME.flashdefs,
      accent: "indigo",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="6" width="14" height="12" rx="2" />
          <path d="M7 4h12a2 2 0 0 1 2 2v10" />
          <path d="M6.5 10.5h7M6.5 13.5h5" />
        </svg>
      ),
    },
    {
      id: "truefalse",
      title: tfCopy(lang).title,
      desc: tfCopy(lang).desc,
      enabled: gamePool.length >= MIN_WORDS_FOR_GAME.truefalse,
      accent: "teal",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 12.5l3.5 3.5L14 9.5" />
          <path d="M15 15l5-5M20 15l-5-5" />
        </svg>
      ),
    },
    {
      id: "quiz",
      title: t.quizTitle,
      desc: t.quizDesc,
      enabled: gamePool.length >= MIN_WORDS_FOR_GAME.quiz,
      accent: "teal",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.5-2.5 2-2.5 3.5" />
          <path d="M12 17v.01" />
        </svg>
      ),
    },
    {
      id: "fillblank",
      title: t.fillblankTitle,
      desc: t.fillblankDesc,
      enabled: poolWithExamples >= MIN_WORDS_FOR_GAME.fillblank,
      accent: "indigo",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 7h7" />
          <path d="M4 12h16" />
          <path d="M4 17h11" />
        </svg>
      ),
    },
    {
      // Build a sentence on the notebook's example sentences (2026-12-12, the
      // Mehadedim scan, wave 1). Hebrew first; wording approved 2026-12-12 (WAVE1_OPEN).
      id: "scramble",
      title: lessonCopy(lang).buildTitle,
      desc: SCRAMBLE_DESC[lang] ?? SCRAMBLE_DESC.en,
      enabled: scrambleCount >= MIN_WORDS_FOR_GAME.scramble,
      accent: "indigo",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE1_OPEN,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="5" width="7" height="5" rx="1.5" />
          <rect x="12" y="5" width="9" height="5" rx="1.5" />
          <rect x="3" y="14" width="10" height="5" rx="1.5" />
          <path d="M16 16.5h5" />
        </svg>
      ),
    },
    {
      // Connectives (2026-12-12, the Mehadedim scan, wave 1): a Hebrew bank by
      // grade band. Wording approved 2026-12-12 (WAVE1_OPEN).
      id: "connect",
      title: connectivesCopy(lang).title,
      desc: connectivesCopy(lang).desc,
      enabled: true,
      accent: "violet",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE1_OPEN,
      heOnly: !hasConnectives(lang),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2.5" y="8" width="7" height="8" rx="2" />
          <rect x="14.5" y="8" width="7" height="8" rx="2" />
          <path d="M9.5 12h5" />
        </svg>
      ),
    },
    {
      // Opposites and synonyms (2026-12-12, the Mehadedim scan, wave 2): a
      // Hebrew bank by grade band.
      id: "opposites",
      title: relationsCopy(lang).title,
      desc: relationsCopy(lang).desc,
      enabled: true,
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE2_OPEN,
      heOnly: !hasRelations(lang),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 8h13l-3-3M20 16H7l3 3" />
        </svg>
      ),
    },
    {
      // Word Jump (Gadi 2026-12-15, Hodaya's idea "מריו"): run, jump and hit the block of the right word.
      id: "jump",
      title: jumpCopy(lang).title,
      desc: jumpCopy(lang).desc,
      enabled: true,
      accent: "teal",
      category: "notebook",
      kidsFriendly: true,
      preview: !JUMP_OPEN,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 20h16M7 16c1-5 3-8 5-8s4 3 5 8M9 5h6v3H9z" />
        </svg>
      ),
    },
    {
      // Letter Jump (Gadi 2026-12-27, Uriya's idea "סופר מריו אותיות"): the letters door of Word Jump,
      // spell the word by hitting its letters in order. Hebrew until the other languages get its wording.
      id: "jumpletters",
      title: jumpLettersCopy(lang).title,
      desc: jumpLettersCopy(lang).desc,
      enabled: true,
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      preview: !JUMP_LETTERS_OPEN,
      // Hebrew and English (its copy is in both; Gadi's phone is in English, 2026-12-27).
      heOnly: lang !== "en",
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 20h16" /><rect x="3" y="4" width="5" height="5" rx="1.2" /><rect x="9.5" y="4" width="5" height="5" rx="1.2" /><rect x="16" y="4" width="5" height="5" rx="1.2" /><path d="M10 17c.6-3 1.2-4.5 2-4.5s1.4 1.5 2 4.5" />
        </svg>
      ),
    },
    {
      // Puzzle (Gadi 2026-12-30, Shilat's idea "פזל"): one jigsaw game with four doors by age:
      // syllables, letters, the words of a sentence, a word and its definition. Hebrew and English for testers.
      id: "puzzle",
      title: puzzleCopy(lang).title,
      desc: puzzleCopy(lang).desc,
      enabled: true,
      accent: "teal",
      category: "notebook",
      kidsFriendly: true,
      preview: !PUZZLE_OPEN,
      heOnly: lang !== "en",
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 4h6v2.2a1.8 1.8 0 1 0 0 3.6V12H4z" /><path d="M10 4h6v6h-2.2a1.8 1.8 0 1 1-3.6 0" /><path d="M4 12h6v1.8a1.8 1.8 0 1 1 3.6 0V12H16v6H4z" /><path d="M16 10h4v8h-4" />
        </svg>
      ),
    },
    {
      // Opposites alone (Gadi 2026-12-15): the same bank, only the opposite pairs.
      id: "antonyms",
      title: relationsCopy(lang, "opp").title,
      desc: relationsCopy(lang, "opp").desc,
      enabled: true,
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      preview: !RELATIONS_SPLIT_OPEN,
      heOnly: !hasRelations(lang),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4" />
        </svg>
      ),
    },
    {
      // Synonyms alone (Gadi 2026-12-15): the same bank, only the synonym pairs.
      id: "synonyms",
      title: relationsCopy(lang, "syn").title,
      desc: relationsCopy(lang, "syn").desc,
      enabled: true,
      accent: "indigo",
      category: "notebook",
      kidsFriendly: true,
      preview: !RELATIONS_SPLIT_OPEN,
      heOnly: !hasRelations(lang),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 9h14M5 15h14" />
        </svg>
      ),
    },
    {
      // Word forms (2026-12-12, the Mehadedim scan, wave 2): a bank by grade band, Hebrew
      // and (2026-12-26) every language whose words change form; hidden where they never do.
      id: "forms",
      title: formsCopy(lang).title,
      desc: formsCopy(lang).desc,
      enabled: true,
      accent: "indigo",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE2_OPEN,
      heOnly: !hasForms(lang),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="6" r="2.5" />
          <path d="M12 8.5v3M12 11.5l-6 6M12 11.5l6 6M12 11.5v6" />
        </svg>
      ),
    },
    {
      // My own sentence (2026-12-13, the Mehadedim scan, wave 3): a sentence with a
      // notebook word, and a warm hint on whether it shows the definition.
      id: "mysentence",
      title: mySentenceCopy(lang).title,
      desc: mySentenceCopy(lang).desc,
      // Each check is a model call: paid plans only.
      enabled: isPaid && mySentenceCount >= MIN_WORDS_FOR_GAME.mysentence,
      accent: "indigo",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE3_OPEN,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13 7l4 4" />
        </svg>
      ),
    },
    {
      // Who am I? (2026-12-12, the Mehadedim scan, wave 2): first-person riddles
      // written from the notebook's own definitions.
      id: "riddles",
      title: riddlesCopy(lang).title,
      desc: riddlesCopy(lang).desc,
      // Riddles are written by a model call: paid plans only (2026-12-13 night review).
      enabled: isPaid && riddleCount >= MIN_WORDS_FOR_GAME.riddles,
      accent: "violet",
      category: "notebook",
      kidsFriendly: true,
      preview: !WAVE2_OPEN,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.5-2.5 2-2.5 3.5M12 17v.01" />
        </svg>
      ),
    },
    {
      id: "context",
      title: ctxCopy(lang).title,
      desc: ctxCopy(lang).desc,
      enabled: contextWords >= MIN_WORDS_FOR_GAME.context,
      accent: "violet",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 6h10M4 10h6M4 14h4" />
          <circle cx="15.5" cy="14.5" r="3.5" />
          <path d="m18 17 3 3" />
        </svg>
      ),
    },
    {
      id: "memory",
      title: t.memoryTitle,
      desc: t.memoryDesc,
      enabled: gamePool.length >= MIN_WORDS_FOR_GAME.memory,
      accent: "purple",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="8" height="8" rx="1.5" />
          <rect x="13" y="3" width="8" height="8" rx="1.5" />
          <rect x="3" y="13" width="8" height="8" rx="1.5" />
          <rect x="13" y="13" width="8" height="8" rx="1.5" />
        </svg>
      ),
    },
    {
      id: "anagram",
      title: t.anagramTitle,
      desc: t.anagramDesc,
      enabled: gamePool.length >= MIN_WORDS_FOR_GAME.anagram,
      accent: "amber",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 6h16" />
          <path d="M4 12h10" />
          <path d="M4 18h6" />
          <path d="m17 14 4 4-4 4" />
        </svg>
      ),
    },
    {
      id: "speed",
      title: t.speedTitle,
      desc: t.speedDesc,
      enabled: gamePool.length >= MIN_WORDS_FOR_GAME.speed,
      accent: "rose",
      category: "notebook",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
        </svg>
      ),
    },
    // ─── Curated-content games (always enabled, no notebook needed) ──
    {
      id: "twin",
      title: t.twinTitle,
      desc: t.twinDesc,
      enabled: curatedReady,
      accent: "sky",
      category: "precision",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="8" cy="12" r="4" />
          <circle cx="16" cy="12" r="4" />
        </svg>
      ),
    },
    {
      id: "time",
      title: t.timeTitle,
      desc: t.timeDesc,
      enabled: curatedReady,
      accent: "emerald",
      category: "origin",
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      ),
    },
    {
      id: "passport",
      title: t.passportTitle,
      desc: t.passportDesc,
      enabled: curatedReady,
      accent: "violet",
      category: "origin",
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18" />
        </svg>
      ),
    },
    {
      id: "friends",
      title: t.friendsTitle,
      desc: t.friendsDesc,
      enabled: curatedReady,
      accent: "coral",
      category: "precision",
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 12c2.2 0 4-2 4-4.5S11.2 3 9 3 5 5 5 7.5 6.8 12 9 12Z" />
          <path d="M15 21c2.2 0 4-2 4-4.5S17.2 12 15 12s-4 2-4 4.5S12.8 21 15 21Z" />
        </svg>
      ),
    },
    {
      id: "root",
      title: t.rootTitle,
      desc: t.rootDesc,
      enabled: curatedReady,
      accent: "lime",
      category: "origin",
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v18" />
          <path d="M12 13c-3-2-6-2-9 0" />
          <path d="M12 13c3-2 6-2 9 0" />
          <path d="M12 21c-2-1-4-1-6 0" />
          <path d="M12 21c2-1 4-1 6 0" />
        </svg>
      ),
    },
    {
      id: "shade",
      title: t.shadeTitle,
      desc: t.shadeDesc,
      enabled: curatedReady,
      accent: "amber",
      category: "precision",
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 18h18" />
          <path d="M5 14l3-4 4 6 4-9 3 7" />
        </svg>
      ),
    },
    {
      id: "build",
      title: t.buildTitle,
      desc: t.buildDesc,
      enabled: curatedReady,
      accent: "indigo",
      category: "structure",
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="9" width="5" height="6" rx="1.5" />
          <rect x="9.5" y="9" width="5" height="6" rx="1.5" />
          <rect x="16" y="9" width="5" height="6" rx="1.5" />
        </svg>
      ),
    },
    {
      id: "idiom",
      title: t.idiomTitle,
      desc: t.idiomDesc,
      enabled: curatedReady,
      accent: "fuchsia",
      category: "structure",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
      ),
    },
    {
      id: "lens",
      title: t.lensTitle,
      desc: t.lensDesc,
      enabled: curatedReady,
      accent: "cyan",
      category: "structure",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      ),
    },
    {
      id: "artist",
      title: t.artistTitle,
      desc: t.artistDesc,
      enabled: curatedReady,
      accent: "pink",
      category: "origin",
      kidsFriendly: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2v6m0 0 3-3m-3 3-3-3" />
          <path d="M5 14a7 7 0 0 0 14 0" />
          <path d="M12 21v-7" />
        </svg>
      ),
    },
  ];
  // A game whose bank of this language is still loading waits for it.
  const SOUND_BANK_GAMES = new Set<string>(["sounds", "oddone", "guide", "syllables", "chain"]);
  const BANK_LOADING = (id: string) =>
    (SOUND_BANK_GAMES.has(id) && soundsReady === null) || ((id === "groups" || id === "storyorder") && !sortStoryReady) || (id === "transsearch" && enTReady === null);
  // A game hidden from this player (waiting for approval, or Hebrew only) never opens,
  // whatever link or path asked for it (2026-12-13 night review).
  useEffect(() => {
    if (stage.kind !== "playing") return;
    const g = games.find((x) => x.id === stage.game);
    if (g && BANK_LOADING(g.id)) return;
    if (g && ((g.preview && !(tester || PREVIEW_LOCAL)) || (g.heOnly && lang !== "he") || gridGameHidden(g.id, lang))) setStage({ kind: "menu" });
  }, [stage, tester, lang, soundsReady, sortStoryReady, enTReady]); // eslint-disable-line react-hooks/exhaustive-deps


  // Word Duel questions for one game, and "play this against someone" on
  // the results screen of a duel-able game (Gadi 2026-10-11: no chips on
  // the cards, they hid the pictures).
  const buildDuelFor = (id: GameId) => {
    const tf = TF_COPY[lang] ?? TF_COPY.en;
    return duelQuestionsFor(id, { pool: gamePool, lang, kids: kidsMode || isKidPlayer, yes: tf.yes, no: tf.no, real: t.friendsTrue, trap: t.friendsFalse });
  };
  const playingGame = stage.kind === "playing" ? stage.game : null;
  const playingTitle = playingGame ? games.find((g) => g.id === playingGame)?.title ?? "" : "";
  useEffect(() => {
    // Not on the class screen (2026-12-15): a duel is for two players at home.
    if (!playingGame || !isPaid || present || !DUEL_GAMES.has(playingGame)) { setDuelLauncher(null); return; }
    setDuelLauncher({
      label: duelCopy(lang).playThisVs,
      launch: () => {
        const questions = buildDuelFor(playingGame);
        if (questions) setStage({ kind: "duel", preset: { title: playingTitle, questions } });
      },
    });
    return () => setDuelLauncher(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingGame, isPaid, present, lang, gamePool, kidsMode, isKidPlayer, playingTitle]);

  // ─── A lesson from workbook pages (Gadi 2026-10-11) ─────────────
  if (stage.kind === "menu" && (lessonPending || gamePending)) {
    return (
      <div className={`wordbook wb-play-page${isKidPlayer ? " wb-kid-area" : ""}${kidsMode ? " is-kids-mode" : ""}`} dir={dir}>
        <div className="wb-play-loading"><WaitDots className="gd-wait-big" /></div>
      </div>
    );
  }
  if (stage.kind === "lesson") {
    const lessonId = stage.lesson.id;
    const markDone = async () => {
      if (!user) return;
      // A lesson from workbook pages has no id: nothing to mark, still reported.
      if (!lessonId) { void notifyActivity(user, { kind: "lesson", label: stage.lesson.topic }); return; }
      try {
        await fetch("/api/learn", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ action: "lessonDone", id: lessonId }) });
      } catch { /* best-effort */ }
      void notifyActivity(user, { kind: "lesson", label: stage.lesson.topic });
    };
    return (
      <div className={`wordbook wb-play-page${isKidPlayer ? " wb-kid-area" : ""}${kidsMode ? " is-kids-mode" : ""}`} dir={dir}>
        <WorldStage game="lesson">
        {/* Niqqud on what the lesson shows (also when Hebrew is the language learned). */}
        <NiqqudProvider lang={lang} available={lang === "he" || lang === "ar" || stage.learnLang === "he"}>
        <LessonPath lesson={stage.lesson} learnLang={stage.learnLang} preReader={stage.preReader} lang={lang} t={t} onDone={() => void markDone()} onExit={() => {
          void flushLearn();
          // Back to where the lesson was opened (Gadi 2026-10-12, navigation QA):
          // "learning words" when it came from there, else the Homework page.
          let from: string | null = null;
          try { from = new URLSearchParams(window.location.search).get("from"); } catch { /* the Homework page */ }
          // A grown-up's Practice (Gadi 2026-10-22) goes back to its language card.
          router.push(href(from === "practice" ? "/exercises?v=learn" : from === "learn" ? "/homework?v=learn" : "/homework"));
        }} />
        </NiqqudProvider>
        </WorldStage>
      </div>
    );
  }

  // ─── Word Duel (Gadi 2026-10-11) ───────────────────────────────
  if (stage.kind === "duel") {
    const duelGames = games
      .filter((g) => g.enabled && DUEL_GAMES.has(g.id) && (!kidsMode || g.kidsFriendly))
      .map((g) => ({ id: g.id, title: g.title, cover: coverSrc(g.id, kidsMode || isKidPlayer), build: () => buildDuelFor(g.id) }));
    return (
      <div className={`wordbook wb-play-page${isKidPlayer ? " wb-kid-area" : ""}${kidsMode ? " is-kids-mode" : ""}`} dir={dir}>
        <WorldStage game="duel">
          <NiqqudProvider lang={lang} available={lang === "he" || lang === "ar"}>
            <DuelHub pool={gamePool} lang={lang} dir={dir} onExit={() => setStage({ kind: "menu" })} initialCode={stage.code} preset={stage.preset} games={duelGames} />
          </NiqqudProvider>
        </WorldStage>
      </div>
    );
  }

  // ─── Active game stage ─────────────────────────────────────────
  // Curated games (twin, time) don't depend on the notebook pool, so they
  // render even when pool is still null. Notebook games gate on `pool` to
  // avoid passing undefined to their builders.
  if (stage.kind === "playing") {
    const exit = () => {
      setStage({ kind: "menu" });
    };
    const curatedProps = { onExit: exit, lang, t };
    // The curated games (not notebook-driven), with optional niqqud on what
    // they show (Gadi 2026-11-11: niqqud in every game).
    const CURATED = {
      twin: <GameTwinTrap {...curatedProps} />,
      time: <GameTimeTraveler {...curatedProps} />,
      passport: <GameWordPassport {...curatedProps} />,
      friends: <GameFalseFriends {...curatedProps} />,
      root: <GameRootRush {...curatedProps} />,
      shade: <GameShadeSlider {...curatedProps} />,
      build: <GameBuildAWord {...curatedProps} />,
      idiom: <GameIdiomDecoder {...curatedProps} />,
      lens: <GameMeaningLens {...curatedProps} />,
      artist: <GameEtymologyArtist {...curatedProps} />,
      syllables: <GameSyllables {...curatedProps} />,
      sounds: <GameSounds {...curatedProps} />,
      oddone: <GameOddOne {...curatedProps} />,
      abc: <GameAbc {...curatedProps} />,
      guide: <GameGuideWords {...curatedProps} />,
      dagesh: <GameDagesh {...curatedProps} />,
      echo: <GameEcho {...curatedProps} />,
      numspan: <GameNumSpan {...curatedProps} />,
      nonsense: <GameNonsense {...curatedProps} />,
      ladder: <GameLadder {...curatedProps} />,
      wheel: <GameLetterWheel {...curatedProps} />,
      vowels: <GameVowelSteps {...curatedProps} />,
      letters: <GameLetterSounds {...curatedProps} />,
      letterpairs: <GameLetterPairs {...curatedProps} />,
    };
    if (stage.game in CURATED) {
      return (
        <div className={`wordbook wb-play-page${isKidPlayer ? " wb-kid-area" : ""}${kidsMode ? " is-kids-mode" : ""}`} dir={dir}>
          <WorldStage game={stage.game}>
            <NiqqudProvider lang={lang} available={lang === "he" || lang === "ar"}>
              {CURATED[stage.game as keyof typeof CURATED]}
            </NiqqudProvider>
          </WorldStage>
        </div>
      );
    }
    // effectivePool always has at least the curated fallback, so we
    // don't need a null guard here anymore. Games take the pool as-is;
    // they don't care whether the words came from the notebook or the
    // curated fallback. Gadi 2026-07-03.
    const focusWord = focus && focus.game === stage.game ? focus.word : undefined;
    const props = { pool: focusWord ? focusPool(effectivePool, focusWord, stage.game) : gamePool, onExit: exit, lang, t };
    return (
      <div className={`wordbook wb-play-page${isKidPlayer ? " wb-kid-area" : ""}${kidsMode ? " is-kids-mode" : ""}`} dir={dir}>
        {/* Optional niqqud/tashkeel on what the games SHOW (Hebrew/Arabic
            UI). Anagram is excluded: its tiles are single letters. */}
        <WorldStage game={stage.game === "context" || stage.game === "jump" || stage.game === "jumpletters" ? "" : stage.game}>
        <NiqqudProvider lang={lang} available={(lang === "he" || lang === "ar") && stage.game !== "anagram"}>
          {stage.game === "flashcards" && <GameFlashcards {...props} focusWord={focusWord} mode="words" />}
          {stage.game === "flashdefs" && <GameFlashcards {...props} focusWord={focusWord} mode="meanings" />}
          {stage.game === "truefalse" && <GameTrueFalse {...props} />}
          {/* One quiz card (the council, 2026-11-30): the quick quiz is the same quiz against a 60-second clock, a switch on its screen. */}
          {(stage.game === "quiz" || stage.game === "speed") && (
            <><style>{QUIZ_CLOCK_CSS}</style>
            <button type="button" className={`wb-quiz-clock${stage.game === "speed" ? " is-on" : ""}`} aria-pressed={stage.game === "speed"} title={t.speedTitle} aria-label={t.speedTitle} onClick={() => setStage({ kind: "playing", game: stage.game === "speed" ? "quiz" : "speed" })}>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9.5 2.5h5" /></svg>
              <bdi>60</bdi>
            </button></>
          )}
          {stage.game === "quiz" && <GameQuiz {...props} />}
          {stage.game === "fillblank" && <GameFillBlank {...props} />}
          {stage.game === "context" && <GameContextDetective {...props} kids={kidsMode} />}
          {stage.game === "scramble" && <GameScramble {...props} />}
          {stage.game === "hearbuild" && <GameHearBuild {...props} />}
          {stage.game === "snatch" && <GameSnatch {...props} />}
          {stage.game === "connect" && <GameConnectives band={isKidPlayer ? memberBand : pickedBand} onExit={exit} lang={lang} t={t} />}
          {stage.game === "opposites" && <GameRelations band={isKidPlayer ? memberBand : pickedBand} onExit={exit} lang={lang} t={t} />}
          {stage.game === "antonyms" && <GameRelations mode="opp" band={isKidPlayer ? memberBand : pickedBand} onExit={exit} lang={lang} t={t} />}
          {stage.game === "synonyms" && <GameRelations mode="syn" band={isKidPlayer ? memberBand : pickedBand} onExit={exit} lang={lang} t={t} />}
          {stage.game === "forms" && <GameForms band={isKidPlayer ? memberBand : pickedBand} onExit={exit} lang={lang} t={t} />}
          {stage.game === "fullspell" && <GameFullSpell band={isKidPlayer ? memberBand : pickedBand} onExit={exit} lang={lang} t={t} />}
          {stage.game === "storyorder" && <GameStoryOrder band={isKidPlayer ? memberBand : pickedBand} onExit={exit} lang={lang} t={t} />}
          {stage.game === "groups" && <GameGroups band={isKidPlayer ? memberBand : pickedBand} onExit={exit} lang={lang} t={t} />}
          {stage.game === "chain" && <GameChain band={isKidPlayer ? memberBand : pickedBand} onExit={exit} lang={lang} t={t} />}
          {stage.game === "transsearch" && <GameWordSearch {...props} translate />}
          {stage.game === "riddles" && <GameRiddles {...props} />}
          {stage.game === "mysentence" && <GameMySentence {...props} />}
          {stage.game === "memory" && <GameMemory {...props} />}
          {stage.game === "wordsearch" && <GameWordSearch {...props} />}
          {stage.game === "crossword" && <GameCrossword {...props} />}
          {stage.game === "arrowword" && <GameArrowword {...props} />}
          {stage.game === "anagram" && <GameAnagram {...props} />}
          {stage.game === "jump" && <GameJump {...props} band={isKidPlayer ? memberBand : pickedBand} kid={kidsMode || isKidPlayer} />}
          {stage.game === "jumpletters" && <GameJump {...props} mode="letters" band={isKidPlayer ? memberBand : pickedBand} kid={kidsMode || isKidPlayer} />}
          {stage.game === "puzzle" && <GamePuzzle {...props} />}
          {stage.game === "speed" && <GameSpeed {...props} />}
        </NiqqudProvider>
        </WorldStage>
      </div>
    );
  }

  // ─── Menu stage ────────────────────────────────────────────────
  return (
    <div className={`wordbook wb-shell-page wb-play-page${isKidPlayer ? " wb-kid-area" : ""}${kidsMode ? " is-kids-mode" : ""}`} dir={dir}>
      <header className="wb-shell-topbar">
        <Link href={href("/")} className="wb-wordmark" dir="ltr">
          Gad<span className="wb-wordmark-it">it</span>
        </Link>
        <ToolKidsToggle />
        <WbShellNav active="play" />
        <div className="wb-shell-actions">
          {isKidPlayer && <AppearancePicker scope="kid" />}
          <ShareButton
            url="https://www.gadit.app/"
            title={(APP_SHARE_COPY[lang] ?? APP_SHARE_COPY.en).title}
            text=""
            shareLabel={(APP_SHARE_COPY[lang] ?? APP_SHARE_COPY.en).shareLabel}
            copiedLabel={(APP_SHARE_COPY[lang] ?? APP_SHARE_COPY.en).copiedLabel}
          />
          <LangSwitch />
          {user ? <WbUserMenu /> : null}
        </div>
        {/* Mobile identity cluster — 2026-06-19 redesign. */}
        {user && (
          <div className="wb-shell-mobile-identity">
            {/* Kid skin picker on mobile (desktop one is in the hidden
                .wb-shell-actions), Gadi 2026-08-19. */}
            {isKidPlayer && <AppearancePicker scope="kid" />}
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
          <WbShellBurger active="play" hideKidNav={stage.kind !== "menu"} />
          <LangSwitchMobile />
        </div>
      </header>

      <main className="wb-play-main">
        <div className="wb-play-hero">
          <h1 className="wb-play-title"><GaditIcon name="play" size={48} className="wb-title-icon is-3d" />{t.menuTitle}</h1>
          <p className="wb-play-lede">{t.menuLede}</p>
        </div>
        {isKidPlayer && <KidSkinsCard lang={lang} dir={dir} />}

        {pool === null && !fetchError && (
          <div className="wb-play-loading"><WaitDots className="gd-wait-big" /></div>
        )}

        {fetchError && (
          <div className="wb-play-error">{fetchError}</div>
        )}

        {/* The "not enough words" empty state used to block users with
            < 4 notebook entries. Removed 2026-07-03 — every game now
            runs on either the notebook or the curated fallback pool.
            First-time users can play immediately; the notebook route
            is still promoted via the ordinary nav bar. */}

        {/* Kids Mode banner — sits above the games sections so a parent
            handing the device to a 6-12 year old sees the toggle
            immediately. Three states: paid user with Kids Mode off
            (invite), paid user with Kids Mode on (confirmation), and
            unpaid user (gentle upsell). Non-signed-in and Basic-plan
            users see the gate state; only Clear/Deep can actually
            switch the mode. Gadi 2026-06-29 tablet audit fix. */}
        {/* Kids Mode and Word Duel side by side, one card family (Gadi
            2026-10-11: the duel strip looked unrelated to the Kids banner). */}
        {/* Word Duel is a card among the games, not a banner above them
            (Gadi 2026-10-12). Tonight's practice lives in Homework. */}

        {/* Games rendered as grouped grids by category. We render each
            category as its own grid so the section heading sits cleanly
            above its games. Notebook games hide entirely when the user
            doesn't have 4+ words; the other three categories are
            curated-content and always show. */}
        {(() => {
          // By what a child learns (Gadi 2026-11-26): six topics, each with a
          // heading and a line that says what is learnt, and tabs at the top
          // that show one topic. A school grade (a child's profile, or the one
          // a grown-up picked) only orders: the games that fit come first in
          // each topic, and a topic with no fitting game goes last. Nothing is
          // hidden or locked.
          const band: Band | null = isKidPlayer ? memberBand : pickedBand;
          const bc = bandCopy(lang);
          const tc = topicCopy(lang);
          const SHELF_RANK: Record<string, number> = { fit: 0, warm: 1, challenge: 2, more: 3 };
          const rank = (id: string) => (band ? SHELF_RANK[shelfOf(id, band)] : 0);
          // With a topic picked, only the games that play on its words are offered (Gadi 2026-11-29:
          // "I chose mathematics and got other words"). The fortress runs on the topic too.
          const onTopic = !!activeList && !!topicId;
          const shown = games.filter(
            // Kids Mode shows the games curated for younger players; testers
            // see every game there too (Gadi 2026-11-02). The Hebrew reading
            // games are not offered in another language at all.
            // The letter games that play in every language (2026-12-25) stay; their own gates (heOnly) decide.
            (g) => (!g.heOnly || lang === "he") && !gridGameHidden(g.id, lang) && (!g.preview || tester || PREVIEW_LOCAL) && (!kidsMode || g.kidsFriendly || tester) && !(topicOf(g.id) === "letters" && lang !== "he" && !LETTER_GAMES_EVERYWHERE.has(g.id)) && !(onTopic && OFF_TOPIC.has(g.id)) && g.id !== "speed",
          );
          // On the class screen there is no "play with someone" (Gadi 2026-12-15): it is a parent
          // against a child at home, and it can match players online; the class plays together
          // from "בזמן השיעור" (class quiz, class game).
          const extraCards = ["catch", "catch-fair", ...(isPaid ? ["world", ...(present ? [] : ["duel"])] : [])].filter((x) => !(onTopic && OFF_TOPIC.has(x)));
          const topics = TOPICS.map((id) => ({
            id,
            games: shown.filter((g) => topicOf(g.id) === id).sort((a, b) => rank(a.id) - rank(b.id)),
            extras: extraCards.filter((x) => topicOf(x) === id),
          })).filter((s) => s.games.length + s.extras.length > 0);
          const fits = (s: (typeof topics)[number]) => (!band || [...s.extras, ...s.games.map((g) => g.id)].some((x) => rank(x) === 0) ? 0 : 1);
          topics.sort((a, b) => fits(a) - fits(b));
          const active = topics.some((s) => s.id === topic) ? topic : "all";
          const visible = active === "all" ? topics : topics.filter((s) => s.id === active);
          const pickTopic = (v: string) => {
            setTopic(v);
            // "Learning languages" plays on the language being learned: the player's first language that is not the interface's.
            if (v === "langs" && activeWordLang === lang) { const other = langCounts.find(([c]) => c !== lang)?.[0]; if (other) chooseWordLang(other); }
            try { sessionStorage.setItem("gadit.play.topic", v); } catch { /* this visit */ }
          };
          // Which words the games use: the child's own words, the whole
          // notebook once it is big, or a list from Homework. Shown only when
          // there is a choice to make.
          const sources: Array<[string, string]> = [["smart", ml("srcSmart", lang)], ...(subjLang ? [["topic", TOPIC_SRC[subjLang][0]] as [string, string]] : []), ...lists.map((l) => [`list:${l.setId}`, l.title] as [string, string])];
          const srcOn = (v: string) => src === v || (v === "topic" && topicMode && !!subjLang) || (v === "smart" && !(topicMode && subjLang) && (src === "all" || src === "level" || (src.startsWith("list:") && !activeList)));
          // The language of the interface is always the first choice, then English (Gadi 2026-11-29).
          const langRank = (c: string) => (c === lang ? 0 : c === "en" ? 1 : c === "he" ? 2 : 3);
          const wordLangs = langCounts.map(([c]) => c).sort((a, b) => langRank(a) - langRank(b));
          // By goal (Gadi 2026-11-29): one question at the top and a few
          // answers; a goal opens a short path of games in order. "All games" is
          // the first button, the goals after it narrow down (Gadi 2026-11-29).
          const goalsOn = goalsOnFor(lang);
          const gc = goalCopy(lang);
          const hasCard = (id: string) => (id === "fort" ? goalsOn : extraCards.includes(id) || shown.some((g) => g.id === id));
          const goalsAll = goalsOn ? GOALS.map((g) => ({ ...g, path: g.path.filter(hasCard), more: g.more.filter(hasCard) })) : [];
          // Outside Hebrew the letters goal has no path (its letter games are
          // Hebrew), so its sound games and "Odd one out" open the reading goal's list (2026-12-24).
          const lettersGoal = goalsAll.find((g) => g.id === "letters");
          const readingGoal = goalsAll.find((g) => g.id === "reading");
          if (lettersGoal && readingGoal && lettersGoal.path.length === 0 && lettersGoal.more.length > 0) {
            readingGoal.more = [...lettersGoal.more.filter((id) => !readingGoal.more.includes(id) && !readingGoal.path.includes(id)), ...readingGoal.more];
          }
          const goals = goalsAll.filter((g) => g.path.length > 0);
          // A child with a school grade lands on the goal that fits it; a
          // goal picked in this visit wins.
          const gradeGoal = isKidPlayer && band ? (band === "pre1" || band === "g12" ? "letters" : band === "g34" ? "reading" : "vocab") : "all";
          const goalId = goals.some((g) => g.id === topic) ? topic : topic === "all" || !goals.some((g) => g.id === gradeGoal) ? "all" : gradeGoal;
          const goal = goals.find((g) => g.id === goalId) ?? null;
          const srcValue = sources.find(([v]) => srcOn(v))?.[0] ?? "smart";
          const showSrc = sources.length > 1;
          const showLang = langCounts.length >= 2 && !listMode;
          const showGrade = !isKidPlayer && !kidsMode;
          /** One game card. `step` above 0 puts the path badge on it. */
          const cardFor = (id: string, step = 0) => {
            const badge = step > 0 ? <span className="wb-play-step">{step === 1 ? gc.start : gc.step(step)}</span> : null;
            if (id === "fort") {
              // The fortress is a game among the games (Gadi 2026-11-29), not a banner above them.
              return (
                <li key="fort">
                  <a href={activeList && topicId ? `/journey/run?topic=${encodeURIComponent(topicId)}` : "/journey/run"} className="wb-play-card wb-play-cat-notebook has-cover" onClick={() => markPlayed("fort")}>
                    {/* A drawn scene like every other card (Gadi 2026-12-01: the two small cut-outs on a gradient were not clear). */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="wb-play-card-cover" src={`/play/fort.webp?v=${COVER_V}`} alt="" loading="lazy" width={720} height={480} />
                    <span className="wb-play-card-text">
                      <span className="wb-play-card-title">{gc.fortTitle}</span>
                      <span className="wb-play-card-desc">{gc.fortDesc}</span>
                    </span>
                  </a>
                  {/* "New" comes down by itself after a month (the council, 2026-11-15). */}
                  {playedToday.includes("fort") ? <span className="wb-play-done">✓</span> : FORT_IS_NEW && <span className="wb-play-step">{gc.fortNew}</span>}
                  {/* "My cards" is one player's collection: not on the class screen (2026-12-15). */}
                  {!present && <a href="/journey" className="wb-fort-mine">{gc.myCards}</a>}
                </li>
              );
            }
            if (id === "world") {
              // The world game (Gadi 2026-10-30): a world to walk in.
              return (
                <li key="world">
                  {badge}
                  <Link href={href("/world")} className="wb-play-card wb-play-card-world wb-play-cat-notebook has-cover">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="wb-play-card-cover" src="/worlds/jungle/clearing.webp?v=3" alt="" loading="lazy" width={720} height={480} />
                    <span className="wb-play-card-text">
                      <span className="wb-play-card-title">{worldCardCopy(lang).mapTitle}</span>
                      <span className="wb-play-card-desc">{worldCardCopy(lang).cardDesc}</span>
                    </span>
                  </Link>
                </li>
              );
            }
            if (id === "catch") {
              // Catch letters (Gadi 2026-11-02): open to every player.
              return (
                <li key="catch">
                  {badge}
                  <Link href={href("/catch")} className="wb-play-card wb-play-cat-notebook has-cover">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="wb-play-card-cover" src="/catch/fireflies/cover.webp?v=1" alt="" loading="lazy" width={720} height={480} />
                    <span className="wb-play-card-text">
                      <span className="wb-play-card-title">{catchCopy(lang).gameTitle}</span>
                      <span className="wb-play-card-desc">{catchCopy(lang).cardDesc}</span>
                    </span>
                  </Link>
                </li>
              );
            }
            if (id === "catch-fair") {
              // The funfair has its own card (Gadi 2026-11-12): it opens Letter Catch straight on the funfair.
              return (
                <li key="catch-fair">
                  {badge}
                  <Link href={`${href("/catch")}?scene=fair`} className="wb-play-card wb-play-cat-notebook has-cover">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="wb-play-card-cover" src="/catch/fair/cans/card.webp?v=1" alt="" loading="lazy" width={720} height={480} />
                    <span className="wb-play-card-text">
                      <span className="wb-play-card-title">{catchCopy(lang).sceneFair}</span>
                      <span className="wb-play-card-desc">{catchCopy(lang).fairSub}</span>
                      {inventorName("catch-fair", lang) ? <span className="wb-play-card-by" title={inventedBy("catch-fair", lang) ?? undefined}>{inventedBy("catch-fair", lang)}</span> : null}
                    </span>
                  </Link>
                </li>
              );
            }
            if (id === "duel") {
              const dc = duelCopy(lang);
              return (
                <li key="duel">
                  {badge}
                  <button type="button" className="wb-play-card wb-play-card-duel wb-play-cat-notebook has-cover" onClick={() => setStage({ kind: "duel" })}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="wb-play-card-cover" src={`/play/duel.webp?v=${COVER_V}`} alt="" loading="lazy" width={720} height={480} />
                    <span className="wb-play-card-text">
                      <span className="wb-play-card-title">{dc.playThisVs}</span>
                      <span className="wb-play-card-desc">{dc.bannerDesc}</span>
                    </span>
                  </button>
                </li>
              );
            }
            const g = shown.find((x) => x.id === id);
            if (!g) return null;
            return (
              <li key={g.id}>
                {badge}
                {playedToday.includes(g.id) && <span className="wb-play-done" aria-hidden="true">✓</span>}
                {/* A new game says so for three weeks (what's new, 2026-12-15). */}
                {!badge && !playedToday.includes(g.id) && (NEWS_OPEN || tester || PREVIEW_LOCAL) && isNewGame(g.id) && <span className="wb-play-step">{gc.fortNew}</span>}
                <button
                  type="button"
                  className={`wb-play-card wb-play-card-${g.accent} wb-play-cat-${g.category}${GAME_COVERS.has(g.id) ? " has-cover" : ""} ${g.enabled ? "" : "is-disabled"}`}
                  onClick={() => { if (g.enabled) { markPlayed(g.id); setStage({ kind: "playing", game: g.id }); } }}
                  disabled={!g.enabled}
                >
                  {GAME_COVERS.has(g.id) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="wb-play-card-cover" src={coverSrc(g.id, kidsMode || isKidPlayer)} alt="" loading="lazy" width={720} height={480} />
                  ) : (
                    <span className="wb-play-card-icon">{g.icon}</span>
                  )}
                  <span className="wb-play-card-text">
                    <span className="wb-play-card-title">{g.title}</span>
                    <span className="wb-play-card-desc">{g.desc}</span>
                    {/* a game a child invented carries the child's name (Gadi 2026-11-12) */}
                    {inventorName(g.id, lang) ? <span className="wb-play-card-by" title={inventedBy(g.id, lang) ?? undefined}>{inventedBy(g.id, lang)}</span> : null}
                  </span>
                  {!g.enabled && (
                    <span className="wb-play-card-locked">{t.comingSoon}</span>
                  )}
                </button>
              </li>
            );
          };
          const EXTRA_ORDER = ["world", "catch", "catch-fair", "duel"];
          /** The cards of one topic: the fortress first among the word-and-meaning games. */
          const topicIds = (s: (typeof topics)[number]) => [
            ...(goalsOn && s.id === "meaning" ? ["fort"] : []),
            ...EXTRA_ORDER.filter((x) => s.extras.includes(x)),
            ...s.games.map((g) => g.id as string),
          ];
          const section = (key: string, title: string, sub: string, cards: React.ReactNode[], span: number) => (
            <section key={key} className={`wb-play-section wb-play-span-${span}`}>
              <div className="wb-play-topic-head">
                <h2 className="wb-play-topic-title">{title}</h2>
                <p className="wb-play-topic-sub">{sub}</p>
              </div>
              <ul className="wb-play-grid">{cards}</ul>
            </section>
          );
          return <><div className="wb-play-top"><style>{PLAY_TOP_CSS}</style><LongTitleFit />
            {goalsOn ? (
              <>
                <div className="wb-goals" role="tablist" aria-label={gc.q} style={{ "--wb-goal-n": goals.length + 1 } as React.CSSProperties}>
                  {[["all", ALL_GOAL_ICON, gc.all[0]] as [string, string, string], ...goals.map((g) => [g.id, g.icon, gc.goals[g.id][0]] as [string, string, string])].map(([v, icon, label]) => (
                    <button key={v} type="button" role="tab" aria-selected={goalId === v} className={`wb-goal${goalId === v ? " is-on" : ""}`} onClick={() => pickTopic(v)}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- small local icon */}
                      <img src={`/icons/${icon}.webp?v=1`} alt="" width={40} height={40} />
                      <b>{label}</b>
                    </button>
                  ))}
                </div>
                {/* The letters goal plays on letters and vowel signs, not on words: no words box there (the council, 2026-11-29). */}
                {goalId !== "letters" && (showSrc || showLang || showGrade) && (
                  <div className="wb-play-box">
                    <span className="wb-play-box-title">{gc.barTitle}</span>
                    {showSrc && (
                      <label className="wb-play-pick">
                        <span>{gc.from}</span>
                        <select value={srcValue} onChange={(e) => chooseSource(e.target.value)}>
                          {sources.map(([v, label]) => <option key={v} value={v}>{v === "smart" ? gc.srcSmart : label}</option>)}
                        </select>
                      </label>
                    )}
                    {topicMode && subjLang && subjAll.length > 0 && (
                      <label className="wb-play-pick">
                        <span>{TOPIC_SRC[subjLang][1]}</span>
                        <select value={subjValue} onChange={(e) => { setSubjPick(e.target.value); chooseSource("topic"); }}>
                          <option value="">{TOPIC_SRC[subjLang][3]}</option>
                          {(["general", "younger", "older"] as const).filter((age) => subjAll.some((x) => x.age === age)).map((age) => (
                            <optgroup key={age} label={age === "general" ? TOPIC_GENERAL[0] : TOPIC_SRC[subjLang][age === "younger" ? 5 : 6]}>
                              {subjAll.filter((x) => x.age === age).map((x) => <option key={`${x.key}|${x.age}`} value={`${x.key}|${x.age}`}>{x.name}</option>)}
                            </optgroup>
                          ))}
                        </select>
                      </label>
                    )}
                    {topicMode && subjLang && subjValue && (
                      <label className="wb-play-pick">
                        <span>{TOPIC_SRC[subjLang][2]}</span>
                        <select value={topicId} onChange={(e) => chooseSource(e.target.value ? `topic:${e.target.value}` : "topic")}>
                          <option value="">{TOPIC_SRC[subjLang][4]}</option>
                          {(subjAll.find((x) => `${x.key}|${x.age}` === subjValue)?.topics ?? []).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                        </select>
                      </label>
                    )}
                    {/* Words for the holiday that is on or near (2026-12-12, wave 2): one tap picks its topic. */}
                    {subjLang === "he" && isPaid && (tester || PREVIEW_LOCAL || WAVE2_OPEN) && (() => {
                      const hol = nextHoliday(new Date());
                      if (!hol || topicId === hol.topic) return null;
                      return <button type="button" className="wb-play-holiday" onClick={() => chooseSource(`topic:${hol.topic}`)}>{`מילים ל${hol.name}`}</button>;
                    })()}
                    {showLang && !(topicMode && subjLang) && (
                      <label className="wb-play-pick">
                        <span>{gc.language}</span>
                        <select value={activeWordLang} onChange={(e) => chooseWordLang(e.target.value)}>
                          {wordLangs.map((c) => <option key={c} value={c}>{langNameIn(c, lang)}</option>)}
                        </select>
                      </label>
                    )}
                    {showGrade && (
                      <label className="wb-play-pick">
                        <span>{gc.grade}</span>
                        <select value={pickedBand ?? ""} onChange={(e) => setPickedBand(isBand(e.target.value) ? e.target.value : null)}>
                          <option value="">{gc.allGrades}</option>
                          {BANDS.map((b) => <option key={b} value={b}>{bc.bands[b]}</option>)}
                        </select>
                      </label>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="wb-play-tabs" role="tablist" aria-label={v2(lang, "navPlay")}>
                  {[["all", allTopicsLabel(lang)] as [string, string], ...topics.map((s) => [s.id, tc[s.id][0]] as [string, string])].map(([v, label]) => (
                    <button key={v} type="button" role="tab" aria-selected={active === v} className={`wb-play-tab${active === v ? " is-on" : ""}`} onClick={() => pickTopic(v)}>{label}</button>
                  ))}
                </div>
                <div className="wb-play-bar">
                  {showSrc && (
                    <div className="wb-play-langs" role="radiogroup" aria-label={ml("playOn", lang)}>
                      <span className="wb-play-langs-label">{ml("playOn", lang)}</span>
                      {sources.map(([v, label]) => (
                        <button key={v} type="button" role="radio" aria-checked={srcOn(v)} className={`wb-play-lang${srcOn(v) ? " is-on" : ""}`} onClick={() => chooseSource(v)}>{label}</button>
                      ))}
                    </div>
                  )}
                  {showLang && (
                    <label className="wb-play-pick">
                      <span>{wordsInLabel(lang)}</span>
                      <select value={activeWordLang} onChange={(e) => chooseWordLang(e.target.value)}>
                        {wordLangs.map((c) => <option key={c} value={c}>{langNameIn(c, lang)}</option>)}
                      </select>
                    </label>
                  )}
                  {showGrade && (
                    <label className="wb-play-pick">
                      <span>{bc.showFor}</span>
                      <select value={pickedBand ?? ""} onChange={(e) => setPickedBand(isBand(e.target.value) ? e.target.value : null)}>
                        <option value="">{bc.all}</option>
                        {BANDS.map((b) => <option key={b} value={b}>{bc.bands[b]}</option>)}
                      </select>
                    </label>
                  )}
                  {/* Invent your learning game (Gadi 2026-11-12): subscribers tell us a game idea. A small chip, not a banner (Gadi 2026-11-26). */}
                  {isPaid && planReady && !present ? <GameIdea lang={lang} dir={dir} compact /> : null}
                </div>
              </>
            )}
          </div><div className="wb-play-sections">
            {goal ? (
              <>
                {section("path", gc.pathTitle(gc.goals[goal.id][0]), gc.pathSub, goal.path.map((id, i) => cardFor(id, i + 1)), 4)}
                {goal.more.length > 0 && section("more", gc.moreTitle, gc.moreSub, goal.more.map((id) => cardFor(id)), 4)}
              </>
            ) : (goalsOn ? topics : visible).map((s) => {
              const ids = topicIds(s);
              return section(s.id, tc[s.id][0], tc[s.id][1], ids.map((id) => cardFor(id)), goalsOn || active === "all" ? Math.min(ids.length, 4) : 4);
            })}
          </div>
          {/* Invent your learning game: at the foot of the page, out of the way of the choices (Gadi 2026-11-29). */}
          {goalsOn && isPaid && planReady && !present ? <div className="wb-play-idea-foot"><GameIdea lang={lang} dir={dir} compact /></div> : null}
          </>;
        })()}
      </main>

      <footer className="wb-home-footer">
        <Link href={href("/pricing")} className="gd-buy">{v2(lang, "navPricing")}</Link>
        <span className="gd-buy">·</span>
        <Link href={href("/privacy")}>{v2(lang, "footerPrivacy")}</Link>
        <span>·</span>
        <Link href={href("/terms")}>{v2(lang, "footerTerms")}</Link>
        <TokushohoLink separator />
      </footer>
    </div>
  );
}

/** "New" on the fortress tile until 2026-12-15 (checked once when the page loads). */
const FORT_IS_NEW = typeof Date !== "undefined" && new Date().getTime() < Date.UTC(2026, 11, 15);

/** The fortress tile at the top of Games (2026-11-15). */
/* The top of the games page sits on the same columns as the games below. */
/** A card title too long for its one line (10 of 39 in Zulu were cut with "…", night QA 2026-12-27) gets
 *  two lines, and its description two lines instead of three, so the band under the picture keeps its
 *  height. Measured on screen, so every script and width is covered. */
function LongTitleFit() {
  useEffect(() => {
    const run = () => {
      document.querySelectorAll<HTMLElement>(".wb-play-card.has-cover").forEach((card) => {
        const title = card.querySelector<HTMLElement>(".wb-play-card-title");
        if (!title) return;
        card.classList.remove("is-long-title");
        if (title.scrollWidth > title.clientWidth + 1) card.classList.add("is-long-title");
      });
    };
    run();
    const late = window.setTimeout(run, 400);
    window.addEventListener("resize", run);
    return () => { window.clearTimeout(late); window.removeEventListener("resize", run); };
  });
  return null;
}

/* The 60-second clock of the quiz: a small switch in the top corner of the game. It lived in PLAY_TOP_CSS,
   which only renders with the games menu, so inside the game the switch had no style (night QA 2026-12-27). */
const QUIZ_CLOCK_CSS = `
html body .wordbook .wb-quiz-clock { position: fixed; z-index: 70; top: calc(env(safe-area-inset-top, 0px) + 12px); left: 14px; display: inline-flex; align-items: center; gap: 5px; height: 44px; padding: 0 13px; border-radius: 999px; border: 0; background: #fffe; color: #14202b; font: inherit; font-size: 15px; font-weight: 800; box-shadow: 0 2px 8px #0003; cursor: pointer; }
html body .wordbook .wb-quiz-clock.is-on { background: #ffd23f; color: #6b4e00; }
`;

const PLAY_TOP_CSS = `
/* A title too long for one line: two lines, and the description two (LongTitleFit). */
.wordbook .wb-play-card.has-cover.is-long-title .wb-play-card-title { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; line-height: 1.2; font-size: 13.5px; }
.wordbook .wb-play-card.has-cover.is-long-title .wb-play-card-desc { -webkit-line-clamp: 2; }
.wb-play-top { display: grid; gap: 14px; margin: -12px 0 28px; }
/* The topic tabs: one row, swiped sideways on a phone. */
.wb-play-tabs { display: flex; gap: 8px; overflow-x: auto; padding: 2px 2px 4px; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
.wb-play-tabs::-webkit-scrollbar { display: none; }
@media (min-width: 700px) { .wb-play-tabs { flex-wrap: wrap; overflow: visible; } }
.wordbook .wb-play-tab { flex: none; min-height: 42px; padding: 9px 17px; border-radius: 999px; border: 1px solid rgba(15,111,108,.28); background: var(--surface, #fff); color: #0F6F6C; font: inherit; font-size: 15px; font-weight: 700; white-space: nowrap; cursor: pointer; }
.wordbook .wb-play-tab.is-on { background: #0F6F6C; border-color: #0F6F6C; color: #fff; }
.wordbook .wb-play-tab:focus-visible { outline: 3px solid #0EA5A5; outline-offset: 2px; }
html[data-theme] .wordbook .wb-play-tab:not(.is-on) { color: var(--ink, #172320); border-color: color-mix(in srgb, var(--ink, #172320) 28%, transparent); background: color-mix(in srgb, var(--surface, #fff) 70%, transparent); }
/* One small row of choices under the tabs. */
.wb-play-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; }
.wb-play-bar:empty { display: none; }
.wordbook .wb-play-pick { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: var(--wb-ink-soft); }
.wordbook .wb-play-pick select { max-width: 60vw; padding: 6px 10px; border-radius: 999px; border: 1px solid rgba(15,111,108,.25); background: var(--surface, #fff); color: #0F6F6C; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
html[data-theme] .wordbook .wb-play-pick { color: var(--ink-soft, #5C6B66); }
html[data-theme] .wordbook .wb-play-pick select { color: var(--ink, #172320); border-color: color-mix(in srgb, var(--ink, #172320) 28%, transparent); background: var(--surface, #fff); }
.wb-play-bar .gi-banner { margin-inline-start: auto; }
/* The goals (2026-11-29): one compact row of answers to one question. */
.wordbook .wb-goal-q { margin: 0; font-size: 22px; font-weight: 800; line-height: 1.25; color: var(--wb-ink); }
html[data-theme] .wordbook .wb-goal-q { color: var(--ink, #172320); }
.wb-goals { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
@media (min-width: 900px) { .wb-goals { grid-template-columns: repeat(var(--wb-goal-n, 6), minmax(0, 1fr)); gap: 10px; } }
.wordbook .wb-goal { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-height: 78px; padding: 8px 4px; border-radius: 16px; border: 2px solid rgba(15,111,108,.22); background: var(--surface, #fff); color: var(--wb-ink); font: inherit; text-align: center; cursor: pointer; }
.wordbook .wb-goal img { width: 34px; height: 34px; object-fit: contain; flex: none; }
.wordbook .wb-goal b { font-size: 13.5px; font-weight: 700; line-height: 1.2; min-width: 0; }
@media (min-width: 900px) { .wordbook .wb-goal { min-height: 76px; } .wordbook .wb-goal img { width: 36px; height: 36px; } .wordbook .wb-goal b { font-size: 14.5px; } }
.wordbook .wb-goal:hover { border-color: #0F6F6C; }
.wordbook .wb-goal:focus-visible { outline: 3px solid #0EA5A5; outline-offset: 2px; }
.wordbook .wb-goal.is-on { background: #0F6F6C; border-color: #0F6F6C; color: #fff; box-shadow: 0 6px 18px rgba(20,60,58,.16); }
html[data-theme] .wordbook .wb-goal:not(.is-on) { color: var(--ink, #172320); border-color: color-mix(in srgb, var(--ink, #172320) 24%, transparent); }
.wordbook .wb-goal-says { margin: -4px 2px 0; font-size: 15px; line-height: 1.45; color: var(--wb-ink-soft); }
html[data-theme] .wordbook .wb-goal-says { color: var(--ink-soft, #5C6B66); }
/* The words the games use: one quiet box, three choices of the same shape. */
.wb-play-box { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 22px; padding: 10px 16px; border-radius: 14px; background: rgba(15,111,108,.09); }
.wordbook .wb-play-box-title { font-size: 14.5px; font-weight: 700; color: #0F6F6C; }
.wordbook .wb-play-box .wb-play-pick { font-size: 14px; }
.wordbook .wb-play-holiday { font: inherit; font-size: 14px; font-weight: 700; padding: 6px 14px; border-radius: 999px; border: 1.5px solid #0a7472; background: transparent; color: #0a7472; cursor: pointer; }
.wordbook .wb-play-box .wb-play-pick select { font-size: 14px; width: auto; min-width: 0; max-width: min(64vw, 300px); }
html[data-theme] .wordbook .wb-play-box-title { color: var(--ink, #172320); }
/* Computer: the title and its choosers in ONE row, the choosers sharing the width evenly, so nothing drops to a second line (Gadi 2026-12-07). */
@media (min-width: 900px) {
  .wb-play-box { display: grid; grid-template-columns: max-content; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 0 18px; padding: 10px 18px; }
  .wordbook .wb-play-box .wb-play-pick { display: flex; min-width: 0; gap: 8px; }
  .wordbook .wb-play-box .wb-play-pick span { flex: none; }
  .wordbook .wb-play-box .wb-play-pick select { flex: 1; width: 100%; max-width: none; min-width: 0; text-overflow: ellipsis; }
}
/* Phone: the name above its field, so the fields sit side by side and line up on one edge when they wrap (Gadi 2026-11-29). */
@media (max-width: 599px) { .wordbook .wb-play-box-title { flex-basis: 100%; } .wb-play-box { gap: 8px 12px; align-items: center; } .wordbook .wb-play-box .wb-play-pick { flex-direction: row; align-items: center; gap: 5px; font-size: 12.5px; min-width: 0; } .wordbook .wb-play-box .wb-play-pick select { font-size: 13.5px; padding: 6px 8px; max-width: 40vw; text-overflow: ellipsis; } }
/* On a phone each name sits beside its chooser, and the two choosers share one line (Gadi 2026-12-06). */
/* A step of the path, on the corner of the card. */
.wordbook .wb-play-grid li { position: relative; }
.wordbook .wb-play-step { position: absolute; z-index: 2; top: 10px; inset-inline-start: 10px; padding: 2px 11px; border-radius: 999px; background: #ffd34d; color: #3b2a00; font-size: 13px; font-weight: 800; line-height: 1.5; box-shadow: 0 2px 6px rgba(0,0,0,.2); pointer-events: none; }
/* Played today: a green tick on the corner of the picture. */
.wordbook .wb-play-done { position: absolute; z-index: 3; top: 10px; inset-inline-end: 10px; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: #16a34a; color: #fff; font-size: 16px; font-weight: 800; box-shadow: 0 2px 6px rgba(0,0,0,.25); pointer-events: none; }
.wordbook .wb-play-grid li:has(.wb-fort-mine) .wb-play-done { inset-inline-end: auto; inset-inline-start: 10px; }
/* The fortress as a game card: its picture is drawn here, not a photo. */
.wordbook .wb-fort-mine { position: absolute; z-index: 2; top: 10px; inset-inline-end: 10px; padding: 3px 11px; border-radius: 999px; background: rgba(255,255,255,.92); color: #0a5c5a; font-size: 12.5px; font-weight: 700; text-decoration: none; box-shadow: 0 2px 6px rgba(0,0,0,.2); }
.wordbook .wb-fort-mine:hover { background: #fff; }
.wb-play-idea-foot { display: flex; justify-content: center; margin: 34px 0 0; }
/* A topic: its name, and under it what is learnt there. */
.wordbook .wb-play-sections > .wb-play-section > .wb-play-topic-head { grid-column: 1 / -1; margin: 0 0 12px; padding-inline-start: 4px; }
.wordbook .wb-play-topic-title { margin: 0 0 2px; font-size: 21px; font-weight: 800; line-height: 1.25; color: var(--wb-ink); }
.wordbook .wb-play-topic-sub { margin: 0; font-size: 14.5px; line-height: 1.45; color: var(--wb-ink-soft); }
html[data-theme] .wordbook .wb-play-topic-title { color: var(--ink, #172320); }
html[data-theme] .wordbook .wb-play-topic-sub { color: var(--ink-soft, #5C6B66); }
`;

