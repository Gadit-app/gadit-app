"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useLang } from "@/lib/lang-context";
import { useHref } from "@/lib/href";
import { classroomCopy } from "@/lib/classroom-i18n";
import { readHub, saveHub } from "@/lib/classroom-client";
import { catalogView, subjectIcon, type CatalogId, type CatalogView, type ViewTopic } from "@/lib/curriculum-catalog";
import { getWordSet, registerWordSet, setItems, type SetExtras, type WordSet } from "@/lib/word-sets";
import { GaditIcon } from "@/components/design/GaditIcon";
import { WaitText } from "@/components/WaitText";
import { SCHOOL_GUIDE_OPEN } from "@/lib/school-guide";
import { PREVIEW_LOCAL } from "@/lib/preview-games";

/**
 * The "בכיתה" hub (2026-12-13): the classroom account's home, and a tab of the
 * principal's dashboard. Pick the class (the school's classrooms) and a topic
 * of the school's curriculum (subject, then topic: the /sets catalog), then
 * big tiles that all use that topic: key words on the projector, "כל מילה",
 * games on the topic's words in projector mode, "תגיד את זה", and the class
 * quiz and game of the projector stage. The last class and topic are kept on
 * the computer (lib/classroom-client.ts); the class also tags what the
 * classroom account practises (per-class lines on the dashboard).
 */

type HubData = {
  schoolName: string;
  classes: Array<{ id: string; name: string; grade: string | null; teacherName: string | null }>;
  curriculum: string;
  levels: string[];
  gemaraCatalogOff?: boolean;
  classroom: boolean;
};

/** Where closing the projector comes back to (read by the word page). */
const SETS_RETURN_KEY = "gadit-sets-return";

function catalogFor(curriculum: string, lang: string): CatalogId {
  if (curriculum === "il-he" || curriculum === "il-ar" || curriculum === "za-caps") return curriculum;
  return lang === "ar" ? "il-ar" : lang === "he" ? "il-he" : "za-caps";
}

