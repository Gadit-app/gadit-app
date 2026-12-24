import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-titles";
import { RenewClient } from "./RenewClient";

// A payment handoff page is never a search result.
const PAGE_META: Metadata = {
  title: "Renew | Gadit",
  robots: { index: false, follow: false },
};

/** The tab title and link preview, in the visitor's UI language (2026-12-25). */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("renew", PAGE_META);
}

export default function RenewPage() {
  return <RenewClient />;
}
