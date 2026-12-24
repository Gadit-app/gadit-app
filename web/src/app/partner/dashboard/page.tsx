import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-titles";
import { PartnerDashboardClient } from "./PartnerDashboardClient";

/**
 * /partner/dashboard?t=<token> — the native partner (affiliate) dashboard.
 *
 * No login: the `t` token from the welcome email is the credential. This
 * is the in-house alternative to the Affonso embed at /affiliate/dashboard
 * (both run in parallel for now).
 */
const PAGE_META: Metadata = {
  title: "Partner dashboard, Gadit",
  robots: { index: false, follow: false },
};

/** The tab title and link preview, in the visitor's UI language (2026-12-25). */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("partner", PAGE_META);
}

export default function PartnerDashboardRoute() {
  return <PartnerDashboardClient />;
}
