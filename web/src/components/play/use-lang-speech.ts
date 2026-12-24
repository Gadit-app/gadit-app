"use client";

/**
 * Speech in the language of a game's content (Gadi 2026-12-24: every game in
 * every language). Hebrew keeps the games' Hebrew voice (useSpeech in
 * GameSyllables, with its fixes for lone syllables); every other language
 * asks /api/tts with its own language, and without the app's voice (no
 * account, the free plan, offline) the device's voice in that language reads.
 * Each text is fetched once per visit.
 */
import { useCallback, useEffect, useRef } from "react";
import { useAuth } from "@/lib/auth-context";
import { useSpeech } from "./GameSyllables";

/** The device voice's language tag (a bare code is not known to most engines). */
const BCP47: Record<string, string> = {
  en: "en-US", ar: "ar-SA", ru: "ru-RU", es: "es-ES", pt: "pt-BR", fr: "fr-FR", de: "de-DE", cs: "cs-CZ", sk: "sk-SK",
  it: "it-IT", ja: "ja-JP", hi: "hi-IN", am: "am-ET", uk: "uk-UA", tr: "tr-TR", pl: "pl-PL", fa: "fa-IR", id: "id-ID",
  nl: "nl-NL", el: "el-GR", zu: "zu-ZA", vi: "vi-VN", fil: "fil-PH", af: "af-ZA", sw: "sw-KE", "zh-CN": "zh-CN",
  "zh-TW": "zh-TW", ko: "ko-KR", th: "th-TH", bn: "bn-BD", da: "da-DK", hu: "hu-HU", xh: "xh-ZA", nso: "nso-ZA",
  tn: "tn-ZA", st: "st-ZA", ts: "ts-ZA", ss: "ss-ZA", ve: "ve-ZA", nr: "nr-ZA",
};

export type LangSpeech = { speak: (text: string) => Promise<boolean>; stop: () => void };

function useOtherSpeech(lang: string): LangSpeech {
  const { user } = useAuth();
  const cache = useRef(new Map<string, Promise<string | null>>());
  const current = useRef<HTMLAudioElement | null>(null);
  const cut = useRef<(() => void) | null>(null);
  const gen = useRef(0);
  const closed = useRef(false);

  const fetchUrl = useCallback((text: string): Promise<string | null> => {
    const key = `${lang}\n${text}`;
    const hit = cache.current.get(key);
    if (hit) return hit;
    const p = (async () => {
      if (!user) return null;
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
          body: JSON.stringify({ text, lang }),
        });
        if (!res.ok) return null;
        return URL.createObjectURL(await res.blob());
      } catch { return null; }
    })();
    cache.current.set(key, p);
    // A failed call is asked again on the next tap, not pinned to the device voice.
    void p.then((u) => { if (!u && cache.current.get(key) === p) cache.current.delete(key); });
    return p;
  }, [user, lang]);

  const stop = useCallback(() => {
    gen.current++;
    if (current.current) { current.current.pause(); current.current = null; }
    try { window.speechSynthesis?.cancel(); } catch { /* no engine */ }
    const c = cut.current; cut.current = null; c?.();
  }, []);

  const speak = useCallback(async (text: string): Promise<boolean> => {
    if (closed.current) return false;
    stop();
    const mine = gen.current;
    const url = await fetchUrl(text);
    if (closed.current || gen.current !== mine) return false;
    let whole = true;
    await new Promise<void>((resolve) => {
      // Never wait on a sound that does not end (no device voice, blocked autoplay).
      const tm = setTimeout(() => { cut.current = null; resolve(); }, url ? 12000 : 6000);
      const done = () => { clearTimeout(tm); if (cut.current === stopped) cut.current = null; resolve(); };
      const stopped = () => { whole = false; clearTimeout(tm); resolve(); };
      cut.current = stopped;
      if (url) {
        const a = new Audio(url);
        current.current = a;
        a.onended = done;
        a.onerror = done;
        a.play().catch(done);
        return;
      }
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = BCP47[lang] ?? lang; u.rate = 0.85;
        u.onend = done; u.onerror = done;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      } catch { done(); }
    });
    return whole;
  }, [fetchUrl, stop, lang]);

  useEffect(() => { closed.current = false; return () => { closed.current = true; stop(); }; }, [stop]);
  return { speak, stop };
}

/** The speaker of a game whose content is in `lang`. */
export function useLangSpeech(lang: string): LangSpeech {
  const he = useSpeech();
  const other = useOtherSpeech(lang);
  return lang === "he" ? he : other;
}
