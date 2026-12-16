"use client";
import { ttqTrack } from "@/lib/tiktok-pixel";
import { bandOfMember, type Band } from "./grade-bands";
import { AudienceQuestion } from "@/components/AudienceQuestion";
import { isIndividualPriceId } from "@/lib/individual-prices";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  getAdditionalUserInfo,
  signInWithCredential,
  OAuthProvider,
  updateProfile,
} from "firebase/auth";
import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
// Firestore is imported on demand, only once someone is signed in (2026-10-31):
// visitors who never sign in never download the 166KB database SDK.
type FirestoreMod = typeof import("firebase/firestore");
// Through lib/firebase first, so local emulator runs keep connecting the database there.
const loadFirestore = () => import("./firebase").then(() => import("firebase/firestore"));
import { track } from "@/lib/track";
import { hasAffonsoReferral, ensureAffonsoPixel } from "@/lib/affonso";
import { isBlockedSignupEmail } from "@/lib/signup-guard";
import { nativeAuthAvailable, requestNativeAuth, type NativeAuthProvider } from "@/lib/native-auth";
import { isIosApp } from "@/lib/native-app";
import { installSessionBlackbox, blackboxOnAuth, noteSignOutReason } from "@/lib/session-blackbox";
import { isClassroomUid } from "@/lib/classroom-account";

function getFirebaseAuth() {
  const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };
  const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  const auth = getAuth(app);
  // Sessions that end on their own are recorded (2026-11-23). Once per page.
  installSessionBlackbox(auth);
  return auth;
}

function getFirebaseDb(getFirestore: FirestoreMod["getFirestore"]) {
  const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };
  const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  return getFirestore(app);
}

export type UserPlan = "basic" | "clear" | "deep";

/**
 * Optional callback fired after a successful login/signup, with the
 * freshly authenticated user. Used by surfaces that triggered the
 * login wall but want to *continue* their flow afterward — e.g., a
 * pricing tier CTA that needs to call /api/create-checkout once the
 * user has an ID token. Without this, the user signs in and is
 * stranded back on the source page wondering what to do next.
 */
export type AuthAction = (user: User) => void | Promise<void>;

/** Hint to the LoginModal about whether to open in "sign in" or
 *  "create account" mode. Pricing CTAs hint "signup" because most
 *  people clicking them are new; the search wall hints "signin" or
 *  leaves it default since we don't know either way. */
export type AuthMode = "signin" | "signup";

