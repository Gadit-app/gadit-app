import type { Metadata } from "next";
import { Suspense } from "react";
import StartClient from "./StartClient";

/**
 * /start — the onboarding from an ad to the trial (Gadi 2026-12-08).
 *
 * A short run of single-question screens for a parent who came from a paid
 * post: a few taps about the children, the matching part of Gadit shown after
 * each answer, one real try of a word page, the child's screen built from the
 * answers, one parent's story, signup, and then the existing /checkout.
 * It is the second destination of the campaign next to /families/landing.
 * Hebrew only for now. noindex: a campaign path, not a search result.
 */
export const metadata: Metadata = {
  title: "Gadit",
  robots: { index: false, follow: false },
};

export default function StartPage() {
  return (
    <Suspense fallback={null}>
      <StartClient />
    </Suspense>
  );
}
