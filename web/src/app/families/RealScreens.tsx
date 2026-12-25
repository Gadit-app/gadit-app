"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/**
 * Real app screens for the Families landing page (Gadi 2026-09-28, after the
 * Yooniz landing): instead of illustrations, every step and every tool is
 * shown on the actual Gadit screen. Screens are captured from a seeded demo
 * family (mom מיכל, kids נועה 9 and איתי 11) at phone size and live in
 * public/fam/screens/{lang}/{name}.webp. he + en for now; other languages
 * keep the previous illustrated sections until their screens are captured.
 */

export type RealStep = { t: string; b: string; img: string; /** Small line under the title (Gadi 2026-10-19). */ s?: string };
export type RealTool = { kicker: string; title: string; body: string; points: string[]; img: string; img2?: string; /** Shown after the games band instead of before it. */ afterGames?: boolean };
/** The Homework showcase (Gadi 2026-10-12): one deep-teal band with the three
 *  homework paths, in the order the child meets them. */
export type RealHomework = { kicker: string; title: string; body: string; cards: { icon: string; t: string; b: string }[]; points: string[]; img: string; img2: string };
export type RealCopy = {
  /** Short proof points under the hero CTA (replace the old trust line + bar). */
  heroPoints: string[];
  /** Credibility pill above the H1 (Yooniz-style hero). */
  credPill: string;
  /** Phone, tablet, computer under the hero text, like Yooniz (Gadi 2026-10-19). */
  devices?: [string, string, string];
  /** Kept in the language files; no longer shown in the hero (Gadi 2026-10-19). */
  ctaNote?: string;
  /** Immigrant families section (council 2026-10-08). */
  olim?: { kicker: string; title: string; body: string };
  /** Small label + benefit heading for the cards and the safety sections (Gadi 2026-10-19). */
  cardsKicker?: string;
  cardsTitle?: string;
  safeKicker?: string;
  safeTitle?: string;
  /** Secondary hero button that scrolls to "how it works". */
  howCta: string;
  /** Header start button label. */
  topCta: string;
  /** The pain section, in Gadi's own words (2026-09-28). */
  pain: { title: string; lead: string; paras: string[]; strong: string; reframe: string };
  howKicker: string;
  howTitle: string;
  steps: RealStep[];
  dash: RealTool;
  tools: RealTool[];
  homework?: RealHomework;
  /** Games and sibling duels, on a warm band (Gadi 2026-10-12). */
  games?: RealTool;
  /** What a parent sees on the phone: Gadit notifications on the lock screen (Gadi 2026-11-02). */
  dashNotes?: { time: string; date: string; items: { t: string; b: string; when: string }[] };
  /** A computer playing a real game, how to play, and the games themselves (Gadi 2026-11-02). */
  gamesShow?: { video: string; poster: string; videoLabel: string; steps: string[]; cardsTitle: string; cards: { img: string; t: string }[] };
  shotAlt: string;
};

