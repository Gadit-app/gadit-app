"use client";

/**
 * Permission before personal data leaves for an outside service (iOS app only).
 *
 * App Review, 2026-12-09, guidelines 5.1.1(i) and 5.1.2(i): the app sends
 * what the user types, says and photographs to OpenAI and Google for
 * processing, and the privacy policy alone is not enough. The app itself has
 * to say what is sent and to whom, and ask before the first send.
 *
 * How it works: mounted by the root layout only inside the iOS app. It shows
 * the sheet once when the app first opens, and it stands in front of every
 * request to a route that passes user content to those services. Until the
 * person allows it, such a request waits for their answer; after "Not now" it
 * is refused here, in the app, and nothing is sent. The answer is kept on the
 * device. Asking again happens on the next attempt to use such a feature.
 */

import { useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/lang-context";
import { useHref } from "@/lib/href";

const KEY = "gadit-ai-data-consent";

/** Routes that pass what the user typed, said or photographed to OpenAI or Google. */
const GATED = /^\/api\/(define|quick-define|check-sentence|transcribe|ocr|say|tts|more-examples|niqqud|passage-words|understand-sentence|word-question|word-idioms|quiz|reading-check|learn|bagrut|spell-set|generate-image|help-chat|journey|game-idea|dictation-sets|class-activity|school-sets\/words|play\/(arrow-clues|context|pairs|say-vowel))(\/|\?|$)/;

type Copy = { title: string; lead: string; whatT: string; what: string; whoT: string; who: string; whyT: string; why: string; allow: string; later: string; policy: string; declined: string };

const COPY: Record<"en" | "he", Copy> = {
  en: {
    title: "Before you start",
    lead: "To explain a word, Gadit sends what you ask about to two outside services that process it for us. We need your permission first.",
    whatT: "What is sent",
    what: "The words and sentences you type, your voice when you use the microphone, and the photos of text you take or upload.",
    whoT: "Who receives it",
    who: "OpenAI and Google (Gemini). We do not attach your name or your email address.",
    whyT: "What it is used for",
    why: "To write the definitions, understand speech, read the text in a photo and read words aloud. Nothing else.",
    allow: "Allow and continue",
    later: "Not now",
    policy: "Privacy policy",
    declined: "Nothing was sent. Looking up words, the microphone and photos need this permission, and we will ask again when you use them.",
  },
  he: {
    title: "לפני שמתחילים",
    lead: "כדי להסביר מילה, Gadit שולח את מה ששאלתם לשני שירותים חיצוניים שמעבדים אותו בשבילנו. קודם צריך את הרשות שלכם.",
    whatT: "מה נשלח",
    what: "המילים והמשפטים שאתם מקלידים, הקול שלכם כשאתם משתמשים במיקרופון, והתמונות של טקסט שאתם מצלמים או מעלים.",
    whoT: "מי מקבל",
    who: "OpenAI ו-Google (Gemini). אנחנו לא מצרפים את השם או את כתובת המייל שלכם.",
    whyT: "בשביל מה",
    why: "כדי לכתוב את ההגדרות, להבין דיבור, לקרוא טקסט מתמונה ולהקריא מילים. ולא לשום דבר אחר.",
    allow: "מאשרים וממשיכים",
    later: "לא עכשיו",
    policy: "מדיניות הפרטיות",
    declined: "לא נשלח דבר. חיפוש מילים, המיקרופון והתמונות צריכים את הרשות הזאת, ונשאל שוב כשתשתמשו בהם.",
  },
};

function stored(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function pathOf(input: RequestInfo | URL): string {
  try {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const u = new URL(raw, window.location.origin);
    return u.origin === window.location.origin ? u.pathname : "";
  } catch {
    return "";
  }
}

export function AiDataConsent() {
  const { lang } = useLang();
  const href = useHref();
  const [open, setOpen] = useState(false);
  const [declined, setDeclined] = useState(false);
  const allowed = useRef(false);
  const waiting = useRef<((ok: boolean) => void)[]>([]);

  useEffect(() => {
    allowed.current = stored();
    const original = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      if (allowed.current || !GATED.test(pathOf(input))) return original(input, init);
      const ok = await new Promise<boolean>((resolve) => {
        waiting.current.push(resolve);
        setDeclined(false);
        setOpen(true);
      });
      if (ok) return original(input, init);
      return new Response(JSON.stringify({ error: "data_sharing_not_allowed" }), { status: 403, headers: { "Content-Type": "application/json" } });
    };
    // First opening of the app: ask once, before anything is looked up.
    const id = window.setTimeout(() => {
      if (!allowed.current) setOpen(true);
    }, 600);
    return () => {
      window.clearTimeout(id);
      window.fetch = original;
    };
  }, []);

  const answer = (ok: boolean) => {
    if (ok) {
      allowed.current = true;
      try {
        window.localStorage.setItem(KEY, "1");
      } catch {
        /* storage blocked: the answer holds for this visit */
      }
    }
    const list = waiting.current;
    waiting.current = [];
    list.forEach((resolve) => resolve(ok));
    if (ok) setOpen(false);
    else setDeclined(true);
  };

  if (!open) return null;
  const t = COPY[lang === "he" ? "he" : "en"];
  const rtl = lang === "he";
  return (
    <div className="adc" role="dialog" aria-modal="true" aria-labelledby="adc-title" dir={rtl ? "rtl" : "ltr"}>
      <style>{CSS}</style>
      <div className="adc-card">
        <h2 id="adc-title">{t.title}</h2>
        {declined ? (
          <>
            <p className="adc-lead">{t.declined}</p>
            <button type="button" className="adc-allow" onClick={() => answer(true)}>{t.allow}</button>
            <button type="button" className="adc-later" onClick={() => setOpen(false)}>{t.later}</button>
          </>
        ) : (
          <>
            <p className="adc-lead">{t.lead}</p>
            <dl>
              <dt>{t.whatT}</dt>
              <dd>{t.what}</dd>
              <dt>{t.whoT}</dt>
              <dd>{t.who}</dd>
              <dt>{t.whyT}</dt>
              <dd>{t.why}</dd>
            </dl>
            <button type="button" className="adc-allow" onClick={() => answer(true)}>{t.allow}</button>
            <button type="button" className="adc-later" onClick={() => answer(false)}>{t.later}</button>
            <a className="adc-policy" href={href("/privacy")}>{t.policy}</a>
          </>
        )}
      </div>
    </div>
  );
}

const CSS = `
.adc { position: fixed; inset: 0; z-index: 10050; background: rgba(11, 18, 32, .55); display: grid; place-items: center; padding: max(16px, env(safe-area-inset-top, 0px)) 16px max(16px, env(safe-area-inset-bottom, 0px)); overflow-y: auto; }
.adc-card { width: 100%; max-width: 460px; background: #fff; color: #0B1220; border-radius: 22px; padding: 22px 20px 16px; display: grid; gap: 12px; font-family: var(--wb-he, 'Rubik', system-ui, sans-serif); box-shadow: 0 20px 60px rgba(11, 18, 32, .3); }
.adc-card h2 { margin: 0; font-size: 23px; font-weight: 800; text-align: center; }
.adc-lead { margin: 0; font-size: 15.5px; line-height: 1.5; color: #3F4856; text-align: center; }
.adc-card dl { margin: 0; display: grid; gap: 4px; background: #F2F6F4; border-radius: 16px; padding: 14px 16px; }
.adc-card dt { font-size: 13px; font-weight: 800; color: #155E75; }
.adc-card dd { margin: 0 0 8px; font-size: 15px; line-height: 1.45; }
.adc-card dd:last-child { margin-bottom: 0; }
.adc-allow { min-height: 52px; border: 0; border-radius: 99px; background: #0E7490; color: #fff !important; font: inherit; font-size: 17px; font-weight: 700; cursor: pointer; }
.adc-later { min-height: 44px; border: 0; background: none; color: #3F4856 !important; font: inherit; font-size: 15.5px; font-weight: 600; cursor: pointer; }
.adc-policy { text-align: center; font-size: 13.5px; color: #155E75; text-decoration: underline; text-underline-offset: 3px; }
.adc-allow:focus-visible, .adc-later:focus-visible, .adc-policy:focus-visible { outline: 2px solid #155E75; outline-offset: 2px; }
`;
