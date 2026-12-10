"use client";

/**
 * ReaderText — renders a whole passage as tappable words for the Reader
 * (/read), with two comprehension layers:
 *   - WORD level: tap any word for its meaning in context (WordPopover), which
 *     now also SPEAKS the word in the passage's own language (TTS).
 *   - SENTENCE level: a small "understand this sentence" control after each
 *     sentence opens a plain-language explanation in the reader's language
 *     (SentencePopover). Mental model: tap smaller = word, tap bigger = sentence.
 * Plus a GREEN CHECK on every word already opened, and reviewed state lifted to
 * the page for the progress bar. Gadi 2026-09-03.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { useLang } from "@/lib/lang-context";
import { useAuth } from "@/lib/auth-context";
import { WaitText } from "@/components/WaitText";
import { studyKey, type Study, type Takeaway } from "@/lib/reader-study-shared";
import STUDY_I18N from "@/lib/reader-study-i18n.json";
import { WordPopover } from "./WordPopover";
import { QText, stopBubble } from "@/components/play/QText";
import { SentencePopover } from "./SentencePopover";
import { tokenizeWords, wordKey, UNSURE_MARK } from "@/lib/tokenize-words";

type Props = {
  text: string;
  /** Normalized keys (wordKey) of words already reviewed. */
  reviewed: Set<string>;
  /** Called with the raw word when its popover opens. */
  onReview: (word: string) => void;
  /** Normalized keys (wordKey) of the harder words to highlight for attention
   *  (Gadi 2026-09-19). Empty until the background analysis returns. */
  hardKeys?: Set<string>;
  /** Localized tooltip + aria-label for the per-sentence "understand" control
   *  (from the Reader's copy table); English fallback. */
  understandLabel?: string;
  /** aria-label of a word the photo reader could not read (⟦?⟧). */
  unsureLabel?: string;
  /** The whole-text study once it is ready (the reading check uses its word meanings). */
  onStudy?: (study: Study | null) => void;
};

/** Detect the passage's dominant script so TTS speaks each word in the text's
 *  OWN language (e.g. Hebrew for a Russian-UI reader), not the UI language.
 *  Script-based: exact for Hebrew/Arabic/Cyrillic/Greek/CJK/etc.; Latin scripts
 *  fall back to English (the common case), which Web Speech reads acceptably. */
function detectTextLang(text: string): string {
  const c: Record<string, number> = {};
  const bump = (k: string) => { c[k] = (c[k] ?? 0) + 1; };
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 0x0590 && cp <= 0x05ff) bump("he");
    else if ((cp >= 0x0600 && cp <= 0x06ff) || (cp >= 0x0750 && cp <= 0x077f)) bump("ar");
    else if (cp >= 0x0400 && cp <= 0x04ff) bump("ru");
    else if (cp >= 0x0370 && cp <= 0x03ff) bump("el");
    else if (cp >= 0x0900 && cp <= 0x097f) bump("hi");
    else if (cp >= 0x0e00 && cp <= 0x0e7f) bump("th");
    else if ((cp >= 0x3040 && cp <= 0x309f) || (cp >= 0x30a0 && cp <= 0x30ff)) bump("ja");
    else if (cp >= 0xac00 && cp <= 0xd7a3) bump("ko");
    else if (cp >= 0x4e00 && cp <= 0x9fff) bump("zh-CN");
    else if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a)) bump("en");
  }
  let best = "en", bestN = 0;
  for (const [k, n] of Object.entries(c)) if (n > bestN) { best = k; bestN = n; }
  return best;
}

const SENTENCE_END = /[.!?؟।。！？]/;

type Tok = ReturnType<typeof tokenizeWords>[number];
type Sentence = { toks: Array<{ tok: Tok; gi: number }>; words: number; text: string };

/** Group the flat token stream into sentences, preserving each token's global
 *  index (for the word-context window). A sentence closes on terminal
 *  punctuation or a line break; the trailing chunk flushes as a final one. */
