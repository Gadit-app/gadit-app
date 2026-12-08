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
  whatIs: "For learning centers, where every learner studies at their own pace. A learner meets a word they do not understand and types it into Gadit on a tablet. They get a clear definition at their level, a picture, examples and where the word comes from. Then they go back to their work.",
  heroPoints: ["Learners join with a class code, no accounts", "Works on any tablet or computer", "Explanations in more than 40 languages"],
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
    { t: "The learner taps their name", b: "The class link is open on the tablet or the computer. No account and no password.", img: "tab-join" },
    { t: "They type the word", b: "Any word from the page they are studying. They can also add the sentence, to get the one definition that fits.", img: "tab-home" },
    { t: "They read, and go back to their work", b: "A simple definition and examples. They can hear the word read aloud and see where it comes from.", img: "tab-student" },
  ],
  prep: {
    kicker: "For the staff",
    title: "Nothing to prepare, and no one to train",
    body: "A learner types a word and reads. The teacher does not stop to explain every word, and has more time for the learners who need help.",
  },
  tools: [
    {
      kicker: "A picture for the word",
      title: "Every definition comes with a picture",
      body: "On the learning center's account, every definition has an Image button. One tap, and the learner sees a picture made for that definition. A word with several definitions gets a picture for each one.",
      points: ["A picture for each definition", "A simpler explanation for younger learners", "A short quiz on the word"],
      img: "tab-picture",
    },
    {
      kicker: "The class notebook",
      title: "Every word a learner looks up is saved",
      body: "Each word goes into the class notebook with the learner's name and the date. A learner can go back to their words, and you can see the words of one learner or of the whole class.",
      points: ["Every learner's words in one place", "Filter by learner", "Nothing to write down by hand"],
      img: "tab-notebook",
    },
    {
      kicker: "Word games",
      title: "Ten short games, one tap from every word",
      body: "When a learner finishes their work, the words stay with them. Short games on definitions, word parts, idioms and the origin of words.",
      points: ["Ten games on the class page", "No ads", "A class word count with goals"],
      img: "tab-games",
    },
    {
      kicker: "In the home language too",
      title: "A learner who thinks in another language reads it in their own",
      body: "The word stays in the language of the material. The full explanation and the examples are in the learner's home language.",
      points: ["A full explanation, not a translated word", "More than 40 languages, including all 11 official languages of South Africa", "For newcomers and for every learner who struggles with the language"],
      img: "tab-lang",
    },
    {
      kicker: "For the principal and the staff",
      title: "See which words every class is looking up",
      body: "The learning center dashboard is built from the learners' lookups. You see how many words each class looked up and the words they got stuck on.",
      points: ["Every class on one screen", "The words learners got stuck on", "The languages learners read in"],
      img: "overview",
    },
  ],
  whoBody: "The Gadit team has taught more than 15,000 learners over 15 years. We built Gadit so that every learner understands every word they read.",
  trialItems: [
    "14 days, with every tool and every class.",
    "A card is required, and the first charge comes only after the 14 days.",
    "Cancel before the trial ends and you pay nothing.",
    "Setup takes a few minutes: create your classes and open the class link on the tablets.",
  ],
  safeTitle: "Safe for a learning center from day one",
  upTo: "Up to {students} learners",
  includes: [
    "Classes and class codes for your learners",
    "A definition at the learner's level, with a picture, examples and the word's origin",
    "A class notebook, word games and class goals",
    "The learning center dashboard",
    "Explanations in more than 40 languages",
    "549 CAPS units for grades 4 to 9, for learning centers in South Africa",
  ],
  larger: "More than 1,000 learners, or a group of learning centers?\nWe will be glad to prepare a tailored offer.",
  faq: [
    { q: "What does a learner need?", a: "A tablet or a computer with a browser.\nThere is nothing to install.\nThe learner opens the class link and types a word." },
    { q: "Do learners need accounts or email addresses?", a: "No.\nLearners join with the class code and give no personal details." },
    { q: "Is it safe to leave a learner alone with it?", a: "Yes.\nThere are no ads, and no content that is not suitable for children.\nThe class page has the search, the class notebook and the word games." },
    { q: "How are learners counted?", a: "By the number of learners who use Gadit in your learning center.\nYou can move to a bigger plan at any time." },
    { q: "What happens at the end of the trial?", a: "If you do not cancel, the plan you chose starts and the card is charged.\nCancel before the 14 days end and you pay nothing." },
    { q: "Which home languages are there?", a: "The explanation is available in more than 40 languages, among them English, Afrikaans, isiZulu, isiXhosa, Sesotho, Arabic, French, Spanish and Portuguese." },
    { q: "Is it a translation?", a: "No.\nGadit explains words.\nFor every word it gives the definition, examples, a picture and the word's origin.\nA learner can read the same explanation in their home language, and the word itself stays at the center." },
    { q: "Can learners keep going at home?", a: "Yes.\nParents can open Gadit Family, and the child keeps going at home with Kids Mode, a personal notebook and practice.\nIt is a separate plan for parents, not part of the learning center's plan." },
  ],
  finalTitle: "The next word a learner gets stuck on can take seconds",
  finalBody: "Setup takes a few minutes.\nNothing to install, no IT team, and no learner accounts.",
};

export default enSelfPaced;
