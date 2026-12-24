"use client";

/**
 * AccountPage — CrispTech surface (light paper, teal/purple accents).
 *
 * Replaces the previous dark "navy + stars" stage that pre-dated the
 * wordbook redesign. Structure follows NotebookClient/PricingClient:
 * inline wb-shell-topbar, single white card with sections, wb-home-footer.
 *
 * Sections in the card:
 *   1. Hero — "Your space" eyebrow + first-name welcome in Lora italic.
 *   2. Plan — tier name in tier color, trial badge if trialing,
 *      Manage/Upgrade/Change CTAs.
 *   3. Usage — image generation meter (Basic gets Locked; Clear/Deep
 *      see X/N this month). Searches meter for paid tiers only.
 *   4. Email + Sign out — surfaces the email and a primary-style
 *      sign-out button (the one Gadi flagged was missing inline).
 *   5. Delete account — small low-prominence link under a dashed rule.
 */

import { WaitText } from "@/components/WaitText";
import { ToolKidsToggle } from "@/components/design/ToolKidsToggle";
import RETENTION_I18N from "@/lib/retention-i18n.json";
import { planCopy } from "@/lib/plan-copy";
import { miscUi } from "@/lib/misc-ui-i18n";
import { INDIVIDUAL_MONTHLY } from "@/lib/individual-prices";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useLang } from "@/lib/lang-context";
import { v2 } from "@/lib/i18n-v2";
import { ShareButton, APP_SHARE_COPY } from "@/components/ShareButton";
import { LangSwitchMobile } from "@/components/LangSwitchMobile";
import { WbShellNav, WbShellBurger } from "@/components/design/WbShellChrome";
import { WbUserMenu } from "@/components/design/WbUserMenu";
import { DeleteAccountModal, REASONS as EXIT_REASONS } from "@/components/design/DeleteAccountModal";
import { isPlayModeClient } from "@/lib/play-copy";
import { familySwitchUi } from "@/lib/family-switch/ui";
import { LANGUAGES, langNameIn, type Lang } from "@/lib/i18n";
import { toggleLangGroup } from "@/lib/lang-groups";
import { LangSearchList } from "@/components/LangSearch";
import { useHref } from "@/lib/href";
import { isIosApp } from "@/lib/native-app";
import { nativeManageSubscriptions } from "@/lib/native-iap";
import { subscribeCopy } from "@/lib/subscribe-copy";
import { countCached, setCachedWordsBulk } from "@/lib/offline-db";
import { openHelp, useHelpReady } from "@/lib/help-chat/ready";

// Upgrade button label template.
const UPGRADE_TO_COPY: Record<Lang, string> = {
  en: "Upgrade to {plan}",
  he: "שדרוג ל-{plan}",
  ar: "الترقية إلى {plan}",
  ru: "Перейти на {plan}",
  es: "Mejorar a {plan}",
  pt: "Fazer upgrade para {plan}",
  fr: "Passer à {plan}",
  de: "Auf {plan} upgraden",
  cs: "Přejít na {plan}",
  sk: "Prejsť na {plan}",
  it: "Passa a {plan}",
  ja: "{plan}にアップグレード",
  hi: "{plan} में अपग्रेड करें",
  am: "ወደ {plan} ያሳድጉ",
  uk: "Перейти на {plan}",
  tr: "{plan} planına geç",
  pl: "Przejdź na {plan}",
  fa: "ارتقا به {plan}",
  id: "Tingkatkan ke {plan}",
  nl: "Upgraden naar {plan}",
  el: "Αναβάθμιση σε {plan}",
  zu: "Thuthukela ku-{plan}",
  vi: "Nâng cấp lên {plan}",
  fil: "Mag-upgrade sa {plan}",
  af: "Gradeer op na {plan}",
  sw: "Pandisha hadi {plan}",
  "zh-CN": "升级到 {plan}",
  "zh-TW": "升級至 {plan}",
  ko: "{plan}(으)로 업그레이드",
  th: "อัปเกรดเป็น {plan}",
  bn: "{plan}-এ আপগ্রেড করুন",
  da: "Opgrader til {plan}",
  hu: "Váltás erre: {plan}",
  xh: "Nyusela kwi-{plan}",
  nso: "Kaonafatša go {plan}",
  tn: "Tlhatlosetsa go {plan}",
  st: "Ntlafatsetsa ho {plan}",
  ts: "Tlakusela eka {plan}",
  ss: "Khuphukela ku-{plan}",
  ve: "Khwinifhadzani u ya kha {plan}",
  nr: "Thuthukisela ku-{plan}",
};

// Help-link label pointing to /contact#billing.
const BILLING_HELP_COPY: Record<Lang, string> = {
  en: "Need help with billing? See the guide ›",
  he: "בעיה? המדריך לחיוב ›",
  ar: "مشكلة؟ دليل الفوترة ›",
  ru: "Нужна помощь? Руководство по оплате ›",
  es: "¿Problemas? Guía de facturación ›",
  pt: "Problema? Guia de faturamento ›",
  fr: "Un souci ? Guide de facturation ›",
  de: "Probleme? Hilfe zur Abrechnung ›",
  cs: "Problém? Návod k fakturaci ›",
  sk: "Problém? Návod k fakturácii ›",
  it: "Problemi? Guida alla fatturazione ›",
  ja: "お困りですか? 請求の手引き ›",
  hi: "बिलिंग में मदद चाहिए? गाइड देखें ›",
  am: "ችግር አለ? የክፍያ መመሪያ ›",
  uk: "Потрібна допомога? Посібник з оплати ›",
  tr: "Sorun mu var? Faturalandırma rehberi ›",
  pl: "Problem? Przewodnik po płatnościach ›",
  fa: "مشکلی هست؟ راهنمای پرداخت ›",
  id: "Ada kendala? Panduan tagihan ›",
  nl: "Hulp nodig? Uitleg over betalen ›",
  el: "Χρειάζεστε βοήθεια; Οδηγός χρέωσης ›",
  zu: "Udinga usizo ngokukhokha? Bona umhlahlandlela ›",
  vi: "Cần hỗ trợ? Hướng dẫn thanh toán ›",
  fil: "May problema? Gabay sa pagsingil ›",
  af: "Hulp nodig? Gids oor betaling ›",
  sw: "Unahitaji msaada? Mwongozo wa malipo ›",
  "zh-CN": "遇到问题？查看付款指南 ›",
  "zh-TW": "遇到問題？查看付款指南 ›",
  ko: "문제가 있나요? 결제 안내 ›",
  th: "มีปัญหาหรือไม่? ดูคู่มือการชำระเงิน ›",
  bn: "সমস্যা? বিলিং গাইড দেখুন ›",
  da: "Brug for hjælp? Guide til betaling ›",
  hu: "Segítség kell? Fizetési útmutató ›",
  xh: "Ufuna uncedo ngeentlawulo? Jonga isikhokelo ›",
  nso: "O nyaka thušo ka ditefo? Bona tlhahlo ›",
  tn: "O tlhoka thuso ka dituelo? Bona kaedi ›",
  st: "O hloka thuso ka ditefo? Bona tataiso ›",
  ts: "Xana mi lava mpfuno hi ku hakela? Vonani xikombandlela ›",
  ss: "Udzinga lusito ngetinkhokhelo? Buka umhlahlandlela ›",
  ve: "Ni ṱoḓa thuso nga mbadelo? Sedzani tsumbandila ›",
  nr: "Udinga isizo ngokubhadela? Qala umhlahlandlela ›",
};

// Offline pack meter label.
const OFFLINE_AVAILABLE_COPY: Record<Lang, string> = {
  en: "Available offline",
  he: "זמין אופליין",
  ar: "متاح بدون إنترنت",
  ru: "Доступно офлайн",
  es: "Disponible sin conexión",
  pt: "Disponível offline",
  fr: "Disponible hors ligne",
  de: "Offline verfügbar",
  cs: "Dostupné offline",
  sk: "Dostupné offline",
  it: "Disponibile offline",
  ja: "オフラインで利用可",
  hi: "ऑफ़लाइन उपलब्ध",
  am: "ያለ ኢንተርኔት ይገኛል",
  uk: "Доступно офлайн",
  tr: "Çevrimdışı kullanılabilir",
  pl: "Dostępne offline",
  fa: "در دسترس بدون اینترنت",
  id: "Tersedia offline",
  nl: "Offline beschikbaar",
  el: "Διαθέσιμα εκτός σύνδεσης",
  zu: "Kuyatholakala ngaphandle kwe-inthanethi",
  vi: "Dùng được khi ngoại tuyến",
  fil: "Magagamit offline",
  af: "Aflyn beskikbaar",
  sw: "Inapatikana bila mtandao",
  "zh-CN": "可离线使用",
  "zh-TW": "可離線使用",
  ko: "오프라인 사용 가능",
  th: "ใช้งานออฟไลน์ได้",
  bn: "অফলাইনে পাওয়া যায়",
  da: "Tilgængelig offline",
  hu: "Offline elérhető",
  xh: "Iyafumaneka ungekho kwi-intanethi",
  nso: "E hwetšagala ntle le inthanete",
  tn: "E a dirisega kwa ntle ga inthanete",
  st: "E fumaneha ntle le inthanete",
  ts: "Ya kumeka handle ka inthanete",
  ss: "Kuyatfolakala ngaphandle kwe-inthanethi",
  ve: "Zwi a wanala hu si na inthanethe",
  nr: "Kuyatholakala ngaphandle kwe-inthanethi",
};

