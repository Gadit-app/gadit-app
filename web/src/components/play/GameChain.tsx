"use client";

/**
 * A word chain (שרשרת מילים, 2026-12-14, from the scan of nirim4kids.com).
 * A word with its picture, its last letter coloured; the child picks of
 * three the word that starts with that letter. A final letter (ן) starts
 * the next word in its regular form (נ), and the line after the pick says
 * so. The words picked so far stay above as the chain. The links come from
 * lib/play-content/chain.ts, computed in code.
 *
 * Every other interface language with a chain (2026-12-25): the picture
 * words of its sound-games bank, chained on the letter exactly as written
 * (Japanese: shiritori on kana), its own voice and its copy in
 * chain-langs.json. No final-letter step there; the line after a pick names
 * the letter (a capital where the script has them).
 */
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import type { Band } from "@/lib/grade-bands";
import { sfx } from "@/lib/game-sfx";
import { useNiqqud } from "@/lib/niqqud-display";
import { SESSION_SIZE, dirForLang } from "@/lib/play-engine";
import { FINAL_NAME, hasOtherChain, makeChain, makeOtherChain, type ChainLink, type ChainWord, type OtherChainLink } from "@/lib/play-content/chain";
import { ensureSounds, hasSounds } from "@/lib/play-content/sounds-remote";
import { useSpeech } from "./GameSyllables";
import { PlayHeader, type PlayT } from "./GameQuiz";
import { GameResult } from "./GameResult";
import CHAIN_LANGS from "./chain-langs.json";

type Copy = {
  title: string; desc: string; ask: (w: string) => string; hear: string;
  final: (w: string, last: string, name: string, first: string, next: string) => string;
  plain: (w: string, last: string, next: string) => string;
};
const COPY: Record<string, Copy> = {
  he: {
    title: "שרשרת מילים",
    desc: "כל מילה מתחילה באות שבה נגמרה המילה הקודמת",
    ask: (w) => `איזו מילה מתחילה באות שבה נגמרת המילה ${w}?`,
    hear: "לשמוע את המילה",
    final: (w, last, name, first, next) => `המילה ${w} נגמרת באות ${last}, ${name}. בתחילת מילה כותבים ${first}, כמו ב${next}`,
    plain: (w, last, next) => `המילה ${w} נגמרת באות ${last}, והמילה ${next} מתחילה באות ${last}`,
  },
  en: {
    title: "Word chain",
    desc: "Each word starts with the letter the word before it ended with",
    ask: (w) => `Which word starts with the letter that ${w} ends with?`,
    hear: "Hear the word",
    final: (w, last, name, first, next) => `${w} ends with ${last}, ${name}. At the start of a word it is written ${first}, as in ${next}`,
    plain: (w, last, next) => `${w} ends with ${last}, and ${next} starts with ${last}`,
  },
};
type Row = Record<"title" | "desc" | "ask" | "hear" | "plain", string>;
const ROWS = CHAIN_LANGS as Record<string, Row>;
const built: Record<string, Copy> = {};
export const chainCopy = (lang: string): Copy => {
  if (COPY[lang]) return COPY[lang];
  const r = ROWS[lang];
  if (!r) return COPY.en;
  return (built[lang] ??= {
    title: r.title, desc: r.desc, hear: r.hear,
    ask: (w) => r.ask.replace("{w}", w),
    final: (w, last, _name, _first, next) => r.plain.replace("{w}", w).replaceAll("{last}", last).replace("{next}", next),
    plain: (w, last, next) => r.plain.replace("{w}", w).replaceAll("{last}", last).replace("{next}", next),
  });
};
/** A word chain plays in `lang`: Hebrew, and a language with its copy whose bank builds chains (after ensureSounds). */
export const chainOpen = (lang: string): boolean =>
  lang === "he" || ((lang === "en" || !!ROWS[lang]) && hasSounds(lang) && hasOtherChain(lang, SESSION_SIZE.chain));
const seg = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
/** A word beyond Hebrew split around its last letter (Japanese: before a long-vowel mark; Hungarian CS whole), for colouring it. */
function splitOther(s: string, lang: string, shownLast: string): [string, string, string] {
  if (lang === "ja") { const m = s.match(/^(.*?)(.)(ー*)$/u); if (m) return [m[1], m[2], m[3]]; }
  if ([...shownLast].length > 1 && s.endsWith(shownLast)) return [s.slice(0, s.length - shownLast.length), shownLast, ""];
  const g = seg ? Array.from(seg.segment(s), (x) => x.segment) : [...s];
  return [g.slice(0, -1).join(""), g[g.length - 1] ?? "", ""];
}
/** The letter named in the line after a pick: a capital where the script has one (Σ for σ and ς). */
const letterShown = (l: string, lang: string) => { try { return l.toLocaleUpperCase(lang); } catch { return l.toUpperCase(); } };