interface PromptLoginOpts {
  reason?: string;
  mode?: AuthMode;
  /** Run after successful auth. If the user is *already* signed in
   *  when promptLogin is called, the modal is skipped and the action
   *  runs immediately — which is exactly what we want for "Subscribe"
   *  buttons clicked by an already-signed-in visitor. */
  onSuccess?: AuthAction;
  /** Where onSuccess leads (e.g. the checkout URL). A Google sign-in that
   *  falls back to the full-page redirect reloads the page and loses
   *  onSuccess; this URL is kept in sessionStorage across the redirect and
   *  opened on return, so a signup never strands short of checkout
   *  (Gadi 2026-10-08). */
  resumeUrl?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  plan: UserPlan;
  /** False until the plan has actually been resolved for the current user
   *  (or immediately true when anonymous). Gate paid features on this, not on
   *  `loading`, to avoid a paid-feature flash for subscribers. */
  planReady: boolean;
  /** True while the subscription is past_due but still inside the 7-day grace
   *  window (paid access is retained; the banner nudges them to update the card). */
  pastDue: boolean;
  graceUntil: number | null;
  /** Owner of a Family subscription has this set to their own uid.
   *  Paired members (kids + secondary parents) have it set to the
   *  family owner's uid. null means no Family membership at all. */
  familyId: string | null;
  /** Owner of a Schools subscription has this set to their own uid.
   *  Schools doesn't pair students — kids reach their classroom via
   *  a code at /c/<CODE> without authenticating — so this is set on
   *  the principal/coordinator account only. null = no Schools sub. */
  schoolId: string | null;
  /** Family membership role for paired members: "kid" or "parent"
   *  (secondary parents). null for the billing owner and for anyone
   *  who is not a paired family member. Kids get a stripped-down,
   *  commerce-free UI (nav + route guard). */
  familyRole: "kid" | "parent" | null;
  /** The child-facing tools (Kids Mode, dictation practice) belong to
   *  Family (Gadi 2026-10-06): true for a family, a school, and anyone on the
   *  older Clear/Deep plans (they keep what they had). False for the
   *  Individual plan and for free accounts. */
  kidsAccess: boolean;
  /** On the Individual plan (Gadi 2026-10-06), shown as "Individual". */
  isIndividual: boolean;
  /** The school's classroom account on an approved computer (uid "class-...",
   *  2026-12-13): the school's Gadit without anything family or commercial. */
  classroom: boolean;
  /** A game tester (Gadi 2026-11-02: Osher and Din): sees games before
   *  everyone else and a feedback button inside them. users/{uid}.tester. */
  tester: boolean;
  /** Sees the Bagrut literature prep before it opens (users/{uid}.bagrut, Gadi 2026-12-16). */
  bagrut: boolean;
  /** For a paired KID: their picked illustrated avatar id + uploaded photo,
   *  read from their own member doc so their identity (the topbar avatar,
   *  etc.) shows the character they chose. null for everyone else. */
  avatarId: string | null;
  avatarPhotoUrl: string | null;
  /** A paired kid's own name (their member doc), shown next to the topbar
   *  avatar so a parent switching profiles sees whose profile is open
   *  (Gadi 2026-11-02). null for everyone else. */
  memberName: string | null;
  /** A paired kid's age from their member doc (optional, set when the
   *  parent added them), for age defaults such as niqqud on for grades 1-2
   *  (Gadi 2026-11-11). null when unknown or not a kid. */
  memberAge: number | null;
  /** A paired kid's games band (grade-bands.ts): the level a parent set, else
   *  the grade, else the age. null when unknown or not a kid. */
  memberBand: Band | null;
  signInWithGoogle: () => Promise<void>;
  /** Sign in with Apple through the iOS app's native sheet. Only offered
   *  inside the iOS app (lib/native-auth.ts nativeAuthAvailable("apple")). */
  signInWithApple: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string, lang?: string) => Promise<void>;
  logout: () => Promise<void>;
  showLoginModal: boolean;
  setShowLoginModal: (v: boolean) => void;
  loginReason: string;
  /** Initial mode the LoginModal should open in. The modal itself
   *  still lets the user toggle. */
  loginMode: AuthMode;
  /** Open the login modal, or, if the user is already signed in,
   *  skip the modal and run `opts.onSuccess` directly. The string
   *  shorthand is preserved for the existing "just open it" callers. */
  promptLogin: (opts?: PromptLoginOpts | string) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