// Unit after the offline word count.
const WORDS_UNIT_COPY: Record<Lang, string> = {
  en: "words",
  he: "מילים",
  ar: "كلمات",
  ru: "слов",
  es: "palabras",
  pt: "palavras",
  fr: "mots",
  de: "Wörter",
  cs: "slov",
  sk: "slov",
  it: "parole",
  ja: "語",
  hi: "शब्द",
  am: "ቃላት",
  uk: "слів",
  tr: "kelime",
  pl: "słów",
  fa: "واژه",
  id: "kata",
  nl: "woorden",
  el: "λέξεις",
  zu: "amagama",
  vi: "từ",
  fil: "salita",
  af: "woorde",
  sw: "maneno",
  "zh-CN": "个词",
  "zh-TW": "個詞",
  ko: "단어",
  th: "คำ",
  bn: "শব্দ",
  da: "ord",
  hu: "szó",
  xh: "amagama",
  nso: "mantšu",
  tn: "mafoko",
  st: "mantswe",
  ts: "marito",
  ss: "emagama",
  ve: "maipfi",
  nr: "amezwi",
};

type Plan = "basic" | "clear" | "deep";

// Monthly price ids for the in-account upgrade buttons. A Basic user who wants
// to upgrade used to be dumped on /pricing (individual plans on top, Family at
// the bottom) and had to hunt for the right plan; these send them straight to
// the card-entry checkout for the plan they picked. Gadi 2026-09-10.
// Clear and Deep became one Individual plan (Gadi 2026-10-06).
const CHECKOUT_PRICES = {
  family: process.env.NEXT_PUBLIC_STRIPE_PRICE_FAMILY_MONTHLY ?? "",
  individual: INDIVIDUAL_MONTHLY,
} as const;

/** "Upgrade to <Plan>" — plan name stays Latin (brand rule). {plan} is swapped in. */
function upgradeLabel(lang: string, planName: string): string {
  const tpl = UPGRADE_TO_COPY[lang as Lang] ?? UPGRADE_TO_COPY.en;
  return tpl.replace("{plan}", planName);
}

// Per-language font stacks. The wordbook surface inherits Inter as
// default; Hebrew and Arabic explicitly switch to the Rubik / Noto
// Naskh families so neither display nor body text falls back to a
// system Hebrew font (which read flat against the rest of the design).
function fontDisplay(lang: Lang): string {
  if (lang === "he") return "var(--wb-he)";
  if (lang === "ar") return "var(--wb-ar)";
  if (lang === "ja") return "var(--wb-jp)";
  if (lang === "hi") return "var(--wb-hi)";
  return "var(--wb-serif)";
}
function fontBody(lang: Lang): string {
  if (lang === "he") return "var(--wb-he)";
  if (lang === "ar") return "var(--wb-ar)";
  if (lang === "ja") return "var(--wb-jp)";
  if (lang === "hi") return "var(--wb-hi)";
  return "var(--wb-sans)";
}
// Italic is a Latin-only typographic device. Hebrew, Arabic, Japanese
// and Devanagari (Hindi) don't have italic forms — applying italic just
// slants the glyphs crudely, which reads worse than upright. Suppress
// italic for every non-Latin script.
function displayItalic(lang: Lang): "italic" | "normal" {
  return lang === "he" || lang === "ar" || lang === "fa" || lang === "ja" || lang === "hi" ? "normal" : "italic";
}

interface AccountData {
  plan: Plan;
  email: string | null;
  stripeCustomerId: string | null;
  subscriptionStatus: string | null;
  isTrial: boolean;
  trialDaysLeft: number;
  trialEnd: number | null;
  cancelAtPeriodEnd: boolean;
  /** "apple" = paid through the App Store (iOS app): managed in Apple settings. */
  billingProvider?: string | null;
  images: { used: number; limit: number; monthKey: string };
}

function tierColor(plan: Plan): string {
  if (plan === "deep") return "#7C3AED";
  if (plan === "clear") return "#0EA5A5";
  return "#6B7280"; // gray
}

function tierBg(plan: Plan): string {
  if (plan === "deep") return "#F3EEFF";
  if (plan === "clear") return "#E0F6F4";
  return "#F3F4F6";
}

// Inline language switch matching the one in NotebookClient — single
// chip that opens a tiny popover with the 9 langs.
function LangSwitch() {
  const { lang, setLang, dir } = useLang();
  const [open, setOpen] = useState(false);
  const current = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];
  return (
    <div style={{ position: "relative", display: "inline-flex" }}>
      <button
        type="button"
        className="wb-shell-link"
        onClick={() => setOpen((v) => !v)}
        aria-label={v2(lang, "a11yLanguage")}
      >
        🌐 {langNameIn(current.code, lang)}
      </button>
      {open && (
        <div
          style={{
            position: "absolute",
            insetBlockStart: "calc(100% + 8px)",
            insetInlineEnd: dir === "rtl" ? "auto" : 0,
            insetInlineStart: dir === "rtl" ? 0 : "auto",
            background: "var(--surface)",
            border: "1px solid var(--hairline)",
            borderRadius: 12,
            boxShadow: "0 12px 32px rgba(13,22,38,0.10)",
            padding: 6,
            zIndex: 100,
            minWidth: 160,
          }}
        >
          <LangSearchList lang={lang} item="div" onPick={(c) => { setLang(c); setOpen(false); }} onClose={() => setOpen(false)}>
          {(langRows) => langRows.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => { if (toggleLangGroup(l.code)) return; setLang(l.code as Lang); setOpen(false); }}
              style={{
                display: "block",
                width: "100%",
                textAlign: dir === "rtl" ? "right" : "left",
                padding: "8px 12px",
                borderRadius: 8,
                background: l.code === lang ? "var(--paper)" : "transparent",
                border: "none",
                cursor: "pointer",
                color: "var(--ink)",
                fontSize: 14,
                fontFamily: fontBody(lang),
              }}
            >
              <span style={{ display: "inline-flex", flexDirection: "column", lineHeight: 1.2 }}>
                <span>{langNameIn(l.code, lang)}</span>
                {langNameIn(l.code, lang) !== l.label && (
                  <span dir={l.dir} style={{ fontSize: 11, opacity: 0.5, unicodeBidi: "isolate" }}>{l.label}</span>
                )}
              </span>
            </button>
          ))}
          </LangSearchList>
        </div>
      )}
    </div>
  );
}

