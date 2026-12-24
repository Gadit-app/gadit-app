"use client";

/**
 * The Invading Words (מילים פולשות, Gadi 2026-11-24; the council chose the
 * game, Gadi named it). A word stays still at the top and is spoken. Its true
 * meanings fall from the sky on little parachutes, and so do impostors:
 * meanings of other words in the same disguise. The child moves the avatar
 * with the finger or the mouse and catches, with the net, every true meaning.
 * A caught impostor drops its disguise and says which word it really is; an
 * uncaught impostor crashes into the meadow; a missed true meaning comes back
 * once.
 *
 * By grade: before grade 3 only pictures (and only the meanings that can be
 * drawn); grades 3-4 pictures, or the short gloss for what cannot be drawn;
 * grade 5 and up mostly glosses, and faster. The child picks a speed (slow,
 * medium, fast; Gadi 2026-11-24) and the pace moves a little with accuracy.
 * Each meaning has two pictures, so the child learns the meaning, not one
 * picture; the clue the child has not caught it with yet comes first.
 *
 * A picture card falls only once its picture is in the browser (Gadi saw
 * empty white cards on 2026-11-24): until then the gloss falls instead, and
 * a card whose picture still fails shows its gloss under it. The word is
 * spoken from its vowelled form, so a written form with two readings is two
 * game words (lib/invaders/rules.ts baseOf), and niqqud can be switched on.
 *
 * The server keeps the progress per meaning and pays Wordies only for
 * learning (lib/invaders/progress.ts). Plain DOM, one requestAnimationFrame
 * loop through refs, like Letter Catch; React renders only when an item is
 * born, caught or leaves.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { WaitText } from "@/components/WaitText";
import { TTSButton } from "@/components/design/TTSButton";
import { SfxToggle } from "@/components/SfxToggle";
import { TesterButton } from "@/components/TesterButton";
import { useAuth } from "@/lib/auth-context";
import { useLang } from "@/lib/lang-context";
import { useHref } from "@/lib/href";
import { avatarUrl } from "@/lib/family";
import { notifyActivity } from "@/lib/notify-activity-client";
import { sfx } from "@/lib/game-sfx";
import { setTesterGame } from "@/lib/tester";
import type { Band } from "@/lib/grade-bands";
import { baseOf, blockedFor, isBlocked, plainHe } from "@/lib/invaders/rules";
import type { Clue, SenseEvent, WordState } from "@/lib/invaders/progress";
import { NiqqudProvider, NiqqudToggle, useNiqqud } from "@/lib/niqqud-display";
import { invCopy, InvGate, type InvCopy } from "./inv-i18n";
import { FallStage, type Drop } from "./FallStage";
import { NiqqudDoor, type NqData } from "./NiqqudDoor";
import { nqCopy } from "./nq-i18n";

const ROUND = 5;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

type ApiSense = { id: string; g: string; pics: string[] };
type ApiWord = { w: string; n?: string; pk?: string; t: string; s: ApiSense[] };
export type ApiData = { lang: string; scene: Record<string, string>; no: string[][]; words: ApiWord[]; progress: Record<string, WordState> };

/** What the child sees: the vowelled form when niqqud is on, else the letters only. */
const shownWord = (w: ApiWord, niqqud: boolean) => (niqqud ? w.n ?? w.w : plainHe(w.w));
/** What is spoken: always the vowelled form, so לָחַם is never read as לֶחֶם. */
const spokenWord = (w: ApiWord) => w.n ?? w.w;

/** The words are in the screen's language (Gadi 2026-12-24: every game in every language). */
const RTL = new Set(["he", "ar", "fa"]);
/** The word's voice: Hebrew in our own voice (always the vowelled form), every other language by its own. */
const voiceOf = (lang: string) => (lang === "he" ? { audioLang: "he-IL", useOpenAI: true } : { audioLang: lang, useOpenAI: false });

type Mode = "pics" | "mixed" | "words";
const modeOf = (b: Band | null): Mode => (b === "pre1" || b === "g12" ? "pics" : b === "g34" || !b ? "mixed" : "words");
/** A set with no picture drawn yet (every language but Hebrew for now) plays its glosses even for the youngest. */
const modeFor = (base: Mode, d: ApiData | null): Mode =>
  base === "pics" && d && !d.words.some((w) => w.s.some((s) => s.pics.length)) ? "mixed" : base;
/** Seconds from the top of the sky to the meadow at medium speed, before the pace. */
const FALL_S: Record<Mode, number> = { pics: 8, mixed: 6.8, words: 5.8 };

/** The child's choice (Gadi 2026-11-24): how long a fall takes, against medium. */
type Speed = "slow" | "mid" | "fast";
const SPEEDS: Speed[] = ["slow", "mid", "fast"];
const SPEED_X: Record<Speed, number> = { slow: 1.5, mid: 1, fast: 0.7 };
const speedKey = (uid: string | undefined) => `gadit-inv-speed:${uid ?? "anon"}`;
function readSpeed(uid: string | undefined, mode: Mode): Speed {
  try {
    const v = localStorage.getItem(speedKey(uid));
    if (v === "slow" || v === "mid" || v === "fast") return v;
  } catch { /* private window */ }
  return mode === "pics" ? "slow" : "mid";
}
function writeSpeed(uid: string | undefined, s: Speed) {
  try { localStorage.setItem(speedKey(uid), s); } catch { /* this visit only */ }
}