// Per-uid cache of the last-known plan/role, so a RETURNING user's plan-driven
// UI (kid skin, family/school layout) paints correctly on the very first frame
// after auth resolves, instead of flashing the "basic"/adult default while the
// Firestore snapshot is in flight (Gadi 2026-08-27). Keyed by uid so it never
// leaks across users on a shared device. Used ONLY to seed the cosmetic values;
// `planReady` still waits for the authoritative snapshot, so redirects and paid
// gates never act on a possibly-stale cache.
type AuthCache = {
  plan: UserPlan;
  familyId: string | null;
  schoolId: string | null;
  familyRole: "kid" | "parent" | null;
};
const AUTH_CACHE_PREFIX = "gadit-auth-cache:";
function readAuthCache(uid: string): AuthCache | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTH_CACHE_PREFIX + uid);
    return raw ? (JSON.parse(raw) as AuthCache) : null;
  } catch {
    return null;
  }
}
function writeAuthCache(uid: string, c: AuthCache): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUTH_CACHE_PREFIX + uid, JSON.stringify(c));
  } catch {
    /* ignore quota / private-mode errors */
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [plan, setPlan] = useState<UserPlan>("basic");
  // True once the plan has actually been resolved (first Firestore snapshot for
  // a signed-in user, or immediately for an anonymous visitor). `loading` only
  // covers Firebase AUTH, so without this a paid user briefly reads as "basic"
  // between auth-ready and plan-snapshot — which flashes paid-feature gates.
  const [planReady, setPlanReady] = useState(false);
  const [pastDue, setPastDue] = useState(false);
  const [graceUntil, setGraceUntil] = useState<number | null>(null);
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [schoolId, setSchoolId] = useState<string | null>(null);
  const [familyRole, setFamilyRole] = useState<"kid" | "parent" | null>(null);
  const [priceId, setPriceId] = useState<string | null>(null);
  const [tester, setTester] = useState(false);
  const [bagrut, setBagrut] = useState(false);
  const [avatarId, setAvatarId] = useState<string | null>(null);
  const [avatarPhotoUrl, setAvatarPhotoUrl] = useState<string | null>(null);
  const [memberName, setMemberName] = useState<string | null>(null);
  const [memberAge, setMemberAge] = useState<number | null>(null);
  const [memberBand, setMemberBand] = useState<Band | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginReason, setLoginReason] = useState("");
  const [loginMode, setLoginMode] = useState<AuthMode>("signin");
  // A non-blocking welcome banner shown briefly after a brand-new
  // signup. Real users (Eyal, June 2026) finished the signup form and
  // weren't sure anything had happened — the login modal closed
  // silently and the page didn't change. A 5-second confirmation pill
  // at the top of the viewport fills that gap without adding a new
  // navigation step.
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  function showWelcome() {
    setWelcomeOpen(true);
    setTimeout(() => setWelcomeOpen(false), 6000);
  }
  // "Who is Gadit for?" after a brand-new sign-up (Gadi 2026-10-06). Not
  // when the sign-up was a step on the way to something (a checkout, a
  // saved word): that flow continues untouched and gets the welcome pill.
  const [audienceFor, setAudienceFor] = useState<User | null>(null);
  function afterNewSignup(u: User, hadPending: boolean) {
    if (hadPending) showWelcome();
    else setAudienceFor(u);
  }
  const hadPendingRef = useRef(false);
  // Pending action runs once after the next successful auth event.
  // Stored in a ref so React state churn during the auth flow doesn't
  // race the firing condition.
  const pendingActionRef = useRef<AuthAction | null>(null);
  const pendingResumeRef = useRef<string | null>(null);

  // Capture UTM params on first page load — feeds /admin/campaigns
  // attribution. First-touch attribution policy lives inside captureUtm:
  // a fresh UTM-bearing visit only overwrites a stored value after the
  // previous one has expired (30 days).
  useEffect(() => {
    // Async-import keeps the helper out of the auth bundle for users
    // who arrive without any UTM params (the common case).
    void import("./utm").then((m) => { m.captureUtmFromUrl(); m.captureVisit(); });
  }, []);
  // The page a signup happens on (shown in the signup email, Gadi 2026-11-03).
  const routePath = usePathname();
  useEffect(() => {
    void import("./utm").then((m) => m.noteCurrentPage());
  }, [routePath]);

  useEffect(() => {
    const auth = getFirebaseAuth();
    // Complete a Google sign-in that used the full-page redirect flow
    // (PWAs / popup fallback). Returns null on an ordinary load.
    getRedirectResult(auth)
      .then((cred) => { if (cred) postGoogleSignIn(cred); })
      .catch((err) => { console.warn("getRedirectResult failed:", err); });
    const unsub = onAuthStateChanged(auth, (u) => {
      // A session that ended without "התנתקו" goes to the black box.
      blackboxOnAuth(u);
      // Mark the plan unresolved IN THE SAME BATCH as the user appearing.
      // Otherwise the first render with a signed-in user still carries the
      // anonymous planReady=true + plan="basic", and child pages' gates (their
      // effects run before this provider's plan effect) bounce a paying user
      // to /pricing, or a kid home, on a direct load of /notebook or /play.
      // Found 2026-09-28 while capturing demo screens.
      if (u) setPlanReady(false);
      setUser(u);
      setLoading(false);
      // Inside the Play app (Android), tell the server once per app session
      // that this person uses the app: nothing can be bought there, so they
      // get one upgrade email (Gadi 2026-10-06). Covers people who signed in
      // long ago, not only fresh sign-ins.
      // Never for the iOS app (Apple App Review 3.1.3: information from the
      // app may not be used to steer that person to buy outside it).
      try {
        if (u && !isIosApp() && sessionStorage.getItem("gadit_play_tab") === "1" && sessionStorage.getItem("gadit_play_marked") !== "1") {
          sessionStorage.setItem("gadit_play_marked", "1");
          void notifySignupSafely(u);
        }
      } catch { /* storage blocked */ }
      // Fire any queued post-auth action exactly once. Captured into a
      // local first so a re-entrant promptLogin during the action
      // can't loop.
      if (u && pendingActionRef.current) {
        const action = pendingActionRef.current;
        pendingActionRef.current = null;
        Promise.resolve(action(u)).catch((err) => {
          console.error("Pending auth action failed:", err);
        });
      } else if (u) {
        try {
          const saved = sessionStorage.getItem("gadit_resume");
          if (saved) {
            sessionStorage.removeItem("gadit_resume");
            const { url, at } = JSON.parse(saved) as { url?: string; at?: number };
            if (url && url.startsWith("/") && at && Date.now() - at < 15 * 60 * 1000) window.location.href = url;
          }
        } catch { /* storage blocked */ }
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to user's plan changes in Firestore (security rules must allow reading own doc)
  useEffect(() => {
    if (!user) {
      setPlan("basic");
      setFamilyId(null);
      setSchoolId(null);
      setFamilyRole(null);
      setPastDue(false);
      setGraceUntil(null);
      setPlanReady(true); // anonymous: nothing to resolve, "basic" is final
      return;
    }
    setPlanReady(false); // a user just appeared — the plan is not resolved yet
    // Seed the COSMETIC values from the per-uid cache so the first frame paints
    // the right skin/tier instead of the default. planReady stays false: the
    // redirect guards and paid gates still wait for the authoritative snapshot,
    // so a stale cache can never cause a wrong redirect.
    const cached = readAuthCache(user.uid);
    if (cached) {
      setPlan(cached.plan);
      setFamilyId(cached.familyId);
      setSchoolId(cached.schoolId);
      setFamilyRole(cached.familyRole);
    }
    let unsub: (() => void) | undefined;
    let cancelled = false;
    void loadFirestore().then(({ getFirestore, doc, onSnapshot }) => {
    if (cancelled) return;
    const db = getFirebaseDb(getFirestore);
    unsub = onSnapshot(
      doc(db, "users", user.uid),
      (snap) => {
        const data = snap.data();
        const p = (data?.plan as UserPlan) || "basic";
        const famId = (data?.familyId as string) ?? null;
        const schId = (data?.schoolId as string) ?? null;
        const frRaw = data?.familyRole;
        const fr = frRaw === "kid" || frRaw === "parent" ? frRaw : null;
        const subStatus = (data?.subscriptionStatus as string) ?? null;
        const grace = typeof data?.graceUntil === "number" ? data.graceUntil : null;
        setPlan(p);
        setFamilyId(famId);
        setSchoolId(schId);
        setFamilyRole(fr);
        setPriceId((data?.priceId as string) ?? null);
        setTester(data?.tester === true);
        setBagrut(data?.bagrut === true);
        setPastDue(subStatus === "past_due");
        setGraceUntil(grace);
        setPlanReady(true);
        writeAuthCache(user.uid, { plan: p, familyId: famId, schoolId: schId, familyRole: fr });
      },
      () => {
        // If we can't read (e.g. security rules block it), default to basic.
        // familyRole stays null → treated as an adult, never a kid, so a
        // read failure can never lock a grown-up out of commercial pages.
        setPlan("basic");
        setFamilyId(null);
        setSchoolId(null);
        setFamilyRole(null);
        setPastDue(false);
        setGraceUntil(null);
        setPlanReady(true);
      }
    );
    });
    return () => { cancelled = true; if (unsub) unsub(); };
  }, [user]);

  // Kids Mode turns ON on every entry into a child's profile, and back to
  // the grown-up's own setting when they return (Gadi 2026-10-04). Waits for
  // the authoritative role so a loading frame is never read as "not a kid".
  useEffect(() => {
    if (!user || !planReady) return;
    const isKid = familyRole === "kid";
    void import("./use-kids-mode").then((m) => m.syncKidsModeForProfile(user.uid, isKid));
  }, [user, planReady, familyRole]);

  // A kid's own avatar (picked character / photo) lives on their member doc.
  // Rules let a kid read ONLY their own member (token.memberId), so we read
  // families/{familyId}/members/{memberId} directly and expose the avatar so
  // the kid's identity in the topbar shows the character they chose.
  useEffect(() => {
    if (!user || familyRole !== "kid" || !familyId) {
      setAvatarId(null);
      setAvatarPhotoUrl(null);
      setMemberName(null);
      setMemberAge(null);
      setMemberBand(null);
      return;
    }
    let unsub: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      try {
        const res = await user.getIdTokenResult();
        const memberId = res.claims?.memberId as string | undefined;
        if (!memberId || cancelled) return;
        const { getFirestore, doc, onSnapshot } = await loadFirestore();
        if (cancelled) return;
        const db = getFirebaseDb(getFirestore);
        unsub = onSnapshot(
          doc(db, "families", familyId, "members", memberId),
          (snap) => {
            const d = snap.data();
            setAvatarId((d?.avatarId as string) ?? null);
            setAvatarPhotoUrl((d?.avatarPhotoUrl as string) ?? null);
            setMemberName((d?.name as string) ?? null);
            const age = Number(d?.age);
            setMemberAge(Number.isFinite(age) && age > 0 ? age : null);
            setMemberBand(bandOfMember(d));
          },
          () => { setAvatarId(null); setAvatarPhotoUrl(null); setMemberName(null); setMemberAge(null); setMemberBand(null); },
        );
      } catch {
        /* nice-to-have */
      }
    })();
    return () => { cancelled = true; if (unsub) unsub(); };
  }, [user, familyRole, familyId]);

  // Ping the server to email Gadi about a new signup. Server-side
  // dedupe via notifiedSignup flag means duplicate calls are harmless;
  // we just need to fire it after any auth event that could be a first
  // signup. Fire-and-forget — email delivery must never block the UI.
  //
  // Also passes through any UTM params we captured on landing — the
  // server attaches them to /users/{uid} so /admin/campaigns can
  // attribute the signup to its source.
  async function notifySignupSafely(u: User) {
    try {
      const token = await u.getIdToken();
      const { getStoredUtms, clearStoredUtms, getVisitInfo } = await import("./utm");
      const utm = getStoredUtms();
      const visit = getVisitInfo();
      // Current UI language from the gadit-lang cookie (set by lang-context)
      // so the server can persist it and send every email / alert in the
      // user's own language, not English.
      const langMatch =
        typeof document !== "undefined" ? document.cookie.match(/(?:^|;\s*)gadit-lang=([^;]+)/) : null;
      const lang = langMatch ? decodeURIComponent(langMatch[1]) : undefined;
      const payload: Record<string, unknown> = {};
      if (utm) payload.utm = utm;
      if (visit) payload.visit = visit;
      if (lang) payload.lang = lang;
      // Android Play app only: the iOS app never triggers the upgrade email.
      try { if (!isIosApp() && sessionStorage.getItem("gadit_play_tab") === "1") payload.play = true; } catch { /* storage blocked */ }
      // GA client id, so the first real payment (sent server-side from the
      // Stripe webhook) joins this visitor's GA journey.
      const { gaClientId } = await import("./ga");
      const gaCid = gaClientId();
      if (gaCid) payload.gaClientId = gaCid;
      await fetch("/api/notify-signup", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      // Clear after a successful attribution — second signup on the
      // same device should re-capture from the next campaign click.
      if (utm) clearStoredUtms();
    } catch (err) {
      console.warn("notify-signup failed (non-blocking):", err);
    }
  }

  // Affonso affiliate attribution — RESTORED 2026-08-05. Runs alongside
  // the in-house partner program: this pairs an Affonso ?ref cookie with
  // the brand-new user so a future Stripe sale is credited to the Affonso
  // marketplace affiliate who referred them. In-house partners are tracked
  // separately by RefCapture, and the two never collide (each ignores the
  // other's codes), so a signup is never double-attributed.
  //
  // Retry loop covers the pixel's afterInteractive load not being ready
  // when auth resolves. Best-effort, never blocks UX. Only fires for
  // genuinely-new users (returning logins would create duplicate leads).
  function trackAffonsoSignup(u: User) {
    if (typeof window === "undefined") return;
    // Only a visitor who came through an Affonso affiliate link carries this
    // cookie. Everyone else: nothing is loaded and nothing is sent (Gadi 10/11).
    if (!hasAffonsoReferral()) return;
    ensureAffonsoPixel();
    type AffonsoApi = {
      signup: (
        data: { email?: string; externalUserId?: string; name?: string },
      ) => void;
    };
    const fire = (attempt: number): void => {
      const Affonso = (window as Window & { Affonso?: AffonsoApi }).Affonso;
      if (Affonso?.signup) {
        try {
          Affonso.signup({
            email: u.email ?? undefined,
            externalUserId: u.uid,
            name: u.displayName ?? undefined,
          });
        } catch (err) {
          console.warn("Affonso.signup failed (non-blocking):", err);
        }
        return;
      }
      if (attempt >= 10) return;
      window.setTimeout(() => fire(attempt + 1), 500);
    };
    fire(0);
  }

  // Post-sign-in side effects, shared by the popup path and the redirect
  // path (getRedirectResult on load). isNewUser disambiguates first-time
  // signup from a returning login so we only notify/track/welcome once.
  function postGoogleSignIn(cred: import("firebase/auth").UserCredential, method: "google" | "apple" = "google") {
    const extra = getAdditionalUserInfo(cred);
    if (extra?.isNewUser) {
      void notifySignupSafely(cred.user);
      trackAffonsoSignup(cred.user);
      track("signup_completed", { method });
      ttqTrack("CompleteRegistration", { content_name: "gadit_signup" }, `reg_${cred.user.uid}`);
      afterNewSignup(cred.user, hadPendingRef.current);
    }
    setShowLoginModal(false);
  }

  function saveResume() {
    if (!pendingResumeRef.current) return;
    try {
      sessionStorage.setItem("gadit_resume", JSON.stringify({ url: pendingResumeRef.current, at: Date.now() }));
    } catch { /* storage blocked */ }
  }

  // iOS app (App Review 4.8; Google refuses OAuth inside a WebView): the
  // shell runs the system Apple / Google sheet and hands back ID tokens, and
  // we sign in to Firebase with them. Same Firebase user as on the web for the
  // same Google account, and the same post-sign-in logic as the popup path.
  async function signInWithNative(provider: NativeAuthProvider) {
    hadPendingRef.current = !!pendingActionRef.current;
    const r = await requestNativeAuth(provider);
    const credential =
      provider === "apple"
        ? new OAuthProvider("apple.com").credential({ idToken: r.idToken, rawNonce: r.rawNonce })
        : GoogleAuthProvider.credential(r.idToken, r.accessToken ?? null);
    const cred = await signInWithCredential(getFirebaseAuth(), credential);
    // Apple gives the name only on the very first sign-in, and never in the
    // ID token: keep it as the display name when there is none yet (before
    // the signup notify, so the welcome email can greet them by name).
    const name = r.fullName?.trim();
    if (provider === "apple" && name && !cred.user.displayName?.trim()) {
      try {
        await updateProfile(cred.user, { displayName: name });
      } catch { /* nice-to-have */ }
    }
    postGoogleSignIn(cred, provider);
  }

  async function signInWithApple() {
    await signInWithNative("apple");
  }

  async function signInWithGoogle() {
    if (nativeAuthAvailable("google")) {
      await signInWithNative("google");
      return;
    }
    const auth = getFirebaseAuth();
    const provider = new GoogleAuthProvider();
    // Popups don't work in an installed PWA (standalone display mode): the
    // popup can't open or postMessage back, so signInWithPopup throws and
    // the user sees "Could not sign in with Google" (Gadi 2026-08-11 on
    // his phone). In standalone, go straight to a full-page redirect;
    // getRedirectResult (in the auth-init effect) completes it on return.
    const standalone =
      typeof window !== "undefined" &&
      ((window.matchMedia?.("(display-mode: standalone)")?.matches ?? false) ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true);
    if (standalone) {
      saveResume();
      await signInWithRedirect(auth, provider);
      return;
    }
    try {
      hadPendingRef.current = !!pendingActionRef.current;
      const cred = await signInWithPopup(auth, provider);
      postGoogleSignIn(cred);
    } catch (e) {
      const code = (e as { code?: string })?.code ?? "";
      // Any popup/environment failure → fall back to the redirect flow.
      if (
        code === "auth/popup-blocked" ||
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request" ||
        code === "auth/operation-not-supported-in-this-environment" ||
        code === "auth/internal-error"
      ) {
        saveResume();
        await signInWithRedirect(auth, provider);
        return;
      }
      throw e;
    }
  }

  async function signInWithEmail(email: string, password: string) {
    const auth = getFirebaseAuth();
    await signInWithEmailAndPassword(auth, email, password);
    setShowLoginModal(false);
  }

  async function signUpWithEmail(email: string, password: string) {
    // Refuse throwaway / relay domains used by signup bots (duck.com alias
    // spam, Gadi 2026-09). Thrown before Firebase so no account is created.
    if (isBlockedSignupEmail(email)) {
      throw new Error("auth/blocked-signup-domain");
    }
    const auth = getFirebaseAuth();
    const hadPending = !!pendingActionRef.current;
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    // Fire-and-forget the verification email. We don't block sign-up
    // on it succeeding — the network call is unreliable and we'd
    // rather let the user in and surface the verification UX
    // separately. They can use the site (search, save, etc.) while
    // unverified; checkout is what's gated, enforced server-side.
    sendEmailVerification(cred.user).catch((err) => {
      console.warn("sendEmailVerification failed (non-blocking):", err);
    });
    void notifySignupSafely(cred.user);
    trackAffonsoSignup(cred.user);
    track("signup_completed", { method: "email" });
    ttqTrack("CompleteRegistration", { content_name: "gadit_signup" }, `reg_${cred.user.uid}`);
    setShowLoginModal(false);
    afterNewSignup(cred.user, hadPending);
  }

  async function sendPasswordReset(email: string, lang?: string) {
    const auth = getFirebaseAuth();
    // The reset email and its page come in the visitor's language, not
    // English (Gadi 2026-10-10).
    if (lang) auth.languageCode = lang;
    // Firebase sends the reset email to whatever address we pass —
    // even one that's not registered, with NO error (intentional
    // anti-enumeration default). Caller gets a generic "if an account
    // exists with this email, a reset link is on the way" message.
    await sendPasswordResetEmail(auth, email);
  }

  async function logout() {
    const auth = getFirebaseAuth();
    noteSignOutReason("user");
    await signOut(auth);
  }

  function promptLogin(opts?: PromptLoginOpts | string) {
    const normalized: PromptLoginOpts =
      typeof opts === "string" ? { reason: opts } : opts ?? {};
    const { reason = "", mode = "signin", onSuccess, resumeUrl } = normalized;

    // If the user is already signed in, skip the modal and run the
    // action immediately — opening a login wall to a signed-in user
    // is a confusing dead-end (they'd have nothing to do with it).
    if (user && onSuccess) {
      Promise.resolve(onSuccess(user)).catch((err) => {
        console.error("Auth action (already signed in) failed:", err);
      });
      return;
    }

    pendingActionRef.current = onSuccess ?? null;
    pendingResumeRef.current = resumeUrl ?? null;
    setLoginReason(reason);
    setLoginMode(mode);
    setShowLoginModal(true);
    // Funnel event: the login/signup modal actually opened (signed-in
    // users short-circuit above and never see it). reason is capped so
    // long localized strings don't blow up the analytics property.
    track("signup_started", { mode, reason: reason.slice(0, 40) });
  }

  // The classroom account has no Kids Mode, child profiles or family tools.
  const classroom = !!user && isClassroomUid(user.uid);
  const kidsAccess = !classroom && (!!familyId || !!schoolId || ((plan === "clear" || plan === "deep") && !isIndividualPriceId(priceId)));
  // Close the Kids Mode gate only once the plan is known, for a signed-in
  // account without the Family tools (dynamic import, same as the profile
  // sync above, to keep the hook module out of this one's import graph).
  useEffect(() => {
    const closed = !!user && planReady && !kidsAccess;
    void import("./use-kids-mode").then((m) => m.setKidsModeGate(closed));
  }, [user, planReady, kidsAccess]);

  return (
    <AuthContext.Provider value={{
      user, loading, plan, planReady, pastDue, graceUntil, familyId, schoolId, familyRole, avatarId, avatarPhotoUrl, memberName, memberAge, memberBand,
      kidsAccess,
      isIndividual: !familyId && !schoolId && isIndividualPriceId(priceId),
      classroom,
      tester,
      bagrut,
      signInWithGoogle, signInWithApple, signInWithEmail, signUpWithEmail, sendPasswordReset, logout,
      showLoginModal, setShowLoginModal,
      loginReason, loginMode, promptLogin,
    }}>
      {children}
      {welcomeOpen && (
        <SignupWelcomeToast onClose={() => setWelcomeOpen(false)} />
      )}
      {audienceFor && (
        <AudienceQuestion user={audienceFor} onDone={() => { setAudienceFor(null); showWelcome(); }} />
      )}
    </AuthContext.Provider>
  );
}

/**
 * Floating "Welcome to Gadit!" pill rendered briefly after a brand-new
 * signup. Pinned to the top-centre of the viewport so it lands inside
 * the user's existing focus area (right where the login modal just
 * closed). Auto-dismisses after 6 seconds; the close button lets a
 * user dismiss it sooner if they want to jump straight into searching.
 */
function SignupWelcomeToast({ onClose }: { onClose: () => void }) {
  // Read the UI language and the just-signed-up display name (if
  // Firebase populated it, e.g. via Google) so we can personalise
  // the greeting without leaking name pieces from elsewhere.
  // useLang lives in a different module — we import lazily to avoid
  // a circular dependency on the lang provider mounting before auth.
  // The strings come from the existing v2 table.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { useLang } = require("@/lib/lang-context") as typeof import("@/lib/lang-context");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { v2 } = require("@/lib/i18n-v2") as typeof import("@/lib/i18n-v2");
  const { lang, dir } = useLang();
  return (
    <div className="wb-welcome-toast" role="status" aria-live="polite" dir={dir}>
      <span className="wb-welcome-toast-icon">🎉</span>
      <div className="wb-welcome-toast-text">
        <strong>{v2(lang, "signupWelcomeTitle")}</strong>
        <span>{v2(lang, "signupWelcomeBody")}</span>
      </div>
      <button
        type="button"
        className="wb-welcome-toast-close"
        aria-label={v2(lang, "loginCloseAria")}
        onClick={onClose}
      >
        ×
      </button>
    </div>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
