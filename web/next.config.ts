import type { NextConfig } from "next";
import path from "node:path";
import fs from "node:fs";

// Key words by subject in German (/subjects, 2026-10-26): its two data files
// are optional. The page offers German only when both exist at build time,
// and the API reads them from disk (traced into its function below).
const SUBJECTS_DE = ["src/lib/curriculum-catalog-de.json", "src/lib/curriculum-sets-de.json"]
  .every((f) => fs.existsSync(path.join(process.cwd(), f)));

/**
 * First-party Affonso proxy.
 *
 * Without this, the Affonso pixel and embedded dashboard load from
 * `cdn.affonso.io` / `affonso.io`, which are on the block lists of
 * uBlock Origin, Brave Shields, Safari Private Browsing and the
 * standard Firefox Tracking Protection. Affiliates lose referral
 * attribution and the embedded dashboard fails to render for any
 * visitor with default privacy settings.
 *
 * Routing every Affonso request through gadit.app makes the browser
 * see only first-party traffic, so blockers don't fire. Setup per
 * https://affonso.io/help/installation-guides/overview/first-party-delivery
 *
 * Reserved path prefix: /r/  (must not collide with any app route).
 * The Affonso pixel's `data-api-base="/r"` attribute (set in
 * layout.tsx) tells the script to call /r/track and /r/signups,
 * matching the rewrites below.
 */
const AFFONSO_REWRITES = [
  // Pixel script + its psl dependency.
  { source: "/r/pixel.js",   destination: "https://cdn.affonso.io/js/pixel.min.js" },
  { source: "/r/psl.min.js", destination: "https://cdn.affonso.io/js/psl.min.js" },
  // Tracking API endpoints the pixel calls.
  { source: "/r/track",   destination: "https://api.affonso.io/v1/track" },
  { source: "/r/signups", destination: "https://api.affonso.io/v1/signups" },
  // Embedded dashboard iframe and anything Affonso fetches under it.
  { source: "/r/embed/:path*", destination: "https://affonso.io/embed/:path*" },
];

/**
 * Firebase Auth same-origin proxy.
 *
 * Firebase's default authDomain is `gadit-app.firebaseapp.com`, a
 * DIFFERENT origin from www.gadit.app. Google sign-in via redirect then
 * bounces through firebaseapp.com, which breaks in two ways: (1) browsers
 * blocking third-party cookies, and (2) once the Android TWA is installed
 * and verifies gadit.app, Android hijacks the OAuth return to www.gadit.app
 * into the app, so sign-in fails both inside the TWA and in mobile Chrome
 * while the TWA is installed (Gadi confirmed 2026-08-15: uninstalling the
 * TWA fixed web login).
 *
 * These rewrites serve Firebase's auth handler from www.gadit.app itself
 * (same origin), per Firebase's "authenticate with a custom domain" guide.
 * They are INERT until NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN is flipped to
 * www.gadit.app — with the default firebaseapp.com authDomain nothing calls
 * www.gadit.app/__/auth, so adding them changes no current behaviour.
 * Activation (env flip) must be tested carefully: desktop first, then TWA.
 */
const FIREBASE_AUTH_REWRITES = [
  { source: "/__/auth/:path*", destination: "https://gadit-app.firebaseapp.com/__/auth/:path*" },
  { source: "/__/firebase/:path*", destination: "https://gadit-app.firebaseapp.com/__/firebase/:path*" },
];

const nextConfig: NextConfig = {
  turbopack: {
    root: path.resolve(process.cwd(), ".."),
  },
  // Build id baked into the client bundle so the running app can tell when
  // a newer deploy exists and reload itself (see AutoUpdater + /api/version).
  // On Vercel this is the commit SHA, unique per deploy.
  env: {
    NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA || "dev",
    // A LOCAL production preview against the emulators (Gemara phase B) only.
    // Always inlined ("0" unless the build sets it to "1"), so a normal build
    // drops the emulator code in lib/firebase.ts completely.
    NEXT_PUBLIC_GADIT_LOCAL_PREVIEW: process.env.NEXT_PUBLIC_GADIT_LOCAL_PREVIEW === "1" ? "1" : "0",
    NEXT_PUBLIC_SUBJECTS_DE: SUBJECTS_DE ? "1" : "0",
  },
  outputFileTracingIncludes: {
    "/api/subjects": ["./src/lib/curriculum-catalog-de.json", "./src/lib/curriculum-sets-de.json"],
    // The games in every UI language (2026-12-24): The Impostor Words' word sets
    // (lib/invaders/sets.ts) and the journey's starter words (lib/journey/starter-words.ts),
    // read from disk by these routes.
    "/api/invaders": ["./public/play-content/*/invaders.json"],
    "/api/admin/invaders-pics": ["./public/play-content/*/invaders.json"],
    "/api/journey": ["./public/play-content/*/play-words.json", "./public/play-content/*/level-words.json"],
    // The words of the grade in every UI language beyond he/en (lib/journey/grade-words.ts).
    "/api/play/level-words": ["./public/play-content/*/level-words.json"],
  },
  // The review addresses of the new landing pages became the real pages
  // (Gadi 2026-10-07): keep any shared review link working.
  async redirects() {
    return [
      { source: "/:lang/individuals/landing-new", destination: "/:lang/individuals", permanent: true },
      { source: "/individuals/landing-new", destination: "/individuals", permanent: true },
      { source: "/:lang/schools/landing-new", destination: "/:lang/schools", permanent: true },
      { source: "/schools/landing-new", destination: "/schools", permanent: true },
      // Dictation became Homework (Gadi 2026-10-12): the address says so too.
      { source: "/:lang/spell", destination: "/:lang/homework", permanent: true },
      { source: "/spell", destination: "/homework", permanent: true },
    ];
  },
  // The session bridge is framed by the other host of the pair (SessionBridge
  // runs both ways since 2026-10-11) and never indexed.
  async headers() {
    return [
      {
        source: "/auth/bridge",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors https://gadit.app https://www.gadit.app" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      // The product decks are shared by hand, not search pages: in Google
      // they competed with the landing pages they describe (Gadi 2026-11-17,
      // SEO audit). Links in them are still followed.
      {
        source: "/decks/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
  async rewrites() {
    return [...AFFONSO_REWRITES, ...FIREBASE_AUTH_REWRITES];
  },
};

export default nextConfig;
