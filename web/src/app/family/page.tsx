import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-titles";
import { FamilyClient } from "./FamilyClient";

/**
 * /family — paying-owner-only dashboard that lists the family members,
 * lets the owner add new members, and surfaces device-pairing actions
 * (generate QR + 6-digit code). All gating happens inside the client
 * (loading auth + family doc).
 */
const PAGE_META: Metadata = {
  title: "Family, Gadit",
  robots: { index: false, follow: false },
};

/** The tab title and link preview, in the visitor's UI language (2026-12-25). */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("family", PAGE_META);
}

export default function FamilyRoute() {
  return <FamilyClient />;
}