function toSentences(tokens: Tok[]): Sentence[] {
  const out: Sentence[] = [];
  let cur: Array<{ tok: Tok; gi: number }> = [];
  let words = 0;
  const flush = () => {
    if (cur.length === 0) return;
    out.push({ toks: cur, words, text: cur.map((x) => x.tok.value).join("").trim() });
    cur = []; words = 0;
  };
  tokens.forEach((tok, gi) => {
    cur.push({ tok, gi });
    if (tok.type === "word") words += 1;
    // The "?" of an unread-word mark is not the end of a sentence.
    else if (SENTENCE_END.test(tok.value.split(UNSURE_MARK).join("")) || tok.value.includes("\n")) flush();
  });
  flush();
  return out;
}

/** The whole-text study and its pictures (Gadi 2026-12-09). The study itself
 *  is written in the interface language. */
type StudyCopy = (typeof STUDY_I18N)["en"];
const fill = (t: string, a: string | number, b: string | number = "") => t.replace("{a}", String(a)).replace("{b}", String(b));
/** The study's labels in the interface language (lib/reader-study-i18n.json, 41 languages, Gadi approved 2026-12-10). */
function studyUi(lang: string) {
  const t = (STUDY_I18N as Record<string, StudyCopy>)[lang] ?? STUDY_I18N.en;
  return {
    ...t,
    progress: (a: number, b: number) => (b ? fill(t.progress, a, b) : t.explaining),
    lines: (first: string, only: string) => (only ? fill(t.theLine, first) : fill(t.fromLine, first)),
  };
}

type ArtScene = { from: number; to: number; caption: string; url: string };

/** "Listen to the text" (Gadi 2026-12-10). Hebrew and English until the
 *  wording is approved; then the other languages. */
const AUDIO_UI: Record<"he" | "en", { listen: string; making: string; title: string; download: string }> = {
  en: { listen: "Listen to the text", making: "Reading the text aloud, a few seconds", title: "The text read aloud", download: "Download the audio file" },
  he: { listen: "לשמוע את הטקסט", making: "מקריאים את הטקסט בקול, כמה שניות", title: "הטקסט בקול", download: "להוריד את קובץ האודיו" },
};

/** A blank line between two lines of the text, also when the empty line holds
 *  invisible marks (a right-to-left mark or a zero-width space, common in text
 *  copied from a web page): Gadi 2026-12-10, the gap after a poem's title and
 *  author was lost in the simple view. */
const BLANK_LINE = /\n[\s​-‏‪-‮⁠-⁩﻿]*\n/;

/** The opening words of a line, to say where a picture starts. */
function firstWords(t: string | undefined): string {
  const w = (t ?? "").replace(/\s+/g, " ").trim().split(" ");
  return w.length > 5 ? w.slice(0, 5).join(" ").replace(/[,.;:]$/, "") + "…" : w.join(" ");
}

/** Plain text, with every unread-word mark (⟦?⟧ from /api/ocr) shown as a
 *  highlighted "?" that is never a tappable word (Gadi 2026-10-26). */
function OtherText({ value, label }: { value: string; label: string }) {
  if (!value.includes(UNSURE_MARK)) return <>{value}</>;
  const parts = value.split(UNSURE_MARK);
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < parts.length - 1 && (
            <span
              className="wb-reader-unsure"
              role="img"
              aria-label={label}
              title={label}
              style={{
                display: "inline-block", minWidth: "1.4em", padding: "0 5px", margin: "0 1px",
                borderRadius: 6, background: "#FEF3C7", border: "1px solid #F59E0B",
                color: "#92400E", fontWeight: 800, textAlign: "center", lineHeight: 1.35,
              }}
            >
              ?
            </span>
          )}
        </span>
      ))}
    </>
  );
}