/* ---------- pictures: a picture card falls only once its picture is here ---------- */
const picState = new Map<string, "loading" | "ok" | "bad">();
const held = new Set<HTMLImageElement>();
function warm(url: string | undefined) {
  if (!url || picState.has(url) || typeof window === "undefined") return;
  picState.set(url, "loading");
  const im = new Image();
  im.decoding = "async";
  held.add(im);
  const done = (s: "ok" | "bad") => { picState.set(url, s); held.delete(im); };
  im.onload = () => { (im.decode ? im.decode() : Promise.resolve()).then(() => done("ok"), () => done("ok")); };
  im.onerror = () => done("bad");
  im.src = url;
}
const isReady = (url: string | undefined) => !!url && picState.get(url) === "ok";

type Planned = { s: ApiSense; clue: Clue };
type Plan = { word: ApiWord; senses: Planned[] };
const picOf = (s: ApiSense, clue: Clue) => (clue === "p1" ? s.pics[0] : clue === "p2" ? s.pics[1] ?? s.pics[0] : undefined);

/** The meanings of a word that play in this mode, each with the clue it falls as. */
function planWord(word: ApiWord, mode: Mode, st: WordState | undefined): Plan | null {
  const senses: Planned[] = [];
  for (const s of word.s) {
    const drawn: Clue[] = (["p1", "p2"] as Clue[]).filter((_, i) => !!s.pics[i]);
    if (mode === "pics" && !drawn.length) continue;
    const options: Clue[] = mode === "pics" ? drawn : [...drawn, "g"];
    // the clue this meaning was not caught with yet comes first ("known" needs two)
    const used = st?.s[s.id]?.c ?? [];
    const fresh = options.filter((c) => !used.includes(c));
    const pool = fresh.length ? fresh : options;
    let clue = pick(pool);
    const pics = pool.filter((c) => c !== "g");
    if (mode === "mixed" && pics.length && Math.random() < 0.7) clue = pick(pics);
    if (mode === "words" && pool.includes("g") && Math.random() < 0.6) clue = "g";
    senses.push({ s, clue });
  }
  return senses.length ? { word, senses } : null;
}

/** Missed meanings first, then words not fully known, then new ones, the known last. */
function orderWords(d: ApiData, mode: Mode): ApiWord[] {
  const rank = (w: ApiWord) => {
    const st = d.progress[w.w];
    if (!st) return 2;
    const vals = w.s.map((s) => st.s[s.id]);
    if (vals.some((v) => v && v.x > 0)) return 0;
    if (vals.some((v) => !v || !v.k)) return 1;
    return 3;
  };
  const list = shuffle(d.words.filter((w) => planWord(w, mode, d.progress[w.w]))).sort((a, b) => rank(a) - rank(b));
  // A new player's first word shows the idea: a word with more than one meaning.
  if (!Object.keys(d.progress).length) {
    const i = list.findIndex((w) => (planWord(w, mode, undefined)?.senses.length ?? 0) >= 2);
    if (i > 0) list.unshift(...list.splice(i, 1));
  }
  return list;
}

type Decoy = { w: string; word: ApiWord; s: ApiSense };
/** Impostors for a word: meanings of words of another topic that are not ruled out,
 *  never another reading of the same written form. */
function decoysFor(d: ApiData, target: ApiWord, mode: Mode): Decoy[] {
  const blocked = blockedFor(d.no, target.w);
  const base = baseOf(target);
  const out: Decoy[] = [];
  for (const w of d.words) {
    if (w.t === target.t || w.w === target.w || baseOf(w) === base) continue;
    for (const s of w.s) {
      if (isBlocked(blocked, w.w, s.id)) continue;
      if (mode === "pics" && !s.pics.length) continue;
      out.push({ w: w.w, word: w, s });
    }
  }
  return out;
}

type WordDrop = { w: string; word: ApiWord; id: string; clue: Clue; pic?: string; g: string };
export type WordResult = { events: SenseEvent[]; mistakes: number; caught: string[]; lost: string[] };

/* ---------- one word: the sky ---------- */
/** The clue a true meaning can fall as right now: its picture once it is here, the other
 *  picture, else its gloss; for the youngest (pictures only) it waits a moment for the
 *  picture and shows the gloss only if the picture does not come. null = not yet. */
function readyClue(s: ApiSense, want: Clue, mode: Mode, waitedS: number): Clue | null {
  if (want === "g") return "g";
  const other: Clue = want === "p1" ? "p2" : "p1";
  const a = picOf(s, want), b = s.pics[other === "p1" ? 0 : 1] ? picOf(s, other) : undefined;
  warm(a); warm(b);
  if (isReady(a)) return want;
  if (isReady(b)) return other;
  if (mode !== "pics") return "g";
  const bad = [a, b].filter(Boolean).every((u) => picState.get(u!) === "bad");
  return bad || waitedS > 3 ? "g" : null;
}