export function AccountPage() {
  const { user, plan, loading: authLoading, promptLogin, logout } = useAuth();
  const { lang, dir } = useLang();
  const router = useRouter();
  const href = useHref();

  const [data, setData] = useState<AccountData | null>(null);
  const [loading, setLoading] = useState(true);
  // A paying Individual subscriber can move to Family on the same subscription
  // (Gadi approved 2026-11-16); the server says whether, and what it costs today.
  const [famPreview, setFamPreview] = useState<FamPreview | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  // Cancellation save-flow. `cancelFlow` null = closed; else it carries whether
  // the one-time save offer (14-day trial extension) is eligible for this user.
  const [cancelFlow, setCancelFlow] = useState<null | { offerEligible: boolean; trialing: boolean; pauseEligible: boolean }>(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelResult, setCancelResult] = useState<null | "extended" | "canceled" | "paused" | "renewalOff">(null);
  const [resumed, setResumed] = useState(false);
  // How many word definitions the user has cached for offline use.
  // Only meaningful for Clear/Deep — Basic never writes to the cache.
  const [offlineCount, setOfflineCount] = useState<number | null>(null);
  // Pack-download state: "idle" → "downloading" → "done"; errors get
  // surfaced via packError so the user knows the action didn't silently
  // fail (e.g. an offline → tap → still offline situation).
  const [packState, setPackState] = useState<"idle" | "downloading" | "done">("idle");
  const [packError, setPackError] = useState<string | null>(null);
  // Size of the offline dictionary for this language, shown under the button.
  const [packInfo, setPackInfo] = useState<{ total: number; approxMB: number } | null>(null);
  const [packProgress, setPackProgress] = useState(0);
  useEffect(() => {
    if (!user) return;
    void countCached().then((n) => setOfflineCount(n));
  }, [user]);
  useEffect(() => {
    if (!user || (plan !== "clear" && plan !== "deep")) return;
    let cancelled = false;
    void (async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch(`/api/popular-words?lang=${encodeURIComponent(lang)}&count=1`, { headers: { Authorization: `Bearer ${idToken}` } });
        if (res.ok && !cancelled) setPackInfo((await res.json()) as { total: number; approxMB: number });
      } catch { /* the size line is optional */ }
    })();
    return () => { cancelled = true; };
  }, [user, plan, lang]);

  // The offline dictionary (Gadi 2026-11-09): every word in the shared cache
  // for this language goes into IndexedDB, page by page, so the offline page
  // (public/offline.html) can show any of them with no internet. It no longer
  // adds the words to the Notebook (20,000 words would flood it).
  async function handleDownloadPack() {
    if (!user) return;
    setPackState("downloading");
    setPackError(null);
    setPackProgress(0);
    try {
      let after: string | null = null;
      let saved = 0;
      do {
        const idToken = await user.getIdToken();
        const qs: string = `lang=${encodeURIComponent(lang)}${after ? `&after=${encodeURIComponent(after)}` : ""}`;
        const res = await fetch(`/api/popular-words?${qs}`, { headers: { Authorization: `Bearer ${idToken}` } });
        if (!res.ok) {
          const j = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
          throw new Error(j.message ?? j.error ?? `HTTP ${res.status}`);
        }
        const page = (await res.json()) as { words: Array<{ word: string; result: unknown }>; next: string | null };
        await setCachedWordsBulk(lang, page.words);
        saved += page.words.length;
        setPackProgress(saved);
        after = page.next;
      } while (after);
      const fresh = await countCached();
      setOfflineCount(fresh);
      setPackState("done");
    } catch (e) {
      console.warn("[pack] download failed:", e);
      setPackError(String(e instanceof Error ? e.message : e));
      setPackState("idle");
    }
  }

  // Prompt login if not signed in
  useEffect(() => {
    if (authLoading) return;
    if (!user) promptLogin(v2(lang, "accountEyebrow"));
  }, [authLoading, user, lang, promptLogin]);

  // Fetch /api/account once we have a user
  useEffect(() => {
    let cancelled = false;
    async function run() {
      if (!user) { setLoading(false); return; }
      try {
        const idToken = await user.getIdToken();
        const res = await fetch("/api/account", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) {
          if (!cancelled) setErrorMsg(RETENTION_COPY(lang).loadErr);
          return;
        }
        const json = (await res.json()) as AccountData;
        if (!cancelled) setData(json);
        // The Family switch: only on the website (never in the Play or iOS
        // app), only for a card subscription; the server checks the rest.
        if (!cancelled && (json.plan === "clear" || json.plan === "deep") && json.billingProvider !== "apple" && !isPlayModeClient()) {
          try {
            const r = await fetch("/api/account/upgrade-family", { headers: { Authorization: `Bearer ${idToken}` } });
            const p = r.ok ? ((await r.json()) as FamPreview | { eligible: false }) : null;
            if (!cancelled && p && p.eligible) setFamPreview(p);
          } catch { /* no button */ }
        }
      } catch {
        if (!cancelled) setErrorMsg(RETENTION_COPY(lang).loadErr);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    run();
    return () => { cancelled = true; };
  }, [user]);

  async function handleManageBilling() {
    if (!user) return;
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/portal", {
        method: "POST",
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const json = (await res.json().catch(() => ({}))) as {
        url?: string; error?: string;
      };
      if (json.url) { window.location.href = json.url; return; }
      const friendly =
        json.error === "no_subscription"
          ? miscUi(lang).billingNoSub
          : miscUi(lang).billingFail;
      window.alert(friendly);
    } catch (err) {
      console.error("Portal request failed:", err);
    }
  }

  // Cancellation runs through us (not Stripe's portal) so we can show the
  // one-time save offer first. Step 1: ask the server whether this user is a
  // card-holding trialer who hasn't seen the offer yet, then open the modal.
  async function handleStartCancel() {
    if (!user) return;
    setCancelBusy(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/retention", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ action: "check" }),
      });
      const j = (await res.json().catch(() => ({}))) as { offerEligible?: boolean; trialing?: boolean; pauseEligible?: boolean; error?: string };
      // Inside the Play / iOS app: no billing portal (it can change plans) and
      // no "14 more days free" offer, only the plain cancel (store rules).
      const inApp = isPlayModeClient();
      if (!res.ok) {
        // No sub found etc. — fall back to the billing portal so they're not stuck.
        if (inApp) { window.alert(miscUi(lang).billingFail); return; }
        await handleManageBilling();
        return;
      }
      setCancelResult(null);
      setCancelFlow({ offerEligible: !!j.offerEligible && !inApp, trialing: !!j.trialing, pauseEligible: !!j.pauseEligible });
    } finally {
      setCancelBusy(false);
    }
  }

  async function handleRetentionAction(action: "extend" | "cancel" | "pause" | "resume" | "renewalOff", exit?: { reason: string; comment: string }) {
    if (!user) return;
    setCancelBusy(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/retention", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        // "renewalOff" is a trial cancel that keeps the trial running (2026-10-24).
        body: JSON.stringify({ action: action === "renewalOff" ? "cancel" : action, ...(action === "renewalOff" && { renewalOff: true }), ...(exit && { reason: exit.reason || null, comment: exit.comment || null }) }),
      });
      if (res.ok) {
        if (action === "resume") setResumed(true);
        else setCancelResult(action === "extend" ? "extended" : action === "pause" ? "paused" : action === "renewalOff" ? "renewalOff" : "canceled");
        // Refresh the account data so the plan card reflects the new state.
        try {
          const d = await fetch("/api/account", { headers: { Authorization: `Bearer ${idToken}` } });
          if (d.ok) setData(await d.json());
        } catch { /* non-blocking */ }
      }
    } finally {
      setCancelBusy(false);
    }
  }

  async function handleSignOut() {
    await logout();
    router.push(href("/"));
  }

  // Opens the exit-survey + type-to-confirm modal (DeleteAccountModal).
  function handleDeleteAccount() {
    if (!user) return;
    setDeleteModalOpen(true);
  }
  async function handleAccountDeleted() {
    await logout();
    router.replace(href("/"));
  }

  // Renewal date string from trial end timestamp
  const renewalDate: string | null = (() => {
    if (!data?.trialEnd) return null;
    try {
      const d = new Date(data.trialEnd * 1000);
      // Every UI language is a valid Intl locale (Gadi 2026-10-11).
      const localeId = lang === "he" ? "he-IL" : lang === "en" ? "en-US" : lang === "pt" ? "pt-BR" : lang;
      return new Intl.DateTimeFormat(localeId, {
        year: "numeric", month: "short", day: "numeric",
      }).format(d);
    } catch { return null; }
  })();

  // Pull first name. Prefer Firebase Auth displayName because Google sign-in
  // provides the real "Sharon Ben Lavi" with spaces, which splits cleanly
  // on whitespace. Fall back to the email local part (split on . _ -) for
  // email/password users who don't have a displayName. Capitalize the
  // first letter so "sharon" → "Sharon" in the hero.
  const effectiveEmail = data?.email ?? user?.email ?? null;
  const rawFirst =
    user?.displayName?.split(/\s+/)[0] ||
    effectiveEmail?.split("@")[0].split(/[._-]/)[0] ||
    "";
  const firstName = rawFirst
    ? rawFirst.charAt(0).toUpperCase() + rawFirst.slice(1)
    : "";

  return (
    <div className="wordbook wb-shell-page" dir={dir}>
      {deleteModalOpen && user && (
        <DeleteAccountModal
          user={user}
          lang={lang}
          dir={dir}
          onClose={() => setDeleteModalOpen(false)}
          onDeleted={handleAccountDeleted}
        />
      )}
      {cancelFlow && (
        <RetentionModal
          lang={lang}
          dir={dir}
          offerEligible={cancelFlow.offerEligible}
          trialing={cancelFlow.trialing}
          pauseEligible={cancelFlow.pauseEligible}
          busy={cancelBusy}
          result={cancelResult}
          onExtend={() => handleRetentionAction("extend")}
          onConfirmCancel={(exit) => handleRetentionAction("cancel", exit)}
          onPause={(exit) => handleRetentionAction("pause", exit)}
          onRenewalOff={(exit) => handleRetentionAction("renewalOff", exit)}
          onClose={() => { setCancelFlow(null); setCancelResult(null); }}
        />
      )}
      <header className="wb-shell-topbar">
        <Link href={href("/")} className="wb-wordmark" dir="ltr">
          Gad<span className="wb-wordmark-it">it</span>
        </Link>
        <ToolKidsToggle />
        <WbShellNav />
        <div className="wb-shell-actions">
          <ShareButton
            url="https://www.gadit.app/"
            title={(APP_SHARE_COPY[lang] ?? APP_SHARE_COPY.en).title}
            text=""
            shareLabel={(APP_SHARE_COPY[lang] ?? APP_SHARE_COPY.en).shareLabel}
            copiedLabel={(APP_SHARE_COPY[lang] ?? APP_SHARE_COPY.en).copiedLabel}
          />
          <LangSwitch />
          {user ? <WbUserMenu /> : null}
        </div>
        {/* Mobile identity cluster — 2026-06-19 redesign. */}
        {user && (
          <div className="wb-shell-mobile-identity">
            <ShareButton
              url="https://www.gadit.app/"
              title={(APP_SHARE_COPY[lang] ?? APP_SHARE_COPY.en).title}
              text=""
              shareLabel={(APP_SHARE_COPY[lang] ?? APP_SHARE_COPY.en).shareLabel}
              copiedLabel={(APP_SHARE_COPY[lang] ?? APP_SHARE_COPY.en).copiedLabel}
            />
            <WbUserMenu />
          </div>
        )}
        <div className="wb-shell-mobile-menu-cluster">
          <WbShellBurger />
          <LangSwitchMobile />
        </div>
      </header>

      <main
        style={{
          maxWidth: 880,
          margin: "0 auto",
          padding: "clamp(28px, 5vw, 56px) clamp(24px, 5vw, 32px)",
          minHeight: "calc(100vh - 220px)",
        }}
      >
        <ReviewAccessCard />
        {/* HERO, centered above the card so the user's name sits
            optically over the page, not anchored to the start edge.
            The card below can still span the full main width. */}
        <div
          style={{
            marginBottom: "clamp(28px, 5vw, 48px)",
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontFamily: fontBody(lang),
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "var(--teal)",
            }}
          >
            {v2(lang, "accountEyebrow")}
          </div>
          <h1
            style={{
              fontFamily: fontDisplay(lang),
              fontStyle: displayItalic(lang),
              fontWeight: lang === "he" || lang === "ar" || lang === "fa" ? 700 : 400,
              fontSize: "clamp(32px, 6vw, 56px)",
              lineHeight: 1.05,
              letterSpacing: lang === "he" || lang === "ar" || lang === "fa" ? 0 : "-0.02em",
              color: "var(--ink)",
              marginTop: 12,
              overflowWrap: "anywhere",
            }}
          >
            {firstName
              ? v2(lang, "accountNamedSpaceTemplate", firstName)
              : v2(lang, "accountYourSpace")}
          </h1>
        </div>

        {/* Each topic group lives in its own bordered card. The earlier
            single-outer-card layout grouped everything visually but
            users couldn't see WHERE plan ended and usage began without
            tracing the hairline divider with their eyes. One card per
            topic ('plan', 'usage', 'offline', 'account') makes the
            boundaries unmistakable. */}
        {loading ? (
          <SectionCard>
            <div style={{ textAlign: "center", padding: "32px 0", color: "var(--ink-muted)" }}>
              <WaitText text={v2(lang, "srLoading")} live />
            </div>
          </SectionCard>
        ) : errorMsg || !data ? (
          <SectionCard>
            <div style={{ textAlign: "center", padding: "32px 0", color: "var(--ink-muted)" }}>
              {errorMsg || ", "}
            </div>
          </SectionCard>
        ) : (
          <>
            <SectionCard>
              <PlanSection
                data={data}
                renewalDate={renewalDate}
                onManageBilling={handleManageBilling}
                onUpgradeTo={(priceId: string) =>
                  router.push(`${href("/checkout")}?price=${encodeURIComponent(priceId)}`)}
                onChangePlan={() => router.push(href("/pricing"))}
                famPreview={famPreview}
                onCancel={handleStartCancel}
                onResume={() => handleRetentionAction("resume")}
                resumed={resumed}
                cancelBusy={cancelBusy && !cancelFlow}
              />
            </SectionCard>
            <SectionCard>
              <UsageSection
                data={data}
                offlineCount={offlineCount}
              />
            </SectionCard>
            {data.plan !== "basic" && (
              <SectionCard>
                <OfflinePackSection
                  data={data}
                  packState={packState}
                  packError={packError}
                  packInfo={packInfo}
                  packProgress={packProgress}
                  offlineCount={offlineCount}
                  onDownloadPack={handleDownloadPack}
                />
              </SectionCard>
            )}
            <SectionCard>
              <AccountSection
                data={data}
                emailFallback={user?.email ?? null}
                onSignOut={handleSignOut}
                onDeleteAccount={handleDeleteAccount}
              />
            </SectionCard>
          </>
        )}
      </main>

      <footer className="wb-home-footer">
        <Link href={href("/")}>{v2(lang, "navSearch")}</Link>
        <span className="gd-buy">·</span>
        <Link href={href("/pricing")} className="gd-buy">{v2(lang, "navPricing")}</Link>
        <span className="gd-buy">·</span>
        <Link href={href("/features")} className="gd-buy">{v2(lang, "navFeatures")}</Link>
      </footer>
    </div>
  );
}

