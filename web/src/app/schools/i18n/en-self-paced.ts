import type { SchCopy } from "./types";
import en from "./en";

/** English Schools page for schools where every learner studies alone, at
 *  their own pace (Gadi 2026-12-02: Greenwarth and TLC work this way; no
 *  teacher projects on a board, the children look words up on tablets).
 *  Same page and prices as the international one; only what such a school
 *  uses: the learner's own lookup with a class code, the class notebook and
 *  games, the home language, the dashboard. Wording awaits Gadi's approval;
 *  the page is not linked from anywhere and is not indexed. */
const enSelfPaced: SchCopy = {
  ...en,
  h1: "Learners look up any word on their own, and keep studying",
  whatIs: "For schools where every learner studies at their own pace. A learner meets a word they do not understand and types it into Gadit on a tablet. They get a clear definition at their level, a picture, examples and where the word comes from. Then they go back to their work.",
  heroPoints: ["Learners join with a class code, no accounts", "Works on any tablet, phone or computer", "Explanations in more than 40 languages"],
  pain: {
    title: "Why does a learner get stuck in the middle of a page?",
    lead: "There is a word on the page that they do not understand.",
    paras: [
      "When a learner studies alone, every word they skip stays with them. They read on, but they understand less of what they read.",
      "A paper dictionary takes time, and its definitions often use more words the learner does not know. A search engine gives ten answers and many distractions.",
      "So many learners guess and move on, and the gap grows from page to page.",
    ],
    reframe: "Gadit gives the learner one clear answer in seconds, and they go back to their work.",
  },
  howTitle: "Three steps, from a word to understanding",
  steps: [
    { t: "The learner types the word", b: "On a tablet, a phone or a computer, with the class code. No account and no password. They get a definition at their level, with a picture and examples.", img: "student", phone: true },
    { t: "They can read it in their home language too", b: "A learner who thinks in another language reads the full explanation in their own language, and the word itself stays at the center.", img: "student-lang", phone: true },
    { t: "You see which words were looked up", b: "The school dashboard is built from the learners' lookups. You see how many words each class looked up and the words they got stuck on.", img: "overview" },
  ],
  prep: {
    kicker: "For the staff",
    title: "Nothing to prepare, and no one to train",
    body: "A learner types a word and reads. Every word goes into the class notebook, and the word games are built from the class's own words. The teacher has more time for the learners who need help.",
  },
  tools: [],
  whoBody: "The Gadit team has taught more than 15,000 learners over 15 years. We built Gadit so that every learner understands every word they read.",
  trialItems: [
    "14 days, with every tool and every class.",
    "A card is required, and the first charge comes only after the 14 days.",
    "Cancel before the trial ends and you pay nothing.",
    "Setup takes a few minutes: create your classes and open the class link on the tablets.",
  ],
  upTo: "Up to {students} learners",
  includes: [
    "Classes and class codes for your learners",
    "A definition at the learner's level, with a picture, examples and the word's origin",
    "A class notebook, word games and class goals",
    "The school dashboard",
    "Explanations in more than 40 languages",
    "549 CAPS units for grades 4 to 9, for schools in South Africa",
  ],
  larger: "More than 1,000 learners, or a group of schools?\nWe will be glad to prepare a tailored offer.",
  faq: [
    { q: "What does a learner need?", a: "A tablet, a phone or a computer with a browser.\nThere is nothing to install.\nThe learner opens the class link and types a word." },
    { q: "Do learners need accounts or email addresses?", a: "No.\nLearners join with the class code and give no personal details." },
    { q: "Is it safe to leave a learner alone with it?", a: "Yes.\nThere are no ads, and no content that is not suitable for children.\nThe class page has the search, the class notebook and word games built from the class's own words." },
    { q: "How are learners counted?", a: "By the number of learners who use Gadit in your school.\nYou can move to a bigger plan at any time." },
    { q: "What happens at the end of the trial?", a: "If you do not cancel, the plan you chose starts and the card is charged.\nCancel before the 14 days end and you pay nothing." },
    { q: "Which home languages are there?", a: "The explanation is available in more than 40 languages, among them English, Afrikaans, isiZulu, isiXhosa, Sesotho, Arabic, French, Spanish and Portuguese." },
    { q: "Is it a translation?", a: "No.\nGadit explains words.\nFor every word it gives the meaning, examples, a picture and the word's origin.\nA learner can read the same explanation in their home language, and the word itself stays at the center." },
    { q: "Can learners keep going at home?", a: "Yes.\nParents can open Gadit Family, and the child keeps going at home with Kids Mode, a personal notebook and practice.\nIt is a separate plan for parents, not part of the school's plan." },
  ],
  finalTitle: "The next word a learner gets stuck on can take seconds",
  finalBody: "Setup takes a few minutes.\nNothing to install, no IT team, and no learner accounts.",
};

export default enSelfPaced;
