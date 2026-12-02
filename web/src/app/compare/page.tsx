import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

/**
 * /compare: RETIRED (Gadi 2026-10-19), the compare-words tool is no longer
 * part of Gadit. Old links land on the home page, language prefix kept.
 */
const PAGE_META: Metadata = {
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default async function Page() {
  const h = await headers();
  const lang = h.get("x-gadit-lang");
  redirect(lang && lang !== "en" ? `/${lang}` : "/");
}