/**
 * One bordered tile per topic group. The whole reason this exists is
 * the scan-ability test: a user opening /account should be able to
 * answer "where do I change my plan?" / "where do I sign out?" by
 * pattern-matching distinct rectangles, not by reading paragraph
 * headings inside one long card.
 */
function SectionCard({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        background: "var(--surface)",
        border: "1px solid var(--hairline, #E5E7EB)",
        borderRadius: 18,
        padding: "clamp(24px, 4vw, 36px)",
        boxShadow: "0 1px 2px rgba(13,22,38,0.04), 0 6px 18px rgba(13,22,38,0.04)",
        marginBottom: 16,
      }}
    >
      {children}
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  const { lang } = useLang();
  // Section headings used to render as a tiny 11.5px tracked-out
  // uppercase eyebrow — easy to miss, hard to use as a scan anchor.
  // Now: 16px, bold, lower-case, in the body font with extra space
  // below so each section's content reads as 'belonging to' the
  // heading. This is the line the user is meant to scan to find
  // 'plan' vs 'usage' vs 'account'.
  return (
    <h2
      style={{
        fontFamily: fontBody(lang),
        fontSize: 16,
        fontWeight: 700,
        letterSpacing: 0,
        textTransform: "none",
        color: "var(--ink)",
        margin: "0 0 24px",
        lineHeight: 1.2,
      }}
    >
      {children}
    </h2>
  );
}