export const REAL_COPY: Record<string, RealCopy> = {
  he: {
    heroPoints: ["עד 5 ילדים", "תמונה לכל הגדרה", "לוח בקרה להורה"],
    devices: ["במחשב", "בטאבלט", "בטלפון"],
    cardsKicker: "מילון חזותי וחכם שבונה אוצר מילים",
    cardsTitle: "כל מילה מוסברת בגובה העיניים של הילד",
    safeKicker: "בטיחות",
    safeTitle: "מקום בטוח לילד בלי פרסומות ובלי צ'אט פתוח",
    credPill: "הצוות של Gadit לימד מעל 15,000 לומדים ב-15 שנים",
    olim: {
      kicker: "הסבר בשפת הבית",
      title: "הילד מבין כל מילה גם כשאתם לא יודעים להסביר אותה בעברית",
      body: "Gadit מסביר לילד כל מילה בעברית פשוטה, עם תמונה ודוגמאות. את ההסבר אפשר לקבל גם בשפה שמדברים אצלכם בבית. כך הילד מבין לבד, ואתם רואים בלוח ההורה מה הוא למד.",
    },
    howCta: "איך זה עובד",
    topCta: "התחילו עכשיו",
    pain: {
      title: "למה שיעורי הבית נמרחים?",
      lead: "נועה יודעת לקרוא. היא פשוט לא מבינה חלק מהמילים בחומר.",
      paras: [
        "בכל דף בספר יש מילים שהיא לא מכירה, או מכירה רק בערך. היא לא שואלת, מנחשת וממשיכה.",
        "וכשחסרות מילים, חסרה ההבנה של כל הנושא: בחשבון, במדעים ובהיסטוריה.",
        "ואתם? שוב יושבים לידה, מסבירים מילה אחרי מילה.",
      ],
      strong: "חסרות לה מילים. וזה נוגע בהרבה יותר מציון: ילד שלא מבין מתחיל להאמין שהוא פשוט לא טוב בזה.",
      reframe: "Gadit מסביר לה כל מילה במילים פשוטות ועם תמונה. בלי לקרוא לכם ובלי לנחש.",
    },
    howKicker: "איך זה עובד",
    howTitle: "חמישה צעדים ואוצר המילים מתחיל לגדול",
    shotAlt: "מסך אמיתי מתוך Gadit",
    steps: [
      { t: "מוסיפים את\nבני המשפחה", s: "ההורה השני ועד 5 ילדים", b: "לכל ילד שם, גיל וצבע. זה לוקח פחות מדקה. עד 5 ילדים וגם ההורה השני.", img: "add" },
      { t: "מחברים את\nהמכשירים", s: "מחשב, טאבלט או טלפון", b: "הילד נכנס מהמחשב, מהטאבלט או מהטלפון שלו עם קוד QR או קוד בן 6 ספרות, בלי סיסמה. אין לו מכשיר משלו? יש מסך משותף לילדים.", img: "pair" },
      { t: "הילדים מתחילים\nלהבין", s: "פירושים, דוגמאות ותמונות", b: "כל מילה מוסברת בשפה של ילדים עם תמונה לכל הגדרה, דוגמאות ומקור המילה.", img: "word" },
      { t: "מתרגלים עד שהמילה\nנכנסת לזיכרון", s: "משחקי מילים ותרגולים", b: "משחקים וחידונים שנבנים מהמילים שהילד עצמו חיפש.", img: "play" },
      { t: "כל מילה\nנשמרת", s: "אוצר המילים גדל מיום ליום", b: "בלי ללחוץ על כלום. המחברת גדלה מילה אחרי מילה עם רצף ימים ויעד שבועי.", img: "notebook" },
    ],
    dash: {
      kicker: "לוח בקרה להורים",
      title: "רואים בדיוק אילו מילים הילד כבר מבין",
      body: "בלוח ההורה רואים את כל הילדים במסך אחד: כמה מילים יש במחברת של כל אחד, כמה נוספו השבוע, רצף הימים והמילים האחרונות שחיפש.",
      points: ["כל הילדים במבט אחד", "מילים חדשות השבוע", "התראה על כל מה שהילד סיים: מילים, משחקים ושיעורי בית", "מיד או בסיכום יומי ואתם בוחרים על מה"],
      img: "dashboard",
      img2: "alerts",
    },
    tools: [
      {
        kicker: "לימוד שפות · תגיד את זה",
        title: "לומדים לדבר בשפה חדשה בקלות",
        body: "כותבים משפט ובוחרים את השפה שלומדים. Gadit מקריא אותו בקול. הילד אומר אותו בעצמו ומקבל כוכבים כשהוא אומר נכון.",
        points: ["שומעים איך אומרים", "אומרים בעצמם ומקבלים כוכבים", "הודעה להורה"],
        img: "say",
      },
      {
        kicker: "קריאה עצמאית",
        title: "קוראים ספר לבד וכל מילה קשה נפתחת בלחיצה",
        body: "ספר, סיפור או כתבה: מצלמים את הדף ו-Gadit מסמן את המילים הקשות. לוחצים על מילה ומקבלים הסבר בלי לעזוב את הספר. ככה הילד ממשיך לקרוא לבד עד הסוף.",
        points: ["צילום דף ישר מהמצלמה", "לחיצה על כל מילה", "הסבר של משפט שלם"],
        img: "read",
        img2: "read-word",
        afterGames: true,
      },
    ],
    homework: {
      kicker: "עזרה בשיעורי הבית",
      title: "מצלמים את הטקסט של שיעורי הבית\nו-Gadit עוזר לילד להבין אותו",
      body: "מצלמים, מעלים או מדביקים את דף שיעורי הבית. Gadit מזהה אם זו רשימת מילים או טקסט לקריאה או חומר למבחן. הילד רואה בדיוק מה צריך להכין ומתחיל בלחיצה.",
      cards: [
        { icon: "🌍", t: "לומדים מילים", b: "הכתבה בכל שפה וגם בעברית. משחק \"הקשיבו ובחרו\" לקטנים. שיעורים באנגלית צעד אחר צעד. נושאים מוכנים ליסודי ולחטיבת הביניים." },
        { icon: "📖", t: "קוראים טקסט", b: "מצלמים דף מהספר ולוחצים על כל מילה. מילה שלא ברורה מקבלת הסבר ותמונה." },
        { icon: "📝", t: "מתכוננים למבחן", b: "מבחן או הכתבה? מוסיפים את המילים ומתרגלים עד היום עצמו. מילה שטעו בה חוזרת עד שהיא נכונה." },
      ],
      points: ["צילום, העלאה או הדבקה", "מה צריך להכין בכרטיס אחד", "הודעה להורה כשמסיימים"],
      img: "homework",
      img2: "homework-learn",
    },
    games: {
      kicker: "משחקים ותרגול",
      title: "המילים נשארות בזיכרון כי משחקים בהן",
      body: "כל משחק נבנה מהמילים שהילד עצמו חיפש. משחקים במחשב, בטאבלט או בטלפון. אפשר לשחק דו-קרב מול אח או אחות, ואתם מקבלים הודעה מי ניצח.",
      points: ["יעד שבועי ורצף ימים", "דו-קרב בין אחים או נגד רובוט המילים", "הודעה להורה עם התוצאה"],
      img: "duel",
      img2: "play",
    },
    dashNotes: {
      time: "16:42",
      date: "יום שלישי, 3 בנובמבר",
      items: [
        { t: "נועה חיפשה מילה חדשה", b: "הרפתקה · נשמרה במחברת שלה", when: "עכשיו" },
        { t: "איתי סיים דו-קרב מילים", b: "8 מתוך 10 נכון מול נועה", when: "לפני 12 דק׳" },
        { t: "נועה סיימה תרגול הכתבה", b: "9 מתוך 10 נכון · 3 מילים חדשות", when: "לפני שעה" },
      ],
    },
    gamesShow: {
      video: "/fam/video/worlds-he.mp4",
      poster: "/fam/video/worlds-he-poster.webp",
      videoLabel: "סרטון: משחק בעולמות המילים על מחשב",
      steps: ["בוחרים בכל דלת את האות הבאה במילה", "מאייתים את המילה בשער", "המילה עוברת לגור בעולם של הילד"],
      cardsTitle: "חלק מהמשחקים שמחכים לילדים",
      cards: [
        { img: "/worlds/jungle/clearing.webp?v=3", t: "עולמות המילים" },
        { img: "/catch/coaster/jungle/card.webp", t: "רכבת הרים" },
        { img: "/catch/fair/cans/card.webp", t: "לונה פארק" },
        { img: "/catch/fireflies/cover.webp", t: "גחליליות האותיות" },
        { img: "/play/duel.webp", t: "דו-קרב מילים" },
        { img: "/play/context.webp", t: "בלש ההקשר" },
        { img: "/play/twin.webp", t: "מלכודת תאומים" },
        { img: "/play/memory.webp", t: "זיכרון" },
      ],
    },
  },
  en: {
    heroPoints: ["Up to 5 children", "A picture for every definition", "30+ interface languages"],
    credPill: "15 years of experience with more than 15,000 parents and students",
    howCta: "How it works",
    topCta: "Start now",
    pain: {
      title: "Why does homework drag on?",
      lead: "They know the material. They just didn't understand the question.",
      paras: [
        "Sometimes what stops them is one word. A word they don't know, or only sort of know. They don't ask, they guess and move on. And so, in math, science or history, they answer wrong on material they actually know.",
        "And you? Sitting next to them again, explaining word after word, trying to work out what exactly isn't clear.",
      ],
      strong: "They're missing words. And it touches far more than a grade: a child who doesn't understand starts to believe they're just not good at this.",
      reframe: "Gadit explains every word in a second, in simple words and with a picture. Without calling you over, and without guessing.",
    },
    howKicker: "How it works",
    howTitle: "Five steps, and the vocabulary starts to grow",
    shotAlt: "A real Gadit screen",
    steps: [
      { t: "Add your family members", b: "Each child with a name, age and color, in under a minute. Up to 5 children, plus the other parent.", img: "add" },
      { t: "Connect your children's devices", b: "Your child signs in on their own phone or tablet with a QR code or a 6-digit code, no password. No device of their own? There's a shared kids screen.", img: "pair" },
      { t: "Your child looks up a word", b: "Every word is explained in kids' language, with a picture for every definition, examples and the word's origin.", img: "word" },
      { t: "Every word is saved to their notebook", b: "Without tapping anything. The notebook grows word by word, with a day streak and a weekly goal.", img: "notebook" },
      { t: "Practice until the word stays", b: "Games and quizzes built from the words your child looked up.", img: "play" },
    ],
    dash: {
      kicker: "Full transparency for parents",
      title: "Watch the vocabulary grow, word by word",
      body: "The parent board shows all your children on one screen: how many words are in each notebook, how many were added this week, the day streak and the latest words they looked up.",
      points: ["All your children at a glance", "New words this week", "An alert when your child looks up a word, instantly or as a daily summary"],
      img: "dashboard",
      img2: "alerts",
    },
    tools: [
      {
        kicker: "Every Word",
        title: "Photograph a page, and understand every word on it",
        body: "Photograph or paste a text, and Gadit opens it so you can tap any word and get its definition. Hard words are highlighted, and a word you've opened turns green.",
        points: ["Photograph a page with the camera", "Tap any word", "Understand a whole sentence"],
        img: "read",
        img2: "read-word",
      },
      {
        kicker: "Spelling practice",
        title: "Get ready for the school dictation",
        body: "Paste the teacher's word list, and Gadit reads each word out loud. Your child writes it, gets an answer right away, and a missed word comes back until it's right.",
        points: ["Read out loud, like in class", "Exact spelling check", "A message to the parent when done"],
        img: "spell-set",
      },
      {
        kicker: "Say it",
        title: "Hear a sentence, then say it yourself",
        body: "Type a sentence and choose the language you're learning. Gadit shows how to say it and reads it out loud, then your child says it and gets stars for pronunciation.",
        points: ["Read out loud", "Pronunciation practice with a score", "A message to the parent"],
        img: "say",
      },
      {
        kicker: "The definition from the sentence",
        title: "One word, the right definition",
        body: "Many words have more than one definition. Type the sentence the word appeared in, and Gadit picks the definition that fits it exactly.",
        points: ["One precise definition", "Works in any language"],
        img: "context",
      },
    ],
  },
};

