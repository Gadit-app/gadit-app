/**
 * The journey's screen texts in every UI language beyond he/en (Gadi
 * 2026-12-24). Hebrew and English stay inline in the four screens (the
 * cards, the run, the map, the shop); every other language is one small file
 * in ./copy/<lang>.json (scripts/games-copy-build.mjs), loaded only when the
 * screen is in that language (JourneyGate).
 *
 * File: { index, run, map, shop, items }. A screen compiles its section into
 * the shape of its English copy (lib/game-copy.ts); the run also reads the
 * question texts of `index`, the map and the shop some of `index` and `run`.
 */
import type { ReactNode } from "react";
import { makePack, useLangPacks, type Pack } from "@/lib/lang-pack";
import { compileCopy, type CopySpec } from "@/lib/game-copy";

export type JourneyFile = { index?: Record<string, unknown>; run?: Record<string, unknown>; map?: Record<string, unknown>; shop?: Record<string, unknown>; items?: Record<string, string> };

export const JOURNEY_PACK = makePack<JourneyFile>({}, {
  "ar": () => import("./copy/ar.json"),
  "ru": () => import("./copy/ru.json"),
  "es": () => import("./copy/es.json"),
  "pt": () => import("./copy/pt.json"),
  "fr": () => import("./copy/fr.json"),
  "de": () => import("./copy/de.json"),
  "cs": () => import("./copy/cs.json"),
  "sk": () => import("./copy/sk.json"),
  "it": () => import("./copy/it.json"),
  "ja": () => import("./copy/ja.json"),
  "hi": () => import("./copy/hi.json"),
  "am": () => import("./copy/am.json"),
  "uk": () => import("./copy/uk.json"),
  "tr": () => import("./copy/tr.json"),
  "pl": () => import("./copy/pl.json"),
  "fa": () => import("./copy/fa.json"),
  "id": () => import("./copy/id.json"),
  "nl": () => import("./copy/nl.json"),
  "el": () => import("./copy/el.json"),
  "zu": () => import("./copy/zu.json"),
  "vi": () => import("./copy/vi.json"),
  "fil": () => import("./copy/fil.json"),
  "af": () => import("./copy/af.json"),
  "sw": () => import("./copy/sw.json"),
  "zh-CN": () => import("./copy/zh-CN.json"),
  "zh-TW": () => import("./copy/zh-TW.json"),
  "ko": () => import("./copy/ko.json"),
  "th": () => import("./copy/th.json"),
  "bn": () => import("./copy/bn.json"),
  "da": () => import("./copy/da.json"),
  "hu": () => import("./copy/hu.json"),
  "xh": () => import("./copy/xh.json"),
  "nso": () => import("./copy/nso.json"),
  "tn": () => import("./copy/tn.json"),
  "st": () => import("./copy/st.json"),
  "ts": () => import("./copy/ts.json"),
  "ss": () => import("./copy/ss.json"),
  "ve": () => import("./copy/ve.json"),
  "nr": () => import("./copy/nr.json"),
});

/** Waits for the screen's language before the screen renders (no hooks of its own: see lang-pack). */
export function JourneyGate({ lang, children }: { lang: string; children: ReactNode }) {
  useLangPacks([JOURNEY_PACK] as Pack<unknown>[], lang);
  return children;
}

type Section = "index" | "run" | "map" | "shop";
const compiled = new Map<string, unknown>();

/**
 * The copy of one screen in `lang`: its section of the language's file, the
 * texts it shares with other sections (`also`: the same key there; `alias`:
 * key -> "section.key"), compiled into the shape of the English copy. null
 * when the language has no file loaded (the screen then reads English).
 */
export function journeyCopy<T extends object>(lang: string, section: Section, en: T, also: Section[] = [], alias: Record<string, string> = {}): T | null {
  const file = JOURNEY_PACK.data[lang];
  if (!file) return null;
  const key = `${lang}:${section}`;
  const hit = compiled.get(key);
  if (hit) return hit as T;
  const own = (file[section] ?? {}) as Record<string, unknown>;
  const raw: Record<string, unknown> = { ...Object.assign({}, ...also.map((s) => file[s] ?? {})), ...own };
  for (const [k, from] of Object.entries(alias)) {
    if (k in own) continue;
    const [s, f] = from.split(".");
    const v = (file[s as Section] as Record<string, unknown> | undefined)?.[f];
    if (v !== undefined) raw[k] = v;
  }
  const out = compileCopy(raw, en, JOURNEY_SPEC, lang);
  compiled.set(key, out);
  return out;
}

/** The name of a shop item in `lang`: the language's file, else Hebrew or English. */
export function itemName(it: { id: string; he: string; en: string }, lang: string): string {
  if (lang === "he") return it.he;
  const t = JOURNEY_PACK.data[lang]?.items?.[it.id];
  return typeof t === "string" && t.trim() ? t : it.en;
}

/** The arguments of the templated texts of every journey screen (lib/game-copy.ts). */
export const JOURNEY_SPEC: CopySpec = {
  count: { a: ["n", "of"], p: "of" },
  todayCount: { a: ["n"] },
  of: { a: ["n", "of"], p: "of" },
  star: { a: ["n", "of"], p: "of" },
  frameUp: { a: ["f"] },
  found: { a: ["d"] },
  worth: { a: ["n"] },
  waitIn: { a: ["n"] },
  fortN: { a: ["n"] },
  holds: { a: ["name", "n"] },
  place: { a: ["p", "of"], p: "of" },
  arrived: { a: ["name"] },
  held: { a: ["name"] },
  freedCount: { a: ["n", "of"], p: "of" },
  stillHolds: { a: ["name", "n"] },
  alsoNow: { a: ["names"] },
  earlierToday: { a: ["names"] },
  worldToday: { a: ["n"], loc: true },
  picked: { a: ["name"] },
  coinsN: { a: ["n"] },
  trees: { a: ["n"] },
  fort: { a: ["n"] },
  friend: { a: ["name"] },
  waits: { a: ["name"] },
  treesHere: { a: ["n"] },
  buy: { a: ["n"] },
  short: { a: ["n"] },
  price: { a: ["n"] },
  earn: { a: ["n"] },
  earnMore: { a: ["n"] },
};