function PlanSection({
  data, renewalDate, onManageBilling, onUpgradeTo, onChangePlan, onCancel, onResume, resumed, cancelBusy, famPreview,
}: {
  famPreview: FamPreview | null;
  data: AccountData;
  renewalDate: string | null;
  onManageBilling: () => void;
  onUpgradeTo: (priceId: string) => void;
  onChangePlan: () => void;
  onCancel: () => void;
  onResume: () => void;
  resumed: boolean;
  cancelBusy: boolean;
}) {
  const { lang } = useLang();
  const href = useHref();
  const plan = data.plan;
  const { isIndividual, familyId, schoolId } = useAuth();

  // Help-link text for the "Need help with billing?" deep-link to
  // /contact#billing. We add this for paying users because that's
  // where billing issues hit (wrong card, refund question, can't
  // open the portal) — inlined here rather than added to v2 so we
  // can ship without a 12-locale translation pass. Locales that
  // aren't covered fall through to the EN string, which is fine
  // for a small contextual link.
  const billingHelp =
    BILLING_HELP_COPY[lang] ?? BILLING_HELP_COPY.en;

  // Every signed-in user is on a plan — Basic is the free baseline, not
  // an absence of subscription. The earlier "No active subscription" empty
  // state confused first-time signed-in users into thinking something
  // was wrong; now we always show the plan name with a context-appropriate
  // CTA below.
  // Family and Schools both store plan="deep": show the real plan, the same
  // rule as the header chip (WbUserMenu tierStyle). Deep no longer exists.
  const tierName = familyId ? "Family" : schoolId ? "Schools" : isIndividual ? "Individual" : plan === "deep" ? "Deep" : plan === "clear" ? "Clear" : "Basic";

  const tColor = familyId ? "#1D4ED8" : schoolId ? "#92400E" : tierColor(plan);
  const tBg = familyId ? "#DBEAFE" : schoolId ? "#FEF3C7" : tierBg(plan);

  return (
    <section>
      <SectionLabel>{v2(lang, "accountPlanLabel")}</SectionLabel>

      <>
          {data.isTrial && data.trialDaysLeft > 0 && (
            <div
              style={{
                display: "inline-block",
                padding: "5px 12px",
                borderRadius: 999,
                background: tBg,
                color: tColor,
                fontFamily: fontBody(lang),
                fontSize: 11.5,
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                marginBottom: 12,
              }}
            >
              {v2(lang, "accountTrialBadgeTemplate", data.trialDaysLeft)}
            </div>
          )}
          <h2
            style={{
              fontFamily: fontDisplay(lang),
              fontStyle: displayItalic(lang),
              fontWeight: lang === "he" || lang === "ar" || lang === "fa" ? 700 : 400,
              // Slightly smaller than before — 'Deep' / 'Clear' is a
              // proper noun at this point, not a hero heading, so it
              // doesn't need display-sized treatment to feel right.
              fontSize: "clamp(22px, 2.8vw, 34px)",
              lineHeight: 1,
              color: tColor,
              letterSpacing: lang === "he" || lang === "ar" || lang === "fa" ? 0 : "-0.02em",
              // Negative top margin pulls it back toward the 'Plan'
              // SectionLabel above. The label has 24px below it by
              // default; this brings the tier name about 12px closer
              // so the pair reads as 'label: value' rather than two
              // separate floating pieces of type.
              margin: "-12px 0 0",
            }}
          >
            {tierName}
          </h2>
          {/* One-line summary of the tier, sourced from the same string
              shown on /pricing so the user reads consistent copy across
              both pages. */}
          <p
            style={{
              marginTop: 10,
              color: "var(--ink-muted, #6B7280)",
              fontSize: 15,
              lineHeight: 1.5,
              fontFamily: fontBody(lang),
            }}
          >
            {familyId ? planCopy(lang, "prFamSub")
              : schoolId ? ""
              : isIndividual ? planCopy(lang, "prIndSub")
              : plan === "deep"  ? v2(lang, "tierDeepPitch")
              : plan === "clear" ? v2(lang, "tierClearPitch")
              :                    v2(lang, "tierBasicPitch")}
          </p>
          {((data.cancelAtPeriodEnd && !resumed) || renewalDate) && (
            <p
              style={{
                marginTop: 8,
                color: "var(--ink-muted, #6B7280)",
                fontSize: 14,
                fontFamily: fontBody(lang),
              }}
            >
              {data.cancelAtPeriodEnd && !resumed
                ? v2(lang, "accountCancelsAtPeriodEnd")
                : renewalDate ? v2(lang, "accountRenewsOnTemplate", renewalDate) : ""}
            </p>
          )}
          <div style={{ marginTop: 20, display: "flex", flexWrap: "wrap", gap: 10 }}>
            {plan === "basic" ? (
              // Basic only has one direction to go: up. Direct per-plan
              // upgrade buttons that land straight on the card-entry checkout
              // for that plan — no detour through /pricing where the user has
              // to hunt for the right plan (and Family sits at the bottom).
              // Family first (the flagship, family-first), then Deep, Clear.
              <>
                {CHECKOUT_PRICES.family && (
                  <span className="gd-buy"><PrimaryBtn onClick={() => onUpgradeTo(CHECKOUT_PRICES.family)}>{upgradeLabel(lang, "Family")}</PrimaryBtn></span>
                )}
                {/* .gd-buy: hidden in the Play app like every buy button (it
                    leaked there on 2026-10-06; the app never sells). */}
                <span className="gd-buy"><GhostBtn onClick={() => onUpgradeTo(CHECKOUT_PRICES.individual)}>{upgradeLabel(lang, "Individual")}</GhostBtn></span>
              </>
            ) : (
              <>
                {/* .gd-buy: the Stripe portal and /pricing can start or change
                    a plan, so neither is offered inside the Play or iOS app
                    (App Review 3.1.1); billing is managed on the website. */}
                {famPreview && !familyId && !schoolId && !data.cancelAtPeriodEnd && <FamilySwitch preview={famPreview} />}
                <span className="gd-buy"><GhostBtn onClick={onManageBilling}>{v2(lang, "accountManageBilling")}</GhostBtn></span>
                <span className="gd-buy"><GhostBtn onClick={onChangePlan}>{v2(lang, "accountChangePlan")}</GhostBtn></span>
              </>
            )}
          </div>
          {/* Quiet, self-serve cancellation. Routed through our own save-flow
              (not Stripe's portal) so a card-holding trialer sees the one-time
              14-day extension offer first. Hidden once already set to cancel. */}
          {/* "I cancelled by mistake": undo a scheduled cancellation. */}
          {/* An App Store subscription is changed and cancelled in Apple's
              settings only (we cannot cancel it for the user). */}
          {plan !== "basic" && data.billingProvider === "apple" && (
            <div style={{ marginTop: 14 }}>
              {isIosApp() ? (
                <GhostBtn onClick={nativeManageSubscriptions}>{subscribeCopy(lang).manage}</GhostBtn>
              ) : (
                <a href="https://apps.apple.com/account/subscriptions" target="_blank" rel="noopener noreferrer" style={{ fontFamily: fontBody(lang), fontSize: 14, color: "var(--teal-deep, #0B7A7A)", fontWeight: 600 }}>{subscribeCopy(lang).manage}</a>
              )}
            </div>
          )}
          {plan !== "basic" && data.billingProvider !== "apple" && (data.cancelAtPeriodEnd || resumed) && (
            <div style={{ marginTop: 14 }}>
              {resumed ? (
                <span style={{ fontFamily: fontBody(lang), fontSize: 14, color: "var(--teal-deep, #0B7A7A)", fontWeight: 600 }}>
                  {RETENTION_COPY(lang).resumedMsg}
                </span>
              ) : (
                <GhostBtn onClick={onResume}>{RETENTION_COPY(lang).resumeBtn}</GhostBtn>
              )}
            </div>
          )}
          {plan !== "basic" && data.billingProvider !== "apple" && !data.cancelAtPeriodEnd && !resumed && (
            <div style={{ marginTop: 14 }}>
              <button
                type="button"
                onClick={onCancel}
                disabled={cancelBusy}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  cursor: cancelBusy ? "default" : "pointer",
                  fontFamily: fontBody(lang),
                  fontSize: 13,
                  color: "var(--ink-muted, #9CA3AF)",
                  textDecoration: "underline",
                  opacity: cancelBusy ? 0.5 : 1,
                }}
              >
                {RETENTION_COPY(lang).cancelLink}
              </button>
            </div>
          )}
          {/* Contextual self-service link to the billing section of the
              Help Center. Shown to anyone — Basic gets it for "how do
              I upgrade / what plans / can I trial" type questions,
              paying users for "wrong card / cancel / refund" cases.
              Deep-link via #billing hits the right Help Center section
              directly; scroll-margin-top in CSS keeps it below the
              sticky topbar. */}
          {/* .gd-buy: the billing help is hidden inside the Play / iOS app,
              where its section is hidden too (HelpCenter). */}
          <div className="gd-buy" style={{ marginTop: 14 }}>
            <Link
              href={href("/contact") + "#billing"}
              style={{
                fontFamily: fontBody(lang),
                fontSize: 13,
                color: "var(--teal-deep, #0E7490)",
                textDecoration: "none",
                fontWeight: 500,
              }}
            >
              {billingHelp}
            </Link>
          </div>
        </>
    </section>
  );
}