export function GameChain({ band, onExit, lang, t }: { band: Band | null; onExit: () => void; lang: string; t: PlayT }) {
  const he = lang === "he";
  // Another language's bank loads as a file (the card waits for it; this covers a direct link).
  const [ready, setReady] = useState(() => he || chainOpen(lang));
  useEffect(() => {
    if (ready) return;
    let alive = true;
    void ensureSounds(lang).then((ok) => { if (!alive) return; if (ok && chainOpen(lang)) setReady(true); else onExit(); });
    return () => { alive = false; };
  }, [lang, ready, onExit]);
  if (!ready) return <div className="wb-play-stage"><PlayHeader title={chainCopy(lang).title} progress="" onExit={onExit} t={t} /></div>;
  return <ChainGame band={band} onExit={onExit} lang={lang} t={t} />;
}

function ChainGame({ band, onExit, lang, t }: { band: Band | null; onExit: () => void; lang: string; t: PlayT }) {
  const c = chainCopy(lang);
  const { user } = useAuth();
  const { on: niqqudOn } = useNiqqud();
  const he = lang === "he";
  const tl: { lang: string; dir: "rtl" | "ltr" } = he ? { lang: "he", dir: "rtl" } : { lang, dir: dirForLang(lang) };
  const speech = useSpeech(he ? "he" : lang, { inLang: !he });
  const [seed, setSeed] = useState(0);
  const links: Array<ChainLink | OtherChainLink> = useMemo(() => (he ? makeChain(SESSION_SIZE.chain, band) : makeOtherChain(lang, SESSION_SIZE.chain, band)), [seed, band, he, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<Array<{ word: string; meaning: string }>>([]);
  const [pics, setPics] = useState<Record<string, string>>({});
  // A word shows with its niqqud when the child reads with niqqud (the bank's own, checked against Dicta).
  const show = (x: ChainWord) => (niqqudOn ? x.nq : x.w);

  useEffect(() => {
    if (!user || !links.length) return;
    let alive = true;
    const words = [...new Set(links.flatMap((l) => [l.from.en, ...l.options.map((o) => o.en)]))];
    void (async () => {
      try {
        const res = await fetch("/api/play/images", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
          body: JSON.stringify({ words, pick: true }),
        });
        const got = res.ok ? (((await res.json()) as { images?: Record<string, string> }).images ?? {}) : {};
        if (!alive) return;
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(got)) out[k.toLowerCase()] = v;
        setPics(out);
      } catch { /* the words still show */ }
    })();
    return () => { alive = false; };
  }, [user, links]);

  const l: ChainLink | undefined = links[idx];
  if (!l) {
    return (
      <GameResult
        data={{ title: c.title, score, total: links.length, missed }}
        onExit={onExit}
        onReplay={() => { setSeed((s) => s + 1); setIdx(0); setPicked(null); setScore(0); setMissed([]); }}
        lang={lang}
        t={t}
      />
    );
  }
  const right = l.options[l.correct];
  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === l.correct) { sfx.correct(); setScore((s) => s + 1); } else { sfx.wrong(); setMissed((m) => [...m, { word: right.w, meaning: `${l.from.w} ${tl.dir === "rtl" ? "←" : "→"} ${right.w}` }]); }
    void speech.speak(right.nq);
  };
  const next = () => { speech.stop(); setIdx((n) => n + 1); setPicked(null); };
  const isFinal = he && l.last !== l.first;
  // The coloured last letter: Hebrew with its marks; another language its last grapheme (Japanese before ー).
  const parts = (x: ChainWord): string[] => (he ? splitLast(show(x)) : splitOther(show(x), lang, (l as OtherChainLink).shownLast ?? ""));
  const named = he ? l.last : letterShown(l.last, lang);
  const chainSoFar = links.slice(0, idx).map((x) => x.from);
  const pic = pics[l.from.en.toLowerCase()];

  return (
    <div className="wb-play-stage">
      <style>{CN_CSS}</style>
      <PlayHeader title={c.title} progress={`${idx + 1}/${links.length}`} score={score} onExit={() => { speech.stop(); onExit(); }} t={t} />
      {chainSoFar.length > 0 && (
        <div className={`cn-chain${tl.dir === "ltr" ? " is-ltr" : ""}`} dir={tl.dir} lang={tl.lang} aria-hidden="true">
          {chainSoFar.map((x) => <span key={x.w} className="cn-link">{show(x)}</span>)}
          <span className="cn-link is-now">{show(l.from)}</span>
        </div>
      )}
      <div className="wb-play-question cn-card">
        <div className="wb-play-question-eyebrow">{c.ask(l.from.w)}</div>
        {pic && (
          <button type="button" className="cn-pic" onClick={() => void speech.speak(l.from.nq)} aria-label={c.hear}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pic} alt="" width={110} height={110} />
          </button>
        )}
        <div className="cn-word-row">
          {/* The last letter (with its marks) is coloured: the letter the next word starts with. */}
          <span className="cn-word" dir={tl.dir} lang={tl.lang}>{parts(l.from).map((part, i) => <span key={i} className={i === 1 ? "cn-last" : undefined}>{part}</span>)}</span>
          <button type="button" className="cn-hear" onClick={() => void speech.speak(l.from.nq)} aria-label={c.hear}>🔊</button>
        </div>
      </div>
      <div className="cn-options">
        {l.options.map((o, i) => {
          let cls = "cn-option";
          if (picked !== null) cls += i === l.correct ? " is-right" : i === picked ? " is-wrong" : " is-dim";
          const p = pics[o.en.toLowerCase()];
          return (
            <button key={o.w} type="button" className={cls} onClick={() => pick(i)} aria-disabled={picked !== null || undefined} lang={tl.lang} dir={tl.dir}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p && <img src={p} alt="" width={72} height={72} />}
              <span>{show(o)}</span>
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <>
          <div className="wb-play-explain cn-explain" dir={tl.dir} lang={tl.lang}>
            {isFinal ? c.final(l.from.w, l.last, FINAL_NAME[l.last] ?? "", l.first, right.w) : c.plain(l.from.w, named, right.w)}
          </div>
          <button type="button" className="wb-play-next" onClick={next}>{idx + 1 >= links.length ? t.playFinish : t.playNext}</button>
        </>
      )}
    </div>
  );
}