/** The text of a falling card. Each reads the niqqud switch itself, so cards already falling change with it at once. */
function CardGloss({ g, size }: { g: string; size: number }) {
  const { nq } = useNiqqud();
  return <span className="iv-gloss" style={{ fontSize: size }}>{nq(g)}</span>;
}
function CardWord({ word }: { word: Parameters<typeof shownWord>[0] }) {
  const { on, available } = useNiqqud();
  return <b dir="auto">{shownWord(word, available && on)}</b>;
}

/** The words door on the shared falling engine (FallStage): what falls, what a catch means, when the word ends. */
function Sky({ plan, decoys, mode, speed, avatar, imp, c, lang, onDone, onExit }: {
  plan: Plan; decoys: Decoy[]; mode: Mode; speed: Speed; avatar: string; imp: string | null; c: InvCopy; lang: string;
  onDone: (r: WordResult) => void; onExit: () => void;
}) {
  const { on: nqOn, available: nqAvail, nq } = useNiqqud();
  const niqqud = nqAvail && nqOn;
  // read at the moment of a catch (the impostor's message); the cards themselves follow the switch (CardGloss, CardWord)
  const view = useRef({ nq, niqqud });
  useEffect(() => { view.current = { nq, niqqud }; });

  const sinceTrue = useRef(1);
  const queue = useRef<string[]>(shuffle(plan.senses.map((p) => p.s.id)));
  const misses = useRef(new Map<string, number>());
  const caught = useRef(new Set<string>());
  const lost = useRef(new Set<string>());
  const events = useRef<SenseEvent[]>([]);
  const mistakes = useRef(0);
  const doneRef = useRef(false);
  const [filled, setFilled] = useState<string[]>([]);
  const [tip, setTip] = useState<string | null>(null);
  const tipTm = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const byId = useMemo(() => new Map(plan.senses.map((p) => [p.s.id, p])), [plan]);
  const wantSince = useRef(new Map<string, number>());
  useEffect(() => () => clearTimeout(tipTm.current), []);

  const say = useCallback((text: string) => {
    clearTimeout(tipTm.current);
    setTip(text);
    tipTm.current = setTimeout(() => setTip(null), 1700);
  }, []);

  const toDrop = useCallback((d: WordDrop, kind: "true" | "imp"): Drop<WordDrop> => ({
    kind,
    data: d,
    isPic: !!d.pic,
    face: (S) => (
      <>
        {/* the gloss lies under the picture: a picture that fails never leaves an empty card */}
        <CardGloss g={d.g} size={clamp(S * 0.15, 14, 19)} />
        {d.pic ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={d.pic} alt="" draggable={false} onError={(e) => { e.currentTarget.style.display = "none"; }} />
        ) : null}
      </>
    ),
    back: () => (
      <>
        {imp ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imp} alt="" draggable={false} />
        ) : <span className="iv-imp-face" aria-hidden="true">😜</span>}
        <CardWord word={d.word} />
      </>
    ),
  }), [imp]);

  /** The next card: a true meaning when there is room for one (its picture is here), else an impostor. */
  const next = useCallback((live: Drop<WordDrop>[]): Drop<WordDrop> | null => {
    const trueLive = live.filter((i) => i.kind === "true").length;
    const free = queue.current.filter((id) => !live.some((i) => i.kind === "true" && i.data.id === id));
    const room = trueLive < (mode === "pics" ? 1 : 2);
    let drop: Drop<WordDrop> | null = null;
    if (free.length && room && (sinceTrue.current >= 2 || Math.random() < 0.45)) {
      const id = free[0];
      const p = byId.get(id)!;
      const now = performance.now();
      if (!wantSince.current.has(id)) wantSince.current.set(id, now);
      const clue = readyClue(p.s, p.clue, mode, (now - wantSince.current.get(id)!) / 1000);
      if (clue) {
        queue.current = queue.current.filter((x) => x !== id);
        wantSince.current.delete(id);
        drop = toDrop({ w: plan.word.w, word: plan.word, id, clue, pic: picOf(p.s, clue), g: p.s.g }, "true");
        sinceTrue.current = 0;
      }
    }
    if (!drop && decoys.length) {
      const onScreen = new Set(live.map((i) => `${i.data.w}:${i.data.id}`));
      const free = decoys.filter((d) => !onScreen.has(`${d.w}:${d.s.id}`));
      const pool = free.length ? free : decoys;
      const drawn = pool.filter((d) => d.s.pics.length);
      const usePic = drawn.length > 0 && (mode === "pics" || (mode === "mixed" ? Math.random() < 0.7 : Math.random() < 0.4));
      let d: Decoy | null = null;
      let clue: Clue | null = null;
      if (usePic) {
        // an impostor whose picture is already here; the pictures still coming wait for a later turn
        const ready = drawn.filter((x) => x.s.pics.some(isReady));
        if (ready.length) {
          d = pick(ready);
          clue = pick((["p1", "p2"] as Clue[]).filter((_, i) => isReady(d!.s.pics[i])));
        }
      }
      if (!d && mode !== "pics") { d = pick(pool); clue = "g"; }
      if (d && clue) {
        drop = toDrop({ w: d.w, word: d.word, id: d.s.id, clue, pic: picOf(d.s, clue), g: d.s.g }, "imp");
        sinceTrue.current += 1;
      }
    }
    // the next pictures start coming while this one falls
    for (const d of shuffle(decoys).slice(0, 2)) d.s.pics.forEach(warm);
    return drop;
  }, [byId, decoys, mode, plan.word, toDrop]);

  const finishIfDone = useCallback(() => {
    if (doneRef.current) return;
    if (caught.current.size + lost.current.size < plan.senses.length) return;
    doneRef.current = true;
    setTimeout(() => (caught.current.size === plan.senses.length ? sfx.magic() : sfx.star()), 200);
    setTimeout(() => onDone({ events: events.current, mistakes: mistakes.current, caught: [...caught.current], lost: [...lost.current] }), 1300);
  }, [onDone, plan.senses.length]);

  const onCatch = useCallback((d: Drop<WordDrop>): "caught" | "flip" | "gone" => {
    const it = d.data;
    if (d.kind === "true") {
      if (caught.current.has(it.id)) return "gone";
      caught.current.add(it.id);
      events.current.push({ id: it.id, r: "caught", c: it.clue });
      sfx.letter(caught.current.size - 1);
      setTimeout(() => sfx.correct(), 90);
      setFilled((f) => [...f, it.id]);
      finishIfDone();
      return "caught";
    }
    mistakes.current += 1;
    sfx.wrong();
    say(c.impostor(shownWord(it.word, view.current.niqqud)));
    return "flip";
  }, [c, finishIfDone, say]);

  const onLand = useCallback((d: Drop<WordDrop>) => {
    // a true meaning that lands is missed; it comes back once
    const it = d.data;
    const n = (misses.current.get(it.id) ?? 0) + 1;
    misses.current.set(it.id, n);
    events.current.push({ id: it.id, r: "missed", c: it.clue });
    if (n >= 2) lost.current.add(it.id); else queue.current.push(it.id);
    finishIfDone();
  }, [finishIfDone]);

  const done = useCallback(() => doneRef.current, []);

  const hud = (
    <div className="iv-hud">
      <div className="iv-hud-side">
        <button type="button" className="iv-round" onClick={onExit} aria-label={c.back}>✕</button>
        <SfxToggle className="iv-round" />
        <span className="iv-nq"><NiqqudToggle /></span>
      </div>
      <div className="iv-word" dir={RTL.has(lang) ? "rtl" : "ltr"}>
        <span className="iv-say"><TTSButton text={spokenWord(plan.word)} {...voiceOf(lang)} ariaLabel={c.hear} className="iv-tts" rate={0.85} /></span>
        <strong>{shownWord(plan.word, niqqud)}</strong>
        <span className="iv-slots">
          {plan.senses.map((p) => {
            const got = filled.includes(p.s.id);
            const pic = got ? picOf(p.s, p.clue) : undefined;
            return (
              <span key={p.s.id} className={`iv-slot${got ? " is-on" : ""}`}>
                {pic && isReady(pic) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={pic} alt="" />
                ) : got ? "✓" : null}
              </span>
            );
          })}
        </span>
      </div>
      <div className="iv-hud-side is-end">
        <TesterButton game="invaders" word={plan.word.w} className="iv-round" />
      </div>
    </div>
  );

  return (
    <FallStage<WordDrop>
      fallS={FALL_S[mode] * SPEED_X[speed]}
      next={next}
      onCatch={onCatch}
      onLand={onLand}
      done={done}
      avatar={avatar}
      hud={hud}
      tip={tip ?? c.tip(shownWord(plan.word, niqqud))}
      tipAlert={!!tip}
    />
  );
}