/** Landing copy rule (Gadi 2026-09-28): a new sentence never continues on
 *  the same line. Each sentence (and a clause after a colon) gets its own line.
 *  A "\n" in the copy forces a break inside a sentence (Gadi 2026-10-19). */
export function Lines({ text }: { text: string }) {
  // Also the sentence marks of other scripts (2026-10-17): 。！？ (CJK, no space after),
  // । ॥ (Devanagari, Bengali), ። ፧ (Ethiopic), ؟ (Arabic, Persian).
  const parts = text.split(/(?<=[.?!:؟।॥።፧])\s+|(?<=[。！？])|\n/).filter((t) => t.trim());
  return (
    <>
      {parts.map((t, i) => (
        <span key={i} style={{ display: "block" }}>{t}</span>
      ))}
    </>
  );
}

/** Languages that have computer + tablet screens (Gadi 2026-11-02: many children
 *  use a computer or a tablet, not a phone). Others keep the phone shots. */
export const DESK_SHOT_LANGS = new Set(["he", "en", "ar", "ru", "es", "fr", "pt", "de", "zu", "sw"]);

/** A laptop with a real Gadit screen (2560x1600 capture of a 1280x800 window). */
export function LaptopShot({ lang, name, alt, priority = false }: { lang: string; name: string; alt: string; priority?: boolean }) {
  return (
    <div className="fam-laptop">
      <div className="fam-laptop-lid">
        <div className="fam-laptop-screen">
          <Image src={`/fam/screens/${lang}/desk-${name}.webp`} alt={alt} width={1600} height={1000} sizes="(max-width: 760px) 92vw, 640px" priority={priority} />
        </div>
      </div>
      <div className="fam-laptop-base" aria-hidden />
    </div>
  );
}

/** A tablet standing upright with a real Gadit screen (820x1180 window). */
export function TabletShot({ lang, name, alt, priority = false, land = false }: { lang: string; name: string; alt: string; priority?: boolean; /** Turned on its side (the top of a 820x1180 capture). */ land?: boolean }) {
  return (
    <div className={land ? "fam-tablet is-land" : "fam-tablet"}>
      <div className="fam-tablet-screen">
        <Image src={`/fam/screens/${lang}/${land ? "tabl" : "tab"}-${name}.webp`} alt={alt} width={land ? 1640 : 820} height={land ? 1320 : 1180} sizes={land ? "(max-width: 760px) 92vw, 560px" : "(max-width: 760px) 60vw, 340px"} priority={priority} />
      </div>
    </div>
  );
}

/** Screens captured at tablet size (public/fam/screens/<lang>/tab-<name>.webp). */
const TAB_SCREENS = new Set(["notebook", "word", "play", "family"]);

/** The tablet when this language has that screen at tablet size, the phone otherwise. */
export function DeviceShot({ lang, name, alt, priority = false }: { lang: string; name: string; alt: string; priority?: boolean }) {
  return DESK_SHOT_LANGS.has(lang) && TAB_SCREENS.has(name)
    ? <TabletShot lang={lang} name={name} alt={alt} priority={priority} />
    : <PhoneShot lang={lang} name={name} alt={alt} priority={priority} />;
}

/** A phone lock screen with Gadit notifications to the parent. */
export function PhoneNotes({ notes }: { notes: NonNullable<RealCopy["dashNotes"]> }) {
  return (
    <div className="fam-phone fam-phone-notes" role="img" aria-label={notes.items.map((n) => n.t).join(". ")}>
      <div className="fam-phone-screen">
        <div className="fam-notes-wall">
          <div className="fam-notes-time">{notes.time}</div>
          <div className="fam-notes-date">{notes.date}</div>
          <ul className="fam-notes-list">
            {notes.items.map((n, i) => (
              <li key={i} className="fam-note">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/icon-192.png" alt="" width={40} height={40} className="fam-note-icon" loading="lazy" decoding="async" />
                <div className="fam-note-text">
                  <div className="fam-note-head"><b>Gadit</b><span>{n.when}</span></div>
                  <div className="fam-note-t">{n.t}</div>
                  <div className="fam-note-b">{n.b}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** A laptop playing a short silent clip of a real game; it plays only while on screen. */
export function LaptopVideo({ src, poster, label }: { src: string; poster: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  // The poster (81KB) loads only when the clip gets near the screen: it used
  // to compete with the hero images on a phone (Gadi 2026-11-18, speed).
  const [near, setNear] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v || typeof IntersectionObserver === "undefined") return;
    const soon = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setNear(true); soon.disconnect(); }
    }, { rootMargin: "800px 0px" });
    soon.observe(v);
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { v.preload = "auto"; void v.play().catch(() => undefined); } else v.pause();
    }, { threshold: 0.35 });
    io.observe(v);
    return () => { io.disconnect(); soon.disconnect(); };
  }, []);
  return (
    <div className="fam-laptop">
      <div className="fam-laptop-lid">
        <div className="fam-laptop-screen">
          <video ref={ref} src={src} poster={near ? poster : undefined} muted loop playsInline preload="none" aria-label={label} />
        </div>
      </div>
      <div className="fam-laptop-base" aria-hidden />
    </div>
  );
}

export function PhoneShot({ lang, name, alt, priority = false }: { lang: string; name: string; alt: string; priority?: boolean }) {
  return (
    <div className="fam-phone">
      <div className="fam-phone-screen">
        <Image
          src={`/fam/screens/${lang}/${name}.webp`}
          alt={alt}
          width={780}
          height={1688}
          sizes="(max-width: 760px) 70vw, 300px"
          priority={priority}
        />
      </div>
    </div>
  );
}

