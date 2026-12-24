import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-titles";
import { SubscribeClient } from "./SubscribeClient";

const PAGE_META: Metadata = {
  title: "Gadit plans",
  robots: { index: false, follow: false },
};

/** The tab title and link preview, in the visitor's UI language (2026-12-25). */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("subscribe", PAGE_META);
}

/** App Store plans in the iOS app (SubscribeClient). */
export default function SubscribePage() {
  return <SubscribeClient />;
}
