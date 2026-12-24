import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-titles";
import { FamilyAddClient } from "./FamilyAddClient";

const PAGE_META: Metadata = {
  title: "Add member, Gadit",
  robots: { index: false, follow: false },
};

/** The tab title and link preview, in the visitor's UI language (2026-12-25). */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("familyAdd", PAGE_META);
}

export default function FamilyAddRoute() {
  return <FamilyAddClient />;
}
