"use client";

/**
 * SentencePopover — the Reader's sentence-level companion to WordPopover.
 *
 * Tap the "understand this sentence" control after a sentence and this floats
 * next to it with a short, plain explanation of what the sentence means, in the
 * reader's own language (/api/understand-sentence). Deliberately a comprehension
 * aid, not a raw translation (positioning: Gadit teaches understanding, it is
 * not a translator). Mental model: tap a word -> the word's meaning; tap a
 * sentence -> the sentence's meaning. Gadi 2026-09-03.
 */

import { WaitText } from "@/components/WaitText";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useLang } from "@/lib/lang-context";
import { useAuth } from "@/lib/auth-context";
import type { Lang } from "@/lib/i18n";
import { QText } from "@/components/play/QText";

type Props = {
  sentence: string;
  anchor: HTMLElement;
  lang: Lang;
  onClose: () => void;
  /** The line's note from the whole-text study (lib/reader-study.ts, Gadi
   *  2026-12-09): shown instead of the one-sentence explanation, with the
   *  source of a quoted verse and the words that mean something special here. */
  study?: { plain: string; source: string; words: { w: string; m: string }[] } | null;
  /** The whole-text study is still being written: wait for it, do not ask the
   *  one-sentence explanation (it reads the line without its text). */
  studyWaiting?: boolean;
};

type State =
  | { status: "loading" }
  | { status: "ready"; meaning: string }
  | { status: "login" }
  | { status: "error" };

