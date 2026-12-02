import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { RenewClient } from "./RenewClient";

// A payment handoff page is never a search result.
const PAGE_META: Metadata = {
  title: "Renew | Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default function RenewPage() {
  return <RenewClient />;
}