function UsageSection({
  data,
  offlineCount,
}: {
  data: AccountData;
  offlineCount: number | null;
}) {
  const { lang } = useLang();
  return (
    <section>
      <SectionLabel>{v2(lang, "accountUsageThisMonth")}</SectionLabel>
      <Meter
        label={v2(lang, "accountImageGeneration")}
        used={data.images.used}
        limit={data.images.limit > 0 ? data.images.limit : 0}
        locked={data.plan === "basic"}
        plan={data.plan}
      />
      {data.plan !== "basic" && (
        <Meter
          label={v2(lang, "accountSearches")}
          used={0}
          limit={null}
          plan={data.plan}
        />
      )}
      {/* Offline availability, Clear/Deep only. Same label/value row
          shape as the meters above so the three usage stats read as
          one coherent group, not a boxed 'extra'. */}
      {data.plan !== "basic" && offlineCount !== null && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 4,
            fontFamily: fontBody(lang),
          }}
        >
          <span style={{ fontSize: 14, color: "var(--ink)", fontWeight: 500 }}>
            {OFFLINE_AVAILABLE_COPY[lang] ?? OFFLINE_AVAILABLE_COPY.en}
          </span>
          <span style={{ fontSize: 14, color: tierColor(data.plan), fontWeight: 600 }}>
            {offlineCount.toLocaleString()}
            {" "}
            {WORDS_UNIT_COPY[lang] ?? WORDS_UNIT_COPY.en}
          </span>
        </div>
      )}
    </section>
  );
}

function OfflinePackSection({
  data,
  packState,
  packError,
  packInfo,
  packProgress,
  offlineCount,
  onDownloadPack,
}: {
  data: AccountData;
  packState: "idle" | "downloading" | "done";
  packError: string | null;
  packInfo: { total: number; approxMB: number } | null;
  packProgress: number;
  offlineCount: number | null;
  onDownloadPack: () => void;
}) {
  const { lang } = useLang();
  if (data.plan === "basic") return null;
  const unit = WORDS_UNIT_COPY[lang] ?? WORDS_UNIT_COPY.en;
  // Numbers only, so the line needs no new translations.
  const sizeLine =
    packState === "downloading" && packInfo
      ? `${packProgress.toLocaleString()} / ${packInfo.total.toLocaleString()} ${unit}`
      : packState === "idle" && packInfo && packInfo.total > 0
        ? `${packInfo.total.toLocaleString()} ${unit} · ~${packInfo.approxMB} MB`
        : null;
  return (
    <section style={{ fontFamily: fontBody(lang) }}>
      <SectionLabel>{v2(lang, "offlinePackHeader")}</SectionLabel>
      <div style={{ fontSize: 14, color: "var(--ink-muted, #6B7280)", marginBottom: 16, lineHeight: 1.5 }}>
        {v2(lang, "offlinePackDescription")}
      </div>
      {packError && (
        <div style={{ fontSize: 12, color: "#B91C1C", marginBottom: 8 }}>{packError}</div>
      )}
      {/* The CTA sits in a flex row aligned to the section's inline-start
          so it lines up with the SectionLabel and description text above
          it. Without an explicit alignment cue the inline-block button
          drifted off-axis on some viewports. */}
      <div style={{ display: "flex", justifyContent: "flex-start" }}>
        {packState === "done" ? (
            // After the download: how many words this device now has offline.
            <div style={{ fontSize: 14, color: tierColor(data.plan), fontWeight: 600, lineHeight: 1.5 }}>
              ✓ {OFFLINE_AVAILABLE_COPY[lang] ?? OFFLINE_AVAILABLE_COPY.en}
              {offlineCount !== null ? ` · ${offlineCount.toLocaleString()} ${unit}` : ""}
            </div>
          ) : (
            <button
              type="button"
              onClick={onDownloadPack}
              disabled={packState === "downloading"}
              style={{
                padding: "9px 18px",
                borderRadius: 10,
                background: packState === "downloading" ? "var(--ink-muted, #9CA3AF)" : tierColor(data.plan),
                color: "white",
                border: "none",
                cursor: packState === "downloading" ? "default" : "pointer",
                fontFamily: fontBody(lang),
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {packState === "downloading"
                ? <WaitText text={v2(lang, "offlineDownloadingPack")} />
                : v2(lang, "offlineDownloadPack")}
            </button>
          )}
      </div>
      {sizeLine && (
        <div style={{ fontSize: 12, color: "var(--ink-muted, #6B7280)", marginTop: 8, fontVariantNumeric: "tabular-nums" }}>
          {sizeLine}
        </div>
      )}
    </section>
  );
}

function Meter({
  label, used, limit, locked = false, plan,
}: {
  label: string;
  used: number;
  limit: number | null;
  locked?: boolean;
  plan: Plan;
}) {
  const { lang, dir } = useLang();
  const isUnlimited = limit === null;
  const pct = locked
    ? 0
    : isUnlimited
    ? Math.min(100, (used / 500) * 100)
    : Math.min(100, (used / limit!) * 100);
  const { familyId, schoolId } = useAuth();
  const accent = familyId ? "#1D4ED8" : schoolId ? "#92400E" : tierColor(plan);

  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <span
          style={{
            fontFamily: fontBody(lang),
            fontSize: 14,
            fontWeight: 500,
            color: "var(--ink)",
          }}
        >
          {label}
        </span>
        <span
          style={{ fontFamily: fontBody(lang), fontSize: 14 }}
          dir="ltr"
        >
          {locked ? (
            <span style={{ color: "var(--ink-muted, #6B7280)" }}>{v2(lang, "accountLocked")}</span>
          ) : isUnlimited ? (
            // For uncapped meters, surfacing '0 / unlimited' read as
            // a half-broken counter to several beta testers. Show just
            // the word 'unlimited' instead — the meter bar itself is
            // a soft hint that there's no ceiling.
            <span style={{ color: "var(--ink-muted, #6B7280)" }}>{v2(lang, "accountUnlimited")}</span>
          ) : (
            <>
              <span style={{ color: "var(--ink)" }}>{used}</span>
              <span style={{ color: "var(--ink-muted, #6B7280)" }}>
                {" / "}{limit}
              </span>
            </>
          )}
        </span>
      </div>
      <div
        style={{
          height: 6,
          borderRadius: 999,
          background: "#F3F4F6",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            insetBlock: 0,
            insetInlineStart: 0,
            width: locked ? "100%" : `${pct}%`,
            background: locked
              ? "repeating-linear-gradient(45deg, #E5E7EB, #E5E7EB 4px, #F3F4F6 4px, #F3F4F6 8px)"
              : accent,
            transition: "width 300ms",
          }}
        />
      </div>
      {/* explicit dir for left/right text alignment cohesion */}
      <span style={{ display: "none" }} dir={dir} />
    </div>
  );
}

function AccountSection({
  data, emailFallback, onSignOut, onDeleteAccount,
}: {
  data: AccountData;
  /** Firebase Auth email, used when /api/account returns null because
   *  the user has no Firestore doc yet (free Basic users created without
   *  a Stripe webhook). Without this fallback the row renders blank. */
  emailFallback: string | null;
  onSignOut: () => void;
  onDeleteAccount: () => void;
}) {
  const { lang } = useLang();
  const email = data.email ?? emailFallback ?? "";
  return (
    <section>
      {/* Section header restored, once each topic lives in its own
          card, having a label per card is the consistency cue users
          expect (the previous 'no header at the bottom' looked like
          someone forgot to label this card). 'חשבון / Account' here
          refers to login + email, not the page as a whole. */}
      <SectionLabel>{v2(lang, "accountSectionLabel")}</SectionLabel>

      {/* Email row, label and value on the same line so they read as
          one fact. The address itself is wrapped in unicode-bidi:isolate
          so its Latin characters stay LTR even on RTL pages, but the
          row's text-align follows the parent direction, which puts the
          whole row on the start side. */}
      <div
        style={{
          marginBottom: 24,
          fontFamily: fontBody(lang),
          fontSize: 15,
          color: "var(--ink)",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "baseline",
          gap: "0.6em",
        }}
      >
        <span
          style={{
            fontSize: 11.5,
            color: "var(--ink-muted, #6B7280)",
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            fontWeight: 600,
          }}
        >
          {v2(lang, "accountEmailLabel")}
        </span>
        <span
          style={{
            unicodeBidi: "isolate",
            wordBreak: "break-all",
          }}
        >
          {email}
        </span>
      </div>

      <PrimaryBtn onClick={onSignOut}>{v2(lang, "accountSignOut")}</PrimaryBtn>

      <div
        style={{
          marginTop: 48,
          paddingTop: 20,
          borderTop: "1px dashed #D1D5DB",
        }}
      >
        <button
          type="button"
          onClick={onDeleteAccount}
          style={{
            background: "transparent",
            border: "none",
            padding: 0,
            color: "var(--ink-muted, #6B7280)",
            fontSize: 12,
            cursor: "pointer",
            fontFamily: fontBody(lang),
            textDecoration: "underline",
          }}
        >
          {v2(lang, "accountDeleteAccount")}
        </button>
      </div>
    </section>
  );
}

// ─── Buttons ───────────────────────────────────────────────
// A minWidth so single-word labels like "Upgrade" and "Sign out" render
// at identical sizes — the same uniformity Gadi flagged when the two
// buttons looked visually different even though they live in the same
// primary tier.
type FamPreview = { eligible: true; interval: "month" | "year"; currency: string; familyAmount: number; amountNow: number; trialing: boolean; prorationDate: number };

/**
 * "Switch to Family" (Gadi approved 2026-11-16). The box shows what changes
 * and the exact amount charged today before anything happens; the server
 * switches only when that payment goes through.
 */
function FamilySwitch({ preview }: { preview: FamPreview }) {
  const { lang } = useLang();
  const { user } = useAuth();
  const href = useHref();
  const t = familySwitchUi(lang);
  const [step, setStep] = useState<"closed" | "open" | "busy" | "done" | "failPay" | "fail">("closed");
  const money = (n: number) => {
    try { return new Intl.NumberFormat(lang, { style: "currency", currency: preview.currency.toUpperCase() }).format(n); }
    catch { return `${n} ${preview.currency.toUpperCase()}`; }
  };
  async function confirm() {
    if (!user || step === "busy") return;
    setStep("busy");
    try {
      const res = await fetch("/api/account/upgrade-family", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ prorationDate: preview.prorationDate }),
      });
      setStep(res.ok ? "done" : res.status === 402 ? "failPay" : "fail");
    } catch {
      setStep("fail");
    }
  }
  if (step === "closed") {
    return <span className="gd-buy"><PrimaryBtn onClick={() => setStep("open")}>{t.btn}</PrimaryBtn></span>;
  }
  const line = { margin: 0, fontFamily: fontBody(lang), fontSize: 14.5, lineHeight: 1.55, color: "var(--ink)" } as const;
  return (
    <div className="gd-buy" role="region" aria-label={t.btn} style={{
      flexBasis: "100%", display: "grid", gap: 8, padding: "14px 16px", borderRadius: 14,
      background: "color-mix(in srgb, #1D4ED8 9%, transparent)", border: "1px solid color-mix(in srgb, #1D4ED8 35%, transparent)",
    }}>
      {step === "done" ? (
        <>
          <p style={{ ...line, fontWeight: 600 }}>{t.done}</p>
          <div><Link href={href("/family")} style={{ display: "inline-block", padding: "9px 18px", borderRadius: 10, background: "var(--teal, #0EA5A5)", color: "white", fontFamily: fontBody(lang), fontSize: 13, fontWeight: 600, textDecoration: "none" }}>{t.go}</Link></div>
        </>
      ) : (
        <>
          <p style={{ ...line, fontWeight: 700, fontSize: 16 }}>{t.btn}</p>
          <p style={line}>{t.what}</p>
          <p style={line}>{t.same}</p>
          <p style={{ ...line, fontWeight: 600 }}>{preview.amountNow > 0 ? t.now.replace("{amount}", money(preview.amountNow)) : t.nowZero}</p>
          <p style={line}>{(preview.interval === "year" ? t.nextYear : t.nextMonth).replace("{price}", money(preview.familyAmount))}</p>
          {(step === "failPay" || step === "fail") && <p role="alert" style={{ ...line, color: "#B91C1C", fontWeight: 600 }}>{step === "failPay" ? t.failPay : t.fail}</p>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginTop: 4 }}>
            {step === "busy" ? (
              <span style={{ ...line, fontWeight: 600 }}><WaitText text={t.busy} live /></span>
            ) : (
              <>
                <PrimaryBtn onClick={() => void confirm()}>{t.confirm}</PrimaryBtn>
                <GhostBtn onClick={() => setStep("closed")}>{t.cancel}</GhostBtn>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function PrimaryBtn({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  const { lang } = useLang();
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        padding: "9px 18px",
        borderRadius: 10,
        background: "var(--teal, #0EA5A5)",
        color: "white",
        border: "none",
        cursor: "pointer",
        fontFamily: fontBody(lang),
        fontSize: 13,
        fontWeight: 600,
        boxShadow: "0 1px 2px rgba(11,138,138,0.2), 0 4px 12px rgba(11,138,138,0.15)",
      }}
    >
      {children}
    </button>
  );
}

function GhostBtn({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  const { lang } = useLang();
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        padding: "11px 18px",
        borderRadius: 12,
        background: "transparent",
        color: "var(--ink)",
        border: "1px solid var(--hairline, #E5E7EB)",
        cursor: "pointer",
        fontFamily: fontBody(lang),
        fontSize: 14,
        fontWeight: 500,
      }}
    >
      {children}
    </button>
  );
}

