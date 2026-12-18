"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Lines } from "./RealScreens";

/**
 * "The whole text" on the Families and Individuals landing pages (Gadi
 * 2026-12-18): the three buttons the Reader (/read) shows under a photographed
 * or pasted text since 2026-12-10 (components/design/ReaderText.tsx), each on
 * its real screen. Pictures: public/landing/reader-tools/, cropped from the
 * recorded demo (child account "נועם", the story "הגשם הראשון").
 *
 * Hebrew only. Hidden until Gadi approves the wording: READER_TOOLS_OPEN, and
 * ?tools=1 shows the section before that.
 */
export const READER_TOOLS_OPEN = false;

/** The button names are the Reader's own (lib/reader-study-i18n.json, "he"). */
const HE = {
  kicker: "אחרי הצילום",
  title: "כל הטקסט, ברור מהשורה הראשונה",
  lead: "קשה להבין את הטקסט כולו, ולא רק מילה אחת?\nמתחת לטקסט שצילמתם או הדבקתם מחכים שלושה כפתורים.",
  tools: [
    { btn: "להפוך לטקסט פשוט", body: "רואים כל שורה מהמקור, ומתחתיה אותה שורה בשפה פשוטה.\nאפשר גם לקרוא רק את הטקסט הפשוט." },
    { btn: "לשמוע את הטקסט", body: "מקשיבים לטקסט כולו בקול.\nאת הקובץ אפשר להוריד ולשמוע שוב בכל זמן." },
    { btn: "להמחיש את הטקסט", body: "רואים את הטקסט בתמונות.\nכל תמונה מראה קטע אחר מהטקסט." },
  ],
  altLines: "שורה מול שורה: כל שורה מהמקור ומתחתיה אותה שורה בשפה פשוטה",
  altListen: "הטקסט בקול, עם קישור להורדת הקובץ",
  altPicture: "הטקסט בתמונות",
};

const IMG = "/landing/reader-tools";

/** For a page without its own search params: open, or ?tools=1. Wrap it in <Suspense>. */
export function ReaderToolsGate({ children }: { children: React.ReactNode }) {
  const params = useSearchParams();
  return READER_TOOLS_OPEN || params?.get("tools") === "1" ? children : null;
}

/** The section's content; the page wraps it in its own band. */
export function ReaderToolsShowcase({ page }: { page: "families" | "individuals" }) {
  const c = HE;
  const fam = page === "families";
  return (
    <div className={fam ? "rts" : "rts is-ind"}>
      <style>{CSS}</style>
      <div className="rts-head">
        <div className={fam ? "fam-kicker" : "ind-kicker"}>{c.kicker}</div>
        <h2 className={fam ? "fam-h2" : "ind-h2 ind-center"}>{c.title}</h2>
        <p className={fam ? "fam-body fam-body-center" : "ind-body ind-center"}><Lines text={c.lead} /></p>
      </div>
      <ul className="rts-list">
        {c.tools.map((t, i) => (
          <li key={t.btn} className="rts-card">
            <div className="rts-text">
              <span className={i === 0 ? "rts-btn is-filled" : "rts-btn"}>
                {i === 1 && (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M11 5 6 9H2v6h4l5 4V5z" />
                    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                    <path d="M19 5a10 10 0 0 1 0 14" />
                  </svg>
                )}
                {t.btn}
              </span>
              <p className="rts-say"><Lines text={t.body} /></p>
            </div>
            <div className="rts-visual">
              {i === 0 && (
                <div className="rts-shot">
                  <Image src={`${IMG}/line-by-line.webp`} alt={c.altLines} width={1090} height={590} sizes="(max-width: 860px) 92vw, 560px" />
                </div>
              )}
              {i === 1 && (
                <div className="rts-shot">
                  <Image src={`${IMG}/listen.webp`} alt={c.altListen} width={1200} height={271} sizes="(max-width: 860px) 92vw, 560px" />
                </div>
              )}
              {i === 2 && (
                <div className="rts-pics">
                  {[1, 2, 3, 4].map((n) => (
                    <Image key={n} src={`${IMG}/picture-${n}.webp`} alt={`${c.altPicture} ${n}/4`} width={640} height={640} sizes="(max-width: 860px) 45vw, 290px" />
                  ))}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const CSS = `
/* Cards as wide as the page's own feature cards (Families 1100, Individuals 1060). */
.rts { max-width: 1140px; margin: 0 auto; padding: 0 20px; box-sizing: border-box; }
.rts-head { max-width: 720px; margin: 0 auto 36px; text-align: center; }
.rts-head .fam-body, .rts-head .ind-body { margin-bottom: 0; }
.rts-head p span { text-wrap: balance; }
.rts-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 22px; }
.rts-card { background: #fff; border-radius: 28px; padding: 34px 40px; display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 44px; align-items: center;
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.7), 0 2px 6px rgba(16,40,60,0.08), 0 30px 64px -22px rgba(16,40,60,0.32), 0 0 0 1px rgba(15,72,68,0.05); }
.rts-text { display: grid; gap: 14px; justify-items: start; text-align: start; }
/* The Reader's own button, as it looks under the text (ReaderText.tsx). */
.rts-btn { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; font-size: 15px; line-height: 1.2; padding: 9px 18px; border-radius: 999px; border: 1.5px solid #165E76; background: #fff; color: #165E76; white-space: nowrap; }
.rts-btn.is-filled { background: #165E76; color: #fff; }
.rts-say { margin: 0; font-size: 17.5px; line-height: 1.75; color: #374151; }
.rts-say span { text-wrap: balance; }
.rts-say span:first-child { font-weight: 700; color: #1E293B; }
.rts-visual { min-width: 0; }
.rts-shot { border-radius: 18px; overflow: hidden; line-height: 0; background: #fff; border: 1px solid rgba(15,72,68,0.10); box-shadow: 0 14px 30px -18px rgba(16,40,60,0.35); }
.rts-shot img { width: 100%; height: auto; display: block; }
/* The four pictures fill the same column as the screens above them. */
.rts-pics { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.rts-pics img { width: 100%; height: auto; aspect-ratio: 1; object-fit: cover; display: block; border-radius: 14px; box-shadow: 0 10px 22px -14px rgba(16,40,60,0.45); }
/* The Individuals bands already keep 20px from the screen edge. */
.rts.is-ind { max-width: 1060px; padding: 0; }
@media (max-width: 860px) {
  .rts:not(.is-ind) { padding: 0 14px; }
  .rts-head { margin-bottom: 26px; }
  .rts-card { grid-template-columns: minmax(0, 1fr); gap: 20px; padding: 26px 18px 20px; border-radius: 24px; }
  .rts-text { justify-items: center; text-align: center; }
  .rts-say { font-size: 16.5px; }
  .rts-shot { border-radius: 14px; }
  .rts-pics { gap: 8px; }
  .rts-pics img { border-radius: 12px; }
}
`;