/* ---------- the page ---------- */
/** `demo`: words given straight to the page (a local check of the screen), no sign-in and nothing saved;
 *  `nqDemo` the same for the niqqud door. The words are in the screen's language; niqqud is offered
 *  on the Hebrew screen only (lib/niqqud-display), and so is the niqqud door. */
export function InvadersClient({ demo, nqDemo }: { demo?: ApiData; nqDemo?: NqData } = {}) {
  const { lang } = useLang();
  return (
    <InvGate lang={lang}>
      <NiqqudProvider available={lang === "he"} lang="he">
        <InvadersGame demo={demo} nqDemo={nqDemo} />
      </NiqqudProvider>
    </InvGate>
  );
}

function InvadersGame({ demo, nqDemo }: { demo?: ApiData; nqDemo?: NqData }) {
  const { user, planReady, loading, promptLogin, avatarId, avatarPhotoUrl, memberBand } = useAuth();
  const { lang } = useLang();
  const href = useHref();
  const router = useRouter();
  const c = invCopy(lang);
  const nc = nqCopy(lang);
  /** The niqqud door is open (Gadi 2026-11-25): the same sky, avatar and speed. */
  const [nqOpen, setNqOpen] = useState(false);
  const dir = lang === "he" || lang === "ar" || lang === "fa" ? "rtl" : "ltr";
  const baseMode = modeOf(memberBand);
  const { on: nqOn, available: nqAvail, nq } = useNiqqud();
  const niqqud = nqAvail && nqOn;

  useEffect(() => {
    if (demo || loading) return;
    if (!user) promptLogin(c.title);
  }, [demo, loading, user, promptLogin, c.title]);

  const [speed, setSpeed] = useState<Speed>("mid");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the saved choice is read once the profile is known
    setSpeed(readSpeed(user?.uid, baseMode));
  }, [user?.uid, baseMode]);
  const chooseSpeed = (s: Speed) => { setSpeed(s); writeSpeed(user?.uid, s); };

  const [data, setData] = useState<ApiData | null>(null);
  const mode = modeFor(baseMode, data);
  const [error, setError] = useState<"not_open" | "failed" | null>(null);
  const [queue, setQueue] = useState<ApiWord[]>([]);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<"door" | "intro" | "play" | "result" | "summary">("door");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [result, setResult] = useState<(WordResult & { wordies: number; known: string[] }) | null>(null);
  const [done, setDone] = useState(0);
  const [newToday, setNewToday] = useState(0);
  const [round, setRound] = useState(0);
  const introSay = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!demo && (loading || !user || !planReady)) return;
    let alive = true;
    (async () => {
      if (demo) { setData(demo); setQueue(orderWords(demo, modeFor(baseMode, demo))); setIdx(0); return; }
      if (!user) return;
      try {
        const token = await user.getIdToken();
        // The words of the screen's language (every UI language has its own set, Gadi 2026-12-24).
        const r = await fetch(`/api/invaders?lang=${encodeURIComponent(lang)}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!alive) return;
        if (r.status === 403) { setError("not_open"); return; }
        if (!r.ok) { setError("failed"); return; }
        const got = (await r.json()) as Partial<ApiData>;
        if (!alive) return;
        // A language with no set yet answers with no words at all.
        const d: ApiData = { lang: got.lang ?? lang, scene: got.scene ?? {}, no: got.no ?? [], words: got.words ?? [], progress: got.progress ?? {} };
        setData(d);
        setQueue(orderWords(d, modeFor(baseMode, d)));
        setIdx(0);
      } catch { if (alive) setError("failed"); }
    })();
    return () => { alive = false; };
  }, [demo, loading, user, planReady, lang, baseMode]);

  const word = queue[idx] ?? null;
  const avatar = avatarUrl(avatarId) ?? avatarPhotoUrl ?? "/avatars/look-hoodie-1.webp";
  const decoys = useMemo(() => (data && plan ? decoysFor(data, plan.word, mode) : []), [data, plan, mode]);

  // the pictures of the next words load ahead
  useEffect(() => {
    if (!data) return;
    for (const w of queue.slice(idx, idx + 2)) for (const s of w.s) s.pics.forEach(warm);
    warm(data.scene.imp);
  }, [data, queue, idx]);
  // and, while the word is introduced, some of the impostors it will meet
  useEffect(() => {
    if (!plan) return;
    for (const s of plan.word.s) s.pics.forEach(warm);
    for (const d of shuffle(decoys).slice(0, 10)) d.s.pics.forEach(warm);
  }, [plan, decoys]);

  useEffect(() => { setTesterGame("invaders", phase === "door" ? undefined : word?.w); }, [phase, word]);
  useEffect(() => () => setTesterGame(""), []);

  useEffect(() => {
    if (phase !== "intro") return;
    const tm = setTimeout(() => introSay.current?.querySelector("button")?.click(), 500);
    return () => clearTimeout(tm);
  }, [phase, idx]);

  const openWord = (i: number) => {
    const w = queue[i];
    if (!w || !data) return;
    setIdx(i);
    setPlan(planWord(w, mode, data.progress[w.w]));
    setResult(null);
    setPhase("intro");
  };

  const finish = useCallback(async (r: WordResult) => {
    if (!plan || !data) return;
    setResult({ ...r, wordies: 0, known: [] });
    setPhase("result");
    if (demo || !user) return;
    try {
      const token = await user.getIdToken();
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const res = await fetch("/api/invaders", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ lang: data.lang, w: plan.word.w, ids: plan.senses.map((p) => p.s.id), events: r.events, mistakes: r.mistakes, tz }),
      });
      if (res.ok) {
        const j = (await res.json()) as { wordies: number; met: string[]; known: string[]; state: WordState };
        setResult((x) => (x ? { ...x, wordies: j.wordies, known: j.known } : x));
        setNewToday((n) => n + j.met.length);
        setData((d) => (d ? { ...d, progress: { ...d.progress, [plan.word.w]: j.state } } : d));
        if (j.wordies > 0) setTimeout(() => sfx.star(), 400);
      }
      void notifyActivity(user, { kind: "game", label: `${c.title} · ${plainHe(plan.word.w)}`, score: r.caught.length, total: plan.senses.length });
    } catch { /* the game goes on */ }
  }, [plan, user, data, c.title, demo]);

  const next = () => {
    const n = done + 1;
    setDone(n);
    if (n % ROUND === 0) { sfx.win(); setPhase("summary"); return; }
    if (idx + 1 < queue.length) openWord(idx + 1);
    else if (data) { const q = orderWords(data, mode); setQueue(q); setIdx(0); setPlan(planWord(q[0], mode, data.progress[q[0].w])); setPhase("intro"); }
  };
  const more = () => {
    setRound((x) => x + 1);
    setNewToday(0);
    if (idx + 1 < queue.length) openWord(idx + 1);
    else if (data) { const q = orderWords(data, mode); setQueue(q); setIdx(0); setPlan(planWord(q[0], mode, data.progress[q[0].w])); setPhase("intro"); }
  };
  const exit = () => router.push(href("/play"));
  const toDoor = () => { sfx.whoosh(); setPhase("door"); };

  const bg = data?.scene.bg;
  const rootStyle = bg ? { backgroundImage: `url(${bg})` } : undefined;

  return (
    <div className="iv-root" style={rootStyle}>
      <style>{CSS}</style>

      {plan && phase === "play" ? (
        <Sky key={`${round}:${idx}:${plan.word.w}`} plan={plan} decoys={decoys} mode={mode} speed={speed} avatar={avatar} imp={data?.scene.imp ?? null} c={c} lang={lang} onDone={finish} onExit={toDoor} />
      ) : null}

      {plan && phase === "intro" ? (
        <div className="iv-wrap" dir={dir}>
          <button type="button" className="iv-round iv-x" onClick={toDoor} aria-label={c.back}>✕</button>
          <div className="iv-card-big">
            <span className="iv-label">{c.yourWord((done % ROUND) + 1, ROUND)}</span>
            <strong className="iv-big-word" dir="auto">{shownWord(plan.word, niqqud)}</strong>
            <span ref={introSay}><TTSButton text={spokenWord(plan.word)} {...voiceOf(lang)} ariaLabel={c.hear} className="iv-tts" rate={0.85} /></span>
            <NiqqudToggle />
            <p className="iv-goal">{c.goal(plan.senses.length)}</p>
            <button type="button" className="iv-btn" onClick={() => { sfx.whoosh(); setPhase("play"); }}>{c.go}</button>
          </div>
        </div>
      ) : null}

      {plan && result && phase === "result" ? (
        <div className="iv-wrap" dir={dir}>
          <button type="button" className="iv-round iv-x" onClick={toDoor} aria-label={c.back}>✕</button>
          <div className="iv-card-big">
            <strong className="iv-big-word is-small" dir="auto">{shownWord(plan.word, niqqud)}</strong>
            <span className="iv-title">{result.caught.length === plan.senses.length ? c.allFound : c.someFound(result.caught.length, plan.senses.length)}</span>
            <ul className="iv-senses">
              {plan.senses.map((p) => {
                const ok = result.caught.includes(p.s.id);
                const pic = p.s.pics.find(isReady);
                return (
                  <li key={p.s.id} className={ok ? "is-ok" : "is-miss"}>
                    {pic ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={pic} alt="" />
                    ) : <span className="iv-sense-dot" aria-hidden="true">{ok ? "✓" : "?"}</span>}
                    <span className="iv-sense-text">
                      <b>{nq(p.s.g)}</b>
                      {!ok ? <small>{c.missed}</small> : result.known.includes(p.s.id) ? <small className="is-known">{c.knownNow}</small> : null}
                    </span>
                  </li>
                );
              })}
            </ul>
            {result.wordies > 0 ? <span className="iv-wordies">{c.wordies(result.wordies)}</span> : null}
            <button type="button" className="iv-btn" onClick={next}>{c.next}</button>
          </div>
        </div>
      ) : null}

      {phase === "summary" ? (
        <div className="iv-wrap" dir={dir}>
          <button type="button" className="iv-round iv-x" onClick={toDoor} aria-label={c.back}>✕</button>
          <div className="iv-card-big">
            <strong className="iv-title is-big">{c.roundDone}</strong>
            <p className="iv-goal">{newToday > 0 ? c.newToday(newToday) : c.newTodayNone}</p>
            <div className="iv-row">
              <button type="button" className="iv-btn" onClick={more}>{c.more}</button>
              <button type="button" className="iv-btn is-ghost" onClick={exit}>{c.back}</button>
            </div>
          </div>
        </div>
      ) : null}

      {phase === "door" && nqOpen && lang === "he" ? (
        <NiqqudDoor fallS={FALL_S.pics * SPEED_X[speed]} avatar={avatar} imp={data?.scene.imp ?? null} lang={lang} demo={nqDemo} onBack={() => { sfx.whoosh(); setNqOpen(false); }} />
      ) : null}

      {phase === "door" && !(nqOpen && lang === "he") ? (
        <div className="iv-wrap is-door" dir={dir}>
          <div className="iv-card-big">
            {data?.scene.imp ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="iv-door-imp" src={data.scene.imp} alt="" />
            ) : null}
            <strong className="iv-title is-big">{c.title}</strong>
            <p className="iv-goal">{c.sub}</p>
            <div className="iv-speed" role="radiogroup" aria-label={c.speed}>
              {SPEEDS.map((s) => (
                <button key={s} type="button" role="radio" aria-checked={speed === s} className={speed === s ? "is-on" : undefined} onClick={() => chooseSpeed(s)}>
                  {c.speedName[s]}
                </button>
              ))}
            </div>
            <NiqqudToggle />
            {error === "not_open" ? <p className="iv-note">{c.notOpen}</p>
              : error === "failed" || (data && !queue.length) ? <p className="iv-note">{c.noWords}</p>
              // The niqqud door is Hebrew by nature: on every other screen the game is the words alone.
              : lang !== "he" ? (
                <button type="button" className="iv-btn" disabled={!word} onClick={() => { sfx.whoosh(); openWord(idx); }}>
                  {word ? c.start : <WaitText text={c.loading} />}
                </button>
              ) : (
                <div className="iv-doors">
                  <button type="button" className="iv-door" disabled={!word} onClick={() => { sfx.whoosh(); openWord(idx); }}>
                    <b>{nc.doorWords}</b>
                    <small>{word ? nc.doorWordsSub : <WaitText text={c.loading} />}</small>
                  </button>
                  <button type="button" className="iv-door" onClick={() => { sfx.whoosh(); setNqOpen(true); }}>
                    <b>{nc.doorNiqqud}</b>
                    <small>{nc.doorNiqqudSub}</small>
                  </button>
                </div>
              )}
            <button type="button" className="iv-link" onClick={exit}>{c.back}</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const CSS = `
.iv-root{position:fixed;inset:0;z-index:60;overflow:hidden;background:linear-gradient(180deg,#9fdcf0 0%,#cdeef5 45%,#ffe3c8 78%,#9bd58a 78%,#7cc46c 100%) center bottom/cover no-repeat;color:#14202b;-webkit-user-select:none;user-select:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.iv-stage{position:absolute;inset:0;overflow:hidden;cursor:default;touch-action:none}
.iv-item{position:absolute;left:0;top:0;will-change:transform;pointer-events:none;display:grid;justify-items:center}
.iv-chute{width:92%;height:auto;margin-bottom:-6px;filter:drop-shadow(0 3px 4px #0002)}
.iv-canopy{fill:hsl(var(--hue) 80% 66%);stroke:#fff;stroke-width:2}
.iv-lines{stroke:#ffffffcc;stroke-width:1.6;fill:none}
.iv-card{position:relative;width:100%;perspective:600px}
.iv-face,.iv-back{position:absolute;inset:0;border-radius:22px;backface-visibility:hidden;-webkit-backface-visibility:hidden;transition:transform .45s cubic-bezier(.3,1.4,.5,1)}
.iv-face{background:#fff;border:4px solid hsl(var(--hue) 75% 70%);box-shadow:0 8px 18px #0003;overflow:hidden;display:grid;place-items:center}
.iv-face img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.iv-gloss{padding:8px 10px;font-weight:800;line-height:1.25;text-align:center;color:#2a2350}
.iv-item.is-gloss .iv-face{background:#fff8e6}
.iv-back{background:#7c3aed;border:4px solid #c4b5fd;transform:rotateY(180deg);display:grid;place-items:center;align-content:center;gap:2px;color:#fff;box-shadow:0 8px 18px #0004}
.iv-back img{width:72%;height:auto;mix-blend-mode:multiply;background:#fff;border-radius:50%}
.iv-back b{font-size:20px;font-weight:900}
.iv-imp-face{font-size:44px}
.iv-item.is-flip .iv-face{transform:rotateY(180deg)}
.iv-item.is-flip .iv-back{transform:rotateY(0)}
.iv-item.is-flip .iv-chute{opacity:0;transition:opacity .2s}
.iv-item.is-caught .iv-card,.iv-item.is-caught .iv-chute{animation:iv-caught .6s ease-in forwards}
.iv-item.is-crash .iv-card,.iv-item.is-crash .iv-chute{animation:iv-crash .5s ease-in forwards}
.iv-poof{position:absolute;left:50%;bottom:-10px;width:120%;height:40px;transform:translateX(-50%);background:radial-gradient(closest-side,#fff9,#fff0);animation:iv-poof .5s ease-out forwards}
.iv-catcher{position:absolute;left:0;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);z-index:3;will-change:transform;pointer-events:none}
.iv-avatar{width:100%;height:100%;border-radius:50%;border:4px solid #fff;background:#fff;object-fit:cover;box-shadow:0 6px 18px #0006}
.iv-net{position:absolute;width:86%;left:50%;top:-58%;transform:translateX(-50%) rotate(-8deg);filter:drop-shadow(0 4px 6px #0005)}
.iv-hud{position:absolute;top:calc(env(safe-area-inset-top,0px) + 10px);left:10px;right:10px;display:grid;grid-template-columns:1fr minmax(0,560px) 1fr;align-items:center;gap:8px;z-index:5}
.iv-hud-side{display:flex;align-items:center;gap:8px;min-width:96px}
.iv-hud-side.is-end{justify-content:flex-end}
.iv-round{width:44px;height:44px;flex:0 0 44px;border-radius:50%;border:0;background:#fffe;box-shadow:0 2px 8px #0003;font-size:20px;display:grid;place-items:center;cursor:pointer;color:#14202b}
.iv-word{min-width:0;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px 10px;background:#fff8e6;border-radius:20px;padding:6px 14px;box-shadow:0 2px 12px #0003}
.iv-word strong{font-size:clamp(26px,7vw,36px);font-weight:900;line-height:1.1}
.iv-tts{width:40px;height:40px;border:0;background:none;display:grid;place-items:center;cursor:pointer;color:#4338ca}
.iv-tts svg{width:24px;height:24px}
.iv-slots{display:flex;gap:5px}
.iv-slot{width:30px;height:30px;border-radius:50%;border:3px dashed #c7d2fe;display:grid;place-items:center;overflow:hidden;font-weight:900;color:#16a34a;background:#fff}
.iv-slot.is-on{border:3px solid #22c55e;animation:iv-pop .35s}
.iv-slot img{width:100%;height:100%;object-fit:cover}
.iv-tip{position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 72px);transform:translateX(-50%);background:#ffffffe8;border-radius:999px;padding:8px 16px;font-weight:700;font-size:16px;box-shadow:0 4px 14px #0003;white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis;z-index:4}
.iv-tip.is-alert{background:#7c3aed;color:#fff;animation:iv-pop .3s}
.iv-wrap{position:absolute;inset:0;z-index:8;display:grid;place-items:center;padding:16px;background:#1b2a4a55;overflow-y:auto}
.iv-wrap.is-door{background:#1b2a4a33}
.iv-x{position:absolute;top:calc(env(safe-area-inset-top,0px) + 10px);inset-inline-start:10px;z-index:2}
.iv-card-big{display:grid;gap:12px;justify-items:center;text-align:center;background:#fff;border-radius:28px;padding:22px 24px;box-shadow:0 14px 40px #0006;max-width:420px;width:100%;animation:iv-popin .35s cubic-bezier(.2,1.4,.4,1)}
.iv-label{color:#5f6b73;font-weight:700}
.iv-big-word{font-size:56px;font-weight:900;line-height:1.1}
.iv-big-word.is-small{font-size:40px}
.iv-title{font-weight:900;font-size:20px}
.iv-title.is-big{font-size:28px}
.iv-goal{margin:0;color:#3b4a56;font-size:17px;line-height:1.45}
.iv-note{color:#5f6b73;font-weight:700}
.iv-door-imp{width:120px;height:auto;border-radius:50%}
.iv-speed{display:inline-flex;gap:4px;padding:4px;border-radius:999px;background:#f1edff}
.iv-speed button{border:0;border-radius:999px;background:none;font:inherit;font-weight:800;font-size:16px;padding:8px 16px;color:#4c3d8f;cursor:pointer}
.iv-speed button.is-on{background:#7c3aed;color:#fff;box-shadow:0 3px 10px #7c3aed44}
.iv-nq{display:inline-flex;align-items:center;background:#fffe;border-radius:999px;box-shadow:0 2px 8px #0003}
.iv-btn{border:0;border-radius:999px;background:#7c3aed;color:#fff;font:inherit;font-weight:900;font-size:19px;padding:12px 30px;cursor:pointer;box-shadow:0 6px 16px #7c3aed55}
.iv-btn.is-ghost{background:#eef2f6;color:#14202b;box-shadow:none}
.iv-btn:disabled{opacity:.6;cursor:default}
.iv-link{border:0;background:none;font:inherit;color:#5f6b73;font-weight:700;cursor:pointer;text-decoration:underline}
.iv-row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
.iv-doors{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%}
.iv-door{border:0;border-radius:20px;background:#7c3aed;color:#fff;font:inherit;padding:14px 10px;cursor:pointer;display:grid;gap:4px;justify-items:center;box-shadow:0 6px 16px #7c3aed55}
.iv-door b{font-size:21px;font-weight:900}
.iv-door small{font-size:14px;font-weight:700;opacity:.92;line-height:1.3}
.iv-door:disabled{opacity:.6;cursor:default}
.iv-door + .iv-door{background:#0a7472;box-shadow:0 6px 16px #0a747255}
.iv-senses{list-style:none;margin:0;padding:0;display:grid;gap:8px;width:100%}
.iv-senses li{display:flex;align-items:center;gap:12px;padding:6px;border-radius:16px;background:#f0fdf4;text-align:start}
.iv-senses li.is-miss{background:#fff7ed}
.iv-senses img{width:56px;height:56px;border-radius:12px;object-fit:cover;flex:0 0 56px}
.iv-sense-dot{width:56px;height:56px;flex:0 0 56px;border-radius:12px;background:#fff;display:grid;place-items:center;font-weight:900;font-size:22px;color:#7c3aed}
.iv-sense-text{display:grid;gap:2px;min-width:0}
.iv-sense-text b{font-size:17px}
.iv-sense-text small{color:#9a3412;font-weight:700}
.iv-sense-text small.is-known{color:#15803d}
.iv-wordies{background:#fff3c4;color:#5b3a00;border-radius:999px;padding:4px 14px;font-weight:900;direction:ltr;unicode-bidi:isolate}
@keyframes iv-caught{to{transform:translateY(-40px) scale(.2);opacity:0}}
@keyframes iv-crash{60%{transform:scaleY(.6) scaleX(1.15)}to{transform:scale(.4);opacity:0}}
@keyframes iv-poof{from{opacity:1;transform:translateX(-50%) scale(.6)}to{opacity:0;transform:translateX(-50%) scale(1.4)}}
@keyframes iv-pop{50%{transform:scale(1.15)}}
@keyframes iv-popin{from{transform:scale(.85);opacity:0}}
@media (max-width:560px){.iv-hud{grid-template-columns:auto minmax(0,1fr) auto}.iv-hud-side{min-width:0}.iv-word{padding:4px 10px;gap:6px}.iv-slot{width:24px;height:24px}}
`;
