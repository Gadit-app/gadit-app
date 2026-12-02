import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { ReviewClient } from "./ReviewClient";

/**
 * /review — the expert's content review (Gemara pilot, 2026-10-15).
 * Open only to an account with an open review grant; everyone else sees
 * that there is nothing here. Not indexed.
 */
const PAGE_META: Metadata = {
  title: "בדיקת תוכן, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default function ReviewRoute() {
  return <ReviewClient />;
}