function norm(s: string) {
  return s.replace(/[֑-ׇً-ٰ"'״׳]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}

export function ClassHub({ embedded = false, returnUrl }: { embedded?: boolean; returnUrl?: string }) {
  const { user } = useAuth();
  const { lang } = useLang();
  const href = useHref();
  const c = classroomCopy(lang);

  const [data, setData] = useState<HubData | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    void (async () => {
      try {
        const r = await fetch("/api/classroom/hub", { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        if (!r.ok) throw new Error(String(r.status));
        const d = (await r.json()) as HubData;
        if (alive) setData(d);
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => { alive = false; };
  }, [user]);

  // The last class and topic on this computer.
  const [classId, setClassId] = useState<string>("");
  const [topicId, setTopicId] = useState<string>("");
  useEffect(() => {
    const h = readHub();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the device
    setClassId(h.classId ?? "");
    setTopicId(h.topicId ?? "");
  }, []);

  const view: CatalogView | null = useMemo(() => {
    if (!data) return null;
    const base = catalogView(catalogFor(data.curriculum, lang));
    return data.gemaraCatalogOff ? { ...base, topics: base.topics.filter((t) => t.s !== "gemara") } : base;
  }, [data, lang]);
  const allowed = useMemo(() => (view && data ? view.levels.map((l) => l.key).filter((k) => data.levels.includes(k)) : []), [view, data]);
  const topic: ViewTopic | undefined = view && topicId ? view.topics.find((t) => t.id === topicId && allowed.includes(t.l)) : undefined;

  // A class that was deleted since counts as none.
  const classes = data?.classes ?? [];
  const cls = classes.find((x) => x.id === classId);

  const pickClass = (id: string) => {
    setClassId(id);
    saveHub({ classId: id, className: classes.find((x) => x.id === id)?.name ?? "" });
  };
  const pickTopic = (t: ViewTopic | null) => {
    setTopicId(t?.id ?? "");
    saveHub({ topicId: t?.id ?? "", subject: t?.s ?? "", level: t?.l ?? "" });
  };

  // The topic's key words (the same unit the /sets projector opens).
  const [loaded, setLoaded] = useState<{ id: string; set: WordSet | null } | null>(null);
  useEffect(() => {
    if (!topic || !user || getWordSet(topic.id)) return;
    let alive = true;
    void (async () => {
      try {
        const r = await fetch(`/api/curriculum-set?id=${encodeURIComponent(topic.id)}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        if (!r.ok) throw new Error(String(r.status));
        const d = (await r.json()) as { set: WordSet; defs: Record<string, string> } & SetExtras;
        registerWordSet(d.set, d.defs ?? {}, { items: d.items, visuals: d.visuals, locked: d.locked });
        if (alive) setLoaded({ id: topic.id, set: d.set });
      } catch {
        if (alive) setLoaded({ id: topic.id, set: null });
      }
    })();
    return () => { alive = false; };
  }, [topic, user]);
  const set: WordSet | null = topic ? getWordSet(topic.id) ?? (loaded?.id === topic.id ? loaded.set : null) : null;
  const setState: "idle" | "loading" | "ready" | "error" = !topic ? "idle" : set ? "ready" : loaded?.id === topic.id ? "error" : "loading";

  const firstWord = (() => {
    if (!set) return null;
    const items = setItems(set.id);
    if (items?.length) return { w: items[0].w, m: items[0].m };
    return set.words[0] ? { w: set.words[0], m: undefined as string | undefined } : null;
  })();
  const stageHref = (act?: "quiz" | "game") =>
    firstWord && set
      ? href(`/word/${encodeURIComponent(firstWord.w)}?present=1&set=${encodeURIComponent(set.id)}${firstWord.m ? `&m=${encodeURIComponent(firstWord.m)}` : ""}${act ? `&act=${act}` : ""}`)
      : "";
  const rememberReturn = () => {
    if (!set) return;
    try {
      sessionStorage.setItem(SETS_RETURN_KEY, JSON.stringify({ setId: set.id, url: returnUrl ?? window.location.pathname + window.location.search }));
    } catch { /* storage blocked */ }
  };

  if (!user) return null;
  if (failed) return <p className="ch-note">{c.schoolsOnly}</p>;
  if (!data || !view) return <div className="ch-wait"><span className="ch-spin" aria-hidden /></div>;

  const topicReady = setState === "ready" && !!firstWord;
  const gamesHref = href(`/play?present=1${topic ? `&topic=${encodeURIComponent(topic.id)}` : ""}`);

  return (
    <div className={"ch" + (embedded ? " ch-embedded" : "")}>
      <style>{CSS}</style>
      {!embedded && (
        <div className="ch-hero">
          <h1 className="ch-h1">{data.schoolName || c.hubTitle}</h1>
          <p className="ch-sub">{c.hubSub}</p>
          {/* The staff guide (2026-12-28), Hebrew only like its videos. */}
          {lang === "he" && (SCHOOL_GUIDE_OPEN || PREVIEW_LOCAL) && (
            <Link href={href("/school-guide")} className="ch-guide">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="m10 8.5 5 3.5-5 3.5z" /></svg>
              מדריך למורים: איך עובדים עם Gadit
            </Link>
          )}
        </div>
      )}

      {/* The class */}
      <section className="ch-sec">
        <h2 className="ch-h2">{c.classLabel}</h2>
        {classes.length ? (
          <div className="ch-chips" role="radiogroup" aria-label={c.pickClass}>
            {classes.map((x) => (
              <button key={x.id} type="button" role="radio" aria-checked={x.id === classId} className={"ch-chip" + (x.id === classId ? " on" : "")} onClick={() => pickClass(x.id)}>
                {x.name || x.grade || x.teacherName || "?"}
              </button>
            ))}
            <button type="button" role="radio" aria-checked={!cls} className={"ch-chip ghost" + (!cls ? " on" : "")} onClick={() => pickClass("")}>
              {c.noClassChoice}
            </button>
          </div>
        ) : (
          <p className="ch-note">{data.classroom ? c.noClassesTeacher : c.noClassesPrincipal}</p>
        )}
      </section>

      {/* The topic */}
      <section className="ch-sec">
        <h2 className="ch-h2">{c.topicLabel}</h2>
        {!allowed.length ? (
          <p className="ch-note">{c.noLevels}</p>
        ) : topic ? (
          <div className="ch-picked">
            <img src={subjectIcon(topic.s)} alt="" width={48} height={48} loading="lazy" />
            <div className="ch-picked-text">
              <div className="ch-picked-sub">{[view.subjects.find((s) => s.key === topic.s)?.name, topic.g ? view.gradeLabel(topic.g) : ""].filter(Boolean).join(" · ")}</div>
              <div className="ch-picked-title">{topic.t}</div>
              {set && <div className="ch-picked-sub">{c.words(set.words.length)}</div>}
            </div>
            <button type="button" className="ch-change" onClick={() => pickTopic(null)}>{c.change}</button>
          </div>
        ) : (
          <TopicPicker view={view} allowed={allowed} onPick={pickTopic} />
        )}
      </section>

      {/* The tiles */}
      <section className="ch-sec">
        {topic && setState === "loading" && <p className="ch-note"><span className="ch-spin" aria-hidden /> <WaitText text={c.loadingTopic} live /></p>}
        {topic && setState === "error" && <p className="ch-note">{c.topicFail}</p>}
        {!topic && allowed.length > 0 && <p className="ch-note">{c.noTopicYet}</p>}
        <div className="ch-tiles">
          <Tile on={topicReady} href={stageHref()} onClick={rememberReturn} icon="notebook" title={c.tileKeyWords} sub={c.tileKeyWordsSub} tone="teal" />
          <Tile on href={href("/read")} icon="read" title={c.tileRead} sub={c.tileReadSub} tone="blue" />
          <Tile on={!!topic} href={gamesHref} icon="play" title={c.tileGames} sub={c.tileGamesSub} tone="violet" />
          <Tile on href={href("/say")} icon="say" title={c.tileSay} sub={c.tileSaySub} tone="amber" />
          <Tile on={topicReady} href={stageHref("quiz")} onClick={rememberReturn} glyph="quiz" title={c.tileQuiz} sub={c.tileQuizSub} tone="rose" />
          <Tile on={topicReady} href={stageHref("game")} onClick={rememberReturn} glyph="game" title={c.tileGame} sub={c.tileGameSub} tone="green" />
        </div>
      </section>
    </div>
  );
}

const TONES: Record<string, string> = { teal: "#0E8A8A", blue: "#2563EB", violet: "#7C3AED", amber: "#B45309", rose: "#BE123C", green: "#15803D" };

function Tile({ on, href, onClick, icon, glyph, title, sub, tone }: {
  on: boolean; href: string; onClick?: () => void; icon?: "notebook" | "read" | "play" | "say"; glyph?: "quiz" | "game"; title: string; sub: string; tone: string;
}) {
  const inner = (
    <>
      <span className="ch-tile-ico" aria-hidden>
        {icon ? <GaditIcon name={icon} size={56} className="is-3d" /> : glyph === "quiz" ? <QuizGlyph /> : <GameGlyph />}
      </span>
      <span className="ch-tile-title">{title}</span>
      <span className="ch-tile-sub">{sub}</span>
    </>
  );
  const style = { ["--c" as string]: TONES[tone] };
  if (!on || !href) return <span className="ch-tile off" aria-disabled="true" style={style}>{inner}</span>;
  return <Link href={href} className="ch-tile" style={style} onClick={onClick}>{inner}</Link>;
}

function TopicPicker({ view, allowed, onPick }: { view: CatalogView; allowed: string[]; onPick: (t: ViewTopic) => void }) {
  const { lang } = useLang();
  const c = classroomCopy(lang);
  const [level, setLevel] = useState(() => readHub().level ?? "");
  const lvl = allowed.includes(level) ? level : allowed.includes(view.defaultLevel) ? view.defaultLevel : allowed[0];
  const [subject, setSubject] = useState("");
  const [q, setQ] = useState("");
  const inLevel = useMemo(() => view.topics.filter((t) => t.l === lvl), [view, lvl]);
  const subjects = useMemo(() => {
    const n = new Map<string, number>();
    for (const t of inLevel) n.set(t.s, (n.get(t.s) ?? 0) + 1);
    return view.subjects.filter((s) => n.has(s.key)).map((s) => ({ ...s, n: n.get(s.key) ?? 0 }));
  }, [view, inLevel]);
  const nq = norm(q);
  const topics = subject ? inLevel.filter((t) => t.s === subject) : nq ? inLevel.filter((t) => norm(t.t).includes(nq)) : [];
  const shown = subject && nq ? topics.filter((t) => norm(t.t).includes(nq)) : topics;

  return (
    <div className="ch-picker">
      {allowed.length > 1 && !subject && (
        <div className="ch-levels" role="tablist">
          {view.levels.filter((l) => allowed.includes(l.key)).map((l) => (
            <button key={l.key} type="button" role="tab" aria-selected={l.key === lvl} className={"ch-level" + (l.key === lvl ? " on" : "")} onClick={() => { setLevel(l.key); saveHub({ level: l.key }); }}>
              {l.name}
            </button>
          ))}
        </div>
      )}
      <div className="ch-search">
        <input type="search" dir={view.dir} value={q} onChange={(e) => setQ(e.target.value)} placeholder={c.searchTopics} aria-label={c.searchTopics} />
      </div>
      {subject ? (
        <>
          <button type="button" className="ch-back" onClick={() => { setSubject(""); setQ(""); }}>{c.back}</button>
          <h3 className="ch-h3">{view.subjects.find((s) => s.key === subject)?.name}</h3>
        </>
      ) : null}
      {subject || nq ? (
        <ul className="ch-topics">
          {shown.map((t) => (
            <li key={t.id}>
              <button type="button" className="ch-topic" onClick={() => onPick(t)}>
                <span className="ch-topic-title">{t.t}</span>
                <span className="ch-topic-meta">{[!subject ? view.subjects.find((s) => s.key === t.s)?.name : "", t.g ? view.gradeLabel(t.g) : ""].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="ch-subjects">
          {subjects.map((s) => (
            <button key={s.key} type="button" className="ch-subject" onClick={() => setSubject(s.key)}>
              <img src={subjectIcon(s.key)} alt="" width={56} height={56} loading="lazy" />
              <span className="ch-subject-name">{s.name}</span>
              <span className="ch-subject-n">{c.topics(s.n)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function QuizGlyph() {
  return (
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6" /><path d="M12 17h.01" />
    </svg>
  );
}
function GameGlyph() {
  return (
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9.5 2.5h5" />
    </svg>
  );
}

const CSS = `
.ch{max-width:1080px;margin:0 auto}
.ch-hero{text-align:center;margin:8px 0 22px}
.ch-h1{font-size:clamp(26px,3.6vw,36px);font-weight:800;margin:0 0 6px;letter-spacing:-.01em;text-wrap:balance}
.ch-sub{color:var(--ink-muted,#4B5563);font-size:17px;margin:0}
.ch-guide{display:inline-flex;align-items:center;gap:8px;margin-top:12px;padding:8px 14px;border-radius:999px;background:#E0F6F4;color:#0E7490;font-weight:800;font-size:15px;text-decoration:none}
.ch-guide:hover{background:#CFF1EE}
.ch-sec{margin:0 0 22px}
.ch-h2{font-size:15px;font-weight:800;color:var(--ink-soft,#374151);margin:0 0 10px;letter-spacing:.01em}
.ch-h3{font-size:19px;font-weight:800;margin:4px 0 10px}
.ch-note{color:var(--ink-muted,#4B5563);font-size:15.5px;margin:0 0 12px;display:flex;align-items:center;gap:8px}
.ch-chips{display:flex;flex-wrap:wrap;gap:8px}
.ch-chip{border:1.5px solid var(--rule,#D1D5DB);background:var(--surface,#fff);color:var(--ink,#111827);font:inherit;font-size:17px;font-weight:700;padding:10px 18px;border-radius:999px;cursor:pointer;min-height:48px}
.ch-chip.ghost{font-weight:600;color:var(--ink-muted,#4B5563)}
.ch-chip.on{background:#0EA5A5;border-color:#0EA5A5;color:#fff}
.ch-picked{display:flex;align-items:center;gap:14px;background:var(--surface,#fff);border:1.5px solid #0EA5A5;border-radius:16px;padding:12px 16px}
.ch-picked img{flex-shrink:0;border-radius:12px}
.ch-picked-text{flex:1;min-width:0}
.ch-picked-title{font-size:20px;font-weight:800;line-height:1.3}
.ch-picked-sub{font-size:14px;color:var(--ink-muted,#4B5563)}
.ch-change{border:1px solid var(--rule,#D1D5DB);background:transparent;font:inherit;font-size:15px;font-weight:700;color:var(--ink,#111827);padding:8px 14px;border-radius:10px;cursor:pointer;min-height:44px}
.ch-levels{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
.ch-level{border:1px solid var(--rule,#D1D5DB);background:var(--surface,#fff);font:inherit;font-size:15px;font-weight:700;padding:8px 14px;border-radius:10px;cursor:pointer;color:var(--ink-soft,#374151)}
.ch-level.on{background:var(--ink,#111827);color:#fff;border-color:var(--ink,#111827)}
.ch-search{margin-bottom:12px}
.ch-search input{width:100%;box-sizing:border-box;border:1px solid var(--rule,#D1D5DB);background:var(--surface,#fff);color:var(--ink,#111827);border-radius:12px;padding:12px 14px;font:inherit;font-size:16px}
.ch-search input:focus{outline:none;border-color:#0EA5A5;box-shadow:0 0 0 3px rgba(14,165,165,.15)}
.ch-back{border:none;background:transparent;font:inherit;font-size:15px;font-weight:700;color:#0E7490;cursor:pointer;padding:4px 0}
.ch-subjects{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.ch-subject{display:flex;flex-direction:column;align-items:center;gap:6px;border:1px solid var(--rule,#E5E7EB);background:var(--surface,#fff);border-radius:14px;padding:14px 8px;cursor:pointer;font:inherit;color:var(--ink,#111827)}
.ch-subject:hover{border-color:#0EA5A5}
.ch-subject-name{font-weight:800;font-size:15.5px;text-align:center}
.ch-subject-n{font-size:12.5px;color:var(--ink-muted,#6B7280)}
.ch-topics{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;max-height:420px;overflow:auto}
.ch-topic{width:100%;display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:start;border:1px solid var(--rule,#E5E7EB);background:var(--surface,#fff);border-radius:12px;padding:12px 14px;cursor:pointer;font:inherit;color:var(--ink,#111827);min-height:48px}
.ch-topic:hover{border-color:#0EA5A5}
.ch-topic-title{font-weight:700;font-size:16px}
.ch-topic-meta{font-size:13px;color:var(--ink-muted,#6B7280);flex-shrink:0}
.ch-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
.ch-tile{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:6px;padding:20px 18px 18px;border-radius:18px;background:var(--surface,#fff);border:1.5px solid color-mix(in srgb,var(--c) 30%,transparent);text-decoration:none;color:var(--ink,#111827);min-height:150px;box-shadow:0 1px 3px rgba(11,18,32,.06);transition:transform .12s ease,box-shadow .12s ease}
.ch-tile:hover{transform:translateY(-2px);box-shadow:0 8px 22px rgba(11,18,32,.10)}
.ch-tile.off{opacity:.45;cursor:default;box-shadow:none}
.ch-tile.off:hover{transform:none}
.ch-tile-ico{color:var(--c);display:inline-flex}
.ch-tile-title{font-size:22px;font-weight:800;color:var(--c)}
.ch-tile-sub{font-size:14.5px;line-height:1.45;color:var(--ink-muted,#4B5563)}
.ch-wait{display:flex;justify-content:center;padding:40px 0}
.ch-spin{display:inline-block;width:16px;height:16px;border-radius:50%;border:2px solid #CCFBF1;border-top-color:#0EA5A5;animation:ch-spin .8s linear infinite}
@keyframes ch-spin{to{transform:rotate(360deg)}}
.ch-embedded .ch-tiles{grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}
`;
