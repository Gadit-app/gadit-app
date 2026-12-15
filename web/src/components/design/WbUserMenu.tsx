"use client";

/**
 * WbUserMenu — avatar button that opens a small popover with account
 * actions ("Account details", "Sign out").
 *
 * Replaces the bare <Link href="/account"> on .wb-avatar across every
 * CrispTech-design page (Home / Pricing / Features / Notebook / Word /
 * Account). The old single-link behavior forced users into the Account
 * page just to log out, which is a multi-tap dead-end — especially
 * confusing for someone who signed in by mistake (e.g. on a household
 * shared device) and just wants out.
 *
 * Behavior:
 *   - Avatar is a button. Tap → dropdown opens below.
 *   - Two actions: "Account details" (→ /account) and "Sign out"
 *     (calls auth-context.logout()).
 *   - Closes on outside click, Escape, or option selection.
 *   - Positions on the start side or end side depending on the page's
 *     dir attribute so it stays within the viewport in both LTR and RTL.
 *
 * Visual: matches .wb-avatar (teal disk / 34px / first-letter or photo).
 * Dropdown is a small white card with rounded corners and soft shadow,
 * tracking the rest of the wordbook surface chrome.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { avatarUrl } from "@/lib/family";
import { useLang } from "@/lib/lang-context";
import { gt } from "@/lib/guide-i18n";
import { useHref } from "@/lib/href";
import { useTheme } from "@/lib/appearance";
import { TopRankBadge } from "./KidsGameHeader";
import { useKidsMode } from "@/lib/use-kids-mode";
import { NewsBell } from "@/components/design/NewsBell";
import { WordiesChip } from "@/components/WordiesChip";
import { resolvePartnerArea } from "@/lib/partner-nav";
import { CLASSROOM_HUB_PATH, isClassroomUid } from "@/lib/classroom-account";
import { classroomCopy } from "@/lib/classroom-i18n";

// Per-uid cache of "is this user a registered partner", so the menu doesn't
// refetch /api/partner/me on every page (it mounts in the topbar everywhere).
const partnerStatusCache = new Map<string, boolean>();
import type { Lang } from "@/lib/i18n";

const WORD_SETS_COPY: Record<string, string> = {
  en: "Word sets", he: "קבוצות מילים", ar: "مجموعات كلمات", ru: "Наборы слов", es: "Grupos de palabras",
  pt: "Conjuntos de palavras", fr: "Listes de mots", de: "Wortlisten", cs: "Sady slov", sk: "Sady slov",
  it: "Gruppi di parole", ja: "単語セット", hi: "शब्द समूह", am: "የቃላት ስብስቦች", uk: "Набори слів",
  tr: "Kelime setleri", pl: "Zestawy słów", fa: "مجموعه‌های واژه", id: "Kumpulan kata", nl: "Woordensets",
  el: "Σύνολα λέξεων", zu: "Amaqoqo amagama", xh: "Amaqela amagama", nso: "Dihlopha tša mantšu", tn: "Disete tsa mafoko", st: "Dihlopha tsa mantswe", ts: "Mintlawa ya marito", ss: "Emaceba emagama", ve: "Zwigwada zwa maipfi", nr: "Amaqoqo wamezwi", vi: "Bộ từ vựng", fil: "Mga set ng salita", af: "Woordstelle",
  sw: "Seti za maneno", "zh-CN": "词汇组", "zh-TW": "詞彙組", ko: "단어 세트", th: "ชุดคำศัพท์",
  bn: "শব্দের সেট", da: "Ordsæt", hu: "Szócsomagok",
};

const INVITE_FRIENDS_COPY: Record<string, string> = {
  en: "Invite friends", he: "הזמנת חברים", ar: "دعوة الأصدقاء", ru: "Пригласить друзей", es: "Invitar amigos",
  pt: "Convidar amigos", fr: "Inviter des amis", de: "Freunde einladen", cs: "Pozvat přátele", sk: "Pozvať priateľov",
  it: "Invita amici", ja: "友だちを招待", hi: "दोस्तों को आमंत्रित करें", am: "ጓደኞችን ይጋብዙ", uk: "Запросити друзів",
  tr: "Arkadaşlarını davet et", pl: "Zaproś znajomych", fa: "دعوت از دوستان", id: "Undang teman", nl: "Vrienden uitnodigen",
  el: "Πρόσκληση φίλων", zu: "Mema abangani", xh: "Mema abahlobo", nso: "Mema bagwera", tn: "Laletsa ditsala", st: "Mema metswalle", ts: "Rhamba vanghana", ss: "Mema bangani", ve: "Rambani khonani", nr: "Mema abangani", vi: "Mời bạn bè", fil: "Mag-imbita ng mga kaibigan", af: "Nooi vriende",
  sw: "Alika marafiki", "zh-CN": "邀请好友", "zh-TW": "邀請好友", ko: "친구 초대", th: "ชวนเพื่อน",
  bn: "বন্ধুদের আমন্ত্রণ জানান", da: "Inviter venner", hu: "Barátok meghívása",
};

// "Dark mode" label — kept as a small local map (en fallback) so adding
// the toggle doesn't force a field into every COPY entry. (Gadi 2026-08-18)
export const DARK_LABEL: Record<string, string> = {
  en: "Dark mode", he: "מצב כהה", ar: "الوضع الداكن", ru: "Тёмная тема",
  es: "Modo oscuro", pt: "Modo escuro", fr: "Mode sombre", de: "Dunkelmodus",
  it: "Modalità scura", nl: "Donkere modus", cs: "Tmavý režim", sk: "Tmavý režim",
  uk: "Темна тема", tr: "Karanlık mod", pl: "Tryb ciemny", fa: "حالت تیره",
  id: "Mode gelap", el: "Σκοτεινή λειτουργία", hi: "डार्क मोड", ja: "ダークモード",
  am: "ጨለማ ገጽታ", zu: "Imodi emnyama",
  xh: "Imo emnyama",
  nso: "Mokgwa wa leswiswi",
  tn: "Mokgwa wa lefifi",
  st: "Mokgwa o lefifi",
  ts: "Xiyimo xa munyama",
  ss: "Simo semnyama",
  ve: "Tshiimo tsha swiswi",
  nr: "Imodi emnyama",
  vi: "Chế độ tối",
  fil: "Madilim na mode",
  af: "Donker modus",
  sw: "Hali ya giza",
  "zh-CN": "深色模式",
  "zh-TW": "深色模式",
  ko: "다크 모드",
  th: "โหมดมืด",
  bn: "ডার্ক মোড",
  da: "Mørk tilstand",
  hu: "Sötét mód",
};

type Copy = {
  account: string;
  family: string;
  school: string;
  dashboard: string;
  signOut: string;
  openMenu: string;
};

const COPY: Record<string, Copy> = {
  en: { account: "Account",            family: "My family",         school: "My school",         dashboard: "Partner area",  signOut: "Sign out",    openMenu: "Open account menu" },
  zu: { account: "I-akhawunti",         family: "Umndeni wami",      school: "Isikole sami",      dashboard: "Indawo yabalingani", signOut: "Phuma",       openMenu: "Vula imenyu ye-akhawunti" },
  xh: { account: "Iakhawunti",            family: "Usapho lwam",         school: "Isikolo sam",         dashboard: "Indawo yeqabane",  signOut: "Phuma",    openMenu: "Vula imenyu yeakhawunti" },
  nso: { account: "Akhaonto",            family: "Lapa la ka",         school: "Sekolo sa ka",         dashboard: "Sebaka sa balekane",  signOut: "Tšwa",    openMenu: "Bula lenaneo la akhaonto" },
  tn: { account: "Akhaonto",            family: "Lelapa la me",         school: "Sekolo sa me",         dashboard: "Lefelo la molekane",  signOut: "Tswa",    openMenu: "Bula lenaane la akhaonto" },
  st: { account: "Akhaonte",            family: "Lelapa la ka",         school: "Sekolo sa ka",         dashboard: "Sebaka sa molekane",  signOut: "Tswa",    openMenu: "Bula lenane la akhaonte" },
  ts: { account: "Akhawunti",            family: "Ndyangu wa mina",         school: "Xikolo xa mina",         dashboard: "Ndhawu ya vatirhisani",  signOut: "Huma",    openMenu: "Pfula menyu ya akhawunti" },
  ss: { account: "I-akhawunti",            family: "Umndeni wami",         school: "Sikolwa sami",         dashboard: "Indzawo yemlingani",  signOut: "Phuma",    openMenu: "Vula imenyu ye-akhawunti" },
  ve: { account: "Akhaunthu",            family: "Muṱa wanga",         school: "Tshikolo tshanga",         dashboard: "Fhethu ha mushumisani",  signOut: "Bvani",    openMenu: "Vulani menyu ya akhaunthu" },
  nr: { account: "I-akhawunti",            family: "Umndeni wami",         school: "Isikolo sami",         dashboard: "Indawo yomlingani",  signOut: "Phuma",    openMenu: "Vula imenyu ye-akhawunti" },
  el: { account: "Λογαριασμός",         family: "Η οικογένειά μου",  school: "Το σχολείο μου",    dashboard: "Περιοχή συνεργατών", signOut: "Αποσύνδεση",  openMenu: "Άνοιγμα μενού λογαριασμού" },
  he: { account: "החשבון שלי",          family: "המשפחה שלי",        school: "בית הספר שלי",      dashboard: "אזור שותפים",   signOut: "התנתקות",     openMenu: "פתיחת תפריט החשבון" },
  ar: { account: "حسابي",               family: "عائلتي",           school: "مدرستي",            dashboard: "منطقة الشركاء", signOut: "تسجيل الخروج", openMenu: "افتح قائمة الحساب" },
  ru: { account: "Аккаунт",             family: "Моя семья",         school: "Моя школа",         dashboard: "Партнёрам",     signOut: "Выйти",       openMenu: "Открыть меню аккаунта" },
  es: { account: "Cuenta",              family: "Mi familia",        school: "Mi escuela",        dashboard: "Área de socios", signOut: "Cerrar sesión", openMenu: "Abrir menú de cuenta" },
  pt: { account: "Conta",               family: "Minha família",     school: "Minha escola",      dashboard: "Área de parceiros", signOut: "Sair",        openMenu: "Abrir menu da conta" },
  fr: { account: "Compte",              family: "Ma famille",        school: "Mon école",         dashboard: "Espace partenaires", signOut: "Déconnexion", openMenu: "Ouvrir le menu du compte" },
  de: { account: "Konto",               family: "Meine Familie",     school: "Meine Schule",      dashboard: "Partnerbereich", signOut: "Abmelden",    openMenu: "Kontomenü öffnen" },
  cs: { account: "Účet",                family: "Moje rodina",       school: "Moje škola",        dashboard: "Pro partnery",  signOut: "Odhlásit se", openMenu: "Otevřít menu účtu" },
  sk: { account: "Účet",                family: "Moja rodina",       school: "Moja škola",        dashboard: "Pre partnerov", signOut: "Odhlásiť sa", openMenu: "Otvoriť menu účtu" },
  it: { account: "Account",             family: "La mia famiglia",   school: "La mia scuola",     dashboard: "Area partner",  signOut: "Esci",        openMenu: "Apri menu account" },
  ja: { account: "アカウント",            family: "私の家族",            school: "私の学校",            dashboard: "パートナーエリア", signOut: "ログアウト",   openMenu: "アカウントメニューを開く" },
  hi: { account: "खाता",                 family: "मेरा परिवार",       school: "मेरा स्कूल",         dashboard: "पार्टनर क्षेत्र", signOut: "साइन आउट",    openMenu: "खाता मेनू खोलें" },
  am: { account: "መለያ",                 family: "ቤተሰቤ",             school: "ትምህርት ቤቴ",        dashboard: "የአጋሮች ክፍል",   signOut: "ዘግተው ይውጡ",  openMenu: "የመለያ ምናሌ ክፈት" },
  uk: { account: "Акаунт", family: "Моя сім'я", school: "Моя школа", dashboard: "Для партнерів", signOut: "Вийти", openMenu: "Відкрити меню акаунта" },
  id: { account: "Akun", family: "Keluargaku", school: "Sekolahku", dashboard: "Area mitra", signOut: "Keluar", openMenu: "Buka menu akun" },
  tr: {"account":"Hesap","family":"Ailem","school":"Okulum","dashboard":"Ortak alanı","signOut":"Çıkış yap","openMenu":"Hesap menüsünü aç"},
  pl: {"account":"Konto","family":"Moja rodzina","school":"Moja szkoła","dashboard":"Strefa partnera","signOut":"Wyloguj się","openMenu":"Otwórz menu konta"},
  fa: {"account":"حساب","family":"خانواده من","school":"مدرسه من","dashboard":"بخش شرکا","signOut":"خروج","openMenu":"باز کردن منوی حساب"},
  nl: {"account":"Account","family":"Mijn gezin","school":"Mijn school","dashboard":"Partnergedeelte","signOut":"Uitloggen","openMenu":"Accountmenu openen"},
  vi: {"account":"Tài khoản","family":"Gia đình của tôi","school":"Trường của tôi","dashboard":"Khu vực đối tác","signOut":"Đăng xuất","openMenu":"Mở menu tài khoản"},
  fil: {"account":"Account","family":"Aking pamilya","school":"Aking paaralan","dashboard":"Lugar ng partner","signOut":"Mag-sign out","openMenu":"Buksan ang menu ng account"},
  af: {"account":"Rekening","family":"My gesin","school":"My skool","dashboard":"Vennootgebied","signOut":"Teken uit","openMenu":"Open rekeningkieslys"},
  sw: {"account":"Akaunti","family":"Familia yangu","school":"Shule yangu","dashboard":"Eneo la washirika","signOut":"Toka","openMenu":"Fungua menyu ya akaunti"},
  "zh-CN": {"account":"账户","family":"我的家庭","school":"我的学校","dashboard":"合作伙伴专区","signOut":"退出登录","openMenu":"打开账户菜单"},
  "zh-TW": {"account":"帳戶","family":"我的家庭","school":"我的學校","dashboard":"合作夥伴專區","signOut":"登出","openMenu":"開啟帳戶選單"},
  ko: {"account":"계정","family":"내 가족","school":"내 학교","dashboard":"파트너 영역","signOut":"로그아웃","openMenu":"계정 메뉴 열기"},
  th: {"account":"บัญชี","family":"ครอบครัวของฉัน","school":"โรงเรียนของฉัน","dashboard":"พื้นที่พาร์ทเนอร์","signOut":"ออกจากระบบ","openMenu":"เปิดเมนูบัญชี"},
  bn: {"account":"অ্যাকাউন্ট","family":"আমার পরিবার","school":"আমার স্কুল","dashboard":"পার্টনার এলাকা","signOut":"সাইন আউট","openMenu":"অ্যাকাউন্ট মেনু খুলুন"},
  da: {"account":"Konto","family":"Min familie","school":"Min skole","dashboard":"Partnerområde","signOut":"Log ud","openMenu":"Åbn kontomenu"},
  hu: {"account":"Fiók","family":"Családom","school":"Iskolám","dashboard":"Partnerterület","signOut":"Kijelentkezés","openMenu":"Fiókmenü megnyitása"},
};

// Tier chip colors. Mirrors the same scheme used on /account and
// /pricing — Basic gray, Clear teal, Deep purple — so a signed-in user
// recognises their plan badge across every surface.
function tierStyle(
  plan: "basic" | "clear" | "deep",
  opts: { familyId?: string | null; schoolId?: string | null; individual?: boolean } = {},
): { label: string; bg: string; fg: string } {
  // Family and Schools both store plan="deep" (same feature set). Show the
  // REAL tier on the chip so a Family owner reads "Family", not "Deep"
  // (Gadi 2026-08-05). Family = brand blue; Schools = mustard.
  if (opts.familyId) return { label: "Family",  bg: "#DBEAFE", fg: "#1D4ED8" };
  if (opts.schoolId) return { label: "Schools", bg: "#FEF3C7", fg: "#92400E" };
  if (opts.individual) return { label: "Individual", bg: "#E0F6F4", fg: "#0E7490" };
  if (plan === "deep")  return { label: "Deep",  bg: "#F3EEFF", fg: "#7C3AED" };
  if (plan === "clear") return { label: "Clear", bg: "#E0F6F4", fg: "#0E7490" };
  return                       { label: "Basic", bg: "#F3F4F6", fg: "#4B5563" };
}

import { FamilyProfileSwitcher, prefetchSwitchMembers } from "./FamilyProfileSwitcher";

/** "My students" for a coach (Gadi 2026-10-12): /coach was linked from nowhere. */
const COACH_LINK: Record<string, string> = {"en": "My students", "he": "התלמידים שלי", "ar": "طلابي", "ru": "Мои ученики", "es": "Mis alumnos", "pt": "Meus alunos", "fr": "Mes élèves", "de": "Meine Schüler", "cs": "Moji žáci", "sk": "Moji žiaci", "it": "I miei studenti", "ja": "私の生徒", "hi": "मेरे छात्र", "am": "የእኔ ተማሪዎች", "uk": "Мої учні", "tr": "Öğrencilerim", "pl": "Moi uczniowie", "fa": "شاگردان من", "id": "Murid saya", "nl": "Mijn leerlingen", "el": "Οι μαθητές μου", "zu": "Abafundi bami", "xh": "Abafundi bam", "nso": "Baithuti ba ka", "tn": "Baithuti ba me", "st": "Baithuti ba ka", "ts": "Vadyondzi va mina", "ss": "Bafundzi bami", "ve": "Vhagudi vhanga", "nr": "Abafundi bami", "vi": "Học sinh của tôi", "fil": "Aking mga estudyante", "af": "My leerders", "sw": "Wanafunzi wangu", "zh-CN": "我的学生", "zh-TW": "我的學生", "ko": "내 학생", "th": "นักเรียนของฉัน", "bn": "আমার শিক্ষার্থীরা", "da": "Mine elever", "hu": "Tanítványaim"};