// ── Cancellation save-flow copy + modal ──────────────────────────────────────
// All 33 languages (Gadi 2026-10-11), in lib/retention-i18n.json; Hebrew
// speaks to the reader in the plural.
type RetentionCopy = (typeof RETENTION_I18N)["en"];
function RETENTION_COPY(lang: Lang): RetentionCopy {
  return (RETENTION_I18N as Record<string, RetentionCopy>)[lang] ?? RETENTION_I18N.en;
}

// Exit-survey reasons for a cancellation: canonical English is stored; the
// labels come from the account-deletion survey (REASONS) or, for the ones
// only a cancellation has, from retention-i18n. Hebrew speaks as the family
// ("we"), per the plural rule.
type ReasonKey = "reasonAutoCharge" | "reasonNotForKids" | "reasonTechnical";
const TECHNICAL_REASON = "Something didn't work (a technical problem)";
const AUTO_CHARGE_REASON = "I didn't want an automatic charge";
const CANCEL_REASON_ORDER: Array<{ en: string; key?: ReasonKey }> = [
  { en: AUTO_CHARGE_REASON, key: "reasonAutoCharge" },
  { en: "I didn't use it enough" },
  { en: "Too expensive for me" },
  { en: "It isn't right for my children", key: "reasonNotForKids" },
  { en: "It was confusing / hard to use" },
  { en: TECHNICAL_REASON, key: "reasonTechnical" },
  { en: "I found another solution" },
];
const CANCEL_REASON_HE: Record<string, string> = {
  "I didn't use it enough": "לא השתמשנו בזה מספיק",
  "Too expensive for me": "יקר מדי בשבילנו",
  "It was confusing / hard to use": "היה מבלבל או קשה לשימוש",
  "I found another solution": "מצאנו פתרון אחר",
};
function cancelReasonLabel(lang: Lang, r: { en: string; key?: ReasonKey }, c: RetentionCopy): string {
  if (r.key) return c[r.key];
  if (lang === "he" && CANCEL_REASON_HE[r.en]) return CANCEL_REASON_HE[r.en];
  const row = EXIT_REASONS.find((x) => x.en === r.en);
  return (row && (row[lang] ?? row.en)) || r.en;
}

/**
 * The cancellation flow (the Yooniz structure, adapted 2026-10-21):
 *   trial   -> "no charge during the trial, we remind you 2 days before"
 *              (keep / cancel anyway; the one-time 14-day offer sits here)
 *   reasons -> one reason + an optional note
 *   support -> only for "a technical problem": write to us, or cancel anyway
 *   pause   -> only for a paying monthly sub, once a year: a month's break
 * A trial cancellation ends the trial now; a paid one runs to period end.
 */
