"use client";

/**
 * The onboarding screens (Gadi 2026-12-08). One question or one piece of
 * Gadit per screen, each fitting a phone screen with no scrolling (a rule
 * learned on Yooniz), answered by a tap with no typing.
 *
 * Order, after the research round and the Yooniz lessons:
 *   kids, grade, focus, why (words are like a puzzle), feature, try (a real word page), like (the game shows
 *   on the same screen), week, parents, plan (the child's screen, built),
 *   story (one parent, a screen of her own), signup, then /checkout.
 *
 * The answers live in this browser only (localStorage) until signup, and are
 * never sent to an ad platform: track() gets the screen's name and nothing
 * about the children. The child's name is not asked here at all.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useAuth } from "@/lib/auth-context";
import { useHref } from "@/lib/href";
import { track } from "@/lib/track";
import { GaditBrand } from "@/components/BrandMark";
import DATA from "./start-data.json";
import "./start.css";

const PRICE_FAMILY_MONTHLY = process.env.NEXT_PUBLIC_STRIPE_PRICE_FAMILY_MONTHLY ?? "";
const STORE_KEY = "gadit-onboarding";
const TOTAL = 13; // twelve screens here and the payment page

type Answers = { kids?: string; grades?: string[]; focus?: string[]; like?: string; week?: string };
type Opt = { id: string; label: string };

const STEPS = ["kids", "grade", "focus", "why", "feature", "try", "like", "week", "parents", "plan", "story", "signup"] as const;
type Step = (typeof STEPS)[number];

const KIDS: Opt[] = [
  { id: "1", label: "ילד אחד" },
  { id: "2", label: "שניים" },
  { id: "3", label: "שלושה" },
  { id: "4", label: "ארבעה או חמישה" },
  { id: "6", label: "יותר מחמישה" },
];

const GRADES: (Opt & { band: keyof typeof DATA.bands; name: string; game: { title: string; img: string } })[] = [
  { id: "k1", band: "k1", label: "גן עד א'", name: "גן וכיתה א'", game: { title: "קוראים בהברות", img: "/play/syllables.webp" } },
  { id: "g23", band: "g23", label: "ב' עד ג'", name: "כיתות ב' עד ג'", game: { title: "הדרך למבצר", img: "/play/fort.webp" } },
  { id: "g46", band: "g46", label: "ד' עד ו'", name: "כיתות ד' עד ו'", game: { title: "הדרך למבצר", img: "/play/fort.webp" } },
  { id: "g79", band: "g79", label: "ז' עד ט'", name: "כיתות ז' עד ט'", game: { title: "דו קרב מילים", img: "/play/duel.webp" } },
  { id: "g1012", band: "g1012", label: "י' עד י\"ב", name: "כיתות י' עד י\"ב", game: { title: "דו קרב מילים", img: "/play/duel.webp" } },
];

/** What the parent wants to help with, and the part of Gadit that answers it. */
const FOCUS: (Opt & { show: string; img: string; tall?: boolean })[] = [
  { id: "read", label: "קריאה", show: "קוראים בהברות, הברה אחרי הברה", img: "/play/syllables.webp" },
  { id: "spell", label: "כתיבה בלי שגיאות", show: "הכתבה: שומעים מילה וכותבים אותה", img: "/fam/screens/he/spell-set.webp", tall: true },
  { id: "understand", label: "הבנת הנקרא", show: "נוגעים בכל מילה בטקסט ומקבלים את ההגדרה שלה", img: "/fam/screens/he/read.webp", tall: true },
  { id: "words", label: "מילים חדשות", show: "כל ההגדרות של המילה, עם תמונה ודוגמאות", img: "/fam/screens/he/word.webp", tall: true },
  { id: "english", label: "אנגלית", show: "המילה באנגלית, עם הסבר בעברית", img: "/fam/english.webp" },
  { id: "homework", label: "שיעורי בית", show: "מצלמים את הדף ונוגעים בכל מילה", img: "/fam/screens/he/homework.webp", tall: true },
];

const LIKES: (Opt & { game: string; img: string; tall?: boolean })[] = [
  { id: "games", label: "משחקים", game: "הדרך למבצר", img: "/play/fort.webp" },
  { id: "stories", label: "סיפורים", game: "קוראים דף שלם", img: "/fam/screens/he/read.webp", tall: true },
  { id: "compete", label: "להתחרות עם חברים", game: "דו קרב מילים", img: "/play/duel.webp" },
  { id: "collect", label: "לאסוף ולפתוח דברים", game: "הדמויות והדרגות", img: "/play/passport.webp" },
];