export function ReaderText({ text, reviewed, onReview, hardKeys, understandLabel = "Understand this sentence", unsureLabel = "Unclear word", onStudy }: Props) {
  const { lang } = useLang();
  const tokens = useMemo(() => tokenizeWords(text), [text]);
  const textLang = useMemo(() => detectTextLang(text), [text]);
  const sentences = useMemo(() => toSentences(tokens), [tokens]);

  const [popover, setPopover] = useState<{ word: string; anchor: HTMLElement; context: string; preset?: string } | null>(null);
  const [sentPop, setSentPop] = useState<{ sentence: string; anchor: HTMLElement; si: number } | null>(null);
  const { user } = useAuth();
  const ui = studyUi(lang);

  // The whole text is read once, line by line in context (lib/reader-study.ts).
  // The lines are sent exactly as shown, so line i of the study is sentence i.
  const sentTexts = useMemo(() => sentences.map((s) => s.text), [sentences]);
  // Every text of two or more real sentences is studied (Gadi 2026-12-10: open to all subscribers).
  const studyable = useMemo(() => sentences.filter((s) => s.words >= 3).length >= 2, [sentences]);
  const [study, setStudy] = useState<{ for: string; state: "loading" | "ready" | "error"; data?: Study; total?: number } | null>(null);
  const textId = useMemo(() => lang + "\n" + sentTexts.join("\n"), [lang, sentTexts]);
  useEffect(() => {
    if (!user || !studyable) return;
    let cancelled = false;
    const t = window.setTimeout(async () => {
      setStudy({ for: textId, state: "loading" });
      try {
        const res = await fetch("/api/reader-study", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
          body: JSON.stringify({ sentences: sentTexts, lang }),
        });
        if (!res.ok || !res.body) { if (!cancelled) setStudy({ for: textId, state: "error" }); return; }
        // A text read before comes back whole; a new one streams its steps
        // (the overview, then each checked group of lines as it is ready).
        if (!(res.headers.get("content-type") ?? "").includes("ndjson")) {
          const json = (await res.json()) as Study;
          if (!cancelled) setStudy(json?.lines?.length ? { for: textId, state: "ready", data: json } : { for: textId, state: "error" });
          return;
        }
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        let partial: Study | null = null;
        let total = 0;
        let finished = false;
        for (;;) {
          const { done, value } = await reader.read();
          if (done || cancelled) break;
          buf += dec.decode(value, { stream: true });
          let nl: number;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const row = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (!row) continue;
            let m: { t?: string; about?: Study["about"]; lines?: Study["lines"] | number; study?: Study };
            try { m = JSON.parse(row); } catch { continue; }
            if (m.t === "about" && m.about) {
              total = typeof m.lines === "number" ? m.lines : 0;
              partial = { v: 1, about: m.about, lines: [], checked: false, fixes: [], cut: false };
            } else if (m.t === "lines" && Array.isArray(m.lines)) {
              const got = m.lines;
              const base = partial as Study | null;
              if (base) partial = { ...base, lines: [...base.lines.filter((l) => !got.some((g) => g.i === l.i)), ...got].sort((a, b) => a.i - b.i) };
            } else if (m.t === "done" && m.study) {
              partial = m.study;
              finished = true;
            }
            if (!cancelled) {
              const ok = !!partial?.lines.length;
              setStudy(finished ? { for: textId, state: "ready", data: partial ?? undefined } : { for: textId, state: "loading", data: partial ?? undefined, total });
              if (m.t === "error") setStudy(ok ? { for: textId, state: "ready", data: partial ?? undefined } : { for: textId, state: "error" });
            }
          }
        }
        if (!cancelled && !finished) setStudy(partial?.lines.length ? { for: textId, state: "ready", data: partial } : { for: textId, state: "error" });
      } catch {
        if (!cancelled) setStudy({ for: textId, state: "error" });
      }
    }, 400);
    return () => { cancelled = true; window.clearTimeout(t); };
  }, [user, studyable, textId, sentTexts, lang]);
  const st = study && study.for === textId ? study : null;
  const lineOf = (si: number) => st?.data?.lines.find((l) => l.i === si) ?? null;
  const readyStudy = st?.state === "ready" ? st.data ?? null : null;
  useEffect(() => { onStudy?.(readyStudy); }, [readyStudy, onStudy]);

  // "Illustrate the text": the scenes of the text, one picture each.
  const [art, setArt] = useState<{ for: string; state: "loading" | "ready" | "error"; scenes?: ArtScene[] } | null>(null);
  const artNow = art && art.for === textId ? art : null;
  async function illustrate() {
    if (!user) return;
    setArt({ for: textId, state: "loading" });
    try {
      const res = await fetch("/api/reader-illustrate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ sentences: sentTexts, lang }),
      });
      const json = res.ok ? ((await res.json()) as { scenes?: ArtScene[] }) : null;
      setArt(json?.scenes?.length ? { for: textId, state: "ready", scenes: json.scenes } : { for: textId, state: "error" });
    } catch {
      setArt({ for: textId, state: "error" });
    }
  }

  // "Listen to the text" (Gadi 2026-12-10): the whole text read aloud in its
  // own language, made into one audio file to play while following the text
  // or to download (/api/reader-audio). On only with /read?audio=1 (kept on
  // the device) until Gadi approves the wording; Hebrew and English till then.
  const [audioOn] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      const q = new URLSearchParams(window.location.search).get("audio");
      if (q === "1") window.localStorage.setItem("gadit-reader-audio", "1");
      if (q === "0") window.localStorage.removeItem("gadit-reader-audio");
      return window.localStorage.getItem("gadit-reader-audio") === "1";
    } catch {
      return false;
    }
  });
  const aui = AUDIO_UI[lang === "he" ? "he" : "en"];
  const [audio, setAudio] = useState<{ for: string; state: "loading" | "ready" | "error"; url?: string } | null>(null);
  const audioNow = audio && audio.for === textId ? audio : null;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  async function makeAudio() {
    if (!user) return;
    setAudio({ for: textId, state: "loading" });
    try {
      const res = await fetch("/api/reader-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        // Each sentence as it stands, line breaks included, so a blank line
        // between stanzas is a longer pause.
        body: JSON.stringify({ sentences: sentences.map((s) => s.toks.map(({ tok }) => tok.value).join("")), textLang, title: st?.data?.about.title ?? "" }),
      });
      const json = res.ok ? ((await res.json()) as { url?: string }) : null;
      setAudio(json?.url ? { for: textId, state: "ready", url: json.url } : { for: textId, state: "error" });
    } catch {
      setAudio({ for: textId, state: "error" });
    }
  }
  // It starts on its own once it is ready (a browser that blocks that leaves the play button).
  useEffect(() => {
    if (audioNow?.state === "ready") audioRef.current?.play().catch(() => {});
  }, [audioNow?.state, audioNow?.url]);

  // "Make the text simple": every line rewritten in everyday words, in the
  // text's own language, from the checked study (/api/reader-simple).
  // Open to all with the study (Gadi approved the wording 2026-12-10).
  const [simple, setSimple] = useState<{ for: string; state: "loading" | "ready" | "error"; lines?: Record<number, string> } | null>(null);
  const simpleNow = simple && simple.for === textId ? simple : null;
  const [view, setView] = useState<"orig" | "simple" | "both">("orig");
  async function makeSimple() {
    if (!user) return;
    setSimple({ for: textId, state: "loading" });
    try {
      const res = await fetch("/api/reader-simple", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ sentences: sentTexts, lang, textLang }),
      });
      const json = res.ok ? ((await res.json()) as { lines?: { i: number; simple: string }[] }) : null;
      if (json?.lines?.length) {
        setSimple({ for: textId, state: "ready", lines: Object.fromEntries(json.lines.map((l) => [l.i, l.simple])) });
        setView("simple");
      } else setSimple({ for: textId, state: "error" });
    } catch {
      setSimple({ for: textId, state: "error" });
    }
  }
  const simpleShown = view !== "orig" && simpleNow?.state === "ready" && !!simpleNow.lines;

  // "How can you use this in life?" at the end of the text: the message in one
  // sentence, moments from the reader's own life to use it in, a question back
  // (/api/reader-takeaway). Made as soon as the study is ready. Open to all with
  // the study, labels in 41 languages (Gadi approved 2026-12-10).
  const tui = { title: ui.takeTitle, making: ui.takeMaking, message: ui.takeMessage, life: ui.takeLife, ask: ui.takeAsk };
  const [take, setTake] = useState<{ for: string; state: "loading" | "ready" | "error"; data?: Takeaway } | null>(null);
  const takeNow = take && take.for === textId ? take : null;
  const takeWanted = !!user && st?.state === "ready";
  async function loadTakeaway() {
    if (!user) return;
    setTake({ for: textId, state: "loading" });
    // Never a wait without end (Gadi 2026-12-10: "thinking for minutes"): after
    // 90 seconds the card says so and offers to try again.
    const ctl = new AbortController();
    const timer = window.setTimeout(() => ctl.abort(), 90000);
    try {
      const res = await fetch("/api/reader-takeaway", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ sentences: sentTexts, lang }),
        signal: ctl.signal,
      });
      const json = res.ok ? ((await res.json()) as { takeaway?: Takeaway }) : null;
      setTake(json?.takeaway?.message ? { for: textId, state: "ready", data: json.takeaway } : { for: textId, state: "error" });
    } catch {
      setTake({ for: textId, state: "error" });
    } finally {
      window.clearTimeout(timer);
    }
  }
  const loadTakeRef = useRef(loadTakeaway);
  useEffect(() => { loadTakeRef.current = loadTakeaway; });
  // Made as soon as the study is ready, so it waits at the end of the text.
  useEffect(() => {
    if (!takeWanted || takeNow) return;
    const t = window.setTimeout(() => { void loadTakeRef.current(); }, 300);
    return () => window.clearTimeout(t);
  }, [takeWanted, takeNow, textId]);

  // The phrase around a tapped word, so the definition is the sense that fits
  // THIS passage (Gadit's promise), not the word's generic first meaning.
  function contextAround(i: number): string {
    return tokens.slice(Math.max(0, i - 25), i + 26).map((t) => t.value).join("").trim();
  }
  function openWord(word: string, i: number, anchor: HTMLElement, si: number) {
    onReview(word);
    // The study's meaning of this word in this line, when it has one. Else the
    // quick definition, with the line's explanation in front of the words
    // around it, so the sense is the one of this text.
    const line = lineOf(si);
    const k = studyKey(word);
    const hit = line?.words.find((w) => studyKey(w.w) === k) ?? line?.words.find((w) => w.w.split(/\s+/).map(studyKey).includes(k));
    const ctx = line ? `${line.plain} | ${sentences[si]?.text ?? ""}` : contextAround(i);
    setPopover({ word, anchor, context: ctx, preset: hit?.m });
  }

  return (
    <>
      {studyable && user && st && (
        <div className="wb-reader-study" style={{ marginBottom: 14, padding: "12px 14px", borderRadius: 14, background: "rgba(14,165,165,0.07)", border: "1px solid rgba(14,165,165,0.22)", fontSize: 14.5, lineHeight: 1.55 }}>
          {st.state === "loading" && !st.data && <WaitText text={ui.reading} live />}
          {st.data && (
            <>
              {(st.data.about.title || st.data.about.author) && (
                <div style={{ fontWeight: 700, marginBottom: 2 }}>
                  <QText text={[st.data.about.title, st.data.about.author, st.data.about.era].filter(Boolean).join(" · ")} />
                </div>
              )}
              {st.data.about.about && <div style={{ marginBottom: 6 }}><QText text={st.data.about.about} /></div>}
              {st.state === "loading" ? (
                <div style={{ color: "var(--ink-soft, #3F4856)", fontSize: 13.5 }}>
                  <WaitText text={ui.progress(st.data.lines.length, st.total ?? 0)} live />
                </div>
              ) : (
                <div style={{ color: "var(--ink-soft, #3F4856)", fontSize: 13.5 }}>
                  {ui.ready}{st.data.checked ? ` ${ui.checked}` : ""}
                </div>
              )}
              {st.state === "ready" && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10, alignItems: "center" }}>
                  {!simpleNow && (
                    <button type="button" onClick={makeSimple} className="wb-reader-simplify" style={{ font: "inherit", fontWeight: 700, fontSize: 14.5, padding: "8px 16px", borderRadius: 999, border: "1.5px solid var(--teal-deep, #0E7490)", background: "var(--teal-deep, #0E7490)", color: "#fff", cursor: "pointer" }}>
                      {ui.simplify}
                    </button>
                  )}
                  {!artNow && (
                    <button type="button" onClick={illustrate} className="wb-reader-illustrate" style={{ font: "inherit", fontWeight: 700, fontSize: 14.5, padding: "8px 16px", borderRadius: 999, border: "1.5px solid var(--teal-deep, #0E7490)", background: "#fff", color: "var(--teal-deep, #0E7490)", cursor: "pointer" }}>
                      {ui.illustrate}
                    </button>
                  )}
                  {audioOn && !audioNow && (
                    <button type="button" onClick={makeAudio} className="wb-reader-listen" style={{ font: "inherit", fontWeight: 700, fontSize: 14.5, padding: "8px 16px", borderRadius: 999, border: "1.5px solid var(--teal-deep, #0E7490)", background: "#fff", color: "var(--teal-deep, #0E7490)", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M11 5 6 9H2v6h4l5 4V5z" />
                        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                        <path d="M19 5a10 10 0 0 1 0 14" />
                      </svg>
                      {aui.listen}
                    </button>
                  )}
                </div>
              )}
              {audioNow?.state === "loading" && <div style={{ marginTop: 8 }}><WaitText text={aui.making} live /></div>}
              {audioNow?.state === "error" && (
                <div style={{ marginTop: 8 }}>
                  {ui.failed}{" "}
                  <button type="button" onClick={makeAudio} style={{ font: "inherit", fontWeight: 700, border: 0, background: "none", color: "var(--teal-deep, #0E7490)", textDecoration: "underline", cursor: "pointer", padding: 0 }}>{ui.again}</button>
                </div>
              )}
              {audioNow?.state === "ready" && audioNow.url && (
                <div className="wb-reader-audio" style={{ marginTop: 10, display: "grid", gap: 8 }}>
                  <div style={{ fontWeight: 700 }}>{aui.title}</div>
                  <audio ref={audioRef} controls preload="auto" src={audioNow.url} style={{ width: "100%" }} />
                  <a href={audioNow.url} target="_blank" rel="noopener noreferrer" style={{ justifySelf: "start", fontWeight: 700, color: "var(--teal-deep, #0E7490)", textDecoration: "underline" }}>
                    {aui.download}
                  </a>
                </div>
              )}
              {simpleNow?.state === "loading" && <div style={{ marginTop: 8 }}><WaitText text={ui.simplifying} live /></div>}
              {simpleNow?.state === "error" && (
                <div style={{ marginTop: 8 }}>
                  {ui.failed}{" "}
                  <button type="button" onClick={makeSimple} style={{ font: "inherit", fontWeight: 700, border: 0, background: "none", color: "var(--teal-deep, #0E7490)", textDecoration: "underline", cursor: "pointer", padding: 0 }}>{ui.again}</button>
                </div>
              )}
            </>
          )}
        </div>
      )}
      {simpleNow?.state === "ready" && (
        <div className="wb-reader-views" role="tablist" style={{ display: "flex", gap: 6, marginBottom: 12, flexWrap: "wrap" }}>
          {(["simple", "both", "orig"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              style={{ font: "inherit", fontWeight: 700, fontSize: 14, padding: "6px 14px", borderRadius: 999, cursor: "pointer", border: "1.5px solid var(--teal-deep, #0E7490)", background: view === v ? "var(--teal-deep, #0E7490)" : "#fff", color: view === v ? "#fff" : "var(--teal-deep, #0E7490)" }}
            >
              {v === "simple" ? ui.viewSimple : v === "both" ? ui.viewBoth : ui.viewOrig}
            </button>
          ))}
        </div>
      )}
      {simpleShown && simpleNow?.lines && (
        // The text in everyday words, line by line in the text's own language;
        // "line by line" shows each original line with its simple line under it.
        <div className="wb-reader-body wb-reader-simple" dir={textLang === "he" || textLang === "ar" ? "rtl" : "ltr"} style={{ textAlign: "start" }}>
          {sentences.map((s, si) => {
            const raw = s.toks.map(({ tok }) => tok.value).join("");
            const letters = /[\p{L}\p{N}]/u.test(s.text);
            // A line of its own with only invisible marks on it is a blank line too.
            const startsLine = si === 0 || /\n\s*$/.test(sentences[si - 1].toks.map(({ tok }) => tok.value).join(""));
            const gap = BLANK_LINE.test(raw) || (!letters && startsLine && raw.includes("\n"));
            if (!letters) return gap ? <div key={si} style={{ height: "0.9em" }} /> : null;
            const sim = simpleNow.lines?.[si];
            return (
              <div key={si} style={{ marginBottom: gap ? "1.1em" : view === "both" ? "0.7em" : "0.15em" }}>
                {view === "both" && (
                  // The original line's words open as in the original view: in
                  // their sense HERE from the study (Gadi 2026-12-10: עוֹלָה is
                  // the offering, not "going up").
                  <div style={{ opacity: 0.75, fontSize: "0.92em" }}>
                    {s.toks.map(({ tok, gi }) =>
                      tok.type === "word" ? (
                        <span
                          key={gi}
                          className="wb-tappable-word wb-q-word"
                          role="button"
                          tabIndex={0}
                          aria-haspopup="dialog"
                          onClick={(e) => { e.stopPropagation(); openWord(tok.value, gi, e.currentTarget, si); }}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openWord(tok.value, gi, e.currentTarget, si); } }}
                        >
                          {tok.value}
                        </span>
                      ) : (
                        <span key={gi}>{tok.value.replace(/\s*\n\s*/g, " ")}</span>
                      ),
                    )}
                  </div>
                )}
                <div style={view === "both" ? { color: "var(--teal-deep, #0E7490)", fontWeight: 600 } : undefined}><QText text={sim ?? s.text} wordLang={textLang} /></div>
              </div>
            );
          })}
        </div>
      )}
      {/* The passage's own direction, set from its script (dir="auto" on a
          wrapper still read English right-to-left inside the Hebrew UI). */}
      {!simpleShown && (
      <div className="wb-reader-body" dir={textLang === "he" || textLang === "ar" ? "rtl" : "ltr"} style={{ textAlign: "start" }}>
        {sentences.map((s, si) => {
          // The bubble sits right after the last word or mark of the sentence,
          // before the line break that closes it, so it stays at the end of its
          // own line (Gadi 2026-12-09: in a poem it jumped to the next line).
          const showBubble = s.words >= 4 && !!s.text;
          let lastVisible = -1;
          s.toks.forEach(({ tok }, ti) => { if (tok.type === "word" || /\S/.test(tok.value)) lastVisible = ti; });
          const bubble = (
            <button
              key="bubble"
              type="button"
              className="wb-sentence-understand"
              aria-haspopup="dialog"
              aria-label={understandLabel}
              title={understandLabel}
              onClick={(e) => { e.stopPropagation(); setSentPop({ sentence: s.text, anchor: e.currentTarget, si }); }}
              style={{
                display: "inline-flex", alignItems: "center", justifyContent: "center",
                width: 19, height: 19, marginInline: "3px 1px", verticalAlign: "middle",
                padding: 0, border: "1px solid rgba(14,165,165,0.35)", borderRadius: "50%",
                background: "rgba(14,165,165,0.10)", color: "var(--teal-deep,#0E7490)",
                cursor: "pointer", opacity: 0.6, lineHeight: 0,
              }}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </button>
          );
          return (
          <span key={si}>
            {s.toks.map(({ tok, gi }, ti) => {
              const after = showBubble && ti === lastVisible ? bubble : null;
              if (tok.type === "other") {
                // A mark that carries the line break with it (a period, then the
                // break): the bubble goes after the mark, before the break.
                const brk = after ? (tok.value.match(/\s*$/)?.[0] ?? "") : "";
                const shown = brk ? tok.value.slice(0, tok.value.length - brk.length) : tok.value;
                return <span key={gi}><OtherText value={shown} label={unsureLabel} />{after}{brk}</span>;
              }
              const wk = wordKey(tok.value);
              const done = reviewed.has(wk);
              const hard = !done && !!hardKeys?.has(wk);
              return (
                <span key={gi}>
                <span
                  className={"wb-tappable-word" + (done ? " wb-reader-done" : "") + (hard ? " wb-reader-hard" : "")}
                  tabIndex={0}
                  role="button"
                  aria-haspopup="dialog"
                  onClick={(e) => { e.stopPropagation(); openWord(tok.value, gi, e.currentTarget, si); }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openWord(tok.value, gi, e.currentTarget, si); }
                  }}
                >
                  {tok.value}
                </span>
                {after}
                </span>
              );
            })}
          </span>
          );
        })}
      </div>
      )}
      {takeWanted && (
        // At the end of the text: how to use it in life (Gadi 2026-12-10).
        <section className="wb-reader-takeaway" aria-live="polite" style={{ marginTop: 22, padding: "14px 16px", borderRadius: 16, background: "#fff", border: "1.5px solid rgba(14,165,165,0.35)", fontSize: 15, lineHeight: 1.6 }}>
          <h3 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 800 }}>{tui.title}</h3>
          {(!takeNow || takeNow.state === "loading") && <WaitText text={tui.making} live />}
          {takeNow?.state === "error" && (
            <div>
              {ui.failed}{" "}
              <button type="button" onClick={loadTakeaway} style={{ font: "inherit", fontWeight: 700, border: 0, background: "none", color: "var(--teal-deep, #0E7490)", textDecoration: "underline", cursor: "pointer", padding: 0 }}>{ui.again}</button>
            </div>
          )}
          {takeNow?.state === "ready" && takeNow.data && (
            <div style={{ display: "grid", gap: 12 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: "var(--teal-deep, #0E7490)" }}>{tui.message}</div>
                <div><QText text={takeNow.data.message} /></div>
              </div>
              {takeNow.data.life.length > 0 && (
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: "var(--teal-deep, #0E7490)" }}>{tui.life}</div>
                  <ul style={{ margin: "2px 0 0", paddingInlineStart: 20, listStyle: "disc", display: "grid", gap: 8, fontWeight: 600 }}>{takeNow.data.life.map((x, n) => <li key={n}><QText text={x} /></li>)}</ul>
                </div>
              )}
              {takeNow.data.ask && (
                <div style={{ padding: "10px 12px", borderRadius: 12, background: "rgba(14,165,165,0.08)" }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: "var(--teal-deep, #0E7490)" }}>{tui.ask}</div>
                  <div style={{ fontWeight: 600 }}><QText text={takeNow.data.ask} /></div>
                </div>
              )}
            </div>
          )}
        </section>
      )}
      {popover && (
        // Portal events still bubble up the React tree: keep a tap inside the
        // popover from reaching what holds the text (an option button, a card).
        <span style={{ display: "contents" }} onClick={stopBubble} onPointerDown={stopBubble} onMouseDown={stopBubble}>
          <WordPopover
            word={popover.word}
            anchor={popover.anchor}
            lang={lang}
            context={popover.context}
            preset={popover.preset}
            wordLang={textLang}
            fullInNewTab
            onClose={() => setPopover(null)}
          />
        </span>
      )}
      {sentPop && (
        <SentencePopover
          sentence={sentPop.sentence}
          anchor={sentPop.anchor}
          lang={lang}
          study={lineOf(sentPop.si)}
          studyWaiting={st?.state === "loading" && !lineOf(sentPop.si)}
          onClose={() => setSentPop(null)}
        />
      )}
      {artNow && (
        <section className="wb-reader-art" style={{ marginTop: 22, display: "grid", gap: 14 }} aria-live="polite">
          {artNow.state === "loading" && <WaitText text={ui.drawing} live />}
          {artNow.state === "error" && (
            <div style={{ fontSize: 14.5 }}>
              {ui.failed}{" "}
              <button type="button" onClick={illustrate} style={{ font: "inherit", fontWeight: 700, border: 0, background: "none", color: "var(--teal-deep, #0E7490)", textDecoration: "underline", cursor: "pointer", padding: 0 }}>{ui.again}</button>
            </div>
          )}
          {artNow.state === "ready" && artNow.scenes && (
            <>
              <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>{ui.artTitle}</h3>
              {artNow.scenes.map((sc, n) => (
                <figure key={n} style={{ margin: 0, display: "grid", gap: 8, background: "#fff", border: "1px solid var(--hairline, #E5E7EB)", borderRadius: 16, padding: 10 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={sc.url} alt="" width={1024} height={1024} loading="lazy" style={{ width: "100%", height: "auto", borderRadius: 12, display: "block" }} />
                  <figcaption style={{ display: "grid", gap: 2, padding: "0 4px 4px", fontSize: 15, lineHeight: 1.55 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--teal-deep, #0E7490)" }}>{ui.lines(firstWords(sentences[sc.from]?.text), sc.from === sc.to ? firstWords(sentences[sc.from]?.text) : "")}</span>
                    <span><QText text={sc.caption} /></span>
                  </figcaption>
                </figure>
              ))}
            </>
          )}
        </section>
      )}
    </>
  );
}
