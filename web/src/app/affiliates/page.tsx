import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

/**
 * /affiliates — RETIRED, forwards to /partners.
 *
 * The old Affonso-hosted affiliate marketing page. Superseded by the
 * in-house partner program marketing page at /partners. Keeps the
 * language prefix so /he/affiliates lands on /he/partners.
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
  const prefix = lang && lang !== "en" ? `/${lang}` : "";
  redirect(`${prefix}/partners`);
}
