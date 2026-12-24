import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-titles";
import { FamilyPairClient } from "./FamilyPairClient";

const PAGE_META: Metadata = {
  title: "Pair device, Gadit",
  robots: { index: false, follow: false },
};

/** The tab title and link preview, in the visitor's UI language (2026-12-25). */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("pair", PAGE_META);
}

export default function FamilyPairRoute() {
  return <FamilyPairClient />;
}