export const REAL_CSS = `
.fam-phone {
  width: 100%;
  max-width: 290px;
  margin: 0 auto;
  background: linear-gradient(160deg, #262a30, #101316);
  /* thin bezel and corners in proportion (Gadi 2026-11-02: like a real phone) */
  border-radius: 14% / 6.6%;
  padding: 0;
  container-type: inline-size;
  box-shadow: inset 0 0 0 1px #3a4047, 0 24px 56px rgba(11,18,32,0.22), 0 6px 16px rgba(11,18,32,0.12);
}
.fam-phone-screen { margin: 3.4cqw; border-radius: 11.5% / 5.4%; overflow: hidden; line-height: 0; background: #F2F6F4; aspect-ratio: 390 / 844; }
/* The games band: a computer playing a real game (Gadi 2026-11-02). */
.fam-games-show { max-width: 1100px; margin: 0 auto; display: grid; gap: 28px; justify-items: center; text-align: center; padding-inline: 20px; box-sizing: border-box; }
.fam-games-show .fam-h2, .fam-games-show .fam-body { text-align: center; }
.fam-games-stage { width: 100%; max-width: 860px; }
.fam-games-stage .fam-laptop { max-width: 860px; }
.fam-games-steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; width: 100%; max-width: 860px; counter-reset: gs; }
.fam-games-steps li { counter-increment: gs; background: #fff; border-radius: 18px; padding: 14px 16px; font-weight: 700; font-size: 16px; color: #1e293b; box-shadow: 0 6px 18px rgba(120,80,0,0.10); display: flex; gap: 10px; align-items: center; text-align: start; }
.fam-games-steps li::before { content: counter(gs); flex: 0 0 auto; width: 30px; height: 30px; border-radius: 50%; background: #F59E0B; color: #fff; display: grid; place-items: center; font-weight: 800; }
.fam-games-cards-title { font-size: 20px; font-weight: 800; color: #1e293b; margin: 8px 0 0; }
.fam-games-cards { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; width: 100%; }
.fam-games-cards li { background: #fff; border-radius: 18px; overflow: hidden; box-shadow: 0 6px 18px rgba(120,80,0,0.12); }
.fam-games-cards img { width: 100%; height: auto; aspect-ratio: 3 / 2; object-fit: cover; display: block; }
.fam-games-cards span { display: block; padding: 10px 12px 12px; font-weight: 800; font-size: 15px; color: #1e293b; }
@media (max-width: 760px) {
  .fam-games-steps { grid-template-columns: 1fr; }
  .fam-games-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
}
/* Computer + tablet frames (Gadi 2026-11-02): thin bezels and corners in
   proportion to the device, so they read as real devices at any size. */
.fam-laptop { width: 100%; max-width: 640px; margin: 0 auto; filter: drop-shadow(0 30px 44px rgba(16,40,60,0.24)); }
.fam-laptop-lid { background: linear-gradient(180deg, #23272d, #111418); border-radius: 2.6% / 4%; padding: 0; container-type: inline-size; position: relative; box-shadow: inset 0 0 0 1px #3a4047; }
.fam-laptop-lid::before { content: ""; position: absolute; top: 0.55%; left: 50%; width: 0.7%; aspect-ratio: 1; transform: translateX(-50%); border-radius: 50%; background: #3b434b; }
.fam-laptop-screen { margin: 1.5cqw 1.5cqw 2.3cqw; border-radius: 0.6% / 1%; overflow: hidden; line-height: 0; background: #F2F6F4; aspect-ratio: 16 / 10; }
.fam-laptop-screen img, .fam-laptop-screen video { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
.fam-laptop-base { height: 0; padding-bottom: 2.6%; margin: 0 -7%; background: linear-gradient(180deg, #eef0f3 0%, #d3d8de 45%, #a9b1ba 100%); border-radius: 0 0 50% 50% / 0 0 100% 100%; position: relative; }
.fam-laptop-base::before { content: ""; position: absolute; top: 0; left: 50%; width: 13%; height: 45%; transform: translateX(-50%); background: #b7bec6; border-radius: 0 0 40% 40% / 0 0 100% 100%; }
.fam-tablet { width: 100%; max-width: 300px; background: linear-gradient(160deg, #262a30, #121519); border-radius: 7.5% / 5.2%; padding: 0; container-type: inline-size; box-shadow: inset 0 0 0 1px #3a4047, 0 28px 54px -22px rgba(16,40,60,0.5), 0 8px 18px rgba(16,40,60,0.12); }
.fam-tablet-screen { margin: 3.8cqw; border-radius: 3.2% / 2.2%; overflow: hidden; line-height: 0; background: #F2F6F4; aspect-ratio: 820 / 1180; }
.fam-tablet-screen img { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
/* Laptop with a tablet in front of it, at the hero and in the bands. */
.fam-devices { position: relative; width: 100%; max-width: 680px; margin: 0 auto; padding-bottom: 6%; }
.fam-devices > .fam-laptop { max-width: 86%; margin-inline-start: 0; margin-inline-end: auto; }
.fam-devices > .fam-tablet, .fam-devices > .fam-phone { position: absolute; bottom: 0; inset-inline-end: 0; max-width: none; margin: 0; }
.fam-devices > .fam-tablet { width: 30%; }
.fam-devices > .fam-phone { width: 23%; }
.fam-real-pair .fam-tablet { max-width: 240px; }
.fam-tablet.is-land, .fam-premium .fam-feature-visual > .fam-tablet.is-land { width: 100%; max-width: 560px; }
.fam-real-pair .fam-tablet.is-land { max-width: 100%; }
.fam-tablet.is-land .fam-tablet-screen { aspect-ratio: 1640 / 1320; }
.fam-tablet.is-land { border-radius: 4.6% / 5.8%; }
.fam-tablet.is-land .fam-tablet-screen { margin: 2.7cqw; }
.fam-tablet.is-land .fam-tablet-screen { border-radius: 1.8% / 2.3%; }

.fam-games-stage.fam-devices { max-width: 900px; }
/* The hero shows all three, big (Gadi 2026-11-02): tablet on the left, phone on the right. */
.fam-devices-hero { max-width: 760px; padding-bottom: 10%; }
.fam-devices-hero > .fam-laptop { max-width: 80%; margin-inline: auto; }
.fam-devices-hero > .fam-phone { inset-inline-start: 0; inset-inline-end: auto; width: 16%; }
.fam-devices-hero > .fam-tablet { width: 27%; }
.fam-hero-real .fam-hero-grid.has-devices { max-width: 1320px; }
@media (min-width: 880px) { .fam-hero-real .fam-hero-grid.has-devices { grid-template-columns: minmax(0, 0.82fr) minmax(0, 1.18fr); gap: 28px; } }
/* The parent's phone: Gadit notifications on the lock screen (sizes follow the phone, cqw). */
.fam-devices > .fam-phone.fam-phone-notes { width: 31%; }
.fam-phone-notes .fam-phone-screen { background: linear-gradient(170deg, #1f6f6e 0%, #0e4a55 55%, #13273a 100%); line-height: 1.3; }
.fam-notes-wall { height: 100%; display: flex; flex-direction: column; align-items: center; padding: 14cqw 4.5cqw 0; color: #fff; text-align: center; box-sizing: border-box; }
.fam-notes-time { font-size: 17cqw; font-weight: 300; letter-spacing: .02em; line-height: 1; }
.fam-notes-date { font-size: 4.6cqw; opacity: .85; margin-top: 2.5cqw; }
.fam-notes-list { list-style: none; padding: 0; margin: 11cqw 0 0; width: 100%; display: grid; gap: 3.2cqw; }
.fam-note { display: flex; gap: 3cqw; align-items: flex-start; background: rgba(255,255,255,0.9); color: #111827; border-radius: 4.5cqw; padding: 3.4cqw 3.4cqw; text-align: start; box-shadow: 0 4px 12px rgba(0,0,0,0.12); }
.fam-phone-screen img.fam-note-icon { width: 11cqw; height: 11cqw; border-radius: 2.6cqw; flex: none; object-fit: contain; }
.fam-note-text { min-width: 0; flex: 1; }
.fam-note-head { display: flex; justify-content: space-between; gap: 2cqw; font-size: 3.5cqw; color: #4b5563; }
.fam-note-head b { color: #111827; }
.fam-note-t { font-weight: 800; font-size: 4.4cqw; margin-top: 0.6cqw; }
.fam-note-b { font-size: 3.9cqw; color: #374151; }
/* Homework: the laptop with the photographed page on a tablet beside it. */
.fam-hw-devices { width: 100%; max-width: 640px; margin: 0 auto; }
.fam-hw-devices > .fam-tablet { width: 46%; }
@media (max-width: 760px) {
  .fam-tablet { max-width: 240px; }
  .fam-real-pair .fam-tablet { max-width: 46%; }
  .fam-devices > .fam-tablet { width: 34%; }
}
.fam-phone-screen img { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
/* width: 100% because the phones measure their own width (container-type), so a
   shrink-to-fit parent would collapse them to nothing (2026-11-08). */
.fam-real-hero { display: flex; justify-content: center; align-items: center; width: 100%; max-width: 560px; margin: 0 auto; padding: 18px 0 26px; }
.fam-real-hero .fam-phone { max-width: 250px; flex: 1 1 0; }
.fam-real-hero .fam-phone:first-child { transform: rotate(5deg) translateY(10px); z-index: 2; margin-inline-end: -36px; }
.fam-real-hero .fam-phone:last-child { transform: rotate(-6deg) translateY(34px); z-index: 1; }
.fam-rtop { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 24px; background: #fff; border-bottom: 1px solid rgba(31,41,55,0.08); }
.fam-rtop-end { display: flex; align-items: center; gap: 10px; }
/* Keep the header CTA on one line on narrow phones (QA 2026-10-08). */
@media (max-width: 400px) { .fam-rtop .fam-rtop-cta { white-space: nowrap; padding: 8px 11px; font-size: 12.5px; } }
.fam-rtop-cta { background: #0EA5A5; color: #fff; border: 0; border-radius: 999px; padding: 10px 20px; font-weight: 700; font-size: 14.5px; cursor: pointer; box-shadow: 0 6px 16px rgba(14,165,165,0.28); font-family: inherit; }
.fam-rtop-avatar { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; background: #E3F4F3; color: #0b7d7d; display: inline-flex; align-items: center; justify-content: center; font-weight: 800; text-decoration: none; overflow: hidden; }
.fam-rtop-lang { border: 1px solid rgba(31,41,55,0.14); border-radius: 999px; padding: 2px 6px; }
.fam-hero-real { background: radial-gradient(90% 70% at 85% 0%, rgba(14,165,165,0.10) 0%, rgba(14,165,165,0) 60%), linear-gradient(180deg, #EEF7F6 0%, #FFFFFF 70%); max-width: none; }
.fam-hero-real .fam-hero-grid { max-width: 1060px; margin: 0 auto; }
.fam-cred-pill { display: inline-flex; align-items: center; gap: 10px; background: #fff; border-radius: 999px; padding: 7px 16px 7px 12px; font-weight: 700; font-size: 14px; color: #1f2937; box-shadow: 0 4px 14px rgba(31,41,55,0.08); margin-bottom: 18px; }
.fam-cred-dots { display: inline-flex; }
.fam-cred-dots i { width: 14px; height: 14px; border-radius: 50%; border: 2px solid #fff; margin-inline-start: -5px; }
.fam-hero-ctas { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
.fam-cta-ghost { background: #fff; color: #0b7d7d; border: 1.5px solid rgba(14,165,165,0.35); border-radius: 999px; padding: 14px 24px; font-weight: 700; font-size: 16px; cursor: pointer; text-decoration: none; font-family: inherit; }
.fam-real-steps { display: grid; gap: 40px; margin: 28px auto 0; max-width: 780px; }
.fam-real-step { display: grid; grid-template-columns: 1fr 260px; gap: 40px; align-items: center; text-align: start; }
.fam-real-step:nth-child(even) { grid-template-columns: 260px 1fr; }
.fam-real-step:nth-child(even) .fam-real-step-text { order: 2; }
.fam-real-step-num {
  display: inline-flex; align-items: center; justify-content: center;
  width: 34px; height: 34px; border-radius: 50%;
  background: #0EA5A5; color: #fff; font-weight: 800; font-size: 16px; margin-bottom: 10px;
}
.fam-real-step-title { font-size: 22px; font-weight: 800; color: #111827; margin: 0 0 8px; line-height: 1.3; text-wrap: balance; }
.fam-real-step-body { font-size: 16.5px; line-height: 1.7; color: #374151; margin: 0; }
.fam-real-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; align-items: start; }
.fam-real-pair .fam-phone { max-width: 230px; }
.fam-hero-points { list-style: none; padding: 0; margin: 18px 0 0; display: flex; flex-wrap: wrap; gap: 10px 22px; }
.fam-hero-points li { display: inline-flex; align-items: center; gap: 7px; font-size: 15px; font-weight: 600; color: #1f2937; }
.fam-hero-points li svg { flex: none; }
.fam-cta-note { margin: 12px 0 0; font-size: 13.5px; line-height: 1.6; color: #4b5563; max-width: 460px; }
.fam-cards-more { display: inline-block; margin-top: 24px; }
@media (max-width: 760px) { .fam-cta-note { margin-inline: auto; text-align: center; } }
.fam-pain-lead { font-size: 20px; font-weight: 700; color: #111827; margin: 0 0 14px; text-wrap: balance; }
.fam-real-points { list-style: none; padding: 0; margin: 14px 0 0; display: grid; gap: 8px; }
.fam-real-points li { display: flex; gap: 8px; align-items: flex-start; font-size: 15.5px; color: #1f2937; font-weight: 600; }
.fam-real-points li::before { content: ""; flex: none; width: 8px; height: 8px; margin-top: 8px; border-radius: 50%; background: #0EA5A5; }
@media (max-width: 760px) {
  .fam-hero-points { justify-content: center; }
  .fam-hero-ctas { justify-content: center; }
  .fam-rtop { padding: 10px 14px; }
  .fam-cred-pill { font-size: 12px; padding: 6px 12px 6px 10px; gap: 8px; white-space: nowrap; max-width: 100%; }
  .fam-page:not([dir="rtl"]) .fam-cred-pill, .fam-page[dir="rtl"]:not(:lang(he)) .fam-cred-pill { white-space: normal; text-align: start; }
  .fam-cred-dots i { width: 11px; height: 11px; }
  .fam-real-hero .fam-phone { max-width: 190px; }
  .fam-real-step, .fam-real-step:nth-child(even) { grid-template-columns: 1fr; gap: 16px; }
  .fam-real-step:nth-child(even) .fam-real-step-text { order: 0; }
  .fam-phone { max-width: 250px; }
  .fam-real-pair .fam-phone { max-width: 170px; }
}

/* ── Premium layer (Gadi 2026-09-28, modeled on the Yooniz landing): generous
   section rhythm, white 32px cards on soft-tinted bands, layered shadows,
   a heavy 60px H1, glowing CTAs, a sticky blurred top bar. Scoped to
   .fam-premium so the illustrated (classic / other-language) page is untouched. */
.fam-premium {
  --pm-card: inset 0 1px 0 rgba(255,255,255,0.7), 0 2px 4px rgba(16,40,60,0.06), 0 28px 60px -24px rgba(16,40,60,0.30);
  --pm-soft: 0 0 0 1px rgba(15,72,68,0.04), 0 1px 2px rgba(15,72,68,0.05), 0 10px 28px -10px rgba(15,72,68,0.12);
  --pm-ink: #1E293B;
  --pm-body: #475569;
  --pm-tint: #F0F8F8;
}
.fam-premium .fam-rtop { position: sticky; top: 0; z-index: 60; background: rgba(255,255,255,0.86); backdrop-filter: saturate(160%) blur(12px); -webkit-backdrop-filter: saturate(160%) blur(12px); border-bottom: 1px solid rgba(15,72,68,0.08); padding: 14px 32px; }
.fam-premium .fam-hero { padding: 76px 24px 104px; }
.fam-premium .fam-h1 { font-size: clamp(38px, 5.2vw, 60px); font-weight: 800; letter-spacing: -0.035em; line-height: 1.06; color: var(--pm-ink); margin-bottom: 22px; }
.fam-premium .fam-whatis { font-size: 18px; line-height: 1.75; color: var(--pm-body); margin-bottom: 30px; }
/* Phone, tablet, computer under the hero text, like Yooniz (Gadi 2026-10-19). */
.fam-premium .fam-devices { list-style: none; padding: 0; margin: -10px 0 28px; display: flex; gap: 28px; justify-content: center; }
.fam-premium .fam-devices li { display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 13.5px; font-weight: 700; color: #374151; }
.fam-premium .fam-devices svg { width: 26px; height: 26px; fill: rgba(14,165,165,0.12); stroke: #0B7F7F; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
@media (min-width: 880px) { .fam-premium .fam-devices { justify-content: flex-start; } }
.fam-premium .fam-band { padding: 108px 0; border-top: 0; }
.fam-premium .fam-band-cream { background: var(--pm-tint); }
.fam-premium .fam-band-white { background: #fff; }
/* The safety and "who we are" bands on the hero's light green, not lilac
   (Gadi 2026-10-19: the purple tint belongs to nothing on the page). */
.fam-premium .fam-band-purple { background: radial-gradient(90% 70% at 85% 0%, rgba(14,165,165,0.10) 0%, rgba(14,165,165,0) 60%), linear-gradient(180deg, #EEF7F6 0%, #FFFFFF 100%); }
.fam-premium .fam-band-purple .fam-kicker { color: #0B7F7F; }
.fam-premium .fam-band-purple .fam-safe-line { color: #0B7F7F; }
.fam-premium .fam-band-purple svg { stroke: #0EA5A5; }
.fam-premium .fam-h2 { font-size: clamp(30px, 3.4vw, 42px); font-weight: 800; letter-spacing: -0.02em; line-height: 1.15; color: var(--pm-ink); margin-bottom: 22px; text-wrap: balance; }
.fam-premium .fam-kicker { margin-bottom: 16px; letter-spacing: 0.08em; font-size: 13px; }
.fam-premium .fam-body { font-size: 17.5px; line-height: 1.85; color: var(--pm-body); }
.fam-premium .fam-reframe { font-size: 24px; line-height: 1.5; margin-top: 34px; }
.fam-premium .fam-pain-lead { font-size: 22px; margin-bottom: 26px; }
.fam-premium .fam-cta { box-shadow: 0 12px 26px -8px rgba(14,165,165,0.55); transition: transform .16s ease, box-shadow .16s ease; }
.fam-premium .fam-cta:hover { transform: translateY(-2px); box-shadow: 0 16px 32px -8px rgba(14,165,165,0.6); }
.fam-premium .fam-cta-ghost { box-shadow: var(--pm-soft); transition: transform .16s ease; }
.fam-premium .fam-cta-ghost:hover { transform: translateY(-2px); }
.fam-premium .fam-phone { box-shadow: 0 34px 70px -24px rgba(16,40,60,0.50), 0 10px 22px rgba(16,40,60,0.12); }
.fam-premium .fam-cred-pill { box-shadow: var(--pm-soft); }
/* steps: each a floating white card */
.fam-premium .fam-real-steps { max-width: 940px; gap: 34px; margin-top: 44px; }
.fam-premium .fam-real-step { background: #fff; border-radius: 32px; padding: 44px 52px; box-shadow: var(--pm-card); }
.fam-premium .fam-real-step, .fam-premium .fam-real-step:nth-child(even) { grid-template-columns: 1fr 1fr; gap: 24px; }
.fam-premium .fam-real-step > .fam-phone { max-width: 270px; }
.fam-premium .fam-real-step-text { padding-inline: 12px 8px; }
.fam-premium .fam-real-step-title { font-size: 26px; color: var(--pm-ink); }
.fam-premium .fam-real-step-body { font-size: 17px; line-height: 1.8; color: var(--pm-body); }
.fam-premium .fam-band-white:has(.fam-real-steps) { background: linear-gradient(180deg, #FFFFFF 0%, var(--pm-tint) 18%, var(--pm-tint) 100%); }
/* features: big white card on the band */
.fam-premium .fam-feature { max-width: 1100px; background: #fff; border-radius: 32px; padding: 60px 64px; gap: 60px; box-shadow: var(--pm-card); }
.fam-premium .fam-band-white .fam-feature { box-shadow: var(--pm-card), 0 0 0 1px rgba(15,72,68,0.05); }
.fam-premium .fam-real-points { margin-top: 22px; gap: 12px; }
/* summary grid + other cards */
.fam-premium .fam-how-steps { gap: 22px; margin-top: 34px; }
/* One card per row on phones: each card its own height, no empty space at the bottom. */
@media (max-width: 559px) { .fam-premium .fam-how-steps { grid-auto-rows: auto; } }
.fam-premium .fam-mock { border-radius: 22px; border-color: rgba(15,72,68,0.06); box-shadow: var(--pm-soft); }
.fam-premium .fam-chain-turn { background: #fff; border-radius: 32px; box-shadow: var(--pm-card); border: 0; padding: 40px 36px; margin-top: 56px; }
.fam-premium .fam-compare { border-radius: 28px; overflow: hidden; box-shadow: var(--pm-card); border: 0; background: #fff; }
.fam-premium .fam-price-card { border-radius: 32px; box-shadow: var(--pm-card); }
.fam-premium .fam-guarantee { border-radius: 24px; box-shadow: var(--pm-soft); }
.fam-premium .fam-faq-item { border-radius: 20px; box-shadow: var(--pm-soft); border: 0; background: #fff; margin-bottom: 12px; }
.fam-premium .fam-inline-img img, .fam-premium .fam-final-img { border-radius: 28px; box-shadow: var(--pm-card); overflow: hidden; }
.fam-premium .fam-list { background: #fff; border-radius: 28px; box-shadow: var(--pm-card); padding: 34px 38px; }
/* The plan list and the price card the same width, one flow (Gadi 2026-10-19). */
.fam-premium .fam-stack, .fam-premium .fam-price-card { max-width: 520px; width: 100%; box-sizing: border-box; margin-inline: auto; }
/* The plan list and the price as one block: both in the green frame, close together (Gadi 2026-10-19). */
.fam-premium .fam-stack { border: 2px solid #0EA5A5; }
.fam-premium .fam-stack-band { padding-bottom: 0 !important; }
.fam-premium .fam-price-band { padding-top: 20px !important; }
/* Where two bands share one background the paddings stacked into a double gap
   (Gadi 2026-10-19: same space everywhere). The five steps end on the same tint
   as the plan list, so the "who we are" text sits the same 64px from the steps
   as from the plan heading below it; the questions follow the price at one
   band gap, not two. */
.fam-premium .fam-band-white:has(.fam-real-steps) { padding-bottom: 0 !important; }
.fam-premium .fam-stack-band { padding-top: 64px !important; }
.fam-premium .fam-price-band + .fam-band-cream { padding-top: 0 !important; }
/* Who we are, as plain text before the plan list (Gadi 2026-10-19). */
.fam-premium .fam-cred-text { max-width: 640px; margin: 0 auto 64px; text-align: center; }
.fam-premium .fam-cred-text-lead { font-size: 19px; font-weight: 700; color: #1f2937; margin: 0 0 10px; }
@media (max-width: 760px) {
  .fam-premium .fam-rtop { padding: 10px 14px; }
  .fam-premium .fam-hero { padding: 40px 18px 64px; }
  .fam-premium .fam-band { padding: 68px 0; }
  .fam-premium .fam-real-step { padding: 28px 22px; border-radius: 26px; }
  .fam-premium .fam-real-step, .fam-premium .fam-real-step:nth-child(even) { grid-template-columns: 1fr; gap: 20px; }
  .fam-premium .fam-real-step:nth-child(even) .fam-real-step-text { order: 0; }
  .fam-premium .fam-real-step > .fam-phone { max-width: 230px; }
  .fam-premium .fam-real-step-title { font-size: 22px; }
  .fam-premium .fam-feature { padding: 30px 22px; border-radius: 26px; gap: 26px; margin-inline: 14px; }
  .fam-premium .fam-reframe { font-size: 20px; }
  .fam-premium .fam-chain-turn { padding: 28px 20px; }
}

/* Fit-to-screen (Gadi 2026-09-29, 14.5" laptop): on desktop the hero and every
   section should fit one screen, like the Yooniz landing. Sizes scale with
   the viewport HEIGHT as well as width. */
@media (min-width: 880px) {
  .fam-premium .fam-hero { min-height: calc(100svh - 68px); display: grid; align-content: center; padding: clamp(20px, 4vh, 48px) 24px clamp(24px, 5vh, 56px); }
  .fam-premium .fam-h1 { font-size: clamp(32px, min(3.8vw, 7.4vh), 58px); margin-bottom: clamp(12px, 2vh, 20px); }
  .fam-premium .fam-whatis { font-size: clamp(15px, min(1.25vw, 2.4vh), 18px); line-height: 1.7; margin-bottom: clamp(16px, 3vh, 28px); }
  .fam-premium .fam-cred-pill { margin-bottom: clamp(10px, 2vh, 18px); font-size: clamp(12px, 1.9vh, 14px); }
  .fam-premium .fam-cta { padding-block: clamp(11px, 1.9vh, 16px); font-size: clamp(15px, 2.3vh, 18px); }
  .fam-premium .fam-cta-ghost { padding-block: clamp(10px, 1.8vh, 14px); font-size: clamp(14px, 2.2vh, 16px); }
  .fam-premium .fam-hero-points { margin-top: clamp(10px, 2vh, 18px); }
  .fam-premium .fam-real-hero { padding: 0; }
  .fam-premium .fam-real-hero .fam-phone { max-width: min(240px, 30vh); }
  .fam-premium .fam-band { padding: clamp(48px, 9vh, 104px) 0; }
  .fam-premium .fam-h2 { font-size: clamp(26px, min(3vw, 5.4vh), 40px); }
  .fam-premium .fam-real-step { padding: clamp(24px, 4vh, 44px) 52px; }
  .fam-premium .fam-real-step > .fam-phone { max-width: min(270px, 30vh); }
  .fam-premium .fam-feature { padding: clamp(28px, 5vh, 60px) 64px; }
  .fam-premium .fam-feature-visual > .fam-phone { max-width: min(270px, 31vh); }
  .fam-premium .fam-real-pair .fam-phone { max-width: min(220px, 27vh); }
}

/* ── Less white, less repetition (Gadi 2026-10-12: "too white, it repeats
   itself"). The five steps become one row of compact cards with the phone
   peeking from the bottom, Homework gets a deep-teal band, games a warm band,
   testimonials a sand band, and cards get clearer shadows. */
.fam-premium {
  --pm-card: inset 0 1px 0 rgba(255,255,255,0.7), 0 2px 6px rgba(16,40,60,0.08), 0 30px 64px -22px rgba(16,40,60,0.38);
}
/* The five steps right before the price (Gadi 2026-10-19): one row of five, each a
   short title above the WHOLE phone, no text under it. Scrolls sideways on
   narrow screens, every phone whole. */
.fam-premium .fam-real-steps { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 16px; max-width: 1180px; margin-top: 36px; }
.fam-premium .fam-real-step, .fam-premium .fam-real-step:nth-child(even) {
  display: flex; flex-direction: column; align-items: center; gap: 16px; grid-template-columns: none;
  padding: 22px 14px 22px; border-radius: 24px; overflow: visible; min-height: 0; text-align: center;
}
.fam-premium .fam-real-step:nth-child(even) .fam-real-step-text { order: 0; }
.fam-premium .fam-real-step-text { padding: 0; display: flex; flex-direction: column; align-items: center; gap: 8px; min-height: 76px; }
.fam-premium .fam-real-step-title { font-size: 17px; line-height: 1.35; margin: 0; text-align: center; }
.fam-premium .fam-real-step-sub { font-size: 14px; line-height: 1.45; color: var(--pm-body); margin: 0; text-align: center; }
.fam-premium .fam-real-step > .fam-phone { max-width: 170px; width: 100%; margin: auto auto 0; }
.fam-premium .fam-real-step-num { width: 30px; height: 30px; font-size: 15px; }
@media (min-width: 880px) {
  .fam-premium .fam-real-step { padding: 22px 14px; }
  .fam-premium .fam-real-step > .fam-phone { max-width: 170px; }
}
/* Narrower screens (Gadi 2026-10-19): no sideways scroll, it was not clear.
   Tablets wrap the cards in centered rows; phones put them one under the other. */
@media (max-width: 1100px) {
  .fam-premium .fam-real-steps { display: flex; flex-wrap: wrap; justify-content: center; gap: 18px; overflow: visible; padding: 0; margin-inline: auto; }
  .fam-premium .fam-real-step, .fam-premium .fam-real-step:nth-child(even) { flex: 0 1 220px; }
}
@media (max-width: 560px) {
  .fam-premium .fam-real-steps { flex-direction: column; align-items: center; }
  .fam-premium .fam-real-step, .fam-premium .fam-real-step:nth-child(even) { flex: none; width: 100%; max-width: 340px; box-sizing: border-box; }
  .fam-premium .fam-real-step-text { min-height: 0; }
  .fam-premium .fam-real-step > .fam-phone { max-width: 210px; }
}
/* Phones: the feature cards read centered, like every other section (Gadi 2026-10-19). */
@media (max-width: 879px) {
  .fam-premium .fam-feature-text { text-align: center; }
  .fam-premium .fam-feature-text .fam-kicker, .fam-premium .fam-feature-text .fam-h2-start { text-align: center; }
  .fam-premium .fam-feature-text .fam-body { margin-inline: auto; }
  /* The list itself centered, its bullets still in one straight column. */
  .fam-premium .fam-real-points { width: fit-content; max-width: 100%; margin-inline: auto; justify-items: start; }
  .fam-premium .fam-real-points li { text-align: start; }
  .fam-premium .fam-real-pair { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fam-premium .fam-real-pair > * { min-width: 0; }
}

/* Homework: deep teal, white text, white cards */
.fam-premium .fam-band-hw { background: radial-gradient(80% 60% at 90% 0%, rgba(94,234,212,0.22) 0%, rgba(94,234,212,0) 60%), linear-gradient(155deg, #0B5F5E 0%, #0B7D7C 55%, #0EA5A5 100%); color: #fff; }
.fam-hw { max-width: 1060px; margin: 0 auto; padding: 0 24px; }
/* Homework (Gadi 2026-10-19): the heading centered on top, then the three
   cards and the two phones side by side, the whole group centered. */
.fam-hw-head { text-align: center; max-width: 720px; margin: 0 auto 34px; }
.fam-hw .fam-hw-head .fam-kicker, .fam-hw .fam-hw-head .fam-h2, .fam-hw .fam-hw-head .fam-body { text-align: center; }
/* Lines inside a heading keep the heading's own tight line height (a page-wide
   span rule gave them 1.7, Gadi 2026-10-19: too much space between the lines). */
.fam-page .fam-h1 span, .fam-page .fam-h2 span, .fam-page .fam-real-step-title span { line-height: inherit; }
/* Hebrew hero headline: heavier Rubik, 2px smaller, like the Yooniz hero (Gadi 2026-10-19). */
.fam-premium:lang(he) .fam-h1 { font-family: "Rubik Display", var(--font-rubik), "Rubik", system-ui, sans-serif; font-weight: 800; }
/* Languages on Inter: the same heavy headline (Inter is declared 300-600 site-wide). */
.fam-premium:not(:lang(he)):not(:lang(ar)):not(:lang(fa)):not(:lang(ja)):not(:lang(hi)):not(:lang(am)):not(:lang(zh)):not(:lang(ko)):not(:lang(th)):not(:lang(bn)) .fam-h1 { font-family: "Inter Display", var(--font-inter), "Inter", system-ui, sans-serif; font-weight: 800; }
.fam-hw-row { display: grid; grid-template-columns: minmax(0, 390px) minmax(0, 640px); justify-content: center; gap: 44px; align-items: center; }
.fam-hw .fam-kicker { color: #99F6E4; text-align: start; }
.fam-premium .fam-hw .fam-h2 { color: #fff; }
.fam-premium .fam-hw .fam-body { color: rgba(255,255,255,0.88); }
.fam-hw-cards { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; }
.fam-hw-card { display: block; background: #fff; color: #1E293B; border-radius: 20px; padding: 16px 18px; box-shadow: 0 18px 40px -20px rgba(2,30,30,0.55), 0 2px 6px rgba(2,30,30,0.12); }
.fam-hw-card-head { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
.fam-hw-card-icon { width: 38px; height: 38px; flex: none; border-radius: 12px; background: #E6F6F5; display: grid; place-items: center; font-size: 20px; }
.fam-hw-card-num { font-size: 12px; font-weight: 800; color: #0B7D7C; letter-spacing: .04em; }
.fam-hw-card-t { font-size: 18px; font-weight: 800; margin: 0; }
.fam-hw-card-b { font-size: 14.5px; line-height: 1.65; color: #475569; margin: 0; }
.fam-hw .fam-real-points li { color: #fff; }
.fam-hw .fam-real-points li::before { background: #5EEAD4; }
.fam-hw .fam-real-pair .fam-phone { box-shadow: 0 34px 70px -20px rgba(0,20,20,0.7), 0 10px 22px rgba(0,20,20,0.3); }

/* Headings on the teal CTA bands stay white (the premium layer painted them dark). */
.fam-premium .fam-band-teal .fam-h2-onteal { color: #fff; }
/* The word cards right after the puzzle (Gadi 2026-10-19): a tinted band so the
   white cards stand out, every card shown, a real colorful picture. */
.fam-premium .fam-cards-band { background: linear-gradient(180deg, #E3F3F1 0%, #F1F9F8 100%); }
.fam-premium .fam-cards-band .fam-mock { background: #fff; border: 1px solid rgba(14,116,114,0.14); box-shadow: 0 2px 6px rgba(16,40,60,0.06), 0 18px 36px -20px rgba(16,40,60,0.30); }
.fam-premium .fam-cards-band .fam-how-num { background: #0EA5A5; color: #fff; }
.fam-mock-pic-real { background: none !important; overflow: hidden; padding: 0 !important; }
.fam-mock-pic-real img { width: 100%; height: 100%; object-fit: cover; display: block; }
/* The puzzle on the CTA green (Gadi 2026-10-19: a clear break after the hero).
   White text; the two paragraph cards stay white. */
/* One kicker color on light bands (the older amber "light" kicker read off-brand). */
.fam-premium .fam-kicker-light { color: #0B7F7F; }
.fam-premium .fam-puzzle-band .fam-kicker { color: #CCFBF1; }
.fam-premium .fam-puzzle-band .fam-h2, .fam-premium .fam-puzzle-band .fam-body, .fam-premium .fam-puzzle-band .fam-reframe { color: #fff; }
.fam-premium .fam-puzzle-band .fam-puzzle-block { background: #fff; }
.fam-premium .fam-puzzle-band .fam-puzzle-arrow { color: #fff; }
.fam-premium .fam-band-teal { background: linear-gradient(155deg, #0B7D7C 0%, #0EA5A5 60%, #14B8A6 100%); }

/* Games: warm amber band */
.fam-premium .fam-band-sun { background: linear-gradient(160deg, #FFF1D6 0%, #FFF8EA 55%, #FFFFFF 100%); }
.fam-band-sun .fam-kicker { color: #B45309; }
.fam-band-sun .fam-real-points li::before { background: #F59E0B; }
.fam-games-mascot { width: 72px; height: 72px; display: block; margin-bottom: 10px; }

/* Testimonials: sand band, three cards in a row */
/* Testimonials on the hero's light green, not sand (Gadi 2026-10-19: the yellow is off-brand). */
.fam-premium .fam-band-sand { background: radial-gradient(90% 70% at 85% 0%, rgba(14,165,165,0.10) 0%, rgba(14,165,165,0) 60%), linear-gradient(180deg, #EEF7F6 0%, #FFFFFF 100%); }
.fam-band-sand .gt-quotes-grid { align-items: stretch; max-width: 940px; margin-inline: auto; grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr)); }
.fam-band-sand .gt-quote { border-color: rgba(14,116,114,0.10); box-shadow: 0 2px 6px rgba(16,40,60,0.06), 0 24px 50px -24px rgba(16,40,60,0.32); }
.fam-band-sand .fam-section { max-width: 1080px; }

@media (max-width: 760px) {
  .fam-hw { padding: 0 16px; }
  .fam-hw-row { grid-template-columns: 1fr; gap: 30px; }
  .fam-hw .fam-h2, .fam-hw .fam-body, .fam-hw .fam-kicker { text-align: center; }
  .fam-hw .fam-real-points { justify-items: center; }
  .fam-games-mascot { margin-inline: auto; }
}
`;