export function WbUserMenu() {
  const { user, plan, planReady, familyId, schoolId, familyRole, avatarId, avatarPhotoUrl, memberName, logout, isIndividual, classroom } = useAuth();
  const { lang, dir } = useLang();
  const [theme, setTheme] = useTheme();
  const router = useRouter();
  const href = useHref();
  const [open, setOpen] = useState(false);
  const [kidsOn] = useKidsMode();
  // A coach (anyone a parent added by email) sees "My students" in the
  // menu. Checked once per visit, the first time the menu opens.
  const [coachN, setCoachN] = useState<number>(() => { try { return Number(sessionStorage.getItem("gadit-coach-n") ?? "0") || 0; } catch { return 0; } });
  useEffect(() => {
    if (!open || !user || familyRole === "kid" || classroom) return;
    try { if (sessionStorage.getItem("gadit-coach-n") !== null) return; } catch { /* check */ }
    void (async () => {
      try {
        const r = await fetch("/api/coach/students", { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        const n = r.ok ? ((await r.json()).students ?? []).length : 0;
        setCoachN(n);
        try { sessionStorage.setItem("gadit-coach-n", String(n)); } catch { /* this visit */ }
      } catch { /* no link */ }
    })();
  }, [open, user, familyRole, classroom]);

  // An expert with an open content review (Gemara pilot, Gadi 2026-10-20)
  // sees "Content review" in the menu, so the review is one tap away from
  // their own account. Checked once per visit, the first time the menu opens.
  const [reviewOpen, setReviewOpen] = useState<boolean>(() => { try { return sessionStorage.getItem("gadit-review-open") === "1"; } catch { return false; } });
  useEffect(() => {
    if (!open || !user || familyRole === "kid" || classroom) return;
    try { if (sessionStorage.getItem("gadit-review-open") !== null) return; } catch { /* check */ }
    void (async () => {
      try {
        const r = await fetch("/api/review?view=access", { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        const ok = r.ok && !!(await r.json()).open;
        setReviewOpen(ok);
        try { sessionStorage.setItem("gadit-review-open", ok ? "1" : "0"); } catch { /* this visit */ }
      } catch { /* no link */ }
    })();
  }, [open, user, familyRole, classroom]);

  // Warm the family-switcher cache as soon as we know there's a family, so the
  // menu opens with the members already in place instead of popping them in.
  useEffect(() => {
    if (familyId) void prefetchSwitchMembers(user, familyId);
  }, [user, familyId]);

  // Is this user a registered partner (founder / standard)? If so, they earn a
  // commission and should NOT be shown the member-gets-member "Invite friends"
  // free-month link — that would confuse a 30%/25% partner. They get the
  // "Partner area" entry instead (Gadi 2026-08-27).
  const [isPartner, setIsPartner] = useState<boolean>(() => (user ? partnerStatusCache.get(user.uid) ?? false : false));
  useEffect(() => {
    // The classroom account is never a partner (2026-12-13): no call at all.
    if (!user || isClassroomUid(user.uid)) { setIsPartner(false); return; }
    const cached = partnerStatusCache.get(user.uid);
    if (cached !== undefined) { setIsPartner(cached); return; } // known — no refetch on every page
    let cancelled = false;
    (async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch("/api/partner/me", { headers: { Authorization: `Bearer ${idToken}` } });
        if (!res.ok) return;
        const d = (await res.json()) as { isPartner?: boolean };
        partnerStatusCache.set(user.uid, !!d.isPartner);
        if (!cancelled) setIsPartner(!!d.isPartner);
      } catch { /* default: not a partner */ }
    })();
    return () => { cancelled = true; };
  }, [user]);
  // Which inline side the dropdown anchors to. Computed at open time
  // from the trigger's actual viewport position — the avatar lives at
  // the inline-END of the topbar on desktop but at the inline-START
  // (next to the wordmark, mobile identity cluster) on phones, so a
  // hardcoded side sends the panel off-screen on one of them. Gadi's
  // 2026-07-03 screenshot: EN mobile, menu clipped off the left edge.
  const [alignStart, setAlignStart] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const toggleOpen = () => {
    const el = wrapRef.current;
    if (el && typeof window !== "undefined") {
      const r = el.getBoundingClientRect();
      const triggerCenter = r.left + r.width / 2;
      const viewportCenter = window.innerWidth / 2;
      // The panel must grow toward the roomy half of the screen.
      // "Anchor to inline-start" means: LTR → left edge pinned, grows
      // right; RTL → right edge pinned, grows left.
      setAlignStart(
        dir === "rtl" ? triggerCenter > viewportCenter : triggerCenter < viewportCenter,
      );
    }
    setOpen((v) => !v);
  };

  // Close on outside click + Escape
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;

  const c = COPY[lang] ?? COPY.en;
  const initial = (user.email?.[0] || user.displayName?.[0] || "G").toUpperCase();
  // A kid sees the character they picked; falls back to member photo, then
  // the auth photo, then the initial. Swaps the existing avatar element, so
  // it never adds width to the topbar (Gadi 2026-08-16).
  const avatarSrc = avatarPhotoUrl || avatarUrl(avatarId) || user.photoURL;

  const onSignOut = async () => {
    setOpen(false);
    try {
      await logout();
      // After logout, route to home in the user's current language so
      // the now-anonymous user lands somewhere coherent rather than
      // staying on /account (which would just bounce them back to a
      // login modal).
      router.push(href("/"));
    } catch (err) {
      console.error("logout failed:", err);
    }
  };

  // Side chosen at open time (see toggleOpen): anchor the panel so it
  // grows toward the page interior from wherever the trigger actually
  // sits, desktop actions cluster or mobile identity cluster alike.
  const sideOffset: React.CSSProperties = alignStart
    ? { insetInlineStart: 0 }
    : { insetInlineEnd: 0 };

  // The school's classroom account (2026-12-13): the class hub and signing
  // out, nothing about plans, family, partners or the account.
  if (classroom) {
    return <ClassroomUserMenu open={open} wrapRef={wrapRef} toggleOpen={toggleOpen} sideOffset={sideOffset} onSignOut={onSignOut} close={() => setOpen(false)} signOutLabel={c.signOut} openLabel={c.openMenu} />;
  }

  const tier = tierStyle(plan, { familyId, schoolId, individual: isIndividual });

  return (
    <div
      ref={wrapRef}
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
      }}
    >
      {/* What's new (Gadi 2026-12-15): a bell with a dot while something is unseen. */}
      <NewsBell />
      {/* Support: a small "?" to the guides on every signed-in page, for the
          grown-ups (Gadi 2026-10-25). Same round button as Share. */}
      {planReady && familyRole !== "kid" && !kidsOn && (
        <Link href={href("/help")} className="wb-shell-share" aria-label={gt(lang, "help.title")} title={gt(lang, "help.title")}
          style={{ textDecoration: "none", fontSize: 16, fontWeight: 700, lineHeight: 1 }}>
          ?
        </Link>
      )}
      {/* The grown-up rank, quietly, next to the avatar on every page (Gadi 2026-10-19). */}
      {planReady && <TopRankBadge lang={lang} dir={dir} />}
      {/* The child's Wordies, on every page (Gadi 2026-11-20). */}
      <WordiesChip />
      {/* Plan chip, clicking it opens the same menu as clicking the
          avatar, so the entire grouping reads as one control. Hidden
          on very narrow viewports to keep the topbar from wrapping.
          Rendered only once the plan has resolved, so it never flashes
          "BASIC" before the real tier lands (Gadi 2026-08-27). */}
      {planReady && (
      <button
        type="button"
        aria-label={c.openMenu}
        onClick={toggleOpen}
        className="wb-tier-chip"
        style={{
          padding: "4px 10px",
          borderRadius: 999,
          background: tier.bg,
          color: tier.fg,
          border: "none",
          cursor: "pointer",
          fontFamily:
            lang === "he" ? "var(--wb-he)"
              : lang === "ar" ? "var(--wb-ar)"
                : "var(--wb-sans)",
          fontSize: 11,
          fontWeight: 500,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          lineHeight: 1.4,
          whiteSpace: "nowrap",
        }}
      >
        {tier.label}
      </button>
      )}
      {/* Whose profile is open: the kid's name by the avatar (Gadi 2026-11-02). */}
      {memberName && (
        <button
          type="button"
          onClick={toggleOpen}
          aria-label={c.openMenu}
          className="wb-avatar-name"
          style={{
            border: "none", background: "none", padding: "0 2px", cursor: "pointer",
            color: "var(--ink, #111827)", fontWeight: 700, fontSize: 14, whiteSpace: "nowrap",
            maxWidth: 110, overflow: "hidden", textOverflow: "ellipsis", fontFamily: "inherit",
          }}
        >
          {memberName}
        </button>
      )}
      <button
        type="button"
        className="wb-avatar"
        aria-label={c.openMenu}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggleOpen}
        style={{ border: "none", padding: 0, cursor: "pointer" }}
      >
        {avatarSrc ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={avatarSrc} alt="" />
        ) : (
          <span>{initial}</span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          style={{
            position: "absolute",
            insetBlockStart: "calc(100% + 8px)",
            ...sideOffset,
            minWidth: 200,
            // Never wider than the viewport minus a safe gutter — a
            // long email (menu header) must ellipsize, not push the
            // panel off-screen on narrow phones.
            maxWidth: "min(300px, calc(100vw - 24px))",
            background: "var(--surface, #FFFFFF)",
            color: "var(--ink, #111827)",
            border: "1px solid var(--hairline, #E5E7EB)",
            borderRadius: 12,
            boxShadow: "0 12px 32px rgba(13, 22, 38, 0.10), 0 2px 6px rgba(13, 22, 38, 0.06)",
            padding: 6,
            zIndex: 100,
            fontFamily:
              lang === "he"
                ? "var(--wb-he, Rubik, system-ui, sans-serif)"
                : lang === "ar"
                ? "var(--wb-ar, 'Noto Naskh Arabic', system-ui, sans-serif)"
                : "var(--wb-sans, Inter, system-ui, sans-serif)",
            // Match page direction so menu text aligns correctly
            direction: dir,
          }}
        >
          {/* Email row, read-only context so the user knows which
              account they're about to act on. Important when several
              family members share a device. */}
          {user.email && (
            <div
              style={{
                padding: "8px 12px 10px",
                fontSize: 12,
                color: "var(--muted, #6B7280)",
                borderBottom: "1px solid var(--hairline, #F3F4F6)",
                marginBottom: 4,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
              title={user.email}
            >
              {user.email}
            </div>
          )}
          {/* Shared-device family profile switcher — lets a kid switch
              to a sibling on a shared computer without a new code. */}
          <FamilyProfileSwitcher onSwitch={() => setOpen(false)} />
          <Link
            role="menuitem"
            href={href("/account")}
            onClick={() => setOpen(false)}
            style={{
              display: "block",
              padding: "10px 12px",
              borderRadius: 8,
              color: "var(--ink, #111827)",
              textDecoration: "none",
              fontSize: 14,
              fontWeight: 500,
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "color-mix(in srgb, var(--ink, #111827) 8%, transparent)")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
          >
            {c.account}
          </Link>
          {/* In-app tutorials index. Label from guide-i18n (he+en, en fallback)
              so we don't have to add a key to every language in COPY above. */}
          <Link
            role="menuitem"
            href={href("/help")}
            onClick={() => setOpen(false)}
            style={{
              display: "block",
              padding: "10px 12px",
              borderRadius: 8,
              color: "var(--ink, #111827)",
              textDecoration: "none",
              fontSize: 14,
              fontWeight: 500,
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "color-mix(in srgb, var(--ink, #111827) 8%, transparent)")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
          >
            {gt(lang, "help.title")}
          </Link>
          {/* Family menu item: the owner of a Family subscription
              (familyId === own uid), and since 2026-11-16 the second parent
              too, who sees the children's progress there (read only). */}
          {familyId && (user.uid === familyId || familyRole === "parent") && (
            <Link
              role="menuitem"
              href={href("/family")}
              onClick={() => setOpen(false)}
              style={{
                display: "block",
                padding: "10px 12px",
                borderRadius: 8,
                color: "var(--ink, #111827)",
                textDecoration: "none",
                fontSize: 14,
                fontWeight: 500,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "color-mix(in srgb, var(--ink, #111827) 8%, transparent)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              {c.family}
            </Link>
          )}
          {coachN > 0 && (
            <Link
              role="menuitem"
              href={href("/coach")}
              onClick={() => setOpen(false)}
              style={{ display: "block", padding: "10px 12px", borderRadius: 8, color: "var(--ink, #111827)", textDecoration: "none", fontSize: 14, fontWeight: 500 }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "color-mix(in srgb, var(--ink, #111827) 8%, transparent)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              {COACH_LINK[lang] ?? COACH_LINK.en}
            </Link>
          )}
          {reviewOpen && (
            <Link
              role="menuitem"
              href={href("/review")}
              onClick={() => setOpen(false)}
              style={{ display: "block", padding: "10px 12px", borderRadius: 8, color: "var(--ink, #111827)", textDecoration: "none", fontSize: 14, fontWeight: 600 }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "color-mix(in srgb, var(--ink, #111827) 8%, transparent)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              {lang === "he" ? "בדיקת תוכן" : "Content review"}
            </Link>
          )}
          {/* My school menu item appears only for owners of a Schools
              subscription (schoolId === own uid). The principal lands
              on /schools/manage to manage classrooms + see weekly word
              digests. Gadi (2026-06-29) flagged that this was routing
              to /schools (the marketing landing) which is wrong for an
              owner who clicked "My school" expecting their dashboard.
              Teachers (when we add a teacher seat in V2) would route
              somewhere else. */}
          {schoolId && user.uid === schoolId && (
            <Link
              role="menuitem"
              href={href("/schools/manage")}
              onClick={() => setOpen(false)}
              style={{
                display: "block",
                padding: "10px 12px",
                borderRadius: 8,
                color: "var(--ink, #111827)",
                textDecoration: "none",
                fontSize: 14,
                fontWeight: 500,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "color-mix(in srgb, var(--ink, #111827) 8%, transparent)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              {c.school}
            </Link>
          )}
          {/* Word Sets, curated themed vocabulary for teachers. Shown to
              school owners (schools council 2026-08-05). */}
          {schoolId && user.uid === schoolId && (
            <Link
              role="menuitem"
              href={href("/sets")}
              onClick={() => setOpen(false)}
              style={{
                display: "block",
                padding: "10px 12px",
                borderRadius: 8,
                color: "var(--ink, #111827)",
                textDecoration: "none",
                fontSize: 14,
                fontWeight: 500,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "color-mix(in srgb, var(--ink, #111827) 8%, transparent)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              {WORD_SETS_COPY[lang] ?? WORD_SETS_COPY.en}
            </Link>
          )}
          {/* Invite friends (member-gets-member). Hidden from kids, and from
              registered partners (they earn a commission, so a free-month
              referral would just confuse them — they use Partner area). */}
          {familyRole !== "kid" && !isPartner && (
            <Link
              role="menuitem"
              href={href("/refer")}
              onClick={() => setOpen(false)}
              style={{
                display: "block",
                padding: "10px 12px",
                borderRadius: 8,
                color: "var(--ink, #111827)",
                textDecoration: "none",
                fontSize: 14,
                fontWeight: 500,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "color-mix(in srgb, var(--ink, #111827) 8%, transparent)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              {INVITE_FRIENDS_COPY[lang] ?? INVITE_FRIENDS_COPY.en}
            </Link>
          )}
          {/* Partner area is commercial — never shown to a kid. A user who
              is already a partner is sent to their own dashboard; everyone
              else to the /partners landing (Gadi 2026-08-18). */}
          {/* .gd-buy: the partner program (commission on sales) is not
              offered inside the Play / iOS app (store rules). */}
          {familyRole !== "kid" && (
            <button
              role="menuitem"
              type="button"
              className="gd-buy"
              onClick={async () => {
                setOpen(false);
                router.push(await resolvePartnerArea(user, href));
              }}
              style={{
                display: "block",
                width: "100%",
                textAlign: dir === "rtl" ? "right" : "left",
                padding: "10px 12px",
                borderRadius: 8,
                background: "transparent",
                border: "none",
                cursor: "pointer",
                color: "var(--ink, #111827)",
                fontSize: 14,
                fontWeight: 500,
                fontFamily: "inherit",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "color-mix(in srgb, var(--ink, #111827) 8%, transparent)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              {c.dashboard}
            </button>
          )}
          {/* Dark mode — adults only (kids theme via skins). Toggles the
              global data-theme between light and the teal-black dark. */}
          {familyRole !== "kid" && (
            <>
              <div style={{ borderTop: "1px solid var(--hairline, #F3F4F6)", margin: "4px 0" }} />
              <button
                role="menuitemcheckbox"
                aria-checked={theme === "dark"}
                type="button"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10,
                  width: "100%", padding: "10px 12px", borderRadius: 8, background: "transparent",
                  border: "none", cursor: "pointer", color: "var(--ink, #111827)", fontSize: 14,
                  fontWeight: 500, fontFamily: "inherit",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "color-mix(in srgb, var(--ink, #111827) 8%, transparent)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
              >
                <span>{DARK_LABEL[lang] ?? DARK_LABEL.en}</span>
                <span aria-hidden="true" style={{ position: "relative", width: 38, height: 22, borderRadius: 999, background: theme === "dark" ? "#2DD4BF" : "var(--rule, #D1D5DB)", transition: "background .16s ease", flexShrink: 0 }}>
                  <span style={{ position: "absolute", top: 2, insetInlineStart: theme === "dark" ? 18 : 2, width: 18, height: 18, borderRadius: "50%", background: "#fff", transition: "inset-inline-start .16s ease", boxShadow: "0 1px 2px rgba(0,0,0,.3)" }} />
                </span>
              </button>
              <div style={{ borderTop: "1px solid var(--hairline, #F3F4F6)", margin: "4px 0" }} />
            </>
          )}
          <button
            role="menuitem"
            type="button"
            onClick={onSignOut}
            style={{
              display: "block",
              width: "100%",
              textAlign: dir === "rtl" ? "right" : "left",
              padding: "10px 12px",
              borderRadius: 8,
              background: "transparent",
              border: "none",
              cursor: "pointer",
              color: "var(--ink, #111827)",
              fontSize: 14,
              fontWeight: 500,
              fontFamily: "inherit",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "color-mix(in srgb, var(--ink, #111827) 8%, transparent)")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
          >
            {c.signOut}
          </button>
        </div>
      )}
    </div>
  );
}

/** The menu of a classroom computer (2026-12-13): "בכיתה" and sign out. */
function ClassroomUserMenu({ open, wrapRef, toggleOpen, sideOffset, onSignOut, close, signOutLabel, openLabel }: {
  open: boolean;
  wrapRef: React.RefObject<HTMLDivElement | null>;
  toggleOpen: () => void;
  sideOffset: React.CSSProperties;
  onSignOut: () => void;
  close: () => void;
  signOutLabel: string;
  openLabel: string;
}) {
  const { lang, dir } = useLang();
  const href = useHref();
  const cc = classroomCopy(lang);
  const item: React.CSSProperties = {
    display: "block", width: "100%", textAlign: dir === "rtl" ? "right" : "left", padding: "10px 12px", borderRadius: 8,
    background: "transparent", border: "none", cursor: "pointer", color: "var(--ink, #111827)", fontSize: 14, fontWeight: 500,
    fontFamily: "inherit", textDecoration: "none",
  };
  return (
    <div ref={wrapRef} style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 8 }}>
      <Link href={href(CLASSROOM_HUB_PATH)} className="wb-tier-chip" style={{ padding: "4px 10px", borderRadius: 999, background: "#E0F6F4", color: "#0E7490", fontSize: 12, fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" }}>
        {cc.menuHub}
      </Link>
      <button type="button" className="wb-avatar" aria-label={openLabel} aria-haspopup="menu" aria-expanded={open} onClick={toggleOpen} style={{ border: "none", padding: 0, cursor: "pointer" }}>
        <span aria-hidden>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg>
        </span>
      </button>
      {open && (
        <div role="menu" style={{
          position: "absolute", insetBlockStart: "calc(100% + 8px)", ...sideOffset, minWidth: 180,
          background: "var(--surface, #FFFFFF)", color: "var(--ink, #111827)", border: "1px solid var(--hairline, #E5E7EB)",
          borderRadius: 12, boxShadow: "0 12px 32px rgba(13, 22, 38, 0.10), 0 2px 6px rgba(13, 22, 38, 0.06)", padding: 6, zIndex: 100, direction: dir,
        }}>
          <Link role="menuitem" href={href(CLASSROOM_HUB_PATH)} onClick={close} style={item}>{cc.menuHub}</Link>
          <button role="menuitem" type="button" onClick={onSignOut} style={item}>{signOutLabel}</button>
        </div>
      )}
    </div>
  );
}
