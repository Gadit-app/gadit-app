import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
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

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default function FamilyRoute() {
  return <FamilyClient />;
}
