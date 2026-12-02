import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { FamilyPairClient } from "./FamilyPairClient";

const PAGE_META: Metadata = {
  title: "Pair device, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default function FamilyPairRoute() {
  return <FamilyPairClient />;
}
