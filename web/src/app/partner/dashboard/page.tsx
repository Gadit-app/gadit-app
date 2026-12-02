import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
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

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default function PartnerDashboardRoute() {
  return <PartnerDashboardClient />;
}
