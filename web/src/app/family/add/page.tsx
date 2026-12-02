import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { FamilyAddClient } from "./FamilyAddClient";

const PAGE_META: Metadata = {
  title: "Add member, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default function FamilyAddRoute() {
  return <FamilyAddClient />;
}
