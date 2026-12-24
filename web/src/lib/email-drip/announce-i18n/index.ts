/**
 * Translations of the "What's new" emails (lib/email-drip/announcements.ts)
 * into every UI language beyond Hebrew and English (2026-12-25 language
 * sweep). One JSON file per language, keyed by announcement id:
 *   { "<id>": { "subject", "body", "ctaText", "next"? } }
 * Bodies are markdown-lite like the Hebrew and English ones; {name} is the
 * first name. Server code only (the cron and the admin route).
 */
import type { EmailContent } from "../render";
import a_af from "./af.json";
import a_am from "./am.json";
import a_ar from "./ar.json";
import a_bn from "./bn.json";
import a_cs from "./cs.json";
import a_da from "./da.json";
import a_de from "./de.json";
import a_el from "./el.json";
import a_es from "./es.json";
import a_fa from "./fa.json";
import a_fil from "./fil.json";
import a_fr from "./fr.json";
import a_hi from "./hi.json";
import a_hu from "./hu.json";
import a_id from "./id.json";
import a_it from "./it.json";
import a_ja from "./ja.json";
import a_ko from "./ko.json";
import a_nl from "./nl.json";
import a_nr from "./nr.json";
import a_nso from "./nso.json";
import a_pl from "./pl.json";
import a_pt from "./pt.json";
import a_ru from "./ru.json";
import a_sk from "./sk.json";
import a_ss from "./ss.json";
import a_st from "./st.json";
import a_sw from "./sw.json";
import a_th from "./th.json";
import a_tn from "./tn.json";
import a_tr from "./tr.json";
import a_ts from "./ts.json";
import a_uk from "./uk.json";
import a_ve from "./ve.json";
import a_vi from "./vi.json";
import a_xh from "./xh.json";
import a_zh_CN from "./zh-CN.json";
import a_zh_TW from "./zh-TW.json";
import a_zu from "./zu.json";

type Entry = { subject?: string; body?: string; ctaText?: string; next?: string };

const FILES: Record<string, Record<string, Entry>> = {
  af: a_af as Record<string, Entry>,
  am: a_am as Record<string, Entry>,
  ar: a_ar as Record<string, Entry>,
  bn: a_bn as Record<string, Entry>,
  cs: a_cs as Record<string, Entry>,
  da: a_da as Record<string, Entry>,
  de: a_de as Record<string, Entry>,
  el: a_el as Record<string, Entry>,
  es: a_es as Record<string, Entry>,
  fa: a_fa as Record<string, Entry>,
  fil: a_fil as Record<string, Entry>,
  fr: a_fr as Record<string, Entry>,
  hi: a_hi as Record<string, Entry>,
  hu: a_hu as Record<string, Entry>,
  id: a_id as Record<string, Entry>,
  it: a_it as Record<string, Entry>,
  ja: a_ja as Record<string, Entry>,
  ko: a_ko as Record<string, Entry>,
  nl: a_nl as Record<string, Entry>,
  nr: a_nr as Record<string, Entry>,
  nso: a_nso as Record<string, Entry>,
  pl: a_pl as Record<string, Entry>,
  pt: a_pt as Record<string, Entry>,
  ru: a_ru as Record<string, Entry>,
  sk: a_sk as Record<string, Entry>,
  ss: a_ss as Record<string, Entry>,
  st: a_st as Record<string, Entry>,
  sw: a_sw as Record<string, Entry>,
  th: a_th as Record<string, Entry>,
  tn: a_tn as Record<string, Entry>,
  tr: a_tr as Record<string, Entry>,
  ts: a_ts as Record<string, Entry>,
  uk: a_uk as Record<string, Entry>,
  ve: a_ve as Record<string, Entry>,
  vi: a_vi as Record<string, Entry>,
  xh: a_xh as Record<string, Entry>,
  "zh-CN": a_zh_CN as Record<string, Entry>,
  "zh-TW": a_zh_TW as Record<string, Entry>,
  zu: a_zu as Record<string, Entry>,
};

/** The translations of one announcement, by UI language (only complete ones). */
export function announceT(id: string): Record<string, EmailContent> {
  const out: Record<string, EmailContent> = {};
  for (const [lang, file] of Object.entries(FILES)) {
    const e = file[id];
    if (e?.subject && e.body && e.ctaText) out[lang] = { subject: e.subject, heading: "", body: e.body, ctaText: e.ctaText, next: e.next ?? "" };
  }
  return out;
}