const WEEK: Opt[] = [
  { id: "words", label: "אילו מילים הם חיפשו" },
  { id: "practice", label: "במה הם תרגלו" },
  { id: "time", label: "כמה זמן הם למדו" },
  { id: "progress", label: "איפה הם התקדמו" },
];

/** The "why" screen (Gadi 2026-12-08): a sentence from a school text with
 *  three words missing, the way it reads to a child who skipped them. */
const PUZZLE: (string | { w: string })[] = [{ w: "השורשים" }, "של הצמח", { w: "סופגים" }, "מים מן", { w: "הקרקע" }];

const PRICE_LINE = "14 ימים בחינם, אחר כך ₪19.90 לחודש לכל המשפחה";

function load(): Answers {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as Answers) : {};
  } catch {
    return {};
  }
}

/** A real Gadit screen inside a soft frame. A tall phone capture shows its top part. */
function Shot({ src, alt, tall = false, h }: { src: string; alt: string; tall?: boolean; h: string }) {
  return (
    <div className={tall ? "ob-shot is-tall" : "ob-shot"} style={{ height: h }}>
      <Image src={src} alt={alt} width={tall ? 780 : 960} height={tall ? 1688 : 640} unoptimized loading="eager" />
    </div>
  );
}

export default function StartClient() {
  const href = useHref();
  const { user, promptLogin } = useAuth();
  const [i, setI] = useState(0);
  const [a, setA] = useState<Answers>({});
  const [tried, setTried] = useState<number | null>(null);
  const [openWord, setOpenWord] = useState<number | null>(null);
  const [featureTab, setFeatureTab] = useState(0);
  const [planTab, setPlanTab] = useState(0);
  const [solved, setSolved] = useState(false);
  const started = useRef(false);

  const step: Step = STEPS[i];

  // Answers from an earlier visit on this device come back; the run itself
  // always opens on the first screen.
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      track("onb_start");
    }
    // Read after mount (the server render has no storage), one tick later.
    const id = window.setTimeout(() => setA(load()), 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    track("onb_step", { step, n: i + 1 });
  }, [step, i]);

  // The pictures of the later screens load quietly while the parent answers
  // the first questions, so no screen opens on an empty frame.
  useEffect(() => {
    const id = window.setTimeout(() => {
      const all = [...FOCUS.map((f) => f.img), ...LIKES.map((l) => l.img), "/fam/screens/he/dashboard.webp", "/fam/screens/he/alerts.webp", "/testimonials/reut-arbel.webp"];
      for (const src of new Set(all)) new window.Image().src = src;
    }, 1200);
    return () => window.clearTimeout(id);
  }, []);

  // The phone's own back button goes one screen back, not out of the run.
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const n = typeof e.state?.ob === "number" ? e.state.ob : 0;
      setI(Math.max(0, Math.min(STEPS.length - 1, n)));
    };
    window.history.replaceState({ ob: 0 }, "");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const go = useCallback((n: number) => {
    const next = Math.max(0, Math.min(STEPS.length - 1, n));
    window.history.pushState({ ob: next }, "");
    setI(next);
    window.scrollTo(0, 0);
  }, []);

  const save = useCallback((patch: Answers) => {
    setA((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(next));
      } catch {
        /* storage blocked: the run still works */
      }
      return next;
    });
  }, []);

  /** One tap answers and moves on, after a beat that shows the choice. */
  const pick = useCallback(
    (patch: Answers) => {
      save(patch);
      window.setTimeout(() => go(i + 1), 220);
    },
    [save, go, i]
  );

  // Every grade band the parent marked gets its own child's screen on the plan.
  const grades = useMemo(() => {
    const picked = GRADES.filter((g) => (a.grades ?? []).includes(g.id));
    return picked.length > 0 ? picked : [GRADES[1]];
  }, [a.grades]);
  const grade = grades[Math.min(planTab, grades.length - 1)];
  const focus = useMemo(() => {
    const picked = FOCUS.filter((f) => (a.focus ?? []).includes(f.id));
    return picked.length > 0 ? picked : [FOCUS[3]];
  }, [a.focus]);
  const like = useMemo(() => LIKES.find((l) => l.id === a.like) ?? null, [a.like]);
  const words = DATA.bands[grade.band];

  const checkoutUrl = `${href("/checkout")}?price=${encodeURIComponent(PRICE_FAMILY_MONTHLY)}`;
  const toCheckout = useCallback(() => {
    track("onb_signup_cta");
    promptLogin({
      mode: "signup",
      resumeUrl: checkoutUrl,
      onSuccess: () => {
        window.location.href = checkoutUrl;
      },
    });
  }, [promptLogin, checkoutUrl]);

  const toggleGrade = (id: string) => {
    const cur = a.grades ?? [];
    save({ grades: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };

  const toggleFocus = (id: string) => {
    const cur = a.focus ?? [];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= 2 ? [cur[1], id] : [...cur, id];
    save({ focus: next });
  };

  const options = (list: Opt[], value: string | undefined, onPick: (id: string) => void) => (
    <div className="ob-opts">
      {list.map((o) => (
        <button key={o.id} type="button" className="ob-opt" aria-pressed={value === o.id} onClick={() => onPick(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );

  let body: React.ReactNode = null;
  let cta: { label: string; onClick: () => void; disabled?: boolean } | null = null;
  let under: string | null = null;

  if (step === "kids") {
    body = (
      <>
        <p className="ob-kicker">דקה אחת, ונתאים את Gadit לילדים שלכם</p>
        <h1 className="ob-h">כמה ילדים לומדים אצלכם בבית?</h1>
        {options(KIDS, a.kids, (id) => pick({ kids: id }))}
      </>
    );
    under = PRICE_LINE;
  } else if (step === "grade") {
    body = (
      <>
        <h1 className="ob-h">באיזו כיתה הם?</h1>
        {a.kids !== "1" && <p className="ob-sub">אפשר לסמן כמה כיתות</p>}
        <div className="ob-opts">
          {GRADES.map((o) => (
            <button key={o.id} type="button" className="ob-opt" aria-pressed={(a.grades ?? []).includes(o.id)} onClick={() => toggleGrade(o.id)}>
              {o.label}
            </button>
          ))}
        </div>
      </>
    );
    cta = { label: "להמשך", onClick: () => go(i + 1), disabled: (a.grades ?? []).length === 0 };
  } else if (step === "focus") {
    body = (
      <>
        <h1 className="ob-h">במה הכי תרצו לעזור להם עכשיו?</h1>
        <p className="ob-sub">אפשר לסמן עד שתיים</p>
        <div className="ob-opts is-two">
          {FOCUS.map((o) => (
            <button key={o.id} type="button" className="ob-opt" aria-pressed={(a.focus ?? []).includes(o.id)} onClick={() => toggleFocus(o.id)}>
              {o.label}
            </button>
          ))}
        </div>
      </>
    );
    cta = { label: "להמשך", onClick: () => go(i + 1), disabled: (a.focus ?? []).length === 0 };
  } else if (step === "why") {
    body = (
      <>
        <h1 className="ob-h">מילים הן כמו פאזל</h1>
        <p className="ob-sub">ככה נראה משפט מספר הלימוד לילד שדילג על שלוש מילים</p>
        <p className={solved ? "ob-puzzle is-solved" : "ob-puzzle"} aria-live="polite">
          {PUZZLE.map((x, n) =>
            typeof x === "string" ? (
              <span key={n}>{x} </span>
            ) : (
              <span key={n} className="ob-piece">
                <span>{x.w}</span>{" "}
              </span>
            )
          )}
        </p>
        {!solved ? (
          <button type="button" className="ob-solve" onClick={() => { setSolved(true); track("onb_puzzle_solved"); }}>
            להשלים את החלקים החסרים
          </button>
        ) : (
          <ul className="ob-points">
            <li>ילד שמדלג על מילה שהוא לא מבין מאבד חלק מהתמונה</li>
            <li>כמה חלקים חסרים, והוא כבר לא מבין את מה שקרא</li>
            <li>ב-Gadit הוא משלים כל חלק ברגע שהוא חסר</li>
          </ul>
        )}
      </>
    );
    cta = { label: "להמשך", onClick: () => go(i + 1), disabled: !solved };
  } else if (step === "feature") {
    const f = focus[Math.min(featureTab, focus.length - 1)];
    body = (
      <>
        <h1 className="ob-h">ככה לומדים את זה ב-Gadit</h1>
        {focus.length > 1 && (
          <div className="ob-tabs" role="tablist">
            {focus.map((x, n) => (
              <button key={x.id} type="button" role="tab" aria-selected={f.id === x.id} className="ob-tab" onClick={() => setFeatureTab(n)}>
                {x.label}
              </button>
            ))}
          </div>
        )}
        <Shot src={f.img} alt={f.show} tall={f.tall} h="min(46vh, 380px)" />
        <p className="ob-cap">{f.show}</p>
      </>
    );
    cta = { label: "להמשך", onClick: () => go(i + 1) };
  } else if (step === "try") {
    const w = tried === null ? null : DATA.hands[tried];
    body = (
      <>
        <h1 className="ob-h">נסו בעצמכם, געו במילה</h1>
        <div className="ob-words">
          {DATA.hands.map((h, n) => (
            <button key={h.word} type="button" className="ob-word" aria-pressed={tried === n} onClick={() => { setTried(n); track("onb_try_word"); }}>
              {h.word}
            </button>
          ))}
        </div>
        {w ? (
          <div className="ob-entry" key={w.word}>
            <div className="ob-entry-head">
              <span className="ob-entry-word">{w.word}</span>
              <span className="ob-entry-label">הגדרות</span>
            </div>
            <ol className="ob-defs">
              {w.meanings.map((m) => (
                <li key={m.m}>
                  <p className="ob-def">{m.m}</p>
                  {m.ex && <p className="ob-ex">{m.ex}</p>}
                </li>
              ))}
            </ol>
            {w.total > w.meanings.length && <p className="ob-more">ועוד {w.total - w.meanings.length} הגדרות ב-Gadit</p>}
          </div>
        ) : (
          <p className="ob-hint">זה דף המילה האמיתי, כמו שהילדים רואים אותו</p>
        )}
      </>
    );
    cta = { label: "להמשך", onClick: () => go(i + 1), disabled: tried === null };
  } else if (step === "like") {
    body = (
      <>
        <h1 className="ob-h">מה הם הכי אוהבים?</h1>
        <div className="ob-opts is-two">
          {LIKES.map((o) => (
            <button key={o.id} type="button" className="ob-opt" aria-pressed={a.like === o.id} onClick={() => save({ like: o.id })}>
              {o.label}
            </button>
          ))}
        </div>
        {like ? (
          <div className="ob-reveal" key={like.id}>
            <Shot src={like.img} alt={like.game} tall={like.tall} h="min(30vh, 250px)" />
            <p className="ob-cap">
              <b>{like.game}</b>, מהמילים שהילדים פגשו
            </p>
          </div>
        ) : (
          <p className="ob-hint">בחרו, והמשחק המתאים יופיע כאן</p>
        )}
      </>
    );
    cta = { label: "להמשך", onClick: () => go(i + 1), disabled: !a.like };
  } else if (step === "week") {
    body = (
      <>
        <h1 className="ob-h">מה הייתם רוצים לראות בסוף כל שבוע?</h1>
        {options(WEEK, a.week, (id) => pick({ week: id }))}
      </>
    );
  } else if (step === "parents") {
    body = (
      <>
        <h1 className="ob-h">רואים כל מילה שהילד חיפש</h1>
        <div className="ob-pair">
          <Shot src="/fam/screens/he/dashboard.webp" alt="לוח ההורים" tall h="min(40vh, 330px)" />
          <Shot src="/fam/screens/he/alerts.webp" alt="ההתראות להורים" tall h="min(40vh, 330px)" />
        </div>
        <ul className="ob-points">
          <li>לוח ההורים: המילים, התרגול וההתקדמות של כל ילד</li>
          <li>הודעה אליכם כשהילד מסיים הכתבה</li>
          <li>מצב ילדים: מרחב סגור, בלי זרים ובלי פיד שגולשים בו</li>
        </ul>
      </>
    );
    cta = { label: "להמשך", onClick: () => go(i + 1) };
  } else if (step === "plan") {
    body = (
      <>
        <h1 className="ob-h">{grades.length > 1 ? "המסכים של הילדים מוכנים" : `המסך של ${grade.name} מוכן`}</h1>
        {grades.length > 1 && (
          <div className="ob-tabs" role="tablist">
            {grades.map((g, n) => (
              <button key={g.id} type="button" role="tab" aria-selected={grade.id === g.id} className="ob-tab" onClick={() => { setPlanTab(n); setOpenWord(null); }}>
                {g.label}
              </button>
            ))}
          </div>
        )}
        <div className="ob-kid">
          <div className="ob-kid-game">
            <Image src={grade.game.img} alt="" width={960} height={640} unoptimized loading="eager" />
            <div>
              <span className="ob-kid-label">המשחק הראשון</span>
              <b>{grade.game.title}</b>
              <span className="ob-kid-min">10 דקות ביום</span>
            </div>
          </div>
          <span className="ob-kid-label">חמש המילים הראשונות, געו במילה</span>
          <div className="ob-chips">
            {words.map((w, n) => (
              <button key={w.word} type="button" className="ob-chip" aria-pressed={openWord === n} onClick={() => setOpenWord(openWord === n ? null : n)}>
                {w.word}
              </button>
            ))}
          </div>
          <p className="ob-chip-def">{openWord === null ? " " : words[openWord].m}</p>
        </div>
        <p className="ob-price">
          14 ימים בחינם, אחר כך ₪19.90 לחודש
          <span>מנוי אחד לכל המשפחה, עד חמישה ילדים</span>
        </p>
        <p className="ob-cred">הצוות של Gadit לימד מעל 15,000 לומדים ב-15 שנים</p>
      </>
    );
    cta = { label: "להמשך", onClick: () => go(i + 1) };
  } else if (step === "story") {
    body = (
      <>
        <p className="ob-kicker">רגע לפני שממשיכים</p>
        <h1 className="ob-h">אמא שכבר משתמשת ב-Gadit מספרת</h1>
        <figure className="ob-story">
          <blockquote>
            <p>לימדתי אותם הרגל אחד: לא מבינים מילה? פותחים Gadit.</p>
            <p>היום הם כבר לא באים לשאול אותי על כל דבר, הם בודקים לבד.</p>
            <p>ובסופי שבוע אנחנו עוברים יחד על המילים החדשות של השבוע, ומשחקים בהן.</p>
          </blockquote>
          <figcaption>
            <Image src="/testimonials/reut-arbel.webp" alt="" width={56} height={56} unoptimized />
            <span>רעות ארבל, אמא לשלושה</span>
          </figcaption>
        </figure>
      </>
    );
    cta = { label: "להמשך", onClick: () => go(i + 1) };
  } else if (step === "signup") {
    body = (
      <>
        <div className="ob-ready" aria-hidden>
          ✓
        </div>
        <h1 className="ob-h">המסך של הילדים ולוח ההורים שלכם מוכנים</h1>
        <p className="ob-sub">פותחים חשבון כדי לשמור אותם, ומתחילים 14 ימים בחינם</p>
        <ul className="ob-points is-plain">
          <li>אנחנו שומרים את המייל שלכם ואת התשובות שעניתם, כדי לבנות את החשבון</li>
          <li>את שמות הילדים תוסיפו אחר כך, בתוך Gadit</li>
        </ul>
      </>
    );
    cta = { label: user ? "להמשך לתשלום" : "פותחים חשבון", onClick: toCheckout };
    under = "14 ימים בחינם, אחר כך ₪19.90 לחודש או ₪199 לשנה";
  }

  return (
    <main className="ob" dir="rtl" lang="he">
      <header className="ob-top">
        {i > 0 ? (
          <button type="button" className="ob-back" aria-label="חזרה" onClick={() => window.history.back()}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
              <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : (
          <span className="ob-back is-empty" />
        )}
        <div className="ob-bar" role="progressbar" aria-valuemin={1} aria-valuemax={TOTAL} aria-valuenow={i + 1}>
          <span style={{ width: `${((i + 1) / TOTAL) * 100}%` }} />
        </div>
        <span className="ob-count">
          {i + 1} מתוך {TOTAL}
        </span>
      </header>
      <section className="ob-body" key={step}>
        {body}
      </section>
      <footer className="ob-foot">
        {cta && (
          <button type="button" className="ob-cta" onClick={cta.onClick} disabled={cta.disabled}>
            {cta.label}
          </button>
        )}
        {under && <p className="ob-under">{under}</p>}
        {step !== "signup" && !user && (
          <button type="button" className="ob-skip" onClick={toCheckout}>
            כבר מכירים? להרשמה
          </button>
        )}
        {/* The logo sits in the middle under the button here, not in the corner (Gadi 2026-12-08). */}
        <span className="ob-brand">
          <GaditBrand />
        </span>
      </footer>
    </main>
  );
}