/** A word split before its last letter (the letter with all its marks), for colouring it. */
function splitLast(s: string): [string, string] {
  let i = s.length - 1;
  while (i > 0 && /[֑-ׇ]/.test(s[i])) i--;
  return [s.slice(0, i), s.slice(i)];
}

const CN_CSS = `
.cn-chain { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 6px; margin-bottom: 10px; }
.cn-link { font-size: 15px; font-weight: 700; padding: 4px 10px; border-radius: 999px; background: #e0f2f1; color: #0a7472; }
.cn-link + .cn-link::before { content: "←"; margin-inline-end: 6px; color: #94a3b8; }
.cn-link.is-now { background: #0a7472; color: #fff; }
.cn-chain.is-ltr .cn-link + .cn-link::before { content: "→"; }
.wordbook .wb-play-question.cn-card { display: grid; justify-items: center; gap: 10px; padding: 14px 12px 16px; }
.cn-pic { font: inherit; display: grid; place-items: center; width: 120px; height: 120px; padding: 4px; border-radius: 18px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); cursor: pointer; }
.cn-pic img { width: 100%; height: 100%; object-fit: contain; border-radius: 14px; }
.cn-word-row { display: flex; align-items: center; gap: 12px; }
.cn-word { font-family: var(--wb-font-display, inherit); font-size: clamp(38px, 10vw, 50px); font-weight: 800; line-height: 1.6; color: var(--wb-ink, #0f172a); }
.cn-last { color: #F59E0B; text-decoration: underline; text-decoration-thickness: 4px; text-underline-offset: 8px; }
.cn-hear { flex: none; width: 46px; height: 46px; border: 0; border-radius: 50%; background: #0a7472; color: #fff; font-size: 20px; cursor: pointer; box-shadow: 0 3px 0 #075452; }
.cn-options { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-top: 14px; }
.cn-option { font: inherit; display: grid; justify-items: center; gap: 4px; padding: 10px 6px; border-radius: 18px; border: 2px solid var(--wb-border, #e5e7eb); background: var(--surface, #fff); color: var(--wb-ink, #0f172a); cursor: pointer; transition: opacity 200ms, transform 120ms; }
.cn-option img { width: 72px; height: 72px; object-fit: contain; border-radius: 12px; }
.cn-option span { font-family: var(--wb-font-display, inherit); font-size: clamp(20px, 5.5vw, 26px); font-weight: 800; line-height: 1.5; }
.cn-option:active { transform: scale(0.97); }
.cn-option.is-right { border-color: #10B981; box-shadow: 0 0 0 4px #10B98133; }
.cn-option.is-wrong { border-color: #EF4444; animation: cn-wobble 360ms ease; }
.cn-option.is-dim { opacity: 0.45; }
.cn-explain { font-size: 17px; font-weight: 700; text-align: center; }
@keyframes cn-wobble { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@media (prefers-reduced-motion: reduce) { .cn-option { transition: none; } .cn-option.is-wrong { animation: none; } }
`;