const COPY: Record<string, { title: string; loading: string; error: string; login: string }> = {
  en: { title: "What this sentence means", loading: "Reading…", error: "Could not load. Try again.", login: "Sign in to use this." },
  he: { title: "מה המשפט הזה אומר", loading: "קורא…", error: "לא הצלחנו לטעון. נסו שוב.", login: "התחברו כדי להשתמש בזה." },
  ar: { title: "ماذا تعني هذه الجملة", loading: "جارٍ القراءة…", error: "تعذّر التحميل. حاول مرة أخرى.", login: "سجّل الدخول لاستخدام هذا." },
  ru: { title: "Что означает это предложение", loading: "Читаю…", error: "Не удалось загрузить. Попробуйте снова.", login: "Войдите, чтобы использовать это." },
  es: { title: "Qué significa esta frase", loading: "Leyendo…", error: "No se pudo cargar. Inténtalo de nuevo.", login: "Inicia sesión para usar esto." },
  pt: { title: "O que esta frase significa", loading: "Lendo…", error: "Não foi possível carregar. Tente novamente.", login: "Entre para usar isto." },
  fr: { title: "Ce que signifie cette phrase", loading: "Lecture…", error: "Échec du chargement. Réessayez.", login: "Connectez-vous pour l'utiliser." },
  de: { title: "Was dieser Satz bedeutet", loading: "Wird gelesen…", error: "Laden fehlgeschlagen. Erneut versuchen.", login: "Melde dich an, um dies zu nutzen." },
  uk: { title: "Що означає це речення", loading: "Читаю…", error: "Не вдалося завантажити. Спробуйте ще раз.", login: "Увійдіть, щоб скористатися цим." },
  fa: { title: "این جمله یعنی چه", loading: "در حال خواندن…", error: "بارگذاری نشد. دوباره تلاش کنید.", login: "برای استفاده وارد شوید." },
  cs: { title: "Co tato věta znamená", loading: "Načítání…", error: "Nepodařilo se načíst. Zkuste to znovu.", login: "Přihlaste se, abyste to mohli použít." },
  sk: { title: "Čo znamená táto veta", loading: "Načítava sa…", error: "Nepodarilo sa načítať. Skúste to znova.", login: "Prihláste sa, aby ste to mohli použiť." },
  it: { title: "Cosa significa questa frase", loading: "Lettura…", error: "Impossibile caricare. Riprova.", login: "Accedi per usare questa funzione." },
  ja: { title: "この文の意味", loading: "読み込み中…", error: "読み込めませんでした。もう一度お試しください。", login: "ご利用にはログインしてください。" },
  hi: { title: "इस वाक्य का मतलब", loading: "पढ़ा जा रहा है…", error: "लोड नहीं हो सका। फिर से कोशिश करें।", login: "इसका उपयोग करने के लिए साइन इन करें।" },
  am: { title: "ይህ ዓረፍተ ነገር ምን ማለት ነው", loading: "በማንበብ ላይ…", error: "መጫን አልተቻለም። እንደገና ይሞክሩ።", login: "ይህን ለመጠቀም ይግቡ።" },
  tr: { title: "Bu cümle ne anlama geliyor", loading: "Okunuyor…", error: "Yüklenemedi. Tekrar deneyin.", login: "Bunu kullanmak için giriş yapın." },
  pl: { title: "Co oznacza to zdanie", loading: "Czytanie…", error: "Nie udało się wczytać. Spróbuj ponownie.", login: "Zaloguj się, aby z tego skorzystać." },
  id: { title: "Arti kalimat ini", loading: "Membaca…", error: "Gagal memuat. Coba lagi.", login: "Masuk untuk menggunakan fitur ini." },
  nl: { title: "Wat deze zin betekent", loading: "Lezen…", error: "Laden mislukt. Probeer het opnieuw.", login: "Log in om dit te gebruiken." },
  el: { title: "Τι σημαίνει αυτή η πρόταση", loading: "Ανάγνωση…", error: "Η φόρτωση απέτυχε. Δοκίμασε ξανά.", login: "Συνδέσου για να το χρησιμοποιήσεις." },
  zu: { title: "Lo musho usho ukuthini", loading: "Kuyafundwa…", error: "Akukwazanga ukulayisha. Zama futhi.", login: "Ngena ukuze usebenzise lokhu." },
  xh: { title: "Esi sivakalisi sithetha ntoni", loading: "Siyafunda…", error: "Asikwazanga ukulayisha. Zama kwakhona.", login: "Ngena ukuze usebenzise oku." },
  nso: { title: "Lefoko le le ra eng", loading: "Re a bala…", error: "Re paletšwe ke go laiša. Leka gape.", login: "Tsena gore o šomiše se." },
  tn: { title: "Se polelo e e se rayang", loading: "Re a bala…", error: "Ga re a kgona go laisa. Leka gape.", login: "Tsena go dirisa se." },
  st: { title: "Polelo ena e bolelang", loading: "Re a bala…", error: "Ha re a kgona ho e bula. Leka hape.", login: "Kena hore o sebedise sena." },
  ts: { title: "Leswi xivulwa lexi xi swi vulaka", loading: "Ku hlaya…", error: "A swi layichekanga. Ringeta nakambe.", login: "Nghena leswaku u tirhisa leswi." },
  ss: { title: "Lomusho usho kutsini", loading: "Kuyafundvwa…", error: "Asikhonanga kulayisha. Phindza uzame.", login: "Ngena kute usebentise loku." },
  ve: { title: "Zwine mutaladzi uyu wa amba", loading: "Ri khou vhala…", error: "A zwo ngo ḓa. Lingedzani hafhu.", login: "Dzhenani uri ni shumise hezwi." },
  nr: { title: "Umutjho lo utjho ini", loading: "Kuyafundwa…", error: "Asikghonanga ukulayitha. Linga godu.", login: "Ngena bona usebenzise lokhu." },
  vi: { title: "Câu này có nghĩa là gì", loading: "Đang đọc…", error: "Không tải được. Hãy thử lại.", login: "Đăng nhập để dùng tính năng này." },
  fil: { title: "Ano ang ibig sabihin ng pangungusap na ito", loading: "Binabasa…", error: "Hindi ma-load. Subukang muli.", login: "Mag-sign in para magamit ito." },
  af: { title: "Wat hierdie sin beteken", loading: "Lees tans…", error: "Kon nie laai nie. Probeer weer.", login: "Meld aan om dit te gebruik." },
  sw: { title: "Sentensi hii inamaanisha nini", loading: "Inasoma…", error: "Imeshindwa kupakia. Jaribu tena.", login: "Ingia ili kutumia hiki." },
  "zh-CN": { title: "这句话的意思", loading: "正在读取…", error: "无法加载，请重试。", login: "登录后即可使用。" },
  "zh-TW": { title: "這句話的意思", loading: "正在讀取…", error: "無法載入，請再試一次。", login: "登入後即可使用。" },
  ko: { title: "이 문장의 뜻", loading: "읽는 중…", error: "불러오지 못했어요. 다시 시도해 주세요.", login: "로그인하면 사용할 수 있어요." },
  th: { title: "ประโยคนี้หมายความว่าอะไร", loading: "กำลังอ่าน…", error: "โหลดไม่สำเร็จ ลองอีกครั้ง", login: "เข้าสู่ระบบเพื่อใช้งาน" },
  bn: { title: "এই বাক্যের অর্থ কী", loading: "পড়া হচ্ছে…", error: "লোড করা যায়নি। আবার চেষ্টা করুন।", login: "এটি ব্যবহার করতে সাইন ইন করুন।" },
  da: { title: "Hvad denne sætning betyder", loading: "Læser…", error: "Kunne ikke indlæses. Prøv igen.", login: "Log ind for at bruge dette." },
  hu: { title: "Mit jelent ez a mondat", loading: "Olvasás…", error: "Nem sikerült betölteni. Próbáld újra.", login: "Jelentkezz be a használathoz." },
};

/** Labels of the study parts (Hebrew and English for now; the rest fall back to English). */
const STUDY_COPY: Record<string, { source: string; words: string; waiting: string }> = {
  en: { source: "Where it comes from", words: "Words in this line", waiting: "Reading the whole text…" },
  he: { source: "מאיפה זה לקוח", words: "מילים בשורה", waiting: "קוראים את כל הטקסט…" },
};