function RetentionModal({
  lang, dir, offerEligible, trialing, pauseEligible, busy, result, onExtend, onConfirmCancel, onPause, onRenewalOff, onClose,
}: {
  lang: Lang;
  dir: "rtl" | "ltr";
  offerEligible: boolean;
  trialing: boolean;
  pauseEligible: boolean;
  busy: boolean;
  result: "extended" | "canceled" | "paused" | "renewalOff" | null;
  onExtend: () => void;
  onConfirmCancel: (exit: { reason: string; comment: string }) => void;
  onPause: (exit: { reason: string; comment: string }) => void;
  onRenewalOff: (exit: { reason: string; comment: string }) => void;
  onClose: () => void;
}) {
  const c = RETENTION_COPY(lang);
  const done = result !== null;
  const [step, setStep] = useState<"trial" | "reasons" | "support" | "pause" | "renewal">(trialing ? "trial" : "reasons");
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const exit = () => ({ reason, comment: comment.trim() });
  const canPause = !trialing && pauseEligible;
  // Where "cancel anyway" leads from the support screen, and the reasons step.
  const afterSupport = () => (canPause ? setStep("pause") : onConfirmCancel(exit()));
  // A trial cancelled for fear of the automatic charge gets "turn off renewal,
  // the trial keeps running" instead (Gadi 2026-10-24).
  const autoChargeReason = trialing && reason === AUTO_CHARGE_REASON;
  const afterReasons = () => (autoChargeReason ? setStep("renewal") : reason === TECHNICAL_REASON ? setStep("support") : afterSupport());
  const reasonsLeadOn = reason === TECHNICAL_REASON || canPause || autoChargeReason;

  const title = result === "extended" ? c.extendedTitle
    : result === "canceled" ? c.canceledTitle
    : result === "paused" ? c.pausedTitle
    : result === "renewalOff" ? c.renewalDoneTitle
    : step === "renewal" ? c.renewalTitle
    : step === "trial" ? c.trialTitle
    : step === "support" ? c.supportTitle
    : step === "pause" ? c.pauseTitle
    : c.confirmTitle;
  const body = result === "extended" ? c.extendedBody
    : result === "canceled" ? (trialing ? c.trialCanceledBody : c.canceledBody)
    : result === "paused" ? c.pausedBody
    : result === "renewalOff" ? c.renewalDoneBody
    : step === "renewal" ? c.renewalBody
    : step === "trial" ? c.trialBody
    : step === "support" ? c.supportBody
    : step === "pause" ? c.pauseBody
    : (trialing ? c.trialConfirmBody : c.confirmBody);

  const helpUi = useHelpReady();
  const primary: React.CSSProperties = {
    padding: "11px 18px", borderRadius: 12, border: "none", cursor: busy ? "default" : "pointer",
    background: "var(--teal, #0EA5A5)", color: "#fff", fontFamily: fontBody(lang), fontSize: 14,
    fontWeight: 700, opacity: busy ? 0.6 : 1, textDecoration: "none", display: "inline-block",
  };
  const ghost: React.CSSProperties = {
    padding: "11px 18px", borderRadius: 12, background: "transparent", color: "var(--ink)",
    border: "1px solid var(--hairline, #E5E7EB)", cursor: busy ? "default" : "pointer",
    fontFamily: fontBody(lang), fontSize: 14, fontWeight: 500, opacity: busy ? 0.6 : 1,
  };
  const danger: React.CSSProperties = {
    ...ghost, color: "#B91C1C", border: "1px solid #FECACA", background: "#FEF2F2",
  };
  const radioRow: React.CSSProperties = {
    display: "flex", alignItems: "center", gap: 10, padding: "9px 11px", borderRadius: 10,
    border: "1px solid var(--hairline, #E5E7EB)", cursor: "pointer", fontSize: 14,
    color: "var(--ink)", fontFamily: fontBody(lang),
  };

  return (
    <div
      dir={dir}
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 1000, background: "rgba(17,24,39,0.45)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--paper, #fff)", borderRadius: 18, padding: 28, maxWidth: 460, width: "100%",
          maxHeight: "90vh", overflowY: "auto",
          boxShadow: "0 20px 60px rgba(0,0,0,0.25)", border: "1px solid var(--hairline, #E5E7EB)",
        }}
      >
        <h2 style={{ margin: "0 0 12px", fontFamily: fontBody(lang), fontSize: 20, fontWeight: 800, color: "var(--ink)", lineHeight: 1.25 }}>
          {title}
        </h2>
        <p style={{ margin: "0 0 22px", fontFamily: fontBody(lang), fontSize: 15, lineHeight: 1.55, color: "var(--ink-muted, #6B7280)" }}>
          {body}
        </p>
        {!done && step === "trial" && offerEligible && (
          <div style={{ margin: "-6px 0 22px", padding: "12px 14px", borderRadius: 12, background: "rgba(14,165,165,0.08)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <span style={{ fontFamily: fontBody(lang), fontSize: 14, fontWeight: 700, color: "var(--ink)" }}>{c.offerTitle}</span>
            <button type="button" style={{ ...ghost, padding: "8px 14px" }} disabled={busy} onClick={onExtend}>{c.offerAccept}</button>
          </div>
        )}
        {!done && step === "reasons" && (
          <>
            <div style={{ fontFamily: fontBody(lang), fontSize: 13, fontWeight: 700, color: "var(--ink)", marginBottom: 8 }}>{c.reasonsLabel}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
              {CANCEL_REASON_ORDER.map((r) => {
                const active = reason === r.en;
                return (
                  <label key={r.en} style={{ ...radioRow, borderColor: active ? "var(--teal, #0EA5A5)" : "var(--hairline, #E5E7EB)", background: active ? "rgba(14,165,165,0.08)" : "transparent" }}>
                    <input type="radio" name="cancel-reason" checked={active} onChange={() => setReason(r.en)} style={{ accentColor: "#0EA5A5", width: 16, height: 16, flexShrink: 0 }} />
                    <span>{cancelReasonLabel(lang, r, c)}</span>
                  </label>
                );
              })}
            </div>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={c.notePlaceholder}
              dir={dir}
              rows={3}
              maxLength={1000}
              style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--hairline, #E5E7EB)", background: "transparent", color: "var(--ink)", fontSize: 14, fontFamily: fontBody(lang), resize: "vertical", boxSizing: "border-box", marginBottom: 20 }}
            />
          </>
        )}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "flex-end" }}>
          {done ? (
            <button type="button" style={primary} onClick={onClose}>{c.closeBtn}</button>
          ) : step === "renewal" ? (
            <>
              <button type="button" style={danger} disabled={busy} onClick={() => onConfirmCancel(exit())}>{c.cancelAnywayBtn}</button>
              <button type="button" style={primary} disabled={busy} onClick={() => onRenewalOff(exit())}>{c.renewalBtn}</button>
            </>
          ) : step === "trial" ? (
            <>
              <button type="button" style={danger} disabled={busy} onClick={() => setStep("reasons")}>{c.cancelAnywayBtn}</button>
              <button type="button" style={primary} disabled={busy} onClick={onClose}>{c.keepTrialBtn}</button>
            </>
          ) : step === "support" ? (
            <>
              <button type="button" style={danger} disabled={busy} onClick={afterSupport}>{c.cancelAnywayBtn}</button>
              {/* The help assistant first, when it is on for this user (2026-11-16). */}
              {helpUi && <button type="button" style={primary} onClick={() => { onClose(); openHelp(); }}>💬 {helpUi.title}</button>}
              <a style={helpUi ? ghost : primary} href="mailto:support@gadit.app?subject=Gadit%20technical%20problem">{c.supportBtn}</a>
            </>
          ) : step === "pause" ? (
            <>
              <button type="button" style={danger} disabled={busy} onClick={() => onConfirmCancel(exit())}>{c.cancelAnywayBtn}</button>
              <button type="button" style={primary} disabled={busy} onClick={() => onPause(exit())}>{c.pauseBtn}</button>
            </>
          ) : (
            <>
              <button type="button" style={danger} disabled={busy} onClick={afterReasons}>{reasonsLeadOn ? c.continueBtn : c.confirmCancelBtn}</button>
              <button type="button" style={primary} disabled={busy} onClick={onClose}>{c.keepBtn}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** "בדיקת תוכן": shown only to an account with an open content-review grant
 *  (the Gemara expert, 2026-10-15). Everyone else gets nothing, not even an
 *  empty box. */
function ReviewAccessCard() {
  const { user } = useAuth();
  const href = useHref();
  const [until, setUntil] = useState<string>("");
  useEffect(() => {
    if (!user) return;
    let alive = true;
    void (async () => {
      try {
        const r = await fetch("/api/review?view=access", { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        const d = (await r.json()) as { open?: boolean; expiresAt?: string };
        if (alive && d.open && d.expiresAt) setUntil(d.expiresAt);
      } catch { /* no card */ }
    })();
    return () => { alive = false; };
  }, [user]);
  if (!until) return null;
  return (
    <div dir="rtl" lang="he" style={{ marginBottom: 28, padding: "18px 20px", borderRadius: 16, border: "1.5px solid var(--teal)", background: "var(--paper, #fff)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
      <div>
        <div style={{ fontWeight: 800, fontSize: 18 }}>בדיקת תוכן</div>
        <div style={{ fontSize: 14, color: "var(--ink-muted)", marginTop: 4 }}>
          פיילוט הגמרא מחכה לבדיקה שלכם. הגישה פתוחה עד {new Date(until).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}.
        </div>
      </div>
      <Link href={href("/review")} style={{ background: "var(--teal)", color: "#fff", fontWeight: 700, padding: "10px 18px", borderRadius: 12, textDecoration: "none" }}>לבדיקה</Link>
    </div>
  );
}