export function SentencePopover({ sentence, anchor, lang, onClose, study, studyWaiting }: Props) {
  const { dir } = useLang();
  const { user } = useAuth();
  const [state, setState] = useState<State>({ status: "loading" });
  const popRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (study || studyWaiting) return () => { cancelled = true; };
    (async () => {
      try {
        if (!user) { if (!cancelled) setState({ status: "login" }); return; }
        const idToken = await user.getIdToken();
        const res = await fetch("/api/understand-sentence", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({ sentence, lang }),
        });
        if (cancelled) return;
        if (res.status === 401) { setState({ status: "login" }); return; }
        if (!res.ok) { setState({ status: "error" }); return; }
        const json = (await res.json()) as { meaning?: string };
        setState(json.meaning ? { status: "ready", meaning: json.meaning } : { status: "error" });
      } catch {
        if (!cancelled) setState({ status: "error" });
      }
    })();
    return () => { cancelled = true; };
  }, [sentence, lang, user, study, studyWaiting]);

  // Close on outside click + Escape.
  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      // A tap inside the word popover (or full-word sheet) opened from a word
      // of the explanation is not "outside": closing here would unmount it.
      if ((e.target as Element | null)?.closest?.('[role="dialog"]')) return;
      if (!popRef.current?.contains(e.target as Node) && !anchor.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [anchor, onClose]);

  const [position, setPosition] = useState<CSSProperties>({ position: "absolute", visibility: "hidden" });
  useEffect(() => {
    if (!popRef.current) return;
    const a = anchor.getBoundingClientRect();
    const p = popRef.current.getBoundingClientRect();
    const margin = 12;
    const above = a.top - p.height - margin;
    const below = a.bottom + margin;
    const top = above > 8 ? above : below;
    let left = a.left + a.width / 2 - p.width / 2;
    left = Math.max(8, Math.min(window.innerWidth - p.width - 8, left));
    setPosition({ position: "absolute", top: top + window.scrollY, left: left + window.scrollX, visibility: "visible" });
  }, [anchor, state, study, studyWaiting]);

  const c = COPY[lang] ?? COPY.en;
  const sc = STUDY_COPY[lang] ?? STUDY_COPY.en;
  if (typeof window === "undefined") return null;

  return createPortal(
    <div
      ref={popRef}
      role="dialog"
      dir={dir}
      style={{
        ...position, zIndex: 1000, maxWidth: "min(380px, calc(100vw - 16px))",
        background: "var(--surface, #FFFFFF)", border: "1px solid var(--hairline, #E5E7EB)",
        borderRadius: 14, boxShadow: "0 16px 40px rgba(13,22,38,0.18), 0 2px 6px rgba(13,22,38,0.08)",
        padding: 16, fontFamily: "var(--wb-sans, Inter, system-ui, sans-serif)",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, marginBottom: 8 }}>
        <div style={{ fontSize: 12.5, fontWeight: 700, letterSpacing: "0.02em", color: "var(--teal-deep, #0E7490)", textTransform: "uppercase" }}>
          {c.title}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          style={{
            flex: "none", width: 26, height: 26, marginTop: -2, display: "grid", placeItems: "center",
            background: "var(--paper, #F3F4F6)", color: "var(--ink-muted, #6B7280)",
            border: "1px solid var(--hairline, #E5E7EB)", borderRadius: 8, cursor: "pointer", fontSize: 15, lineHeight: 1, padding: 0,
          }}
        >
          ✕
        </button>
      </div>
      <div style={{ fontSize: 15, color: "var(--ink, #0B1220)", lineHeight: 1.6 }}>
        {study ? <QText text={study.plain} />
          : studyWaiting ? <WaitText text={sc.waiting} />
          : state.status === "loading" ? <WaitText text={c.loading} />
          : state.status === "ready" ? <QText text={state.meaning} />
            : state.status === "login" ? c.login
              : c.error}
      </div>
      {study?.source && (
        <div style={{ marginTop: 10, fontSize: 13.5, lineHeight: 1.55, color: "var(--ink-soft, #3F4856)" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--teal-deep, #0E7490)", marginBottom: 2 }}>{sc.source}</div>
          <QText text={study.source} />
        </div>
      )}
      {!!study?.words.length && (
        <div style={{ marginTop: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--teal-deep, #0E7490)", marginBottom: 4 }}>{sc.words}</div>
          <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 4, fontSize: 14, lineHeight: 1.5 }}>
            {study.words.map((w) => (
              <li key={w.w}>
                <b style={{ fontWeight: 700 }}>{w.w}</b>
                <span style={{ color: "var(--ink-soft, #3F4856)" }}> · {w.m}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>,
    document.body,
  );
}
